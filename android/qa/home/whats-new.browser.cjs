// «الجديد في مصحفي»: once after an update and never on a first install, one greeting per opening, every card tried
// in place, what saves and what does not, the back button, languages and layout.
// Usage: node whats-new.browser.cjs [part] [langs] with the app served at BASE (default http://127.0.0.1:8765).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const BASE=process.env.BASE||'http://127.0.0.1:8765',SHOT=process.env.SHOT,A=path.join(__dirname,'../../assets');
let bad=0;const ok=(name,pass,extra)=>{if(!pass)bad++;console.log((pass?'ok   ':'FAIL ')+name+(pass||extra===undefined?'':' '+JSON.stringify(extra)))};
let browser;const wait=(p,ms)=>p.waitForTimeout(ms);
const phone=()=>{let on=false;const later=f=>setTimeout(f,30);window.calls=[];window.AndroidReader={stopPrayerVoice(){calls.push('stop');later(()=>{if(on){on=false;window.onPrayerPreview?.(false)}})},previewPrayerVoice(v){calls.push(v);later(()=>{on=true;window.onPrayerPreview?.(true)})}};window.clipEnds=()=>{on=false;window.onPrayerPreview?.(false)}};
const KNOWN={mushafiWelcomeCompleted:'1',mushafiWelcomeVersion:'99',mushafiFirstTourPending:'0',mushafiDevIntroSeen:'1',appLanguage:'ar'},SEEN={'mushafi.whatsNew.v1':'{"seen":"3.1.76"}'};
async function open(store=KNOWN,o={}){
 const c=await browser.newContext({viewport:o.size||{width:393,height:851},colorScheme:o.dark?'dark':'light',timezoneId:'Asia/Riyadh',reducedMotion:o.calm?'reduce':'no-preference'}),p=await c.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());if(o.at)await p.clock.install({time:new Date(o.at)});
 await p.addInitScript(([s,t])=>{if(t)window.MushafiSystemTextScale=t;if(sessionStorage.seeded)return;sessionStorage.seeded=1;Object.assign(localStorage,s)},[store,o.scale||0]);
 await p.goto(BASE+'/index.html');await ready(p);return p}
const ready=p=>p.waitForFunction(()=>typeof openWhatsNew==='function'&&chapters.length===114&&!document.documentElement.classList.contains('app-booting'),null,{timeout:20000});
const shown=(p,ms=9000)=>p.waitForSelector('.wn',{timeout:ms}).then(()=>true,()=>false);
const to=async(p,i)=>{await p.evaluate(i=>{const d=document.querySelector('.wn-deck');d.scrollTo({left:(getComputedStyle(d).direction==='rtl'?-1:1)*i*d.clientWidth,behavior:'instant'})},i);await wait(p,250)};
const sheet=async(store,o)=>{const p=await open({...KNOWN,...SEEN,...store},o);await p.evaluate(()=>openWhatsNew());await p.waitForSelector('.wn-go');await wait(p,400);return p};
const parts={
 async once(){
  let p=await open();ok('after an update it greets the person',await shown(p));ok('nothing else opens with it',await p.evaluate(()=>!document.querySelector('.tk-wrap,#tk-all,.ac-wrap,.rate-overlay')&&acHold()));
  if(SHOT)await p.screenshot({path:SHOT+'/auto.png'});
  await p.click('.wn-skip');await wait(p,500);ok('skip closes it and counts as seen',await p.evaluate(()=>!document.querySelector('.wn')&&JSON.parse(localStorage['mushafi.whatsNew.v1']).seen==='3.1.76'));
  await wait(p,3500);ok('the tasks list does not follow in the same opening',await p.evaluate(()=>!document.querySelector('.tk-wrap,#tk-all,.ac-wrap')));
  await p.reload();await ready(p);await wait(p,5500);ok('not again at the next opening',!await p.$('.wn'));ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async fresh(){
  const p=await open({appLanguage:'ar'});await wait(p,1500);ok('first install: marked as seen before the welcome ends',await p.evaluate(()=>JSON.parse(localStorage['mushafi.whatsNew.v1']).seen==='3.1.76'));
  await p.evaluate(s=>Object.assign(localStorage,s),KNOWN);await p.reload();await ready(p);await wait(p,6000);ok('and never shown',!await p.$('.wn'));await p.context().close()},
 async taken(){
  let p=await open();ok('shown',await shown(p));await p.evaluate(()=>openPrayerSettings());await wait(p,300);ok('another screen (a tapped notification) takes the place at once',!await p.$('.wn'));
  await p.reload();await ready(p);ok('then it comes once more',await shown(p));await p.evaluate(()=>openPrayerSettings());await p.reload();await ready(p);await wait(p,5500);ok('and no third time',!await p.$('.wn'));await p.context().close();
  p=await open({...KNOWN,mushafiFirstTourPending:'1'});await wait(p,5000);ok('waits while the first tour is due',!await p.$('.wn'));await p.context().close()},
 async friday(){
  let p=await open(KNOWN,{at:'2027-01-01T09:00:00+03:00'});await p.clock.runFor(6000);ok('on Friday it comes before the Friday card',!!await p.$('.wn')&&!await p.$('.ac-wrap'));
  await p.evaluate(()=>handleNativeBack());await p.clock.runFor(1000);await p.reload();await ready(p);await p.clock.runFor(6000);ok('the Friday card has the next opening',!!await p.$('.ac-friday')&&!await p.$('.wn'));await p.context().close()},
 async more(){
  const p=await open({...KNOWN,...SEEN});await p.evaluate(()=>{moreHome()});await wait(p,500);const row=p.locator('.mo-row',{hasText:'الجديد في مصحفي'});ok('a row in More with its icon',await row.count()===1&&await row.locator('svg').count()>0);
  if(SHOT){await row.scrollIntoViewIfNeeded();await wait(p,400);await p.screenshot({path:SHOT+'/more.png'})}
  await row.click();ok('opens from More',await shown(p));await wait(p,400);
  for(let i=1;i<7;i++){await p.click('.wn-go');await wait(p,750);const n=await p.evaluate(()=>document.querySelectorAll('.wn-bars .on').length);if(n!==i+1)ok('next to card '+i,false,n)}
  ok('next reaches the last card; skip is gone there',await p.textContent('.wn-go')==='ابدأ'&&await p.isHidden('.wn-skip'));
  ok('only the card in view can be reached',await p.evaluate(()=>document.querySelectorAll('.wn section:not([inert])').length===1));
  await p.click('.wn-go');await wait(p,400);ok('start closes it and focus returns to the row',await p.evaluate(()=>!document.querySelector('.wn')&&document.activeElement?.classList.contains('mo-row')));
  await row.click();await shown(p);await p.focus('.wn-deck');await p.keyboard.press('ArrowLeft');await wait(p,800);ok('arrow keys turn the cards',await p.evaluate(()=>document.querySelectorAll('.wn-bars .on').length===2));
  ok('the back button closes only this',await p.evaluate(()=>handleNativeBack()===true)&&await p.evaluate(()=>view==='more'));await wait(p,400);ok('closed',!await p.$('.wn'));
  await row.click();await shown(p);await p.keyboard.press('Escape');await wait(p,400);ok('Escape closes it',!await p.$('.wn'));ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async muezzins(){
  const p=await sheet();await p.evaluate(phone);await to(p,1);const st=()=>p.evaluate(()=>({n:document.querySelectorAll('.wn-face').length,name:document.querySelector('[data-mzname]').textContent,pick:document.querySelector('[data-mzpick]').textContent,last:calls.at(-1),stop:document.querySelector('[data-mzplay]').getAttribute('aria-label')}));
  const n=[];for(let i=0;i<5;i++){await p.click(`[data-place="${i}"]`);await wait(p,250);n.push((await st()).n)}ok('five places with 6, 6, 1, 6 and 10 muezzins',n.join()==='6,6,1,6,10',n);
  await p.click('[data-place="0"]');await p.click('.wn-face >> nth=1');await wait(p,150);let s=await st();ok('a tap plays him',s.last==='hadrawi'&&s.stop==='إيقاف'&&s.name==='فاروق حضراوي',s);
  await p.click('.wn-face >> nth=4');await wait(p,700);s=await st();ok('another tap moves on, its ring fills',s.last==='naif'&&s.stop==='إيقاف'&&await p.evaluate(()=>+document.querySelectorAll('.wn-face')[4].style.getPropertyValue('--p')>0),s);
  await p.evaluate(()=>clipEnds());await wait(p,50);s=await st();ok('the end of the clip is shown',s.stop==='استماع',s);ok('nothing was saved by listening',await p.evaluate(()=>readPrayerData(true).settings.voice==='afasy'));
  await p.click('[data-mzplay]');await wait(p,100);await p.evaluate(()=>{delete AndroidReader.x;const f=AndroidReader;window.AndroidReader={stopPrayerVoice:f.stopPrayerVoice,previewPrayerVoice:f.previewPrayerVoice}});await p.click('[data-mzpick]');await wait(p,150);s=await st();ok('choosing saves him',s.pick==='المختار الآن'&&await p.evaluate(()=>JSON.parse(localStorage.prayerSettings).voice==='naif'),s);
  if(SHOT)await p.screenshot({path:SHOT+'/muezzin.png'});
  await p.click('.wn-face >> nth=0');await wait(p,100);await to(p,2);ok('turning the card stops the sound',await p.evaluate(()=>calls.at(-1)==='stop'));ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async reciters(){
  const p=await sheet();await p.evaluate(()=>{window.played=[];HTMLMediaElement.prototype.play=function(){played.push(this.src);Object.defineProperty(this,'paused',{configurable:true,get:()=>this._p!==true});this._p=true;return Promise.resolve()};HTMLMediaElement.prototype.pause=function(){if(this._p){this._p=false;played.push('pause')}}});await to(p,2);
  const r=await p.evaluate(async()=>{const out=[],t=[...document.querySelectorAll('.wn-thumbs button')];for(const b of t){b.click();await new Promise(r=>setTimeout(r,60));const im=document.querySelector('.wn-stage img');await im.decode().catch(()=>{});out.push([b.getAttribute('aria-label')===document.querySelector('[data-rname]').textContent,im.naturalWidth>50,/^https:\/\/cdn\.mp3quran\.net\/.*001\.mp3$/.test(played.at(-1))])}return out});
  ok('15 reciters, each with his name, picture and Al-Fatihah',r.length===15&&r.every(x=>x.every(Boolean)),r);
  if(SHOT)await p.screenshot({path:SHOT+'/reciter.png'});
  const at=await p.evaluate(()=>{document.querySelector('[data-reader="3"]').click();return document.querySelector('[data-rname]').textContent});await p.click('[data-ropen]');await wait(p,900);ok('opens him in the player, sound stopped',await p.evaluate(n=>!document.querySelector('.wn')&&app.textContent.includes(n)&&played.at(-1)==='pause',at),at);ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async friday2(){
  const p=await sheet();await to(p,3);const before=await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));for(let i=0;i<7;i++)await p.click('[data-kahf]');ok('the ring fills to the end of Al-Kahf',(await p.textContent('[data-kt]'))==='أتممت سورة الكهف'&&await p.locator('.wn-ring .on').count()===12);
  await p.click('.wn-ck >> nth=2');ok('a sunnah is ticked',await p.locator('.wn-ck[aria-checked=true]').count()===2);ok('the sample saves nothing',before===await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())));await p.context().close()},
 async city(){
  const p=await sheet();await to(p,4);await p.waitForSelector('.wn-cities button');const base=await p.evaluate(()=>JSON.stringify(copyPrayerSettings())),times=()=>p.textContent('.wn-times'),t0=await times();
  await p.fill('.wn input','لندن');await wait(p,400);await p.click('.wn-cities button >> nth=0');await wait(p,150);const t1=await times();ok('a city shows its own times without saving',t1!==t0&&(await p.textContent('.wn-sky p')).startsWith('لندن')&&base===await p.evaluate(()=>JSON.stringify(copyPrayerSettings())),[t0,t1]);
  if(SHOT)await p.screenshot({path:SHOT+'/city.png'});
  await p.click('[data-city]');await wait(p,400);const r=await p.evaluate(()=>({s:JSON.parse(localStorage.prayerSettings),open:!!document.querySelector('.wn'),btn:document.querySelector('[data-city]').hidden}));ok('choosing it saves the city, and the page stays',r.s.city==='لندن'&&r.s.timezone==='Europe/London'&&r.open&&r.btn,r);
  const same=await p.evaluate(()=>{const f=t=>new Intl.DateTimeFormat('en-US',{timeZone:'Europe/London',hour:'numeric',minute:'2-digit'}).format(new Date(t)).replace(/\s*[AP]M/,'');const d=readPrayerData(true).days[1];return ['fajr','dhuhr','asr','maghrib','isha'].every(k=>document.querySelector('.wn-times').textContent.includes(f(d[k])))});ok('the times shown are the ones the app keeps',same);
  await p.fill('.wn input','ززززز');await wait(p,400);ok('says when there is no such city',(await p.textContent('.wn-cities')).includes('لا توجد مدينة'));ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async language(){
  const p=await sheet();await to(p,5);
  const L=await p.evaluate(()=>whatsNew.langs),keys=['الرئيسية','المصحف','الأذكار','المشغل','المزيد','الفجر','الظهر','العصر','المغرب','العشاء','مواقيت الصلاة'];
  ok('the samples are the catalogs’ own words',L.slice(1).every(l=>{const d=JSON.parse(fs.readFileSync(`${A}/locales/${l[0]}.json`));return l[2].split('|').join()===keys.map(k=>d[k]).join()}),L.slice(1).filter(l=>{const d=JSON.parse(fs.readFileSync(`${A}/locales/${l[0]}.json`));return l[2].split('|').join()!==keys.map(k=>d[k]).join()}).map(l=>l[0]));
  await p.click('[data-lang="2"]');ok('a tap shows Urdu and changes nothing',(await p.textContent('.wn-demo strong'))==='نماز کے اوقات'&&await p.evaluate(()=>uiLocale()==='ar'));
  await p.click('[data-lang="1"]');await p.click('[data-uselang]');await p.waitForFunction(()=>uiLocale()==='en');await wait(p,600);const r=await p.evaluate(()=>({h:document.querySelectorAll('.wn section')[5].querySelector('h2').textContent,go:document.querySelector('.wn-go').textContent,on:document.querySelectorAll('.wn-bars .on').length,dir:getComputedStyle(document.querySelector('.wn-deck')).direction,saved:localStorage.appLanguage,n:document.querySelectorAll('.wn').length}));
  ok('using it changes the app and stays on the card',r.h==='Mushafi in your language'&&r.go==='Next'&&r.on===6&&r.dir==='ltr'&&r.saved==='en'&&r.n===1,r);if(SHOT)await p.screenshot({path:SHOT+'/lang-en.png'});await p.click('.wn-go');await wait(p,800);ok('left to right, next still goes forward',await p.evaluate(()=>document.querySelectorAll('.wn-bars .on').length===7));ok('no page errors',!p.errors.length,p.errors);await p.context().close()},
 async layout(langs,only=process.env.SIZE){
  for(const lang of langs||['ar','en','ur','bn','tr','fr','am','ru'])for(const [name,size,scale,dark] of [['320',{width:320,height:568},1,false],['big',{width:360,height:740},2,true],['phone',{width:393,height:851},1,true]])if(!only||only===name){
   const p=await sheet({appLanguage:lang,themeMode:dark?'dark':'light'},{size,scale,dark,calm:true}),faults=[];await wait(p,200);
   for(let i=0;i<7;i++){await to(p,i);const f=await p.evaluate(([i,lang])=>{const s=document.querySelectorAll('.wn section')[i],w=innerWidth,out=[],foot=document.querySelector('.wn-go').getBoundingClientRect().top;
     if(s.scrollWidth>s.clientWidth+1&&i)out.push('wide '+s.scrollWidth);
     const el=[...s.querySelectorAll('h2,p,b,small,button,input,li,.wn-ic')].filter(e=>e.offsetParent&&!e.closest('.wn-row,.wn-wall'));
     for(const e of el){const r=e.getBoundingClientRect();if(r.left<-1||r.right>w+1)out.push('out '+e.className+e.textContent.slice(0,20));if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline'&&e.tagName!=='INPUT'&&!e.closest('.wn-ic'))out.push('cut '+e.tagName+' '+e.textContent.slice(0,24))}
     if(lang!=='ar'&&lang!=='ur'){for(const e of el)if(!e.children.length&&!e.closest('[data-no-translate],.wn-ic')&&/[ء-ي]/.test(e.textContent))out.push('arabic '+e.textContent.slice(0,40))}
     s.scrollTop=1e5;const last=[...s.children].filter(e=>e.offsetParent||e.tagName==='UL').at(-1);if(i&&last.getBoundingClientRect().bottom>foot+2)out.push('under the button '+Math.round(last.getBoundingClientRect().bottom-foot));s.scrollTop=0;
     const a=[...s.querySelectorAll('.wn-title h2,.wn-title .wn-logo,.wn-place p,.wn-hd,.wn-stage>div,.wn-times,.wn-kahf .wn-ring,.wn-kahf .wn-grow')].map(e=>[e.className||e.tagName,e.getBoundingClientRect()]);const bar=document.querySelector('.wn header').getBoundingClientRect();
     for(const [n,r] of a)if(i&&n!=='P'&&r.top<bar.bottom-1&&r.bottom>bar.top)out.push('under the bars '+n);if(i===0&&s.querySelector('h2').getBoundingClientRect().top<bar.bottom)out.push('cover too tall');const sk=document.querySelector('.wn-skip').getBoundingClientRect();if(sk.width)for(const b of document.querySelectorAll('.wn-bars button')){const r=b.getBoundingClientRect();if(r.left<sk.right-1&&r.right>sk.left+1){out.push('bars under skip');break}}if(!i&&[...s.querySelectorAll('.wn-title p')].some(e=>e.offsetParent&&e.getBoundingClientRect().bottom>foot+1))out.push('cover text under the button');if(i===2){const m=s.querySelector('[data-rname]');if(m.getBoundingClientRect().top<s.querySelector('.wn-stage').getBoundingClientRect().top)out.push('name cut')}const sky=s.querySelector('.wn-sky');if(sky&&sky.querySelector('p').getBoundingClientRect().bottom>sky.getBoundingClientRect().bottom)out.push('sky text cut');return out},[i,lang]);if(f.length)faults.push([i,...f.slice(0,4)]);if(SHOT)await p.screenshot({path:`${SHOT}/${lang}-${name}-${i}.png`})}
   ok(`${lang} ${name}: seven cards fit`,!faults.length&&!p.errors.length,[faults,p.errors]);await p.context().close()}},
 async wide(){for(const [n,size] of [['tablet',{width:820,height:1180}],['side',{width:851,height:393}]]){const p=await sheet({},{size,calm:true}),out=[];for(let i=0;i<7;i++){await to(p,i);out.push(await p.evaluate(i=>{const s=document.querySelectorAll('.wn section')[i];return s.scrollWidth<=s.clientWidth+1||!i},i));if(SHOT)await p.screenshot({path:`${SHOT}/${n}-${i}.png`})}ok(n+': no sideways overflow',out.every(Boolean),out);await p.context().close()}}
};
(async()=>{browser=await chromium.launch({args:['--no-sandbox']});const [,,which,langs]=process.argv;for(const [n,f] of Object.entries(parts))if(!which||which==='all'||which.split(',').includes(n)){try{await f(langs?langs.split(','):undefined)}catch(e){ok(n+' ran',false,e.message.slice(0,300))}}await browser.close();console.log(bad?bad+' failed':'all passed');process.exit(bad?1:0)})();
