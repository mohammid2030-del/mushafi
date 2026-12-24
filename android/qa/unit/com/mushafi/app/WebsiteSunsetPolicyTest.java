package com.mushafi.app;
import org.json.JSONObject;
public final class WebsiteSunsetPolicyTest {
 private static int n;
 private static void need(boolean b,String label){n++;if(!b)throw new AssertionError(label);}
 public static void main(String[] a) throws Exception{
  long D=WebsiteSunsetPolicy.DAY,end=WebsiteSunsetPolicy.parseUtc("2027-02-14T21:00:00Z"),srv=end-30*D;
  need(end>0,"strict UTC date parsed");
  for(String bad:new String[]{"","2027-02-14","2027-02-14T21:00:00+03:00","2027-13-01T00:00:00Z","2027-02-30T00:00:00Z","x"})need(WebsiteSunsetPolicy.parseUtc(bad)==0,"invalid date refused: "+bad);
  // Off unless an approved, well-formed entry exists
  need(!WebsiteSunsetPolicy.parse((String)null,srv).enabled,"no entry = off");
  need(!WebsiteSunsetPolicy.parse("",srv).enabled,"empty = off");
  need(!WebsiteSunsetPolicy.parse("{not json",srv).enabled,"malformed = off");
  need(!WebsiteSunsetPolicy.parse("{\"v\":1,\"enabled\":false,\"endsAt\":\"2027-02-14T21:00:00Z\"}",srv).enabled,"cancelled = off");
  need(!WebsiteSunsetPolicy.parse("{\"v\":2,\"enabled\":true,\"endsAt\":\"2027-02-14T21:00:00Z\"}",srv).enabled,"unknown version = off");
  need(!WebsiteSunsetPolicy.parse("{\"v\":1,\"enabled\":\"yes\",\"endsAt\":\"2027-02-14T21:00:00Z\"}",srv).enabled,"enabled must be a boolean");
  need(!WebsiteSunsetPolicy.parse("{\"v\":1,\"enabled\":true}",srv).enabled,"no date = off");
  need(!WebsiteSunsetPolicy.parse("{\"v\":1,\"enabled\":true,\"endsAt\":\"2028-06-01T00:00:00Z\"}",srv).enabled,"over 400 days ahead = off");
  WebsiteSunsetPolicy p=WebsiteSunsetPolicy.parse("{\"v\":1,\"enabled\":true,\"endsAt\":\"2027-02-14T21:00:00Z\"}",srv);
  need(p.enabled&&p.endsAt==end,"enabled entry read");
  // Phases and days left
  need(p.phase(srv)==WebsiteSunsetPolicy.COUNTDOWN,"countdown before the date");
  need(WebsiteSunsetPolicy.daysLeft(end,srv)==30,"30 days left");
  need(WebsiteSunsetPolicy.daysLeft(end,end-1)==1,"last second still 1 day");
  need(WebsiteSunsetPolicy.daysLeft(end,end-D-1)==2,"partial day rounds up");
  need(p.phase(end-1)==WebsiteSunsetPolicy.COUNTDOWN&&p.phase(end)==WebsiteSunsetPolicy.ENDED,"ends exactly at endsAt");
  need(WebsiteSunsetPolicy.daysLeft(end,end+5*D)==0,"0 after the end");
  // Extension and cancellation from the remote entry
  WebsiteSunsetPolicy ext=WebsiteSunsetPolicy.parse("{\"v\":1,\"enabled\":true,\"endsAt\":\"2027-03-01T21:00:00Z\"}",srv);
  need(ext.phase(end+D)==WebsiteSunsetPolicy.COUNTDOWN,"extended date reopens the countdown");
  // Clock: device time moved back cannot undo the end; forward only shows it early
  need(WebsiteSunsetPolicy.trustedNow(end-20*D,end+D,0)==end+D,"clock moved back: server-anchored time wins");
  need(WebsiteSunsetPolicy.trustedNow(end-20*D,0,end+2*D)==end+2*D,"clock moved back after reboot: highest server time seen wins");
  need(WebsiteSunsetPolicy.trustedNow(end+40*D,srv,srv)==srv,"clock moved forward, server time known this boot: the device clock is ignored (no early end)");
  need(WebsiteSunsetPolicy.trustedNow(end+40*D,0,srv)==end+40*D,"clock moved forward after a reboot, offline: device time used (end shown early until the next online read)");
  need(WebsiteSunsetPolicy.trustedNow(srv-3*D,srv,srv)==srv,"clock a few days slow, server time known: server time");
  need(WebsiteSunsetPolicy.trustedNow(srv+D,0,0)==srv+D,"no server time: device clock");
  // Who can move
  need(!WebsiteSunsetPolicy.canMove(23,true),"Android 6 cannot install the Play version");
  need(!WebsiteSunsetPolicy.canMove(30,false),"no Play Store: cannot move");
  need(WebsiteSunsetPolicy.canMove(24,true),"Android 7 with Play Store can move");
  JSONObject s=new JSONObject(p.toJson(end+D,30,true,false));
  need("ended".equals(s.getString("phase"))&&s.getBoolean("block")&&s.getInt("daysLeft")==0,"ended + can move = end screen");
  s=new JSONObject(p.toJson(end+D,23,true,false));
  need("ended".equals(s.getString("phase"))&&!s.getBoolean("block")&&!s.getBoolean("canMove"),"ended on Android 6 = notice, never blocked");
  s=new JSONObject(p.toJson(end+D,30,false,false));
  need(!s.getBoolean("block"),"ended without Play Store = notice, never blocked");
  s=new JSONObject(p.toJson(srv,30,true,true));
  need("countdown".equals(s.getString("phase"))&&s.getInt("daysLeft")==30&&s.getBoolean("playInstalled")&&!s.getBoolean("block"),"countdown json");
  need(!p.stopsReminders(end-1,30,true),"reminders kept during the countdown");
  need(p.stopsReminders(end,30,true),"reminders stop at the end on a phone that can move");
  need(!p.stopsReminders(end+D,23,true)&&!p.stopsReminders(end+D,30,false),"Android 6 / no Play Store keep their reminders");
  need(!ext.stopsReminders(end+D,30,true),"extended date: reminders back");
  need(!WebsiteSunsetPolicy.OFF.stopsReminders(end+D,30,true),"off: reminders never stopped");
  need("none".equals(new JSONObject(WebsiteSunsetPolicy.OFF.toJson(end+D,30,true,true)).getString("phase")),"off json");
  System.out.println("PASS website sunset policy ("+n+" checks): off by default, strict dates, 400-day cap, phases, days left, extend/cancel, clock changes, Android 6/no Play Store never blocked, reminders stop only after the end.");
 }
}
