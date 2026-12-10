package com.mushafi.app;

import android.app.Activity;
import android.content.Context;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * «مصحف التجويد»: the colour tajweed page fonts (KFGQPC V4, published by QUL) are fetched once on
 * request from the project's GitHub release. Every font is checked against the size and SHA-256 in
 * assets/mushaf/tajweed-v4.json before the set is used, then served to the reader from the phone.
 */
final class MushafTajweed {
    static final String URL_ZIP = "https://github.com/mohammid2030-del/mushafi/releases/download/mushaf-tajweed-v4/mushaf-tajweed-v4.zip";
    static final long APPROX_SIZE = 50_965_893L;
    private static final long MAX_SIZE = 64L << 20;
    private static final String DIR = "mushaf-tajweed-v4", MARK = ".ok";

    private final Activity activity;
    private final WebView web;
    private volatile boolean busy, cancel;

    MushafTajweed(Activity activity, WebView web) { this.activity = activity; this.web = web; }

    static File dir(Context c) { return new File(c.getFilesDir(), DIR); }

    static boolean ready(Context c) { return new File(dir(c), MARK).isFile(); }

    /** The verified font for a reader request such as "p50.woff2", or null. */
    static File font(Context c, String name) {
        if (name == null || !name.matches("p[1-9][0-9]{0,2}\\.woff2?") || !ready(c)) return null;
        File f = new File(dir(c), name);
        return f.isFile() ? f : null;
    }

    String state() {
        try {
            return new JSONObject().put("ready", ready(activity)).put("busy", busy).put("size", APPROX_SIZE).toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    private static Map<String, String[]> manifest(Context c) throws Exception {
        try (InputStream in = c.getAssets().open("mushaf/tajweed-v4.json"); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            JSONObject files = new JSONObject(out.toString("UTF-8")).getJSONObject("files");
            Map<String, String[]> result = new HashMap<>();
            java.util.Iterator<String> keys = files.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                result.put(k, new String[]{String.valueOf(files.getJSONArray(k).getLong(0)), files.getJSONArray(k).getString(1)});
            }
            return result;
        }
    }

    private static void wipe(File f) {
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) wipe(k);
        f.delete();
    }

    void delete() {
        if (busy) return;
        wipe(dir(activity));
        send("deleted", -1);
    }

    void cancel() { cancel = true; }

    void download() {
        if (busy || ready(activity)) { if (ready(activity)) send("ready", 100); return; }
        busy = true;
        cancel = false;
        new Thread(() -> {
            File tmp = new File(activity.getFilesDir(), DIR + ".part");
            HttpURLConnection c = null;
            try {
                wipe(tmp);
                if (!tmp.mkdirs()) throw new IOException("dir");
                Map<String, String[]> expected = manifest(activity);
                c = (HttpURLConnection) new URL(URL_ZIP).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                c.setRequestProperty("User-Agent", "Mushafi-Android");
                if (c.getResponseCode() != 200) throw new IOException("http " + c.getResponseCode());
                long total = c.getContentLengthLong() > 0 ? c.getContentLengthLong() : APPROX_SIZE;
                if (total > MAX_SIZE) throw new IOException("size");
                final long size = total;
                final long[] got = {0};
                final int[] last = {-1};
                InputStream counted = new FilterInputStream(c.getInputStream()) {
                    @Override public int read(byte[] b, int off, int len) throws IOException {
                        if (cancel) throw new IOException("cancel");
                        int n = super.read(b, off, len);
                        if (n > 0) {
                            got[0] += n;
                            if (got[0] > MAX_SIZE) throw new IOException("size");
                            int pct = (int) Math.min(99, got[0] * 100 / size);
                            if (pct != last[0]) { last[0] = pct; send("progress", pct); }
                        }
                        return n;
                    }
                };
                int verified = 0;
                try (ZipInputStream zip = new ZipInputStream(counted)) {
                    byte[] buf = new byte[1 << 16];
                    for (ZipEntry e; (e = zip.getNextEntry()) != null; ) {
                        String name = e.getName();
                        if (e.isDirectory() || name.contains("/") || name.contains("\\")) continue;
                        String[] want = expected.get(name);
                        boolean notice = name.equals("LICENSE.md") || name.equals("NOTICE.md");
                        if (want == null && !notice) continue;
                        MessageDigest sha = MessageDigest.getInstance("SHA-256");
                        long bytes = 0;
                        try (FileOutputStream out = new FileOutputStream(new File(tmp, name))) {
                            for (int n; (n = zip.read(buf)) > 0; ) {
                                bytes += n;
                                if (bytes > (1 << 22)) throw new IOException("entry");
                                out.write(buf, 0, n);
                                sha.update(buf, 0, n);
                            }
                        }
                        if (want == null) continue;
                        StringBuilder hex = new StringBuilder();
                        for (byte b : sha.digest()) hex.append(String.format("%02x", b));
                        if (bytes != Long.parseLong(want[0]) || !hex.toString().equals(want[1])) throw new IOException("checksum " + name);
                        verified++;
                    }
                }
                if (verified != expected.size()) throw new IOException("incomplete");
                if (!new File(tmp, MARK).createNewFile()) throw new IOException("mark");
                File target = dir(activity);
                wipe(target);
                if (!tmp.renameTo(target)) throw new IOException("rename");
                busy = false;
                send("ready", 100);
            } catch (Throwable t) {
                wipe(tmp);
                busy = false;
                send(cancel ? "cancelled" : "error", -1);
            } finally {
                if (c != null) c.disconnect();
                busy = false;
            }
        }, "mushaf-tajweed").start();
    }

    private void send(String type, int progress) {
        try {
            String js = "window.onMushafTajweed&&window.onMushafTajweed(" + new JSONObject().put("type", type).put("progress", progress) + ")";
            activity.runOnUiThread(() -> { if (!activity.isDestroyed()) web.evaluateJavascript(js, null); });
        } catch (Exception ignored) {
        }
    }
}
