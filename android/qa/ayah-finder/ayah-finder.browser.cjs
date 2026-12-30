// «اكتشف الآية»: an unsure result says so, a phone still busy is waited for, and a refused microphone leads to Settings.
// Needs android/assets on http://127.0.0.1:8765 (run-browser-suite.sh starts it). SHOTS=folder saves pictures.
const {chromium}=require('playwright');let fail=0;const ok=(n,g,x)=>{if(!g)fail++;console.log(g?'PASS':'FAIL',n,g?'':JSON.stringify(x))};
const arabicUi=/قد تكون|لسنا متأكدين|لم نسمع|المحاولة السابقة|نبدأ الاستماع|انتظر ثواني|فتح الإعدادات|جرّب مرة/;
(async()=>{const browser=await chromium.launch(),errors=[];
 const check=async lang=>{const page=await (await browser.newContext({viewport:{width:360,height:740}})).newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(lang=>{Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',tkSettings:'{"auto":false}',appLanguage:lang});window.__starts=0;window.__busy=0;window.__settings=0;window.__downloads=0;
   window.AndroidReader={ayahFinderAvailable:()=>true,ayahFinderCancel(){},ayahFinderStop(){},ayahFinderSettings(){__settings++},ayahFinderDownload(){__downloads++;const busy=__busy-->0;setTimeout(()=>onAyahFinder(busy?{type:'error',code:'busy'}:{type:'model-ready'}),5)},ayahFinderStart(){__starts++;const busy=__busy-->0;setTimeout(()=>onAyahFinder(busy?{type:'error',code:'busy'}:{type:'stage',stage:'listening'}),5)}}},lang);
  await page.goto('http://127.0.0.1:8765/index.html');await page.waitForTimeout(900);
  const see=async()=>{await page.waitForTimeout(150);return page.evaluate(()=>({text:[...document.querySelectorAll('.af-found,.af-conf,.af-caution,.af-hint,.af-sub,.af-setup')].map(e=>e.innerText).join(' | '),unsure:!!document.querySelector('.af.is-unsure'),wide:document.querySelector('.af')?.scrollWidth>innerWidth}))};
  const shot=async n=>{if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${lang}-${n}.png`,animations:'disabled'})};
  const hear=text=>page.evaluate(t=>{ayahFinderOpen();onAyahFinder({type:'heard',text:t})},text);
  // the same verse, heard whole and heard badly
  const score=t=>page.evaluate(t=>ayahFinderMatch(t)[0]?.score,t);
  const clear='الله لا إله إلا هو الحي القيوم لا تأخذه سنة ولا نوم',poor='الله لا هو القيوم سوف كتاب قالوا نعم بيت';
  const a=await score(clear),b=await score(poor);if(lang==='ar')ok('the two samples fall on both sides of the limit',a>=.65&&b>=.5&&b<.65,[a,b]);
  await hear(clear);let r=await see();ok(lang+' sure result unchanged',!r.unsure&&(lang!=='ar'||/وجدناها في سورة البقرة/.test(r.text)&&/آلي وقد يخطئ/.test(r.text)),r);
  await hear(poor);r=await see();ok(lang+' unsure result says so',r.unsure&&!r.wide&&(lang==='ar'?/قد تكون من سورة/.test(r.text)&&/لسنا متأكدين/.test(r.text)&&/لم نسمع المقطع/.test(r.text)&&!/وجدناها/.test(r.text):!arabicUi.test(r.text)),r);await page.waitForTimeout(2600);await shot('unsure');
  await page.evaluate(()=>{__busy=2;__starts=0;ayahFinderOpen()});r=await see();ok(lang+' busy phone: says to wait',lang==='ar'?/ننهي المحاولة السابقة/.test(r.text):!arabicUi.test(r.text)&&!/المحاولة/.test(r.text),r);await shot('busy');
  await page.waitForTimeout(1600);r=await see();const starts=await page.evaluate(()=>__starts);ok(lang+' then listens by itself',starts===3&&(lang!=='ar'||/نسمعك/.test(r.text)),[starts,r]);
  await page.evaluate(()=>{ayahFinderOpen();onAyahFinder({type:'error',code:'permission'})});r=await see();
  const buttons=await page.evaluate(()=>[...document.querySelectorAll('.af-setup button')].map(b=>b.innerText.trim()));ok(lang+' refused microphone: settings and retry',buttons.length===2&&!r.wide&&(lang==='ar'?buttons[0]==='فتح الإعدادات':!arabicUi.test(buttons.join())),[buttons,r]);await shot('permission');
  await page.click('.af-settings');await page.click('.af-setup .af-again');ok(lang+' both buttons work',await page.evaluate(()=>__settings===1&&!!document.querySelector('.af.is-listening')));
  if(lang==='ar'){
   await page.evaluate(()=>{__busy=99;__starts=0;ayahFinderOpen()});await page.waitForTimeout(300);await page.evaluate(()=>handleNativeBack());const n=await page.evaluate(()=>__starts);await page.waitForTimeout(1600);ok('closing while waiting stops the waiting',await page.evaluate(n=>!document.querySelector('.af')&&__starts===n,n));
   await page.evaluate(()=>ayahFinderOpen());await page.waitForTimeout(9400);r=await see();ok('a phone that never frees up ends with a message',/لم تنتهِ بعد/.test(r.text),r);
   await page.evaluate(async()=>{__busy=0;ayahFinderOpen();await new Promise(r=>setTimeout(r,60));onAyahFinder({type:'need-model',size:55e6});__busy=2;document.querySelector('.af-dl').click()});await page.waitForTimeout(1700);ok('download waits its turn too',await page.evaluate(()=>__downloads===3&&!!document.querySelector('.af.is-listening')),await page.evaluate(()=>[__downloads,document.querySelector('.af')?.className]));
   await page.evaluate(()=>{delete AndroidReader.ayahFinderSettings;onAyahFinder({type:'error',code:'permission'})});ok('a phone without that page: retry only',await page.evaluate(()=>document.querySelectorAll('.af-setup button').length===1&&!!document.querySelector('.af-retry')));
  }
  await page.context().close()};
 await Promise.all(['ar','en','ur','bn'].map(check));await Promise.all(['tr','fr','am','ru'].map(check));
 ok('no page errors',!errors.length,errors);await browser.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0)})();
