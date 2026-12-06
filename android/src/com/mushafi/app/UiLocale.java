package com.mushafi.app;
import android.content.Context;
import java.util.*;
import java.io.*;
import org.json.JSONObject;
/** Device-local UI language. Never translates Quran or user data. */
public final class UiLocale {
 private static final Set<String> SUPPORTED=new HashSet<>(Arrays.asList("ar","en","ur","bn","tr","fr","am","ru"));
 private static final Map<String,JSONObject> CACHE=new HashMap<>();
 static String normalize(String code){String value=(code==null?"":code).toLowerCase(Locale.ROOT).split("[-_]",2)[0];return SUPPORTED.contains(value)?value:"en";}
 public static String device(Context c){Locale locale=android.os.Build.VERSION.SDK_INT>=24?c.getResources().getConfiguration().getLocales().get(0):c.getResources().getConfiguration().locale;return normalize(locale.getLanguage());}
 public static boolean rtl(Context c){String lang=language(c);return lang.equals("ar")||lang.equals("ur");}
 public static String language(Context c){String pref=c.getSharedPreferences("ui-language",0).getString("language","system");return "system".equals(pref)?device(c):normalize(pref);}
 public static void save(Context c,String code){if(!"system".equals(code)&&!SUPPORTED.contains(code))return;c.getSharedPreferences("ui-language",0).edit().putString("language",code).commit();MushafiWidget.refresh(c);}
 public static String text(Context c,String source,Object... args){return textIn(c,language(c),source,args);}
 public static String textIn(Context c,String lang,String source,Object... args){String result=source;if(!lang.equals("ar")){try{JSONObject dictionary;synchronized(CACHE){dictionary=CACHE.get(lang);if(dictionary==null){try(InputStream in=c.getAssets().open("locales/"+lang+".json");ByteArrayOutputStream bytes=new ByteArrayOutputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1)bytes.write(b,0,n);dictionary=new JSONObject(bytes.toString("UTF-8"));CACHE.put(lang,dictionary);}}}result=dictionary.optString(source,source);}catch(Exception ignored){}}for(int i=0;i<args.length;i++)result=result.replace("{"+i+"}",String.valueOf(args[i]));return result;}
 public static String minutes(Context c,int n){if(language(c).equals("ar")){if(n==1)return "دقيقة واحدة";if(n==2)return "دقيقتان";return number(c,n)+(n>=3&&n<=10?" دقائق":" دقيقة");}return text(c,"{0} دقيقة",number(c,n));}
 public static String number(Context c,int n){return java.text.NumberFormat.getIntegerInstance(Locale.forLanguageTag(language(c)+"-u-nu-latn")).format(n);}
 /** Western digits in every native notification (Arabic-Indic digits stay only inside the Mushaf). */
 public static String western(String s){if(s==null)return null;StringBuilder b=new StringBuilder(s.length());for(int i=0;i<s.length();i++){char ch=s.charAt(i);b.append(ch>='\u0660'&&ch<='\u0669'?(char)('0'+ch-'\u0660'):ch>='\u06F0'&&ch<='\u06F9'?(char)('0'+ch-'\u06F0'):ch);}return b.toString();}
 private UiLocale(){}
}
