// Home after Isha, in 8 languages and three widths, on a phone whose browser has no Islamic month names:
// the moon never touches words, «Fajr Tomorrow» stays inside its column, and the Hijri date is a Hijri date.
// Needs android/assets on http://127.0.0.1:8765. SHOTS=folder saves pictures.
const {chromium}=require('playwright');let fail=0,n=0;const ok=(name,g,x)=>{n++;if(!g){fail++;console.log('FAIL',name,JSON.stringify(x).slice(0,500))}};
const RAJAB={ar:'رجب',en:'Rajab',ur:'رجب',bn:'রজব',tr:'Recep',fr:'Rajab',am:'ረጀብ',ru:'Раджаб'},NIGHT='2026-12-29T16:20:00Z',LATE='2026-12-29T19:30:00Z',errors=[];
(async()=>{const browser=await chromium.launch();
 const one=async lang=>{for(const width of [320,360,392]){const page=await (await browser.newContext({viewport:{width,height:850},timezoneId:'Asia/Riyadh'})).newPage();page.on('pageerror',e=>errors.push(lang+' '+e.message));await page.clock.install({time:new Date(NIGHT)});
  await page.addInitScript(l=>{const Real=Intl.DateTimeFormat; // like the WebView in the report: «July 20, 1448 BC»
   Intl.DateTimeFormat=function(locale,o={}){const f=new Real(locale,o);if(/islamic/.test(locale)&&!/^ar/.test(locale)&&o.month==='long')f.format=()=>'July 20, 1448 BC';return f};Intl.DateTimeFormat.prototype=Real.prototype;Intl.DateTimeFormat.supportedLocalesOf=Real.supportedLocalesOf;
   Object.assign(localStorage,{appLanguage:l,themeMode:'dark',mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',tkSettings:'{"auto":false}'});
   window.AndroidReader={prayerSnapshot:()=>JSON.stringify(browserPrayerSnapshot({...defaultPrayerSettings(),confirmed:true,city:window.__city||'الرياض',latitude:24.7136,longitude:46.6753,timezone:'Asia/Riyadh'})),automaticLocationSnapshot:()=>'{"permission":true,"hasFix":true,"providers":true}',syncDeviceState:()=>'{"ok":true}'}},lang);
  await page.goto('http://127.0.0.1:8765/index.html');await page.clock.runFor(3000);
  const draw=async(dua,city)=>{await page.evaluate(([i,c])=>{window.__city=c;const now=Date.now();localStorage.homeWeatherCache=JSON.stringify({key:'24.71,46.68',temperature:20,symbol:'fair_night',cloud:20,fetchedAt:now,forecastAt:now});window.__duas=window.__duas||hlDuaPool('isha');if(i!=null)hlDuaPool=()=>[window.__duas[i]];readPrayerData(true);app.innerHTML='';home()},[dua,city]);await page.clock.runFor(1500)};
  const look=()=>page.evaluate(()=>{const box=e=>{const r=e.getBoundingClientRect();return{l:r.left,r:r.right,t:r.top,b:r.bottom}},m=document.querySelector('.ps-moon');if(!m)return{moon:null};
   const b=box(m),moon={l:b.l-8,r:b.r+4,t:b.t-4,b:b.b+8},words=[];for(const e of document.querySelectorAll('.hl-place button,.hl-sky-body,.app-header')){const w=document.createTreeWalker(e,4);let t;while(t=w.nextNode()){if(!t.data.trim())continue;const g=document.createRange();g.selectNodeContents(t);for(const r of g.getClientRects())if(r.width>1&&r.left<moon.r&&r.right>moon.l&&r.top<moon.b&&r.bottom>moon.t)words.push(t.data.trim().slice(0,30))}}
   const cols=[...document.querySelectorAll('.hl-pc')].map(c=>{const o=box(c),s=c.querySelector('strong'),g=document.createRange();g.selectNodeContents(s);const r=g.getBoundingClientRect(),t=document.createRange();t.selectNodeContents(c.querySelector('.hl-time'));const q=t.getBoundingClientRect();return{name:s.textContent,out:Math.max(o.l-r.left,r.right-o.r),timeOut:Math.max(o.l-q.left,q.right-o.r),y:q.top}});
   return{moon,words,cols,head:document.querySelector('.hl-verse')?'verse':'now',date:document.querySelector('.hl-times-head small').textContent,wide:document.documentElement.scrollWidth-innerWidth}});
  const id=lang+' '+width;await draw(null,'الرياض');let s=await look();const total=await page.evaluate(()=>window.__duas.length);ok(id+' duas are from the Sunnah',total>=9&&await page.evaluate(()=>window.__duas.every(d=>/^(رواه|صحيح|سنن)/.test(d.source)&&!/[a-z]/.test(d.source))),total);
  ok(id+' opens at Isha with a moon',s.moon&&s.head==='now',s);if(!s.moon){await page.context().close();continue}
  ok(id+' Hijri date',s.date.includes(RAJAB[lang])&&/1448|١٤٤٨|১৪৪৮/.test(s.date)&&/20|٢٠|২০/.test(s.date)&&!/BC|July/.test(s.date),s.date);
  ok(id+' names inside their columns',s.cols.every(c=>c.out<=0),s.cols);ok(id+' times do not leave their columns',s.cols.every(c=>c.timeOut<=1),s.cols);ok(id+' times on one line',Math.max(...s.cols.map(c=>c.y))-Math.min(...s.cols.map(c=>c.y))<=1,s.cols);
  if(process.env.SHOTS&&width!==320)await page.screenshot({path:`${process.env.SHOTS}/night-${lang}-${width}.png`});
  for(let i=0;i<total;i++){await draw(i,'الرياض');s=await look();ok(id+' shows dua '+i,await page.evaluate(i=>document.querySelector('.hl-dua').textContent.includes(window.__duas[i].source),i));ok(id+' moon clear of dua '+i,!s.words.length,s.words)}
  await draw(0,'المدينة المنورة');s=await look();ok(id+' moon clear of a long city',!s.words.length,s);
  await page.clock.setFixedTime(new Date(LATE));await draw(0,'الرياض');s=await look();ok(id+' moon clear of the night verse',s.head==='verse'&&!s.words.length,s);
  if(process.env.SHOTS&&width===392)await page.screenshot({path:`${process.env.SHOTS}/late-${lang}.png`});
  await page.context().close()}};
 const all=(process.argv[2]||Object.keys(RAJAB).join()).split(',');for(let i=0;i<all.length;i+=3)await Promise.all(all.slice(i,i+3).map(one));
 ok('no page errors',!errors.length,errors);await browser.close();console.log(fail?`${fail} of ${n} failed`:`all ${n} passed`);process.exit(fail?1:0)})();
