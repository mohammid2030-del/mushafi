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

 /** Airports of a flight from its ICAO callsign (e.g. SVA836). Only the callsign is sent, with a zero position. */
 static String route(String callsign) throws Exception {
  if(callsign==null||!callsign.matches("[A-Z]{3}[0-9]{1,4}[A-Z]?"))throw new IllegalArgumentException();
  HttpURLConnection c=(HttpURLConnection)new URL("https://api.adsb.lol/api/0/routeset").openConnection();
  c.setConnectTimeout(10000);c.setReadTimeout(10000);c.setInstanceFollowRedirects(false);c.setDoOutput(true);c.setRequestMethod("POST");
  c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("User-Agent","Mushafi https://mushafiapp.com/");
  try{
   byte[] body=new JSONObject().put("planes",new JSONArray().put(new JSONObject().put("callsign",callsign).put("lat",0).put("lng",0))).toString().getBytes(StandardCharsets.UTF_8);
   try(OutputStream out=c.getOutputStream()){out.write(body);}
   if(c.getResponseCode()!=200)throw new IOException("route unavailable");
   ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=c.getInputStream()){byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){out.write(b,0,n);if(out.size()>262144)throw new IOException("response too large");}}
   JSONArray list=new JSONArray(out.toString("UTF-8"));JSONArray result=new JSONArray();
   for(int i=0;i<list.length()&&i<4;i++){JSONObject item=list.optJSONObject(i);if(item==null)continue;
    JSONObject keep=new JSONObject().put("callsign",item.optString("callsign")).put("iata",item.optString("_airport_codes_iata")).put("icao",item.optString("airport_codes")).put("plausible",item.opt("plausible"));
    result.put(keep);}
   return result.toString();
  }finally{c.disconnect();}
 }
}
