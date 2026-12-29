import Foundation
import AVFoundation
import CryptoKit
import UIKit
#if canImport(whisper)
import whisper
#endif

/// «اكتشف الآية»: same as Android's AyahFinder.java. Records a few seconds and writes what was
/// recited, all on the phone (whisper.cpp, built by ios/scripts/build-whisper.sh). Audio is never
/// saved. The speech model is downloaded once on first use and checked byte for byte.
/// Events go to `window.onAyahFinder({type, …})` exactly as on Android.
final class AyahFinder: NSObject, URLSessionDownloadDelegate {
    static let shared = AyahFinder()

    // whisper-base-ar-quran, q5_0, whisper.cpp v1.9.6 (the same file Android uses).
    private static let modelURL = URL(string: "https://github.com/mohammid2030-del/mushafi/releases/download/ayah-model-v1/ayah-model.bin")!
    private static let modelSize: Int64 = 55_295_433
    private static let modelSHA256 = "d4bcd37779afc6425d4534aadb71621c3c6483c81a3c60c63021e879fecef3cc"
    private static let rate = 16_000.0, maxSeconds = 9, minSeconds = 3

    /// Raw JSON for `window.onAyahFinder(...)`.
    var emit: ((String) -> Void)?

    #if canImport(whisper)
    static let available = true
    #else
    static let available = false
    #endif

    private let lock = NSLock()
    private var busy = false, stopFlag = false, cancelFlag = false
    private var downloadTask: URLSessionDownloadTask?
    private var lastPercent = -1
    private lazy var session = URLSession(configuration: .default, delegate: self, delegateQueue: nil)
    private let work = DispatchQueue(label: "mushafi.ayah-finder", qos: .userInitiated)
    private var engine: AVAudioEngine?

    override init() {
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(pause), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    private static var modelFile: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("ayah-model.bin")
    }

    private static var modelReady: Bool {
        let size = (try? FileManager.default.attributesOfItem(atPath: modelFile.path)[.size] as? NSNumber)?.int64Value
        return size == modelSize
    }

    private func flag(_ read: () -> Bool) -> Bool { lock.lock(); defer { lock.unlock() }; return read() }

    // MARK: - Bridge

    func start() {
        guard Self.available else { return }
        if flag({ busy }) { error("busy"); return }
        guard Self.modelReady else { send(["type": "need-model", "size": Self.modelSize]); return }
        let audio = AVAudioSession.sharedInstance()
        switch audio.recordPermission {
        case .granted: begin()
        case .denied: error("permission")
        default:
            audio.requestRecordPermission { [weak self] ok in
                DispatchQueue.main.async { ok ? self?.begin() : self?.error("permission") }
            }
        }
    }

    func download() {
        guard Self.available else { return }
        lock.lock()
        if busy { lock.unlock(); error("busy"); return }
        busy = true; cancelFlag = false; lastPercent = -1
        lock.unlock()
        var request = URLRequest(url: Self.modelURL, timeoutInterval: 30)
        request.setValue("Mushafi-iOS", forHTTPHeaderField: "User-Agent")
        let task = session.downloadTask(with: request)
        lock.lock(); downloadTask = task; lock.unlock()
        task.resume()
    }

    func stop() { lock.lock(); stopFlag = true; lock.unlock() }

    func cancel() {
        lock.lock(); cancelFlag = true; stopFlag = true; let task = downloadTask; lock.unlock()
        task?.cancel()
    }

    @objc func pause() {
        if flag({ busy }) { cancel(); error("paused") }
    }

    // MARK: - Model download

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64,
                    totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64) {
        if totalBytesWritten > Self.modelSize { downloadTask.cancel(); return }
        let pct = Int(totalBytesWritten * 100 / Self.modelSize)
        lock.lock(); let changed = pct != lastPercent; lastPercent = pct; lock.unlock()
        if changed { send(["type": "download", "progress": pct]) }
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        let ok = (downloadTask.response as? HTTPURLResponse)?.statusCode == 200 && Self.verifyAndKeep(location)
        lock.lock(); let wasBusy = busy; busy = false; self.downloadTask = nil; let cancelled = cancelFlag; lock.unlock()
        guard wasBusy else { return }
        if ok { send(["type": "model-ready"]) } else if !cancelled { error("download") }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard error != nil else { return }
        lock.lock(); let wasBusy = busy; busy = false; downloadTask = nil; let cancelled = cancelFlag; lock.unlock()
        if wasBusy && !cancelled { self.error("download") }
    }

    private static func verifyAndKeep(_ file: URL) -> Bool {
        guard let handle = try? FileHandle(forReadingFrom: file) else { return false }
        defer { try? handle.close() }
        var sha = SHA256(), size: Int64 = 0
        while true {
            let chunk = handle.readData(ofLength: 1 << 20)
            if chunk.isEmpty { break }
            size += Int64(chunk.count)
            if size > modelSize { return false }
            sha.update(data: chunk)
        }
        let hex = sha.finalize().map { String(format: "%02x", $0) }.joined()
        guard size == modelSize, hex == modelSHA256 else { return false }
        let fm = FileManager.default
        try? fm.createDirectory(at: modelFile.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? fm.removeItem(at: modelFile)
        guard (try? fm.moveItem(at: file, to: modelFile)) != nil else { return false }
        var target = modelFile
        var values = URLResourceValues(); values.isExcludedFromBackup = true
        try? target.setResourceValues(values)
        return true
    }

    // MARK: - Listen and recognise

    private func begin() {
        lock.lock()
        if busy { lock.unlock(); error("busy"); return }
        busy = true; stopFlag = false; cancelFlag = false
        lock.unlock()
        SurahPlayer.shared.pause()
        RadioPlayer.shared.stop()
        // Load the model while the microphone is already listening, so the first open never waits on it.
        let loaded = DispatchGroup()
        var modelOK = false
        loaded.enter()
        work.async { modelOK = Recognizer.load(Self.modelFile.path); loaded.leave() }
        record { [weak self] pcm in
            guard let self else { return }
            DispatchQueue.global(qos: .userInitiated).async {
                defer { self.lock.lock(); self.busy = false; self.lock.unlock() }
                guard let pcm, !self.flag({ self.cancelFlag }) else { return }
                self.send(["type": "stage", "stage": "thinking"])
                loaded.wait()
                guard modelOK else { self.error("model"); return }
                let threads = max(2, min(4, ProcessInfo.processInfo.activeProcessorCount - 1))
                let text = Recognizer.hear(pcm, threads: threads)
                if self.flag({ self.cancelFlag }) { return }
                self.send(["type": "heard", "text": text.trimmingCharacters(in: .whitespacesAndNewlines)])
            }
        }
    }

    /// Records mono 16 kHz audio until stopped (after at least 3 s), cancelled, or 9 s have passed.
    private func record(_ done: @escaping ([Float]?) -> Void) {
        let audio = AVAudioSession.sharedInstance()
        let engine = AVAudioEngine()
        let input = engine.inputNode
        guard (try? audio.setCategory(.record, mode: .measurement, options: [])) != nil,
              (try? audio.setActive(true)) != nil else { error("mic"); done(nil); return }
        let source = input.outputFormat(forBus: 0)
        guard source.sampleRate > 0, source.channelCount > 0,
              let target = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: Self.rate, channels: 1, interleaved: false),
              let converter = AVAudioConverter(from: source, to: target) else { finishAudio(); error("mic"); done(nil); return }

        let limit = Int(Self.rate) * Self.maxSeconds, minimum = Int(Self.rate) * Self.minSeconds
        var samples: [Float] = []
        samples.reserveCapacity(limit)
        var finished = false
        let finishLock = NSLock()
        let finish: (Bool) -> Void = { [weak self] ok in
            finishLock.lock()
            if finished { finishLock.unlock(); return }
            finished = true
            finishLock.unlock()
            DispatchQueue.main.async {
                engine.inputNode.removeTap(onBus: 0)
                engine.stop()
                self?.engine = nil
                self?.finishAudio()
                done(ok ? samples : nil)
            }
        }

        input.installTap(onBus: 0, bufferSize: 4096, format: source) { [weak self] buffer, _ in
            guard let self else { return }
            finishLock.lock(); let over = finished; finishLock.unlock()
            if over { return }
            if self.flag({ self.cancelFlag }) { finish(false); return }
            let capacity = AVAudioFrameCount(Double(buffer.frameLength) * Self.rate / source.sampleRate) + 32
            guard let out = AVAudioPCMBuffer(pcmFormat: target, frameCapacity: capacity) else { return }
            var fed = false
            var problem: NSError?
            converter.convert(to: out, error: &problem) { _, status in
                if fed { status.pointee = .noDataNow; return nil }
                fed = true; status.pointee = .haveData; return buffer
            }
            guard problem == nil, let channel = out.floatChannelData?[0] else { return }
            let count = min(Int(out.frameLength), limit - samples.count)
            var sum: Float = 0
            for i in 0..<count { let s = channel[i]; samples.append(s); sum += s * s }
            if count > 0 {
                let rms = (sum / Float(count)).squareRoot()
                self.send(["type": "level", "value": (Double(rms) * 1000).rounded() / 1000])
            }
            if samples.count >= limit || (self.flag({ self.stopFlag }) && samples.count >= minimum) { finish(true) }
        }

        engine.prepare()
        do { try engine.start() } catch { input.removeTap(onBus: 0); finishAudio(); self.error("mic"); done(nil); return }
        self.engine = engine
        send(["type": "stage", "stage": "listening"])
    }

    private func finishAudio() {
        let audio = AVAudioSession.sharedInstance()
        try? audio.setActive(false, options: .notifyOthersOnDeactivation)
        try? audio.setCategory(.playback, mode: .spokenAudio, options: [])
    }

    // MARK: - Events

    private func error(_ code: String) { send(["type": "error", "code": code]) }

    private func send(_ event: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: event),
              var json = String(data: data, encoding: .utf8) else { return }
        json = json.replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
        emit?(json)
    }
}

/// The whisper.cpp calls (same parameters as android/ayah/jni/ayah_jni.c).
private enum Recognizer {
    #if canImport(whisper)
    private static var context: OpaquePointer?
    private static let language = strdup("ar")

    static func load(_ path: String) -> Bool {
        if context != nil { return true }
        var params = whisper_context_default_params()
        params.use_gpu = false
        context = whisper_init_from_file_with_params(path, params)
        return context != nil
    }

    static func hear(_ pcm: [Float], threads: Int) -> String {
        guard let context else { return "" }
        var params = whisper_full_default_params(WHISPER_SAMPLING_GREEDY)
        params.language = UnsafePointer(language)
        params.translate = false
        params.no_timestamps = true
        params.single_segment = true
        params.print_progress = false
        params.print_realtime = false
        params.print_special = false
        params.print_timestamps = false
        params.n_threads = Int32(threads)
        let rc = pcm.withUnsafeBufferPointer { whisper_full(context, params, $0.baseAddress, Int32($0.count)) }
        guard rc == 0 else { return "" }
        var bytes = [UInt8]()
        for i in 0..<whisper_full_n_segments(context) {
            if let text = whisper_full_get_segment_text(context, i) {
                bytes.append(contentsOf: UnsafeBufferPointer(start: UnsafeRawPointer(text).assumingMemoryBound(to: UInt8.self), count: strlen(text)))
                bytes.append(0x20)
            }
        }
        return String(decoding: bytes, as: UTF8.self)  // tokens can split a letter; decode the whole text at once
    }
    #else
    static func load(_ path: String) -> Bool { false }
    static func hear(_ pcm: [Float], threads: Int) -> String { "" }
    #endif
}
