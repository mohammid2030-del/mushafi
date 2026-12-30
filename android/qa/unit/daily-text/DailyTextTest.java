package com.mushafi.app;
import android.content.*;import java.util.*;import org.json.*;
/** Runs the real DailyReminderScheduler.deliver for every kind in every language and reads the notification. */
public final class DailyTextTest {
 static int checks=0,failed=0;
 static void need(boolean ok,String m){checks++;if(!ok){failed++;System.out.println("FAIL "+m);}}
 static boolean arabic(String s){for(char ch:s.toCharArray())if(Character.UnicodeBlock.of(ch)==Character.UnicodeBlock.ARABIC&&Character.isLetter(ch))return true;return false;}
 public static void main(String[] a)throws Exception{
  TimeZone.setDefault(TimeZone.getTimeZone("Asia/Riyadh"));Map<String,String> ar=new HashMap<>();
  for(String lang:new String[]{"ar","en","ur","bn","tr","fr","am","ru"}){
   Context c=new Context();SharedPreferences.Editor e=c.getSharedPreferences("daily_reminders",0).edit().putBoolean("consent",true).putBoolean("on_white",true);UiLocale.save(c,lang);
   c.getSharedPreferences("prayer_times",0).edit().putString("settings","{\"confirmed\":true}");
   Set<String> seen=new HashSet<>(),refs=new HashSet<>(),charitySeen=new HashSet<>();Clock.now=1782000000000L;   // summer 2026: covers all kinds and all ten duas
   for(int step=0;step<40;step++){for(DailyReminderPlan.Event ev:DailyReminderScheduler.events(c,Clock.now)){
     long keep=Clock.now;Clock.now=ev.at;c.nm.last=null;DailyReminderScheduler.deliver(c,new Intent().putExtra("at",ev.at).putExtra("kind",ev.kind));Clock.now=keep;if(c.nm.last==null)continue;
     String t=c.nm.last.title,b=c.nm.last.text,name=lang+" "+ev.kind;boolean first=seen.add(ev.kind);need(b.equals(c.nm.last.big),name+" big text");
     boolean charity=ev.kind.equals("charity"),verse=ev.kind.equals("dua")||ev.kind.equals("fridayDua")||ev.kind.equals("salawat")||charity&&b.contains("\n");
     if(charity){Calendar cal=Calendar.getInstance();cal.setTimeInMillis(ev.at);need(cal.get(Calendar.DAY_OF_MONTH)==27&&cal.get(Calendar.HOUR_OF_DAY)==9&&cal.get(Calendar.MINUTE)==30,name+" time");charitySeen.add(t);}String[] p=b.split("\n");
     String ui=verse?p[p.length-1]:b;if(verse){refs.add(ui);JSONObject d=DailyReminderScheduler.content(c);boolean same=ev.kind.equals("salawat")?b.startsWith(d.getJSONObject("salawat").getString("text")):false;if(charity)for(int i=0;i<d.getJSONArray("charity").length();i++)same|=b.startsWith(d.getJSONArray("charity").getJSONObject(i).getString("text")+"\n");else if(!same)for(int i=0;i<d.getJSONArray("pool").length();i++)same|=b.startsWith(d.getJSONArray("pool").getJSONObject(i).getString("text")+"\n");need(same,name+" sacred text unchanged");}
     String key=ev.kind+"|"+ev.at;if(lang.equals("ar")){ar.put(key,t+"\n"+ui);need(arabic(t)&&arabic(ui),name+" Arabic stays Arabic");}
     else{String[] was=ar.get(key).split("\n",2);need(!was[0].equals(t),name+" title untranslated: "+t);need(!was[1].equals(ui)||ui.startsWith("المزمل "),name+" body untranslated: "+ui);if(!lang.equals("ur"))need(!arabic(t+ui),name+" Arabic left: "+t+" / "+ui);}
     need(!(t+b).matches("(?s).*[\u0660-\u0669].*"),name+" digits");
     if(first&&(lang.equals("en")||lang.equals("ur")))System.out.println("  "+name+": "+t+" | "+ui.replace("\n"," / "));
    }Clock.now+=86400000L*5;}
   need(seen.size()==DailyReminderPlan.KINDS.length,lang+" kinds seen "+seen);need(charitySeen.size()>=6,lang+" charity messages seen "+charitySeen.size());need(refs.size()>=11,lang+" sources seen "+refs.size());
  }
  for(Object[] p:new Object[][]{{"Riyadh",24.71,46.68,true},{"Jeddah",21.54,39.17,true},{"Dammam",26.43,50.10,true},{"Abha",18.22,42.50,true},{"Tabuk",28.38,36.57,true},{"Arar",30.98,41.02,true},{"Manama",26.22,50.58,false},{"Kuwait",29.37,47.98,false},{"Doha",25.29,51.53,false},{"Dubai",25.2,55.27,false},{"Sanaa",15.37,44.19,false},{"Amman",31.95,35.93,false},{"Cairo",30.04,31.24,false}}){
   Context c=new Context();c.getSharedPreferences("daily_reminders",0).edit().putBoolean("consent",true);c.getSharedPreferences("prayer_times",0).edit().putString("settings","{\"confirmed\":true,\"latitude\":"+p[1]+",\"longitude\":"+p[2]+"}");
   for(String zone:new String[]{"Asia/Riyadh","Africa/Cairo"}){TimeZone.setDefault(TimeZone.getTimeZone(zone));boolean any=false;for(DailyReminderPlan.Event ev:DailyReminderScheduler.events(c,Clock.now))any|=ev.kind.equals("charity");need(any==((Boolean)p[3]&&zone.equals("Asia/Riyadh")),p[0]+" "+zone+" charity "+any);}
   TimeZone.setDefault(TimeZone.getTimeZone("Asia/Riyadh"));}
  {Context c=new Context();c.getSharedPreferences("prayer_times",0).edit().putString("settings","{\"confirmed\":true}");c.getSharedPreferences("daily_reminders",0).edit().putBoolean("consent",true).putBoolean("on_charity",false);need(!DailyReminderScheduler.enabled(c,"charity"),"switched off");need(DailyReminderScheduler.enabled(c,"morning"),"others stay on");}
  // every day of a year: the next 27th is always known ahead
  for(int d=0;d<366;d++){long now=1782000000000L+d*86400000L;long next=0;for(DailyReminderPlan.Event ev:DailyReminderPlan.charity(now,TimeZone.getDefault()))if(ev.at>now){next=ev.at;break;}need(next>now&&next-now<=31*86400000L+43200000L,"next 27th from day "+d);}
  Set<Integer> months=new HashSet<>();for(int m=0;m<12;m++)months.add(DailyReminderPlan.charityIndex(1782000000000L+m*2629800000L,TimeZone.getDefault(),12));need(months.size()==12,"a different message each month of the year");
  System.out.println(failed==0?"PASS "+checks+" checks":failed+" of "+checks+" failed");System.exit(failed==0?0:1);
 }
}
