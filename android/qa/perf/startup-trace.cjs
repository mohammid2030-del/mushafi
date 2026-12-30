#!/usr/bin/env node
// Where start-up time goes, from a Chromium performance trace (headless, CPU slowed down like a phone).
// Lab measurement on a desktop engine: use it to find causes and compare versions, not as phone timings.
// Usage (from the repository root):
//   node android/qa/perf/startup-trace.cjs [--root DIR] [--cpu X] [--json OUT] [--trace OUT.json] [--invalidations]
// --invalidations  also records what invalidated styles (slower; use for finding causes, not for timing)
// Reports, split into three phases: until the app is shown ("ready"), ready → DOMContentLoaded, and the 2 s after:
//   - JavaScript: evaluation time per file, and timers/callbacks per function
//   - CSS: parse time per stylesheet
//   - Style recalculation (UpdateLayoutTree) and Layout: count, time, elements, and the cause:
//       "forced by <file:function>"  JavaScript read a size or style and forced it right away
//       "after <file.css>"           a stylesheet arrived after the page was already styled
//       "frame"                      the normal once-per-frame update (cause: earlier DOM/class changes)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.resolve(opt('root', path.join(__dirname, '../../assets')));
const CPU = +opt('cpu', 4), OUT = opt('json', null), TRACE = opt('trace', null), INV = args.includes('--invalidations');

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
function seed() {
  if (sessionStorage.seeded) return; sessionStorage.seeded = 1;
  Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ar', pageTurnChosen: '1', mushafZoomTip: '1' });
  localStorage.prayerSettings = JSON.stringify({ version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) });
}
function watchReady() {
  document.addEventListener('DOMContentLoaded', () => performance.mark('mushafi-dcl'));
  addEventListener('load', () => performance.mark('mushafi-load'));
  let seen = false;
  new MutationObserver((_, o) => {
    const h = document.documentElement; if (!h) return;
    if (h.classList.contains('app-booting')) { seen = true; return; }
    if (seen) { performance.mark('mushafi-ready'); window.__ready = performance.now(); o.disconnect(); }
  }).observe(document, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
}

const short = u => (u || '').split('/').pop().split('?')[0] || '(inline)';
const frame = st => { const f = (st || [])[0]; return f ? `${short(f.url)}:${f.functionName || '(anonymous)'}` : ''; };

(async () => {
  const server = await serve(), base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await p.addInitScript(seed); await p.addInitScript(watchReady);
  const cats = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.stack', 'blink.user_timing', 'loading', 'v8.execute'];
  if (INV) cats.push('disabled-by-default-devtools.timeline.invalidationTracking');
  const events = [];
  cdp.on('Tracing.dataCollected', d => events.push(...d.value));
  const done = new Promise(r => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.start', { traceConfig: { includedCategories: cats, recordMode: 'recordContinuously' }, transferMode: 'ReportEvents' });
  await p.goto(base + '/index.html', { waitUntil: 'load', timeout: 300000 });
  await p.waitForFunction(() => window.__ready > 0, null, { timeout: 300000 });
  await p.waitForTimeout(2000);
  await cdp.send('Tracing.end'); await done;
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await browser.close(); server.close();
  if (TRACE) fs.writeFileSync(TRACE, JSON.stringify(events));

  // the renderer main thread of our page
  const nav = events.find(e => e.name === 'navigationStart' && e.args?.data?.documentLoaderURL?.startsWith(base)) || events.find(e => e.name === 'navigationStart');
  const pid = nav.pid, tid = nav.tid, t0 = nav.ts;
  const main = events.filter(e => e.pid === pid && e.tid === tid);
  const mark = n => { const e = events.find(e => e.pid === pid && e.name === n); return e ? (e.ts - t0) / 1000 : null; };
  const ready = mark('mushafi-ready'), dcl = mark('mushafi-dcl'), load = mark('mushafi-load');
  const phaseOf = ms => ms < ready ? 'until-ready' : (dcl && ms < dcl ? 'ready-to-dcl' : 'after-dcl');
  const ms = e => (e.dur || 0) / 1000, at = e => (e.ts - t0) / 1000;

  // stylesheet arrivals on the main thread, to name what a later recalculation followed
  const sheets = main.filter(e => e.name === 'ParseAuthorStyleSheet' && e.ph === 'X').map(e => ({ at: at(e), end: at(e) + ms(e), url: short(e.args?.data?.styleSheetUrl), ms: ms(e) }));
  const scripts = main.filter(e => e.name === 'EvaluateScript' && e.ph === 'X').map(e => ({ at: at(e), end: at(e) + ms(e), url: short(e.args?.data?.url), ms: ms(e) }));
  const calls = main.filter(e => e.name === 'FunctionCall' && e.ph === 'X').map(e => ({ at: at(e), ms: ms(e), fn: `${short(e.args?.data?.url)}:${e.args?.data?.functionName || '(anonymous)'}` }));
  const lastBefore = (list, t) => { let b = null; for (const x of list) if (x.end <= t) b = x; else break; return b; };
  const insideScript = t => scripts.find(s => s.at <= t && t <= s.end);
  const insideCall = t => calls.find(c => c.at <= t && t <= c.at + c.ms);

  function cause(e) {
    const st = e.args?.beginData?.stackTrace || e.args?.data?.stackTrace;
    if (st && st.length) return 'forced by ' + frame(st);
    const t = at(e), s = insideScript(t); if (s) return 'forced inside ' + s.url;
    const c = insideCall(t); if (c) return 'forced inside ' + c.fn;
    const sh = lastBefore(sheets, t), sc = lastBefore(scripts, t);
    if (sh && (!sc || sh.end >= sc.end) && t - sh.end < 50) return 'after ' + sh.url;
    return 'frame';
  }
  const recalcs = main.filter(e => e.name === 'UpdateLayoutTree' && e.ph === 'X').map(e => ({ at: at(e), ms: ms(e), elements: e.args?.elementCount || 0, cause: cause(e), phase: phaseOf(at(e)) }));
  const layouts = main.filter(e => e.name === 'Layout' && e.ph === 'X').map(e => ({ at: at(e), ms: ms(e), cause: cause(e), phase: phaseOf(at(e)) }));
  const task = main.filter(e => e.name === 'RunTask' && e.ph === 'X');

  const phases = ['until-ready', 'ready-to-dcl', 'after-dcl'];
  const sum = (a, f = x => x.ms) => +a.reduce((s, x) => s + f(x), 0).toFixed(1);
  const group = (a, key) => { const m = {}; for (const x of a) { const k = key(x); (m[k] ||= { n: 0, ms: 0, elements: 0 }); m[k].n++; m[k].ms += x.ms; m[k].elements += x.elements || 0; }
    return Object.entries(m).map(([k, v]) => ({ k, n: v.n, ms: +v.ms.toFixed(1), elements: v.elements })).sort((a, b) => b.ms - a.ms); };
  const byPhase = phases.map(ph => ({ phase: ph,
    busyMs: sum(task.filter(e => phaseOf(at(e)) === ph), ms),
    scriptEvalMs: sum(scripts.filter(s => phaseOf(s.at) === ph)), scriptFiles: scripts.filter(s => phaseOf(s.at) === ph).length,
    callbacksMs: sum(calls.filter(c => phaseOf(c.at) === ph)),
    cssParseMs: sum(sheets.filter(s => phaseOf(s.at) === ph)), cssFiles: sheets.filter(s => phaseOf(s.at) === ph).length,
    recalc: { n: recalcs.filter(r => r.phase === ph).length, ms: sum(recalcs.filter(r => r.phase === ph)) },
    layout: { n: layouts.filter(r => r.phase === ph).length, ms: sum(layouts.filter(r => r.phase === ph)) } }));
  const report = {
    root: ROOT, cpuSlowdown: CPU, readyMs: Math.round(ready), dclMs: Math.round(dcl), loadMs: Math.round(load), errors,
    phases: byPhase,
    recalcByCause: group(recalcs, r => r.cause).slice(0, 25),
    recalcCauseKinds: group(recalcs, r => r.cause.split(' ')[0] + (r.cause.startsWith('after') ? ' stylesheet' : '')),
    layoutByCause: group(layouts, r => r.cause).slice(0, 15),
    slowestScripts: [...scripts].sort((a, b) => b.ms - a.ms).slice(0, 20).map(s => ({ file: s.url, ms: +s.ms.toFixed(1), phase: phaseOf(s.at) })),
    slowestCallbacks: group(calls, c => c.fn).slice(0, 15),
    slowestSheets: [...sheets].sort((a, b) => b.ms - a.ms).slice(0, 10).map(s => ({ file: s.url, ms: +s.ms.toFixed(1), phase: phaseOf(s.at) })),
    biggestRecalcs: [...recalcs].sort((a, b) => b.ms - a.ms).slice(0, 12).map(r => ({ atMs: Math.round(r.at), ms: +r.ms.toFixed(1), elements: r.elements, cause: r.cause, phase: r.phase }))
  };
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
  const pr = (t, rows) => { console.log('\n' + t); for (const r of rows) console.log('  ' + Object.values(r).join(' · ')); };
  console.log(`ready ${report.readyMs} ms · DOMContentLoaded ${report.dclMs} ms · load ${report.loadMs} ms · CPU ×${CPU}`);
  pr('PHASES (phase · busy ms · script eval ms · files · callbacks ms · css parse ms · files · recalc · layout)', byPhase.map(b => ({ p: b.phase, busy: b.busyMs, js: b.scriptEvalMs, jf: b.scriptFiles, cb: b.callbacksMs, css: b.cssParseMs, cf: b.cssFiles, rc: `${b.recalc.n}× ${b.recalc.ms} ms`, ly: `${b.layout.n}× ${b.layout.ms} ms` })));
  pr('STYLE RECALC by kind (kind · count · ms · elements)', report.recalcCauseKinds);
  pr('STYLE RECALC by cause, top', report.recalcByCause);
  pr('LAYOUT by cause, top', report.layoutByCause);
  pr('SLOWEST SCRIPTS (file · ms · phase)', report.slowestScripts);
  pr('SLOWEST CALLBACKS (function · count · ms)', report.slowestCallbacks.map(c => ({ k: c.k, n: c.n, ms: c.ms })));
  pr('BIGGEST RECALCS (at · ms · elements · cause · phase)', report.biggestRecalcs);
})().catch(e => { console.error(e); process.exit(1); });
