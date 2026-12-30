// Home cards: who sees which card and when, one per opening, and what each button does.
// The Friday card has its own test (friday-card.browser.cjs) and is marked read here.
// Needs android/assets on http://127.0.0.1:8765.   SHOTS=dir saves pictures.
const {chromium}=require('playwright');let fail=0,passed=0;const ok=(n,g,x)=>{if(g)passed++;else{fail++;console.log('FAIL',n,JSON.stringify(x))}};const errors=[];
const SA={latitude:24.7136,longitude:46.6753,timezone:'Asia/Riyadh'},EG={latitude:30.0444,longitude:31.2357,timezone:'Africa/Cairo'};
const settings=(place,iq=[20,20,20,10,20],more={})=>JSON.stringify({version:1,confirmed:true,enabled:true,city:'x',method:'UMM_AL_QURA',autoMethod:true,onlineSource:false,asr:'SHAFI',ramadan:'auto',reminderMinutes:5,duhaOffset:15,zawalOffset:10,voice:'afasy',offsets:{fajr:0,sunrise:0,dhuhr:0,asr:0,maghrib:0,isha:0},prayers:Object.fromEntries(['fajr','dhuhr','asr','maghrib','isha'].map((k,i)=>[k,{adhan:true,reminder:true,atIqama:true,iqama:iq[i]}])),...place,...more});
const DAY=86400000,civil=()=>{const d=new Date(Date.now()+3*3600000);return Math.floor(d.getTime()/DAY)};
(async()=>{
 const browser=await chromium.launch();
 const open=async(o={})=>{const ctx=await browser.newContext({viewport:{width:o.width||360,height:o.height||740},timezoneId:o.zone||'Asia/Riyadh',deviceScaleFactor:process.env.SHOTS?2:1});const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route(/https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
  await page.addInitScript(o=>{window.__calls=[];const c=(n,v)=>(...a)=>{__calls.push([n,...a]);return v};
   if(o.play)window.AndroidReader={isPlayStoreBuild:()=>true,openAppReview:c('openAppReview')};if(o.apk)window.AndroidReader={isPlayStoreBuild:()=>false,openAppReview:c('openAppReview')};
   if(o.ios)window.AndroidReader={openAppReview:c('openAppReview'),requestAppReview:c('requestAppReview')};
   if(sessionStorage.seeded)return;sessionStorage.seeded='1';localStorage.clear();Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',appLanguage:o.lang||'ar',asrIqama20_v1:'1',regional_method_v1:'1',dailyReminderConsent:'0','mushafi.friday.v1':JSON.stringify({day:new Intl.DateTimeFormat('en-CA',{timeZone:o.zone||'Asia/Riyadh'}).format(new Date()),done:true})},o.store||{});},{...o,store:o.store});
  await page.goto('http://127.0.0.1:8765/index.html');await page.waitForFunction(()=>typeof home==='function'&&!!window.acClose&&!!dailyReminderContent);
  if(o.ios)await page.evaluate(()=>{window.MushafiPlatform='ios'});
  await page.evaluate(()=>{window.ehsanDonate=()=>__calls.push(['ehsan']);window.challengeDaily=()=>__calls.push(['daily']);if(window.AndroidReader)onMushafiLaunchDone()});return page};
 // the tasks list is switched off unless the test is about it
 const seen=page=>page.evaluate(()=>{const w=document.querySelector('.ac-wrap:not(.out)');return w?w.className.replace('ac-wrap ac-',''):document.querySelector('.rate-overlay:not(.out)')?'rating':__calls.some(c=>c[0]==='requestAppReview')?'apple':''});
 const card=async(page,ms=5200)=>{const end=Date.now()+ms;let s='';while(Date.now()<end&&!(s=await seen(page)))await page.waitForTimeout(150);return s};
 // leaves the app for a while and comes back (the clock is moved, not waited for)
 const reopen=page=>page.evaluate(()=>{document.querySelectorAll('.ac-wrap,.rate-overlay').forEach(e=>e.remove());const now=Date.now;let h=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'));window.__shift=(window.__shift||0)+30000;const base=window.__now||(window.__now=now);Date.now=()=>base()+window.__shift;h=false;document.dispatchEvent(new Event('visibilitychange'))});
 const cards=o=>({'mushafi.cards.v1':JSON.stringify(o)});
 const shot=async(page,n)=>{if(process.env.SHOTS){await page.waitForTimeout(1300);await page.screenshot({path:process.env.SHOTS+'/'+n+'.png'})}};
 const TK=JSON.stringify({auto:false,setup:true});
 const base=(s,x={})=>({prayerSettings:s,tkSettings:TK,...x});
 const tests={
  async iqama(){
   for(const [name,place,iq,more,want] of [['Egypt, estimates',EG,undefined,{},'iqama'],['Egypt, own times',EG,[20,15,20,10,20],{},''],['Egypt, all switched off',EG,[0,0,0,0,0],{},''],['Saudi Arabia',SA,[25,20,20,10,20],{},''],['Bahrain on Riyadh time',{latitude:26.22,longitude:50.58,timezone:'Asia/Riyadh'},[25,20,20,10,20],{},'iqama'],['no place yet',EG,undefined,{confirmed:false,enabled:false},'']]){
    const page=await open({store:base(settings(place,iq,more))});const got=await card(page,want?6000:3500);ok('iqama: '+name,got===want,got);await page.context().close()}
   const page=await open({zone:'Africa/Cairo',store:base(settings(EG))});await card(page);
   ok('save waits for a value',await page.locator('[data-save]').isDisabled());const plus=i=>page.locator('.ac-row').nth(i).locator('[data-d="5"]'),minus=i=>page.locator('.ac-row').nth(i).locator('[data-d="-5"]');
   for(let i=0;i<3;i++)await plus(0).click();await plus(3).click();await plus(1).click();await minus(1).click();await minus(1).click();
   ok('shown values',(await page.locator('.ac-v').allInnerTexts()).join('|')==='20 دقيقة|لم تُحدَّد|لم تُحدَّد|10 دقائق|لم تُحدَّد',await page.locator('.ac-v').allInnerTexts());await shot(page,'iqama');
   await page.click('[data-save]');const saved=()=>page.evaluate(()=>{const s=readPrayerData(true).settings;return prayerKeys.map(k=>s.prayers[k].iqama).join()});ok('saved',await saved()==='20,0,0,10,0',await saved());await shot(page,'iqama-saved');
   await page.click('[data-done]');await reopen(page);ok('asked once only',await card(page,3500)==='',await seen(page));await page.reload();await page.waitForFunction(()=>!!window.acClose);ok('not after a restart',await card(page,3500)!=='iqama'&&await saved()==='20,0,0,10,0',await saved());await page.context().close();
   const no=await open({zone:'Africa/Cairo',store:base(settings(EG))});await card(no);await no.click('[data-off]');const r=await no.evaluate(()=>{const s=readPrayerData(true).settings;return [prayerKeys.map(k=>s.prayers[k].iqama).join(),prayerKeys.every(k=>s.prayers[k].adhan),s.enabled,prayerPhase(readPrayerData())?.kind]});ok('declined: iqama off, adhan on',r[0]==='0,0,0,0,0'&&r[1]&&r[2]&&r[3]!=='iqama',r);
   await no.click('[data-done]');await reopen(no);ok('declined: not asked again',await card(no,3500)==='');await no.context().close();
   const back=await open({zone:'Africa/Cairo',store:base(settings(EG))});await card(back);ok('back closes it',await back.evaluate(()=>handleNativeBack())===true);await reopen(back);ok('unanswered: asked at the next opening',await card(back)==='iqama');await back.context().close();
  },
  async challenge(){
   const page=await open({store:base(settings(SA,[25,20,20,10,20]))});const got=[await card(page,3500)];for(let i=0;i<6;i++){await reopen(page);got.push(await card(page,i===1||i===4?6000:3000));if(i===1){ok('a sample question with 4 answers',await page.locator('.ac-opts button').count()===4);await page.locator('.ac-opts button').first().click();ok('the right answer is shown',await page.locator('.ac-opts .ok').count()===1);await shot(page,'challenge')}}
   ok('every third opening',got.join()===',,ch,,,ch,',got);await page.context().close();
   const play=await open({store:base(settings(SA,[25,20,20,10,20]),{...cards({day:civil(),opens:2,ch:0,first:civil()}),chLiveProfile:JSON.stringify({name:'Test',avatar:'guest'})})});ok('third opening after a restart',await card(play)==='ch');await play.click('[data-play]');await play.waitForTimeout(500);ok('opens the daily challenge',(await play.evaluate(()=>__calls)).some(c=>c[0]==='daily')&&await seen(play)==='');await play.context().close();
   const done=await open({store:base(settings(SA,[25,20,20,10,20]),cards({day:civil(),opens:5,ch:0,first:civil()}))});await done.evaluate(()=>{localStorage.chDailyResult=JSON.stringify({day:ChallengeCore.day()})});ok('played today: no card',await card(done,4000)==='');await done.context().close();
   const day=await open({store:base(settings(SA,[25,20,20,10,20]),cards({day:civil()-1,opens:9,ch:0,first:civil()}))});ok('the count starts again each day',await card(day,3500)==='');await day.context().close();
  },
  async ehsan(){
   for(const [name,place,ago,zone,want] of [['5 days, Riyadh',SA,5,'Asia/Riyadh','ehsan'],['4 days',SA,4,'Asia/Riyadh',''],['5 days, phone in Cairo time',SA,5,'Africa/Cairo','']]){const page=await open({zone,store:base(settings(place,[25,20,20,10,20]),cards({day:civil(),opens:0,ch:0,first:civil()-9,ehsan:civil()-ago}))});const got=await card(page,want?6000:3500);ok('ehsan: '+name,got===want,got);await page.context().close()}
   const eg=await open({zone:'Africa/Cairo',store:base(settings(EG,[20,15,20,10,20]),cards({first:civil()-30}))});ok('ehsan: never outside Saudi Arabia',await card(eg,3500)==='');await eg.context().close();
   const heads=new Set();for(let n=0;n<12;n+=1){const page=await open({store:base(settings(SA,[25,20,20,10,20]),cards({day:civil(),opens:0,ch:0,first:civil()-9,ehsanN:n}))});ok('ehsan message '+n,await card(page)==='ehsan');const r=await page.evaluate(()=>{const c=document.querySelector('.ac-card'),m=dailyReminderContent.charity[(JSON.parse(localStorage['mushafi.cards.v1']).ehsanN-1)%12];return [c.querySelector('h2').textContent,c.textContent.includes(m.text),c.scrollHeight-c.clientHeight,c.scrollWidth-c.clientWidth]});heads.add(r[0]);ok('ehsan text whole '+n,r[1]&&r[2]<=1&&r[3]<=1,r);if(n===0||n===7||n===10)await shot(page,'ehsan-'+n);
    if(n===1){await page.click('[data-give]');ok('donate opens Ehsan',(await page.evaluate(()=>__calls)).some(c=>c[0]==='ehsan'))}if(n===2){await page.click('[data-later]');await reopen(page);ok('later: not at the next opening',await card(page,3500)==='')}await page.context().close()}
   ok('12 different messages',heads.size===12,heads.size);
  },
  async rating(){
   const old=JSON.stringify({first:civil()-9}),s=settings(SA,[25,20,20,10,20]);
   const play=await open({play:true,store:base(s,{'mushafi.rate.v1':old})});ok('rating on Google Play',await card(play)==='rating');ok('five stars',await play.locator('.rate-stars svg').count()===5);await shot(play,'rating');await play.click('.rate-store');ok('opens the store',(await play.evaluate(()=>__calls)).some(c=>c[0]==='openAppReview'));await reopen(play);ok('not after the store',await card(play,3500)==='');await play.context().close();
   const later=await open({play:true,store:base(s,{'mushafi.rate.v1':old})});await card(later);await later.click('[data-later]');await reopen(later);ok('later: not at the next opening',await card(later,3500)==='');
   await later.evaluate(()=>{const r=JSON.parse(localStorage['mushafi.rate.v1']);r.last-=3;localStorage['mushafi.rate.v1']=JSON.stringify(r);const c=JSON.parse(localStorage['mushafi.cards.v1']);c.opens=0;c.ch=0;localStorage['mushafi.cards.v1']=JSON.stringify(c)});await reopen(later);ok('again after three days',await card(later)==='rating');await later.context().close();
   const apk=await open({apk:true,store:base(s,{'mushafi.rate.v1':old})});ok('website copy: no rating',await card(apk,3500)==='');await apk.context().close();
   const ios=await open({ios:true,store:base(s,{'mushafi.rate.v1':old})});ok("iPhone: Apple's own sheet",await card(ios)==='apple'&&await ios.locator('.rate-overlay').count()===0);
   await ios.evaluate(()=>rateOpenCard());ok('iPhone: our card on request',/App Store/.test(await ios.locator('.rate-store').innerText()));await ios.click('.rate-stars');ok('the stars open the store too',(await ios.evaluate(()=>__calls)).some(c=>c[0]==='openAppReview'));await ios.context().close();
   const first=await open({play:true,store:base(s)});ok('never on the first day',await card(first,3500)==='');await first.context().close();
  },
  async reminder(){
   for(const [place,zone,here] of [[SA,'Asia/Riyadh',true],[EG,'Africa/Cairo',false]]){const page=await open({zone,store:base(settings(place,[25,15,20,10,20]))});
    await page.evaluate(()=>{const kinds={morning:false,charity:true};window.AndroidReader={consumeDailyReminderOpen:()=>{if(window.__open){window.__open=0;return '{"kind":"charity","id":""}'}return '{}'},dailyReminderKinds:()=>JSON.stringify(kinds),setDailyReminderKind:(k,v)=>{__calls.push(['kind',k,v]);kinds[k]=v;return true}};window.__open=1;return openDailyReminderFromNotification()});
    ok('tapping the reminder '+here,(await page.evaluate(()=>__calls)).some(c=>c[0]==='ehsan')===here);await page.evaluate(()=>openPrayerSettings('alerts'));await page.waitForSelector('#ms2-daily-white');const sw=page.locator('#ms2-daily-charity');ok('switch in settings '+here,await sw.count()===(here?1:0));
    if(here){ok('switch is on',await sw.getAttribute('aria-checked')==='true');await sw.click();ok('switched off',(await page.evaluate(()=>__calls)).some(c=>c[0]==='kind'&&c[1]==='charity'&&c[2]===false))}await page.context().close()}
  },
  async dark(){if(!process.env.SHOTS)return;const page=await open({store:base(settings(SA,[25,20,20,10,20]),cards({day:civil(),opens:6,ch:0,first:civil()-9}))});await page.evaluate(()=>{document.body.classList.add('dark');document.documentElement.classList.add('dark')});await card(page);await shot(page,'dark-ch');await page.evaluate(()=>{acClose();rateOpenCard()});await page.waitForTimeout(400);await shot(page,'dark-rating');await page.context().close();
   const e=await open({zone:'Africa/Cairo',store:base(settings(EG))});await e.evaluate(()=>{document.body.classList.add('dark')});await card(e);await e.locator('.ac-row').first().locator('[data-d="5"]').click();await shot(e,'dark-iqama');await e.context().close()},
  async order(){
   // everything is due at once: iqama, then one card per opening
   const page=await open({zone:'Africa/Cairo',play:true,store:base(settings(EG),{'mushafi.rate.v1':JSON.stringify({first:civil()-9}),...cards({day:civil(),opens:6,ch:0,first:civil()-9})})});const got=[await card(page)];await page.click('[data-off]');await page.click('[data-done]');await page.waitForTimeout(3000);got.push('/'+await seen(page));await reopen(page);got.push(await card(page));await reopen(page);got.push(await card(page));ok('one at a time, in order',got.join()==='iqama,/,ch,rating',got);await page.context().close();
   const sa=await open({play:true,store:base(settings(SA,[25,20,20,10,20]),{'mushafi.rate.v1':JSON.stringify({first:civil()-9}),...cards({day:civil(),opens:6,ch:0,first:civil()-9})})});const g=[await card(sa)];for(let i=0;i<2;i++){await reopen(sa);g.push(await card(sa))}ok('Saudi order',g.join()==='ch,ehsan,rating',g);await sa.context().close();
   // the daily tasks list has its opening to itself
   const t=await open({store:{prayerSettings:settings(SA,[25,20,20,10,20]),...cards({day:civil(),opens:6,ch:0,first:civil()-9})}});await t.waitForSelector('.tk-wrap',{timeout:8000});await t.waitForTimeout(3500);ok('never over the tasks list',await seen(t)==='');await t.evaluate(()=>document.querySelector('.tk-wrap')&&tkClose());await t.waitForTimeout(5000);ok('and not right after it',await seen(t)==='',await seen(t));await reopen(t);ok('at the next opening',await card(t)==='ch',await seen(t));await t.context().close();
   const away=await open({store:base(settings(SA,[25,20,20,10,20]),cards({day:civil(),opens:6,ch:0,first:civil()}))});await away.evaluate(()=>moreHome());ok('only on Home',await card(away,4000)==='');await away.evaluate(()=>home());ok('then on Home',await card(away,6000)==='ch');await away.context().close();
   const tour=await open({store:base(settings(SA,[25,20,20,10,20]),{mushafiFirstTourPending:'1',...cards({day:civil(),opens:6,ch:0,first:civil()-9})})});ok('never over the first tour',await card(tour,5000)==='');await tour.context().close();
  },
  async languages(){
   for(const lang of (process.env.LANGS||'en,ur,bn,tr,fr,am,ru').split(','))for(const [width,height] of [[320,568],[360,740]]){
    const over=async(page,n)=>{const r=await page.evaluate(()=>{const c=document.querySelector('.ac-card,.rate-card'),bad=[...c.querySelectorAll('button,h2,b,span')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.className+':'+e.textContent.slice(0,20));const skip=c.cloneNode(true);skip.querySelectorAll('[translate=no],img').forEach(e=>e.remove());const t=skip.textContent;const f=c.getBoundingClientRect(),x=Math.max(...[...c.querySelectorAll('*')].map(e=>e.getBoundingClientRect()).filter(b=>b.width).map(b=>Math.max(b.right-f.right,f.left-b.left)));return {x,bad,t,h:c.getBoundingClientRect().height<=innerHeight}});ok(lang+' '+width+' '+n+' fits',r.x<=1&&!r.bad.length&&r.h,r);if(lang!=='ur')ok(lang+' '+n+' has no Arabic left',!/[ء-ي]/.test(r.t),(r.t.match(/[ء-ي ]{3,}/g)||[]).slice(0,4));else ok('ur '+n+' translated',!/الإقامة|تقدر|بانتظارك|لاحقًا|وردك/.test(r.t),r.t.slice(0,90))};
    const a=await open({lang,width,height,zone:'Africa/Cairo',store:base(settings(EG))});ok(lang+' iqama',await card(a)==='iqama');await a.locator('.ac-row').first().locator('[data-d="5"]').click();await over(a,'iqama');if(lang==='ru'||lang==='en')await shot(a,'iqama-'+lang+width);await a.click('[data-save]');await over(a,'iqama saved');await a.context().close();
    const b=await open({lang,width,height,store:base(settings(SA,[25,20,20,10,20]),cards({day:civil(),opens:6,ch:0,first:civil()-9}))});await b.waitForTimeout(600);ok(lang+' challenge',await card(b)==='ch');await b.waitForTimeout(400);await over(b,'challenge');if(lang==='ru'||lang==='en')await shot(b,'challenge-'+lang+width);await reopen(b);ok(lang+' ehsan',await card(b)==='ehsan');await over(b,'ehsan');if(lang==='en')await shot(b,'ehsan-en'+width);await b.evaluate(()=>{acClose();rateOpenCard()});await b.waitForTimeout(400);await over(b,'rating');await b.context().close()}
  }
 };
 const pick=process.argv.slice(2);for(const n of pick.length?pick:Object.keys(tests))try{await tests[n]()}catch(e){ok(n+' ran',false,e.message.slice(0,300))}
 ok('no page errors',!errors.length,errors.slice(0,3));await browser.close();console.log(pick.join(' '),fail?fail+' failed':'all passed',passed);process.exit(fail?1:0)
})();
