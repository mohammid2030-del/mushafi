// Support and the daily-tasks sheet together, as a user meets them: the daily-tasks sheet opens by itself on Home
// (default settings); once the user closes it, the support button must open the support sheet.
// (support.browser.cjs and cadence.browser.cjs switch the automatic sheet off, so that it cannot race their own sheets.)
const{chromium}=require('playwright'),assert=require('node:assert/strict');(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
const p=await b.newPage({viewport:{width:393,height:851}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(()=>{localStorage.mushafiWelcomeCompleted='1'; localStorage['mushafi.whatsNew.v1'] = '{"seen":"999.0.0"}';localStorage.mushafiFirstTourPending='0';localStorage.dailyReminderConsent='0';localStorage.appLanguage='ar'});
await p.route('**/app-support.js',async route=>{const response=await route.fetch(),body=(await response.text()).replace("enabled:false,activationKey:''","enabled:true,activationKey:'qa-configured-provider'");await route.fulfill({response,body})});
await p.goto('http://127.0.0.1:8765');await p.waitForFunction(()=>!document.documentElement.classList.contains('app-booting'));
await p.evaluate(()=>{window.requestMushafiSupportPayment=()=>new Promise(()=>{});appSupportInstallShortcut()});
await p.locator('.tk-wrap.up').waitFor({timeout:15000});console.log('PASS the daily-tasks sheet opens by itself on Home');
await p.mouse.click(196,30);await p.locator('.tk-wrap').waitFor({state:'detached',timeout:5000});console.log('PASS tapping outside closes it');
await p.locator('[data-app-support]').click({timeout:5000});await p.locator('.app-support-sheet').waitFor({timeout:5000});console.log('PASS after it is closed, the support button opens the support sheet');
assert.deepEqual(errors,[]);console.log('PASS no page errors')}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
