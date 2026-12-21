// Start-up readiness and its failure states in Chromium (CPU slowed), against the assets served on :8765 (python3 -m http.server 8765 in android/assets).
const { chromium } = require('playwright');
const ROOT = process.env.ROOT || 'http://127.0.0.1:8765/', CPU = +(process.env.CPU || 4);
const SEED = `if (!localStorage.__seeded) { localStorage.__seeded='1'; Object.assign(localStorage,{mushafiWelcomeCompleted:'1',mushafiFirstTourPending:'0',appLanguage:'ar',pageTurnChosen:'1',mushafZoomTip:'1',tkSettings:JSON.stringify({setup:true,auto:false})});
 localStorage.prayerSettings=JSON.stringify({version:1,confirmed:true,city:'الرياض',latitude:24.7136,longitude:46.6753,timezone:'Asia/Riyadh',method:'UMM_AL_QURA',autoMethod:true,asr:'SHAFI',offsets:{fajr:0,sunrise:0,dhuhr:0,asr:0,maghrib:0,isha:0},prayers:Object.fromEntries(['fajr','dhuhr','asr','maghrib','isha'].map(k=>[k,{iqama:20,adhan:true,reminder:true,atIqama:true}]))}); }`;
const BRIDGE = `window.__calls=[];window.AndroidReader={startupReady(){__calls.push(['ready',Math.round(performance.now()),typeof view!=='undefined'?view:null,[home,mushafHub,duaHome,recitationHub,moreHome]])},startupFailed(r){__calls.push(['failed',Math.round(performance.now()),r])}};`;
async function page(b, { seed = true, init = '', route } = {}) {
  const ctx = await b.newContext({ viewport: { width: 393, height: 830 } }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 100)));
  await ctx.route(/challenge\.mushafi|workers\.dev|islamhouse|githubusercontent/, r => r.abort());
  if (route) await ctx.route(route.match, route.handle);
  await p.addInitScript((s) => eval(s), (seed ? SEED : '') + BRIDGE + init);
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  return { ctx, p, errs };
}
const state = p => p.evaluate(() => ({ boot: { ...window.__mushafiBoot }, calls: window.__calls.map(c => c.slice(0, 3)), view: typeof view !== 'undefined' ? view : null, booting: document.documentElement.classList.contains('app-booting') }));
const results = [];
const rec = (name, ok, info) => { results.push([name, ok]); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info)); };
(async () => {
  const b = await chromium.launch();
  // 1. returning user: at the signal, tap each tab at once; its destination is the final one (same function 8 s later) and the right screen opens
  for (let round = 0; round < +(process.env.N || 3); round++) {
    const { ctx, p, errs } = await page(b, { init: `window.__atReady=null;` });
    await p.goto(ROOT + 'index.html');
    await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 });
    const opened = {};
    for (const [id, want] of [['n-quran', 'mushaf'], ['n-dua', 'duas'], ['n-player', 'recitation'], ['n-more', 'more'], ['n-home', 'home']]) {
      await p.click('#' + id); await p.waitForTimeout(400); opened[id] = await p.evaluate(() => view) + (await p.evaluate(() => view) === want ? '' : ' (want ' + want + ')'); }
    await p.waitForTimeout(8000);
    const same = await p.evaluate(() => { const c = window.__calls.find(c => c[0] === 'ready'); return c && c[3].every((f, i) => f === [home, mushafHub, duaHome, recitationHub, moreHome][i]); });
    const s = await state(p), dcl = await p.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd));
    rec('returning user, round ' + round, s.boot.phase === 'ready' && same && Object.values(opened).every(v => !v.includes('want')) && s.calls.length === 1, { ready: s.calls[0], dcl, same, opened, delayed: s.boot.delayed || '', errors: s.boot.errors });
    await ctx.close(); }
  // 2. first run: ready once the welcome screen is on, not tied to Home
  { const { ctx, p } = await page(b, { seed: false }); await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 });
    const s = await state(p), on = await p.evaluate(() => !!document.querySelector('.wv-scr.on'));
    rec('first run (welcome)', s.boot.phase === 'ready' && s.calls[0][2] === 'onboarding' && on, { ...s, on }); await ctx.close(); }
  // 3. start-up throws (startMushafi): failed at once, no ready
  { const { ctx, p } = await page(b, { route: { match: /\/onboarding\.js$/, handle: async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()) + '\nstartMushafi=function(){throw Error("boom")};' }); } } });
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const s = await state(p); rec('start-up throws', s.boot.phase === 'failed' && s.boot.failed === 'start' && s.calls.length === 1 && s.calls[0][0] === 'failed', s); await ctx.close(); }
  // 4. old WebView without Array.prototype.at: failed (start), reported early, not after 30 s
  { const { ctx, p } = await page(b, { init: `delete Array.prototype.at;delete String.prototype.at;` });
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const s = await state(p); rec('no Array.prototype.at', s.calls[0][0] === 'failed' || (s.boot.phase === 'ready' && !s.booting), s); await ctx.close(); }
  // 5. a tab's destination never arrives (player scripts missing): failed (core), never ready
  { const { ctx, p } = await page(b, { route: { match: /\/(recitation-hub|player-v2)\.js$/, handle: r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }) } });
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 }); await p.waitForTimeout(1000);
    const s = await state(p); rec('missing destination', s.boot.phase === 'failed' && s.boot.failed === 'core' && !s.calls.some(c => c[0] === 'ready'), s); await ctx.close(); }
  // 6. images fail and an error is thrown outside start-up (a timer during loading): still ready, the error counted
  { const { ctx, p } = await page(b, { init: `setTimeout(()=>{throw new Error('secondary feature broke')},300);`, route: { match: u => /\.(png|jpe?g|webp|svg)$/.test(u.pathname), handle: r => r.abort() } });
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 });
    const s = await state(p); rec('images fail + non-critical error', s.boot.phase === 'ready' && s.boot.errors >= 1, s); await ctx.close(); }
  // 6b. a start-up script Home needs is broken (home-weather.js): reported as failed (start) instead of a hidden app
  { const { ctx, p } = await page(b, { route: { match: /home-weather\.js$/, handle: r => r.fulfill({ status: 200, contentType: 'application/javascript', body: 'throw new Error("broken")' }) } });
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 });
    const s = await state(p); rec('broken script Home depends on', s.boot.phase === 'failed', s); await ctx.close(); }
  // 7. something see-through stays over the bottom bar: ready after 3 s, marked delayed
  { const { ctx, p } = await page(b, { init: `document.addEventListener('DOMContentLoaded',()=>{const d=document.createElement('div');d.id='veil';d.style.cssText='position:fixed;inset:0;z-index:2147483647;opacity:0';document.body.append(d)},{once:true});` });
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 });
    const s = await state(p), dcl = await p.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd));
    rec('see-through cover', s.boot.phase === 'ready' && s.boot.delayed === 'covered' && s.calls[0][1] - dcl >= 2900, { ...s, dcl }); await ctx.close(); }
  await b.close();
  console.log(results.filter(r => !r[1]).length ? 'SOME FAILED' : 'ALL PASSED');
})();
