// The phone's clock over Home: light over a dark sky in the light theme, back to the theme's own below the sky, on other
// screens and under a sheet. Usage: node status-ink.browser.cjs with the app served at BASE (default 127.0.0.1:8765).
const {chromium}=require('playwright');const BASE=process.env.BASE||'http://127.0.0.1:8765';let bad=0;const ok=(n,g,x)=>{if(!g)bad++;console.log((g?'ok   ':'FAIL ')+n+(g?'':' '+JSON.stringify(x)))};
(async()=>{const b=await chromium.launch();
 for(const [t,want] of [['19:30',true],['16:51',true],['05:40',true],['10:00',false]]){const p=await(await b.newContext({viewport:{width:393,height:851},timezoneId:'Asia/Riyadh',reducedMotion:'reduce'})).newPage(),er=[];p.on('pageerror',e=>er.push(e.message));
  await p.clock.install({time:new Date(`2026-12-31T${t}:00+03:00`)});
  await p.addInitScript(()=>{Object.assign(localStorage,{appLanguage:'ar',themeMode:'light',mushafiWelcomeCompleted:'1','mushafi.whatsNew.v1':'{"seen":"999.0.0"}',mushafiFirstTourPending:'0',tkSettings:'{"auto":false}'});window.__ink=[];
   window.AndroidReader={setStatusInk:v=>__ink.push(v),prayerSnapshot:()=>JSON.stringify(browserPrayerSnapshot({...defaultPrayerSettings(),confirmed:true,city:'الرياض',latitude:24.7136,longitude:46.6753,timezone:'Asia/Riyadh'}))}});
  await p.goto(BASE+'/index.html');await p.waitForFunction(()=>document.querySelector('.hl-sky-times')&&!document.documentElement.classList.contains('app-booting'));const now=async()=>{await p.waitForTimeout(1300);return p.evaluate(()=>__ink.at(-1)??false)};
  await p.addStyleTag({content:'.ac-wrap,.rate-overlay{display:none!important}'});
  ok(t+' at the top',await now()===want,await p.evaluate(()=>__ink));await p.evaluate(()=>scrollTo(0,900));ok(t+' below the sky',await now()===false);await p.evaluate(()=>scrollTo(0,0));ok(t+' back at the top',await now()===want);
  await p.evaluate(()=>{const e=document.createElement('div');e.id='zz';e.style.cssText='position:fixed;inset:0;z-index:99999;background:#fff';document.body.append(e)});ok(t+' under a full sheet',await now()===false);await p.evaluate(()=>zz.remove());ok(t+' sheet closed',await now()===want);
  await p.evaluate(()=>moreHome());ok(t+' another screen',await now()===false);await p.evaluate(()=>home());ok(t+' Home again',await now()===want);ok(t+' no page errors',!er.length,er);await p.context().close()}
 await b.close();console.log(bad?bad+' FAILED':'ALL OK');process.exit(bad?1:0)})();
