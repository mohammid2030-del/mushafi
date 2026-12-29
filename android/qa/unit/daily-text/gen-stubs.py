# Minimal stand-ins for the Android classes DailyReminderScheduler touches. usage: gen-stubs.py out-folder
import os,sys
F={
'android/content/Context':'''public class Context{public static final String NOTIFICATION_SERVICE="n",ALARM_SERVICE="a",JOB_SCHEDULER_SERVICE="j";
 final java.util.Map<String,SharedPreferences> prefs=new java.util.HashMap<>();public final android.app.NotificationManager nm=new android.app.NotificationManager();
 public SharedPreferences getSharedPreferences(String n,int m){return prefs.computeIfAbsent(n,k->new SharedPreferences());}
 public Object getSystemService(String n){return n.equals("n")?nm:new android.app.AlarmManager();}
 public Assets getAssets(){return new Assets();}public static class Assets{public java.io.InputStream open(String f)throws java.io.IOException{return new java.io.FileInputStream(System.getProperty("assets")+"/"+f);}}
 public android.content.res.Resources getResources(){return new android.content.res.Resources();}}''',
'android/content/SharedPreferences':'''public class SharedPreferences{final java.util.Map<String,Object> m=new java.util.HashMap<>();
 @SuppressWarnings("unchecked") <T> T g(String k,T d){return m.containsKey(k)?(T)m.get(k):d;}
 public String getString(String k,String d){return g(k,d);}public boolean getBoolean(String k,boolean d){return g(k,d);}public int getInt(String k,int d){return g(k,d);}public long getLong(String k,long d){return g(k,d);}public java.util.Set<String> getStringSet(String k,java.util.Set<String> d){return g(k,d);}public boolean contains(String k){return m.containsKey(k);}
 public Editor edit(){return new Editor();}public class Editor{Editor p(String k,Object v){m.put(k,v);return this;}public Editor putString(String k,String v){return p(k,v);}public Editor putBoolean(String k,boolean v){return p(k,v);}public Editor putInt(String k,int v){return p(k,v);}public Editor putLong(String k,long v){return p(k,v);}public Editor putStringSet(String k,java.util.Set<String> v){return p(k,v);}public Editor remove(String k){m.remove(k);return this;}public void apply(){}public boolean commit(){return true;}}}''',
'android/content/Intent':'''public class Intent{public static final int FLAG_ACTIVITY_SINGLE_TOP=1,FLAG_ACTIVITY_CLEAR_TOP=2;final java.util.Map<String,Object> m=new java.util.HashMap<>();public Intent(){}public Intent(String a){}public Intent(Context c,Class<?> k){}
 public Intent setAction(String a){return this;}public Intent addFlags(int f){return this;}public Intent putExtra(String k,String v){m.put(k,v);return this;}public Intent putExtra(String k,long v){m.put(k,v);return this;}
 public long getLongExtra(String k,long d){return m.containsKey(k)?(Long)m.get(k):d;}public String getStringExtra(String k){return (String)m.get(k);}}''',
'android/content/res/Resources':'public class Resources{public Configuration getConfiguration(){return new Configuration();}}',
'android/content/res/Configuration':'public class Configuration{public java.util.Locale locale=java.util.Locale.US;public Locales getLocales(){return new Locales();}public static class Locales{public java.util.Locale get(int i){return java.util.Locale.US;}}}',
'android/os/Build':'public class Build{public static class VERSION{public static int SDK_INT=Integer.getInteger("sdk",36);}}',
'android/app/AlarmManager':'public class AlarmManager{public static final int RTC_WAKEUP=0;public void cancel(PendingIntent p){}public void setExactAndAllowWhileIdle(int t,long a,PendingIntent p){}public void setAndAllowWhileIdle(int t,long a,PendingIntent p){}}',
'android/app/PendingIntent':'public class PendingIntent{public static final int FLAG_UPDATE_CURRENT=1,FLAG_IMMUTABLE=2;public static PendingIntent getActivity(android.content.Context c,int r,android.content.Intent i,int f){return null;}public static PendingIntent getBroadcast(android.content.Context c,int r,android.content.Intent i,int f){return null;}}',
'android/app/NotificationManager':'public class NotificationManager{public static final int IMPORTANCE_DEFAULT=3;public Notification last;public void notify(int i,Notification n){last=n;}public void cancel(int i){}public void createNotificationChannel(NotificationChannel c){}}',
'android/app/NotificationChannel':'public class NotificationChannel{public NotificationChannel(String a,CharSequence b,int c){}public void setDescription(String d){}}',
'android/app/Notification':'''public class Notification{public static final int VISIBILITY_PRIVATE=0,DEFAULT_SOUND=1;public static final String CATEGORY_REMINDER="r";public String title,text,big;
 public static class BigTextStyle{String t;public BigTextStyle bigText(CharSequence s){t=s.toString();return this;}}
 public static class Builder{final Notification n=new Notification();public Builder(android.content.Context c){}public Builder(android.content.Context c,String ch){}
 public Builder setColor(int c){return this;}public Builder setContentTitle(CharSequence s){n.title=s.toString();return this;}public Builder setContentText(CharSequence s){n.text=s.toString();return this;}public Builder setStyle(BigTextStyle s){n.big=s.t;return this;}public Builder setContentIntent(PendingIntent p){return this;}public Builder setAutoCancel(boolean b){return this;}public Builder setVisibility(int v){return this;}public Builder setCategory(String c){return this;}public Builder setWhen(long w){return this;}public Builder setDefaults(int d){return this;}public Notification build(){return n;}}}''',
'android/icu/util/TimeZone':'public class TimeZone{public static TimeZone getTimeZone(String s){return null;}}',
'android/icu/util/ULocale':'public class ULocale{public static final ULocale US=null;}',
'android/icu/util/Calendar':'public class Calendar{public static final int DAY_OF_MONTH=5,MONTH=2;}',
# the JDK's own Umm al-Qura calendar
'android/icu/util/IslamicCalendar':'public class IslamicCalendar{public enum CalculationType{ISLAMIC_UMALQURA}java.time.chrono.HijrahDate d;public IslamicCalendar(TimeZone z,ULocale l){}public void setCalculationType(CalculationType t){}public void setTimeInMillis(long t){d=java.time.chrono.HijrahDate.from(java.time.Instant.ofEpochMilli(t).atZone(java.time.ZoneOffset.UTC).toLocalDate());}public int get(int f){return f==5?d.get(java.time.temporal.ChronoField.DAY_OF_MONTH):d.get(java.time.temporal.ChronoField.MONTH_OF_YEAR)-1;}}',
'com/mushafi/app/Clock':'public class Clock{public static long now;}',
'com/mushafi/app/MainActivity':'class MainActivity{}','com/mushafi/app/DailyReminderReceiver':'class DailyReminderReceiver{}',
'com/mushafi/app/MushafiWidget':'class MushafiWidget{static void refresh(android.content.Context c){}}',
'com/mushafi/app/PrayerRemoteSource':'class PrayerRemoteSource{static void init(android.content.Context c){}}',
'com/mushafi/app/AppIdentity':'class AppIdentity{static int notificationColor(android.content.Context c){return 0;}static android.app.Notification.Builder decorate(android.content.Context c,android.app.Notification.Builder b){return b;}}',
'com/mushafi/app/PrayerScheduler':'class PrayerScheduler{static boolean notifications(android.content.Context c){return true;}static boolean exact(android.content.Context c){return true;}static boolean channelEnabled(android.content.Context c,String s){return true;}}',
'com/mushafi/app/PrayerCalculator':'class PrayerCalculator{static java.util.Calendar day(PrayerSettings s,long now,int d){return DailyReminderPlan.day(now,java.util.TimeZone.getDefault(),d);}static org.json.JSONObject calculate(PrayerSettings s,java.util.Calendar c)throws org.json.JSONException{return new org.json.JSONObject().put("maghrib",DailyReminderPlan.wall(c,18,0));}}',
}
for n,b in F.items():
    p=os.path.join(sys.argv[1],n+'.java');os.makedirs(os.path.dirname(p),exist_ok=True)
    open(p,'w').write('package '+os.path.dirname(n).replace('/','.')+';\n'+b)
