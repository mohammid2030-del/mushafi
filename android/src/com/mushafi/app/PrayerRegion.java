package com.mushafi.app;
/** Offline suggestions only; online AUTO uses the provider's location-based method. */
public final class PrayerRegion {
 public static String method(PrayerSettings settings){String chosen=settings.json.optString("method");return (settings.json.optBoolean("autoMethod")||chosen.equals("AUTO"))?method(settings.json.optString("timezone")):chosen;}
 /** Minutes between the Fajr adhan and its iqama until the person sets their own: 25 in Saudi Arabia (Ministry of Islamic Affairs), 20 elsewhere. */
 public static int fajrIqama(String zone){return zone.equals("Asia/Riyadh")?25:20;}
 /** {longitude, latitude}: the same outline as EHSAN_SAUDI in home-layout.js and PrayerRegion in PrayerEngine.swift. */
 private static final double[][] SAUDI={{34.95,29.36},{36.07,29.19},{36.75,29.87},{37.5,30},{37.67,30.33},{37,31.5},{39.2,32.15},{40.4,31.95},{42.08,31.1},{44.72,29.2},{46.55,29.1},{47.7,28.53},{48.45,28.55},{48.9,27.9},{49.9,27.1},{50.35,26.6},{50.3,25.9},{50.6,25.2},{50.9,24.65},{51.35,24.5},{51.6,24.25},{52.58,22.94},{55.2,22.7},{55.67,22},{55,20},{52,19},{49.12,18.62},{48.18,18.17},{47,16.95},{46.37,17.23},{45.4,17.33},{44,17.4},{43.3,17.55},{43.2,16.6},{42.78,16.37},{41.6,16.5},{40.5,18.5},{38.8,21.5},{37.5,24},{36.6,25.2},{35.9,26.5},{35,27.8},{34.75,28.5},{34.85,29}};
 static boolean inSaudi(double lat,double lng){boolean in=false;for(int i=0,j=SAUDI.length-1;i<SAUDI.length;j=i++){double xi=SAUDI[i][0],yi=SAUDI[i][1],xj=SAUDI[j][0],yj=SAUDI[j][1];if((yi>lat)!=(yj>lat)&&lng<(xj-xi)*(lat-yi)/(yj-yi)+xi)in=!in;}return in;}
 /** Ehsan accepts donations inside Saudi Arabia only (ehsanAvailable in home-layout.js). */
 public static boolean ehsan(PrayerSettings s,java.util.TimeZone device){if(!device.getID().equals("Asia/Riyadh"))return false;return !s.json.optBoolean("confirmed")||inSaudi(s.json.optDouble("latitude"),s.json.optDouble("longitude"));}
 public static String method(String zone){
  if(zone.equals("Asia/Riyadh")||zone.equals("Asia/Aden"))return "UMM_AL_QURA";
  if(zone.equals("Asia/Dubai"))return "DUBAI";if(zone.equals("Asia/Kuwait"))return "KUWAIT";if(zone.equals("Asia/Qatar"))return "QATAR";
  if(zone.equals("Africa/Cairo"))return "EGYPTIAN";
  if(zone.equals("Asia/Karachi")||zone.equals("Asia/Dhaka")||zone.equals("Asia/Kolkata")||zone.equals("Asia/Calcutta"))return "KARACHI";
  if(zone.equals("Asia/Singapore")||zone.equals("Asia/Kuala_Lumpur")||zone.equals("Asia/Kuching")||zone.startsWith("Asia/Jakarta")||zone.equals("Asia/Makassar")||zone.equals("Asia/Jayapura"))return "SINGAPORE";
  if(zone.startsWith("America/"))return "NORTH_AMERICA";
  return "MUSLIM_WORLD_LEAGUE";
 }
}
