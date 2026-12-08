package com.mushafi.app;

import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Looper;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

/** «رفيقك في السفر»: GPS in airplane mode (position and track for the in-cabin qibla) and a fixed-host route lookup by callsign. */
final class TravelNative implements LocationListener {
 static final int PERMISSION_CODE=74;
 private final MainActivity activity;
 private boolean running;
 TravelNative(MainActivity activity){this.activity=activity;}

 void start(){
  if(running)return;
  LocationManager manager=(LocationManager)activity.getSystemService(android.content.Context.LOCATION_SERVICE);
  if(manager==null||!manager.isProviderEnabled(LocationManager.GPS_PROVIDER)){emit("{\"error\":\"off\"}");return;}
  try{manager.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000L,0f,this,Looper.getMainLooper());running=true;emit("{\"state\":\"searching\"}");}
  catch(SecurityException e){emit("{\"error\":\"denied\"}");}
  catch(Exception e){emit("{\"error\":\"unavailable\"}");}
 }
 void stop(){
  if(!running)return;running=false;
  try{((LocationManager)activity.getSystemService(android.content.Context.LOCATION_SERVICE)).removeUpdates(this);}catch(Exception ignored){}
 }
 boolean running(){return running;}
 void emit(String json){activity.travelEvent("onTravelGps",json);}

 @Override public void onLocationChanged(Location l){
  try{
   JSONObject o=new JSONObject().put("lat",l.getLatitude()).put("lon",l.getLongitude()).put("acc",l.hasAccuracy()?l.getAccuracy():-1).put("time",l.getTime());
   if(l.hasBearing())o.put("course",l.getBearing());
   if(l.hasSpeed())o.put("speed",l.getSpeed());
   if(l.hasAltitude())o.put("alt",l.getAltitude());
   emit(o.toString());
  }catch(Exception ignored){}
 }
 @Override public void onProviderDisabled(String provider){emit("{\"error\":\"off\"}");}
 @Override public void onProviderEnabled(String provider){}
 @Override public void onStatusChanged(String provider,int status,Bundle extras){}

 /** Airports of a flight. candidates: JSON array of {callsign, file} from travel.js. The route is looked up in the free
  *  Virtual Radar Server standing data (one CSV per airline on GitHub), then on adsb.lol. Only the flight number is sent. */
 static String route(String candidates) throws Exception {
  JSONArray in=new JSONArray(candidates==null?"[]":candidates);boolean reached=false;String first=null;
  for(int i=0;i<in.length()&&i<3;i++){JSONObject c=in.optJSONObject(i);if(c==null)continue;
   String cs=c.optString("callsign"),file=c.optString("file");
   if(!cs.matches("[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]{0,2}"))continue;if(first==null)first=cs;
   if(!file.matches("[A-Z0-9]/[A-Z0-9]{2,3}-(all|[0-9])\\.csv"))continue;
   try{String body=get("https://raw.githubusercontent.com/vradarserver/standing-data/main/routes/schema-01/"+file,null);reached=true;if(body==null)continue;
    for(String line:body.split("\\r?\\n"))if(line.startsWith(cs+",")){String[] f=line.split(",");if(f.length>4)return new JSONArray().put(new JSONObject().put("callsign",cs).put("icao",f[4])).toString();}
   }catch(IOException ignored){}
  }
  if(first==null)return "[]";
  try{
   String body=get("https://api.adsb.lol/api/0/routeset",new JSONObject().put("planes",new JSONArray().put(new JSONObject().put("callsign",first).put("lat",0).put("lng",0))).toString());reached=true;
   JSONArray result=new JSONArray();if(body==null)return "[]";JSONArray list=new JSONArray(body);
   for(int i=0;i<list.length()&&i<4;i++){JSONObject item=list.optJSONObject(i);if(item==null)continue;
    result.put(new JSONObject().put("callsign",item.optString("callsign")).put("iata",item.optString("_airport_codes_iata")).put("icao",item.optString("airport_codes")));}
   return result.toString();
  }catch(IOException e){if(reached)return "[]";throw e;}
 }
 /** The flight's take-off and last-seen times on its most recent day (up to a week back) from the OpenSky Network's
  *  public flight history: departures from the airport for one UTC day at a time, anonymous access.
  *  {} when the flight is not in the records, {"error":status} when the history could not be read. */
 static String schedule(String airport,String callsign) throws Exception {
  if(airport==null||!airport.matches("[A-Z0-9]{4}")||callsign==null||!callsign.matches("[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]{0,2}"))return "{}";
  long day=86400,start=System.currentTimeMillis()/1000/day*day;
  for(int k=1;k<=4;k++){long b=start-k*day;
   int[] status=new int[1];String body;
   try{body=get("https://opensky-network.org/api/flights/departure?airport="+airport+"&begin="+b+"&end="+(b+day-1),null,4194304,status,45000);}
   catch(SocketTimeoutException e){return "{\"error\":\"timeout\"}";}
   catch(IOException e){return new JSONObject().put("error",e.getClass().getSimpleName()).toString();}
   if(status[0]==404)continue;
   if(body==null)return new JSONObject().put("error",status[0]).toString();
   JSONArray list=new JSONArray(body);
   for(int i=0;i<list.length();i++){JSONObject f=list.optJSONObject(i);if(f==null||!callsign.equals(f.optString("callsign").trim()))continue;
    return new JSONObject().put("dep",f.optLong("firstSeen")).put("arr",f.optLong("lastSeen")).put("to",f.optString("estArrivalAirport","")).toString();}
  }
  return "{}";
 }
 /** Live position of a flight by callsign from the community ADS-B networks (adsb.lol, then airplanes.live). */
 static String live(String callsign) throws Exception {
  if(callsign==null||!callsign.matches("[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]{0,2}"))return "{}";
  IOException failure=null;
  for(String host:new String[]{"https://api.adsb.lol/v2/callsign/","https://api.airplanes.live/v2/callsign/"}){
   try{String body=get(host+callsign,null);if(body==null)continue;JSONArray ac=new JSONObject(body).optJSONArray("ac");
    if(ac!=null)for(int i=0;i<ac.length();i++){JSONObject a=ac.optJSONObject(i);if(a==null||!a.has("lat")||!a.has("lon"))continue;
     JSONObject o=new JSONObject().put("lat",a.optDouble("lat")).put("lon",a.optDouble("lon")).put("age",a.optDouble("seen_pos",0));
     if(a.has("track"))o.put("track",a.optDouble("track"));if(a.has("gs"))o.put("gs",a.optDouble("gs"));
     Object alt=a.opt("alt_baro");if(alt instanceof Number)o.put("alt",((Number)alt).doubleValue());else if("ground".equals(alt))o.put("ground",true);
     return o.toString();}
    return "{}";
   }catch(IOException e){failure=e;}
  }
  if(failure!=null)throw failure;return "{}";
 }
 /** GET (post==null) or POST JSON; null on a non-200 answer. */
 private static String get(String address,String post) throws IOException {return get(address,post,1048576,new int[1],12000);}
 private static String get(String address,String post,int limit,int[] status,int readTimeout) throws IOException {
  HttpURLConnection c=(HttpURLConnection)new URL(address).openConnection();
  c.setConnectTimeout(15000);c.setReadTimeout(readTimeout);c.setInstanceFollowRedirects(false);c.setRequestProperty("User-Agent","Mushafi-Android");
  try{
   if(post!=null){c.setDoOutput(true);c.setRequestMethod("POST");c.setRequestProperty("Content-Type","application/json");try(OutputStream out=c.getOutputStream()){out.write(post.getBytes(StandardCharsets.UTF_8));}}
   status[0]=c.getResponseCode();if(status[0]!=200)return null;
   ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=c.getInputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){out.write(b,0,n);if(out.size()>limit)throw new IOException("response too large");}}
   return out.toString("UTF-8");
  }finally{c.disconnect();}
 }
}
