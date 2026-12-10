package com.mushafi.app;

import android.app.*;
import android.content.*;
import android.os.Build;
import android.os.SystemClock;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Seasons of good («رحلتك مع رمضان» and the seasons after it): the native side of the season engine.
 * - The schedule file is read from the project's own GitHub release, and the server's clock (the Date header)
 *   is kept against the phone's uptime, so changing the phone's date does not open content early.
 * - Episode media are downloaded on request to the app's own storage, and only from that release.
 * - Season notifications (the opening, each new day) are scheduled with AlarmManager and shown by SeasonNotifyReceiver.
 */
final class SeasonNative {
    static final String BASE = "https://github.com/mohammid2030-del/mushafi/releases/download/";
    static final String CONFIG = BASE + "season-config/seasons.json";
    private static final int MAX_JSON = 2 << 20;
    private static final long MAX_MEDIA = 600L << 20;
    private static final String PREFS = "season-clock", DIR = "season-media";
    static final String CHANNEL = "season_notices_v1", ACTION = "com.mushafi.app.SEASON_NOTICE";

    private final Activity activity;
    private final WebView web;
    private volatile String downloading = "";
    private volatile boolean cancel;

    SeasonNative(Activity activity, WebView web) { this.activity = activity; this.web = web; }

    /** Only files of this project's release (the redirect to GitHub's file host is followed by the connection itself). */
    static boolean allowed(String url) { return url != null && url.startsWith(BASE) && !url.contains("..") && url.length() < 400 && url.matches("[A-Za-z0-9:/._~%-]+"); }

    private void send(String fn, String json) {
        activity.runOnUiThread(() -> { if (!activity.isDestroyed()) web.evaluateJavascript("window." + fn + "&&window." + fn + "(" + json + ")", null); });
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setInstanceFollowRedirects(true);
        c.setConnectTimeout(12000); c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", "Mushafi/Android");
        c.setUseCaches(false);
        return c;
    }

    private void keepClock(long server) {
        if (server <= 0) return;
        activity.getSharedPreferences(PREFS, 0).edit().putLong("server", server).putLong("elapsed", SystemClock.elapsedRealtime()).apply();
    }

    /** The trusted time in ms: the last server time plus the uptime since then; -1 when unknown (no sync since the phone restarted). */
    long now() {
        SharedPreferences p = activity.getSharedPreferences(PREFS, 0);
        long server = p.getLong("server", 0), at = p.getLong("elapsed", -1), up = SystemClock.elapsedRealtime();
        if (server <= 0 || at < 0 || up < at) return -1;
        return server + (up - at);
    }

    /** Fetches a JSON file of the release (the schedule, or one day's content once it is open) and the server's time. */
    void fetch(String id, String url) {
        if (id == null || !id.matches("[A-Za-z0-9_-]{1,40}")) return;
        final String target = url == null || url.isEmpty() ? CONFIG : url;
        new Thread(() -> {
            JSONObject r = new JSONObject();
            try {
                r.put("id", id);
                if (!allowed(target)) throw new IOException("blocked");
                HttpURLConnection c = open(target);
                int code = c.getResponseCode();
                long date = c.getDate();
                keepClock(date);
                r.put("status", code).put("serverTime", date > 0 ? date : -1);
                if (code == 200) {
                    try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                        byte[] b = new byte[16384]; int n, total = 0;
                        while ((n = in.read(b)) > 0) { total += n; if (total > MAX_JSON) throw new IOException("large"); out.write(b, 0, n); }
                        r.put("body", out.toString("UTF-8"));
                    }
                }
                c.disconnect();
                r.put("ok", code == 200);
            } catch (Exception e) {
                try { r.put("ok", false).put("error", true); } catch (Exception ignored) {}
            }
            send("onSeasonFetch", r.toString());
        }, "season-fetch").start();
    }

    static File dir(Context c) { File d = new File(c.getFilesDir(), DIR); if (!d.isDirectory()) d.mkdirs(); return d; }

    static File media(Context c, String name) {
        if (name == null || !name.matches("[A-Za-z0-9_-]{1,60}\\.(mp3|m4a|aac|mp4|vtt|srt|jpg|png|webp)")) return null;
        File f = new File(dir(c), name);
        return f.isFile() ? f : null;
    }

    String downloads() {
        JSONArray a = new JSONArray();
        File[] files = dir(activity).listFiles();
        if (files != null) for (File f : files) if (!f.getName().endsWith(".part")) a.put(f.getName());
        try { return new JSONObject().put("files", a).put("busy", downloading).toString(); } catch (Exception e) { return "{}"; }
    }

    void download(String name, String url) {
        if (!downloading.isEmpty() || !allowed(url) || name == null || !name.matches("[A-Za-z0-9_-]{1,60}\\.(mp3|m4a|aac|mp4|vtt|srt|jpg|png|webp)")) return;
        downloading = name; cancel = false;
        new Thread(() -> {
            File part = new File(dir(activity), name + ".part"), done = new File(dir(activity), name);
            boolean ok = false;
            try {
                HttpURLConnection c = open(url);
                if (c.getResponseCode() != 200) throw new IOException("http");
                long size = c.getContentLengthLong();
                if (size > MAX_MEDIA) throw new IOException("large");
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                    byte[] b = new byte[65536]; int n; long got = 0, last = 0;
                    while ((n = in.read(b)) > 0) {
                        if (cancel) throw new IOException("cancel");
                        got += n; if (got > MAX_MEDIA) throw new IOException("large");
                        out.write(b, 0, n);
                        long t = SystemClock.elapsedRealtime();
                        if (t - last > 400) { last = t; send("onSeasonDownload", new JSONObject().put("name", name).put("got", got).put("size", size).put("state", "progress").toString()); }
                    }
                }
                c.disconnect();
                ok = part.renameTo(done);
            } catch (Exception ignored) {
            } finally {
                if (!ok) part.delete();
                downloading = "";
                try { send("onSeasonDownload", new JSONObject().put("name", name).put("state", ok ? "done" : cancel ? "cancelled" : "error").toString()); } catch (Exception ignored) {}
            }
        }, "season-download").start();
    }

    void cancel() { cancel = true; }

    void delete(String name) { File f = media(activity, name); if (f != null) f.delete(); }

    /** Replaces the season's notifications: [{id, at, title, body}], at most 60, only future ones. */
    static void schedule(Context c, String json) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        SharedPreferences p = c.getSharedPreferences("season-notices", 0);
        int old = p.getInt("count", 0);
        for (int i = 0; i < old; i++) am.cancel(pending(c, i, null));
        int count = 0;
        try {
            JSONArray a = new JSONArray(json == null ? "[]" : json);
            long now = System.currentTimeMillis();
            for (int i = 0; i < a.length() && count < 60; i++) {
                JSONObject o = a.getJSONObject(i);
                long at = o.optLong("at");
                if (at <= now) continue;
                Intent intent = new Intent(c, SeasonNotifyReceiver.class).setAction(ACTION)
                    .putExtra("title", o.optString("title").substring(0, Math.min(80, o.optString("title").length())))
                    .putExtra("body", o.optString("body").substring(0, Math.min(200, o.optString("body").length())))
                    .putExtra("n", count);
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending(c, count, intent));
                count++;
            }
        } catch (Exception ignored) {}
        p.edit().putInt("count", count).apply();
    }

    private static PendingIntent pending(Context c, int n, Intent intent) {
        if (intent == null) intent = new Intent(c, SeasonNotifyReceiver.class).setAction(ACTION);
        return PendingIntent.getBroadcast(c, 9100 + n, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void notify(Context c, Intent intent) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, UiLocale.text(c, "مواسم الخير"), NotificationManager.IMPORTANCE_DEFAULT);
            ch.setShowBadge(true); nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(c, MainActivity.class).putExtra("openSeason", true).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent content = PendingIntent.getActivity(c, 9190, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setSmallIcon(AppIdentity.notificationIcon(c)).setColor(AppIdentity.notificationColor(c))
            .setContentTitle(intent.getStringExtra("title")).setContentText(intent.getStringExtra("body"))
            .setStyle(new Notification.BigTextStyle().bigText(intent.getStringExtra("body")))
            .setContentIntent(content).setAutoCancel(true);
        try { nm.notify(9200 + intent.getIntExtra("n", 0), b.build()); } catch (SecurityException ignored) {}
    }
}
