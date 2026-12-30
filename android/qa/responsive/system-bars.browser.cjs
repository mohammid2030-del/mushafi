// Run: serve android/assets on 127.0.0.1:8765, then NODE_PATH=$(npm root -g) node android/qa/responsive/system-bars.browser.cjs <shots-dir>
// System-bar insets check: 3-button nav (48px) on tablets, gesture bar on phones, landscape phones.
const {chromium}=require('playwright');const OUT=process.argv[2]||'.';
const DEV=[['tab-3btn-land',1280,800,24,48],['tab-3btn-port',800,1280,24,48],['ultra-tab-land',1480,924,24,48],['phone-land-gesture',915,412,0,16],['phone-port-3btn',384,824,32,48],['phone-land-small',740,360,0,16]];
const REACH=`(([sel,T,B])=>{const e=[...document.querySelectorAll(sel)].find(x=>x.offsetParent||getComputedStyle(x).position==='fixed');if(!e)return {sel,missing:true};const r=e.getBoundingClientRect();
 let sc=null;for(let a=e.parentElement;a;a=a.parentElement){const s=getComputedStyle(a);if(/(auto|scroll)/.test(s.overflowY)&&a.scrollHeight>a.clientHeight+2){sc=a;break}}
 const ok=r.top>=T-1&&r.bottom<=innerHeight-B+1;return {sel,top:Math.round(r.top),bottom:Math.round(r.bottom),limit:innerHeight-B,ok,scrollable:!!sc}})`;
const R=(p,a)=>p.evaluate(REACH+"("+JSON.stringify(a)+")");
(async()=>{const b=await chromium.launch();let fail=0;const log=(dev,name,r)=>{const good=r.ok||(r.scrollable&&!r.missing);if(!good)fail++;console.log((good?'PASS ':'FAIL ')+dev.padEnd(19)+name.padEnd(16)+JSON.stringify(r))};
for(const [dev,w,h,T,B] of DEV){
 const setIns=async p=>{await p.waitForFunction(()=>typeof window.onMushafiWindowInsets==='function',null,{timeout:30000});await p.evaluate(([t,b])=>window.onMushafiWindowInsets({top:t,bottom:b,density:1}),[T,B])};
 // welcome
 {const c=await b.newContext({viewport:{width:w,height:h},timezoneId:'Asia/Riyadh',reducedMotion:'reduce',hasTouch:true});const p=await c.newPage();await p.goto('http://127.0.0.1:8765');
  await setIns(p);await p.locator('#wv2 .wv-scr.on[data-s="lang"]').waitFor({state:'visible',timeout:30000});await p.waitForTimeout(1200);
  log(dev,'welcome-lang',await R(p,['#wv2 .wv-scr.on [data-act="lang-next"]',T,B]));await p.screenshot({path:`${OUT}/${dev}__lang.png`});
  await p.locator('#wv2 [data-act="lang-next"]').click();await p.waitForTimeout(900);
  for(let i=1;i<=8;i++){if(!(await p.locator('#wv2 .wv-scr.on[data-s="intro"]').count()))break;log(dev,'welcome-intro'+i,await R(p,['#wv2 .wv-scr.on [data-act="next"]',T,B]));if(i===1)await p.screenshot({path:`${OUT}/${dev}__intro1.png`});await p.locator('#wv2 .wv-scr.on [data-act="next"]').first().click({force:true});await p.waitForTimeout(900)}
  const r=await R(p,['#wv2 .wv-scr.on .wv-btn',T,B]);log(dev,'welcome-setup',r);await p.screenshot({path:`${OUT}/${dev}__setup.png`});await c.close()}
 // app
 {const c=await b.newContext({viewport:{width:w,height:h},timezoneId:'Asia/Riyadh',reducedMotion:'no-preference',hasTouch:true});const p=await c.newPage();
  await p.addInitScript(()=>{localStorage.mushafiWelcomeCompleted='1'; localStorage['mushafi.whatsNew.v1'] = '{"seen":"999.0.0"}';localStorage.mushafiFirstTourPending='0';localStorage.dailyReminderConsent='0';localStorage.appLanguage='ar';window.AndroidReader={openEhsanDonation(){},ehsanConsumeReturnKind(){return ''}}});
  await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));await setIns(p);await p.waitForTimeout(1500);
  await p.evaluate(()=>{document.querySelectorAll('.tk-ov,.ht2-root,.feature-sheet,.mtc-bg').forEach(e=>e.remove());home()});await p.waitForTimeout(800);
  log(dev,'nav',await R(p,['body>nav',T,B]));await p.screenshot({path:`${OUT}/${dev}__home.png`});
  await p.evaluate(()=>window.showPageTurnChooser());await p.waitForTimeout(900);
  log(dev,'turn-chooser',await R(p,['.mtc-cta',T,B]));log(dev,'turn-top',await R(p,['.mtc-hd h2',T,0]));await p.screenshot({path:`${OUT}/${dev}__chooser.png`});
  await p.evaluate(()=>document.querySelectorAll('.mtc-bg').forEach(e=>e.remove()));
  await p.evaluate(()=>{home();ehsanReturned('back')});await p.waitForTimeout(900);log(dev,'ehsan-sheet',await R(p,['.ehsan-thanks button',T,B]));await p.screenshot({path:`${OUT}/${dev}__ehsan.png`});
  await p.evaluate(()=>document.querySelectorAll('.ehsan-thanks').forEach(e=>e.remove()));
  try{await p.evaluate(()=>{localStorage.removeItem('mushafiDailyTasks');window.tkOpen()});await p.waitForTimeout(1200);log(dev,'tasks-sheet',await R(p,['.tk-act [data-save], .tk-ov button.p',T,B]));await p.screenshot({path:`${OUT}/${dev}__tasks.png`})}catch(e){console.log('tasks err',e.message.slice(0,120))}
  await c.close()}}
console.log(fail?`${fail} FAIL`:'ALL PASS');await b.close();process.exit(fail?1:0)})();
