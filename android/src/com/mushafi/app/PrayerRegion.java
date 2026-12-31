package com.mushafi.app;
/** The calculation of each country, for the offline times and for what is asked of AlAdhan. */
public final class PrayerRegion {
 public static String method(PrayerSettings settings){String chosen=settings.json.optString("method");return (settings.json.optBoolean("autoMethod")||chosen.equals("AUTO"))?method(settings.json.optString("timezone")):chosen;}
 /** Minutes between the Fajr adhan and its iqama until the person sets their own: 25 in Saudi Arabia (Ministry of Islamic Affairs), 20 elsewhere. */
 public static int fajrIqama(String zone){return zone.equals("Asia/Riyadh")?25:20;}
 /** {longitude, latitude}: the same outline as EHSAN_SAUDI in home-layout.js and PrayerRegion in PrayerEngine.swift. */
 private static final double[][] SAUDI={{34.95,29.36},{36.07,29.19},{36.75,29.87},{37.5,30},{37.67,30.33},{37,31.5},{39.2,32.15},{40.4,31.95},{42.08,31.1},{44.72,29.2},{46.55,29.1},{47.7,28.53},{48.45,28.55},{48.9,27.9},{49.9,27.1},{50.35,26.6},{50.3,25.9},{50.6,25.2},{50.9,24.65},{51.35,24.5},{51.6,24.25},{52.58,22.94},{55.2,22.7},{55.67,22},{55,20},{52,19},{49.12,18.62},{48.18,18.17},{47,16.95},{46.37,17.23},{45.4,17.33},{44,17.4},{43.3,17.55},{43.2,16.6},{42.78,16.37},{41.6,16.5},{40.5,18.5},{38.8,21.5},{37.5,24},{36.6,25.2},{35.9,26.5},{35,27.8},{34.75,28.5},{34.85,29}};
 static boolean inSaudi(double lat,double lng){boolean in=false;for(int i=0,j=SAUDI.length-1;i<SAUDI.length;j=i++){double xi=SAUDI[i][0],yi=SAUDI[i][1],xj=SAUDI[j][0],yj=SAUDI[j][1];if((yi>lat)!=(yj>lat)&&lng<(xj-xi)*(lat-yi)/(yj-yi)+xi)in=!in;}return in;}
 /** Ehsan accepts donations inside Saudi Arabia only (ehsanAvailable in home-layout.js). */
 public static boolean ehsan(PrayerSettings s,java.util.TimeZone device){if(!device.getID().equals("Asia/Riyadh"))return false;return !s.json.optBoolean("confirmed")||inSaudi(s.json.optDouble("latitude"),s.json.optDouble("longitude"));}
 /** Who sets the times of each country, found by its time zone: method shown, country, AlAdhan method, Fajr angle, Isha angle (or minus minutes after Maghrib), minutes added to the plain calculation, minutes added to what AlAdhan sends (it already has some of its own); first match wins. Left to itself AlAdhan takes the authority nearest on the map: Qom for Mosul, France for Berlin. The same rows are in prayer-times.js and PrayerEngine.swift (qa/unit/prayer-regions.cjs). */
 private static final String[] ROWS={
  "UMM_AL_QURA - 4 18.5 -90 0,0,0,0,0,0 0,0,0,0,0,0 Asia/Riyadh,Asia/Aden,Africa/Addis_Ababa,Africa/Asmara,Africa/Djibouti,Africa/Mogadishu",
  "DUBAI - 16 18.2 18.2 0,-3,3,3,3,0 0,0,0,0,0,0 Asia/Dubai",
  "KUWAIT - 9 18 17.5 0,0,0,0,0,0 0,0,0,0,0,0 Asia/Kuwait",
  "QATAR - 10 18 -90 0,0,0,0,0,0 0,0,0,0,0,0 Asia/Qatar,Asia/Bahrain",
  "KARACHI OM 1 18 18 0,0,6,6,5,0 0,0,6,6,5,0 Asia/Muscat",
  "MUSLIM_WORLD_LEAGUE IQ 3 18 17 0,0,5,4,3,0 0,0,5,4,3,0 Asia/Baghdad",
  "MUSLIM_WORLD_LEAGUE JO 23 18 18 0,0,0,0,5,0 0,0,0,0,0,0 Asia/Amman,Asia/Hebron,Asia/Gaza,Asia/Jerusalem,Asia/Damascus,Asia/Beirut",
  "MUSLIM_WORLD_LEAGUE TR 13 18 17 0,-7,5,4,7,0 0,0,0,0,0,0 Europe/Istanbul,Asia/Istanbul,Asia/Nicosia,Asia/Famagusta",
  "MUSLIM_WORLD_LEAGUE IR 7 17.7 14 0,0,0,0,17,0 0,0,0,0,0,0 Asia/Tehran",
  "EGYPTIAN - 5 19.5 17.5 0,0,1,0,0,0 0,0,0,0,0,0 Africa/Cairo,Africa/Khartoum",
  "MUSLIM_WORLD_LEAGUE TN 18 18 18 0,0,7,0,0,0 0,0,7,0,0,0 Africa/Tunis",
  "MUSLIM_WORLD_LEAGUE TN 18 18 18 0,0,1,0,0,0 0,0,0,0,0,0 Africa/Tripoli",
  "MUSLIM_WORLD_LEAGUE DZ 19 18 17 0,0,0,0,3,0 0,0,0,0,3,0 Africa/Algiers",
  "MUSLIM_WORLD_LEAGUE MA 21 19 17 0,0,5,0,5,0 0,0,0,0,0,0 Africa/Casablanca,Africa/El_Aaiun",
  "MUSLIM_WORLD_LEAGUE PT 22 18 -77 0,0,5,0,3,3 0,0,0,0,0,0 Europe/Lisbon,Atlantic/Madeira",
  "MUSLIM_WORLD_LEAGUE RU 14 16 15 0,0,1,0,0,0 0,0,0,0,0,0 Europe/Moscow,Europe/Kaliningrad,Europe/Samara,Europe/Volgograd,Europe/Kirov,Europe/Saratov,Europe/Astrakhan,Europe/Ulyanovsk,Asia/Yekaterinburg,Asia/Omsk,Asia/Novosibirsk",
  "KARACHI - 1 18 18 0,0,1,0,0,0 0,0,0,0,0,0 Asia/Karachi,Asia/Dhaka,Asia/Kolkata,Asia/Calcutta,Asia/Kabul,Asia/Kathmandu,Asia/Colombo",
  "SINGAPORE ID 20 20 18 0,0,1,0,0,0 0,0,0,0,0,0 Asia/Jakarta,Asia/Pontianak,Asia/Makassar,Asia/Jayapura",
  "SINGAPORE MY 17 20 18 0,0,1,0,0,0 0,0,0,0,0,0 Asia/Kuala_Lumpur,Asia/Kuching",
  "SINGAPORE - 11 20 18 0,0,1,0,0,0 0,0,0,0,0,0 Asia/Singapore,Asia/Brunei",
  "NORTH_AMERICA - 2 15 15 0,0,1,0,0,0 0,0,0,0,0,0 America/*",
  "MUSLIM_WORLD_LEAGUE - 3 18 17 0,0,5,0,3,0 0,0,5,0,3,0 Europe/*",
  "MUSLIM_WORLD_LEAGUE - 3 18 17 0,0,1,0,0,0 0,0,1,0,0,0 *"
 };
 public static final class Region{public final String method;public final int id;final double fajr,isha;private final int[] add,online;final String[] zones;
  Region(String row){String[] c=row.split(" ");method=c[0];id=Integer.parseInt(c[2]);fajr=Double.parseDouble(c[3]);isha=Double.parseDouble(c[4]);add=numbers(c[5]);online=numbers(c[6]);zones=c[7].split(",");}
  private static int[] numbers(String text){String[] parts=text.split(",");int[] out=new int[parts.length];for(int i=0;i<out.length;i++)out[i]=Integer.parseInt(parts[i]);return out;}
  /** Minutes added to what AlAdhan sends, in the order Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha. */
  public int online(int prayer){return online[prayer];}
  com.batoulapps.adhan.CalculationParameters parameters(){return (isha<0?new com.batoulapps.adhan.CalculationParameters(fajr,(int)-isha):new com.batoulapps.adhan.CalculationParameters(fajr,isha)).withMethodAdjustments(new com.batoulapps.adhan.PrayerAdjustments(add[0],add[1],add[2],add[3],add[4],add[5]));}
 }
 private static final Region[] REGIONS=new Region[ROWS.length];static{for(int i=0;i<ROWS.length;i++)REGIONS[i]=new Region(ROWS[i]);}
 public static Region region(String zone){for(Region r:REGIONS)for(String z:r.zones)if(z.endsWith("*")?zone.startsWith(z.substring(0,z.length()-1)):z.equals(zone))return r;return REGIONS[REGIONS.length-1];}
 public static boolean automatic(PrayerSettings settings){return settings.json.optBoolean("autoMethod")||settings.json.optString("method").equals("AUTO");}
 static com.batoulapps.adhan.CalculationParameters parameters(PrayerSettings settings){com.batoulapps.adhan.CalculationParameters p=automatic(settings)?region(settings.json.optString("timezone")).parameters():com.batoulapps.adhan.CalculationMethod.valueOf(method(settings)).getParameters();p.highLatitudeRule=com.batoulapps.adhan.HighLatitudeRule.TWILIGHT_ANGLE;return p;}
 public static String method(String zone){return region(zone).method;}
}
