// «تبرّع عبر إحسان» home card: Saudi-only visibility, placement under «تابع القراءة», text, logo, native call,
// return sheets («done» thank-you and «back» welcome), iPhone return from Safari, English and dark theme.
// Serve android/assets on 127.0.0.1:8765 first. Optional argv[2]: folder for screenshots.
const{chromium}=require('playwright'),assert=require('node:assert/strict'),shots=process.argv[2];
(async()=>{const b=await chromium.launch();try{
 for(const[lang,dark]of[['ar',false],['ar',true],['en',false]]){
  const p=await b.newPage({viewport:{width:393,height:851},deviceScaleFactor:shots?2:1,reducedMotion:'reduce',timezoneId:'Asia/Riyadh'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(([lang,dark])=>{localStorage.mushafiWelcomeCompleted='1'; localStorage['mushafi.whatsNew.v1'] = '{"seen":"999.0.0"}';localStorage.mushafiFirstTourPending='0';localStorage.dailyReminderConsent='0';localStorage.appLanguage=lang;localStorage.themeMode=dark?'dark':'light';
   window.__calls=[];window.__back=false;window.AndroidReader={openEhsanDonation(){__calls.push('open')},ehsanConsumeReturn(){const r=__back;__back=false;return r}}},[lang,dark]);
  await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));
  await p.evaluate(()=>home());const card=p.locator('#hl-ehsan');await card.waitFor();
  assert.ok(await p.evaluate(()=>{const r=document.getElementById('hl-reading'),c=document.getElementById('hl-ehsan');const d=r&&r.nextElementSibling;return !!d&&(d===c||d.matches('.daily-dua-card')&&d.nextElementSibling===c)}),'card sits under «تابع القراءة», after the Sunnah dua');
  if(!dark)assert.equal(await card.evaluate(e=>getComputedStyle(e).backgroundImage),await p.evaluate(()=>{setAppTheme('dark');home();const v=getComputedStyle(document.getElementById('hl-ehsan')).backgroundImage;setAppTheme('light');home();return v}),'same card colours in light and dark');
  assert.equal(await p.locator('#hl-ehsan').count(),1,'exactly one Ehsan card on home');
  const text=(await card.innerText()).replace(/\s+/g,' ');
  if(lang==='ar'){assert.match(text,/تبرّع عبر إحسان/);assert.match(text,/عطاؤك يصل في ثوانٍ/);assert.doesNotMatch(text,/يصل عبر إحسان/)}else{assert.match(text,/Donate via Ehsan/);assert.match(text,/Your giving arrives in seconds/)}
  assert.ok(await p.locator('#hl-ehsan img').evaluate(i=>i.complete&&i.naturalWidth>0),'logo loads');
  const box=await card.boundingBox();assert.ok(box.width>300&&box.height>=60,JSON.stringify(box));
  assert.equal(await p.evaluate(()=>[...document.querySelectorAll('#hl-ehsan,#hl-ehsan *')].some(e=>{const r=e.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1})),false,'card stays inside the screen');
  if(shots){await p.waitForTimeout(2000);await card.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(700);await p.screenshot({path:`${shots}/ehsan-card-${lang}-${dark?'dark':'light'}.png`})}
  await card.click();assert.deepEqual(await p.evaluate(()=>__calls),['open'],'tap opens the native Ehsan page');
  assert.equal(await p.locator('.ehsan-thanks').count(),0,'no thank-you without a return link');
  await p.evaluate(()=>{__back=true;ehsanCheckReturn()});await p.locator('.ehsan-thanks').waitFor();
  if(shots)await p.screenshot({path:`${shots}/ehsan-thanks-${lang}-${dark?'dark':'light'}.png`});
  await p.locator('.ehsan-thanks-again').click();assert.equal(await p.locator('.ehsan-thanks').count(),0);assert.deepEqual(await p.evaluate(()=>__calls),['open','open'],'donate again reopens Ehsan');
  await p.evaluate(()=>ehsanReturned());await p.locator('.ehsan-thanks-main').click();assert.equal(await p.locator('.ehsan-thanks').count(),0);
  await p.evaluate(()=>ehsanCheckReturn());assert.equal(await p.locator('.ehsan-thanks').count(),0,'return flag is one-shot');
  assert.deepEqual(errors,[]);console.log('PASS Ehsan card',lang,dark?'dark':'light');await p.close()}

 // Return kinds. Android reports «done» (Ehsan's success page) or «back» (left after the payment step);
 // the iPhone opens Safari and the page greets the user when the app comes back.
 {const p=await b.newPage({viewport:{width:393,height:851},deviceScaleFactor:shots?2:1,reducedMotion:'reduce',timezoneId:'Asia/Riyadh'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{localStorage.mushafiWelcomeCompleted='1'; localStorage['mushafi.whatsNew.v1'] = '{"seen":"999.0.0"}';localStorage.mushafiFirstTourPending='0';localStorage.dailyReminderConsent='0';localStorage.appLanguage='ar';
   window.__kind='';window.__calls=[];window.AndroidReader={openEhsanDonation(){__calls.push('open')},ehsanConsumeReturn(){const r=__kind==='done';__kind='';return r},ehsanConsumeReturnKind(){const r=__kind;__kind='';return r}}});
  await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));await p.evaluate(()=>home());
  await p.locator('#hl-ehsan').click();assert.equal(await p.evaluate(()=>sessionStorage.ehsanAwayAt||''),'','Android does not use the foreground fallback');
  await p.evaluate(()=>{__kind='back';ehsanCheckReturn()});const sheet=p.locator('.ehsan-thanks');await sheet.waitFor();
  let t=(await sheet.innerText()).replace(/\s+/g,' ');assert.match(t,/أهلًا بعودتك إلى مصحفي/);assert.match(t,/إذا أتممت تبرعك/);assert.doesNotMatch(t,/تقبّل الله منك/,'no thanks when the result is unknown');
  assert.ok(await p.locator('.ehsan-thanks-logo').evaluate(i=>i.complete&&i.naturalWidth>0),'Mushafi icon on the welcome-back sheet');
  if(shots){await p.waitForTimeout(500);await p.screenshot({path:`${shots}/ehsan-back-ar-light.png`})}
  await p.evaluate(()=>{__kind='done';ehsanCheckReturn()});t=(await p.locator('.ehsan-thanks').innerText());assert.equal(await p.locator('.ehsan-thanks').count(),1);assert.match(t,/تقبّل الله منك/,'«done» replaces «back»');
  await p.evaluate(()=>ehsanReturned('back'));assert.match(await p.locator('.ehsan-thanks').innerText(),/تقبّل الله منك/,'«back» never replaces «done»');
  await p.locator('.ehsan-thanks-main').click();await p.evaluate(()=>ehsanCheckReturn());assert.equal(await p.locator('.ehsan-thanks').count(),0,'one-shot');
  assert.deepEqual(errors,[]);console.log('PASS return kinds (Android): back → welcome, done → thanks');await p.close()}
 {const p=await b.newPage({viewport:{width:393,height:851},timezoneId:'Asia/Riyadh'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{localStorage.mushafiWelcomeCompleted='1'; localStorage['mushafi.whatsNew.v1'] = '{"seen":"999.0.0"}';localStorage.mushafiFirstTourPending='0';localStorage.dailyReminderConsent='0';localStorage.appLanguage='ar';
   window.__done=false;window.AndroidReader={openEhsanDonation(){},ehsanConsumeReturn(){const r=__done;__done=false;return r}}});
  await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));await p.evaluate(()=>home());
  await p.locator('#hl-ehsan').click();assert.ok(+await p.evaluate(()=>sessionStorage.ehsanAwayAt)>0,'iPhone remembers that Ehsan was opened');
  await p.evaluate(()=>ehsanCheckReturn());assert.equal(await p.locator('.ehsan-thanks').count(),0,'a quick switch back (under 15 s) shows nothing');
  await p.evaluate(()=>{sessionStorage.ehsanAwayAt=String(Date.now()-60000);ehsanCheckReturn()});await p.locator('.ehsan-thanks').waitFor();assert.match(await p.locator('.ehsan-thanks').innerText(),/أهلًا بعودتك/);
  await p.locator('.ehsan-thanks-main').click();await p.evaluate(()=>ehsanCheckReturn());assert.equal(await p.locator('.ehsan-thanks').count(),0,'greets once');
  await p.evaluate(()=>{sessionStorage.ehsanAwayAt=String(Date.now()-3*3600000);ehsanCheckReturn()});assert.equal(await p.locator('.ehsan-thanks').count(),0,'not after hours away');
  await p.evaluate(()=>{sessionStorage.ehsanAwayAt=String(Date.now()-60000);__done=true;ehsanCheckReturn()});assert.match(await p.locator('.ehsan-thanks').innerText(),/تقبّل الله منك/,'return link wins on iPhone');
  assert.deepEqual(errors,[]);console.log('PASS older builds (Safari app): welcome back once; return link → thanks');await p.close()}

 // Visibility: the device time zone must be Asia/Riyadh, and a confirmed location must also be inside the Kingdom.
 for(const[tz,loc,want,label]of[['Asia/Riyadh',null,true,'Riyadh time zone, no location'],['Africa/Cairo',null,false,'outside time zone, no location'],
   ['Asia/Riyadh',[21.49,39.19],true,'location Jeddah'],['Europe/London',[21.49,39.19],false,'location Jeddah, outside time zone'],['Asia/Riyadh',[25.2,55.27],false,'location Dubai'],['Asia/Riyadh',[29.37,47.98],false,'location Kuwait']]){
  const p=await b.newPage({viewport:{width:393,height:851},timezoneId:tz});
  await p.addInitScript(()=>{localStorage.mushafiWelcomeCompleted='1'; localStorage['mushafi.whatsNew.v1'] = '{"seen":"999.0.0"}';localStorage.mushafiFirstTourPending='0';localStorage.dailyReminderConsent='0';localStorage.appLanguage='ar'});
  await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));
  await p.evaluate(loc=>{if(loc){const s=readPrayerData(true).settings;Object.assign(s,{confirmed:true,latitude:loc[0],longitude:loc[1]});saveJSON('prayerSettings',s);readPrayerData(true)}home()},loc);
  await p.locator('.hl-sky').waitFor();assert.equal(await p.locator('#hl-ehsan').count(),want?1:0,label);console.log('PASS visibility:',label,'→',want?'shown':'hidden');await p.close()}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
