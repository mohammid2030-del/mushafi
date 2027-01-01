import CryptoKit
import Foundation

/// «استديو مصحفي»: its full-size photographs and films (Android: StudioLibrary.java). Each is fetched once, on first use, from
/// the project's GitHub release, checked against assets/studio/library.json, and kept in Caches (the system may clear it).
final class StudioLibrary {
    private struct Index: Decodable { let base: String; let files: [String: [Entry]] }
    private enum Entry: Decodable {
        case size(Int), sha(String)
        init(from decoder: Decoder) throws { let c = try decoder.singleValueContainer(); if let n = try? c.decode(Int.self) { self = .size(n) } else { self = .sha(try c.decode(String.self)) } }
    }
    static let shared: StudioLibrary? = Bundle.main.url(forResource: "assets", withExtension: nil).flatMap { try? StudioLibrary(assets: $0) }

    private let base: URL, files: [String: (size: Int, sha: String)], dir: URL
    private let guardian = NSLock(); private var locks: [String: NSLock] = [:]

    init(assets: URL) throws {
        let index = try JSONDecoder().decode(Index.self, from: Data(contentsOf: assets.appendingPathComponent("studio/library.json")))
        guard let base = URL(string: index.base) else { throw StudioError.make }
        var all: [String: (size: Int, sha: String)] = [:]
        for (name, e) in index.files { if e.count == 2, case .size(let n) = e[0], case .sha(let h) = e[1] { all[name] = (n, h) } }
        self.base = base; files = all
        dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("studio-library-1", isDirectory: true)
    }

    /// Whether an asset path such as "studio/camels.jpg" or "studio/v/camels.mp4" belongs to the library.
    func has(_ path: String) -> Bool { path.hasPrefix("studio/") && files[String(path.dropFirst(7))] != nil }

    private func lock(_ name: String) -> NSLock { guardian.lock(); defer { guardian.unlock() }; if let l = locks[name] { return l }; let l = NSLock(); locks[name] = l; return l }
    private static func length(_ f: URL) -> Int { ((try? FileManager.default.attributesOfItem(atPath: f.path))?[.size] as? NSNumber)?.intValue ?? -1 }

    /// The checked file on the phone, fetched first if it is not there yet.
    func file(_ path: String, stop: @escaping () -> Bool) throws -> URL {
        let name = String(path.dropFirst(7)); guard has(path), let want = files[name] else { throw StudioError.make }
        let flat = name.replacingOccurrences(of: "/", with: "-"), f = dir.appendingPathComponent(flat), l = lock(name)
        l.lock(); defer { l.unlock() }
        if Self.length(f) == want.size { return f }
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        for _ in 0..<3 {
            if stop() { throw StudioError.cancelled }
            var ok = false, full = false; let wait = DispatchSemaphore(value: 0)
            let task = URLSession.shared.downloadTask(with: URLRequest(url: base.appendingPathComponent(flat), timeoutInterval: 30)) { temp, response, error in
                defer { wait.signal() }
                if let e = error as NSError?, e.domain == NSPOSIXErrorDomain, e.code == Int(ENOSPC) { full = true }
                guard let temp, (response as? HTTPURLResponse)?.statusCode == 200, let data = try? Data(contentsOf: temp, options: .mappedIfSafe), data.count == want.size,
                      SHA256.hash(data: data).map({ String(format: "%02x", $0) }).joined() == want.sha else { return }
                try? FileManager.default.removeItem(at: f); ok = (try? FileManager.default.moveItem(at: temp, to: f)) != nil
            }
            task.resume()
            while wait.wait(timeout: .now() + 0.2) == .timedOut { if stop() { task.cancel() } }
            if ok { return f }; if full { throw CocoaError(.fileWriteOutOfSpace) }
        }
        if stop() { throw StudioError.cancelled }; throw StudioError.net
    }
}
