// Memory and lifecycle: what a screen leaves behind must be freed once it is gone, and Home's reveal must keep working.
// Runs against the app served on localhost:8765. Each check holds the old elements only through WeakRef, so the test
// itself keeps nothing alive; garbage is collected through DevTools before each count.
const{chromium}=require('playwright'),assert=require('node:assert/strict');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
const p=await b.newPage({viewport:{width:393,height:851}});
await p.addInitScript(day=>{if(sessionStorage.qaSeeded)return;sessionStorage.qaSeeded='1';Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',dailyReminderConsent:'0',appLanguage:'ar',pageTurnChosen:'1',mushafZoomTip:'1'});localStorage.tkState=JSON.stringify({day,done:{},sebha:0,seen:[],shown:true,celebrated:false});localStorage.prayerSettings=JSON.stringify({version:1,confirmed:true,city:'الرياض',latitude:24.7136,longitude:46.6753,timezone:'Asia/Riyadh',method:'UMM_AL_QURA',autoMethod:true,asr:'SHAFI',offsets:{fajr:0,sunrise:0,dhuhr:0,asr:0,maghrib:0,isha:0},prayers:Object.fromEntries(['fajr','dhuhr','asr','maghrib','isha'].map(k=>[k,{iqama:20,adhan:true,reminder:true,atIqama:true}]))})},today());
await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
await p.goto('http://localhost:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'),null,{timeout:120000});await p.evaluate(()=>surahReady);await p.waitForTimeout(1500);
const cdp=await p.context().newCDPSession(p);
const gc=async()=>{for(let i=0;i<3;i++){await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(100)}};
// Counting waits 2.5 s: a revealed block's ring and counter tween (0.6 s delay + 1.2 s) briefly keeps the Home it belongs to.
const counts=async()=>{await p.waitForTimeout(2500);await gc();const c=await cdp.send('Memory.getDOMCounters');return{nodes:c.nodes,listeners:c.jsEventListeners}};
const freed=async()=>{await p.waitForTimeout(2500);await gc();return p.evaluate(()=>window.qaRefs.map(r=>!r.deref()))};
const keep=sel=>p.evaluate(sel=>{const e=document.querySelector(sel);if(!e)throw Error('missing '+sel);(window.qaRefs=window.qaRefs||[]).push(new WeakRef(e))},sel);

// Home reveal: blocks below the screen wait, and all have come in once scrolled through; again after leaving and coming back.
const reveal=async()=>{await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(900);
  const top=await p.evaluate(()=>{const a=[...document.querySelectorAll('#app .hx-rv')];return{all:a.length,shown:a.filter(e=>e.classList.contains('hx-in')).length}});
  assert(top.all>3,'Home has reveal blocks');assert(top.shown<top.all,`blocks below the screen wait to be revealed (${top.shown}/${top.all} at the top)`);
  for(let y=0;y<=await p.evaluate(()=>document.documentElement.scrollHeight);y+=300){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(120)}
  await p.waitForTimeout(500);assert.equal(await p.evaluate(()=>document.querySelectorAll('#app .hx-rv:not(.hx-in)').length),0,'every block is revealed after scrolling through Home')};
await p.evaluate(()=>home());await p.waitForTimeout(800);await reveal();
await p.evaluate(()=>duaHome());await p.waitForTimeout(600);await p.evaluate(()=>home());await p.waitForTimeout(800);await reveal();
console.log('PASS Home reveal works on first visit and after navigating away and back');

// Home visits: an old Home is freed after the next one, and visits do not add up.
await keep('#app .hx-read');
for(let i=0;i<20;i++){await p.evaluate(i=>i%2?home():duaHome(),i);await p.waitForTimeout(80)}
await p.evaluate(()=>home());await p.waitForTimeout(800);const warm=await counts();
for(let i=0;i<60;i++){await p.evaluate(()=>home());await p.waitForTimeout(80)}
await p.waitForTimeout(800);const after=await counts();
assert.deepEqual(await freed(),[true],'the first Home is freed');
assert(after.nodes-warm.nodes<60,`Home visits do not add nodes (${warm.nodes} -> ${after.nodes})`);assert(after.listeners<=warm.listeners,`Home visits do not add listeners (${warm.listeners} -> ${after.listeners})`);
console.log(`PASS 60 Home visits keep nodes ${warm.nodes} -> ${after.nodes} and listeners ${warm.listeners} -> ${after.listeners}`);

// Leaving Home straight for the reader, with no scroll on the way, must not keep the old Home.
// From the top of Home, so that opening the reader fires no scroll event that would have emptied a list of blocks anyway.
await p.evaluate(()=>{scrollTo(0,0);home()});await p.waitForTimeout(1500);assert.equal(await p.evaluate(()=>scrollY),0);
await p.evaluate(()=>{window.qaRefs=[]});await keep('#app .hx-read');await p.evaluate(()=>showPage(40));await p.waitForTimeout(1500);
assert.deepEqual(await freed(),[true],'Home is freed after going straight to the reader');console.log('PASS Home is freed after going straight to the reader');

// Sheets: a closed sheet is freed, and opening and closing again does not add up.
const cycle=async(open,n)=>{for(let i=0;i<n;i++){await p.evaluate(open);await p.waitForTimeout(250);await p.keyboard.press('Escape');await p.waitForTimeout(250);await p.evaluate(()=>{if(document.querySelector('.feature-sheet'))closeFeatureSheet()});await p.waitForTimeout(150)}};
for(const[name,open]of[['tafsir','showTafsir(mushafPages[pageNumber].keys[0])'],['reading settings','showReadingSettings()']]){
  await p.evaluate(()=>{window.qaRefs=[]});await p.evaluate(open);await p.waitForTimeout(400);await keep('.feature-sheet');
  await p.keyboard.press('Escape');await p.waitForTimeout(300);await p.evaluate(()=>{if(document.querySelector('.feature-sheet'))closeFeatureSheet()});
  await cycle(open,5);const w=await counts();await cycle(open,20);const a=await counts();
  assert.deepEqual(await freed(),[true],`a closed ${name} sheet is freed`);
  assert(a.nodes-w.nodes<60,`${name} x20 does not add nodes (${w.nodes} -> ${a.nodes})`);assert(a.listeners<=w.listeners,`${name} x20 does not add listeners (${w.listeners} -> ${a.listeners})`);
  console.log(`PASS ${name}: closed sheet freed; 20 more opens keep nodes ${w.nodes} -> ${a.nodes}, listeners ${w.listeners} -> ${a.listeners}`)}

// Focus still goes into a sheet and back to the button that opened it.
await p.evaluate(()=>prayerHome());await p.waitForTimeout(1500);
await p.evaluate(()=>[...document.querySelectorAll('[onclick="openMuezzinSheet()"]')].find(e=>e.getClientRects().length).focus());
await p.keyboard.press('Enter');await p.waitForTimeout(800);assert(await p.evaluate(()=>!!document.activeElement.closest('[role=dialog][aria-modal=true]')),'focus moves into the sheet');
await p.keyboard.press('Escape');await p.waitForTimeout(800);assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('onclick')),'openMuezzinSheet()','focus returns to the opening button');
assert.equal(await p.evaluate(()=>document.querySelectorAll('[inert]').length),0,'no element is left inert');
console.log('PASS focus moves into a sheet and returns to its button; nothing left inert');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
