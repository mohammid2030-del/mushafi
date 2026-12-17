package com.mushafi.app;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.graphics.*;
import android.os.*;
import android.text.*;
import android.view.View;
import android.widget.RemoteViews;
import org.json.*;
import java.util.*;
import java.io.*;

/** Local-only home widgets. Uses the very same validated prayer settings/calculator as the app. */
public class MushafiWidget extends AppWidgetProvider {
 public static class Prayer extends MushafiWidget {}
 public static class Date extends MushafiWidget {}
 public static class Daily extends MushafiWidget {}
 public static class Times extends MushafiWidget {}
 public static class Counter extends MushafiWidget {}
 public static class Adhkar extends MushafiWidget {}
 public static class Dua extends MushafiWidget {}
 public static class Page extends MushafiWidget {}
 public static class DayName extends MushafiWidget {}
 public static class Moon extends MushafiWidget {}
 public static class Occasions extends MushafiWidget {}
 public static class Calendar extends MushafiWidget {}
 public static class Now extends MushafiWidget {}
 static final Class<?>[] TYPES={Prayer.class,Date.class,Daily.class,Times.class,Counter.class,Adhkar.class,Dua.class,Page.class,DayName.class,Moon.class,Occasions.class,Calendar.class,Now.class};
 /** Older look setting ("float", "dark", "light"); only the earlier renderer in WidgetArt reads it. */
 public static String themeSetting(Context c,int id){return c.getSharedPreferences("widgets",0).getString(id+".theme","float");}
 static final String REFRESH="com.mushafi.app.WIDGET_REFRESH";
 public static String kind(AppWidgetProviderInfo info){String n=info==null?"":info.provider.getClassName();if(n.endsWith("$Date"))return "date";if(n.endsWith("$Daily"))return "daily";String suffix=n.substring(n.lastIndexOf('$')+1).toLowerCase(Locale.ROOT);return WidgetArt.handles(suffix)?suffix:"prayer";}
 static int[] ids(Context c,Class<?> type){return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,type));}
 public static boolean owns(Context c,int id){AppWidgetProviderInfo i=AppWidgetManager.getInstance(c).getAppWidgetInfo(id);return i!=null&&c.getPackageName().equals(i.provider.getPackageName())&&i.provider.getClassName().startsWith(MushafiWidget.class.getName()+"$");}
 public static void refresh(Context c){Context app=c.getApplicationContext();new Thread(()->updateAll(app),"mushafi-widgets").start();}
 public static synchronized void updateAll(Context c){for(Class<?> t:TYPES)for(int id:ids(c,t))update(c,id);schedule(c);}
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){for(int id:ids)update(c,id);schedule(c);}
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle b){update(c,id,b);}
 @Override public void onDeleted(Context c,int[] ids){SharedPreferences.Editor e=c.getSharedPreferences("widgets",0).edit();for(int id:ids)for(String key:new String[]{"theme","language","content"})e.remove(id+"."+key);e.apply();schedule(c);}
 @Override public void onReceive(Context c,Intent i){super.onReceive(c,i);String a=i.getAction();if(a!=null&&!a.startsWith("android.appwidget.action.")){PendingResult pending=goAsync();new Thread(()->{try{updateAll(c.getApplicationContext());}finally{pending.finish();}},"widget-refresh").start();}}
 static boolean exact(Context c){return Build.VERSION.SDK_INT<31||((AlarmManager)c.getSystemService(Context.ALARM_SERVICE)).canScheduleExactAlarms();}
 static PendingIntent alarm(Context c){return PendingIntent.getBroadcast(c,931,new Intent(c,MushafiWidget.class).setAction(REFRESH),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 static void schedule(Context c){AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);a.cancel(alarm(c));boolean any=false;for(Class<?> t:TYPES)any|=ids(c,t).length>0;if(!any)return;long now=System.currentTimeMillis(),next=now+30*60000L;try{PrayerSettings s=PrayerSettings.load(c);if(s.json.optBoolean("confirmed")){JSONObject snap=PrayerCalculator.snapshot(s,now);JSONArray days=snap.getJSONArray("days");for(int d=0;d<days.length();d++)for(String key:PrayerSettings.KEYS){long time=days.getJSONObject(d).getLong(key);if(time>now)next=Math.min(next,time+1000);if(time+30*60000L>now)next=Math.min(next,time+30*60000L+1000);}}}catch(Exception ignored){}java.util.Calendar midnight=java.util.Calendar.getInstance();midnight.add(java.util.Calendar.DATE,1);midnight.set(java.util.Calendar.HOUR_OF_DAY,0);midnight.set(java.util.Calendar.MINUTE,0);midnight.set(java.util.Calendar.SECOND,1);next=Math.min(next,midnight.getTimeInMillis());try{if(exact(c))a.setExactAndAllowWhileIdle(AlarmManager.RTC,Math.max(now+1000,next),alarm(c));else a.setAndAllowWhileIdle(AlarmManager.RTC,Math.max(now+1000,next),alarm(c));}catch(SecurityException e){a.setAndAllowWhileIdle(AlarmManager.RTC,Math.max(now+1000,next),alarm(c));}}
 public static String language(Context c,int id){String pref=c.getSharedPreferences("widgets",0).getString(id+".language","app");return pref.equals("app")?UiLocale.language(c):UiLocale.normalize(pref);}
 static JSONObject read(Context c,String name)throws Exception{try(InputStream in=c.getAssets().open(name);ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);return new JSONObject(out.toString("UTF-8"));}}
 static String format(long value,String pattern,Locale locale,TimeZone zone){java.text.SimpleDateFormat f=new java.text.SimpleDateFormat(pattern,locale);f.setTimeZone(zone);return f.format(new java.util.Date(value));}
 static String time(Context c,long value,Locale locale,TimeZone zone){return format(value,android.text.format.DateFormat.is24HourFormat(c)?"HH:mm":"h:mm a",locale,zone);}
 static String date(long now,Locale locale,TimeZone zone,boolean hijri){if(hijri&&Build.VERSION.SDK_INT>=24){android.icu.text.SimpleDateFormat f=new android.icu.text.SimpleDateFormat("d MMMM y",new android.icu.util.ULocale(locale.toLanguageTag()+"@calendar=islamic-umalqura"));f.setTimeZone(android.icu.util.TimeZone.getTimeZone(zone.getID()));return f.format(new java.util.Date(now));}if(hijri){java.util.Calendar local=java.util.Calendar.getInstance(zone);local.setTimeInMillis(now);java.util.Calendar utc=java.util.Calendar.getInstance(TimeZone.getTimeZone("UTC"));utc.clear();utc.set(local.get(java.util.Calendar.YEAR),local.get(java.util.Calendar.MONTH),local.get(java.util.Calendar.DAY_OF_MONTH));long l=utc.getTimeInMillis()/86400000L+2440588-1948440+10632,n=(l-1)/10631;l=l-10631*n+354;long j=((10985-l)/5316)*((50*l)/17719)+(l/5670)*((43*l)/15238);l=l-((30-j)/15)*((17719*j)/50)-(j/16)*((15238*j)/43)+29;int month=(int)((24*l)/709),day=(int)(l-(709*month)/24),year=(int)(30*n+j-30);String[] names=locale.getLanguage().equals("ar")?new String[]{"محرم","صفر","ربيع الأول","ربيع الآخر","جمادى الأولى","جمادى الآخرة","رجب","شعبان","رمضان","شوال","ذو القعدة","ذو الحجة"}:new String[]{"Muharram","Safar","Rabi I","Rabi II","Jumada I","Jumada II","Rajab","Shaban","Ramadan","Shawwal","Dhul Qadah","Dhul Hijjah"};java.text.NumberFormat f=java.text.NumberFormat.getIntegerInstance(locale);f.setGroupingUsed(false);return f.format(day)+" "+names[Math.max(0,Math.min(11,month-1))]+" "+f.format(year)+(locale.getLanguage().equals("ar")?" هـ (حسابي)":" AH (civil)");}return format(now,"d MMMM y",locale,zone);}
 /** Every widget kind is drawn by WidgetHome in the design of the iOS widgets. */
 public static RemoteViews views(Context c,int id,String kind,int width,int height,long now)throws Exception{return WidgetHome.render(c,id,kind,width,height,now);}
 static RemoteViews sized(Context c,int id,String kind,int width,int height)throws Exception{return views(c,id,kind,Math.max(100,Math.min(700,width)),Math.max(64,Math.min(700,height)),System.currentTimeMillis());}
 public static void update(Context c,int id){update(c,id,AppWidgetManager.getInstance(c).getAppWidgetOptions(id));}
 public static void update(Context c,int id,Bundle b){if(!owns(c,id))return;try{AppWidgetManager manager=AppWidgetManager.getInstance(c);String kind=kind(manager.getAppWidgetInfo(id));RemoteViews result=null;
 if(Build.VERSION.SDK_INT>=31){ArrayList<android.util.SizeF> sizes=b.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);if(sizes!=null&&!sizes.isEmpty()){Map<android.util.SizeF,RemoteViews> variants=new LinkedHashMap<>();for(android.util.SizeF size:sizes){if(size.getWidth()<=0||size.getHeight()<=0)continue;variants.put(size,sized(c,id,kind,(int)size.getWidth(),(int)size.getHeight()));if(variants.size()==2)break;}if(!variants.isEmpty())result=new RemoteViews(variants);}}
 if(result==null){int minW=b.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,300),maxW=b.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH,minW),minH=b.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,180),maxH=b.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,minH);result=new RemoteViews(sized(c,id,kind,maxW,minH),sized(c,id,kind,minW,maxH));}manager.updateAppWidget(id,result);
 }catch(Exception e){RemoteViews fallback=new RemoteViews(c.getPackageName(),R.layout.mushafi_widget_top_general);fallback.setTextViewText(R.id.widget_footer,language(c,id).equals("ar")?"افتح مصحفي لمراجعة الموقع والمواقيت":"Open Mushafi to check location and prayer times");fallback.setViewVisibility(R.id.widget_countdown,View.GONE);Intent open=new Intent(c,MainActivity.class).setAction("com.mushafi.app.OPEN_WIDGET."+id).putExtra("openPrayer",true);fallback.setOnClickPendingIntent(R.id.widget_root,PendingIntent.getActivity(c,10000+id,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));AppWidgetManager.getInstance(c).updateAppWidget(id,fallback);}}
}
