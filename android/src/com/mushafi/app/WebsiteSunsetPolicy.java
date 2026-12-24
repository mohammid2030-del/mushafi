package com.mushafi.app;
import org.json.JSONException;
import org.json.JSONObject;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
/** Website build only: the end of the website version (com.mushafi.app), set remotely in the update manifest as
 *  "sunset":{"v":1,"enabled":true,"endsAt":"2027-02-15T21:00:00Z"}. No entry, enabled false, or anything malformed
 *  means "off", so nothing is shown until the owner publishes an approved date. Pure logic (no Android) for tests. */
final class WebsiteSunsetPolicy {
 static final String PLAY_PACKAGE="com.mohammedasif.mushafi";
 static final long DAY=86_400_000L,MAX_AHEAD=400L*DAY;
 static final int NONE=0,COUNTDOWN=1,ENDED=2;
 final boolean enabled;final long endsAt;
 private WebsiteSunsetPolicy(boolean enabled,long endsAt){this.enabled=enabled;this.endsAt=endsAt;}
 static final WebsiteSunsetPolicy OFF=new WebsiteSunsetPolicy(false,0);
 /** serverNow: the server's clock when the entry was read (0 if unknown). An end date more than 400 days ahead is ignored. */
 static WebsiteSunsetPolicy parse(JSONObject o,long serverNow){
  if(o==null||o.optInt("v",0)!=1||!o.optBoolean("enabled",false))return OFF;
  long t=parseUtc(o.optString("endsAt",""));
  if(t<=0||serverNow>0&&t>serverNow+MAX_AHEAD)return OFF;
  return new WebsiteSunsetPolicy(true,t);
 }
 static WebsiteSunsetPolicy parse(String json,long serverNow){
  if(json==null||json.isEmpty())return OFF;
  try{return parse(new JSONObject(json),serverNow);}catch(JSONException e){return OFF;}
 }
 /** Strict "YYYY-MM-DDTHH:MM:SSZ" (UTC). Returns 0 when invalid. */
 static long parseUtc(String s){
  if(s==null||!s.matches("\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z"))return 0;
  SimpleDateFormat f=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'",Locale.US);f.setTimeZone(TimeZone.getTimeZone("UTC"));f.setLenient(false);
  try{Date d=f.parse(s);return d==null?0:d.getTime();}catch(ParseException e){return 0;}
 }
 /** "Now" for the decision. anchored = the server time plus the time elapsed since (same boot only), floor = the highest
  *  server-based time seen before. With an anchor the device clock is not used at all, so moving it either way changes
  *  nothing. Without one (rebooted and offline since) the device clock is used, but never earlier than the floor:
  *  turning it back does not undo the end; turning it forward can show the end early until the next online read
  *  (nothing is stored from the device clock, so correcting it brings the countdown back). */
 static long trustedNow(long deviceNow,long anchored,long floor){return anchored>0?Math.max(anchored,floor):Math.max(deviceNow,floor);}
 int phase(long now){if(!enabled)return NONE;return now>=endsAt?ENDED:COUNTDOWN;}
 static int daysLeft(long endsAt,long now){if(now>=endsAt)return 0;return (int)Math.min(Integer.MAX_VALUE,(endsAt-now+DAY-1)/DAY);}
 /** The Google Play version needs Android 7 (API 24) and the Play Store. Devices without them are told, never blocked. */
 static boolean canMove(int sdk,boolean playStoreInstalled){return sdk>=24&&playStoreInstalled;}
 /** After the end, on phones that can move: this version stops all its alerts, so people who
  *  installed the Google Play version are not alerted twice. Phones that cannot move keep everything. */
 boolean stopsReminders(long now,int sdk,boolean playStoreInstalled){return phase(now)==ENDED&&canMove(sdk,playStoreInstalled);}
 String toJson(long now,int sdk,boolean playStoreInstalled,boolean playAppInstalled){
  try{
   int p=phase(now);boolean move=canMove(sdk,playStoreInstalled);
   JSONObject o=new JSONObject().put("phase",p==NONE?"none":p==COUNTDOWN?"countdown":"ended");
   if(p!=NONE)o.put("endsAt",endsAt).put("daysLeft",daysLeft(endsAt,now)).put("canMove",move).put("playInstalled",playAppInstalled).put("block",p==ENDED&&move);
   return o.toString();
  }catch(JSONException e){return "{\"phase\":\"none\"}";}
 }
}
