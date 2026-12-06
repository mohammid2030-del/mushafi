package com.mushafi.app;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import org.json.JSONArray;

/**
 * The Mushaf database (QUL KFGQPC V2 layout + QPC V2 glyphs, built by tools/qul/build_mushaf_db.py).
 * Serves one page at a time to the web UI as mushaf-db/page/N.json; nothing else reads or writes it.
 * SQLite cannot open a file inside the APK, so the bundled copy is placed in no-backup storage once per install/update.
 */
final class MushafDb {
    private static final String ASSET = "mushaf/qpc-v2.db";
    private static SQLiteDatabase db;

    private MushafDb() {}

    private static synchronized SQLiteDatabase open(Context c) throws Exception {
        if (db != null && db.isOpen()) return db;
        long stamp = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).lastUpdateTime;
        File dir = new File(c.getNoBackupFilesDir(), "mushaf");
        File file = new File(dir, "qpc-v2-" + stamp + ".db");
        if (!file.exists()) {
            if (!dir.isDirectory() && !dir.mkdirs()) throw new IllegalStateException("mushaf dir");
            File tmp = new File(dir, file.getName() + ".tmp");
            try (InputStream in = c.getAssets().open(ASSET); OutputStream out = new FileOutputStream(tmp)) {
                byte[] buf = new byte[64 * 1024];
                for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            }
            if (!tmp.renameTo(file)) throw new IllegalStateException("mushaf copy");
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) if (!f.equals(file)) f.delete();
        }
        db = SQLiteDatabase.openDatabase(file.getPath(), null, SQLiteDatabase.OPEN_READONLY | SQLiteDatabase.NO_LOCALIZED_COLLATORS);
        return db;
    }

    /** {"page":N,"lines":[[line,type,centered,surah,[[glyph,"s:a",end],...]],...]} */
    static synchronized String page(Context c, int page) throws Exception {
        if (page < 1 || page > 604) throw new IllegalArgumentException("page");
        SQLiteDatabase d = open(c);
        String[] arg = {String.valueOf(page)};
        JSONArray lines = new JSONArray();
        java.util.HashMap<Integer, JSONArray> byLine = new java.util.HashMap<>();
        try (Cursor r = d.rawQuery("SELECT line, type, centered, surah FROM lines WHERE page = ? ORDER BY line", arg)) {
            while (r.moveToNext()) {
                JSONArray words = new JSONArray();
                byLine.put(r.getInt(0), words);
                lines.put(new JSONArray().put(r.getInt(0)).put(r.getString(1)).put(r.getInt(2))
                        .put(r.isNull(3) ? null : r.getInt(3)).put(words));
            }
        }
        try (Cursor r = d.rawQuery("SELECT line, glyph, surah, ayah, is_end FROM words WHERE page = ? ORDER BY id", arg)) {
            while (r.moveToNext()) {
                JSONArray words = byLine.get(r.getInt(0));
                if (words != null) words.put(new JSONArray().put(r.getString(1)).put(r.getInt(2) + ":" + r.getInt(3)).put(r.getInt(4) == 1));
            }
        }
        return "{\"page\":" + page + ",\"lines\":" + lines + "}";
    }
}
