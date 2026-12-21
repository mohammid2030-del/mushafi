package com.mushafi.app;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.os.Build;
import android.os.Process;
import android.os.SystemClock;
import android.util.Log;

/** Start-up measurement for test builds only (debuggable): wall-clock marks in the log, and a launch-screen
 * minimum that a measurement run may pass as an intent extra. A release build is never debuggable, so it logs
 * nothing and always keeps the 5 s minimum. */
final class StartupTrace {
 private StartupTrace(){}
 private static Boolean enabled;
 static boolean enabled(Context c){if(enabled==null)enabled=(c.getApplicationInfo().flags&ApplicationInfo.FLAG_DEBUGGABLE)!=0;return enabled;}
 static void mark(Context c,String what){if(!enabled(c))return;long now=System.currentTimeMillis();String start=Build.VERSION.SDK_INT>=24?" process="+(now-(SystemClock.elapsedRealtime()-Process.getStartElapsedRealtime())):"";Log.i("MushafiStartup",what+" at="+now+start);}
 /** The launch-screen minimum in ms: 5000, or a measurement run's "launchMinimumMs" (1000..5000) in a test build. */
 /** Test builds only: "launchFailurePreview" (1-6) shows that failure panel at once and the page is not loaded, to look at and photograph it. */
 static int failurePreview(Context c,android.content.Intent intent){if(!enabled(c)||intent==null)return 0;int v=intent.getIntExtra("launchFailurePreview",0);return v>=1&&v<=6?v:0;}
 static long launchMinimum(Context c,android.content.Intent intent){if(!enabled(c)||intent==null)return LaunchScreen.DURATION;long v=intent.getLongExtra("launchMinimumMs",LaunchScreen.DURATION);return v>=1000&&v<=LaunchScreen.DURATION?v:LaunchScreen.DURATION;}
}
