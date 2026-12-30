// App defect reported 2026-12-22, fixed in mushaf-turn.js the same day; this test keeps it fixed:
// on the first opening of the Mushaf the page-turn chooser (700 ms after showPage) used to skip .feature-sheet,
// .tk-ov and .ht2-root but not the translation guide, so a reader who opened the translation guide within that time
// got the chooser on top of the guide. Expected: one sheet at a time (the chooser does not open while the guide is
// open, checked again when the delay ends).
const{chromium}=require('playwright'),assert=require('node:assert/strict');(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
const p=await b.newPage({viewport:{width:393,height:851}});
await p.addInitScript(()=>{localStorage.mushafiWelcomeCompleted='1'; localStorage['mushafi.whatsNew.v1'] = '{"seen":"999.0.0"}';localStorage.mushafiFirstTourPending='0';localStorage.dailyReminderConsent='0';localStorage.appLanguage='en';localStorage.tkSettings='{"auto":false}'});
await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));
await p.evaluate(async()=>{await showPage(2);toggleControls(true)});await p.locator('.rc2 [data-quran-language=en]').click();
await p.locator('.quran-translation-guide').waitFor();await p.waitForTimeout(1500);
const s=await p.evaluate(()=>({guide:!!document.querySelector('.quran-translation-guide'),chooser:!!document.querySelector('.mtc-bg')}));
assert.equal(s.guide,true);assert.equal(s.chooser,false,'the page-turn chooser opened on top of the translation guide');console.log('PASS the page-turn chooser does not open over the translation guide')}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
