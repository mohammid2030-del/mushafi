// The account page and the deletion sheet name the provider the person signed in with, in every language.
// Needs android/assets on http://127.0.0.1:8765 (run-browser-suite.sh starts it).
const {chromium}=require('playwright');let fail=0;const ok=(n,g,x)=>{if(!g)fail++;console.log(g?'PASS':'FAIL',n,g?'':JSON.stringify(x))};
const google=/google|قوقل|گوگل|গুগল|ጉግል|ጎግል/i,apple=/apple|ایپل|অ্যাপল|አፕል/i;
(async()=>{const browser=await chromium.launch();
 const check=async lang=>{const page=await (await browser.newContext({viewport:{width:390,height:844}})).newPage();
  await page.addInitScript(lang=>{Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',appLanguage:lang});window.AndroidReader={cloudSnapshot:()=>'{"status":"signedOut","uid":""}',cloudPush(){},cloudRetry(){},cloudSignIn(){},cloudDeleteAccount(){}}},lang);
  await page.goto('http://127.0.0.1:8765/index.html');await page.waitForTimeout(900);
  for(const who of ['apple','google']){
   // the phone first answers "connecting", without the provider, then the full state
   const r=await page.evaluate(async who=>{const wait=t=>new Promise(r=>setTimeout(r,t)),full={status:'ready',uid:who,initialized:false,signedWith:who};
    onNativeCloud({status:'signedOut',uid:''});accountHome();onNativeCloud({status:'connecting',uid:who,initialized:false});await wait(60);onNativeCloud(full);await wait(200);
    const card=document.querySelector('.account-delete-card').innerText;cloudConfirmDeleteAccount();await wait(250);const sheet=document.getElementById('sheet-content').innerText;closeFeatureSheet();return {card,sheet}},who);
   const [yes,no]=who==='apple'?[apple,google]:[google,apple];
   ok(lang+' '+who,[r.card,r.sheet].every(t=>yes.test(t)&&!no.test(t)),r)}
  await page.context().close()};
 await Promise.all(['ar','en','ur','bn'].map(check));await Promise.all(['tr','fr','am','ru'].map(check));
 await browser.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0)})();
