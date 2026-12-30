#!/usr/bin/env node
// Interaction smoothness lab: Home scrolled up and down by touch, and the look switched light <-> dark from More,
// the same way every run (Chromium headless, CPU slowed like a phone, touch scrolling driven by the compositor).
// Lab numbers from a desktop engine with software raster and a 60 Hz clock: compare two versions on this machine,
// they are not phone timings. Usage (repository root):
//   node android/qa/perf/interaction-bench.cjs [--root DIR] [--runs 3] [--cpu 4] [--w 393 --h 851 --dpr 2.75]
//        [--theme light|dark] [--lang ar|en] [--scale m]  (uiTextSize key) [--only scroll,theme] [--cycles 4] [--json OUT]
//        [--init FILE] [--css TEXT]   (diagnostic variants only)  [--gesture touch|mouse] (touch falls back to mouse if it does not scroll)
// Frames: presented and dropped frames from the compositor's own frame reports (PipelineReporter), the interval
// between presented frames (P50/P95/P99/worst), and requestAnimationFrame intervals on the page. Main thread: long
// tasks (> 50 ms), tasks over one frame at 60 Hz (16.67 ms) and at 120 Hz (8.33 ms), style recalculation (count,
// ms, elements), layout, pre-paint, paint, layerize, raster (all threads). Layers: count and an estimate of their
// memory (width x height x 4 bytes x dpr^2, layers that draw content), top of Home and in the middle of the scroll.
// Theme switch: the lowest text contrast seen on screen while it runs (elements sampled every frame), and how long
// after the switch the colours of the page, cards and texts stop changing (first and last settle, their spread).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d };
const ROOT = path.resolve(opt('root', path.join(__dirname, '../../assets'))), RUNS = +opt('runs', 3), CPU = +opt('cpu', 4);
const W = +opt('w', 393), H = +opt('h', 851), DPR = +opt('dpr', 2.75), THEME = opt('theme', 'light'), LANG = opt('lang', 'ar');
const LAYERS = opt('layers', '0') === '1';
// the page's own requestAnimationFrame probe asks for a main-thread frame every vsync, which the app alone may not:
// off by default (frame times then come from the compositor's own frame reports only)
const RAF = opt('raf', '0') === '1'; // the LayerTree domain itself costs the main thread a lot: off unless asked
const INIT = opt('init', null), CSSX = opt('css', null); // diagnostics only: an extra init script file, extra CSS text
const SCALE = opt('scale', 'm'), CYCLES = +opt('cycles', 4), OUT = opt('json', null), ONLY = opt('only', 'scroll,theme').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp3': 'audio/mpeg' };
const serve = () => new Promise(res => { const s = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html'; if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r) }).listen(0, '127.0.0.1', () => res(s)) });
function seed([lang, theme, scale]) {
  if (sessionStorage.seeded) return; sessionStorage.seeded = 1;
  Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: lang, themeMode: theme, pageTurnChosen: '1', mushafZoomTip: '1', lastPage: '50' });
  if (scale !== 'm') localStorage.uiTextSize = scale;
  const d = new Date(), day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  localStorage.tkState = JSON.stringify({ day, done: {}, sebha: 0, seen: [], shown: true, celebrated: false });
  localStorage.prayerSettings = JSON.stringify({ version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) });
}
function probe() { // requestAnimationFrame intervals and long tasks, while a scenario runs
  window.__ib = { on: false, t: 0, d: [], long: [] };
  const loop = t => { const f = window.__ib; if (f.on) { if (f.t) f.d.push(t - f.t); f.t = t } requestAnimationFrame(loop) }; requestAnimationFrame(loop);
  try { new PerformanceObserver(l => { if (window.__ib.on) for (const e of l.getEntries()) window.__ib.long.push(e.duration) }).observe({ type: 'longtask', buffered: false }) } catch (e) {}
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p / 100 * s.length) - 1)] };
const CATS = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'benchmark', 'cc', 'blink', 'loading'].join(',');
async function traced(cdp, fn) {
  const events = []; const onData = e => events.push(...e.value); cdp.on('Tracing.dataCollected', onData);
  await cdp.send('Tracing.start', { categories: CATS, transferMode: 'ReportEvents' });
  const out = await fn();
  const done = new Promise(r => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await done; cdp.off('Tracing.dataCollected', onData);
  return { events, out };
}
function analyse(events, rafs, longs) {
  // the renderer main thread: the thread that ran the most style recalculation
  const byTid = new Map(); for (const e of events) if (e.name === 'UpdateLayoutTree' || e.name === 'Layout') byTid.set(e.pid + ':' + e.tid, (byTid.get(e.pid + ':' + e.tid) || 0) + 1);
  const main = [...byTid.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const s = { recalcN: 0, recalcMs: 0, recalcEls: 0, recalcMaxMs: 0, layoutN: 0, layoutMs: 0, prePaintMs: 0, paintN: 0, paintMs: 0, layerizeMs: 0, rasterMs: 0, tasksOver8: 0, tasksOver16: 0, tasksOver50: 0, mainBusyMs: 0 };
  const presented = [], dropped = { n: 0 }, states = {}, miss = { raster: 0, record: 0, missing: 0 }; let frames = 0;
  for (const e of events) {
    const d = (e.dur || 0) / 1000, onMain = (e.pid + ':' + e.tid) === main;
    if (e.name === 'PipelineReporter' && e.ph === 'b') { const st = (e.args?.frame_reporter || e.args?.chrome_frame_reporter)?.state; frames++; states[st] = (states[st] || 0) + 1; const fr = e.args?.frame_reporter || {}; if (fr.checkerboarded_needs_raster) miss.raster++; if (fr.checkerboarded_needs_record) miss.record++; if (fr.has_missing_content) miss.missing++; if (st === 'STATE_DROPPED') dropped.n++; else if (st && st !== 'STATE_NO_UPDATE_DESIRED') presented.push(e.ts) }
    if (e.ph !== 'X') continue;
    if (onMain && e.name === 'UpdateLayoutTree') { s.recalcN++; s.recalcMs += d; s.recalcEls += e.args?.elementCount || 0; s.recalcMaxMs = Math.max(s.recalcMaxMs, d) }
    else if (onMain && e.name === 'Layout') { s.layoutN++; s.layoutMs += d }
    else if (onMain && e.name === 'PrePaint') s.prePaintMs += d;
    else if (onMain && e.name === 'Paint') { s.paintN++; s.paintMs += d }
    else if (onMain && e.name === 'Layerize') s.layerizeMs += d;
    else if (e.name === 'RasterTask') s.rasterMs += d;
    else if (onMain && (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask')) { s.mainBusyMs += d; if (d > 8.33) s.tasksOver8++; if (d > 16.67) s.tasksOver16++; if (d > 50) s.tasksOver50++ }
  }
  if (process.env.IB_DEBUG) { const ts = events.filter(e => e.ph === 'X' && (e.pid + ':' + e.tid) === main && (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') && e.dur > 8330); const names = {}; ts.forEach(t => names[t.name + ' ' + (t.args?.src_func || t.args?.posted_from?.function_name || '')] = (names[t.name + ' ' + (t.args?.src_func || t.args?.posted_from?.function_name || '')] || 0) + 1); const kid = {}; for (const t of ts) for (const e of events) if (e.ph === 'X' && (e.pid + ':' + e.tid) === main && e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur) kid[e.name] = (kid[e.name] || 0) + e.dur / 1000; console.error('kids', JSON.stringify(Object.entries(kid).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => [k, Math.round(v)]))); console.error('long main tasks', ts.length, JSON.stringify(names).slice(0, 600), JSON.stringify(ts.slice(0, 2).map(t => t.args)).slice(0, 400)) }
  presented.sort((a, b) => a - b); const iv = []; for (let i = 1; i < presented.length; i++) iv.push((presented[i] - presented[i - 1]) / 1000);
  const busyIv = iv.filter(x => x < 250); // a pause in the gesture (no new frame wanted) is not a frame time
  return { ...s, frameReports: frames, presented: presented.length, dropped: dropped.n, droppedPct: frames ? 100 * dropped.n / frames : 0, partial: states.STATE_PRESENTED_PARTIAL || 0, checkerRaster: miss.raster, checkerRecord: miss.record, missingContent: miss.missing, full: states.STATE_PRESENTED_ALL || 0,
    // frames whose main-thread part (fades, counters, decorations) missed the frame: Chromium's own smoothness measure
    mainMissPct: frames ? 100 * ((states.STATE_PRESENTED_PARTIAL || 0) + dropped.n) / Math.max(1, (states.STATE_PRESENTED_PARTIAL || 0) + (states.STATE_PRESENTED_ALL || 0) + dropped.n) : 0,
    ft: { p50: pct(busyIv, 50), p95: pct(busyIv, 95), p99: pct(busyIv, 99), worst: Math.max(0, ...busyIv), over16: busyIv.filter(x => x > 16.67 * 1.5).length },
    raf: { n: rafs.length, p50: pct(rafs, 50), p95: pct(rafs, 95), p99: pct(rafs, 99), worst: Math.max(0, ...rafs), late: rafs.filter(x => x > 25).length },
    longTasks: longs.length, longMax: Math.max(0, ...longs) };
}
async function layers(cdp) {
  const got = new Promise(r => { const h = e => { if (e.layers) { cdp.off('LayerTree.layerTreeDidChange', h); r(e.layers) } }; cdp.on('LayerTree.layerTreeDidChange', h) });
  await cdp.send('LayerTree.enable'); const ls = await Promise.race([got, sleep(3000).then(() => [])]); await cdp.send('LayerTree.disable');
  const drawn = ls.filter(l => l.drawsContent); return { n: ls.length, drawn: drawn.length, mb: drawn.reduce((a, l) => a + l.width * l.height * 4 * DPR * DPR, 0) / 1048576 };
}
// Some headless Chromium builds ignore synthetic touch scrolls (even on a plain page): the first stroke is checked and,
// if the page did not move, the rest use the synthetic wheel-type gesture (also scrolled by the compositor). The
// distance actually scrolled is reported, so a run that did not scroll can never pass for one that did.
async function scroll(p, cdp) {
  const top = await p.evaluate(() => ({ max: document.scrollingElement.scrollHeight - innerHeight, y: scrollY }));
  const dist = Math.min(1500, top.max - 10); const out = { max: top.max, dist, gesture: opt('gesture', 'touch'), moved: 0 };
  const stroke = async (y, d) => {
    const y0 = await p.evaluate(() => scrollY);
    await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(W / 2), y: Math.round(H * y), yDistance: d, speed: 1400, gestureSourceType: out.gesture, repeatCount: 1 });
    await sleep(250);
    const m = Math.abs(await p.evaluate(() => scrollY) - y0); out.moved += m; return m;
  };
  for (let c = 0; c < CYCLES; c++) {
    if (!await stroke(0.7, -dist) && c === 0 && out.gesture === 'touch') { out.gesture = 'mouse'; await stroke(0.7, -dist) }
    if (c === 0 && LAYERS) out.midLayers = await layers(cdp);
    await stroke(0.3, dist);
  }
  if (!out.moved) console.error('the page did not scroll: scroll numbers are not valid');
  return out;
}
// theme: from More, the look's own control; every frame the colours of sampled elements are read
function themeSampler() {
  const lum = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b, a = 1] = m.map(Number); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) }; return { L: .2126 * f(r) + .7152 * f(g) + .0722 * f(b), a } };
  const bgOf = el => { for (let a = el; a; a = a.parentElement) { const c = getComputedStyle(a).backgroundColor; const l = lum(c); if (l && l.a > .85) return c } return getComputedStyle(document.body).backgroundColor };
  const texts = [...document.querySelectorAll('#app h1,#app h2,#app .mo-h,#app .mo-row span,#app .mo-group,#app p,#app b,.glass-nav span,.app-header *')].filter(e => e.offsetParent && e.textContent.trim() && e.getBoundingClientRect().top < innerHeight).slice(0, 40);
  const boxes = [document.body, ...document.querySelectorAll('#app .mo-group,#app .mo-card,#app section,.glass-nav,.app-header')].slice(0, 30);
  const rec = { t0: performance.now(), minContrast: 99, worstEl: '', settle: [] };
  const last = boxes.concat(texts).map(e => ({ e, v: '', t: 0 }));
  const contrast = el => { const a = lum(getComputedStyle(el).color), b = lum(bgOf(el)); if (!a || !b) return 99; const [x, y] = [a.L, b.L].sort((m, n) => n - m); return (x + .05) / (y + .05) };
  const f = () => {
    const t = performance.now() - rec.t0;
    for (const el of texts) { const c = contrast(el); if (c < rec.minContrast) { rec.minContrast = c; rec.worstEl = (el.className || el.tagName) + ' @' + Math.round(t) } }
    for (const x of last) { const cs = getComputedStyle(x.e); const v = cs.color + cs.backgroundColor + cs.backgroundImage + cs.borderTopColor + cs.boxShadow; if (v !== x.v) { x.v = v; x.t = t } }
    if (t < 1600) requestAnimationFrame(f); else { rec.settle = last.map(x => x.t); window.__themeRec = rec }
  };
  requestAnimationFrame(f);
}
async function theme(p, to) {
  await p.evaluate(() => { window.__themeRec = null });
  await p.evaluate(themeSampler);
  await p.click(`[data-theme="${to}"]`);
  await p.waitForFunction(() => window.__themeRec, null, { timeout: 20000 });
  const r = await p.evaluate(() => window.__themeRec);
  const st = r.settle.filter(x => x > 0); // elements that changed at all
  return { minContrast: r.minContrast, worstEl: r.worstEl, firstSettle: Math.min(...st), lastSettle: Math.max(...st), spread: Math.max(...st) - Math.min(...st), changed: st.length };
}
(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const b = await chromium.launch({ args: ['--no-sandbox'] }); const all = [];
  for (let run = 0; run < RUNS; run++) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true });
    await ctx.addInitScript(seed, [LANG, THEME, SCALE]); if (INIT) await ctx.addInitScript({ path: INIT }); if (CSSX) await ctx.addInitScript(css => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st) }), CSSX); if (RAF) await ctx.addInitScript(probe); else await ctx.addInitScript(() => { window.__ib = { on: false, d: [], long: [] } });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    await p.goto(url); await p.waitForFunction(() => !document.documentElement.classList.contains('app-booting') && typeof view !== 'undefined' && view === 'home', null, { timeout: 120000 });
    await sleep(5000); const res = { run, errors, scen: {} };
    const start = () => p.evaluate(() => Object.assign(window.__ib, { on: true, t: 0, d: [], long: [] }));
    const stop = () => p.evaluate(() => { window.__ib.on = false; return { d: window.__ib.d, long: window.__ib.long } });
    if (ONLY.includes('scroll')) {
      const topLayers = LAYERS ? await layers(cdp) : null; await start();
      const { events, out } = await traced(cdp, () => scroll(p, cdp)); const pr = await stop();
      res.scen.scroll = { ...analyse(events, pr.d, pr.long), topLayers, midLayers: out.midLayers, dist: out.dist, moved: out.moved, gesture: out.gesture };
    }
    if (ONLY.includes('theme')) {
      await p.evaluate(() => { scrollTo(0, 0); moreHome() }); await sleep(2500);
      for (const to of [THEME === 'dark' ? 'light' : 'dark', THEME]) {
        await start(); const { events, out } = await traced(cdp, () => theme(p, to)); const pr = await stop();
        res.scen['theme-' + to] = { ...analyse(events, pr.d, pr.long), ...out }; await sleep(1500);
      }
    }
    all.push(res); await ctx.close(); process.stderr.write(`run ${run + 1}/${RUNS}${errors.length ? ' errors ' + errors.length : ''}\n`);
  }
  await b.close(); srv.close();
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2 };
  const flat = (o, pre = '') => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' ? flat(v, pre + k + '.') : typeof v === 'number' ? [[pre + k, v]] : []);
  const summary = { config: { root: ROOT, runs: RUNS, cpu: CPU, w: W, h: H, dpr: DPR, theme: THEME, lang: LANG, scale: SCALE, cycles: CYCLES }, scen: {}, errors: [...new Set(all.flatMap(r => r.errors))] };
  for (const name of Object.keys(all[0].scen)) { summary.scen[name] = {}; for (const [k] of flat(all[0].scen[name])) summary.scen[name][k] = med(all.map(r => Object.fromEntries(flat(r.scen[name]))[k])) }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ summary, runs: all }, null, 1));
  const f = n => (Math.round(n * 10) / 10).toString();
  console.log(`median of ${RUNS} runs · ${W}x${H}@${DPR} · cpu x${CPU} · ${THEME} · ${LANG} · text ${SCALE}`);
  for (const [n, s] of Object.entries(summary.scen)) console.log(n.padEnd(12), Object.entries(s).map(([k, v]) => k + '=' + f(v)).join(' '));
  if (summary.errors.length) console.log('page errors:', summary.errors.slice(0, 5));
})().catch(e => { console.error(e); process.exit(1) });
