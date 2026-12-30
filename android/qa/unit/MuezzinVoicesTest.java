import com.mushafi.app.*;import org.json.*;import java.util.*;
/** Every muezzin is accepted, kept on reload and names his own sound; anything else is refused.
    Pure JVM: compile like FajrIqamaTest, with AdhanPlaybackService for the sound names. */
public final class MuezzinVoicesTest {
 static int checks=0;
 static void need(boolean ok,String message){if(!ok)throw new AssertionError(message);checks++;}
 public static void main(String[] args)throws Exception{
  need(PrayerSettings.VOICES.length==31&&new HashSet<>(Arrays.asList(PrayerSettings.VOICES)).size()==31,"31 voices, none twice");
  for(String v:PrayerSettings.VOICES){PrayerSettings s=new PrayerSettings(new JSONObject().put("voice",v));need(s.json.getString("voice").equals(v),v);need(new PrayerSettings(new JSONObject(s.json.toString())).json.toString().equals(s.json.toString()),v+" not stable on reload");
   if(!v.equals("announce")&&!v.equals("silent"))for(String k:PrayerSettings.KEYS)need(AdhanPlaybackService.soundName(v,k,0).equals("adhan_"+v),v+" sound at "+k);}
  need(new PrayerSettings(new JSONObject()).json.getString("voice").equals("afasy"),"default voice");
  for(String v:new String[]{"someone","","MULLA","mulla "}){boolean refused=false;try{refused=!new PrayerSettings(new JSONObject().put("voice",v)).json.getString("voice").equals(v);}catch(Exception e){refused=true;}need(refused,"accepted «"+v+"»");}
  System.out.println("PASS "+checks+" checks");
 }
}
