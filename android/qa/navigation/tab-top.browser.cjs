// Tapping the open tab again (Home, Mushaf, Adhkar, More) scrolls it back to the top,
// and the Mushaf tab ends like Home: no extra empty space under «سور تُقرأ كثيرًا».
// Serve android/assets on 127.0.0.1:8765 first.
const{chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch();try{
 for(const tab of['n-home','n-quran','n-dua','n-more']){
  const p=await b.newPage({viewport:{width:393,height:851},timezoneId:'Asia/Riyadh',reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{localStorage.mushafiWelcomeCompleted='1'; localStorage['mushafi.whatsNew.v1'] = '{"seen":"999.0.0"}';localStorage.mushafiFirstTourPending='0';localStorage.dailyReminderConsent='0';localStorage.appLanguage='ar';window.AndroidReader={openEhsanDonation(){},ehsanConsumeReturnKind(){return ''}}});
  await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));
  await p.locator('#'+tab).click();await p.waitForTimeout(2000);
  const gap=await p.evaluate(()=>{let bottom=0;for(const e of app.querySelectorAll('*')){const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden'||s.position==='fixed'||e.children.length)continue;const r=e.getBoundingClientRect();if(r.height)bottom=Math.max(bottom,r.bottom+scrollY)}return Math.round(document.documentElement.scrollHeight-bottom)});
  assert.ok(gap<=160,`${tab}: ${gap}px of empty space under the last section`);
  await p.mouse.move(200,400);await p.mouse.wheel(0,3000);await p.waitForTimeout(800);const down=await p.evaluate(()=>scrollY);assert.ok(down>100,`${tab}: page scrolls`);
  await p.locator('#'+tab).click();await p.waitForTimeout(1200);assert.equal(await p.evaluate(()=>scrollY),0,`${tab}: tapping the open tab returns to the top`);
  assert.deepEqual(errors,[]);console.log('PASS',tab,'gap',gap,'· back to top from',Math.round(down));await p.close()}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
