package com.mushafi.app;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.*;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.*;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import org.json.JSONObject;
import java.io.*;
import java.text.SimpleDateFormat;
import java.util.*;

/** Sunset lab only (build type sunsetLab, package com.mushafi.app.sunsetlab): sets the website version's end date
 *  through the same WebsiteSunset.remember() the real manifest goes through, fires each alert receiver as AlarmManager
 *  would, and keeps a journal the tester can share. Never in a published build; reads and writes nothing outside its
 *  own app. The device clock stands in for the server's clock at the moment a button is pressed. */
public final class SunsetLabActivity extends Activity {
 static final String PREFS="sunset-lab";
 static final int JOB=77001;
 private TextView status,journal;

 static JSONObject manifest(String which,long now)throws Exception{
  JSONObject m=new JSONObject().put("packageName","com.mushafi.app").put("sunsetLab",true);
  JSONObject s=null;
  switch(which){
   case "countdown": s=on(now+30*WebsiteSunsetPolicy.DAY-3600_000L);break;
   case "soon": s=on(now+2*60_000L);break;
   case "ended": s=on(now-60_000L);break;
   case "extend": s=on(now+10*WebsiteSunsetPolicy.DAY-3600_000L);break;
   case "cancel": s=new JSONObject().put("v",1).put("enabled",false);break;
   default: break; // "none": no entry, as the live manifest today
  }
  if(s!=null)m.put("sunset",s);
  return m;
 }
 private static JSONObject on(long endsAt)throws Exception{return new JSONObject().put("v",1).put("enabled",true).put("endsAt",iso(endsAt));}
 static String iso(long t){SimpleDateFormat f=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'",Locale.US);f.setTimeZone(TimeZone.getTimeZone("UTC"));return f.format(new Date(t));}
 static String local(long t){return new SimpleDateFormat("yyyy-MM-dd HH:mm:ss",Locale.US).format(new Date(t));}

 /** Applies one end-date setting the way a manifest read would, and writes it to the journal. */
 static void apply(Context c,String which,String from){
  try{long now=System.currentTimeMillis();int before=count("alerts scheduled again");WebsiteSunset.remember(c,manifest(which,now),now);
   note(c,from+": "+which+" → "+WebsiteSunset.state(c)+(count("alerts scheduled again")>before?"  + alerts scheduled again":""));}catch(Exception e){note(c,from+": "+which+" failed: "+e);}
 }
 static void note(Context c,String line){
  SharedPreferences p=c.getSharedPreferences(PREFS,0);
  String all=p.getString("journal","")+local(System.currentTimeMillis())+"  [boot "+boot(c)+"]  "+line+"\n";
  if(all.length()>20000)all=all.substring(all.length()-20000);
  p.edit().putString("journal",all).commit();
 }
 static int boot(Context c){if(Build.VERSION.SDK_INT<24)return -1;try{return Settings.Global.getInt(c.getContentResolver(),Settings.Global.BOOT_COUNT);}catch(Exception e){return -1;}}

 @Override protected void onCreate(Bundle b){
  super.onCreate(b);
  LinearLayout col=new LinearLayout(this);col.setOrientation(LinearLayout.VERTICAL);col.setPadding(32,48,32,48);col.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
  TextView h=text("مختبر إيقاف نسخة الموقع",22);h.setTypeface(Typeface.DEFAULT_BOLD);col.addView(h);
  col.addView(text("نسخة اختبار منفصلة (com.mushafi.app.sunsetlab). لا تقرأ موقع مصحفي، ولا تسجّل الدخول، ولا تزامن، ولا تؤثر على مصحفي المثبت.",14));
  status=text("",14);status.setTextIsSelectable(true);status.setTypeface(Typeface.MONOSPACE);col.addView(status);
  section(col,"١. تاريخ الإيقاف (كأنه وصل من الموقع)");
  button(col,"بلا تاريخ (كما هو الآن)",v->act("none"));
  button(col,"عدّ تنازلي: 30 يومًا",v->act("countdown"));
  button(col,"ينتهي بعد دقيقتين",v->act("soon"));
  button(col,"انتهت المهلة",v->act("ended"));
  button(col,"تمديد: 10 أيام",v->act("extend"));
  button(col,"إلغاء الإيقاف",v->act("cancel"));
  section(col,"٢. التنبيهات");
  button(col,"أطلق التنبيهات الخمسة الآن (كما يفعل منبّه النظام)",v->fire());
  button(col,"بعد دقيقة والتطبيق مغلق: تمديد 10 أيام",v->later("extend"));
  button(col,"بعد دقيقة والتطبيق مغلق: إلغاء الإيقاف",v->later("cancel"));
  section(col,"٣. فتح وتقرير");
  button(col,"افتح التطبيق (لرؤية الإعلان أو شاشة الإيقاف)",v->startActivity(new Intent(this,MainActivity.class)));
  button(col,"علّم: قبل إعادة تشغيل الهاتف",v->{note(this,"before reboot: "+WebsiteSunset.state(this));refresh();});
  button(col,"شارك التقرير",v->share());
  button(col,"امسح السجل",v->{getSharedPreferences(PREFS,0).edit().remove("journal").commit();refresh();});
  journal=text("",12);journal.setTextIsSelectable(true);journal.setTypeface(Typeface.MONOSPACE);col.addView(journal);
  ScrollView sv=new ScrollView(this);sv.addView(col);sv.setBackgroundColor(Color.WHITE);setContentView(sv);
 }
 @Override protected void onResume(){super.onResume();refresh();}

 private void act(String which){apply(this,which,"panel");refresh();}
 private void fire(){
  note(this,"fire alerts, state "+WebsiteSunset.state(this));
  String[][] r={{"com.mushafi.app.PRAYER_EVENT","PrayerAlarmReceiver"},{"com.mushafi.app.FAJR_EVENT","FajrAlarmReceiver"},{"com.mushafi.app.DAILY_REMINDER","DailyReminderReceiver"},{"com.mushafi.app.KHATMA_EVENT","KhatmaAlarmReceiver"},{"com.mushafi.app.SEASON_NOTICE","SeasonNotifyReceiver"}};
  for(String[] x:r)sendBroadcast(new Intent(x[0]).setComponent(new ComponentName(this,"com.mushafi.app."+x[1])));
  new Handler(Looper.getMainLooper()).postDelayed(()->{note(this,"held back after 6 s: "+heldBack());refresh();},6000);
 }
 private void later(String which){
  getSharedPreferences(PREFS,0).edit().putString("pending",which).commit();
  JobScheduler js=(JobScheduler)getSystemService(JOB_SCHEDULER_SERVICE);
  int r=js.schedule(new JobInfo.Builder(JOB,new ComponentName(this,SunsetLabJob.class)).setMinimumLatency(60_000).setOverrideDeadline(5*60_000).build());
  note(this,"background "+which+" in 1 minute: "+(r==JobScheduler.RESULT_SUCCESS?"scheduled. Close the app now (swipe it away).":"NOT scheduled"));
  refresh();
 }
 /** The kinds held back, from this app's own log (lost after a reboot). */
 static String heldBack(){
  StringBuilder out=new StringBuilder();Set<String> seen=new LinkedHashSet<>();
  for(String l:log())if(l.contains("held back after the end date: "))seen.add(l.substring(l.indexOf("held back after the end date: ")+30).trim());
  for(String k:seen)out.append(k).append(' ');
  return seen.isEmpty()?"none":out.toString().trim();
 }
 static int count(String what){int n=0;for(String l:log())if(l.contains(what))n++;return n;}
 static List<String> log(){
  List<String> lines=new ArrayList<>();
  try{java.lang.Process p=Runtime.getRuntime().exec(new String[]{"logcat","-d","-v","time","-s","MushafiSunset:I"});
   try(BufferedReader r=new BufferedReader(new InputStreamReader(p.getInputStream()))){String l;while((l=r.readLine())!=null)if(l.contains("MushafiSunset"))lines.add(l);}}catch(Exception ignored){}
  return lines;
 }
 private void refresh(){
  SharedPreferences s=getSharedPreferences("website-sunset",0);long dev=System.currentTimeMillis(),trusted=WebsiteSunset.trustedNow(this);
  StringBuilder t=new StringBuilder();
  t.append("Android ").append(Build.VERSION.RELEASE).append(" (API ").append(Build.VERSION.SDK_INT).append("), ").append(Build.MANUFACTURER).append(' ').append(Build.MODEL).append('\n');
  t.append("state: ").append(WebsiteSunset.state(this)).append('\n');
  t.append("device clock:  ").append(local(dev)).append('\n');
  t.append("trusted clock: ").append(local(trusted)).append(trusted==dev?"  (= device clock)":"").append('\n');
  t.append("boot now ").append(boot(this)).append(", boot of last read ").append(s.getInt("serverBoot",-2)).append(s.getInt("serverBoot",-2)==boot(this)?" (same: device clock not used)":" (rebooted since: device clock, never below the floor)").append('\n');
  t.append("floor: ").append(s.getLong("floor",0)==0?"-":local(s.getLong("floor",0))).append('\n');
  t.append("alerts stopped: ").append(WebsiteSunset.remindersStopped(this)).append(", held back so far: ").append(heldBack()).append('\n');
  boolean notif=Build.VERSION.SDK_INT<24||((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).areNotificationsEnabled();
  boolean exact=Build.VERSION.SDK_INT<31||((AlarmManager)getSystemService(ALARM_SERVICE)).canScheduleExactAlarms();
  boolean battery=Build.VERSION.SDK_INT<23||((PowerManager)getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName());
  t.append("notifications ").append(notif?"on":"OFF").append(", exact alarms ").append(exact?"on":"OFF").append(", battery ").append(battery?"unrestricted":"optimized").append('\n');
  List<String> l=log();if(!l.isEmpty()){t.append("last log:\n");for(String x:l.subList(Math.max(0,l.size()-6),l.size()))t.append(x).append('\n');}
  status.setText(t);
  journal.setText(getSharedPreferences(PREFS,0).getString("journal",""));
 }
 private void share(){
  String body="Sunset lab report\n\n"+status.getText()+"\n\nJournal:\n"+getSharedPreferences(PREFS,0).getString("journal","");
  startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,body),"تقرير المختبر"));
 }
 private TextView text(String s,int sp){TextView v=new TextView(this);v.setText(s);v.setTextSize(sp);v.setTextColor(0xFF1F2A24);v.setPadding(0,12,0,12);v.setGravity(Gravity.START);return v;}
 private void section(LinearLayout col,String s){TextView v=text(s,17);v.setTypeface(Typeface.DEFAULT_BOLD);v.setPadding(0,36,0,8);col.addView(v);}
 private void button(LinearLayout col,String s,View.OnClickListener l){Button b=new Button(this);b.setText(s);b.setAllCaps(false);b.setOnClickListener(l);col.addView(b);}
}
