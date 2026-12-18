import Foundation
import CryptoKit

/// «مصحف التجويد»: same as Android's MushafTajweed.java. The colour tajweed page fonts (KFGQPC V4,
/// published by QUL) are fetched once on request from the project's GitHub release. Every font is
/// checked against the size and SHA-256 in assets/mushaf/tajweed-v4.json before the set is used,
/// then served to the reader from the phone through AssetSchemeHandler (`mushaf-tajweed/pN.woff2`).
final class MushafTajweed: NSObject, URLSessionDownloadDelegate {
    static let shared = MushafTajweed()

    private static let zipURL = URL(string: "https://github.com/mohammid2030-del/mushafi/releases/download/mushaf-tajweed-v4/mushaf-tajweed-v4.zip")!
    private static let approxSize: Int64 = 50_965_893
    private static let maxSize: Int64 = 64 << 20
    private static let maxEntry = 1 << 22
    private static let mark = ".ok"

    /// `window.onMushafTajweed({type, progress})`
    var emit: ((String) -> Void)?

    private let lock = NSLock()
    private var busy = false
    private var cancelled = false
    private var task: URLSessionDownloadTask?
    private var lastPercent = -1
    private lazy var session = URLSession(configuration: .default, delegate: self, delegateQueue: nil)

    private static var base: URL {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        return support
    }
    private static var dir: URL { base.appendingPathComponent("mushaf-tajweed-v4", isDirectory: true) }
    private static var partDir: URL { base.appendingPathComponent("mushaf-tajweed-v4.part", isDirectory: true) }

    static var ready: Bool { FileManager.default.fileExists(atPath: dir.appendingPathComponent(mark).path) }

    /// The verified font for a reader request such as "p50.woff2", or nil.
    static func font(_ name: String) -> URL? {
        guard name.range(of: "^p[1-9][0-9]{0,2}\\.woff2?$", options: .regularExpression) != nil, ready else { return nil }
        let file = dir.appendingPathComponent(name)
        return FileManager.default.fileExists(atPath: file.path) ? file : nil
    }

    func state() -> String {
        lock.lock(); let b = busy; lock.unlock()
        let object: [String: Any] = ["ready": Self.ready, "busy": b, "size": Self.approxSize]
        guard let data = try? JSONSerialization.data(withJSONObject: object) else { return "{}" }
        return String(data: data, encoding: .utf8) ?? "{}"
    }

    func download() {
        if Self.ready { send("ready", 100); return }
        lock.lock()
        if busy { lock.unlock(); return }
        busy = true; cancelled = false; lastPercent = -1
        lock.unlock()
        var request = URLRequest(url: Self.zipURL, timeoutInterval: 30)
        request.setValue("Mushafi-iOS", forHTTPHeaderField: "User-Agent")
        let t = session.downloadTask(with: request)
        lock.lock(); task = t; lock.unlock()
        t.resume()
    }

    func cancel() {
        lock.lock(); cancelled = true; let t = task; lock.unlock()
        t?.cancel()
    }

    func delete() {
        lock.lock(); let b = busy; lock.unlock()
        if b { return }
        try? FileManager.default.removeItem(at: Self.dir)
        send("deleted", -1)
    }

    // MARK: - URLSession

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64,
                    totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64) {
        if totalBytesWritten > Self.maxSize { downloadTask.cancel(); return }
        let total = totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : Self.approxSize
        let pct = Int(min(99, totalBytesWritten * 100 / max(total, 1)))
        lock.lock(); let changed = pct != lastPercent; lastPercent = pct; lock.unlock()
        if changed { send("progress", pct) }
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        // `location` is deleted when this returns, so the zip is unpacked here, on the delegate queue.
        let ok: Bool
        if let http = downloadTask.response as? HTTPURLResponse, http.statusCode == 200 {
            ok = install(zip: location)
        } else {
            ok = false
        }
        finish(ok ? "ready" : nil)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if error != nil { finish(nil) }
    }

    private func finish(_ type: String?) {
        lock.lock()
        guard busy else { lock.unlock(); return }
        busy = false; task = nil
        let wasCancelled = cancelled
        lock.unlock()
        send(type ?? (wasCancelled ? "cancelled" : "error"), type == nil ? -1 : 100)
    }

    // MARK: - Unpack and verify

    private static func manifest() -> [String: (Int, String)]? {
        let file = AssetSchemeHandler.bundledRoot().appendingPathComponent("mushaf/tajweed-v4.json")
        guard let data = try? Data(contentsOf: file),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let files = root["files"] as? [String: [Any]] else { return nil }
        var result: [String: (Int, String)] = [:]
        for (name, entry) in files {
            guard entry.count == 2, let size = (entry[0] as? NSNumber)?.intValue, let sha = entry[1] as? String else { return nil }
            result[name] = (size, sha)
        }
        return result
    }

    /// The release zip is written uncompressed (ZIP_STORED) by mushaf-tajweed-release.yml, so its
    /// entries are read straight from the local file headers. Anything else is refused.
    private func install(zip: URL) -> Bool {
        let fm = FileManager.default
        try? fm.removeItem(at: Self.partDir)
        do {
            guard let expected = Self.manifest() else { return false }
            let data = try Data(contentsOf: zip, options: .mappedIfSafe)
            guard data.count <= Self.maxSize else { return false }
            try fm.createDirectory(at: Self.partDir, withIntermediateDirectories: true)
            var offset = 0, verified = 0
            func u16(_ at: Int) -> Int { Int(data[at]) | Int(data[at + 1]) << 8 }
            func u32(_ at: Int) -> Int { u16(at) | u16(at + 2) << 16 }
            while offset + 30 <= data.count, u32(offset) == 0x04034b50 {
                lock.lock(); let stop = cancelled; lock.unlock()
                if stop { throw CocoaError(.userCancelled) }
                let flags = u16(offset + 6), method = u16(offset + 8)
                let size = u32(offset + 18), plain = u32(offset + 22)
                let nameLength = u16(offset + 26), extraLength = u16(offset + 28)
                let start = offset + 30 + nameLength + extraLength
                guard method == 0, flags & 0x08 == 0, size == plain, size <= Self.maxEntry,
                      start + size <= data.count else { throw CocoaError(.fileReadCorruptFile) }
                let name = String(decoding: data[(offset + 30)..<(offset + 30 + nameLength)], as: UTF8.self)
                offset = start + size
                if name.isEmpty || name.contains("/") || name.contains("\\") || name.hasPrefix(".") { continue }
                let notice = name == "LICENSE.md" || name == "NOTICE.md"
                let want = expected[name]
                if want == nil && !notice { continue }
                let body = data[start..<(start + size)]
                if let want {
                    let hex = SHA256.hash(data: body).map { String(format: "%02x", $0) }.joined()
                    guard body.count == want.0, hex == want.1 else { throw CocoaError(.fileReadCorruptFile) }
                    verified += 1
                }
                try Data(body).write(to: Self.partDir.appendingPathComponent(name))
            }
            guard verified == expected.count else { return false }
            fm.createFile(atPath: Self.partDir.appendingPathComponent(Self.mark).path, contents: Data())
            try? fm.removeItem(at: Self.dir)
            try fm.moveItem(at: Self.partDir, to: Self.dir)
            var target = Self.dir
            var values = URLResourceValues(); values.isExcludedFromBackup = true
            try? target.setResourceValues(values)
            return true
        } catch {
            try? fm.removeItem(at: Self.partDir)
            return false
        }
    }

    private func send(_ type: String, _ progress: Int) {
        emit?("{\"type\":\"\(type)\",\"progress\":\(progress)}")
    }
}
