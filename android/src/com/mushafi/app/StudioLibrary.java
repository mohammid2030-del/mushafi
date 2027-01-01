package com.mushafi.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;

/**
 * «استديو مصحفي»: its full-size photographs and films. Each is fetched once, on first use, from the project's GitHub release,
 * checked against the size and SHA-256 in assets/studio/library.json, and kept in the phone's cache (the system may clear it).
 */
final class StudioLibrary {
    interface Stop { boolean now(); }

    private static JSONObject files; private static String base;
    private static final Map<String, Object> locks = new HashMap<>();

    private static synchronized JSONObject files(Context c) throws IOException {
        if (files == null) try (InputStream in = c.getAssets().open("studio/library.json"); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] b = new byte[16384]; for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            JSONObject o = new JSONObject(out.toString("UTF-8")); base = o.getString("base"); files = o.getJSONObject("files");
        } catch (org.json.JSONException e) { throw new IOException(e); }
        return files;
    }
    private static synchronized Object lock(String name) { Object o = locks.get(name); if (o == null) locks.put(name, o = new Object()); return o; }

    /** Whether an asset path such as "studio/camels.jpg" or "studio/v/camels.mp4" belongs to the library. */
    static boolean has(Context c, String path) { try { return path.startsWith("studio/") && files(c).has(path.substring(7)); } catch (IOException e) { return false; } }

    /** The checked file on the phone, fetched first if it is not there yet. */
    static File file(Context c, String path, Stop stop) throws IOException {
        String name = path.substring(7); JSONArray want = files(c).optJSONArray(name); if (want == null) throw new IOException("unknown");
        File dir = new File(c.getCacheDir(), "studio-library-1"), f = new File(dir, name.replace('/', '-')); long size = want.optLong(0);
        synchronized (lock(name)) {
            if (f.length() == size) return f;
            if (!dir.isDirectory() && !dir.mkdirs() && !dir.isDirectory()) throw new IOException("dir");
            if (dir.getUsableSpace() < size + 20_000_000L) throw new IOException("ENOSPC");
            File part = new File(dir, f.getName() + ".part"); IOException last = null;
            for (int t = 0; t < 3; t++) {
                if (stop != null && stop.now()) break;
                HttpURLConnection h = null;
                try {
                    h = (HttpURLConnection) new URL(base + f.getName()).openConnection(); h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setRequestProperty("User-Agent", "Mushafi-Android");
                    if (h.getResponseCode() != 200) throw new IOException("http " + h.getResponseCode());
                    MessageDigest sha = MessageDigest.getInstance("SHA-256"); long got = 0;
                    try (InputStream in = h.getInputStream(); FileOutputStream o = new FileOutputStream(part)) {
                        byte[] b = new byte[65536]; for (int n; (n = in.read(b)) > 0; ) { if ((got += n) > size || (stop != null && stop.now())) throw new IOException("stop"); o.write(b, 0, n); sha.update(b, 0, n); }
                    }
                    StringBuilder hex = new StringBuilder(); for (byte x : sha.digest()) hex.append(String.format(java.util.Locale.ROOT, "%02x", x));
                    if (got != size || !hex.toString().equals(want.optString(1))) throw new IOException("check");
                    if (!part.renameTo(f)) throw new IOException("rename"); return f;
                } catch (IOException e) { last = e; part.delete(); } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); } finally { if (h != null) h.disconnect(); }
            }
            throw last == null ? new IOException("stop") : last;
        }
    }

    /** For the page: nothing is fetched until the stream is read, so that one scene never holds up the page's other files. */
    static InputStream stream(Context c, String path) {
        return new InputStream() {
            private InputStream in;
            private InputStream in() throws IOException { if (in == null) in = new FileInputStream(file(c, path, null)); return in; }
            @Override public int read() throws IOException { return in().read(); }
            @Override public int read(byte[] b, int off, int len) throws IOException { return in().read(b, off, len); }
            @Override public long skip(long n) throws IOException { return in().skip(n); }
            @Override public int available() { try { return in == null ? 0 : in.available(); } catch (IOException e) { return 0; } }
            @Override public void close() throws IOException { if (in != null) in.close(); }
        };
    }
}
