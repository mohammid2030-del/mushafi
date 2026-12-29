package com.mushafi.app;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.webkit.WebView;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;

/** «اكتشف الآية»: records a few seconds and writes what was recited, all on the phone. Audio is never saved. */
final class AyahFinder {
    static final int PERMISSION_CODE = 93;
    private static final String MODEL = "ayah-model.bin";
    // Downloaded once on first use and checked byte for byte (whisper-base-ar-quran, q5_0, whisper.cpp v1.9.6).
    private static final String MODEL_URL = "https://github.com/mohammid2030-del/mushafi/releases/download/ayah-model-v1/ayah-model.bin";
    private static final long MODEL_SIZE = 55295433L;
    private static final String MODEL_SHA256 = "d4bcd37779afc6425d4534aadb71621c3c6483c81a3c60c63021e879fecef3cc";
    private static final int RATE = 16000, MAX_SECONDS = 9, MIN_SECONDS = 3;
    private static boolean libraryLoaded;
    static {
        try { System.loadLibrary("ayahfinder"); libraryLoaded = true; } catch (Throwable ignored) { libraryLoaded = false; }
    }
    private static native boolean nativeLoad(String path);
    private static native byte[] nativeHear(float[] pcm, int threads);

    private final Activity activity;
    private final WebView web;
    private volatile boolean stop, cancel, busy;

    AyahFinder(Activity activity, WebView web) { this.activity = activity; this.web = web; }

    boolean available() { return libraryLoaded; }

    private File modelFile() { return new File(activity.getFilesDir(), MODEL); }
    boolean modelReady() { File f = modelFile(); return f.exists() && f.length() == MODEL_SIZE; }

    void start() {
        if (!available()) return;
        if (busy) { error("busy"); return; }
        if (!modelReady()) {
            try { send(new JSONObject().put("type", "need-model").put("size", MODEL_SIZE)); } catch (Exception ignored) { }
            return;
        }
        if (activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            activity.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, PERMISSION_CODE);
            return;
        }
        begin();
    }

    void permissionResult() {
        if (activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) begin();
        else error("permission");
    }

    /** Fetch the speech model once (about 53 MB), verify its SHA-256, then start listening. */
    void download() {
        if (!available()) return;
        if (busy) { error("busy"); return; }
        busy = true; cancel = false;
        new Thread(() -> {
            File part = new File(activity.getFilesDir(), MODEL + ".part");
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(MODEL_URL).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20000); c.setReadTimeout(30000);
                c.setRequestProperty("User-Agent", "Mushafi-Android");
                if (c.getResponseCode() != 200) throw new Exception("http " + c.getResponseCode());
                MessageDigest sha = MessageDigest.getInstance("SHA-256");
                long got = 0; int lastPct = -1;
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(part)) {
                    byte[] buf = new byte[1 << 16]; int r;
                    while ((r = in.read(buf)) > 0) {
                        if (cancel) throw new InterruptedException();
                        out.write(buf, 0, r); sha.update(buf, 0, r); got += r;
                        if (got > MODEL_SIZE) throw new Exception("size");
                        int pct = (int) (got * 100 / MODEL_SIZE);
                        if (pct != lastPct) { lastPct = pct; send(new JSONObject().put("type", "download").put("progress", pct)); }
                    }
                }
                StringBuilder hex = new StringBuilder();
                for (byte b : sha.digest()) hex.append(String.format("%02x", b));
                if (got != MODEL_SIZE || !hex.toString().equals(MODEL_SHA256)) throw new Exception("checksum");
                if (!part.renameTo(modelFile())) throw new Exception("rename");
                busy = false;
                send(new JSONObject().put("type", "model-ready"));
            } catch (InterruptedException e) {
                part.delete();
            } catch (Throwable t) {
                part.delete();
                if (!cancel) error("download");
            } finally {
                if (c != null) c.disconnect();
                busy = false;
            }
        }, "ayah-model").start();
    }

    void stop() { stop = true; }
    void cancel() { cancel = true; stop = true; }
    void pause() { if (busy) { cancel(); error("paused"); } }

    private void begin() {
        busy = true; stop = false; cancel = false;
        new Thread(this::run, "ayah-finder").start();
    }

    private void run() {
        try {
            File model = modelFile();
            if (!modelReady()) { error("model"); return; }
            if (cancel) return;
            // load the model while the microphone is already listening, so the first open never waits on it
            final boolean[] loaded = {false};
            final String path = model.getAbsolutePath();
            Thread loader = new Thread(() -> { try { loaded[0] = nativeLoad(path); } catch (Throwable t) { loaded[0] = false; } }, "ayah-load");
            loader.start();
            float[] pcm = record();
            if (cancel || pcm == null) return;
            stage("thinking");
            loader.join();
            if (!loaded[0]) { error("model"); return; }
            int threads = Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() - 1));
            byte[] raw = nativeHear(pcm, threads);
            if (cancel) return;
            String text = new String(raw == null ? new byte[0] : raw, StandardCharsets.UTF_8).trim();
            send(new JSONObject().put("type", "heard").put("text", text));
        } catch (Throwable t) {
            if (!cancel) error("model");
        } finally {
            busy = false;
        }
    }

    private float[] record() throws Exception {
        int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        AudioRecord rec;
        try {
            rec = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, RATE));
            if (rec.getState() != AudioRecord.STATE_INITIALIZED) throw new Exception("mic");
            rec.startRecording();
        } catch (Exception e) { error("mic"); return null; }
        stage("listening");
        short[] all = new short[RATE * MAX_SECONDS];
        short[] chunk = new short[RATE / 10];
        int n = 0;
        try {
            while (n < all.length && !cancel && !(stop && n >= RATE * MIN_SECONDS)) {
                int r = rec.read(chunk, 0, chunk.length);
                if (r <= 0) break;
                int take = Math.min(r, all.length - n);
                System.arraycopy(chunk, 0, all, n, take);
                n += take;
                double sum = 0;
                for (int i = 0; i < r; i++) sum += (double) chunk[i] * chunk[i];
                double rms = Math.sqrt(sum / r) / 32768.0;
                send(new JSONObject().put("type", "level").put("value", Math.round(rms * 1000) / 1000.0));
            }
        } finally {
            try { rec.stop(); } catch (Exception ignored) { }
            rec.release();
        }
        float[] pcm = new float[n];
        for (int i = 0; i < n; i++) pcm[i] = all[i] / 32768f;
        return pcm;
    }

    private void stage(String s) { try { send(new JSONObject().put("type", "stage").put("stage", s)); } catch (Exception ignored) { } }
    private void error(String code) { try { send(new JSONObject().put("type", "error").put("code", code)); } catch (Exception ignored) { } }
    private void send(JSONObject event) {
        final String js = "window.onAyahFinder&&window.onAyahFinder(" + event.toString().replace("\u2028", "\\u2028").replace("\u2029", "\\u2029") + ")";
        activity.runOnUiThread(() -> { if (!activity.isDestroyed()) web.evaluateJavascript(js, null); });
    }
}
