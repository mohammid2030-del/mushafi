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
import java.nio.charset.StandardCharsets;

/** «اكتشف الآية»: records a few seconds and writes what was recited, all on the phone. Audio is never saved. */
final class AyahFinder {
    static final int PERMISSION_CODE = 93;
    private static final String MODEL = "ayah-model.bin";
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
    private Boolean hasModel;

    AyahFinder(Activity activity, WebView web) { this.activity = activity; this.web = web; }

    boolean available() {
        if (!libraryLoaded) return false;
        if (hasModel == null) {
            try (InputStream in = activity.getAssets().open(MODEL)) { hasModel = true; } catch (Exception e) { hasModel = false; }
        }
        return hasModel;
    }

    void start() {
        if (!available() || busy) return;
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

    void stop() { stop = true; }
    void cancel() { cancel = true; stop = true; }
    void pause() { if (busy) { cancel(); error("paused"); } }

    private void begin() {
        busy = true; stop = false; cancel = false;
        new Thread(this::run, "ayah-finder").start();
    }

    private void run() {
        try {
            File model = new File(activity.getFilesDir(), MODEL);
            if (!model.exists() || model.length() < 1000) {
                stage("preparing");
                File tmp = new File(activity.getFilesDir(), MODEL + ".part");
                try (InputStream in = activity.getAssets().open(MODEL); FileOutputStream out = new FileOutputStream(tmp)) {
                    byte[] buf = new byte[1 << 16]; int r;
                    while ((r = in.read(buf)) > 0) out.write(buf, 0, r);
                }
                if (!tmp.renameTo(model)) throw new Exception("copy");
            }
            if (cancel) return;
            if (!nativeLoad(model.getAbsolutePath())) { error("model"); return; }
            float[] pcm = record();
            if (cancel || pcm == null) return;
            stage("thinking");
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
