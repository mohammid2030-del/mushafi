#!/usr/bin/env node
// Start-up until the app is really usable, in headless Chromium with the CPU slowed down like a phone.
// Lab measurement on a desktop engine (V8 + Blink): it compares two versions on the same machine.
// It is not an iPhone (JavaScriptCore/WebKit) or Android phone timing.
//
// Usage (from the repository root):
//   node android/qa/perf/startup-usable.cjs [--a DIR] [--b DIR] [--runs N] [--cpu X] [--scenario S] [--json OUT]
// --a / --b    assets folders to compare (default: android/assets only). With both, runs alternate A, B, A, B...
// --scenario   cold (returning reader, fresh browser profile), new (first run: welcome), warm (reload with the
//              same profile, after a first load), resume (back from the background after load), all (default)
// Per run:
//   fcp, lcp       first and largest contentful paint (ms from navigation)
//   ready          the app is shown (index.html drops app-booting after startMushafi())
//   dcl, load      every start-up script has run / every subresource is in
//   fonts          the last font file received (resource timing)
//   usable         the end of the last long task (>50 ms) that is followed by 2 s with no long task,
//                  measured up to 12 s after load: the first moment the page stays free to respond
//   tbt            total blocking time (sum of the part over 50 ms of every long task) from fcp to usable
//   longTasks      count of long tasks until usable; maxTask the longest one
//   inputDelay     a key press (Shift, harmless) is sent every 100 ms once the app is shown; for each one the page
//                  records how long it waited before its handler ran. p95/max after ready, and the first
//                  moment after which no probe waited more than 50 ms ("responsive")
//   scriptMs, styleMs, layoutMs   CDP main-thread totals up to the end of the run
//   heapMB         JS heap in use after a forced garbage collection at the end
//   errors         uncaught page errors
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const A = path.resolve(opt('a', path.join(__dirname, '../../assets'))), B = opt('b', null) && path.resolve(opt('b'));
const RUNS = +opt('runs', 5), CPU = +opt('cpu', 4), OUT = opt('json', null), SC = opt('scenario', 'all');
const SCENARIOS = SC === 'all' ? ['cold', 'new', 'warm', 'resume'] : SC.split(',');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp3': 'audio/mpeg' };
function serve(root) {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

// A returning reader: welcome done, city chosen, so start-up goes straight to the home screen.
function seedReturning() {
  if (localStorage.__seeded) return; localStorage.__seeded = '1';
  Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ar', pageTurnChosen: '1', mushafZoomTip: '1' });
  localStorage.prayerSettings = JSON.stringify({ version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) });
}
function probe() {
  const W = window; W.__m = { long: [], probes: [], ready: 0, fonts: 0, lcp: 0 };
  try { new PerformanceObserver(l => l.getEntries().forEach(e => W.__m.long.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  try { new PerformanceObserver(l => l.getEntries().forEach(e => { W.__m.lcp = e.startTime; })).observe({ type: 'largest-contentful-paint', buffered: true }); } catch (e) {}
  addEventListener('keydown', e => { if (e.key === 'Shift') W.__m.probes.push([e.timeStamp, performance.now() - e.timeStamp]); }, true);
  let seen = false;
  new MutationObserver((_, o) => {
    const h = document.documentElement; if (!h) return;
    if (h.classList.contains('app-booting')) { seen = true; return; }
    if (seen && !W.__m.ready) { W.__m.ready = performance.now(); o.disconnect(); }
  }).observe(document, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
}

const QUIET = 2000, TAIL = 12000;
async function measure(p, cdp, t0Wall, opts) {
  // Probe input every 100 ms until the page has been quiet long enough (or TAIL after load).
  // Probes start once the app is shown (before that the opening screen covers it, and an input ends LCP).
  await p.waitForFunction(() => window.__m && window.__m.ready > 0, null, { timeout: 180000, polling: 50 });
  let stop = false; const sender = (async () => {
    while (!stop) {
      try { await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 }); await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 }); } catch (e) {}
      await new Promise(r => setTimeout(r, 100));
    }
  })();
  await p.waitForFunction(() => window.__m && window.__m.ready > 0 && document.readyState === 'complete', null, { timeout: 180000, polling: 100 });
  const end = Date.now() + TAIL;
  while (Date.now() < end) {
    const quiet = await p.evaluate(Q => { const l = window.__m.long, last = l.length ? l[l.length - 1] : [0, 0]; return performance.now() - (last[0] + last[1]) > Q; }, QUIET);
    if (quiet) break; await p.waitForTimeout(250);
  }
  stop = true; await sender;
  await cdp.send('HeapProfiler.collectGarbage');
  const met = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const r = await p.evaluate(() => {
    const m = window.__m, nav = performance.getEntriesByType('navigation')[0];
    const fcp = (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0;
    const fonts = performance.getEntriesByType('resource').filter(e => /\.(woff2?|ttf|otf)$/.test(e.name.split('?')[0])).reduce((a, e) => Math.max(a, e.responseEnd), 0);
    return { m, fcp, fonts, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, now: performance.now() };
  });
  const { m } = r, long = m.long.sort((a, b) => a[0] - b[0]);
  // usable: end of the last long task that is followed by QUIET ms with no long task (or the run end).
  let usable = Math.max(m.ready, r.dcl);
  for (let i = 0; i < long.length; i++) {
    const endI = long[i][0] + long[i][1], next = long[i + 1];
    if (endI < usable) continue;
    usable = endI;
    if (!next || next[0] - endI > QUIET) break;
  }
  const before = long.filter(([s]) => s < usable);
  const tbt = before.filter(([s]) => s >= r.fcp).reduce((a, [, d]) => a + Math.max(0, d - 50), 0);
  const after = m.probes.filter(([t]) => t >= m.ready), delays = after.map(([, d]) => d).sort((a, b) => a - b);
  const pct = q => delays.length ? delays[Math.min(delays.length - 1, Math.floor(q * delays.length))] : 0;
  let responsive = m.ready; for (const [t, d] of m.probes) if (d > 50) responsive = Math.max(responsive, t + d);
  return {
    fcp: Math.round(r.fcp), lcp: Math.round(m.lcp), ready: Math.round(m.ready), dcl: Math.round(r.dcl), load: Math.round(r.load), fonts: Math.round(r.fonts),
    usable: Math.round(usable), responsive: Math.round(responsive), tbt: Math.round(tbt), longTasks: before.length, maxTask: Math.round(Math.max(0, ...before.map(([, d]) => d))),
    inputP95: Math.round(pct(0.95)), inputMax: Math.round(delays[delays.length - 1] || 0), probes: after.length,
    scriptMs: Math.round(met.ScriptDuration * 1000), styleMs: Math.round(met.RecalcStyleDuration * 1000), layoutMs: Math.round(met.LayoutDuration * 1000),
    heapMB: +(met.JSHeapUsedSize / 1048576).toFixed(1), domNodes: met.Nodes,
  };
}

async function context(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort()); // offline: nothing beyond the app's own files
  return ctx;
}
async function page(ctx, seeded) {
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), errors = [];
  p.on('pageerror', e => errors.push(e.message.split('\n')[0]));
  await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  if (seeded) await p.addInitScript(seedReturning);
  await p.addInitScript(probe);
  return { p, cdp, errors };
}

async function run(browser, base, scenario) {
  const ctx = await context(browser, base);
  try {
    if (scenario === 'cold' || scenario === 'new') {
      const { p, cdp, errors } = await page(ctx, scenario === 'cold');
      const nav = p.goto(base + '/index.html', { waitUntil: 'commit', timeout: 180000 });
      await nav; const r = await measure(p, cdp); r.errors = errors; return r;
    }
    if (scenario === 'warm') {
      // First load fills the profile (as a reader who opened the app before), then a fresh page load: the
      // engine is warm (process, compiled-code cache where the engine keeps one, OS file cache).
      const first = await page(ctx, true);
      await first.p.goto(base + '/index.html', { waitUntil: 'load', timeout: 180000 });
      await first.p.waitForTimeout(1500); await first.p.close();
      const { p, cdp, errors } = await page(ctx, true);
      await p.goto(base + '/index.html', { waitUntil: 'commit', timeout: 180000 });
      const r = await measure(p, cdp); r.errors = errors; return r;
    }
    if (scenario === 'resume') {
      // Back from the background: the page stays loaded; the shells call these hooks on resume.
      const { p, cdp, errors } = await page(ctx, true);
      await p.goto(base + '/index.html', { waitUntil: 'load', timeout: 180000 });
      await p.waitForFunction(() => window.__m.ready > 0); await p.waitForTimeout(6000);
      const before = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
      const t = await p.evaluate(async () => {
        const set = v => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); Object.defineProperty(document, 'hidden', { value: v === 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
        set('hidden'); dispatchEvent(new Event('pagehide')); await new Promise(r => setTimeout(r, 300));
        const n0 = window.__m.long.length, t0 = performance.now();
        set('visible'); dispatchEvent(new Event('pageshow')); dispatchEvent(new Event('focus'));
        for (const f of ['onMushafiSupportEntry', 'onBooksChanged']) try { window[f] && window[f](); } catch (e) {}
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const firstFrame = performance.now() - t0;
        await new Promise(r => setTimeout(r, 2000));
        const l = window.__m.long.slice(n0).filter(([s]) => s >= t0);
        return { firstFrame, longTasks: l.length, blocking: l.reduce((a, [, d]) => a + Math.max(0, d - 50), 0) };
      });
      const after = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
      return { resumeFrame: Math.round(t.firstFrame), resumeLongTasks: t.longTasks, resumeBlocking: Math.round(t.blocking),
        resumeScriptMs: Math.round((after.ScriptDuration - before.ScriptDuration) * 1000), resumeStyleMs: Math.round((after.RecalcStyleDuration - before.RecalcStyleDuration) * 1000), errors };
    }
    throw Error('unknown scenario ' + scenario);
  } finally { await ctx.close(); }
}

const med = (rows, k) => { const v = rows.map(r => r[k]).filter(x => typeof x === 'number').sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
const q = (rows, k, f) => { const v = rows.map(r => r[k]).filter(x => typeof x === 'number').sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(f * v.length))] : null; };

(async () => {
  const sides = [['A', A]]; if (B) sides.push(['B', B]);
  const servers = await Promise.all(sides.map(([, root]) => serve(root)));
  const bases = servers.map(s => 'http://127.0.0.1:' + s.address().port);
  const browser = await chromium.launch();
  const out = { cpu: CPU, runs: RUNS, a: A, b: B, scenarios: {} };
  try {
    for (const sc of SCENARIOS) {
      const rows = { A: [], B: [] };
      await run(browser, bases[0], sc); // warm-up, not counted
      for (let i = 0; i < RUNS; i++) for (let s = 0; s < sides.length; s++) {
        const k = (i % 2 === 0) ? s : sides.length - 1 - s; // A B, B A, A B ... so neither side always goes first
        const r = await run(browser, bases[k], sc); rows[sides[k][0]].push(r);
        console.log(`${sc} ${sides[k][0]} #${rows[sides[k][0]].length}`, JSON.stringify(r));
      }
      out.scenarios[sc] = {};
      for (const [name] of sides) {
        const keys = Object.keys(rows[name][0]).filter(k => typeof rows[name][0][k] === 'number');
        out.scenarios[sc][name] = { median: Object.fromEntries(keys.map(k => [k, med(rows[name], k)])), q1: Object.fromEntries(keys.map(k => [k, q(rows[name], k, 0.25)])), q3: Object.fromEntries(keys.map(k => [k, q(rows[name], k, 0.75)])), errors: [...new Set(rows[name].flatMap(r => r.errors))], all: rows[name] };
        console.log(`MEDIAN ${sc} ${name}`, JSON.stringify(out.scenarios[sc][name].median), 'errors:', out.scenarios[sc][name].errors.length);
      }
    }
  } finally { await browser.close(); servers.forEach(s => s.close()); }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
})().catch(e => { console.error(e); process.exit(1); });
