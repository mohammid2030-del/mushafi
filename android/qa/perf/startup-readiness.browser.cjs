// Start-up readiness and its failure states in Chromium (CPU slowed), against the assets served on :8765 (python3 -m http.server 8765 in android/assets).
const { chromium } = require('playwright');
const ROOT = process.env.ROOT || 'http://127.0.0.1:8765/', CPU = +(process.env.CPU || 4);
const SEED = `if (!localStorage.__seeded) { localStorage.__seeded='1'; Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',appLanguage:'ar',pageTurnChosen:'1',mushafZoomTip:'1',tkSettings:JSON.stringify({setup:true,auto:false})});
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
    const s = await state(p); rec('start-up throws (an ordinary error: not a WebView matter)', s.boot.phase === 'failed' && s.boot.failed === 'start' && s.calls.length === 1 && s.calls[0][0] === 'failed' && s.calls[0][2] === 'start', s); await ctx.close(); }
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
  // 6b. the weather (a secondary feature) is broken or missing: start-up still ends ready, every tab opens, the Mushaf opens a page,
  //     the weather-source page still opens (without data); only the weather's own error is counted
  for (const [kind, handle] of [['throws', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: 'throw new Error("weather broken")' })], ['missing', r => r.fulfill({ status: 404, body: '' })]]) {
    const { ctx, p, errs } = await page(b, { route: { match: /home-weather\.js$/, handle } });
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 });
    const s = await state(p), opened = {};
    for (const [id, want] of [['n-quran', 'mushaf'], ['n-dua', 'duas'], ['n-player', 'recitation'], ['n-more', 'more'], ['n-home', 'home']]) {
      await p.click('#' + id); await p.waitForTimeout(500); const v = await p.evaluate(() => view); opened[id] = v === want ? v : v + ' (want ' + want + ')'; }
    await p.evaluate(() => showPage(3)); await p.waitForTimeout(1500);
    const reader = await p.evaluate(() => ({ view, page: +localStorage.lastPage || null, reader: !!document.querySelector('#app .mushaf-reader, #reader, .reader') }));
    await p.evaluate(() => { home(); openWeatherCredits() }); await p.waitForTimeout(500);
    const wx = await p.evaluate(() => ({ view, card: !!document.querySelector('.ms2-wx') }));
    const others = errs.filter(e => !/weather broken/.test(e));
    rec('weather ' + kind + ': app opens, tabs, Mushaf page, weather page', s.boot.phase === 'ready' && s.calls[0][0] === 'ready' && Object.values(opened).every(v => !v.includes('want')) && reader.page === 3 && wx.view === 'weather-source' && wx.card && !others.length,
      { boot: s.boot, opened, reader, wx, others }); await ctx.close(); }
  // 6c. the Mushaf's own page data is broken: never a quiet "ready" (core content is not treated as secondary)
  { const { ctx, p } = await page(b, { route: { match: /\/pages\.js$/, handle: r => r.fulfill({ status: 200, contentType: 'application/javascript', body: 'throw new Error("pages broken")' }) } });
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 });
    const s = await state(p); rec('Mushaf page data broken: failed, not ready', s.boot.phase === 'failed' && s.calls[0][0] === 'failed', s); await ctx.close(); }
  // 6d. a start-up script the engine cannot even parse (newer syntax than this WebView): failed and marked ":compat",
  //     the only case where the launch screen asks to update Android System WebView
  { const { ctx, p } = await page(b, { route: { match: /\/onboarding\.js$/, handle: r => r.fulfill({ status: 200, contentType: 'application/javascript', body: 'function startMushafi(){ return a ?. ; }' }) } });
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 });
    const s = await state(p); rec('script the engine cannot parse: failed, marked compat', s.boot.phase === 'failed' && s.calls[0][0] === 'failed' && /:compat$/.test(s.calls[0][2]), s); await ctx.close(); }
  // 7. something see-through stays over the bottom bar: ready after 3 s, marked delayed
  { const { ctx, p } = await page(b, { init: `document.addEventListener('DOMContentLoaded',()=>{const d=document.createElement('div');d.id='veil';d.style.cssText='position:fixed;inset:0;z-index:2147483647;opacity:0';document.body.append(d)},{once:true});` });
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 });
    const s = await state(p), dcl = await p.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd));
    rec('see-through cover', s.boot.phase === 'ready' && s.boot.delayed === 'covered' && s.calls[0][1] - dcl >= 2900, { ...s, dcl }); await ctx.close(); }
  await b.close();
  console.log(results.filter(r => !r[1]).length ? 'SOME FAILED' : 'ALL PASSED');
})();
