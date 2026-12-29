import com.mushafi.app.*;import org.json.*;
/** Fajr iqama: 25 minutes in Saudi Arabia, 20 elsewhere, and the person's own value always wins.
    Pure JVM: compile with PrayerSettings, PrayerRegion and org.json (Android stubs only for the unused Context code). */
public final class FajrIqamaTest {
 static int checks=0;
 static void need(boolean ok,String message){if(!ok)throw new AssertionError(message);checks++;}
 static JSONObject saved(String zone,Integer iqama,Boolean auto)throws Exception{JSONObject o=new JSONObject().put("timezone",zone);if(iqama!=null)o.put("prayers",new JSONObject().put("fajr",new JSONObject().put("iqama",iqama)));if(auto!=null)o.put("fajrIqamaAuto",auto);return o;}
 static void is(String zone,Integer iqama,Boolean auto,int want,boolean wantAuto)throws Exception{PrayerSettings s=new PrayerSettings(saved(zone,iqama,auto));String name=zone+" saved="+iqama+" auto="+auto;need(s.row("fajr").getInt("iqama")==want,name+" gave "+s.row("fajr").getInt("iqama"));need(s.json.getBoolean("fajrIqamaAuto")==wantAuto,name+" auto flag");
  PrayerSettings again=new PrayerSettings(new JSONObject(s.json.toString()));need(again.json.toString().equals(s.json.toString()),name+" not stable on reload");}
 static PrayerSettings move(PrayerSettings s,String zone)throws Exception{return new PrayerSettings(new JSONObject(s.json.toString()).put("timezone",zone));}
 public static void main(String[] args)throws Exception{
  is("Asia/Riyadh",null,null,25,true);is("Africa/Cairo",null,null,20,true);is("Asia/Kuwait",null,null,20,true);is("Asia/Aden",null,null,20,true);
  is("Asia/Riyadh",20,null,25,true);is("Europe/London",20,null,20,true);          // settings from an older version, untouched
  for(int own:new int[]{0,5,15,19,25,30,120}){is("Asia/Riyadh",own,null,own,false);is("Africa/Cairo",own,null,own,false);} // older version, changed
  is("Asia/Riyadh",20,false,20,false);is("Africa/Cairo",25,false,25,false);        // chosen in this version
  is("Asia/Riyadh",30,true,30,false);                                              // a value that is no default is a choice
  PrayerSettings s=new PrayerSettings(saved("Asia/Riyadh",null,null));s=move(s,"Europe/London");need(s.row("fajr").getInt("iqama")==20,"leaving Saudi Arabia");s=move(s,"Asia/Riyadh");need(s.row("fajr").getInt("iqama")==25,"returning");
  s=new PrayerSettings(saved("Asia/Riyadh",20,false));need(move(move(s,"Europe/London"),"Asia/Riyadh").row("fajr").getInt("iqama")==20,"own value survives travel");
  s=new PrayerSettings(new JSONObject());for(String k:new String[]{"dhuhr","asr","isha"})need(s.row(k).getInt("iqama")==20,k);need(s.row("maghrib").getInt("iqama")==10,"maghrib");
  System.out.println("PASS "+checks+" checks");
 }
}
