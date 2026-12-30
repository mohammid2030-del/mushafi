// The reader's page slider, right-to-left like the Mushaf: the right end is the first page, the left end the last.
// It now checks the slider people see, .rc2-range in the reader controls (reader-ui.js; in a khatma its bounds are the
// ward's, khatma-ui.js). The earlier .reader-range sits in the old .reader-controls, which reader-ui.css hides for
// good (visibility:hidden!important), so a check on it no longer checked anything a reader can touch.
// Same checks as before: direction, bounds (whole Mushaf and a khatma ward), a preview that does not navigate, a drag
// to each end landing on the right page, and the slider agreeing with the page afterwards, in Arabic and English,
// light and dark.
const{chromium}=require('playwright'),assert=require('node:assert/strict');(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{for(const lang of['ar','en'])for(const mode of['light','dark']){
const p=await b.newPage({viewport:{width:393,height:851},reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(({lang,mode})=>{localStorage.mushafiWelcomeCompleted='1'; localStorage['mushafi.whatsNew.v1'] = '{"seen":"999.0.0"}';localStorage.mushafiFirstTourPending='0';localStorage.pageTurnChosen='1';localStorage.mushafZoomTip='1';/* one-time sheets (page-turn chooser, zoom tip) open by themselves on the first Mushaf visits and take focus, which ends a slider drag early: this test is about the slider */localStorage.tkSettings='{"auto":false}';localStorage.appLanguage=lang;localStorage.themeMode=mode;const day=new Date().toLocaleDateString('en-CA');localStorage.khatmaPlan=JSON.stringify({version:1,id:'slider-check',startDay:day,days:30,dailyPages:null,reminder:'off',position:409,wardIndex:20,read:{}})},{lang,mode});
await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));
/* the controls are drawn again once a page has finished showing (reader-ui.js), so wait for that before measuring them */const controls=async()=>{await p.waitForTimeout(400);await p.evaluate(()=>toggleControls(true));const r=p.locator('.rc2 .rc2-range');await r.waitFor({state:'visible'});await p.waitForFunction(()=>!document.querySelector('.rc2.rc2-arm'));return r};const box=async r=>{for(let i=0;i<10;i++){const x=await r.boundingBox();if(x)return x;await p.waitForTimeout(100)}throw Error('slider not on screen')};
const agrees=()=>p.waitForFunction(()=>{const r=document.querySelector('.rc2 .rc2-range');return r&&+r.value===pageNumber});
for(const khatma of[false,true]){
await p.evaluate(async khatma=>{if(khatma)await openKhatmaReading();else{khatmaReading=false;await showPage(409)}},khatma);
let range=await controls();
assert.equal(await range.evaluate(e=>getComputedStyle(e).direction),'rtl');
const bounds=await range.evaluate(e=>({min:+e.min,max:+e.max}));
if(khatma){assert.equal(bounds.min,404);assert.equal(bounds.max,423)}else{assert.equal(bounds.min,1);assert.equal(bounds.max,604)}
const before=await p.evaluate(()=>pageNumber);
const preview=await range.evaluate((e,bounds)=>{const out=[];for(const n of[bounds.min,bounds.max]){e.value=String(n);e.dispatchEvent(new Event('input',{bubbles:true}));const bubble=e.parentElement.querySelector('.rc2-bubble');out.push({n,v:parseFloat(e.style.getPropertyValue('--v')),shown:!bubble.hidden,text:bubble.textContent})}return out},bounds);
assert.equal(preview[0].v,0,'first page at the start of the track');assert.equal(preview[1].v,100,'last page at the end of the track');
for(const x of preview){assert.equal(x.shown,true,'preview bubble shown');assert.match(x.text.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)),new RegExp('\\b'+x.n+'\\b'),'preview names page '+x.n)}
assert.equal(await p.evaluate(()=>pageNumber),before,'preview must not navigate');
await p.evaluate(()=>toggleControls(false));range=await controls();
let r=await box(range);await p.mouse.move(r.x+r.width*.5,r.y+r.height/2);await p.mouse.down();await p.mouse.move(r.x+r.width-2,r.y+r.height/2,{steps:6});await p.mouse.up();
await p.waitForFunction(min=>pageNumber===min,bounds.min);range=await controls();await agrees();
r=await box(range);await p.mouse.move(r.x+r.width*.5,r.y+r.height/2);await p.mouse.down();await p.mouse.move(r.x+2,r.y+r.height/2,{steps:6});await p.mouse.up();
await p.waitForFunction(max=>pageNumber===max,bounds.max);await controls();await agrees();
await p.evaluate(()=>toggleControls(false));
console.log('PASS',lang,mode,khatma?'khatma':'mushaf','right=min, left=max, preview without navigating, bounds intact')}
assert.deepEqual(errors,[]);await p.close()}}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
