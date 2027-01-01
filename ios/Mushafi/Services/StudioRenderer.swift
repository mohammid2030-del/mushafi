import AVFoundation
import CoreVideo
import Foundation
import ImageIO
import Metal

/// «استديو مصحفي»: draws the spec that the page previews (assets/studio/engine.js) frame by frame with Metal and writes an
/// MP4 (H.264 + the recitation as AAC). The formulas are engine.js's; a change there must be made here and in
/// StudioExport.java. No UIKit here, so tools/studio-check compiles it on a Mac as it is.
struct StudioSpec: Decodable {
    struct Scene: Decodable { let src: String; let film: String; let t0, t1, x, y, m0, m1, flow, dim, px, py, cy, ch, len: Double }
    struct Quad: Decodable {
        let x, y, w, h, start, fi, out, fo, rise, blur, a: Double; let png: String
        enum CodingKeys: String, CodingKey { case x, y, w, h, fi, out, fo, rise, blur, a, png; case start = "in" }
    }
    struct Sound: Decodable { let url: String; let at, len: Double }
    let id: String; let W, H, fps, rate: Int; let dur, shade, cy, ch, dust, cross: Double
    let scenes: [Scene]; let quads: [Quad]; let audio: [Sound]
}

enum StudioError: Error { case net, make, cancelled }

final class StudioRenderer {
    private static let source = """
    #include <metal_stdlib>
    using namespace metal;
    struct Out { float4 pos [[position]]; float2 v; };
    struct U { float4 ca, cb; float4 ma, mb; float t, mx, fade, asp, shade, cy, ch, dust; };
    struct Q { float4 r; float2 b; float a; float pad; };
    vertex Out vert(uint i [[vertex_id]], constant float4 &r [[buffer(0)]]) {
      float2 p = float2(i & 1, i >> 1), q = r.xy + p * r.zw; Out o; o.v = p; o.pos = float4(q.x * 2 - 1, 1 - q.y * 2, 0, 1); return o; }
    constexpr sampler S(filter::linear, address::clamp_to_edge);
    static float3 sky(texture2d<float> s, float2 v, float4 cr, float3 m, float t) {
      float2 u = cr.xy + (v - .5) * cr.zw; float3 o = s.sample(S, u).rgb; if (m.z == 0) return o;
      float k = 1 - smoothstep(m.x, m.y, u.y), a = fract(t * .11), b = fract(t * .11 + .5); float2 f = float2(m.z, m.z * .16);
      float3 x = s.sample(S, u - f * k * (a - .5)).rgb, y = s.sample(S, u - f * k * (b - .5)).rgb;
      return mix(o, mix(x, y, abs(a - .5) * 2), smoothstep(0.0, .25, k)); }
    static float h(float2 p) { p = fract(p * float2(.1031, .1030) + .137); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    fragment float4 back(Out in [[stage_in]], constant U &u [[buffer(0)]], texture2d<float> A [[texture(0)]], texture2d<float> B [[texture(1)]]) {
      float2 v = in.v; float t = u.t; float3 c = mix(sky(A, v, u.ca, u.ma.xyz, t), sky(B, v, u.cb, u.mb.xyz, t), u.mx);
      float2 q = float2(v.x * u.asp, v.y); float d = 0;
      for (int i = 0; i < 3; i++) { float fi = i; float2 g = q * (5 + fi * 4) + float2(t * .10 * (fi + 1), t * (.16 + .05 * fi)) + 40, id = floor(g), o = float2(h(id), h(id + 7)) * .7 + .15;
        float r = .02 + .03 * h(id + 3); d += (1 - smoothstep(0.0, r, length(fract(g) - o))) * step(.72, h(id + 11)) * (.5 + .5 * sin(t * 1.3 + h(id) * 6.3)); }
      c += float3(1, .88, .62) * d * .34 * u.dust; float2 e = (v - float2(.5, u.cy)) / float2(.75, u.ch);
      float s = exp(-dot(e, e) * 1.6) * u.shade + (1 - smoothstep(0.0, .24, v.y)) * .3 * (.5 + u.shade) + smoothstep(.7, 1.0, v.y) * .42 * (.5 + u.shade);
      c *= 1 - min(.86, s); c *= mix(1.0, .74, smoothstep(.35, 1.05, length((v - .5) * float2(1, .9)))); return float4(c * u.fade, 1); }
    fragment float4 word(Out in [[stage_in]], constant Q &q [[buffer(0)]], texture2d<float> A [[texture(0)]]) {
      float4 c = A.sample(S, in.v);
      if (q.b.x > 0) { c *= .2; for (int i = 0; i < 8; i++) { float g = i * .7854; float2 o = float2(cos(g), sin(g)) * q.b; c += A.sample(S, in.v + o) * .06 + A.sample(S, in.v + o * .5) * .04; } }
      return c * q.a; }
    """
    private struct BackUniforms { var ca = SIMD4<Float>(), cb = SIMD4<Float>(), ma = SIMD4<Float>(), mb = SIMD4<Float>(); var t: Float = 0, mx: Float = 0, fade: Float = 0, asp: Float = 0, shade: Float = 0, cy: Float = 0, ch: Float = 0, dust: Float = 0 }
    private struct WordUniforms { var r = SIMD4<Float>(), b = SIMD2<Float>(); var a: Float = 0, pad: Float = 0 }

    private static let rate = 44100.0
    private let spec: StudioSpec, library: StudioLibrary
    private let device: MTLDevice, queue: MTLCommandQueue, back: MTLRenderPipelineState, word: MTLRenderPipelineState
    private var cache: CVMetalTextureCache?
    private var films: [String: StudioFilm] = [:]
    private var pics: [String: MTLTexture] = [:], words: [Int: MTLTexture] = [:]
    private let lock = NSLock()
    private var stopped = false
    var progress: ((Double) -> Void)?

    init(_ spec: StudioSpec, assets: URL) throws {
        guard spec.W >= 16, spec.H >= 16, spec.W <= 3840, spec.H <= 3840, spec.fps == 30, spec.dur > 0, spec.dur <= 151.5, !spec.scenes.isEmpty, spec.audio.count <= 150,
              let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue() else { throw StudioError.make }
        self.spec = spec; self.library = try StudioLibrary(assets: assets); self.device = device; self.queue = queue
        let library = try device.makeLibrary(source: Self.source, options: nil)
        func pipeline(_ fragment: String, blend: Bool) throws -> MTLRenderPipelineState {
            let d = MTLRenderPipelineDescriptor()
            d.vertexFunction = library.makeFunction(name: "vert"); d.fragmentFunction = library.makeFunction(name: fragment)
            let c = d.colorAttachments[0]!
            c.pixelFormat = .bgra8Unorm; c.isBlendingEnabled = blend
            c.sourceRGBBlendFactor = .one; c.sourceAlphaBlendFactor = .one; c.destinationRGBBlendFactor = .oneMinusSourceAlpha; c.destinationAlphaBlendFactor = .oneMinusSourceAlpha
            return try device.makeRenderPipelineState(descriptor: d)
        }
        back = try pipeline("back", blend: false); word = try pipeline("word", blend: true)
        CVMetalTextureCacheCreate(nil, nil, device, nil, &cache)
    }

    func cancel() { lock.lock(); stopped = true; lock.unlock() }
    private var cancelled: Bool { lock.lock(); defer { lock.unlock() }; return stopped }
    private func check() throws { if cancelled { throw StudioError.cancelled } }

    // MARK: - The film

    func render(to url: URL) throws {
        try scenes(); let pcm = try mix(); progress?(0.15)
        try? FileManager.default.removeItem(at: url)
        let writer = try AVAssetWriter(outputURL: url, fileType: .mp4); writer.shouldOptimizeForNetworkUse = true
        let video = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: spec.W, AVVideoHeightKey: spec.H,
            AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
            AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: min(40_000_000, max(1_000_000, spec.rate)), AVVideoMaxKeyFrameIntervalKey: spec.fps * 2, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel]])
        let sound = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: Self.rate, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 192_000])
        video.expectsMediaDataInRealTime = false; sound.expectsMediaDataInRealTime = false
        let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: spec.W, kCVPixelBufferHeightKey as String: spec.H,
            kCVPixelBufferMetalCompatibilityKey as String: true, kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any]()])
        guard writer.canAdd(video), writer.canAdd(sound) else { throw StudioError.make }
        writer.add(video); writer.add(sound)
        guard writer.startWriting() else { throw writer.error ?? StudioError.make }
        writer.startSession(atSourceTime: .zero)
        var finished = false
        defer { if !finished { writer.cancelWriting(); try? FileManager.default.removeItem(at: url) } }

        let frames = Int((spec.dur * Double(spec.fps)).rounded()), total = pcm.count / 2, step = Int(Self.rate / 2)
        var frame = 0, at = 0, soundDone = false, videoDone = false, quiet = Date()
        while !(soundDone && videoDone) {
            try check()
            guard writer.status == .writing else { throw writer.error ?? StudioError.make }
            var worked = false
            if !soundDone, sound.isReadyForMoreMediaData {
                let n = min(step, total - at)
                if n > 0 { guard sound.append(try sample(pcm, from: at, count: n)) else { throw writer.error ?? StudioError.make }; at += n }
                if at >= total { sound.markAsFinished(); soundDone = true }
                worked = true
            }
            if !videoDone, video.isReadyForMoreMediaData {
                try autoreleasepool {
                    var buffer: CVPixelBuffer?
                    guard let pool = adaptor.pixelBufferPool, CVPixelBufferPoolCreatePixelBuffer(nil, pool, &buffer) == kCVReturnSuccess, let buffer else { throw StudioError.make }
                    try draw(Double(frame) / Double(spec.fps), into: buffer)
                    guard adaptor.append(buffer, withPresentationTime: CMTime(value: CMTimeValue(frame), timescale: CMTimeScale(spec.fps))) else { throw writer.error ?? StudioError.make }
                }
                frame += 1; if frame % 15 == 0 { progress?(0.15 + 0.84 * Double(frame) / Double(frames)) }
                if frame >= frames { video.markAsFinished(); videoDone = true }
                worked = true
            }
            if worked { quiet = Date() } else { if Date().timeIntervalSince(quiet) > 30 { throw StudioError.make }; usleep(2000) }
        }
        let wait = DispatchSemaphore(value: 0)
        writer.finishWriting { wait.signal() }
        wait.wait()
        guard writer.status == .completed else { throw writer.error ?? StudioError.make }
        try check(); finished = true
    }

    // MARK: - The recitation: each verse's own recording on one 44.1 kHz stereo track

    /// The scenes' films and photographs, all on the phone before the film begins (three at a time).
    private func scenes() throws {
        var need: [String] = []
        for c in spec.scenes { for s in [c.src, c.film] where !s.isEmpty && !need.contains(s) { need.append(s) } }
        let q = OperationQueue(); q.maxConcurrentOperationCount = 3
        let guardian = NSLock(); var done = 0, failed: Error?
        for s in need {
            q.addOperation { [self] in
                do { _ = try library.file(s) { self.cancelled } } catch { guardian.lock(); if failed == nil { failed = error }; guardian.unlock(); q.cancelAllOperations(); return }
                guardian.lock(); done += 1; let p = 0.1 * Double(done) / Double(need.count); guardian.unlock(); progress?(p)
            }
        }
        q.waitUntilAllOperationsAreFinished(); try check(); if let failed { throw failed }
    }

    private func mix() throws -> [Int16] {
        var all = [Float](repeating: 0, count: Int(spec.dur * Self.rate) * 2)
        for (i, a) in spec.audio.enumerated() {
            try check()
            let file = try fetch(a.url); defer { try? FileManager.default.removeItem(at: file) }
            try decode(file, into: &all, start: Int((a.at * Self.rate).rounded()), limit: Int((a.len + 0.05) * Self.rate))
            progress?(0.1 + 0.04 * Double(i + 1) / Double(spec.audio.count))
        }
        return all.map { Int16(max(-32768, min(32767, ($0 * 32767).rounded()))) }
    }

    private func fetch(_ text: String) throws -> URL {
        guard let url = URL(string: text), url.scheme == "https" else { throw StudioError.make }
        for _ in 0..<3 {
            try check()
            var made: URL?
            let wait = DispatchSemaphore(value: 0)
            let task = URLSession.shared.downloadTask(with: URLRequest(url: url, timeoutInterval: 20)) { temp, response, _ in
                if let temp, (response as? HTTPURLResponse)?.statusCode == 200 {
                    let to = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".mp3")
                    if (try? FileManager.default.moveItem(at: temp, to: to)) != nil { made = to }
                }
                wait.signal()
            }
            task.resume()
            while wait.wait(timeout: .now() + 0.2) == .timedOut { if cancelled { task.cancel() } }
            if let made { return made }
        }
        try check(); throw StudioError.net
    }

    private func decode(_ url: URL, into all: inout [Float], start: Int, limit: Int) throws {
        let file = try AVAudioFile(forReading: url)
        let channels = min(2, file.processingFormat.channelCount)   // one channel is heard on both sides
        guard let format = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: Self.rate, channels: channels, interleaved: false),
              let converter = AVAudioConverter(from: file.processingFormat, to: format),
              let input = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: 16384),
              let output = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 16384) else { throw StudioError.make }
        var n = 0
        while true {
            try check()
            var problem: NSError?
            let state = converter.convert(to: output, error: &problem) { _, status in
                input.frameLength = 0
                if (try? file.read(into: input)) == nil || input.frameLength == 0 { status.pointee = .endOfStream; return nil }
                status.pointee = .haveData; return input
            }
            if state == .error { throw problem ?? StudioError.make }
            if let c = output.floatChannelData {
                for k in 0..<Int(output.frameLength) where n + k < limit {
                    let j = (start + n + k) * 2
                    if j >= 0, j + 1 < all.count { all[j] += c[0][k]; all[j + 1] += c[Int(channels) - 1][k] }
                }
            }
            n += Int(output.frameLength)
            if state == .endOfStream || (state == .inputRanDry && output.frameLength == 0) { break }
        }
        guard Double(n) > Self.rate / 5 else { throw StudioError.make }
    }

    private func sample(_ pcm: [Int16], from: Int, count: Int) throws -> CMSampleBuffer {
        var d = AudioStreamBasicDescription(mSampleRate: Self.rate, mFormatID: kAudioFormatLinearPCM, mFormatFlags: kAudioFormatFlagIsSignedInteger | kAudioFormatFlagIsPacked,
                                            mBytesPerPacket: 4, mFramesPerPacket: 1, mBytesPerFrame: 4, mChannelsPerFrame: 2, mBitsPerChannel: 16, mReserved: 0)
        var format: CMAudioFormatDescription?, block: CMBlockBuffer?, out: CMSampleBuffer?
        CMAudioFormatDescriptionCreate(allocator: nil, asbd: &d, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil, formatDescriptionOut: &format)
        CMBlockBufferCreateWithMemoryBlock(allocator: nil, memoryBlock: nil, blockLength: count * 4, blockAllocator: nil, customBlockSource: nil, offsetToData: 0, dataLength: count * 4, flags: kCMBlockBufferAssureMemoryNowFlag, blockBufferOut: &block)
        guard let format, let block else { throw StudioError.make }
        let copied = pcm.withUnsafeBytes { CMBlockBufferReplaceDataBytes(with: $0.baseAddress! + from * 4, blockBuffer: block, offsetIntoDestination: 0, dataLength: count * 4) }
        CMAudioSampleBufferCreateReadyWithPacketDescriptions(allocator: nil, dataBuffer: block, formatDescription: format, sampleCount: count,
                                                             presentationTimeStamp: CMTime(value: CMTimeValue(from), timescale: CMTimeScale(Self.rate)), packetDescriptions: nil, sampleBufferOut: &out)
        guard copied == noErr, let out else { throw StudioError.make }
        return out
    }

    // MARK: - The painter

    private func clamp(_ x: Double, _ a: Double, _ b: Double) -> Double { min(b, max(a, x)) }
    private func ease(_ v: Double) -> Double { let x = clamp(v, 0, 1); return x * x * (3 - 2 * x) }

    private func texture(_ data: Data) throws -> MTLTexture {
        guard let s = CGImageSourceCreateWithData(data as CFData, nil), let image = CGImageSourceCreateImageAtIndex(s, 0, nil),
              let space = image.colorSpace?.model == .rgb ? image.colorSpace : CGColorSpace(name: CGColorSpace.sRGB),
              let c = CGContext(data: nil, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { throw StudioError.make }
        c.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm, width: image.width, height: image.height, mipmapped: false)
        guard let t = device.makeTexture(descriptor: d), let bytes = c.data else { throw StudioError.make }
        t.replace(region: MTLRegionMake2D(0, 0, image.width, image.height), mipmapLevel: 0, withBytes: bytes, bytesPerRow: image.width * 4)
        return t
    }
    private func pic(_ src: String) throws -> MTLTexture {
        if let t = pics[src] { return t }
        guard src.range(of: "^studio/[a-z-]+\\.jpg$", options: .regularExpression) != nil else { throw StudioError.make }
        let t = try texture(try Data(contentsOf: library.file(src) { self.cancelled })); pics[src] = t; return t
    }
    /// The scene's film at this moment, or its still picture where it has none or it cannot be opened.
    private func picture(_ c: StudioSpec.Scene, _ t: Double) throws -> MTLTexture {
        guard !c.film.isEmpty, c.len > 0, let cache, c.film.range(of: "^studio/v/[a-z0-9-]+\\.mp4$", options: .regularExpression) != nil else { return try pic(c.src) }
        let f = try films[c.film] ?? StudioFilm(library.file(c.film) { self.cancelled }, cache); films[c.film] = f
        return try f.at(max(0, t - c.t0 + 1).truncatingRemainder(dividingBy: c.len)) ?? pic(c.src)
    }
    private func crop(_ c: StudioSpec.Scene, _ t: Double) throws -> (MTLTexture, SIMD4<Float>, SIMD4<Float>) {
        let tex = try picture(c, t), p = clamp((t - c.t0 + 1.2) / (c.t1 - c.t0 + 2.6), 0, 1) * (c.film.isEmpty ? 1 : 0.3), ia = Double(tex.width) / Double(tex.height), oa = Double(spec.W) / Double(spec.H), z = 1.04 + 0.1 * p
        var w = 1.0, h = 1.0
        if ia > oa { w = oa / ia } else { h = ia / oa }
        w /= z; h /= z
        return (tex, SIMD4(Float(clamp(c.x + c.px * (p - 0.5), w / 2, 1 - w / 2)), Float(clamp(c.y + c.py * (p - 0.5), h / 2, 1 - h / 2)), Float(w), Float(h)), SIMD4(Float(c.m0), Float(c.m1), Float(c.flow), 0))
    }

    private func draw(_ t: Double, into buffer: CVPixelBuffer) throws {
        let C = spec.scenes, X = spec.cross, i = C.firstIndex { t < $0.t1 } ?? C.count - 1, A = C[i]
        var B = A, mx = 0.0
        if i + 1 < C.count, t > A.t1 - X / 2 { B = C[i + 1]; mx = ease((t - A.t1 + X / 2) / X) } else if i > 0, t < A.t0 + X / 2 { B = C[i - 1]; mx = 1 - ease((t - A.t0 + X / 2) / X) }
        pics = pics.filter { $0.key == A.src || $0.key == B.src }
        films = films.filter { $0.key == A.film || $0.key == B.film }
        let a = try crop(A, t), b = try crop(B, t)
        var u = BackUniforms(ca: a.1, cb: b.1, ma: a.2, mb: b.2, t: Float(t), mx: Float(mx), fade: Float(ease(t / 0.6) * ease((spec.dur - t) / 0.8)), asp: Float(spec.W) / Float(spec.H),
                             shade: Float(spec.shade + A.dim * (1 - mx) + B.dim * mx), cy: Float(A.cy * (1 - mx) + B.cy * mx), ch: Float(A.ch * (1 - mx) + B.ch * mx), dust: Float(spec.dust))
        var shown: [(MTLTexture, WordUniforms)] = []
        for (j, q) in spec.quads.enumerated() {
            let p = ease((t - q.start) / q.fi), alpha = p * ease((q.out + q.fo - t) / q.fo) * q.a
            if alpha <= 0.002 { if t > q.out { words[j] = nil }; continue }
            if words[j] == nil { guard let d = Data(base64Encoded: q.png) else { throw StudioError.make }; words[j] = try texture(d) }
            let r = q.blur * (1 - p), W = Double(spec.W), H = Double(spec.H)
            shown.append((words[j]!, WordUniforms(r: SIMD4(Float(q.x / W), Float((q.y + q.rise * (1 - p)) / H), Float(q.w / W), Float(q.h / H)), b: SIMD2(Float(r / q.w), Float(r / q.h)), a: Float(alpha))))
        }
        var wrapped: CVMetalTexture?
        guard let cache, CVMetalTextureCacheCreateTextureFromImage(nil, cache, buffer, nil, .bgra8Unorm, spec.W, spec.H, 0, &wrapped) == kCVReturnSuccess, let wrapped, let target = CVMetalTextureGetTexture(wrapped) else { throw StudioError.make }
        // The system refuses drawing while the app is behind another one: wait for it to come back, then draw the same frame.
        for turn in 0..<40 {
            try check()
            let pass = MTLRenderPassDescriptor(); pass.colorAttachments[0].texture = target; pass.colorAttachments[0].loadAction = .clear; pass.colorAttachments[0].storeAction = .store
            guard let commands = queue.makeCommandBuffer(), let e = commands.makeRenderCommandEncoder(descriptor: pass) else { throw StudioError.make }
            var full = SIMD4<Float>(0, 0, 1, 1)
            e.setRenderPipelineState(back); e.setVertexBytes(&full, length: 16, index: 0); e.setFragmentBytes(&u, length: MemoryLayout<BackUniforms>.stride, index: 0); e.setFragmentTexture(a.0, index: 0); e.setFragmentTexture(b.0, index: 1)
            e.drawPrimitives(type: .triangleStrip, vertexStart: 0, vertexCount: 4)
            e.setRenderPipelineState(word)
            for (tex, k) in shown { var k = k; e.setVertexBytes(&k.r, length: 16, index: 0); e.setFragmentBytes(&k, length: MemoryLayout<WordUniforms>.stride, index: 0); e.setFragmentTexture(tex, index: 0); e.drawPrimitives(type: .triangleStrip, vertexStart: 0, vertexCount: 4) }
            e.endEncoding(); commands.commit(); commands.waitUntilCompleted()
            if commands.status == .completed { return }
            if turn < 39 { usleep(400_000) }
        }
        throw StudioError.make
    }
}

/// A filmed scene, read frame by frame in step with the film being made, over and over from its beginning.
private final class StudioFilm {
    private let asset: AVURLAsset, cache: CVMetalTextureCache
    private var reader: AVAssetReader?, output: AVAssetReaderTrackOutput?
    private var next: CMSampleBuffer?, held: CVMetalTexture?, shown: MTLTexture?, pts = -1.0, ended = false, bad = 0

    init(_ url: URL, _ cache: CVMetalTextureCache) { asset = AVURLAsset(url: url); self.cache = cache }

    private func open() -> Bool {
        reader?.cancelReading(); next = nil; ended = false; pts = -1
        guard let track = asset.tracks(withMediaType: .video).first, let r = try? AVAssetReader(asset: asset) else { return false }
        let o = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferMetalCompatibilityKey as String: true, kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any]()])
        o.alwaysCopiesSampleData = false
        guard r.canAdd(o) else { return false }
        r.add(o); guard r.startReading() else { return false }
        reader = r; output = o; return true
    }
    /// The last frame that begins no later than `want`; nil only when nothing could ever be read.
    func at(_ want: Double) -> MTLTexture? {
        if bad > 3 { return shown }
        if reader == nil || want < pts - 0.0005 { if !open() { bad += 1; return shown } }
        while !ended {
            if next == nil { next = output?.copyNextSampleBuffer() }
            guard let s = next else {   // the end, or the system took the decoder away while the app was behind another one
                if reader?.status == .failed { bad += 1; reader = nil; return shown }
                ended = true; break
            }
            let t = CMSampleBufferGetPresentationTimeStamp(s).seconds
            if pts >= 0, t > want + 0.0005 { break }
            next = nil; pts = t
            guard let image = CMSampleBufferGetImageBuffer(s) else { continue }
            var made: CVMetalTexture?
            CVMetalTextureCacheCreateTextureFromImage(nil, cache, image, nil, .bgra8Unorm, CVPixelBufferGetWidth(image), CVPixelBufferGetHeight(image), 0, &made)
            if let made, let t = CVMetalTextureGetTexture(made) { held = made; shown = t }
        }
        return shown
    }
}
