package com.mushafi.app;

import android.app.Activity;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.view.Display;
import android.view.FrameMetrics;
import android.view.Window;
import java.util.Arrays;
import java.util.Locale;

/** Internal test builds only (StartupTrace.internal; MainActivity checks before calling): More › «اختبار سلاسة الواجهة»
 * asks for one measurement of the app window's frames, at most 30 s, from FrameMetrics (Android 7+). The web view
 * draws through this window, so its frames are counted here. Nothing is kept on the device or sent anywhere: the
 * summary goes to the page alone, which shows it and lets the tester copy it. The listener exists only while a
 * measurement runs, on its own thread, and only adds numbers to a fixed array. */
final class PerfMeter {
 interface Done { void result(String json); }
 private static final int MAX = 30 * 144 + 64;      // 30 s at up to 144 Hz
 private static PerfMeter running;
 private final Window window; private final Done done; private final Display display;
 private final long[] total = new long[MAX], deadline = new long[MAX], intended = new long[MAX];
 private int n, dropped; private long startNs;
 private HandlerThread thread; private Window.OnFrameMetricsAvailableListener listener;
 private final Handler ui = new Handler(Looper.getMainLooper());

 private PerfMeter(Activity a, Done done) { this.window = a.getWindow(); this.done = done; this.display = a.getWindowManager().getDefaultDisplay(); }

 static boolean supported() { return Build.VERSION.SDK_INT >= 24; }

 /** On the UI thread. False if not supported or one is already running. */
 static boolean start(Activity a, int seconds, Done done) {
  if (!supported() || running != null || a == null || a.getWindow() == null) return false;
  PerfMeter m = new PerfMeter(a, done); running = m; m.begin(Math.max(5, Math.min(30, seconds))); return true;
 }

 /** On the UI thread: ends the running measurement now and reports what it has. */
 static void stop() { PerfMeter m = running; if (m != null) m.finish(); }

 private void begin(int seconds) {
  if (Build.VERSION.SDK_INT < 24) return;
  thread = new HandlerThread("perf-meter"); thread.start();
  startNs = System.nanoTime();
  listener = (w, fm, dropCount) -> {
   dropped += dropCount;                               // reports the system could not deliver to us (not frames dropped on screen)
   if (n >= MAX) return;
   if (fm.getMetric(FrameMetrics.FIRST_DRAW_FRAME) == 1) return;
   total[n] = fm.getMetric(FrameMetrics.TOTAL_DURATION);
   if (Build.VERSION.SDK_INT >= 26) intended[n] = fm.getMetric(FrameMetrics.INTENDED_VSYNC_TIMESTAMP);
   if (Build.VERSION.SDK_INT >= 31) deadline[n] = fm.getMetric(FrameMetrics.DEADLINE);
   n++;
  };
  window.addOnFrameMetricsAvailableListener(listener, new Handler(thread.getLooper()));
  ui.postDelayed(this::finish, seconds * 1000L);
 }

 private void finish() {
  if (running != this) return; running = null; ui.removeCallbacksAndMessages(null);
  if (Build.VERSION.SDK_INT >= 24 && listener != null) { try { window.removeOnFrameMetricsAvailableListener(listener); } catch (Exception ignored) {} }
  final Handler h = thread == null ? null : new Handler(thread.getLooper());
  final long elapsed = System.nanoTime() - startNs;
  Runnable report = () -> { String json = summary(elapsed); if (thread != null) thread.quitSafely(); ui.post(() -> done.result(json)); };
  if (h != null) h.post(report); else report.run();   // after any frame still queued on the meter's thread
 }

 private static double ms(long ns) { return ns / 1e6; }
 private static String f(double v) { return String.format(Locale.US, "%.2f", v); }

 private String summary(long elapsedNs) {
  int c = n; float hz = display != null ? display.getRefreshRate() : 60f; if (!(hz > 1)) hz = 60f;
  long period = (long) (1e9 / hz);
  long[] t = Arrays.copyOf(total, c); Arrays.sort(t);
  int slow = 0, frozen = 0; long worst = 0; double sum = 0;
  for (int i = 0; i < c; i++) {
   long d = Build.VERSION.SDK_INT >= 31 && deadline[i] > 0 ? deadline[i] : period;
   if (total[i] > d) slow++;
   if (total[i] > 700_000_000L) frozen++;
   worst = Math.max(worst, total[i]); sum += total[i];
  }
  // vsyncs with no frame between two frames that came within 100 ms of each other (a running animation or scroll
  // that missed a refresh); longer gaps are the screen simply having nothing new to draw
  int missed = 0; long longestGap = 0;
  if (Build.VERSION.SDK_INT >= 26) for (int i = 1; i < c; i++) {
   long gap = intended[i] - intended[i - 1]; if (gap <= 0) continue;
   if (gap < 100_000_000L) { int k = (int) Math.round((double) gap / period) - 1; if (k > 0) missed += k; }
   longestGap = Math.max(longestGap, gap);
  }
  double span = c > 1 && Build.VERSION.SDK_INT >= 26 ? (intended[c - 1] - intended[0]) / 1e9 : elapsedNs / 1e9;
  StringBuilder s = new StringBuilder("{\"source\":\"FrameMetrics\"");
  s.append(",\"seconds\":").append(f(elapsedNs / 1e9));
  s.append(",\"frames\":").append(c);
  s.append(",\"fps\":").append(f(span > 0 ? c / span : 0));
  s.append(",\"refreshHz\":").append(f(hz));
  s.append(",\"budgetMs\":").append(f(ms(period)));
  if (c > 0) {
   s.append(",\"p50\":").append(f(ms(t[(int) Math.floor(c * .5)])));
   s.append(",\"p95\":").append(f(ms(t[Math.min(c - 1, (int) Math.floor(c * .95))])));
   s.append(",\"p99\":").append(f(ms(t[Math.min(c - 1, (int) Math.floor(c * .99))])));
   s.append(",\"worst\":").append(f(ms(worst)));
   s.append(",\"mean\":").append(f(ms((long) (sum / c))));
  }
  s.append(",\"slow\":").append(slow).append(",\"frozen\":").append(frozen);
  s.append(",\"missedVsyncs\":").append(missed).append(",\"longestGapMs\":").append(f(ms(longestGap)));
  s.append(",\"deadlineFromSystem\":").append(Build.VERSION.SDK_INT >= 31);
  s.append(",\"lostReports\":").append(dropped);
  s.append(",\"device\":").append(deviceInfo()).append('}');
  return s.toString();
 }

 /** What the device is, for reading the numbers: Android and web view versions, model, refresh rates. No identifiers. */
 static String deviceInfo(Activity a) { PerfMeter m = new PerfMeter(a, j -> {}); return m.deviceInfo(); }
 private String deviceInfo() {
  StringBuilder s = new StringBuilder("{\"os\":\"Android ").append(esc(Build.VERSION.RELEASE)).append("\",\"sdk\":").append(Build.VERSION.SDK_INT);
  s.append(",\"model\":\"").append(esc(Build.MANUFACTURER + " " + Build.MODEL)).append('"');
  String wv = "";
  if (Build.VERSION.SDK_INT >= 26) { try { android.content.pm.PackageInfo p = android.webkit.WebView.getCurrentWebViewPackage(); if (p != null) wv = p.packageName + " " + p.versionName; } catch (Exception ignored) {} }
  s.append(",\"webview\":\"").append(esc(wv)).append('"');
  if (display != null) {
   s.append(",\"refreshHz\":").append(f(display.getRefreshRate()));
   if (Build.VERSION.SDK_INT >= 23) {
    s.append(",\"modesHz\":[");
    try { Display.Mode[] modes = display.getSupportedModes(); for (int i = 0; i < modes.length; i++) { if (i > 0) s.append(','); s.append(f(modes[i].getRefreshRate())); } } catch (Exception ignored) {}
    s.append(']');
   }
  }
  return s.append('}').toString();
 }
 private static String esc(String v) { return v == null ? "" : v.replace("\\", "\\\\").replace("\"", "\\\"").replaceAll("[\\x00-\\x1f]", " "); }
}
