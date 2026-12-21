#!/usr/bin/env node
// Start-up on an Android emulator (or a phone on adb): from launch to a real, successful touch.
// Test builds only: it needs a debuggable APK (start-up marks in the log, WebView DevTools, and the
// "launchMinimumMs" intent extra). Nothing here is used by, or shipped in, a release build.
//
// Usage: node android/qa/perf/emulator-startup.cjs --plan PLAN.json --out DIR
// PLAN: { "rounds": 5, "configs": [{ "name": "A-5000", "pkg": "com.mushafi.app.test3", "min": 5000, "cases": [...] }, ...],
//         "cases": ["cold", "warm", "resume", "offline", "widget", "notify", "rotate", "background", "new"],
//         "roundsFor": { "widget": 3 }, "memory": true, "memoryRounds": 3, "frames": ["A-5000", "B-1500"] }
// A config without "cases" takes part in every case. "new" (first run: storage cleared) is best last.
// Per run, ms from the process start (cold, new, offline, widget, notify) or from the launch command (warm, resume):
//   splashShown webStart firstContent coreReady coreDrawn splashHideStart splashHidden  native marks (MushafiStartup log)
//   fcp                     first contentful paint of the app page (WebView)
//   touchOk                 the real tap (adb input) that opened a screen: Home → المصحف (bottom bar). Taps go out from
//                           the moment the page exists; the launch screen swallows them until it has gone. touchDrawn:
//                           that screen drawn. touchClicks: taps that reached the page by then (busy page: more than 1)
//   mushafPage              the first Quran page drawn, after a second real tap on «أكمل من حيث وقفت»
//   routeShown              widget/notification cases: the screen the launch asked for is drawn, without a tap
// Rounds alternate configs (A, B, C, ... then again) so slow drift of the emulator hits all of them alike.
const { execFileSync, spawn } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http');

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const PLAN = JSON.parse(fs.readFileSync(opt('plan'), 'utf8')), OUT = opt('out', 'startup-results');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (a, timeout = 60000) => { try { return execFileSync('adb', a, { encoding: 'utf8', timeout, maxBuffer: 64 << 20 }); } catch (e) { return (e.stdout || '') + (e.stderr || ''); } };
const sh = (cmd, timeout) => adb(['shell', cmd], timeout);
const log = (...a) => { const line = a.join(' '); console.log(line); fs.appendFileSync(path.join(OUT, 'log.txt'), line + '\n'); };
const ACT = 'com.mushafi.app.MainActivity';
// device wall clock in ms, read in the same shell command as the launch
const EPOCH = 'echo ${EPOCHREALTIME:-$(date +%s).000000}';
const epochMs = s => { const x = /(\d{10})\.(\d{3})/.exec(s); return x ? +(x[1] + x[2]) : 0; };
const PERMS = ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'];
// A returning reader (welcome done, Riyadh chosen), written into the app's own storage through DevTools.
async function seed(c) {
  sh('pm clear ' + c.pkg); for (const p of PERMS) sh(`pm grant ${c.pkg} android.permission.${p}`);
  sh(`am start -n ${c.pkg}/${ACT}`); const page = await devtools(c.pkg, u => /\/assets\/index\.html/.test(u), 20000);
  if (!page) { log('seed: no devtools', c.name); return false; }
  await sleep(3000);
  const ok = await page.evaluate(`(() => { Object.assign(localStorage, { mushafiWelcomeCompleted: '1', mushafiFirstTourPending: '0', appLanguage: 'ar', pageTurnChosen: '1', mushafZoomTip: '1', tkSettings: JSON.stringify({ setup: true, auto: false }) });
    localStorage.prayerSettings = JSON.stringify({ version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) });
    try { AndroidReader.setLaunchWelcomed(true) } catch (e) {} return localStorage.mushafiWelcomeCompleted; })()`);
  page.close(); await sleep(1500); sh('am force-stop ' + c.pkg); await sleep(1500);
  log('seeded', c.name, ok); return ok === '1';
}

// ---- DevTools of the app's WebViews (debuggable builds only) ----
let port = 9300;
function getJSON(url, timeout = 3000) {
  return new Promise(res => { const q = http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { res(null); } }); }); q.on('error', () => res(null)); q.setTimeout(timeout, () => { q.destroy(); res(null); }); });
}
async function devtools(pkg, match, until = 12000) {
  const end = Date.now() + until;
  while (Date.now() < end) {
    const pid = sh('pidof ' + pkg, 5000).trim().split(/\s+/)[0];
    if (pid) {
      const p = ++port; adb(['forward', 'tcp:' + p, 'localabstract:webview_devtools_remote_' + pid], 5000);
      const list = await getJSON('http://127.0.0.1:' + p + '/json/list');
      const t = list && list.find(x => x.type === 'page' && match(x.url || ''));
      if (t) return await cdp(t.webSocketDebuggerUrl);
      adb(['forward', '--remove', 'tcp:' + p], 5000);
    }
    await sleep(60);
  }
  return null;
}
function cdp(url) {
  return new Promise(res => {
    const ws = new WebSocket(url); let id = 0; const wait = new Map();
    const call = (method, params = {}, timeout = 8000) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); setTimeout(() => { if (wait.has(i)) { wait.delete(i); r({ error: 'timeout' }); } }, timeout); });
    const evaluate = async (expression, timeout) => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, timeout); return r.result && r.result.result ? r.result.result.value : undefined; };
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
    ws.onopen = () => res({ call, evaluate, close: () => { try { ws.close(); } catch (e) {} } });
    ws.onerror = () => res(null);
    setTimeout(() => res(null), 5000);
  });
}
// In the app page: when each screen change lands (#app redrawn under another view), each click, the first Quran page.
const HOOK = `(() => { if (window.__perf) return 'again'; const P = window.__perf = { views: [], clicks: [], v0: typeof view !== 'undefined' ? view : null, at: performance.timeOrigin + performance.now() };
  const v = () => typeof view !== 'undefined' ? view : null, t = () => performance.timeOrigin + performance.now();
  addEventListener('click', e => P.clicks.push(performance.timeOrigin + e.timeStamp), true);
  P.last = P.v0; const look = () => { const cur = v(); if (cur !== P.last) { P.last = cur; const e = [cur, t(), 0]; P.views.push(e); requestAnimationFrame(() => requestAnimationFrame(() => { e[2] = t(); })); }
    if (!P.reader && document.querySelector('#app .mushaf-reader')) { P.reader = t(); requestAnimationFrame(() => requestAnimationFrame(() => P.readerDrawn = t())); } };
  new MutationObserver(look).observe(document.body || document.documentElement, { childList: true, subtree: true }); look(); return 'ok'; })()`;
// The Android interface is scaled with CSS zoom (text-size.js). WebView before 128 gives element boxes without that zoom;
// later ones give them on the screen already. ZOOMED turns a box centre into the point on the screen either way.
// The root element is left out: on WebView 113 its computed zoom reads 2.75 (the screen density), which put every tap far off.
const ZOOMED = `const zoomed = e => { const v = +((/Chrome\\/(\\d+)/.exec(navigator.userAgent) || [])[1] || 999); let z = 1; if (v < 128) for (let a = e; a && a !== document.documentElement; a = a.parentElement) z *= parseFloat(getComputedStyle(a).zoom) || 1;
  const r = e.getBoundingClientRect(); return { x: (r.left + r.width / 2) * z, y: (r.top + r.height / 2) * z, w: r.width }; };`;
const CENTER = sel => `(() => { ${ZOOMED} const e = ${sel}; if (!e) return null; const c = zoomed(e); return [Math.round(c.x * devicePixelRatio), Math.round(c.y * devicePixelRatio)]; })()`;
// the bottom bar's «المصحف» only once it is on the screen and nothing in the page covers it (early on it can sit below the edge)
const NAV_MUSHAF = `(() => { ${ZOOMED} const e = document.getElementById('n-quran'); if (!e) return null; const { x, y, w } = zoomed(e);
  if (!w || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null; const hits = h => h && (e.contains(h) || h.contains(e)), r = e.getBoundingClientRect();
  if (!hits(document.elementFromPoint(x, y)) && !hits(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) return null;
  return [Math.round(x * devicePixelRatio), Math.round(y * devicePixelRatio)]; })()`;
const CONTINUE = CENTER(`[...document.querySelectorAll('#app button,#app [onclick]')].find(b => /أكمل من حيث وقفت/.test(b.textContent))`);

// ---- taps: two loops on the phone, a little apart, each `input tap` takes a few hundred ms on an emulator ----
const DIAG = !!process.env.STARTUP_DIAG;
function tapper(xy) {
  let said = '';
  const kids = [0, 140].map(delay => { const k = spawn('adb', ['shell', `: mushafitap; sleep ${delay / 1000}; for i in $(seq 1 120); do input tap ${xy[0]} ${xy[1]}; echo tap $i; done`], { stdio: ['ignore', 'pipe', 'pipe'] });
    k.stdout.on('data', d => said += d); k.stderr.on('data', d => said += d); return k; });
  return () => { kids.forEach(k => { try { k.kill('SIGKILL'); } catch (e) {} }); sh('pkill -f mushafitap', 5000); return said; };
}
function marks(pkgPid) {
  const out = adb(['logcat', '-d', '-v', 'brief', '-s', 'MushafiStartup:I'], 15000), m = {};
  let process0 = 0;
  for (const line of out.split('\n')) { const x = /MushafiStartup\(\s*\d+\):\s+(\S+) at=(\d+)(?: process=(\d+))?/.exec(line); if (!x) continue; if (!(x[1] in m)) m[x[1]] = +x[2]; if (x[3] && !process0) process0 = +x[3]; }
  return { m, process0, count: (out.match(/ web-start /g) || []).length };
}
const round1 = v => v == null || !isFinite(v) ? null : Math.round(v);

async function prepare(c, kind) {
  sh('settings put global always_finish_activities ' + (kind === 'warm' ? 1 : 0));
  if (kind === 'offline') { sh('svc wifi disable; svc data disable'); } else { sh('svc wifi enable; svc data enable'); }
  if (kind === 'warm' || kind === 'resume') {
    // the process is alive: open the app once, wait until it settles, then leave it (Home key)
    sh('am force-stop ' + c.pkg); await sleep(1500); adb(['logcat', '-c'], 10000);
    sh(`am start -n ${c.pkg}/${ACT} --el launchMinimumMs ${c.min}`);
    const until = Date.now() + 100000; while (Date.now() < until && !('splash-hidden' in marks().m)) await sleep(1000);
    await sleep(3000);
    sh('input keyevent KEYCODE_HOME'); await sleep(2500);
  } else {
    if (kind === 'new') sh('pm clear ' + c.pkg); else sh('am force-stop ' + c.pkg);
    await sleep(2500);
  }
  adb(['logcat', '-c'], 10000);
}

async function run(c, kind, round, opts = {}) {
  await prepare(c, kind);
  const extra = kind === 'widget' ? ' --es widgetRoute reader' : kind === 'notify' ? ' --es dailyReminderKind morning' : '';
  const t0 = epochMs(sh(`${EPOCH}; am start -n ${c.pkg}/${ACT} --el launchMinimumMs ${c.min}${extra} >/dev/null`));
  // rotate: the phone turns to landscape 0.8 s into the launch; background: the Home key at 0.8 s, back to the app 3 s later
  if (kind === 'rotate') { await sleep(800); sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); }
  if (kind === 'background') { await sleep(800); sh('input keyevent KEYCODE_HOME'); await sleep(3000); sh(`am start -n ${c.pkg}/${ACT}`); }
  const frames = opts.frames ? spawn('bash', ['-c', `for i in $(seq -w 1 40); do adb exec-out screencap -p > "${opts.frames}/f$i.png"; done`], { stdio: 'ignore' }) : null;
  const page = await devtools(c.pkg, u => /\/assets\/index\.html/.test(u));
  const r = { config: c.name, kind, round, t0, hooked: false };
  if (!page) { r.error = 'no devtools'; return r; }
  r.hooked = await page.evaluate(HOOK);
  let stop = null, xy = null, end = Date.now() + 90000;
  if (kind !== 'new' && kind !== 'widget' && kind !== 'notify') {
    // the bottom bar's place does not depend on readiness: wait until the page knows it, then tap there until a screen opens
    while (!xy && Date.now() < end) { xy = await page.evaluate(NAV_MUSHAF, 2000); if (!xy) await sleep(50); }
    if (DIAG) log('diag xy', JSON.stringify(xy), 'at', Date.now() - t0, JSON.stringify(await page.evaluate(`[devicePixelRatio, innerWidth, innerHeight, screen.width, screen.height, (() => { const e = document.getElementById('n-quran'); if (!e) return 'no n-quran'; const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [r.left, r.top, r.width, r.height, h && (h.id || h.className || h.tagName)]; })()]`, 5000)));
    if (xy) stop = tapper(xy);
    // keep tapping where the button is now: if it moves (layout still settling), aim again
    let checked = Date.now();
    while (Date.now() < end) { const ok = await page.evaluate(`window.__perf.views.some(v => v[0] === 'mushaf' && v[2])`, 2000); if (ok) break;
      if (Date.now() - checked > 1000) { checked = Date.now(); const now = await page.evaluate(NAV_MUSHAF, 2000); if (now && xy && (now[0] !== xy[0] || now[1] !== xy[1])) { if (stop) stop(); xy = now; stop = tapper(xy); if (DIAG) log('diag re-aim', JSON.stringify(xy), 'at', Date.now() - t0); } }
      await sleep(100); }
    if (stop) { const said = stop(); if (DIAG) log('diag taps said', JSON.stringify(said.slice(-300)), 'lines', (said.match(/tap \d+/g) || []).length, 'clicks', await page.evaluate('window.__perf.clicks.length', 3000), 'at', Date.now() - t0); }
    if (DIAG) { fs.writeFileSync(path.join(OUT, `diag-${c.name}-${kind}-${round}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { timeout: 20000, maxBuffer: 64 << 20 })); log('diag focus', sh('dumpsys window | grep -E "mCurrentFocus|mFocusedApp"', 10000).trim().replace(/\s+/g, ' ')); }
    await sleep(700);
    const cont = await page.evaluate(CONTINUE, 3000);
    if (cont) { sh(`input tap ${cont[0]} ${cont[1]}`); const e2 = Date.now() + 15000; while (Date.now() < e2 && !(await page.evaluate('window.__perf.readerDrawn', 2000))) await sleep(100); }
  } else {
    const want = kind === 'widget' ? `!!window.__perf.readerDrawn` : kind === 'notify' ? `window.__perf.views.some(v => v[0] && v[0] !== 'home' && v[2])` : `!!document.querySelector('.wv-scr.on')`;
    while (Date.now() < end && !(await page.evaluate(want, 2000))) await sleep(100);
    // first run: the welcome screen can be on long before the launch screen goes; wait for that too
    if (kind === 'new') while (Date.now() < end && !('splash-hidden' in marks().m)) await sleep(1000);
  }
  await sleep(opts.frames ? 1500 : 300);
  if (kind === 'rotate') { fs.writeFileSync(path.join(OUT, `rotate-${c.name}-${round}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { timeout: 20000, maxBuffer: 64 << 20 })); sh('settings put system user_rotation 0'); }
  const P = await page.evaluate(`(() => { const p = window.__perf; const fcp = performance.getEntriesByName('first-contentful-paint')[0]; const ready = performance.getEntriesByName('mushafi-core-ready')[0];
    return { ...p, origin: performance.timeOrigin, fcp: fcp ? performance.timeOrigin + fcp.startTime : 0, ready: ready ? performance.timeOrigin + ready.startTime : 0, view: typeof view !== 'undefined' ? view : null, booting: document.documentElement.classList.contains('app-booting'), webView: (/Chrome\\/(\\d+)/.exec(navigator.userAgent) || [])[1] || null }; })()`, 5000) || {};
  page.close();
  if (frames) { try { frames.kill('SIGKILL'); } catch (e) {} }
  const { m, process0, count } = marks();
  // a process start from before this launch (an older process still logging) is not this run's: count from the launch then
  const fresh = process0 && process0 > t0 - 1500 && process0 < t0 + 20000;
  const base = (kind === 'warm' || kind === 'resume' || !fresh) ? t0 : process0;
  const rel = v => v ? round1(v - base) : null;
  Object.assign(r, { base: base === t0 ? 'launch' : 'process', launchToProcess: fresh ? process0 - t0 : null,
    splashShown: rel(m['splash-shown']), webStart: rel(m['web-start']), firstContent: rel(m['web-first-content']), fcp: rel(P.fcp),
    coreReady: rel(m['core-ready']), coreDrawn: rel(m['core-drawn']), splashHideStart: rel(m['splash-hide-start']), splashHidden: rel(m['splash-hidden']),
    viewAtHook: P.v0, view: P.view, booting: P.booting, webView: P.webView, pageLoads: count, clicksSeen: (P.clicks || []).length });
  const hit = (P.views || []).find(v => v[0] === 'mushaf' && v[2]);
  if (hit) { const clicks = (P.clicks || []).filter(t => t <= hit[1] + 5); r.touchOk = rel(clicks.length ? clicks[clicks.length - 1] : hit[1]); r.touchDrawn = rel(hit[2]); r.touchClicks = clicks.length; }
  r.mushafPage = rel(P.readerDrawn);
  // did a tap open the old Quran screen (before the new Mushaf screen existed)?
  r.oldScreen = (P.views || []).some(v => v[0] === 'quran'); r.views = (P.views || []).map(v => v[0]);
  r.failures = Object.keys(m).filter(k => /failed/.test(k));
  if (kind === 'notify' || kind === 'widget') { const v = (P.views || []).find(v => v[0] && v[0] !== 'home' && v[2]); r.routeShown = kind === 'widget' ? rel(P.readerDrawn) : v ? rel(v[2]) : null; r.routeView = v ? v[0] : null; }
  return r;
}

// ---- memory and CPU after the launch screen has gone, and what the launch WebView still holds ----
async function memory(c) {
  sh('settings put global always_finish_activities 0; svc wifi enable; svc data enable');
  for (const p of new Set(PLAN.configs.map(x => x.pkg))) sh('am force-stop ' + p); await sleep(2500); adb(['logcat', '-c'], 10000);
  // after the launch screen has really gone (its mark in the log), not after a fixed time: slow devices take far longer
  sh(`am start -n ${c.pkg}/${ACT} --el launchMinimumMs ${c.min}`);
  const until = Date.now() + 100000; let hidden = false;
  while (Date.now() < until && !(hidden = 'splash-hidden' in marks().m)) await sleep(1000);
  await sleep(5000);
  const pid = sh('pidof ' + c.pkg).trim();
  const pss = s => { const x = /TOTAL PSS:\s+(\d+)/.exec(s) || /TOTAL\s+(\d+)/.exec(s); return x ? +x[1] : null; };
  const app = pss(sh('dumpsys meminfo ' + c.pkg, 30000));
  // WebView renderers are isolated processes: read them from the system-wide list (only this app runs a WebView now)
  const all = sh('dumpsys meminfo', 60000), byProc = all.slice(all.indexOf('Total PSS by process'), all.indexOf('Total PSS by OOM'));
  const rend = byProc.split('\n').filter(l => /sandboxed_process|privileged_process/.test(l)).map(l => { const x = /([\d,]+)K:\s+(\S+)/.exec(l); return x ? +x[1].replace(/,/g, '') : null; }).filter(Boolean);
  const ticks = p => { const s = sh('cat /proc/' + p + '/stat').split(' '); return +s[13] + +s[14]; };
  const procs = [pid].filter(Boolean), before = procs.map(ticks); await sleep(10000); const after = procs.map(ticks);
  const cpu = procs.map((p, i) => after[i] - before[i]);
  const splash = await devtools(c.pkg, u => /startup-loading\.html/.test(u), 4000);
  let launchPage = null;
  if (splash) {
    launchPage = await splash.evaluate(`(async () => { const a = document.getAnimations(); let frames = 0; const t = performance.now(); await new Promise(r => { const f = () => { frames++; if (performance.now() - t < 1000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); setTimeout(r, 1500); });
      return { animations: a.length, running: a.filter(x => x.playState === 'running').length, framesPerSecond: frames, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, nodes: document.getElementsByTagName('*').length, hidden: document.hidden, visibility: document.visibilityState }; })()`, 6000);
    const heap = await splash.call('Runtime.getHeapUsage'); if (heap.result) launchPage.heapUsedMB = +(heap.result.usedSize / 1048576).toFixed(1);
    splash.close();
  }
  return { config: c.name, hidden, appPssKB: app, rendererPssKB: rend, cpuTicks10s: cpu, launchPage };
}

(async () => {
  const results = [], mem = [];
  const cases = PLAN.cases || ['cold'], rounds = PLAN.rounds || 5;
  for (const kind of cases) {
    const configs = PLAN.configs.filter(c => !c.cases || c.cases.includes(kind)), n = PLAN.roundsFor && PLAN.roundsFor[kind] || rounds;
    if (kind !== 'new') for (const pkg of new Set(configs.map(c => c.pkg))) await seed(configs.find(c => c.pkg === pkg));
    for (const c of configs) { log('warm-up', c.name, kind); await run(c, kind === 'new' ? 'cold' : kind, -1).catch(e => log('warm-up error', e.message)); }
    for (let i = 0; i < n; i++) for (const c of configs) {
      const r = await Promise.race([run(c, kind, i).catch(e => ({ config: c.name, kind, round: i, error: e.message })), sleep(180000).then(() => ({ config: c.name, kind, round: i, error: 'timeout' }))]);
      results.push(r); log(JSON.stringify(r)); fs.writeFileSync(path.join(OUT, 'runs.json'), JSON.stringify(results, null, 1));
    }
  }
  sh('svc wifi enable; svc data enable; settings put global always_finish_activities 0');
  if (PLAN.memory) for (const pkg of new Set(PLAN.configs.map(c => c.pkg))) await seed(PLAN.configs.find(c => c.pkg === pkg));
  if (PLAN.memory) for (let i = 0; i < (PLAN.memoryRounds || 3); i++) for (const c of PLAN.configs.filter(c => !c.cases || c.cases.includes('cold'))) {
    const m = await Promise.race([memory(c).catch(e => ({ config: c.name, error: e.message })), sleep(170000).then(() => ({ config: c.name, error: 'timeout' }))]);
    mem.push(m); log(JSON.stringify(m)); fs.writeFileSync(path.join(OUT, 'memory.json'), JSON.stringify(mem, null, 1));
  }
  for (const name of PLAN.frames || []) {
    const c = PLAN.configs.find(x => x.name === name); if (!c) continue; await seed(c);
    const dir = path.join(OUT, 'frames-' + name); fs.mkdirSync(dir, { recursive: true });
    const r = await run(c, 'cold', 0, { frames: dir }).catch(e => ({ error: e.message })); log('frames', name, JSON.stringify(r));
    fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify(r, null, 1));
  }
  log('done');
})();
