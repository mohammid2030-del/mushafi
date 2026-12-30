#!/usr/bin/env node
// Start-up measurement for the shared web UI, in headless Chromium (desktop CPU, throttled to look like a phone).
// It is a lab measurement: it compares two versions of the assets on the same machine; it is not a phone timing.
// Usage (from the repository root):
//   node android/qa/perf/startup-perf.cjs [--root DIR] [--runs N] [--cpu X] [--json OUT]
// --root  the assets folder to measure (default android/assets); use another checkout's assets to compare versions
// --runs  page loads to take the median of (default 7)
// --cpu   CPU slow-down factor (default 4, roughly a mid-range Android phone)
// Reported per run, then as medians:
//   ready      ms from navigation until the app is shown (index.html drops the app-booting class after startMushafi());
//              scripts after that inline script still run, so the page is not yet free to respond
//   dcl/load   DOMContentLoaded and load event, ms: every script has run (closer to "ready to interact")
//   scripts    script files loaded before ready, and their bytes
//   scriptMs   main-thread time spent compiling and running JavaScript (CDP ScriptDuration) up to 1 s after load
//   heapMB     JavaScript heap in use (CDP JSHeapUsedSize) 1 s after load, after a forced garbage collection
//   errors     uncaught page errors (should be 0)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.resolve(opt('root', path.join(__dirname, '../../assets')));
const RUNS = +opt('runs', 7), CPU = +opt('cpu', 4), OUT = opt('json', null);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg' };
function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

// A returning reader: welcome done, city chosen, so start-up goes straight to the home screen.
function seed() {
  if (sessionStorage.seeded) return; sessionStorage.seeded = 1;
  Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ar', pageTurnChosen: '1', mushafZoomTip: '1' });
  localStorage.prayerSettings = JSON.stringify({ version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) });
}
function watchReady() {
  window.__ready = 0;
  // Runs before <html> exists, so watch the whole document; ready = the first moment <html> exists without app-booting.
  let seen = false;
  new MutationObserver((_, o) => {
    const h = document.documentElement; if (!h) return;
    if (h.classList.contains('app-booting')) { seen = true; return; }
    if (seen && !window.__ready) { window.__ready = performance.now(); o.disconnect(); }
  }).observe(document, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
}

async function once(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort()); // no network beyond the app's own files
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), errors = [];
  p.on('pageerror', e => errors.push(e.message.split('\n')[0]));
  await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await p.addInitScript(seed); await p.addInitScript(watchReady);
  await p.goto(base + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__ready > 0, null, { timeout: 180000 });
  await p.waitForTimeout(1000);
  await cdp.send('HeapProfiler.collectGarbage');
  const metrics = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const r = await p.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0], ready = window.__ready;
    const js = performance.getEntriesByType('resource').filter(e => e.initiatorType === 'script' && e.startTime < ready);
    return { ready, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, scriptFiles: js.length,
      scriptKB: Math.round(js.reduce((a, e) => a + (e.encodedBodySize || e.transferSize || 0), 0) / 1024), loaded: js.map(e => e.name.split('/').pop()) };
  });
  await ctx.close();
  return { ready: Math.round(r.ready), dcl: Math.round(r.dcl), load: Math.round(r.load), scripts: r.scriptFiles, scriptKB: r.scriptKB,
    scriptMs: Math.round(metrics.ScriptDuration * 1000), heapMB: +(metrics.JSHeapUsedSize / 1048576).toFixed(1), errors, loaded: r.loaded };
}

(async () => {
  const server = await serve(), base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  const runs = [];
  try {
    await once(browser, base); // warm-up (disk cache of the OS, not of the browser)
    for (let i = 0; i < RUNS; i++) {
      const r = await once(browser, base); runs.push(r);
      console.log(`run ${i + 1}: ready ${r.ready} ms · dcl ${r.dcl} · load ${r.load} · scripts ${r.scripts} (${r.scriptKB} KB) · scriptMs ${r.scriptMs} · heap ${r.heapMB} MB · errors ${r.errors.length}`);
    }
  } finally { await browser.close(); server.close(); }
  const med = k => { const v = runs.map(r => r[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  const summary = { root: ROOT, runs: RUNS, cpuSlowdown: CPU, median: Object.fromEntries(['ready', 'dcl', 'load', 'scripts', 'scriptKB', 'scriptMs', 'heapMB'].map(k => [k, med(k)])),
    errors: [...new Set(runs.flatMap(r => r.errors))], tafsirLoadedAtStart: runs.some(r => r.loaded.includes('tafsir.js')) };
  console.log('MEDIAN', JSON.stringify(summary.median), 'errors:', summary.errors.length ? summary.errors : 'none', 'tafsir.js at start:', summary.tafsirLoadedAtStart);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ ...summary, all: runs }, null, 2));
})().catch(e => { console.error(e); process.exit(1); });
