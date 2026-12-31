// The top of Home stays readable in every part of the day, in every weather, light and dark: the contrast of each text
// with the pixels really behind it. Usage: node sky-contrast.browser.cjs [phases]
// with the app served at BASE (default http://127.0.0.1:8765). SHOT=dir keeps the pictures; ALL=1 prints every value.
const {chromium}=require('playwright'),fs=require('fs');
const BASE=process.env.BASE||'http://127.0.0.1:8765',SHOT=process.env.SHOT;
// Riyadh, 31 December: Fajr 5:13, sunrise 6:36, Asr 2:54, Maghrib 5:14, Isha 6:44
const PHASES={dawn:'05:40',day:'10:00',afternoon:'15:30',dusk1:'16:51',dusk2:'17:12',dusk3:'17:20',dusk4:'17:28',night:'19:30'};
const WX=['clear','fair','partly','cloudy','fog','dust','duststorm','drythunder','lightrain','rain','heavyrain','thunder','snow'];
const KNOWN={mushafiWelcomeCompleted:'1',mushafiWelcomeVersion:'99',mushafiFirstTourPending:'0',mushafiDevIntroSeen:'1',appLanguage:'ar','mushafi.whatsNew.v1':'{"seen":"999.0.0"}'};
const want=process.argv[2]?process.argv[2].split(','):Object.keys(PHASES),wxs=process.argv[3]?process.argv[3].split(','):WX;
(async()=>{let bad=0;const b=await chromium.launch(),dec=await b.newPage();
 const runs=[];for(const ph of want)for(const dark of [false,true])runs.push([ph,dark]);
 const one=async([ph,dark])=>{
  const c=await b.newContext({viewport:{width:393,height:851},colorScheme:dark?'dark':'light',timezoneId:'Asia/Riyadh',reducedMotion:'reduce'}),p=await c.newPage();
  await p.clock.install({time:new Date(`2026-12-31T${PHASES[ph]}:00+03:00`)});
  await p.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  await p.addInitScript(([s,d])=>{Object.assign(localStorage,s,{themeMode:d?'dark':'light'})},[KNOWN,dark]);
  await p.goto(BASE+'/index.html');await p.waitForFunction(()=>typeof hlSkyMarkup==='function'&&typeof tkOpen==='function'&&chapters.length===114&&!document.documentElement.classList.contains('app-booting'),null,{timeout:20000});
  await p.addStyleTag({content:'.hl-wx .ps-rain,.tk-wrap,.ac-wrap,.rate-overlay{display:none!important}*,*::before,*::after{animation:none!important;transition:none!important}'});await p.waitForTimeout(1600);
  await p.evaluate(d=>{document.body.classList.toggle('dark',d);const s=copyPrayerSettings();Object.assign(s,{latitude:24.7136,longitude:46.6753,city:'الرياض',timezone:'Asia/Riyadh',confirmed:true});try{savePrayerConfig(s)}catch(e){}
   const now=Date.now();localStorage.homeWeatherCache=JSON.stringify({key:homeWeatherLocation()?.key,temperature:19,symbol:'cloudy',cloud:90,fetchedAt:now,forecastAt:now})},dark);
  let first=1;for(const wx of [wxs[0],...wxs]){ // the first one twice: its words are still rising the first time
   await p.evaluate(w=>{window.hlWeatherPreview=w;app.replaceChildren();home();scrollTo(0,0);hlDuskApply(app);document.querySelectorAll('.hl-wait').forEach(e=>e.classList.remove('hl-wait'))},wx);await p.waitForTimeout(120);
   if(first){first=0;continue}
   const items=await p.evaluate(()=>{const out=[],seen=new Set();const add=e=>{if(seen.has(e)||e.closest('svg'))return;seen.add(e);const g=document.createRange();g.selectNodeContents(e);const r=g.getBoundingClientRect();if(!r.width||!r.height||r.bottom>innerHeight)return;let o=1;for(let a=e;a&&a!==document.body;a=a.parentElement)o*=+getComputedStyle(a).opacity;const s=getComputedStyle(e);out.push({n:(e.className&&typeof e.className==='string'?e.className.split(' ')[0]:e.tagName)+':'+e.textContent.trim().slice(0,14),past:!!e.closest('.past'),big:parseFloat(s.fontSize)>=22||parseFloat(s.fontSize)>=17&&+s.fontWeight>=700,c:s.color,o,r:[r.left,r.top,r.width,r.height]})};
    const w=document.createTreeWalker(document.body,4);for(let n;n=w.nextNode();){const e=n.parentElement;if(n.data.trim()&&e.closest('.app-header,.hl-sky')&&!e.closest('script,style'))add(e)}
    return {sky:document.querySelector('.hl-sky').className,items:out}});
   if(SHOT)await p.screenshot({path:`${SHOT}/${ph}-${wx}${dark?'-dark':''}.png`});
   const st=await p.addStyleTag({content:'.app-header *,.hl-sky *{-webkit-text-fill-color:transparent!important;text-shadow:none!important}'});const png=(await p.screenshot()).toString('base64');await st.evaluate(e=>e.remove());
   const res=await dec.evaluate(async([png,items])=>{const im=new Image;im.src='data:image/png;base64,'+png;await im.decode();const k=document.createElement('canvas');k.width=im.width;k.height=im.height;const x=k.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);
    const lin=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4},L=c=>.2126*lin(c[0])+.7152*lin(c[1])+.0722*lin(c[2]);
    return items.map(i=>{const [l,t,w,h]=i.r.map(Math.round);const d=x.getImageData(Math.max(0,l),Math.max(0,t),Math.max(1,w),Math.max(1,h)).data;const m=i.c.match(/[\d.]+/g).map(Number);let f=m.slice(0,3),a=(m[3]??1)*i.o;if(/^color\(srgb/.test(i.c))f=f.map(v=>v*255);
     const v=[];for(let q=0;q<d.length;q+=4*7){const bg=[d[q],d[q+1],d[q+2]],fg=bg.map((y,j)=>y*(1-a)+f[j]*a);const A=L(bg),B=L(fg);v.push((Math.max(A,B)+.05)/(Math.min(A,B)+.05))}v.sort((a,b)=>a-b);return {...i,k:v[Math.floor(v.length*.15)]}})},[png,items.items]);
   const min=i=>i.past?2.6:i.big?3:4;const low=res.filter(i=>i.k<min(i));if(low.length)bad++;
   console.log((low.length?'FAIL ':'ok   ')+`${ph} ${wx} ${dark?'dark':'light'}`+(process.env.ALL?' '+res.map(i=>i.n+' '+i.k.toFixed(1)).join(' | '):low.length?' '+low.map(i=>i.n+' '+i.k.toFixed(1)).join(' | '):''))}
  await c.close()};
 let q=runs.slice();await Promise.all([0,1,2,3].map(async()=>{for(let r;r=q.shift();)await one(r)}));
 await b.close();console.log(bad?bad+' FAILED':'ALL OK');process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
