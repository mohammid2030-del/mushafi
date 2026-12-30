// Icon animations on the compositor: every twinkling star and the fajr rays are drawn in their own box (hxFx in
// home-layout.js), so their animation runs on the compositor instead of restyling and laying out the page each frame.
// Runs against the app served on localhost:8765. Checks that:
//  - every star path the drawings use has a box in HX_FX_BOX, and the box is the path's real bounding box;
//  - the rays group of the fajr icon has its box in HX_FX_RAYS, matching its bounding box;
//  - on the index, azkar, player and More screens no infinite animation runs on an element inside an SVG,
//    and the boxed stars and rays still animate (nothing was stopped to save the cost);
//  - the boxed drawings are hidden from screen readers, as the icons they belong to add nothing to read;
//  - with reduced motion they do not animate;
//  - opening and leaving More many times keeps no old box alive and does not add nodes or listeners.
// Old elements are held only through WeakRef, so the test itself keeps nothing alive.
const{chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const ASSETS=path.join(__dirname,'../../assets');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const seed=day=>{if(sessionStorage.qaSeeded)return;sessionStorage.qaSeeded='1';Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',dailyReminderConsent:'0',appLanguage:'ar',pageTurnChosen:'1',mushafZoomTip:'1'});localStorage.tkState=JSON.stringify({day,done:{},sebha:0,seen:[],shown:true,celebrated:false});localStorage.prayerSettings=JSON.stringify({version:1,confirmed:true,city:'الرياض',latitude:24.7136,longitude:46.6753,timezone:'Asia/Riyadh',method:'UMM_AL_QURA',autoMethod:true,asr:'SHAFI',offsets:{fajr:0,sunrise:0,dhuhr:0,asr:0,maghrib:0,isha:0},prayers:Object.fromEntries(['fajr','dhuhr','asr','maghrib','isha'].map(k=>[k,{iqama:20,adhan:true,reminder:true,atIqama:true}]))})};

// Every star path and rays group written in the app's scripts.
const src=fs.readdirSync(ASSETS).filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(path.join(ASSETS,f),'utf8')).join('\n');
const stars=[...new Set([...src.matchAll(/<path class="hx-star" d="(M[^"$]+)"/g)].map(m=>m[1]))];
const rays=[...new Set([...src.matchAll(/<g class="hx-rays hx-ln"[^>]*><path d="(M[^"$]+)"/g)].map(m=>m[1]))];
assert.equal([...src.matchAll(/hx-star/g)].length-[...src.matchAll(/<path class="hx-star" d="M/g)].length,3,'every hx-star in the scripts is a <path class="hx-star" d=…> the box table can match (3 other mentions: the hxFx regex and two class names)');

const open=async(b,reduce)=>{const p=await b.newPage({viewport:{width:393,height:851},reducedMotion:reduce?'reduce':'no-preference'});
  await p.addInitScript(seed,today());await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
  await p.goto('http://localhost:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'),null,{timeout:120000});await p.waitForTimeout(1500);return p};
// Running infinite animations on the screen: on SVG elements, and on the boxes.
const anims=p=>p.evaluate(()=>{const r={svg:[],fx:0,fxRunning:0};for(const a of document.getAnimations()){const t=a.effect&&a.effect.target;if(!t||!t.isConnected||a.effect.getTiming().iterations!==Infinity)continue;
  if(t instanceof SVGElement&&!(t instanceof SVGSVGElement))r.svg.push(a.animationName+' '+t.getAttribute('class'));else if(t.localName==='hx-fx'){r.fx++;if(a.playState==='running')r.fxRunning++}}return r});

(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
const p=await open(b,false);

// The box tables against the drawings.
const boxes=await p.evaluate(([stars,rays])=>{const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 44 44');s.style.cssText='position:fixed;left:0;top:0;width:44px;height:44px;visibility:hidden';document.body.append(s);
  const bb=d=>{const e=document.createElementNS(ns,'path');e.setAttribute('d',d);s.append(e);const b=e.getBBox();e.remove();return[b.x,b.y,b.width,b.height]};
  const r={stars:stars.map(d=>[d,bb(d),HX_FX_BOX[d]||null]),rays:rays.map(d=>[d,bb(d),HX_FX_RAYS[d]||null]),extraStars:Object.keys(HX_FX_BOX).filter(d=>!stars.includes(d)),extraRays:Object.keys(HX_FX_RAYS).filter(d=>!rays.includes(d)),on:hxFxOn};s.remove();return r},[stars,rays]);
assert(boxes.on,'the boxed drawing is on outside iOS');
assert(stars.length>=10&&rays.length>=1,`the scripts' stars and rays were found (${stars.length} stars, ${rays.length} rays)`);
for(const[d,real,box]of[...boxes.stars,...boxes.rays]){assert(box,`a box is listed for ${d}`);real.forEach((v,i)=>assert(Math.abs(v-box[i])<0.01,`the box of ${d} is its bounding box (${box.slice(0,4)} vs ${real.map(v=>+v.toFixed(3))})`))}
assert.deepEqual(boxes.extraStars,[],'no star box is listed for a path no drawing uses');assert.deepEqual(boxes.extraRays,[],'no rays box is listed for a group no drawing uses');
console.log(`PASS ${stars.length} star boxes and ${rays.length} rays box match their drawings`);

// The screens with animated icons: nothing animates inside an SVG; the boxes animate.
for(const[name,go,min]of[['index','(typeof mushafHub==="function"?mushafHub:openQuran)()',1],['azkar','duaHome()',1],['player','recitationHub()',1],['more','moreHome()',2]]){
  await p.evaluate(go);await p.waitForTimeout(1500);const a=await anims(p);
  assert.deepEqual(a.svg,[],`${name}: no infinite animation runs on an element inside an SVG`);
  assert(a.fx>=min&&a.fxRunning===a.fx,`${name}: the boxed stars and rays animate (${a.fxRunning}/${a.fx} running)`);
  assert.equal(await p.evaluate(()=>[...document.querySelectorAll('hx-fx>svg')].filter(s=>s.getAttribute('aria-hidden')!=='true').length),0,`${name}: the boxed drawings are hidden from screen readers`);
  console.log(`PASS ${name}: ${a.fx} boxed icon parts animate, none inside an SVG, all hidden from screen readers`)}

// Leaving and opening More again keeps no old box and adds nothing.
const cdp=await p.context().newCDPSession(p);
const gc=async()=>{for(let i=0;i<3;i++){await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(100)}};
const counts=async()=>{await p.waitForTimeout(1500);await gc();const c=await cdp.send('Memory.getDOMCounters');return{nodes:c.nodes,listeners:c.jsEventListeners,fx:await p.evaluate(()=>document.querySelectorAll('hx-fx').length)}};
await p.evaluate(()=>moreHome());await p.waitForTimeout(800);
await p.evaluate(()=>{window.qaRefs=[...document.querySelectorAll('#app hx-fx')].map(e=>new WeakRef(e))});
for(let i=0;i<20;i++){await p.evaluate(i=>i%2?moreHome():home(),i);await p.waitForTimeout(80)}
await p.evaluate(()=>moreHome());const warm=await counts();
for(let i=0;i<100;i++){await p.evaluate(i=>i%2?moreHome():home(),i);await p.waitForTimeout(60)}
await p.evaluate(()=>moreHome());const after=await counts();
assert(await p.evaluate(()=>window.qaRefs.length>0&&window.qaRefs.every(r=>!r.deref())),'the boxes of the first More are freed');
assert.equal(after.fx,warm.fx,`More keeps the same number of boxes (${warm.fx} -> ${after.fx})`);
assert(after.nodes-warm.nodes<60,`100 visits do not add nodes (${warm.nodes} -> ${after.nodes})`);assert(after.listeners<=warm.listeners,`100 visits do not add listeners (${warm.listeners} -> ${after.listeners})`);
console.log(`PASS 100 More/Home visits: old boxes freed; boxes ${warm.fx} -> ${after.fx}, nodes ${warm.nodes} -> ${after.nodes}, listeners ${warm.listeners} -> ${after.listeners}`);
await p.close();

// Reduced motion: the boxes do not animate.
const r=await open(b,true);
for(const go of['moreHome()','recitationHub()']){await r.evaluate(go);await r.waitForTimeout(1200);const a=await anims(r);
  assert.equal(a.fx+a.svg.length,0,`with reduced motion nothing twinkles or turns after ${go}`)}
assert(await r.evaluate(()=>document.querySelectorAll('#app hx-fx').length>0),'the boxed drawing is there with reduced motion too');
console.log('PASS reduced motion: the stars and rays are drawn and do not animate');
await r.close();

// Fallback: where foreignObject is missing the icons keep the old drawing, the stars and rays animating inside the SVG.
const f=await b.newPage({viewport:{width:393,height:851}});await f.addInitScript(()=>{delete window.SVGForeignObjectElement});await f.addInitScript(seed,today());
await f.route(/^https?:\/\/(?!localhost)/,x=>x.abort());await f.goto('http://localhost:8765');await f.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'),null,{timeout:120000});
await f.evaluate('moreHome()');await f.waitForTimeout(1200);const fa=await anims(f);
assert.equal(await f.evaluate(()=>document.querySelectorAll('hx-fx').length),0,'without foreignObject no box is drawn');
assert(fa.svg.length>=2,`without foreignObject the stars and rays still animate in the old drawing (${fa.svg.length})`);
console.log(`PASS fallback: without foreignObject More keeps the old drawing, ${fa.svg.length} parts animating`);
}finally{await b.close()}})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
