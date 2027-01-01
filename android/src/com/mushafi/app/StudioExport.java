package com.mushafi.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.*;
import android.net.Uri;
import android.opengl.*;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Surface;
import android.view.WindowManager;
import androidx.core.content.FileProvider;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;

/**
 * «استديو مصحفي»: makes the film on the phone. The page sends the spec that studio/engine.js previews (its shaders with it),
 * and the same formulas are drawn here frame by frame, encoded as H.264 and joined with the recitation (AAC) in an MP4.
 * Works stay in the app's own storage until their owner shares, saves or deletes them. Nothing is uploaded.
 */
final class StudioExport {
    interface Emitter { void emit(String function, String json); }
    private static final int RATE = 44100, CHANNELS = 2;
    private final Activity activity;
    private final Emitter emitter;
    private volatile Thread worker;
    private volatile boolean cancelled;

    StudioExport(Activity activity, Emitter emitter) { this.activity = activity; this.emitter = emitter; }

    // ---------- the works ----------

    private File dir() throws IOException {
        File d = new File(activity.getFilesDir(), "studio");
        if (!d.isDirectory() && !d.mkdirs()) throw new IOException("dir");
        return d;
    }
    private static boolean good(String id) { return id != null && id.matches("st[a-z0-9]{4,16}"); }
    private File find(String id) {
        if (!good(id)) return null;
        for (String e : new String[]{".mp4", ".jpg"}) { File f = new File(new File(activity.getFilesDir(), "studio"), id + e); if (f.isFile()) return f; }
        return null;
    }
    private static String mime(File f) { return f.getName().endsWith(".mp4") ? "video/mp4" : "image/jpeg"; }
    private void state(String id, String more) { emitter.emit("onStudio", "{\"id\":\"" + (good(id) ? id : "") + "\"," + more + "}"); }

    void delete(String id) { File f = find(id); if (f != null) f.delete(); }

    void image(String id, String base64) {
        if (!good(id) || base64 == null || base64.length() > 40_000_000) { state(id, "\"state\":\"error\",\"code\":\"make\""); return; }
        new Thread(() -> {
            try {
                byte[] b = Base64.decode(base64, Base64.DEFAULT);
                File tmp = new File(dir(), id + ".part");
                try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(b); }
                if (!tmp.renameTo(new File(dir(), id + ".jpg"))) throw new IOException("rename");
                state(id, "\"state\":\"done\"");
            } catch (Exception e) { state(id, "\"state\":\"error\",\"code\":\"" + code(e) + "\""); }
        }).start();
    }

    void share(String id) {
        File f = find(id);
        if (f == null) { state(id, "\"state\":\"gallery\",\"ok\":false"); return; }
        Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".updates", f, f.getName().endsWith(".mp4") ? "Mushafi.mp4" : "Mushafi.jpg");
        Intent send = new Intent(Intent.ACTION_SEND).setType(mime(f)).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(android.content.ClipData.newRawUri(null, uri));
        activity.runOnUiThread(() -> { try { activity.startActivity(Intent.createChooser(send, null)); } catch (Exception e) { state(id, "\"state\":\"gallery\",\"ok\":false"); } });
    }

    void gallery(String id) {
        File f = find(id);
        if (f == null) { state(id, "\"state\":\"gallery\",\"ok\":false"); return; }
        if (Build.VERSION.SDK_INT < 29) { share(id); return; }   // older phones would need a storage permission: their share list can save it
        new Thread(() -> {
            boolean film = f.getName().endsWith(".mp4"); ContentResolver r = activity.getContentResolver(); Uri uri = null;
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, "Mushafi-" + id + (film ? ".mp4" : ".jpg")); v.put(MediaStore.MediaColumns.MIME_TYPE, mime(f));
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, (film ? "Movies" : "Pictures") + "/Mushafi"); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                uri = r.insert(film ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                try (InputStream in = new FileInputStream(f); OutputStream out = r.openOutputStream(uri)) { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n); }
                v.clear(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); r.update(uri, v, null, null);
                state(id, "\"state\":\"gallery\",\"ok\":true");
            } catch (Exception e) { if (uri != null) try { r.delete(uri, null, null); } catch (Exception ignored) { } state(id, "\"state\":\"gallery\",\"ok\":false"); }
        }).start();
    }

    // ---------- the film ----------

    void cancel() { cancelled = true; }

    private final HashMap<String, Boolean> sizes = new HashMap<>();
    /** Whether this phone's own encoder takes a film of this size (4K is not everywhere). */
    synchronized boolean can(int w, int h) {
        Boolean known = sizes.get(w + "x" + h); if (known != null) return known;
        MediaCodec c = null; boolean ok = false;
        try { c = MediaCodec.createEncoderByType("video/avc"); ok = c.getCodecInfo().getCapabilitiesForType("video/avc").getVideoCapabilities().isSizeSupported(w, h); } catch (Exception ignored) { } finally { if (c != null) c.release(); }
        sizes.put(w + "x" + h, ok); return ok;
    }
    /** Free space the film needs: itself, its copy in Photos, and a little over. */
    private static long room(JSONObject s) throws Exception { return Math.max(150_000_000L, (long) (rate(s) / 8.0 * s.getDouble("dur") * 2.2)); }
    private static int rate(JSONObject s) throws Exception { return (int) Math.min(40_000_000L, Math.max(1_000_000L, s.optLong("rate", s.getInt("W") * (long) s.getInt("H") * 6))); }

    synchronized void export(String json) {
        String id = ""; JSONObject s;
        try { s = new JSONObject(json); id = s.getString("id"); if (!good(id)) throw new Exception("id"); } catch (Exception e) { state(id, "\"state\":\"error\",\"code\":\"make\""); return; }
        final Thread before = worker; final String name = id; cancelled = true;
        awake(true);
        worker = new Thread(() -> {
            try { if (before != null) before.join(); } catch (InterruptedException e) { return; }
            cancelled = false; File tmp = null;
            try {
                tmp = new File(dir(), name + ".part"); if (dir().getUsableSpace() < room(s)) throw new IOException("ENOSPC");
                render(s, tmp, p -> state(name, "\"state\":\"progress\",\"p\":" + p));
                if (cancelled) { tmp.delete(); return; }
                if (!tmp.renameTo(new File(dir(), name + ".mp4"))) throw new IOException("rename");
                state(name, "\"state\":\"done\"");
            } catch (Throwable e) {
                if (tmp != null) tmp.delete();
                if (!cancelled) { android.util.Log.e("MushafiStudio", "export", e); state(name, "\"state\":\"error\",\"code\":\"" + code(e) + "\""); }
            } finally { awake(false); }
        }, "studio-export");
        worker.start();
    }
    private void awake(boolean on) { activity.runOnUiThread(() -> { if (on) activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
    private static final class NetError extends IOException { NetError(Throwable e) { super(e); } }
    private static String code(Throwable e) { return e instanceof NetError ? "net" : String.valueOf(e.getMessage()).contains("ENOSPC") ? "space" : "make"; }

    interface Progress { void at(double p); }

    private void render(JSONObject s, File out, Progress progress) throws Exception {
        final int W = s.getInt("W"), H = s.getInt("H"), fps = s.getInt("fps"); final double dur = s.getDouble("dur");
        if (W < 16 || H < 16 || W > 3840 || H > 3840 || !(dur > 0 && dur <= 151.5)) throw new Exception("size");
        List<byte[]> sound = new ArrayList<>(); List<MediaCodec.BufferInfo> soundInfo = new ArrayList<>();
        scenes(s.getJSONArray("scenes"), progress); if (cancelled) return;
        MediaFormat soundFormat = encodeAudio(mix(s.getJSONArray("audio"), dur, progress), sound, soundInfo);
        if (cancelled) return;
        progress.at(.15);

        MediaFormat f = MediaFormat.createVideoFormat("video/avc", W, H);
        f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
        f.setInteger(MediaFormat.KEY_BIT_RATE, rate(s)); f.setInteger(MediaFormat.KEY_FRAME_RATE, fps); f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2);
        MediaCodec enc = MediaCodec.createEncoderByType("video/avc"); MediaMuxer mux = null; Gl gl = null; Surface in = null; boolean muxing = false;
        try {
            enc.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); in = enc.createInputSurface(); enc.start();
            gl = new Gl(in, s, W, H); mux = new MediaMuxer(out.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            final int frames = (int) Math.round(dur * fps); int vt = -1, at = -1, si = 0, sent = 0; boolean ended = false; MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            long quiet = System.nanoTime();
            while (!ended) {
                if (cancelled) return;
                if (sent < frames) { gl.draw(sent / (double) fps); EGLExt.eglPresentationTimeANDROID(gl.display, gl.surface, sent * 1_000_000_000L / fps); if (!EGL14.eglSwapBuffers(gl.display, gl.surface)) throw new Exception("swap"); sent++; if (sent % 15 == 0) progress.at(.15 + .84 * sent / frames); if (sent == frames) enc.signalEndOfInputStream(); }
                for (;;) {
                    int i = enc.dequeueOutputBuffer(info, sent < frames ? 0 : 20_000);
                    if (i == MediaCodec.INFO_TRY_AGAIN_LATER) { if (System.nanoTime() - quiet > 20_000_000_000L) throw new Exception("stalled"); break; }
                    quiet = System.nanoTime();
                    if (i == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) { vt = mux.addTrack(enc.getOutputFormat()); at = mux.addTrack(soundFormat); mux.start(); muxing = true; continue; }
                    if (i < 0) continue;
                    ByteBuffer b = enc.getOutputBuffer(i);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0 && info.size > 0) {
                        if (!muxing) throw new Exception("format");
                        for (; si < sound.size() && soundInfo.get(si).presentationTimeUs <= info.presentationTimeUs; si++) mux.writeSampleData(at, ByteBuffer.wrap(sound.get(si)), soundInfo.get(si));
                        b.position(info.offset).limit(info.offset + info.size); mux.writeSampleData(vt, b, info);
                    }
                    enc.releaseOutputBuffer(i, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) { ended = true; break; }
                }
            }
            for (; si < sound.size() && soundInfo.get(si).presentationTimeUs < dur * 1e6; si++) mux.writeSampleData(at, ByteBuffer.wrap(sound.get(si)), soundInfo.get(si));
            mux.stop(); muxing = false;
        } finally {
            if (gl != null) gl.free(); try { enc.stop(); } catch (Exception ignored) { } enc.release(); if (in != null) in.release();
            if (mux != null) { if (muxing) try { mux.stop(); } catch (Exception ignored) { } mux.release(); }
        }
    }

    // ---------- the recitation: each verse's own recording, decoded and placed on one 44.1 kHz stereo track ----------

    /** The scenes' films and photographs, all on the phone before the film begins (three at a time). */
    private void scenes(JSONArray list, Progress progress) throws Exception {
        java.util.LinkedHashSet<String> need = new java.util.LinkedHashSet<>();
        for (int i = 0; i < list.length(); i++) { JSONObject c = list.getJSONObject(i); need.add(c.getString("src")); if (!c.optString("film").isEmpty()) need.add(c.getString("film")); }
        java.util.concurrent.ExecutorService pool = java.util.concurrent.Executors.newFixedThreadPool(3); List<java.util.concurrent.Future<File>> jobs = new ArrayList<>(); int n = 0;
        try {
            for (String src : need) { if (!StudioLibrary.has(activity, src)) throw new Exception("src"); jobs.add(pool.submit(() -> StudioLibrary.file(activity, src, () -> cancelled))); }
            for (java.util.concurrent.Future<File> j : jobs) { try { j.get(); } catch (java.util.concurrent.ExecutionException e) { if (cancelled) return; Throwable w = e.getCause(); if (w instanceof IOException && !"ENOSPC".equals(w.getMessage())) throw new NetError((IOException) w); throw new Exception(w == null ? null : w.getMessage()); } progress.at(.1 * ++n / jobs.size()); }
        } finally { pool.shutdownNow(); }
    }
    private short[] mix(JSONArray list, double dur, Progress progress) throws Exception {
        short[] all = new short[(int) (dur * RATE) * CHANNELS];
        for (int i = 0; i < list.length(); i++) {
            JSONObject a = list.getJSONObject(i); String url = a.getString("url");
            if (!url.startsWith("https://")) throw new Exception("url");
            File f = new File(activity.getCacheDir(), "studio-audio.mp3");
            try { fetch(url, f); } catch (IOException e) { throw new NetError(e); }
            if (cancelled) return all;
            decode(f, all, (int) Math.round(a.getDouble("at") * RATE), (int) ((a.getDouble("len") + .05) * RATE)); f.delete();
            progress.at(.1 + .04 * (i + 1) / list.length());
        }
        return all;
    }
    private void fetch(String url, File to) throws IOException {
        IOException last = null;
        for (int t = 0; t < 3 && !cancelled; t++) {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(url).openConnection(); c.setConnectTimeout(15000); c.setReadTimeout(20000);
                if (c.getResponseCode() != 200) throw new IOException("http " + c.getResponseCode());
                long want = c.getContentLength(), got = 0;
                try (InputStream in = c.getInputStream(); FileOutputStream o = new FileOutputStream(to)) { byte[] b = new byte[32768]; int n; while ((n = in.read(b)) > 0) { o.write(b, 0, n); got += n; if (got > 30_000_000 || cancelled) throw new IOException("stop"); } }
                if (want > 0 && got != want) throw new IOException("short");
                return;
            } catch (IOException e) { last = e; } finally { if (c != null) c.disconnect(); }
        }
        throw last == null ? new IOException("stop") : last;
    }
    private void decode(File f, short[] all, int start, int limit) throws Exception {
        MediaExtractor x = new MediaExtractor(); MediaCodec c = null;
        try {
            x.setDataSource(f.getPath()); MediaFormat m = x.getTrackFormat(0); x.selectTrack(0); c = MediaCodec.createDecoderByType(m.getString(MediaFormat.KEY_MIME)); c.configure(m, null, null, 0); c.start();
            int rate = m.getInteger(MediaFormat.KEY_SAMPLE_RATE), ch = m.getInteger(MediaFormat.KEY_CHANNEL_COUNT); boolean in = false, out = false; MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            double pos = 0; float pl = 0, pr = 0; long n = 0; int o = 0; long quiet = System.nanoTime();   // linear resampling: "pos" is the next output sample, counted in source samples
            while (!out) {
                if (cancelled) return;
                if (!in) { int i = c.dequeueInputBuffer(5000); if (i >= 0) { int k = x.readSampleData(c.getInputBuffer(i), 0); if (k < 0) { c.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); in = true; } else { c.queueInputBuffer(i, 0, k, x.getSampleTime(), 0); x.advance(); } } }
                int i = c.dequeueOutputBuffer(info, 5000);
                if (i == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) { MediaFormat g = c.getOutputFormat(); rate = g.getInteger(MediaFormat.KEY_SAMPLE_RATE); ch = g.getInteger(MediaFormat.KEY_CHANNEL_COUNT); continue; }
                if (i < 0) { if (System.nanoTime() - quiet > 15_000_000_000L) throw new Exception("decoder"); continue; }
                quiet = System.nanoTime(); ByteBuffer b = c.getOutputBuffer(i); b.position(info.offset).limit(info.offset + info.size); java.nio.ShortBuffer q = b.slice().order(ByteOrder.nativeOrder()).asShortBuffer(); double step = rate / (double) RATE;
                for (int k = q.remaining() / ch; k > 0; k--) {
                    float l = q.get(), r = ch > 1 ? q.get() : l; for (int z = 2; z < ch; z++) q.get();
                    if (n == 0) { pl = l; pr = r; }
                    for (; pos <= n; pos += step, o++) { double w = 1 - (n - pos); int j = (start + o) * 2; if (o < limit && j >= 0 && j + 1 < all.length) { all[j] = add(all[j], pl + (l - pl) * w); all[j + 1] = add(all[j + 1], pr + (r - pr) * w); } }
                    pl = l; pr = r; n++;
                }
                c.releaseOutputBuffer(i, false); if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) out = true;
            }
            if (o < RATE / 5) throw new Exception("empty audio");
        } finally { if (c != null) { try { c.stop(); } catch (Exception ignored) { } c.release(); } x.release(); }
    }
    private static short add(short a, double b) { return (short) Math.max(-32768, Math.min(32767, Math.round(a + b))); }

    private MediaFormat encodeAudio(short[] pcm, List<byte[]> out, List<MediaCodec.BufferInfo> infos) throws Exception {
        MediaFormat f = MediaFormat.createAudioFormat("audio/mp4a-latm", RATE, CHANNELS); f.setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC); f.setInteger(MediaFormat.KEY_BIT_RATE, 192_000); f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384);
        MediaCodec c = MediaCodec.createEncoderByType("audio/mp4a-latm"); MediaFormat made = null;
        try {
            c.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); c.start(); int at = 0; boolean in = false; MediaCodec.BufferInfo info = new MediaCodec.BufferInfo(); long quiet = System.nanoTime();
            for (;;) {
                if (cancelled) return null;
                if (!in) { int i = c.dequeueInputBuffer(5000); if (i >= 0) { ByteBuffer b = c.getInputBuffer(i); b.clear(); int n = Math.min(b.remaining() / 4 * 2, pcm.length - at); b.order(ByteOrder.nativeOrder()).asShortBuffer().put(pcm, at, n); long us = at / 2 * 1_000_000L / RATE; at += n; in = at >= pcm.length; c.queueInputBuffer(i, 0, n * 2, us, in ? MediaCodec.BUFFER_FLAG_END_OF_STREAM : 0); } }
                int i = c.dequeueOutputBuffer(info, 5000);
                if (i == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) { made = c.getOutputFormat(); continue; }
                if (i < 0) { if (System.nanoTime() - quiet > 15_000_000_000L) throw new Exception("encoder"); continue; }
                quiet = System.nanoTime();
                if ((info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0 && info.size > 0) { byte[] d = new byte[info.size]; ByteBuffer b = c.getOutputBuffer(i); b.position(info.offset); b.get(d); out.add(d); MediaCodec.BufferInfo k = new MediaCodec.BufferInfo(); k.set(0, d.length, info.presentationTimeUs, MediaCodec.BUFFER_FLAG_KEY_FRAME); infos.add(k); }
                c.releaseOutputBuffer(i, false); if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) return made;
            }
        } finally { try { c.stop(); } catch (Exception ignored) { } c.release(); }
    }

    // ---------- the painter: the formulas of studio/engine.js, with its own shaders ----------

    private final class Gl {
        final EGLDisplay display; final EGLContext context; final EGLSurface surface;
        final JSONObject s; final JSONArray scenes; final List<JSONObject> quads = new ArrayList<>(); final int W, H, bg, qd; final double dur, cross, shade; final int max;
        final HashMap<String, Integer> where = new HashMap<>(); final HashMap<String, int[]> pics = new HashMap<>(); final int[] words; final HashMap<String, Film> films = new HashMap<>(); int oes;

        Gl(Surface out, JSONObject s, int W, int H) throws Exception {
            this.s = s; this.W = W; this.H = H; scenes = s.getJSONArray("scenes"); dur = s.getDouble("dur"); cross = s.getDouble("cross"); shade = s.getDouble("shade");
            JSONArray q = s.getJSONArray("quads"); for (int i = 0; i < q.length(); i++) quads.add(q.getJSONObject(i)); words = new int[quads.size()];
            display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY); int[] v = new int[2]; if (!EGL14.eglInitialize(display, v, 0, v, 1)) throw new Exception("egl");
            EGLConfig[] c = new EGLConfig[1]; int[] n = new int[1];
            EGL14.eglChooseConfig(display, new int[]{EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, 0x3142 /* EGL_RECORDABLE_ANDROID */, 1, EGL14.EGL_NONE}, 0, c, 0, 1, n, 0); if (n[0] < 1) throw new Exception("config");
            context = EGL14.eglCreateContext(display, c[0], EGL14.EGL_NO_CONTEXT, new int[]{EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE}, 0); surface = EGL14.eglCreateWindowSurface(display, c[0], out, new int[]{EGL14.EGL_NONE}, 0);
            if (!EGL14.eglMakeCurrent(display, surface, surface, context)) throw new Exception("current");
            JSONObject sh = s.getJSONObject("shaders"); bg = program(sh.getString("vs"), sh.getString("bg")); qd = program(sh.getString("vs"), sh.getString("qd")); GLES20.glGetIntegerv(GLES20.GL_MAX_TEXTURE_SIZE, v, 0); max = v[0];
            FloatBuffer b = ByteBuffer.allocateDirect(32).order(ByteOrder.nativeOrder()).asFloatBuffer(); b.put(new float[]{0, 0, 1, 0, 0, 1, 1, 1}).position(0); GLES20.glEnableVertexAttribArray(0); GLES20.glVertexAttribPointer(0, 2, GLES20.GL_FLOAT, false, 0, b);
        }
        int program(String vs, String fs) throws Exception {
            int p = GLES20.glCreateProgram(); int[] ok = new int[1];
            for (int i = 0; i < 2; i++) { int o = GLES20.glCreateShader(i == 0 ? GLES20.GL_VERTEX_SHADER : GLES20.GL_FRAGMENT_SHADER); GLES20.glShaderSource(o, i == 0 ? vs : fs); GLES20.glCompileShader(o); GLES20.glGetShaderiv(o, GLES20.GL_COMPILE_STATUS, ok, 0); if (ok[0] == 0) throw new Exception("shader " + GLES20.glGetShaderInfoLog(o)); GLES20.glAttachShader(p, o); }
            GLES20.glBindAttribLocation(p, 0, "p"); GLES20.glLinkProgram(p); GLES20.glGetProgramiv(p, GLES20.GL_LINK_STATUS, ok, 0); if (ok[0] == 0) throw new Exception("link"); return p;
        }
        int u(int p, String n) { String k = p + n; Integer i = where.get(k); if (i == null) where.put(k, i = GLES20.glGetUniformLocation(p, n)); return i; }
        int texture(Bitmap b) throws Exception {
            if (b == null) throw new Exception("picture"); int[] t = new int[1]; GLES20.glGenTextures(1, t, 0); GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, t[0]);
            for (int[] k : new int[][]{{GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE}, {GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE}, {GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR}, {GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR}}) GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, k[0], k[1]);
            GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, b, 0); b.recycle(); return t[0];
        }
        int[] pic(String src) throws Exception {
            int[] p = pics.get(src); if (p != null) return p;
            if (!src.matches("studio/[a-z-]+\\.jpg")) throw new Exception("src");
            Bitmap b; try (InputStream in = new java.io.FileInputStream(StudioLibrary.file(activity, src, () -> cancelled))) { b = BitmapFactory.decodeStream(in); } if (b == null) throw new Exception("photo");
            int big = Math.max(b.getWidth(), b.getHeight()); if (big > max) b = Bitmap.createScaledBitmap(b, (int) (b.getWidth() * (long) max / big), (int) (b.getHeight() * (long) max / big), true);
            p = new int[]{0, b.getWidth(), b.getHeight()}; GLES20.glActiveTexture(GLES20.GL_TEXTURE0); p[0] = texture(b); pics.put(src, p); return p;
        }
        double clamp(double x, double a, double b) { return Math.min(b, Math.max(a, x)); }
        double ease(double x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
        void f1(int p, String n, double v) { GLES20.glUniform1f(u(p, n), (float) v); }

        void scene(JSONObject c, String k, int unit, double t) throws Exception {
            int[] pic = picture(c, t); double p = clamp((t - c.getDouble("t0") + 1.2) / (c.getDouble("t1") - c.getDouble("t0") + 2.6), 0, 1) * (c.optString("film").isEmpty() ? 1 : .3), ia = pic[1] / (double) pic[2], oa = W / (double) H, w = 1, h = 1, z = 1.04 + .1 * p;
            if (ia > oa) w = oa / ia; else h = ia / oa; w /= z; h /= z;
            GLES20.glActiveTexture(unit); GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, pic[0]);
            GLES20.glUniform4f(u(bg, "c" + k), (float) clamp(c.getDouble("x") + c.getDouble("px") * (p - .5), w / 2, 1 - w / 2), (float) clamp(c.getDouble("y") + c.getDouble("py") * (p - .5), h / 2, 1 - h / 2), (float) w, (float) h);
            GLES20.glUniform3f(u(bg, "m" + k), (float) c.getDouble("m0"), (float) c.getDouble("m1"), (float) c.getDouble("flow"));
        }
        void draw(double t) throws Exception {
            int i = 0; while (i < scenes.length() - 1 && t >= scenes.getJSONObject(i).getDouble("t1")) i++;
            JSONObject A = scenes.getJSONObject(i), B = A, n = scenes.optJSONObject(i + 1), b = i > 0 ? scenes.getJSONObject(i - 1) : null; double mx = 0;
            if (n != null && t > A.getDouble("t1") - cross / 2) { B = n; mx = ease((t - A.getDouble("t1") + cross / 2) / cross); } else if (b != null && t < A.getDouble("t0") + cross / 2) { B = b; mx = 1 - ease((t - A.getDouble("t0") + cross / 2) / cross); }
            picture(A, t); picture(B, t);   // before anything is drawn: a filmed scene draws its frame aside first
            for (String k : new ArrayList<>(films.keySet())) if (!k.equals(A.optString("film")) && !k.equals(B.optString("film"))) films.remove(k).free();
            if (pics.size() > 2) { String a = A.getString("src"), z = B.getString("src"); for (String k : new ArrayList<>(pics.keySet())) if (!k.equals(a) && !k.equals(z)) GLES20.glDeleteTextures(1, pics.remove(k), 0); }
            GLES20.glViewport(0, 0, W, H); GLES20.glDisable(GLES20.GL_BLEND); GLES20.glUseProgram(bg); GLES20.glUniform4f(u(bg, "r"), 0, 0, 1, 1);
            scene(A, "a", GLES20.GL_TEXTURE0, t); scene(B, "b", GLES20.GL_TEXTURE1, t); GLES20.glUniform1i(u(bg, "A"), 0); GLES20.glUniform1i(u(bg, "B"), 1);
            f1(bg, "t", t); f1(bg, "mx", mx); f1(bg, "fade", ease(t / .6) * ease((dur - t) / .8)); f1(bg, "asp", W / (double) H); f1(bg, "shade", shade + A.getDouble("dim") * (1 - mx) + B.getDouble("dim") * mx); f1(bg, "cy", A.getDouble("cy") * (1 - mx) + B.getDouble("cy") * mx); f1(bg, "ch", A.getDouble("ch") * (1 - mx) + B.getDouble("ch") * mx); f1(bg, "dust", s.getDouble("dust"));
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
            GLES20.glEnable(GLES20.GL_BLEND); GLES20.glBlendFunc(GLES20.GL_ONE, GLES20.GL_ONE_MINUS_SRC_ALPHA); GLES20.glUseProgram(qd); GLES20.glActiveTexture(GLES20.GL_TEXTURE0); GLES20.glUniform1i(u(qd, "A"), 0);
            for (int j = 0; j < words.length; j++) {
                JSONObject q = quads.get(j); double fo = q.getDouble("fo"), out = q.getDouble("out"), p = ease((t - q.getDouble("in")) / q.getDouble("fi")), a = p * ease((out + fo - t) / fo) * q.getDouble("a");
                if (a <= .002) { if (words[j] != 0 && t > out) { GLES20.glDeleteTextures(1, words, j); words[j] = 0; } continue; }
                if (words[j] == 0) { byte[] d = Base64.decode(q.getString("png"), Base64.DEFAULT); words[j] = texture(BitmapFactory.decodeByteArray(d, 0, d.length)); }
                double r = q.getDouble("blur") * (1 - p), w = q.getDouble("w"), h = q.getDouble("h"); GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, words[j]);
                GLES20.glUniform4f(u(qd, "r"), (float) (q.getDouble("x") / W), (float) ((q.getDouble("y") + q.getDouble("rise") * (1 - p)) / H), (float) (w / W), (float) (h / H)); GLES20.glUniform2f(u(qd, "b"), (float) (r / w), (float) (r / h)); f1(qd, "a", a);
                GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
            }
        }
        /** The scene's film at this moment, or its still picture where it has none or this phone cannot open it. */
        int[] picture(JSONObject c, double t) throws Exception {
            String src = c.optString("film"); if (src.isEmpty()) return pic(c.getString("src"));
            Film f = films.get(src); if (f == null) films.put(src, f = new Film(src));
            int[] p = f.at(Math.max(0, t - c.getDouble("t0") + 1) % c.getDouble("len")); return p != null ? p : pic(c.getString("src"));
        }
        /** A filmed scene, decoded frame by frame in step with the film being made, over and over from its beginning. */
        final class Film {
            MediaExtractor x; MediaCodec c; android.graphics.SurfaceTexture st; Surface to; android.os.HandlerThread ear; int outside; final int[] tex = {0, 0, 0}, fbo = {0};
            final java.util.concurrent.Semaphore came = new java.util.concurrent.Semaphore(0); double pts = -1, gap = 1 / 30.0; boolean in, bad; int again; final String name; MediaFormat kind;
            Film(String src) {
                name = src;
                try {
                    if (!src.matches("studio/v/[a-z0-9-]+\\.mp4")) throw new Exception("src");
                    x = new MediaExtractor(); x.setDataSource(StudioLibrary.file(activity, src, () -> cancelled).getPath());
                    MediaFormat m = null; for (int i = 0; i < x.getTrackCount() && m == null; i++) if (x.getTrackFormat(i).getString(MediaFormat.KEY_MIME).startsWith("video/")) { x.selectTrack(i); m = x.getTrackFormat(i); }
                    if (m == null) throw new Exception("track"); tex[1] = m.getInteger(MediaFormat.KEY_WIDTH); tex[2] = m.getInteger(MediaFormat.KEY_HEIGHT); if (m.containsKey(MediaFormat.KEY_FRAME_RATE)) gap = 1.0 / Math.max(1, m.getInteger(MediaFormat.KEY_FRAME_RATE));
                    if (oes == 0) oes = program("attribute vec2 p;varying vec2 v;uniform mat4 m;void main(){v=(m*vec4(p.x,1.-p.y,0.,1.)).xy;gl_Position=vec4(p*2.-1.,0.,1.);}", "#extension GL_OES_EGL_image_external : require\nprecision mediump float;varying vec2 v;uniform samplerExternalOES A;void main(){gl_FragColor=texture2D(A,v);}");
                    int[] g = new int[1]; GLES20.glActiveTexture(GLES20.GL_TEXTURE0); GLES20.glGenTextures(1, g, 0); outside = g[0]; GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, outside); GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR); GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
                    GLES20.glGenTextures(1, g, 0); tex[0] = g[0]; GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, tex[0]); GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, tex[1], tex[2], 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null);
                    for (int[] k : new int[][]{{GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE}, {GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE}, {GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR}, {GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR}}) GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, k[0], k[1]);
                    GLES20.glGenFramebuffers(1, fbo, 0); GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, fbo[0]); GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER, GLES20.GL_COLOR_ATTACHMENT0, GLES20.GL_TEXTURE_2D, tex[0], 0); GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0);
                    ear = new android.os.HandlerThread("studio-film"); ear.start(); st = new android.graphics.SurfaceTexture(outside); st.setOnFrameAvailableListener(q -> came.release(), new android.os.Handler(ear.getLooper())); to = new Surface(st);
                    kind = m; start();
                } catch (Throwable e) { fail(e); }
            }
            void start() throws Exception { c = MediaCodec.createDecoderByType(kind.getString(MediaFormat.KEY_MIME)); c.configure(kind, to, null, 0); c.start(); }
            /** The system may take a decoder away in the middle: a new one goes on from the same moment. */
            boolean restart(Throwable e) {
                if (c == null || ++again > 4 || cancelled) return false; android.util.Log.w("MushafiStudio", "film again: " + name + " at " + pts, e);
                try { c.release(); } catch (Exception ignored) { } c = null;
                try { x.seekTo(0, MediaExtractor.SEEK_TO_PREVIOUS_SYNC); in = false; pts = -1; came.drainPermits(); start(); return true; } catch (Exception x2) { return false; }
            }
            void fail(Throwable e) { android.util.Log.w("MushafiStudio", "film " + name, e); bad = true; GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0); }
            int[] at(double want) {
                if (bad) return null; if (pts >= 0 && want >= pts - 1e-6 && want < pts + gap - 1e-4) return tex;
                try {
                    if (want < pts) { c.flush(); x.seekTo(0, MediaExtractor.SEEK_TO_PREVIOUS_SYNC); in = false; pts = -1; came.drainPermits(); }
                    MediaCodec.BufferInfo info = new MediaCodec.BufferInfo(); long until = System.nanoTime() + 6_000_000_000L;
                    while (!cancelled) {
                        if (System.nanoTime() > until) throw new Exception("slow film");
                        if (!in) { int i = c.dequeueInputBuffer(0); if (i >= 0) { int k = x.readSampleData(c.getInputBuffer(i), 0); if (k < 0) { c.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); in = true; } else { c.queueInputBuffer(i, 0, k, x.getSampleTime(), 0); x.advance(); } } }
                        int i = c.dequeueOutputBuffer(info, 4000); if (i < 0) continue; boolean end = (info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0; double at = info.presentationTimeUs / 1e6; boolean show = info.size > 0 && (at + gap > want + 1e-4 || at >= want);
                        c.releaseOutputBuffer(i, show);
                        if (show) { if (!came.tryAcquire(3, java.util.concurrent.TimeUnit.SECONDS)) throw new Exception("no frame"); st.updateTexImage(); pts = at; copy(); return tex; }
                        if (end) { if (pts < 0) throw new Exception("empty film"); pts = Math.max(pts, want); return tex; }   // past the last frame: it stays until the next round
                    }
                    return pts >= 0 ? tex : null;
                } catch (Throwable e) { if (restart(e)) return at(want); fail(e); return null; }
            }
            void copy() {
                float[] m = new float[16]; st.getTransformMatrix(m); GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, fbo[0]); GLES20.glViewport(0, 0, tex[1], tex[2]); GLES20.glDisable(GLES20.GL_BLEND); GLES20.glUseProgram(oes);
                GLES20.glActiveTexture(GLES20.GL_TEXTURE0); GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, outside); GLES20.glUniform1i(u(oes, "A"), 0); GLES20.glUniformMatrix4fv(u(oes, "m"), 1, false, m, 0); GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4); GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0);
            }
            void free() {
                if (c != null) { try { c.stop(); } catch (Exception ignored) { } c.release(); } if (x != null) x.release(); if (to != null) to.release(); if (st != null) st.release(); if (ear != null) ear.quitSafely();
                GLES20.glDeleteFramebuffers(1, fbo, 0); GLES20.glDeleteTextures(1, tex, 0); GLES20.glDeleteTextures(1, new int[]{outside}, 0);
            }
        }
        void free() { for (Film f : films.values()) f.free(); films.clear(); EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT); EGL14.eglDestroySurface(display, surface); EGL14.eglDestroyContext(display, context); EGL14.eglReleaseThread(); }
    }
}
