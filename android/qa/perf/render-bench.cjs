#!/usr/bin/env node
// Rendering benchmark: the same scenarios, the same way, every run (Chromium headless, CPU slowed like a phone).
// Lab numbers from a desktop engine (software raster, no GPU): use them to compare two versions on this machine, not as
// phone timings. Usage (repository root):
//   node android/qa/perf/render-bench.cjs [--root DIR] [--runs N] [--cpu 4] [--w 393 --h 851 --dpr 2] [--theme light|dark]
//        [--lang ar] [--only a,b] [--json OUT]
// Per scenario (sum over its steps): main-thread busy time (TaskDuration), JavaScript (ScriptDuration), style
// recalculation (count, ms), layout (count, ms), paint (count, ms, from the trace), raster ms (all threads), and
// frames from requestAnimationFrame: count, late (> 33 ms) and the worst. Memory (JS heap, DOM nodes) after a GC at the end.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d };
const ROOT = path.resolve(opt('root', path.join(__dirname, '../../assets'))), RUNS = +opt('runs', 3), CPU = +opt('cpu', 4);
const W = +opt('w', 393), H = +opt('h', 851), DPR = +opt('dpr', 2), THEME = opt('theme', 'light'), LANG = opt('lang', 'ar'), OUT = opt('json', null);
const ONLY = opt('only', null) ? opt('only').split(',') : null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp3': 'audio/mpeg' };
const serve = () => new Promise(res => { const s = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html'; if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r) }).listen(0, '127.0.0.1', () => res(s)) });
function seed([lang, theme]) {
  if (sessionStorage.seeded) return; sessionStorage.seeded = 1;
  Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: lang, themeMode: theme, pageTurnChosen: '1', mushafZoomTip: '1', lastPage: '50' });
  // the daily tasks sheet opens once a day by itself and would cover every screen: seed «already shown today», as on most launches
  const d = new Date(), day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  localStorage.tkState = JSON.stringify({ day, done: {}, sebha: 0, seen: [], shown: true, celebrated: false });
  localStorage.prayerSettings = JSON.stringify({ version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) });
}
function frameProbe() { // frame intervals while a scenario runs
  window.__fp = { on: false, t: 0, n: 0, late: 0, worst: 0 };
  const loop = t => { const f = window.__fp; if (f.on) { if (f.t) { const d = t - f.t; f.n++; if (d > 33.4) f.late++; if (d > f.worst) f.worst = d } f.t = t } requestAnimationFrame(loop) };
  requestAnimationFrame(loop);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
// scenarios: [name, async (page) => {...}]; each starts where the previous one left the app
const ev = (p, js) => p.evaluate(js);
const wheel = async (p, dy, steps, gap) => { await p.mouse.move(W / 2, H / 2); for (let i = 0; i < steps; i++) { await p.mouse.wheel(0, dy); await sleep(gap) } };
const SCEN = [
  ['idle-home-30s', async p => { await ev(p, () => home()); await sleep(2500); return 'MARK' }, async p => { await sleep(30000) }],
  ['home-scroll', null, async p => { await wheel(p, 240, 14, 60); await sleep(400); await wheel(p, -240, 14, 60); await sleep(600) }],
  ['open-mushaf', null, async p => { await ev(p, () => showPage(50)); await sleep(1500) }],
  ['reader-controls-x5', null, async p => { for (let i = 0; i < 5; i++) { await ev(p, () => toggleControls(true)); await sleep(500); await ev(p, () => toggleControls(false)); await sleep(500) } }],
  ['pages-20', null, async p => { for (let i = 0; i < 10; i++) { await p.keyboard.press('ArrowRight'); await sleep(450) } for (let i = 0; i < 10; i++) { await p.keyboard.press('ArrowLeft'); await sleep(450) } await sleep(600) }],
  ['tafsir-x5', null, async p => { for (let i = 0; i < 5; i++) { await ev(p, () => showTafsir(mushafPages[pageNumber].keys[0])); await sleep(900); await ev(p, () => handleBack()); await sleep(600) } }],
  ['reading-settings-x5', null, async p => { for (let i = 0; i < 5; i++) { await ev(p, () => showReadingSettings()); await sleep(700); await ev(p, () => handleBack()); await sleep(500) } }],
  ['idle-reader-10s', null, async p => { await sleep(10000) }],
  ['quran-index+scroll', async p => { await ev(p, () => home()); await sleep(1200); return 'MARK' }, async p => { await ev(p, () => (typeof mushafHub === 'function' ? mushafHub : openQuran)()); await sleep(1200); await wheel(p, 300, 16, 50); await sleep(300); await wheel(p, -300, 16, 50); await sleep(500) }],
  ['azkar+scroll', null, async p => { await ev(p, () => duaHome()); await sleep(1200); await wheel(p, 300, 12, 60); await sleep(500) }],
  ['player+scroll', null, async p => { await ev(p, () => recitationHub()); await sleep(1200); await wheel(p, 300, 12, 60); await sleep(500) }],
  ['prayer+scroll', null, async p => { await ev(p, () => prayerHome()); await sleep(1200); await wheel(p, 300, 10, 60); await sleep(500) }],
  ['qibla-5s', null, async p => { await ev(p, () => openQibla()); await sleep(5000) }],
  ['ward+khatma', null, async p => { await ev(p, () => wardHome()); await sleep(1200); await wheel(p, 300, 8, 60); await ev(p, () => khatmaHome()); await sleep(1200) }],
  ['books+scroll', null, async p => { await ev(p, () => booksHome()); await sleep(1200); await wheel(p, 300, 10, 60); await sleep(500) }],
  ['more+scroll', null, async p => { await ev(p, () => moreHome()); await sleep(1200); await wheel(p, 300, 10, 60); await sleep(500) }],
  ['search', null, async p => { await ev(p, () => globalSearch('quran')); await sleep(1000); await p.keyboard.type('الرحمن', { delay: 120 }); await sleep(1200); await ev(p, () => handleBack()); await sleep(500) }],
  ['back-home', null, async p => { await ev(p, () => home()); await sleep(1500) }],
];
const MET = ['TaskDuration', 'ScriptDuration', 'RecalcStyleDuration', 'RecalcStyleCount', 'LayoutDuration', 'LayoutCount'];
async function metrics(cdp) { const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])); return m }
async function traced(cdp, fn) {
  const events = []; const onData = e => events.push(...e.value);
  cdp.on('Tracing.dataCollected', onData);
  await cdp.send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline', transferMode: 'ReportEvents' });
  await fn();
  const done = new Promise(r => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await done;
  cdp.off('Tracing.dataCollected', onData);
  const s = { paintN: 0, paintMs: 0, rasterMs: 0, layerizeMs: 0, compositeMs: 0, decodeMs: 0 };
  for (const e of events) { const d = (e.dur || 0) / 1000; if (e.name === 'Paint') { s.paintN++; s.paintMs += d } else if (e.name === 'RasterTask') s.rasterMs += d; else if (e.name === 'Layerize' || e.name === 'UpdateLayer' || e.name === 'UpdateLayerTree' && false) s.layerizeMs += d; else if (e.name === 'CompositeLayers' || e.name === 'Commit') s.compositeMs += d; else if (e.name === 'Decode Image' || e.name === 'ImageDecodeTask') s.decodeMs += d }
  return s;
}
(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/index.html`; const b = await chromium.launch({ args: ['--no-sandbox'] }); const all = [];
  for (let run = 0; run < RUNS; run++) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR }); await ctx.addInitScript(seed, [LANG, THEME]); await ctx.addInitScript(frameProbe);
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // no network: same conditions every run
    const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable'); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => !document.documentElement.classList.contains('app-booting'), null, { timeout: 120000 });
    const ready = Date.now() - t0; await sleep(4000); const m0 = await metrics(cdp);
    const res = { run, ready, boot: { task: m0.TaskDuration * 1000, recalcN: m0.RecalcStyleCount, recalcMs: m0.RecalcStyleDuration * 1000, layoutN: m0.LayoutCount, layoutMs: m0.LayoutDuration * 1000 }, scen: {} };
    for (const [name, prep, fn] of SCEN) {
      if (ONLY && !ONLY.includes(name)) { if (prep) await prep(p); continue }
      if (prep) await prep(p);
      await ev(p, () => Object.assign(window.__fp, { on: true, t: 0, n: 0, late: 0, worst: 0 })); const a = await metrics(cdp); const tw = Date.now();
      const tr = await traced(cdp, () => fn(p));
      const z = await metrics(cdp); const fp = await ev(p, () => { window.__fp.on = false; return { ...window.__fp } });
      res.scen[name] = { wall: Date.now() - tw, task: (z.TaskDuration - a.TaskDuration) * 1000, script: (z.ScriptDuration - a.ScriptDuration) * 1000, recalcN: z.RecalcStyleCount - a.RecalcStyleCount, recalcMs: (z.RecalcStyleDuration - a.RecalcStyleDuration) * 1000, layoutN: z.LayoutCount - a.LayoutCount, layoutMs: (z.LayoutDuration - a.LayoutDuration) * 1000, ...tr, frames: fp.n, late: fp.late, worst: Math.round(fp.worst) };
    }
    await cdp.send('HeapProfiler.collectGarbage'); await sleep(500); const mz = await metrics(cdp);
    res.mem = { heapMB: mz.JSHeapUsedSize / 1048576, nodes: mz.Nodes, listeners: mz.JSEventListeners, docs: mz.Documents };
    res.errors = errors; all.push(res); await ctx.close();
    process.stderr.write(`run ${run + 1}/${RUNS} ready ${ready} ms, errors ${errors.length}\n`);
  }
  await b.close(); srv.close();
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2 };
  const keys = ['task', 'script', 'recalcN', 'recalcMs', 'layoutN', 'layoutMs', 'paintN', 'paintMs', 'rasterMs', 'frames', 'late', 'worst'];
  const summary = { config: { root: ROOT, runs: RUNS, cpu: CPU, w: W, h: H, dpr: DPR, theme: THEME, lang: LANG }, ready: med(all.map(r => r.ready)), boot: {}, scen: {}, mem: {} };
  for (const k of Object.keys(all[0].boot)) summary.boot[k] = med(all.map(r => r.boot[k]));
  for (const k of Object.keys(all[0].mem)) summary.mem[k] = med(all.map(r => r.mem[k]));
  for (const name of Object.keys(all[0].scen)) { summary.scen[name] = {}; for (const k of keys) summary.scen[name][k] = med(all.map(r => r.scen[name][k])) }
  summary.errors = [...new Set(all.flatMap(r => r.errors))];
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ summary, runs: all }, null, 1));
  const f = n => (Math.round(n * 10) / 10).toString();
  console.log(`median of ${RUNS} runs · ${W}x${H}@${DPR} · cpu ×${CPU} · ${THEME} · ${LANG}`);
  console.log(`ready ${f(summary.ready)} ms · boot+4s: busy ${f(summary.boot.task)} ms, recalc ${summary.boot.recalcN}/${f(summary.boot.recalcMs)} ms, layout ${summary.boot.layoutN}/${f(summary.boot.layoutMs)} ms`);
  console.log(['scenario'.padEnd(22), ...keys.map(k => k.padStart(8))].join(''));
  for (const [n, s] of Object.entries(summary.scen)) console.log([n.padEnd(22), ...keys.map(k => f(s[k]).padStart(8))].join(''));
  console.log(`memory after GC: heap ${f(summary.mem.heapMB)} MB, DOM nodes ${summary.mem.nodes}, listeners ${summary.mem.listeners}`);
  if (summary.errors.length) console.log('page errors:', summary.errors.slice(0, 5));
})().catch(e => { console.error(e); process.exit(1) });
