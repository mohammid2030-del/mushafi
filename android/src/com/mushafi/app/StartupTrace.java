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
 /** Test builds only: "launchFailurePreview" (1-6) shows that failure panel at once and the page is not loaded, to look at and photograph it. */
 static int failurePreview(Context c,android.content.Intent intent){if(!enabled(c)||intent==null)return 0;int v=intent.getIntExtra("launchFailurePreview",0);return v>=1&&v<=6?v:0;}
 private static Boolean internal;
 /** An internal test build: debuggable, or built with -PmushafiInternal (the internal Play test build), which adds the
  * resource bool/mushafi_internal. Production builds have neither, so the options below do not exist there. */
 static boolean internal(Context c){if(internal==null){int id=c.getResources().getIdentifier("mushafi_internal","bool",c.getPackageName());internal=enabled(c)||(id!=0&&c.getResources().getBoolean(id));}return internal;}
 /** The minimums a tester may choose in the app (ms). */
 static final long[] CHOICES={1500,2000,2500,3000,5000};
 static boolean choice(long v){for(long k:CHOICES)if(k==v)return true;return false;}
 /** The launch-screen minimum in ms: 5000; in an internal test build, a measurement run's "launchMinimumMs" (1000..5000,
  * debuggable builds) or else the tester's choice saved in the app, applied from the next start. */
 static long launchMinimum(Context c,android.content.Intent intent){if(!internal(c))return LaunchScreen.DURATION;
  if(enabled(c)&&intent!=null){long v=intent.getLongExtra("launchMinimumMs",-1);if(v>=1000&&v<=LaunchScreen.DURATION)return v;}
  long saved=c.getSharedPreferences("launch-style",0).getLong("minimumMs",LaunchScreen.DURATION);return choice(saved)?saved:LaunchScreen.DURATION;}
 static void saveLaunchMinimum(Context c,long ms){if(internal(c)&&choice(ms))c.getSharedPreferences("launch-style",0).edit().putLong("minimumMs",ms).apply();}
}
