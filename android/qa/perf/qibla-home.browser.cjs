#!/usr/bin/env node
// Home-screen qibla arrow (qibla-home.js): behaviour checks and an idle-cost measurement, in headless Chromium.
// No phone here: the native compass is a stub (window.AndroidReader with startQiblaHeading/stopQibla) and readings are
// fed through window.onNativeQibla exactly as the Android and iOS shells call it. Lab measurement, not a device timing.
// Usage (from the repository root):
//   node android/qa/perf/qibla-home.browser.cjs [--root DIR] [--cpu X] [--rounds N] [--json OUT] [--measure-only]
// Checks (all must pass): live needle follows readings and settles on bearing-heading with the same smoothing; a new
// reading after a still period moves the needle on the next frame; no location / no sensor / sensor waiting; background
// and return; leaving and coming back to Home; orientation change; at most one arrow loop pending at any time.
// Measurement: over a 3 s window on an idle Home, arrow frames (hqTick calls), style recalcs, layouts and script time.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.resolve(opt('root', path.join(__dirname, '../../assets')));
const CPU = +opt('cpu', 4), ROUNDS = +opt('rounds', 1), OUT = opt('json', null), MEASURE_ONLY = args.includes('--measure-only');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.jpg': 'image/jpeg' };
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
// A returning reader on Home. withCoords=false: no city/location saved yet.
function seed(withCoords) {
  if (sessionStorage.seeded) return; sessionStorage.seeded = 1;
  Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ar', pageTurnChosen: '1', mushafZoomTip: '1', mushafiHomeTourDone: '1' });
  if (withCoords) localStorage.prayerSettings = JSON.stringify({ version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) });
}
// Instrumentation (installed before the app): counts arrow frames and tracks how many arrow frames are pending at once.
function instrument() {
  const st = window.__hq = { ticks: 0, pending: new Set(), maxPending: 0, starts: [], stops: 0 };
  const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) {
    const isArrow = typeof hqTick === 'function' && (cb === hqTick || cb === window.__hqOrig);
    if (!isArrow) return raf(cb);
    let id; id = raf(t => { st.pending.delete(id); st.ticks++; cb(t); });
    st.pending.add(id); st.maxPending = Math.max(st.maxPending, st.pending.size); return id;
  };
  window.cancelAnimationFrame = function (id) { st.pending.delete(id); return caf(id); };
}
async function boot(browser, base, { withCoords = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), errors = [];
  p.on('pageerror', e => errors.push(e.message.split('\n')[0]));
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await p.addInitScript(seed, withCoords); await p.addInitScript(instrument);
  await p.goto(base + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => typeof hq === 'object' && view === 'home' && document.getElementById('hl-qibla'), null, { timeout: 180000 });
  await p.waitForTimeout(4500); // start-up watchers (home-layout lift watch: 3 s) are done
  // Native compass stub, installed once the app is up (a full bridge stub would change unrelated start-up paths).
  await p.evaluate(() => {
    const st = window.__hq;
    window.AndroidReader = { startQiblaHeading(lat, lon) { st.starts.push([lat, lon]) }, stopQibla() { st.stops++ } };
    window.__feed = d => window.onNativeQibla(d);
    window.__needle = () => { const m = /rotate\((-?[\d.]+)deg\)/.exec(document.getElementById('hq-needle')?.style.transform || ''); return m ? +m[1] : null };
    window.__state = () => ({ running: hq.running, raf: !!hq.raf, pending: window.__hq.pending.size, heading: hq.heading, bearing: hq.bearing, angle: hq.angle,
      live: document.getElementById('hl-qibla')?.classList.contains('is-live'), aligned: document.getElementById('hl-qibla')?.classList.contains('is-aligned'),
      near: document.getElementById('hl-qibla')?.style.getPropertyValue('--hq-near'), needle: window.__needle(), starts: window.__hq.starts.length, stops: window.__hq.stops });
  });
  return { ctx, p, cdp, errors };
}
const frames = (p, n = 1) => p.evaluate(n => new Promise(r => { let k = 0; const f = () => ++k >= n ? r() : requestAnimationFrame(f); requestAnimationFrame(f) }), n);
async function window3s(p, cdp) {
  const m = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  const t0 = await p.evaluate(() => window.__hq.ticks), a = await m();
  await p.waitForTimeout(3000);
  const t1 = await p.evaluate(() => window.__hq.ticks), b = await m();
  return { ticks: t1 - t0, recalcs: b.RecalcStyleCount - a.RecalcStyleCount, layouts: b.LayoutCount - a.LayoutCount,
    scriptMs: Math.round((b.ScriptDuration - a.ScriptDuration) * 1000), taskMs: Math.round((b.TaskDuration - a.TaskDuration) * 1000) };
}

const results = [], fail = [];
function check(name, ok, info) { results.push({ name, ok: !!ok }); if (!ok) fail.push(name); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info !== undefined ? '  ' + JSON.stringify(info) : ''}`); }
const wrap = a => ((a % 360) + 540) % 360 - 180;

async function behaviour(browser, base) {
  // 1. Location saved, compass live.
  let { ctx, p, errors } = await boot(browser, base);
  await p.evaluate(() => { hqStop(); hqStart() });
  let s = await p.evaluate(() => __state());
  check('location: native compass started on Home', s.starts === 1 && s.running, s);
  const bearing = s.bearing;
  // Feed a turning phone at ~60 readings/s for 1 s, then hold still.
  await p.evaluate(() => new Promise(r => { let h = 10, n = 0; const t = setInterval(() => { __feed({ available: true, heading: h, accuracy: 3 }); h += 2; if (++n >= 60) { clearInterval(t); r() } }, 16) }));
  s = await p.evaluate(() => __state());
  check('live: arrow marked live while readings arrive', s.live === true, { live: s.live });
  await p.waitForTimeout(2500); // the phone is still: needle settles on bearing - heading
  s = await p.evaluate(() => __state());
  const target = bearing - s.heading;
  check('live: needle settles on bearing - heading (within 0.1°)', Math.abs(wrap(s.needle - target)) < 0.1, { needle: s.needle, target: +target.toFixed(2) });
  const near = Math.max(0, 1 - Math.abs(wrap(bearing - s.heading)) / 70);
  check('live: glow level matches distance from qibla', Math.abs(+s.near - near) < 0.002, { near: s.near, expected: +near.toFixed(3) });
  // Smoothing step unchanged: from a settled needle, one new reading moves it 14% of the way per frame.
  const before = await p.evaluate(() => __needle());
  const h2 = s.heading - 50;
  await p.evaluate(h => __feed({ available: true, heading: h, accuracy: 3 }), h2);
  await frames(p, 1);
  const after1 = await p.evaluate(() => __needle());
  const step = wrap(after1 - before), want = wrap((bearing - h2) - before) * .14;
  check('resume: new reading after a still period moves the needle on the next frame', Math.abs(step) > 1, { step: +step.toFixed(2) });
  check('smoothing: first frame moves 14% of the gap (same easing)', Math.abs(step - want) < 0.6 || Math.abs(step - want * 1.86) < 0.6 /* one or two arrow frames */, { step: +step.toFixed(2), want: +want.toFixed(2) });
  await p.waitForTimeout(2500);
  s = await p.evaluate(() => __state());
  check('resume: needle settles on the new direction', Math.abs(wrap(s.needle - (bearing - h2))) < 0.1, { needle: s.needle, target: +(bearing - h2).toFixed(2) });
  // Aligned: heading == bearing.
  await p.evaluate(b => __feed({ available: true, heading: b, accuracy: 3 }), bearing);
  await frames(p, 2);
  s = await p.evaluate(() => __state());
  check('aligned: arrow lights up when facing the qibla', s.aligned === true, { aligned: s.aligned });
  check('one loop: never more than one arrow frame pending', (await p.evaluate(() => __hq.maxPending)) <= 1);
  // 2. Sensor goes away while live: arrow returns to rest, not live.
  await p.evaluate(() => __feed({ available: false, error: 'x' }));
  await p.waitForTimeout(2000);
  s = await p.evaluate(() => __state());
  check('no sensor: arrow not live, needle back at rest (0°)', s.live === false && Math.abs(wrap(s.needle)) < 0.1 && !s.aligned, s);
  // 3. Sensor waiting (calibrating): not live.
  await p.evaluate(() => __feed({ available: true, waiting: true }));
  await frames(p, 3);
  s = await p.evaluate(() => __state());
  check('sensor waiting: arrow not live', s.live === false, { live: s.live });
  // 4. Background and return.
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')) });
  s = await p.evaluate(() => __state());
  const stopsBg = s.stops;
  check('background: compass stopped, no arrow loop pending', !s.running && !s.raf && s.pending === 0 && s.stops >= 1, s);
  await p.waitForTimeout(500);
  s = await p.evaluate(() => __state());
  check('background: no arrow frames run while hidden', s.pending === 0);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')) });
  s = await p.evaluate(() => __state());
  check('return: compass restarted on return to Home', s.running && s.starts === 2, s);
  await p.evaluate(h => __feed({ available: true, heading: h, accuracy: 3 }), 100);
  await p.waitForTimeout(2500);
  s = await p.evaluate(() => __state());
  check('return: needle follows readings again', s.live && Math.abs(wrap(s.needle - (bearing - 100))) < 0.1, { needle: s.needle });
  // 5. Leave Home and come back.
  await p.evaluate(() => prayerHome());
  await frames(p, 2);
  s = await p.evaluate(() => __state());
  check('navigation: leaving Home stops compass and loop', !s.running && !s.raf && s.pending === 0 && s.stops > stopsBg, s);
  await p.evaluate(() => __feed({ available: true, heading: 30 })); // a late reading after leaving must not restart anything
  await frames(p, 2);
  s = await p.evaluate(() => __state());
  check('navigation: late reading after leaving starts no loop', !s.raf && s.pending === 0, s);
  await p.evaluate(() => home());
  await p.waitForTimeout(400);
  s = await p.evaluate(() => __state());
  check('navigation: back on Home, compass restarted', s.running && s.starts === 3, s);
  // Open the full qibla page from the arrow, then back.
  await p.evaluate(() => hqOpen());
  await frames(p, 2);
  s = await p.evaluate(() => __state());
  check('qibla page: home arrow loop stopped', !s.raf && s.pending === 0, s);
  await p.evaluate(() => home()); await p.waitForTimeout(400);
  // 6. Orientation change while live.
  await p.evaluate(h => __feed({ available: true, heading: h, accuracy: 3 }), 200);
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(300);
  await p.evaluate(h => __feed({ available: true, heading: h, accuracy: 3 }), 210); // the shell re-reports after rotating
  await p.waitForTimeout(2500);
  s = await p.evaluate(() => __state());
  check('orientation: needle follows reading after rotation', Math.abs(wrap(s.needle - (bearing - 210))) < 0.1, { needle: s.needle });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  // 7. Phone moves again after a still period: the loop wakes and runs every frame while readings stream.
  await p.waitForTimeout(1500);
  const idleTicks = await p.evaluate(() => __hq.ticks); await p.waitForTimeout(1000);
  const idleAfter = await p.evaluate(() => __hq.ticks);
  const moveTicks0 = idleAfter;
  await p.evaluate(() => new Promise(r => { let h = 0, n = 0; const t = setInterval(() => { __feed({ available: true, heading: (h += 3) % 360, accuracy: 3 }); if (++n >= 60) { clearInterval(t); r() } }, 16) }));
  const moveTicks = (await p.evaluate(() => __hq.ticks)) - moveTicks0;
  await p.waitForTimeout(2500);
  s = await p.evaluate(() => __state());
  check('moving again: needle follows a turning phone every frame (≥45 frames in ~1 s of readings)', moveTicks >= 45, { idleFramesPerSecond: idleAfter - idleTicks, framesWhileTurning: moveTicks });
  check('moving again: needle settles on the last reading', Math.abs(wrap(s.needle - (bearing - s.heading))) < 0.1, { needle: s.needle, heading: s.heading });
  // 8. Sensor unavailable, then back (calibration done / sensor permission granted): readings make the arrow live again.
  await p.evaluate(() => __feed({ available: false }));
  await p.waitForTimeout(1500);
  await p.evaluate(() => __feed({ available: true, heading: 45, accuracy: 3 }));
  await p.waitForTimeout(2500);
  s = await p.evaluate(() => __state());
  check('sensor back: arrow live again and on bearing - heading', s.live && Math.abs(wrap(s.needle - (bearing - 45))) < 0.1, { live: s.live, needle: s.needle });
  // 9. Location changes while Home is open (permission granted, new city). Existing behaviour, same before and after:
  //    the arrow keeps the direction it started with until Home is opened again or the app comes back to the front.
  await p.evaluate(() => { const st = JSON.parse(localStorage.prayerSettings); Object.assign(st, { city: 'جدة', latitude: 21.4858, longitude: 39.1925 }); localStorage.prayerSettings = JSON.stringify(st); try { prayerData = null } catch (e) {} window.onAutomaticLocationChanged?.() });
  await p.waitForTimeout(300);
  s = await p.evaluate(() => __state());
  const keptBearing = Math.abs(s.bearing - bearing) < 1e-9;
  console.log('INFO  location changed on Home: arrow bearing ' + (keptBearing ? 'kept until next start (existing behaviour)' : 'updated at once'), { bearing: s.bearing });
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')) });
  await p.evaluate(h => __feed({ available: true, heading: h, accuracy: 3 }), 45);
  await p.waitForTimeout(2500);
  s = await p.evaluate(() => __state());
  const jeddah = await p.evaluate(() => qiblaBearing(21.4858, 39.1925));
  check('location changed: after returning to the app the arrow uses the new city', Math.abs(s.bearing - jeddah) < 1e-9 && Math.abs(wrap(s.needle - (jeddah - 45))) < 0.1, { bearing: s.bearing, jeddah, needle: s.needle });
  check('one loop: never more than one arrow frame pending (whole run)', (await p.evaluate(() => __hq.maxPending)) <= 1, { max: await p.evaluate(() => __hq.maxPending) });
  check('no page errors (location run)', errors.length === 0, errors);
  await ctx.close();

  // 7. No location saved: no native compass, arrow at rest, not live.
  // With no saved city the app falls back to Riyadh (defaultPrayerSettings), so the arrow still runs: that is existing
  // behaviour. The case with no coordinates at all is reached here by reading settings without latitude/longitude.
  ({ ctx, p, errors } = await boot(browser, base, { withCoords: false }));
  s = await p.evaluate(() => __state());
  check('no saved city: falls back to the default city (existing behaviour)', s.bearing !== null, { bearing: s.bearing });
  await p.evaluate(() => { const orig = readPrayerData; window.readPrayerData = () => ({ settings: { confirmed: false } }); hqStop(); hqStart(); window.readPrayerData = orig; });
  await p.waitForTimeout(1000);
  s = await p.evaluate(() => __state());
  check('no coordinates: native compass not started, arrow at rest, not live', s.starts === 0 && !s.running && s.bearing === null && s.live === false && Math.abs(wrap(s.needle ?? 0)) < 0.1, s);
  await p.evaluate(() => __feed({ available: true, heading: 90 }));
  await frames(p, 3);
  s = await p.evaluate(() => __state());
  check('no coordinates: a stray reading does not make the arrow live', s.live === false, s);
  check('no page errors (no-location run)', errors.length === 0, errors);
  await ctx.close();
}

async function measure(browser, base) {
  const out = {};
  for (const [name, withCoords, prep] of [
    ['no coordinates', true, p => p.evaluate(() => { const o = readPrayerData; window.readPrayerData = () => ({ settings: {} }); hqStop(); hqStart(); window.readPrayerData = o })],
    ['no saved city (default Riyadh), no bridge', false, null],
    ['location, no compass reading (sensor waiting)', true, p => p.evaluate(() => { hqStop(); hqStart(); __feed({ available: true, waiting: true }) })],
    ['location, no sensor', true, p => p.evaluate(() => { hqStop(); hqStart(); __feed({ available: false }) })],
    ['live, phone turning (60 readings/s)', true, p => p.evaluate(() => { hqStop(); hqStart(); let h = 0; window.__turn = setInterval(() => __feed({ available: true, heading: (h += 1.5) % 360, accuracy: 3 }), 16); setTimeout(() => clearInterval(__turn), 6000) })],
    ['live, phone still', true, p => p.evaluate(() => { hqStop(); hqStart(); __feed({ available: true, heading: 120, accuracy: 3 }) })],
  ]) {
    const { ctx, p, cdp, errors } = await boot(browser, base, { withCoords });
    if (prep) await prep(p);
    await p.waitForTimeout(2000);
    out[name] = { ...(await window3s(p, cdp)), errors: errors.length };
    await ctx.close();
  }
  return out;
}

(async () => {
  const server = await serve(), base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  console.log('root:', ROOT, ' cpu x' + CPU);
  if (!MEASURE_ONLY) await behaviour(browser, base);
  const rounds = [];
  for (let i = 0; i < ROUNDS; i++) { const m = await measure(browser, base); rounds.push(m); console.log('measure', i + 1, JSON.stringify(m)); }
  await browser.close(); server.close();
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ root: ROOT, cpu: CPU, results, rounds }, null, 1));
  if (!MEASURE_ONLY) console.log(fail.length ? `\n${fail.length} FAILED: ${fail.join(' | ')}` : `\nall ${results.length} checks passed`);
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
