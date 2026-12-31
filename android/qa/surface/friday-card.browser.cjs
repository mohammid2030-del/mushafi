// The Friday card: its hours, how often it comes, Al-Kahf progress from real page turning, the tabs,
// and that nothing else ever shares the screen or the opening with it.
// Needs android/assets on http://127.0.0.1:8765.   SHOTS=dir saves pictures.
const {chromium}=require('playwright');let fail=0,passed=0;const ok=(n,g,x)=>{if(g)passed++;else{fail++;console.log('FAIL',n,JSON.stringify(x))}};const errors=[];
const SA={latitude:24.7136,longitude:46.6753,timezone:'Asia/Riyadh'},EG={latitude:30.0444,longitude:31.2357,timezone:'Africa/Cairo'},NY={latitude:40.7128,longitude:-74.006,timezone:'America/New_York'};
const settings=(place,iq=[25,20,20,10,20],more={})=>JSON.stringify({version:1,confirmed:true,enabled:true,city:'x',method:'UMM_AL_QURA',autoMethod:true,onlineSource:false,asr:'SHAFI',ramadan:'auto',reminderMinutes:5,duhaOffset:15,zawalOffset:10,prayers:Object.fromEntries(['fajr','dhuhr','asr','maghrib','isha'].map((k,i)=>[k,{adhan:true,reminder:true,iqama:iq[i],correction:0,muezzin:'makkah',vibration:true}])),...place,...more});
const TK=JSON.stringify({auto:false,setup:true}),TKON=JSON.stringify({auto:true,setup:true,on:{am:true,kahf:true}});
const FRI='2027-01-08T';                                        // a Friday; Riyadh: Fajr 5:18, Dhuhr 12:00, Maghrib 17:23
const at=(hhmm,off='+03:00',day=FRI)=>Date.parse(day+hhmm+':00'+off),civil=ms=>Math.floor((ms+3*3600000)/86400000);
(async()=>{
 const browser=await chromium.launch();
 const open=async(o={})=>{const ctx=await browser.newContext({viewport:{width:o.width||360,height:o.height||740},timezoneId:o.zone||'Asia/Riyadh',deviceScaleFactor:process.env.SHOTS?2:1});const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route(/https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
  await page.addInitScript(o=>{const Real=Date;window.__off=+(sessionStorage.off??(o.now-Real.now()));const now=()=>Real.now()+window.__off;window.Date=class extends Real{constructor(...a){a.length?super(...a):super(now())}static now(){return now()}};window.__go=ms=>{window.__off+=ms;sessionStorage.off=window.__off};sessionStorage.off=window.__off;
   window.__calls=[];if(o.play)window.AndroidReader={isPlayStoreBuild:()=>true,openAppReview:()=>{}};
   window.__both=0;setInterval(()=>{const n=document.querySelectorAll('.ac-wrap:not(.out),.rate-overlay:not(.out),.feature-sheet,.tk-wrap,#tk-all').length;if(n>1)window.__both=n},50);
   if(sessionStorage.seeded)return;sessionStorage.seeded='1';localStorage.clear();Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',appLanguage:o.lang||'ar',asrIqama20_v1:'1',regional_method_v1:'1',dailyReminderConsent:'0',mushafZoomTip:'1',pageTurnChosen:'1',pageTurnStyle:'none'},o.store||{});if(!o.times){const k='mushafi.cards.v1';localStorage[k]=JSON.stringify({times:1,...JSON.parse(localStorage[k]||'{}')})}},{...o});
  await page.goto('http://127.0.0.1:8765/index.html');await page.waitForFunction(()=>typeof home==='function'&&!!window.acClose&&!!dailyReminderContent);
  if(o.play)await page.evaluate(()=>onMushafiLaunchDone());
  await page.evaluate(()=>{window.ehsanDonate=()=>{};window.startFullSurah=(...a)=>__calls.push(['listen',...a])});return page};
 const seen=page=>page.evaluate(()=>{const w=document.querySelector('.ac-wrap:not(.out)');return w?w.className.replace('ac-wrap ac-',''):document.querySelector('.rate-overlay:not(.out)')?'rating':document.querySelector('.tk-wrap,#tk-all')?'tasks':''});
 const card=async(page,ms=6000)=>{const end=Date.now()+ms;let s='';while(Date.now()<end&&!(s=await seen(page)))await page.waitForTimeout(100);return s};
 const none=(page,ms=3300)=>card(page,ms);
 const reopen=(page,ms=30000)=>page.evaluate(ms=>{document.querySelectorAll('.ac-wrap,.rate-overlay').forEach(e=>e.remove());if(document.querySelector('.tk-wrap'))tkClose();let h=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'));__go(ms);h=false;document.dispatchEvent(new Event('visibilitychange'))},ms);
 const shot=async(page,n)=>{if(process.env.SHOTS){await page.waitForTimeout(1700);await page.screenshot({path:process.env.SHOTS+'/'+n+'.png'})}};
 const base=(x={},s=settings(SA))=>({prayerSettings:s,tkSettings:TK,...x}),alone=page=>page.evaluate(()=>window.__both);
 const tests={
  async hours(){
   const list=[['before Fajr','05:00',''],['after Fajr','05:40','friday'],['morning','09:00','friday'],['before the khutbah','11:15','friday'],['khutbah','11:45',''],['prayer','12:45',''],['after the prayer','13:10','friday'],['just before Maghrib','17:10','friday'],['after Maghrib','17:40',''],['Thursday','09:00','',{day:'2027-01-07T'}],['Saturday','09:00','',{day:'2027-01-09T'}]];
   const run=async([n,t,want,x={}])=>{const page=await open({now:at(t,x.off,x.day),zone:x.zone,store:base({},x.s)});const got=want?await card(page):await none(page);ok('hours: '+n,got===want,got);await page.context().close()};
   for(let i=0;i<list.length;i+=3)await Promise.all(list.slice(i,i+3).map(run));
   await Promise.all([['New York morning','08:00','friday',{zone:'America/New_York',off:'-05:00',s:settings(NY,[0,0,0,0,0])}],['New York khutbah','12:10','',{zone:'America/New_York',off:'-05:00',s:settings(NY,[0,0,0,0,0])}],['no city yet','09:00','friday',{s:settings(SA,undefined,{confirmed:false,enabled:false})}]].map(run));
  },
  async often(){
   const page=await open({now:at('08:00'),store:base({chDailyResult:'x'})});const got=[await card(page)];for(let i=0;i<10;i++){await reopen(page);got.push(await card(page,2600))}
   ok('openings 1, 4 and 7, then no more',got.map((g,i)=>g==='friday'?i+1:0).filter(Boolean).join()==='1,4,7',got);
   await reopen(page,7*86400000);ok('the next Friday it is back',await card(page)==='friday');ok('and it starts empty',await page.locator('.fr-pages .on').count()===0);await page.context().close();
  },
  async reading(){
   const page=await open({now:at('09:00'),store:base({tkSettings:JSON.stringify({auto:false,setup:true,on:{kahf:true}}),lastPage:'50'})});await card(page);await shot(page,'kahf-0');
   ok('starts at zero',/قرأت 0 من 12/.test(await page.locator('.fr-count').innerText()));ok('Maghrib countdown',/المغرب بعد 8 س 2\d د/.test(await page.locator('[data-left]').innerText()),await page.locator('[data-left]').innerText());
   await page.click('[data-read]');await page.waitForFunction(()=>view==='reader'&&pageNumber===293);ok('the card is gone in the reader',await seen(page)==='');
   const pages=()=>page.evaluate(()=>fridayKahf.pages().join());
   await page.waitForTimeout(2500);await page.evaluate(()=>turnPage(1));await page.waitForFunction(()=>pageNumber===294);ok('a quick flip does not count',await pages()==='',await pages());
   await page.waitForTimeout(6800);ok('a page read counts',await pages()==='294',await pages());await page.evaluate(()=>turnPage(1));await page.waitForFunction(()=>pageNumber===295);await page.waitForTimeout(6800);ok('and the next',await pages()==='294,295',await pages());
   ok('«تابع القراءة» keeps its own page',await page.evaluate(()=>localStorage.lastPage)==='50');
   await page.evaluate(()=>home());await page.waitForTimeout(2600);ok('back home: no second card in the same opening',await seen(page)==='',await seen(page));
   for(let i=0;i<3;i++)await reopen(page);ok('fourth opening',await card(page)==='friday',await page.evaluate(()=>[view,document.hidden,document.body.className,localStorage['mushafi.friday.v1'],localStorage['mushafi.cards.v1'],[...document.querySelectorAll('[role=dialog],.feature-sheet')].map(e=>e.className)]));ok('two pages lit',await page.locator('.fr-pages .on').count()===2);
   ok('goes on from the first unread page',/293/.test(await page.locator('[data-read]').innerText()));await page.evaluate(()=>{const k='mushafi.friday.v1',s=JSON.parse(localStorage[k]);s.pages=[293,294,295,296,297];localStorage[k]=JSON.stringify(s)});await page.click('[data-tab=sunan]');await page.click('[data-tab=kahf]');ok('shows page 298',/298/.test(await page.locator('[data-read]').innerText()));await shot(page,'kahf-5');
   await page.click('[data-read]');await page.waitForFunction(()=>view==='reader'&&pageNumber===298);
   await page.evaluate(()=>{const k='mushafi.friday.v1',s=JSON.parse(localStorage[k]);s.pages=[293,294,295,296,297,299,300,301,302,303,304];localStorage[k]=JSON.stringify(s)});await page.waitForTimeout(6800);
   ok('the twelfth page completes it',await page.evaluate(()=>fridayKahf.done()&&smartProgress().days['2027-01-08']?.kahf===true));await page.evaluate(()=>home());for(let i=0;i<4;i++)await reopen(page);ok('no Friday card once read',await none(page)!=='friday');
   ok('done in the daily tasks too',await page.evaluate(()=>{tkOpen();return new Promise(r=>setTimeout(()=>r(!!document.querySelector('#tk-kahf.done')),1500))}));await page.context().close();
   const mark=await open({now:at('09:00'),store:base()});await card(mark);await mark.click('[data-done]');ok('«قرأتها» completes it',await mark.locator('.fr-pages .on').count()===12&&/أتممت/.test(await mark.locator('.fr-body').innerText())&&await mark.locator('[data-later]').innerText()==='تم');await shot(mark,'kahf-done');
   await mark.click('[data-undo]');ok('and can be taken back',await mark.evaluate(()=>!fridayKahf.done()&&!smartProgress().days['2027-01-08'])&&await mark.locator('[data-read]').count()===1);await mark.click('[data-listen]');ok('listen plays Al-Kahf',(await mark.evaluate(()=>__calls)).some(c=>c[0]==='listen'&&c[2]===18));await mark.context().close();
   const task=await open({now:at('09:00'),store:base({tkSettings:JSON.stringify({auto:false,setup:true,on:{kahf:true}})})});await card(task);await task.evaluate(()=>acClose());await task.waitForTimeout(400);await task.evaluate(()=>tkOpen());await task.locator('#tk-kahf [data-chk]').click();await task.waitForTimeout(600);ok('ticked in the tasks: the card knows',await task.evaluate(()=>fridayKahf.done()));await task.context().close();
  },
  async tabs(){
   const page=await open({now:at('09:00'),store:base()});await card(page);await page.click('[data-tab=sunan]');ok('five sunnahs',await page.locator('.fr-ck').count()===5);await page.click('[data-ck=ghusl]');await page.click('[data-ck=siwak]');await page.click('[data-ck=siwak]');for(let i=0;i<4;i++)await page.click('[data-sal]');
   await shot(page,'sunan');await page.locator('.fr-why').nth(4).click();const proof=await page.locator('.fr-proof').nth(4).innerText();ok('proof opens with the hadith and its source',/لَسَاعَةً/.test(proof)&&/مسلم ٨٥٢/.test(proof)&&/ابن باز/.test(proof),proof);await shot(page,'sunan-proof');
   await page.locator('.fr-body .fr-more summary').click();ok('all the old explanations are still here',/الأظافر/.test(await page.locator('.fr-more').innerText())&&/الاغتسال والنظافة/.test(await page.locator('.fr-more').innerText()));
   await page.click('[data-tab=fadl]');ok('three virtues',await page.locator('.fr-virtue').count()===3);await shot(page,'fadl');
   for(let i=0;i<3;i++)await reopen(page);await card(page);await page.click('[data-tab=sunan]');ok('ticks and count are kept',await page.locator('[data-ck=ghusl]').getAttribute('aria-checked')==='true'&&await page.locator('[data-ck=siwak]').getAttribute('aria-checked')==='false'&&await page.locator('[data-sal]').innerText()==='4');
   await page.evaluate(()=>document.body.classList.add('dark'));await shot(page,'sunan-dark');ok('back closes it',await page.evaluate(()=>handleNativeBack())===true);await page.context().close();
  },
  async together(){
   // everything is due at once, the tasks list included
   const now=at('08:00'),all=(s,tk)=>({prayerSettings:s,tkSettings:tk,'mushafi.rate.v1':JSON.stringify({first:civil(now)-9}),'mushafi.cards.v1':JSON.stringify({day:civil(now),opens:6,ch:0,first:civil(now)-9})});
   const page=await open({now,play:true,store:all(settings(SA),TKON)}),got=[];for(let i=0;i<5;i++){got.push(await card(page));if(i===0){await page.evaluate(()=>{acClose();home()});await page.waitForTimeout(3000);ok('home drawn again: the tasks wait for the next opening',await seen(page)==='',await seen(page))}await page.evaluate(()=>tkClose());await page.waitForFunction(()=>!document.querySelector('.tk-wrap'));await reopen(page)}
   ok('Friday first, then the tasks, then the rest',got.slice(0,2).join()==='friday,tasks'&&got.slice(2).every(g=>g&&g!=='tasks'),got);ok('never two at once',await alone(page)===0,await alone(page));await page.context().close();
   const out=await open({now:at('08:00','+02:00'),zone:'Africa/Cairo',store:base({},settings(EG,[20,20,20,10,20]))});const g=[await card(out)];await reopen(out);g.push(await card(out));ok('abroad: Friday, then the iqama question',g.join()==='friday,iqama',g);await out.context().close();
   const push=await open({now:at('09:00'),store:base()});await card(push);await push.evaluate(()=>featureSheet('x','x'));ok('a sheet takes the screen',await push.evaluate(()=>!document.querySelector('.ac-wrap')&&!!document.querySelector('.feature-sheet')));await push.evaluate(()=>closeFeatureSheet());await push.waitForTimeout(2600);ok('and the card does not jump back',await seen(push)==='');ok('never two at once (sheet)',await alone(push)===0);await push.context().close();
   const nav=await open({now:at('09:00'),store:base()});await card(nav);await nav.evaluate(()=>moreHome());ok('another page takes the screen',await seen(nav)==='');await nav.context().close();
   const redraw=await open({now:at('09:00'),store:base({tkSettings:TKON})});await card(redraw);await redraw.evaluate(()=>{home();tkHomeHook()});await redraw.waitForTimeout(2500);ok('home drawn under the card: the card stays alone',await seen(redraw)==='friday'&&await alone(redraw)===0);await redraw.context().close();
   const busy=await open({now:at('09:00'),store:base({mushafiFirstTourPending:'1'})});ok('never over the first tour',await none(busy,4000)==='');await busy.context().close();
   const done=await open({now:at('09:00'),store:base({tkSettings:TKON,smartQuickProgress:JSON.stringify({version:1,days:{'2027-01-08':{kahf:true}}})})});ok('read already (another phone): the tasks open as usual',await card(done)==='tasks');await done.context().close();
  },
  async languages(){
   for(const lang of (process.env.LANGS||'ar,en,ur,bn,tr,fr,am,ru').split(','))for(const [width,height] of [[320,568],[360,740]]){
    const page=await open({lang,width,height,now:at('09:00'),store:base()});ok(lang+width+' shown',await card(page)==='friday');
    for(const tab of ['kahf','sunan','fadl']){await page.click(`[data-tab=${tab}]`);await page.waitForTimeout(250);if(tab==='sunan')await page.locator('.fr-why').nth(1).click();
     const r=await page.evaluate(()=>{const c=document.querySelector('.ac-card'),b=c.getBoundingClientRect(),l=c.querySelector('[data-later]').getBoundingClientRect(),q=[...c.querySelectorAll('button,h2,b,span,small,p')].filter(e=>e.offsetParent);
       const top=[...c.querySelectorAll('.fr-top span:not([hidden])')].map(e=>e.getBoundingClientRect());
       return {side:c.scrollWidth>c.clientWidth+1||c.querySelector('.fr-body').scrollWidth>c.querySelector('.fr-body').clientWidth+1,wide:q.filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent.slice(0,30)),later:l.bottom<=innerHeight&&l.top>0,top:b.top>=0,chips:top.filter(t=>t.width).length<2||top[0].left>=top[1].right||top[1].left>=top[0].right,tall:top.some(t=>t.height>34),
        arabic:document.documentElement.lang==='ar'||['ar','ur'].includes(localStorage.appLanguage)?[]:q.filter(e=>!e.closest('[lang=ar]')&&!e.children.length&&/[\u0600-\u06ff]/.test(e.textContent.replace('ﷺ',''))).map(e=>e.textContent)}});
     ok(`${lang} ${width} ${tab}`,!r.side&&!r.wide.length&&r.later&&r.top&&r.chips&&!r.tall&&!r.arabic.length,r);if(width===320||lang==='ru'||lang==='ur')await shot(page,`l-${lang}-${width}-${tab}`)}
    await page.context().close()}
  }
 };
 const pick=process.argv.slice(2);for(const n of pick.length?pick:Object.keys(tests))try{await tests[n]()}catch(e){ok(n+' ran',false,e.message.slice(0,400))}
 ok('no page errors',!errors.length,errors.slice(0,3));await browser.close();console.log(pick.join(' '),fail?fail+' failed':'all passed',passed);process.exit(fail?1:0)
})();
