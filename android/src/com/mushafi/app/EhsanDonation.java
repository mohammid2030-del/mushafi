package com.mushafi.app;

import android.net.Uri;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Same flow as iOS: the donor's amount and field go to Ehsan's quick-donation form; Ehsan answers with its payment page (app view). */
final class EhsanDonation {
 static final String PAGE="https://ehsan.sa/FastDonation/023544911AA3B6BE973774424665F484C3CFDFFF283D6D744E12A20EA020BFE8350C0E567D258DBD42EAE85D79436847";
 private static final String FALLBACK_SOURCE="be25a516-2952-5226-c999-3a252423e046";
 static final Set<String> FIELDS=new HashSet<>(Arrays.asList("publicOpportunity","tanfeethQuickDonation","AwkaafQuickDonation","mosqueCareQuickDonation"));
 private static final String AGENT="Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
 private EhsanDonation(){}

 static boolean allowed(Uri u){if(u==null||!"https".equalsIgnoreCase(u.getScheme())||u.getUserInfo()!=null||(u.getPort()!=-1&&u.getPort()!=443))return false;String h=u.getHost();return "ehsan.sa".equals(h)||"eps.ehsan.sa".equals(h);}

 /** Returns the payment page, or null when it could not be prepared. Runs on a background thread. */
 static String prepare(int amount,String field,boolean arabic){
  if(amount<1||amount>1000000||!FIELDS.contains(field))return null;
  try{
   String source=FALLBACK_SOURCE;
   HttpURLConnection get=open(PAGE);String html=read(get);
   Matcher m=Pattern.compile("name=\"FastDonationSource\"\\s+value=\"([0-9a-fA-F-]{36})\"").matcher(html);if(m.find())source=m.group(1);
   String b="----Mushafi"+UUID.randomUUID().toString().replace("-","");StringBuilder body=new StringBuilder();
   String[][] parts={{"CartItems[0][Amount]",String.valueOf(amount)},{"CartItems[0][InitiativeType]",field},{"FastDonationSource",source}};
   for(String[] p:parts)body.append("--").append(b).append("\r\nContent-Disposition: form-data; name=\"").append(p[0]).append("\"\r\n\r\n").append(p[1]).append("\r\n");
   body.append("--").append(b).append("--\r\n");
   HttpURLConnection post=open("https://ehsan.sa/QuickDonate");post.setRequestMethod("POST");post.setDoOutput(true);
   post.setRequestProperty("Content-Type","multipart/form-data; boundary="+b);post.setRequestProperty("Referer",PAGE);post.setRequestProperty("Origin","https://ehsan.sa");post.setRequestProperty("Accept","application/json, text/plain, */*");
   try(OutputStream o=post.getOutputStream()){o.write(body.toString().getBytes(StandardCharsets.UTF_8));}
   JSONObject j=new JSONObject(read(post));if(!j.optBoolean("isSuccess"))return null;
   Uri pay=Uri.parse(j.optString("redirectToUrl"));if(!allowed(pay)||!"ehsan.sa".equals(pay.getHost())||pay.getPath()==null||!pay.getPath().toLowerCase().startsWith("/payment"))return null;
   return appView(pay,arabic?"ar":"en");
  }catch(Exception e){return null;}
 }

 /** Ehsan's /Payment link redirects to eps.ehsan.sa with fromApp=False; the same page with fromApp=True is its app view. */
 private static String appView(Uri pay,String lang){
  Uri target=null;
  try{HttpURLConnection c=open(pay.toString());c.setInstanceFollowRedirects(false);c.getResponseCode();String loc=c.getHeaderField("Location");c.disconnect();
   if(loc!=null){Uri u=Uri.parse(new URL(new URL(pay.toString()),loc).toString());if(allowed(u))target=u;}}catch(Exception ignored){}
  if(target==null){String id=pay.getQueryParameter("TransactionId");if(id!=null&&id.matches("[0-9A-Za-z-]{1,80}"))target=Uri.parse("https://eps.ehsan.sa/payment/authenticate?transactionId="+id+"&token=");}
  if(target==null)return pay.toString();
  Uri.Builder nb=target.buildUpon().clearQuery();for(String k:target.getQueryParameterNames())if(!"fromApp".equals(k)&&!"lang".equals(k))for(String v:target.getQueryParameters(k))nb.appendQueryParameter(k,v);
  return nb.appendQueryParameter("fromApp","True").appendQueryParameter("lang",lang).build().toString();
 }

 private static HttpURLConnection open(String url)throws Exception{HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();c.setConnectTimeout(20000);c.setReadTimeout(20000);c.setRequestProperty("User-Agent",AGENT);c.setRequestProperty("Accept-Language","ar-SA");return c;}
 private static String read(HttpURLConnection c)throws Exception{try(InputStream in=c.getResponseCode()<400?c.getInputStream():c.getErrorStream()){if(in==null)return "";ByteArrayOutputStream o=new ByteArrayOutputStream();byte[] buf=new byte[8192];int n;while((n=in.read(buf))>0)o.write(buf,0,n);return o.toString("UTF-8");}finally{c.disconnect();}}
}
