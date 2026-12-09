// «تبرّع عبر إحسان» home card: placement, text, logo, native call, return sheet, English and dark theme.
// Serve android/assets on 127.0.0.1:8765 first. Optional argv[2]: folder for screenshots.
const{chromium}=require('playwright'),assert=require('node:assert/strict'),shots=process.argv[2];
(async()=>{const b=await chromium.launch();try{
 for(const[lang,dark]of[['ar',false],['ar',true],['en',false]]){
  const p=await b.newPage({viewport:{width:393,height:851},deviceScaleFactor:shots?2:1,reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(([lang,dark])=>{localStorage.mushafiWelcomeCompleted='1';localStorage.mushafiFirstTourPending='0';localStorage.dailyReminderConsent='0';localStorage.appLanguage=lang;localStorage.themeMode=dark?'dark':'light';
   window.__calls=[];window.__back=false;window.AndroidReader={openEhsanDonation(){__calls.push('open')},ehsanConsumeReturn(){const r=__back;__back=false;return r}}},[lang,dark]);
  await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));
  await p.evaluate(()=>home());const card=p.locator('#hl-ehsan');await card.waitFor();
  assert.equal(await p.locator('#hl-ehsan').count(),1,'exactly one Ehsan card on home');
  const text=(await card.innerText()).replace(/\s+/g,' ');
  if(lang==='ar'){assert.match(text,/تبرّع عبر إحسان/);assert.match(text,/عطاؤك يصل في ثوانٍ/);assert.doesNotMatch(text,/يصل عبر إحسان/)}else{assert.match(text,/Donate via Ehsan/);assert.match(text,/Your giving arrives in seconds/)}
  assert.ok(await p.locator('#hl-ehsan img').evaluate(i=>i.complete&&i.naturalWidth>0),'logo loads');
  const box=await card.boundingBox();assert.ok(box.width>300&&box.height>=60,JSON.stringify(box));
  assert.equal(await p.evaluate(()=>[...document.querySelectorAll('#hl-ehsan,#hl-ehsan *')].some(e=>{const r=e.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1})),false,'card stays inside the screen');
  if(shots){await card.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(700);await p.screenshot({path:`${shots}/ehsan-card-${lang}-${dark?'dark':'light'}.png`})}
  await card.click();assert.deepEqual(await p.evaluate(()=>__calls),['open'],'tap opens the native Ehsan page');
  assert.equal(await p.locator('.ehsan-thanks').count(),0,'no thank-you without a return link');
  await p.evaluate(()=>{__back=true;ehsanCheckReturn()});await p.locator('.ehsan-thanks').waitFor();
  if(shots)await p.screenshot({path:`${shots}/ehsan-thanks-${lang}-${dark?'dark':'light'}.png`});
  await p.locator('.ehsan-thanks-again').click();assert.equal(await p.locator('.ehsan-thanks').count(),0);assert.deepEqual(await p.evaluate(()=>__calls),['open','open'],'donate again reopens Ehsan');
  await p.evaluate(()=>ehsanReturned());await p.locator('.ehsan-thanks-main').click();assert.equal(await p.locator('.ehsan-thanks').count(),0);
  await p.evaluate(()=>ehsanCheckReturn());assert.equal(await p.locator('.ehsan-thanks').count(),0,'return flag is one-shot');
  assert.deepEqual(errors,[]);console.log('PASS Ehsan card',lang,dark?'dark':'light');await p.close()}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
