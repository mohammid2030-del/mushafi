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
 // where each frame's time went, in microseconds: before the frame started (UNKNOWN_DELAY), the UI thread (input,
 // animation, layout, draw), SYNC (the web view's draw is prepared here), COMMAND_ISSUE, SWAP_BUFFERS, GPU (12+)
 private static final int D = 0, UI = 1, SYNC = 2, CMD = 3, SWAP = 4, GPU = 5, STAGES = 6;
 private static final String[] STAGE = { "delay", "ui", "sync", "command", "swap", "gpu" };
 private final int[][] stage = new int[STAGES][MAX];
 private int n, dropped; private long startNs; private int thermalStart = -1; private float hzStart, headroomStart = Float.NaN;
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
  startNs = System.nanoTime(); thermalStart = thermal(); headroomStart = headroom(); hzStart = display != null ? display.getRefreshRate() : 0;
  listener = (w, fm, dropCount) -> {
   dropped += dropCount;                               // reports the system could not deliver to us (not frames dropped on screen)
   if (n >= MAX) return;
   if (fm.getMetric(FrameMetrics.FIRST_DRAW_FRAME) == 1) return;
   total[n] = fm.getMetric(FrameMetrics.TOTAL_DURATION);
   if (Build.VERSION.SDK_INT >= 26) intended[n] = fm.getMetric(FrameMetrics.INTENDED_VSYNC_TIMESTAMP);
   if (Build.VERSION.SDK_INT >= 31) deadline[n] = fm.getMetric(FrameMetrics.DEADLINE);
   stage[D][n] = us(fm.getMetric(FrameMetrics.UNKNOWN_DELAY_DURATION));
   stage[UI][n] = us(fm.getMetric(FrameMetrics.INPUT_HANDLING_DURATION) + fm.getMetric(FrameMetrics.ANIMATION_DURATION)
     + fm.getMetric(FrameMetrics.LAYOUT_MEASURE_DURATION) + fm.getMetric(FrameMetrics.DRAW_DURATION));
   stage[SYNC][n] = us(fm.getMetric(FrameMetrics.SYNC_DURATION));
   stage[CMD][n] = us(fm.getMetric(FrameMetrics.COMMAND_ISSUE_DURATION));
   stage[SWAP][n] = us(fm.getMetric(FrameMetrics.SWAP_BUFFERS_DURATION));
   if (Build.VERSION.SDK_INT >= 31) stage[GPU][n] = us(fm.getMetric(FrameMetrics.GPU_DURATION));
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
 private static int us(long ns) { return ns <= 0 ? 0 : (int) Math.min(Integer.MAX_VALUE, ns / 1000); }
 /** Thermal headroom (Android 11+): 1.0 means the device is about to throttle; NaN when unknown. */
 private float headroom() {
  if (Build.VERSION.SDK_INT < 30) return Float.NaN;
  try { android.os.PowerManager pm = (android.os.PowerManager) window.getContext().getSystemService(android.content.Context.POWER_SERVICE); return pm == null ? Float.NaN : pm.getThermalHeadroom(0); } catch (Exception e) { return Float.NaN; }
 }
 /** PowerManager thermal status (Android 10+): 0 none, 1 light, 2 moderate, 3 severe, 4 critical...; -1 unknown */
 private int thermal() {
  if (Build.VERSION.SDK_INT < 29) return -1;
  try { android.os.PowerManager pm = (android.os.PowerManager) window.getContext().getSystemService(android.content.Context.POWER_SERVICE); return pm == null ? -1 : pm.getCurrentThermalStatus(); } catch (Exception e) { return -1; }
 }
 private static String f(double v) { return String.format(Locale.US, "%.2f", v); }

 private String summary(long elapsedNs) {
  int c = n; float hz = display != null ? display.getRefreshRate() : 60f; if (!(hz > 1)) hz = 60f;
  long period = (long) (1e9 / hz);
  // the screen's actual vsync period, from the frames themselves (Android 8+): the shortest regular gap between two
  // frames' intended vsyncs (10th percentile of the gaps under 50 ms). An adaptive panel may report one rate and run
  // another; missed vsyncs are counted against the measured period when there is one.
  double measuredHz = 0;
  if (Build.VERSION.SDK_INT >= 26 && c > 20) {
   long[] g = new long[c - 1]; int k = 0;
   for (int i = 1; i < c; i++) { long d = intended[i] - intended[i - 1]; if (d > 2_000_000L && d < 50_000_000L) g[k++] = d; }
   if (k > 10) { g = Arrays.copyOf(g, k); Arrays.sort(g); long p10 = g[(int) (k * .1)]; if (p10 > 0) { measuredHz = 1e9 / p10; period = p10; } }
  }
  long[] t = Arrays.copyOf(total, c); Arrays.sort(t);
  int slow = 0, frozen = 0; long worst = 0; double sum = 0; int[] slowBy = new int[STAGES];
  for (int i = 0; i < c; i++) {
   long d = Build.VERSION.SDK_INT >= 31 && deadline[i] > 0 ? deadline[i] : period;
   if (total[i] > d) {
    slow++;
    int big = 0; for (int k = 1; k < STAGES; k++) if (stage[k][i] > stage[big][i]) big = k;   // the stage that took longest
    slowBy[big]++;
   }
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
  s.append(",\"slow\":").append(slow).append(",\"slowPct\":").append(f(c > 0 ? 100.0 * slow / c : 0)).append(",\"frozen\":").append(frozen);
  // per stage: P95 over all frames (ms) and how many slow frames it was the longest part of
  s.append(",\"stages\":{");
  for (int k = 0; k < STAGES; k++) {
   if (k == GPU && Build.VERSION.SDK_INT < 31) continue;
   int[] v = Arrays.copyOf(stage[k], c); Arrays.sort(v);
   if (k > 0) s.append(',');
   s.append('"').append(STAGE[k]).append("\":{\"p95\":").append(f(c > 0 ? v[Math.min(c - 1, (int) Math.floor(c * .95))] / 1000.0 : 0)).append(",\"slowMost\":").append(slowBy[k]).append('}');
  }
  s.append('}');
  s.append(",\"thermalStart\":").append(thermalStart).append(",\"thermalEnd\":").append(thermal());
  s.append(",\"refreshHzStart\":").append(f(hzStart));
  if (measuredHz > 0) s.append(",\"measuredHz\":").append(f(measuredHz));
  float hrEnd = headroom();
  if (!Float.isNaN(headroomStart)) s.append(",\"headroomStart\":").append(f(headroomStart));
  if (!Float.isNaN(hrEnd)) s.append(",\"headroomEnd\":").append(f(hrEnd));
  s.append(",\"missedVsyncs\":").append(missed).append(",\"longestGapMs\":").append(f(ms(longestGap)));
  s.append(",\"deadlineFromSystem\":").append(Build.VERSION.SDK_INT >= 31);
  s.append(",\"lostReports\":").append(dropped);
  s.append(",\"device\":").append(deviceInfo(display)).append('}');
  return s.toString();
 }

 /** What the device is, for reading the numbers: Android and web view versions, model, refresh rates. No identifiers. */
 static String deviceInfo(Activity a) { return deviceInfo(a == null ? null : a.getWindowManager().getDefaultDisplay()); }
 private static String deviceInfo(Display display) {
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
