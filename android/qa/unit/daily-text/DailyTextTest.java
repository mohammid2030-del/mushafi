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
   Set<String> seen=new HashSet<>(),refs=new HashSet<>();Clock.now=1782000000000L;   // summer 2026: covers all kinds and all ten duas
   for(int step=0;step<40;step++){for(DailyReminderPlan.Event ev:DailyReminderScheduler.events(c,Clock.now)){
     long keep=Clock.now;Clock.now=ev.at;c.nm.last=null;DailyReminderScheduler.deliver(c,new Intent().putExtra("at",ev.at).putExtra("kind",ev.kind));Clock.now=keep;if(c.nm.last==null)continue;
     String t=c.nm.last.title,b=c.nm.last.text,name=lang+" "+ev.kind;boolean first=seen.add(ev.kind);need(b.equals(c.nm.last.big),name+" big text");
     boolean verse=ev.kind.equals("dua")||ev.kind.equals("fridayDua")||ev.kind.equals("salawat");String[] p=b.split("\n");
     String ui=verse?p[p.length-1]:b;if(verse){refs.add(ui);JSONObject d=DailyReminderScheduler.content(c);boolean same=ev.kind.equals("salawat")?b.startsWith(d.getJSONObject("salawat").getString("text")):false;if(!same)for(int i=0;i<d.getJSONArray("pool").length();i++)same|=b.startsWith(d.getJSONArray("pool").getJSONObject(i).getString("text")+"\n");need(same,name+" sacred text unchanged");}
     String key=ev.kind+"|"+ev.at;if(lang.equals("ar")){ar.put(key,t+"\n"+ui);need(arabic(t)&&arabic(ui),name+" Arabic stays Arabic");}
     else{String[] was=ar.get(key).split("\n",2);need(!was[0].equals(t),name+" title untranslated: "+t);need(!was[1].equals(ui),name+" body untranslated: "+ui);if(!lang.equals("ur"))need(!arabic(t+ui),name+" Arabic left: "+t+" / "+ui);}
     need(!(t+b).matches("(?s).*[\u0660-\u0669].*"),name+" digits");
     if(first&&(lang.equals("en")||lang.equals("ur")))System.out.println("  "+name+": "+t+" | "+ui.replace("\n"," / "));
    }Clock.now+=86400000L*5;}
   need(seen.size()==DailyReminderPlan.KINDS.length,lang+" kinds seen "+seen);need(refs.size()>=11,lang+" sources seen "+refs.size());
  }
  System.out.println(failed==0?"PASS "+checks+" checks":failed+" of "+checks+" failed");System.exit(failed==0?0:1);
 }
}
