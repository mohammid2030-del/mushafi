package com.mushafi.app;
import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
/** Website build only: keeps the remote end date of the website version ("sunset" in the update manifest) and opens
 *  Mushafi on Google Play. Never removes the app, its data or any file. Does nothing in the Google Play build. */
final class WebsiteSunset {
 private static final String PREFS="website-sunset";
 private static final long REFRESH=3*60*60*1000L;
 private static volatile boolean fetching;
 private WebsiteSunset(){}
 private static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREFS,0);}
 private static int bootCount(Context c){if(Build.VERSION.SDK_INT<24)return -1;try{return Settings.Global.getInt(c.getContentResolver(),Settings.Global.BOOT_COUNT);}catch(Exception e){return -1;}}
 /** Called with every manifest this app reads (foreground, update check, background job). A manifest without the entry
  *  turns the end off; a failed read keeps what was known. serverDate: the response's Date header (0 if missing). */
 static void remember(Context c,JSONObject manifest,long serverDate){
  if(BuildConfig.PLAY_STORE||manifest==null)return;
  if(BuildConfig.SUNSET_LAB&&!manifest.optBoolean("sunsetLab"))return; // lab build: only its own panel sets the date
  try{
   boolean wasStopped=remindersStopped(c);
   SharedPreferences p=prefs(c);JSONObject s=manifest.optJSONObject("sunset");
   SharedPreferences.Editor e=p.edit().putString("config",s==null?"":s.toString()).putLong("readAt",System.currentTimeMillis());
   long now=System.currentTimeMillis();
   if(serverDate>0&&serverDate<now+WebsiteSunsetPolicy.MAX_AHEAD){e.putLong("serverTime",serverDate).putLong("serverElapsed",SystemClock.elapsedRealtime()).putInt("serverBoot",bootCount(c));if(serverDate>p.getLong("floor",0))e.putLong("floor",serverDate);}
   e.commit();
   // Held-back alarms were not rescheduled (each receiver returns early). After an extension or a cancel, start them
   // again now, also when this read came from the background job and the app is never opened.
   if(wasStopped&&!remindersStopped(c)){android.util.Log.i("MushafiSunset","end date moved or cancelled: alerts scheduled again");try{PrayerScheduler.schedule(c.getApplicationContext());}catch(Throwable ignored){}}
  }catch(Exception ignored){}
 }
 static long trustedNow(Context c){
  SharedPreferences p=prefs(c);long anchored=0;int boot=bootCount(c);
  if(boot>=0&&boot==p.getInt("serverBoot",-2)){long since=SystemClock.elapsedRealtime()-p.getLong("serverElapsed",Long.MAX_VALUE);if(since>=0)anchored=p.getLong("serverTime",0)+since;}
  long floor=p.getLong("floor",0);
  if(anchored>floor)p.edit().putLong("floor",anchored).apply();
  return WebsiteSunsetPolicy.trustedNow(System.currentTimeMillis(),anchored,floor);
 }
 static boolean installed(Context c,String pkg){try{c.getPackageManager().getPackageInfo(pkg,0);return true;}catch(Exception e){return false;}}
 static String state(Context c){
  if(BuildConfig.PLAY_STORE)return "{\"phase\":\"none\"}";
  SharedPreferences p=prefs(c);WebsiteSunsetPolicy policy=WebsiteSunsetPolicy.parse(p.getString("config",""),p.getLong("serverTime",0));
  return policy.toJson(trustedNow(c),Build.VERSION.SDK_INT,installed(c,"com.android.vending"),installed(c,WebsiteSunsetPolicy.PLAY_PACKAGE));
 }
 /** True after the end on a phone that can install the Google Play version: every alert of this version stops (adhan,
  *  Fajr, adhkar, khatma, seasons, update notices and pushes); alarms are neither shown nor scheduled again. Never in
  *  the Google Play build. Nothing is deleted: settings and data stay, and alerts come back when the date is extended
  *  or cancelled and the app is opened. */
 /** remindersStopped for one kind of alert, logged when it is held back (checked by the emulator test). */
 static boolean remindersStopped(Context c,String what){boolean stop=remindersStopped(c);if(stop)android.util.Log.i("MushafiSunset","alert held back after the end date: "+what);return stop;}
 static boolean remindersStopped(Context c){
  if(BuildConfig.PLAY_STORE)return false;
  try{SharedPreferences p=prefs(c);WebsiteSunsetPolicy policy=WebsiteSunsetPolicy.parse(p.getString("config",""),p.getLong("serverTime",0));
   return policy.enabled&&policy.stopsReminders(trustedNow(c),Build.VERSION.SDK_INT,installed(c,"com.android.vending"));}catch(Exception e){return false;}
 }
 /** Reads the manifest from mushafiapp.com at most every 3 hours (forced: on the end screen), then calls done. */
 static void refresh(Context c,boolean force,Runnable done){
  if(BuildConfig.PLAY_STORE||fetching)return;
  if(BuildConfig.SUNSET_LAB){if(done!=null)done.run();return;} // lab build: never reads mushafiapp.com (as if offline)
  if(!force&&System.currentTimeMillis()-prefs(c).getLong("readAt",0)<REFRESH&&System.currentTimeMillis()>=prefs(c).getLong("readAt",0))return;
  fetching=true;final Context app=c.getApplicationContext();
  new Thread(()->{HttpURLConnection h=null;try{
   URL u=new URL(AppUpdatePolicy.MANIFEST);if(!"https".equals(u.getProtocol())||!AppUpdatePolicy.HOST.equals(u.getHost()))return;
   h=(HttpURLConnection)u.openConnection();h.setConnectTimeout(15000);h.setReadTimeout(15000);h.setInstanceFollowRedirects(false);h.setUseCaches(false);h.setRequestProperty("Accept-Encoding","identity");h.setRequestProperty("User-Agent","Mushafi website version");
   if(h.getResponseCode()!=200)return;
   try(InputStream in=h.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){if(out.size()+n>65536)return;out.write(b,0,n);}
    JSONObject d=new JSONObject(out.toString("UTF-8"));if(!"com.mushafi.app".equals(d.optString("packageName")))return;remember(app,d,h.getDate());}
  }catch(Exception ignored){}finally{if(h!=null)h.disconnect();fetching=false;if(done!=null)done.run();}},"mushafi-website-sunset").start();
 }
 /** Opens Mushafi in the Play Store app, else the Play web page. False when nothing on the device can open it. */
 static boolean openPlay(Activity a){
  Intent store=new Intent(Intent.ACTION_VIEW,Uri.parse("market://details?id="+WebsiteSunsetPolicy.PLAY_PACKAGE)).setPackage("com.android.vending").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
  try{a.startActivity(store);return true;}catch(Exception ignored){}
  try{a.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://play.google.com/store/apps/details?id="+WebsiteSunsetPolicy.PLAY_PACKAGE)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));return true;}catch(Exception e){return false;}
 }
 /** Opens the Google Play version when it is already installed. */
 static boolean openPlayApp(Activity a){try{Intent i=a.getPackageManager().getLaunchIntentForPackage(WebsiteSunsetPolicy.PLAY_PACKAGE);if(i==null)return false;a.startActivity(i);return true;}catch(Exception e){return false;}}
}
