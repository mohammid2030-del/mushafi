// The one-time «كبّر خط المصحف بإصبعين» tip (mushaf-zoom.js) is a dialog that takes the focus. Reported 2026-12-22: it
// opened 0.9 s after the Mushaf opened even while the reader was dragging the page slider, which ended the drag half
// way (the reader landed on a page in between). Expected: the tip waits while a finger or the mouse is down and comes
// once the reader has let go; the drag lands where it was let go.
const{chromium}=require('playwright'),assert=require('node:assert/strict');(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{for(const lang of['ar','en']){
const p=await b.newPage({viewport:{width:393,height:851}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(lang=>{localStorage.mushafiWelcomeCompleted='1'; localStorage['mushafi.whatsNew.v1'] = '{"seen":"999.0.0"}';localStorage.mushafiFirstTourPending='0';localStorage.dailyReminderConsent='0';localStorage.pageTurnChosen='1';localStorage.tkSettings='{"auto":false}';localStorage.appLanguage=lang},lang);
await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));
await p.evaluate(async()=>{await showPage(409);toggleControls(true)});
const range=p.locator('.rc2 .rc2-range');await range.waitFor({state:'visible'});await p.waitForFunction(()=>!document.querySelector('.rc2.rc2-arm'));
const r=await range.boundingBox();
// a slow drag towards the start of the Mushaf that spans the tip's 0.9 s and more, then let go at the right end
await p.mouse.move(r.x+r.width*.5,r.y+r.height/2);await p.mouse.down();
let tipDuring=false;for(let i=1;i<=20;i++){await p.mouse.move(r.x+r.width*.5+(r.width*.5-2)*i/20,r.y+r.height/2);await p.waitForTimeout(100);tipDuring=tipDuring||await p.evaluate(()=>!!document.querySelector('.mz-tip-bg'))}
await p.mouse.up();
assert.equal(tipDuring,false,'the zoom tip opened during the drag');
await p.waitForFunction(()=>pageNumber===1,null,{timeout:5000});
await p.locator('.mz-tip-bg').waitFor({timeout:6000});
assert.deepEqual(errors,[]);console.log('PASS',lang,'the zoom tip waited for the drag to end, the drag landed on page 1, then the tip came');await p.close()}}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
