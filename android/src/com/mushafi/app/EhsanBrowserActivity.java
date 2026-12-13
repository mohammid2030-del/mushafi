package com.mushafi.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Bundle;
import android.os.Message;
import android.view.Gravity;
import android.view.View;
import android.webkit.*;
import android.widget.*;
import java.util.ArrayList;

/** «تبرّع عبر إحسان»: Ehsan's official FastDonation page in an isolated WebView with no application JS bridge.
 *  Payment stays on ehsan.sa. Return to Mushafi:
 *  - After the payment step, this screen looks on ehsan.sa pages for Ehsan's success message (URL or visible text,
 *    checked on the device only, nothing stored or sent). On success it says so and returns with RESULT_OK.
 *  - Ehsan may also send the user back with mushafi-app://ehsan/done (RESULT_OK).
 *  - Leaving after reaching the payment step without a success page returns RESULT_FIRST_USER («back»).
 *  Mushafi never reads card data, and form fields are never read. */
public final class EhsanBrowserActivity extends Activity {
 private final ArrayList<WebView> windows=new ArrayList<>();
 private FrameLayout stage;private TextView origin,status;private ProgressBar progress;private int ink,bg,accent;private boolean disposed;private long interactionAt;
 private android.window.OnBackInvokedCallback backCallback;
 private boolean reachedPayment,paid,resultSet,stay,debuggable;private final ArrayList<String> trail=new ArrayList<>();
 private final android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());private LinearLayout donePanel;
 private static final java.util.regex.Pattern SUCCESS=java.util.regex.Pattern.compile("(تم|تمت|نجحت)[^.\\n]{0,40}بنجاح|شكرا (لك )?(على |ل)تبرعك|شكرا لك على تبرعك|payment (was |has been )?(completed )?successful|donation (was |has been )?(completed )?successful|thank you for your donation|successfully (paid|donated|completed)");
 private static final java.util.regex.Pattern FAILURE=java.util.regex.Pattern.compile("فشل|مرفوض|لم تتم العملية|لم تتم عملية|لم يتم الدفع|لم تكتمل|failed|declined|unsuccessful|not completed");
 /** Ehsan's payment step: eps.ehsan.sa, or ehsan.sa/Payment before it redirects there. */
 static boolean paymentStep(Uri u){if(u==null||u.getHost()==null)return false;String h=u.getHost().toLowerCase(java.util.Locale.ROOT),p=u.getPath()==null?"":u.getPath().toLowerCase(java.util.Locale.ROOT);return "eps.ehsan.sa".equals(h)||(("ehsan.sa".equals(h)||"www.ehsan.sa".equals(h))&&p.startsWith("/payment"));}
 static boolean ehsanHost(Uri u){if(u==null||u.getHost()==null)return false;String h=u.getHost().toLowerCase(java.util.Locale.ROOT);return "ehsan.sa".equals(h)||h.endsWith(".ehsan.sa");}
 /** A success route in Ehsan's URL (after the payment step). */
 static boolean successUrl(Uri u){if(!ehsanHost(u))return false;String p=((u.getPath()==null?"":u.getPath())+"?"+(u.getQuery()==null?"":u.getQuery())).toLowerCase(java.util.Locale.ROOT);return p.matches(".*(success|thank|receipt|completed).*")&&!p.matches(".*(fail|cancel|error|reject|declin).*");}
 /** Ehsan's success message in the visible page text (normalised: no diacritics, plain alef, lower case). */
 static boolean successText(String t){return t!=null&&SUCCESS.matcher(t).find()&&!FAILURE.matcher(t).find();}
 private static final String READ_TEXT="(function(){var t=((document.title||'')+' \\n '+(document.body?document.body.innerText:'')).slice(0,6000);return t.replace(/[\\u064B-\\u0652\\u0640]/g,'').replace(/[\\u0625\\u0623\\u0622]/g,'\\u0627').replace(/\\s+/g,' ').toLowerCase();})()";
 private final Runnable watcher=new Runnable(){@Override public void run(){if(disposed||paid)return;WebView w=current();if(w!=null&&reachedPayment)check(w);handler.postDelayed(this,2000);}};
 static final String DONATION_URL="https://ehsan.sa/FastDonation/023544911AA3B6BE973774424665F484C3CFDFFF283D6D744E12A20EA020BFE8350C0E567D258DBD42EAE85D79436847";
 /** Return link Ehsan can redirect to after payment (custom scheme, or the same path on Mushafi's own domain). */
 static boolean isReturn(Uri u){if(u==null)return false;String path=u.getPath()==null?"":u.getPath().replaceAll("/+$","");if("mushafi-app".equalsIgnoreCase(u.getScheme())&&"ehsan".equalsIgnoreCase(u.getHost())&&"/done".equals(path))return true;return "https".equalsIgnoreCase(u.getScheme())&&"go.mushafiapp.com".equalsIgnoreCase(u.getHost())&&"/ehsan/done".equals(path);}
 private static boolean https(Uri uri){return uri!=null&&"https".equalsIgnoreCase(uri.getScheme())&&uri.getHost()!=null&&uri.getUserInfo()==null&&(uri.getPort()==-1||uri.getPort()==443);}
 private String text(String ar){return UiLocale.text(this,ar);}
 private int dp(int n){return Math.round(getResources().getDisplayMetrics().density*n);}
 private WebView current(){return windows.isEmpty()?null:windows.get(windows.size()-1);}
 @Override public void onCreate(Bundle state){setTheme(getIntent().getBooleanExtra("dark",false)?R.style.MushafiDarkSurfaceTheme:R.style.MushafiBaseTheme);super.onCreate(state);
  boolean dark=getIntent().getBooleanExtra("dark",false),english=!UiLocale.rtl(this);bg=Color.parseColor(dark?NightPalette.BACKGROUND_HEX:"#f5f3ed");ink=Color.parseColor(dark?NightPalette.INK_HEX:"#173f33");accent=dark?NightPalette.GOLD:Color.parseColor("#8f6d33");getWindow().setStatusBarColor(bg);getWindow().setNavigationBarColor(bg);getWindow().getDecorView().setSystemUiVisibility(dark?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|(android.os.Build.VERSION.SDK_INT>=26?View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR:0));
  LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(bg);root.setLayoutDirection(english?View.LAYOUT_DIRECTION_LTR:View.LAYOUT_DIRECTION_RTL);
  LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER_VERTICAL);bar.setPadding(dp(8),dp(6),dp(8),dp(6));
  Button back=button(english?"←":"→","رجوع");back.setOnClickListener(v->navigateBack());bar.addView(back,new LinearLayout.LayoutParams(dp(48),dp(48)));
  LinearLayout labels=new LinearLayout(this);labels.setOrientation(LinearLayout.VERTICAL);labels.setPadding(dp(8),0,dp(8),0);TextView title=new TextView(this);title.setText(text("تبرّع عبر إحسان"));title.setTextColor(ink);title.setTextSize(15);title.setMaxLines(1);title.setEllipsize(android.text.TextUtils.TruncateAt.END);labels.addView(title);
  debuggable=(getApplicationInfo().flags&android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)!=0;if(debuggable)title.setOnLongClickListener(v->{copyTrail();return true;});
  origin=new TextView(this);origin.setTextColor(ink);origin.setAlpha(.75f);origin.setTextSize(11);origin.setMaxLines(1);origin.setTextDirection(View.TEXT_DIRECTION_LTR);origin.setEllipsize(android.text.TextUtils.TruncateAt.MIDDLE);labels.addView(origin);bar.addView(labels,new LinearLayout.LayoutParams(0,-2,1));
  Button reload=button("↻","إعادة المحاولة");reload.setOnClickListener(v->{WebView w=current();if(w!=null)w.reload();});bar.addView(reload,new LinearLayout.LayoutParams(dp(42),dp(48)));
  Button close=button("×","إغلاق");close.setOnClickListener(v->finish());bar.addView(close,new LinearLayout.LayoutParams(dp(42),dp(48)));root.addView(bar);
  progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progress.setMax(100);progress.setProgressTintList(android.content.res.ColorStateList.valueOf(accent));root.addView(progress,new LinearLayout.LayoutParams(-1,dp(3)));
  status=new TextView(this);status.setPadding(dp(14),dp(8),dp(14),dp(8));status.setTextColor(ink);status.setTextSize(12);status.setVisibility(View.GONE);root.addView(status);
  stage=new FrameLayout(this);root.addView(stage,new LinearLayout.LayoutParams(-1,0,1));
  donePanel=donePanel(dark);donePanel.setVisibility(View.GONE);root.addView(donePanel,new LinearLayout.LayoutParams(-1,-2));setContentView(root);handler.postDelayed(watcher,2000);WebView first=createWindow();first.loadUrl(DONATION_URL);
  if(android.os.Build.VERSION.SDK_INT>=33){backCallback=this::navigateBack;getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,backCallback);}
 }
 private Button button(String label,String description){Button b=new Button(this);b.setText(label);b.setTextSize(22);b.setTextColor(accent);b.setBackgroundColor(Color.TRANSPARENT);b.setMinWidth(0);b.setMinimumWidth(0);b.setPadding(0,0,0,0);b.setContentDescription(text(description));return b;}
 private void showStatus(String message){if(disposed)return;status.setText(text(message));status.setVisibility(View.VISIBLE);}
 private void updateOrigin(WebView w,String url){if(disposed||w!=current())return;try{Uri u=Uri.parse(url==null?"":url);if(https(u))origin.setText("https://"+java.net.IDN.toASCII(u.getHost()));else origin.setText("");}catch(Exception ignored){origin.setText("");}}
 private WebView createWindow(){
  WebView w=new WebView(this);w.setBackgroundColor(bg);WebSettings s=w.getSettings();s.setJavaScriptEnabled(true);if(android.os.Build.VERSION.SDK_INT>=33)s.setAlgorithmicDarkeningAllowed(getIntent().getBooleanExtra("dark",false));else if(android.os.Build.VERSION.SDK_INT>=29)s.setForceDark(getIntent().getBooleanExtra("dark",false)?WebSettings.FORCE_DARK_ON:WebSettings.FORCE_DARK_OFF);s.setDomStorageEnabled(true);s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setGeolocationEnabled(false);s.setSupportMultipleWindows(true);s.setJavaScriptCanOpenWindowsAutomatically(true);s.setMediaPlaybackRequiresUserGesture(true);s.setBuiltInZoomControls(true);s.setDisplayZoomControls(false);if(android.os.Build.VERSION.SDK_INT>=26)s.setSafeBrowsingEnabled(true);CookieManager.getInstance().setAcceptThirdPartyCookies(w,true);
  w.setOnTouchListener((v,event)->{if(event.getActionMasked()==android.view.MotionEvent.ACTION_DOWN)interactionAt=android.os.SystemClock.elapsedRealtime();return false;});
  w.setDownloadListener((a,b,c,d,e)->showStatus("تحميل الملفات غير متاح هنا."));
  w.setWebViewClient(new WebViewClient(){
   private boolean allow(String url){if(url==null)return true;if(isReturn(Uri.parse(url))){if(!disposed){paid=true;resultSet=true;setResult(RESULT_OK);finish();}return true;}if("about:blank".equals(url)||https(Uri.parse(url)))return false;if(url.startsWith("intent:")){bankApp(url);return true;}showStatus("هذه الخطوة غير متاحة داخل مصحفي.");return true;}
   @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){return allow(request.getUrl().toString());}
   @Override public boolean shouldOverrideUrlLoading(WebView view,String url){return allow(url);}
   @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap icon){navigated(url,null);if(view!=current()||disposed)return;status.setVisibility(View.GONE);progress.setVisibility(View.VISIBLE);updateOrigin(view,url);}
   @Override public void onPageFinished(WebView view,String url){navigated(url,view.getTitle());if(view==current()&&!disposed){progress.setVisibility(View.GONE);updateOrigin(view,url);if(reachedPayment)check(view);}}
   @Override public void onReceivedSslError(WebView view,SslErrorHandler handler,SslError error){handler.cancel();showStatus("توقف الاتصال بسبب مشكلة في شهادة الأمان. لم يتم تجاوز التحقق.");}
   @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error){if(request.isForMainFrame()&&view==current())showStatus("تعذر تحميل صفحة الجهة. تحقق من الاتصال ثم أعد المحاولة.");}
   @Override public void onReceivedHttpError(WebView view,WebResourceRequest request,WebResourceResponse response){if(request.isForMainFrame()&&response.getStatusCode()>=400&&view==current())showStatus("تعذر تحميل صفحة الجهة. تحقق من الاتصال ثم أعد المحاولة.");}
   @Override public void onSafeBrowsingHit(WebView view,WebResourceRequest request,int type,SafeBrowsingResponse response){response.backToSafety(true);}
  });
  w.setWebChromeClient(new WebChromeClient(){
   @Override public void onProgressChanged(WebView view,int value){if(view==current()&&!disposed){progress.setProgress(value);progress.setVisibility(value<100?View.VISIBLE:View.GONE);updateOrigin(view,view.getUrl());}}
   @Override public void onPermissionRequest(PermissionRequest request){request.deny();}
   @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback){callback.invoke(origin,false,false);}
   @Override public boolean onCreateWindow(WebView view,boolean dialog,boolean gesture,Message result){if(disposed||windows.size()>=4||(!gesture&&(interactionAt==0||android.os.SystemClock.elapsedRealtime()-interactionAt>15000)))return false;WebView popup=createWindow();WebView.WebViewTransport transport=(WebView.WebViewTransport)result.obj;transport.setWebView(popup);result.sendToTarget();return true;}
   @Override public void onCloseWindow(WebView window){if(windows.size()>1&&windows.contains(window))removeWindow(window);}
  });
  WebView old=current();if(old!=null)old.setVisibility(View.GONE);windows.add(w);stage.addView(w,new FrameLayout.LayoutParams(-1,-1));w.requestFocus();return w;
 }
 private void navigated(String url,String title){if(disposed||url==null)return;Uri u=Uri.parse(url);if(paymentStep(u))reachedPayment=true;if(reachedPayment&&!paid&&successUrl(u)){succeeded();return;}
  if(debuggable&&u.getHost()!=null){String line=u.getHost()+(u.getPath()==null?"":u.getPath())+(title==null||title.isEmpty()?"":"  · "+title);if(trail.isEmpty()||!trail.get(trail.size()-1).equals(line))trail.add(line);if(trail.size()>60)trail.remove(0);}}
 private void check(WebView w){if(disposed||paid||w==null)return;Uri u=Uri.parse(w.getUrl()==null?"":w.getUrl());if(!https(u)||!ehsanHost(u))return;if(successUrl(u)){succeeded();return;}
  w.evaluateJavascript(READ_TEXT,v->{if(disposed||paid||v==null||"null".equals(v))return;String t;try{t=new org.json.JSONArray("["+v+"]").getString(0);}catch(Exception e){return;}
   if(debuggable){String line="  text: "+t.substring(0,Math.min(140,t.length()));if(trail.isEmpty()||!trail.get(trail.size()-1).equals(line))trail.add(line);}
   if(successText(t))succeeded();});}
 /** Ehsan showed its success page: say so, then return to Mushafi with RESULT_OK unless the user stays to read it. */
 private void succeeded(){if(paid||disposed)return;paid=true;resultSet=true;setResult(RESULT_OK);status.setVisibility(View.GONE);donePanel.setVisibility(View.VISIBLE);handler.postDelayed(()->{if(!stay&&!disposed)finish();},5000);}
 private LinearLayout donePanel(boolean dark){LinearLayout p=new LinearLayout(this);p.setOrientation(LinearLayout.VERTICAL);p.setPadding(dp(18),dp(14),dp(18),dp(14));p.setBackgroundColor(dark?Color.parseColor("#1d1a15"):Color.parseColor("#fffdf7"));p.setElevation(dp(8));
  TextView t=new TextView(this);t.setText(text("تمّ تبرعك بنجاح، تقبّل الله منك"));t.setTextColor(ink);t.setTextSize(16);t.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);t.setGravity(Gravity.CENTER);p.addView(t);
  TextView sub=new TextView(this);sub.setText(text("نعيدك إلى مصحفي خلال لحظات"));sub.setTextColor(ink);sub.setAlpha(.7f);sub.setTextSize(13);sub.setGravity(Gravity.CENTER);sub.setPadding(0,dp(3),0,dp(10));p.addView(sub);
  Button go=new Button(this);go.setText(text("متابعة إلى مصحفي"));go.setAllCaps(false);go.setTextSize(16);go.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);go.setTextColor(Color.parseColor("#1b160c"));android.graphics.drawable.GradientDrawable gold=new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TL_BR,new int[]{Color.parseColor("#efd9a6"),Color.parseColor("#b8924d")});gold.setCornerRadius(dp(26));go.setBackground(gold);go.setOnClickListener(v->finish());p.addView(go,new LinearLayout.LayoutParams(-1,dp(52)));
  Button keep=new Button(this);keep.setText(text("البقاء في صفحة إحسان"));keep.setAllCaps(false);keep.setTextSize(14);keep.setTextColor(accent);keep.setBackgroundColor(Color.TRANSPARENT);keep.setOnClickListener(v->{stay=true;sub.setVisibility(View.GONE);keep.setVisibility(View.GONE);});p.addView(keep,new LinearLayout.LayoutParams(-1,dp(44)));return p;}
 /** Test builds only: copy the pages Ehsan's payment went through (host, path, title, start of text; no query strings). */
 private void copyTrail(){StringBuilder b=new StringBuilder("Ehsan trail (payment step "+(reachedPayment?"reached":"not reached")+", success "+(paid?"yes":"no")+")\n");for(String line:trail)b.append(line).append('\n');try{((android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(android.content.ClipData.newPlainText("ehsan",b.toString()));}catch(Exception ignored){}showStatus("نُسخ مسار صفحات الدفع");}
 /** A payment step that hands off to a bank or wallet app (intent: link with its own scheme). Never to a browser:
  *  Android 11+ refuses browsers itself (FLAG_ACTIVITY_REQUIRE_NON_BROWSER); otherwise the https fallback loads here. */
 private void bankApp(String url){String fallback=null;try{Intent intent=Intent.parseUri(url,Intent.URI_INTENT_SCHEME);fallback=intent.getStringExtra("browser_fallback_url");intent.addCategory(Intent.CATEGORY_BROWSABLE);intent.setComponent(null);intent.setSelector(null);
   String scheme=intent.getScheme();if(intent.getData()!=null&&scheme!=null&&!"http".equalsIgnoreCase(scheme)&&!"https".equalsIgnoreCase(scheme)){
    if(android.os.Build.VERSION.SDK_INT>=30){intent.addFlags(Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER);try{startActivity(intent);return;}catch(android.content.ActivityNotFoundException ignored){}}
    else{android.content.pm.ResolveInfo target=getPackageManager().resolveActivity(intent,0),browser=getPackageManager().resolveActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://example.com")),0);
     if(target!=null&&target.activityInfo!=null&&!"android".equals(target.activityInfo.packageName)&&(browser==null||browser.activityInfo==null||!target.activityInfo.packageName.equals(browser.activityInfo.packageName))){startActivity(intent);return;}}}}catch(Exception ignored){}
  WebView w=current();if(fallback!=null&&https(Uri.parse(fallback))&&w!=null){w.loadUrl(fallback);return;}
  showStatus("هذه الخطوة غير متاحة داخل مصحفي.");}
 @Override public void finish(){if(!resultSet&&reachedPayment){resultSet=true;setResult(RESULT_FIRST_USER);}super.finish();}
 private void removeWindow(WebView w){windows.remove(w);stage.removeView(w);w.stopLoading();w.setWebChromeClient(null);w.setWebViewClient(new WebViewClient());w.destroy();WebView next=current();if(next!=null){next.setVisibility(View.VISIBLE);next.requestFocus();updateOrigin(next,next.getUrl());}}
 private void navigateBack(){WebView w=current();if(w!=null&&w.canGoBack()){w.goBack();return;}if(windows.size()>1){removeWindow(w);return;}finish();}
 @Override public void onBackPressed(){navigateBack();}
 @Override protected void onPause(){for(WebView w:windows)w.onPause();CookieManager.getInstance().flush();super.onPause();}
 @Override protected void onResume(){super.onResume();for(WebView w:windows)w.onResume();}
 @Override protected void onDestroy(){disposed=true;handler.removeCallbacksAndMessages(null);if(android.os.Build.VERSION.SDK_INT>=33&&backCallback!=null)getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);while(!windows.isEmpty())removeWindow(current());super.onDestroy();}
}
