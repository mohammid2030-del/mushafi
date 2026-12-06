import Foundation
import SQLite3

/// The Mushaf database (QUL KFGQPC V2 layout + QPC V2 glyphs, built by tools/qul/build_mushaf_db.py).
/// Serves one page at a time to the web UI as `mushaf-db/page/N.json` — the same reply as Android's MushafDb.
/// The bundled file is opened read-only in place; nothing writes to it.
final class MushafDatabase {
    static let shared = MushafDatabase(root: AssetSchemeHandler.bundledRoot())

    private var db: OpaquePointer?
    private let lock = NSLock()
    private let file: URL

    init(root: URL) {
        file = root.appendingPathComponent("mushaf/qpc-v2.db")
    }

    private func open() -> OpaquePointer? {
        if let db { return db }
        var handle: OpaquePointer?
        let uri = "file:\(file.path)?immutable=1"
        guard sqlite3_open_v2(uri, &handle, SQLITE_OPEN_READONLY | SQLITE_OPEN_URI | SQLITE_OPEN_NOMUTEX, nil) == SQLITE_OK else {
            sqlite3_close(handle)
            return nil
        }
        db = handle
        return handle
    }

    /// `{"page":N,"lines":[[line,type,centered,surah,[[glyph,"s:a",end],...]],...]}`
    func pageJSON(_ page: Int) -> Data? {
        guard (1...604).contains(page) else { return nil }
        lock.lock(); defer { lock.unlock() }
        guard let db = open() else { return nil }
        var lines: [[Any]] = []
        var index: [Int: Int] = [:]
        var words: [[[Any]]] = []
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, "SELECT line, type, centered, surah FROM lines WHERE page = ? ORDER BY line", -1, &stmt, nil) == SQLITE_OK else { return nil }
        sqlite3_bind_int(stmt, 1, Int32(page))
        while sqlite3_step(stmt) == SQLITE_ROW {
            let line = Int(sqlite3_column_int(stmt, 0))
            let type = String(cString: sqlite3_column_text(stmt, 1))
            let surah: Any = sqlite3_column_type(stmt, 3) == SQLITE_NULL ? NSNull() : Int(sqlite3_column_int(stmt, 3))
            index[line] = lines.count
            lines.append([line, type, Int(sqlite3_column_int(stmt, 2)), surah])
            words.append([])
        }
        sqlite3_finalize(stmt)
        guard sqlite3_prepare_v2(db, "SELECT line, glyph, surah, ayah, is_end FROM words WHERE page = ? ORDER BY id", -1, &stmt, nil) == SQLITE_OK else { return nil }
        sqlite3_bind_int(stmt, 1, Int32(page))
        while sqlite3_step(stmt) == SQLITE_ROW {
            guard let i = index[Int(sqlite3_column_int(stmt, 0))] else { continue }
            words[i].append([String(cString: sqlite3_column_text(stmt, 1)),
                             "\(sqlite3_column_int(stmt, 2)):\(sqlite3_column_int(stmt, 3))",
                             sqlite3_column_int(stmt, 4) == 1])
        }
        sqlite3_finalize(stmt)
        let rows: [[Any]] = lines.enumerated().map { $0.element + [words[$0.offset]] }
        return try? JSONSerialization.data(withJSONObject: ["page": page, "lines": rows])
    }
}
