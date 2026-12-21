#!/usr/bin/env node
// Start-up checks on an Android emulator, test builds only (debuggable: start-up marks in the log, WebView DevTools).
// Every step has its own time limit; each result is written as one JSON line at once (log.txt + stdout).
//
//   node android/qa/perf/emulator-verify.cjs --steps tap,renderer,script,stall --out DIR
//
// tap       Where the bottom bar's «المصحف» is, from the rendering engine's own layout (DevTools DOM.getContentQuads:
//           where it is drawn, CSS zoom included), marked on a real screenshot; UI Automator is tried as well (it sees
//           the WebView's page only when accessibility exposes it). Compared with the page's own box (with and without
//           the CSS zoom); one real tap at the drawn place: did it reach the
//           app, the right element, and open the final Mushaf screen? Where the touch landed in the page's coordinates
//           against the element's box (the same check the page turn, the tasbeeh and the adhkar cards rely on),
//           and one page-turn swipe in the reader. B, launch screen minimum 1500 ms.
// nav       Real taps on each bottom-bar tab where it is drawn: its centre and 30 % of its width either side. Which screen
//           opens? (On WebView before 128 the bar compares touch x with boxes given before the CSS zoom.)
// renderer  The page renderer killed during start-up, twice within 30 s: rebuilt once by itself, then held with the
//           renderer message and a retry; the retry tapped: the app starts. Needs adb root (emulator images have it).
// script    A build whose start-up throws (D): the launch screen says so at once, no 30 s wait.
// stall     A build whose page hangs 3 s in (E): the launch screen reports a stall, not before 30 s.
// panel     The failure panel itself, shown at once in a test build (--ei launchFailurePreview N, no page loaded):
//           screenshots per reason in Arabic light and dark, English, Urdu and with large text (font_scale 1.3).
// retry     D again: the panel's retry tapped once: exactly one new page load, then no other load for 30 s.
// compat    A build with a script this WebView cannot parse (F): the panel asks for a WebView update (reason 6).
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const OUT = opt('out', 'verify-results'), STEPS = opt('steps', 'tap').split(',');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (a, timeout = 60000) => { try { return execFileSync('adb', a, { encoding: 'utf8', timeout, maxBuffer: 64 << 20 }); } catch (e) { return (e.stdout || '') + (e.stderr || ''); } };
const sh = (cmd, timeout) => adb(['shell', cmd], timeout);
const log = (...a) => { const line = a.join(' '); console.log(line); fs.appendFileSync(path.join(OUT, 'log.txt'), line + '\n'); };
const result = r => log(JSON.stringify(r));
const shot = name => { try { fs.writeFileSync(path.join(OUT, name + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { timeout: 20000, maxBuffer: 64 << 20 })); } catch (e) {} };
const ACT = 'com.mushafi.app.MainActivity';
const PKG = { B: 'com.mushafi.app.test2', D: 'com.mushafi.app.test5', E: 'com.mushafi.app.test6', F: 'com.mushafi.app.test7' };

let port = 9400;
function getJSON(url, timeout = 3000) {
  return new Promise(res => { const q = http.get(url, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { res(null); } }); }); q.on('error', () => res(null)); q.setTimeout(timeout, () => { q.destroy(); res(null); }); });
}
async function devtools(pkg, until = 20000) {
  const end = Date.now() + until;
  while (Date.now() < end) {
    const pid = sh('pidof ' + pkg, 5000).trim().split(/\s+/)[0];
    if (pid) { const p = ++port; adb(['forward', 'tcp:' + p, 'localabstract:webview_devtools_remote_' + pid], 5000);
      const list = await getJSON('http://127.0.0.1:' + p + '/json/list'), t = list && list.find(x => x.type === 'page' && /\/assets\/index\.html/.test(x.url || ''));
      if (t) return await cdp(t.webSocketDebuggerUrl); adb(['forward', '--remove', 'tcp:' + p], 5000); }
    await sleep(100);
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
    ws.onerror = () => res(null); setTimeout(() => res(null), 5000);
  });
}
function marks() {
  const out = adb(['logcat', '-d', '-v', 'brief', '-s', 'MushafiStartup:I'], 15000), m = {}, all = [];
  for (const line of out.split('\n')) { const x = /MushafiStartup\(\s*\d+\):\s+(\S+) at=(\d+)/.exec(line); if (!x) continue; all.push(x[1]); if (!(x[1] in m)) m[x[1]] = +x[2]; }
  return { m, all };
}
async function until(test, ms, every = 1000) { const end = Date.now() + ms; while (Date.now() < end) { const v = await test(); if (v) return v; await sleep(every); } return null; }
async function seed(pkg) {
  sh('pm clear ' + pkg); sh(`am start -n ${pkg}/${ACT}`); const page = await devtools(pkg, 30000);
  if (!page) { log('seed: no devtools', pkg); return false; }
  await sleep(3000);
  const ok = await page.evaluate(`(() => { Object.assign(localStorage, { mushafiWelcomeCompleted: '1', mushafiFirstTourPending: '0', appLanguage: 'ar', pageTurnChosen: '1', mushafZoomTip: '1', tkSettings: JSON.stringify({ setup: true, auto: false }) });
    try { AndroidReader.setLaunchWelcomed(true) } catch (e) {} return localStorage.mushafiWelcomeCompleted; })()`);
  page.close(); await sleep(1500); sh('am force-stop ' + pkg); await sleep(1500); log('seeded', pkg, ok); return ok === '1';
}
async function cold(pkg, min = 1500) {
  sh('am force-stop ' + pkg); await sleep(2000); adb(['logcat', '-c'], 10000);
  const t0 = Date.now(); sh(`am start -n ${pkg}/${ACT} --el launchMinimumMs ${min}`); return t0;
}
// UI Automator: the accessibility tree of the whole screen, the WebView's page included
function uiNodes() {
  sh('uiautomator dump /sdcard/ui.xml', 60000); const xml = sh('cat /sdcard/ui.xml', 20000); fs.writeFileSync(path.join(OUT, 'ui-' + Date.now() + '.xml'), xml);
  return [...xml.matchAll(/<node [^>]*?text="([^"]*)"[^>]*?class="([^"]*)"[^>]*?content-desc="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)]
    .map(m => ({ text: m[1], cls: m[2], desc: m[3], x0: +m[4], y0: +m[5], x1: +m[6], y1: +m[7] }));
}

async function stepTap() {
  const pkg = PKG.B; if (!await seed(pkg)) return result({ step: 'tap', error: 'seed failed' });
  const t0 = await cold(pkg); const hidden = await until(() => marks().m['splash-hidden'], 150000);
  const mk = marks(); result({ step: 'tap', part: 'start', hidden: !!hidden, failures: mk.all.filter(n => /failed/.test(n)), marks: Object.keys(mk.m) });
  const page = await devtools(pkg, 20000); if (!page) return result({ step: 'tap', error: 'no devtools' });
  await sleep(3000);
  // 1. where is «المصحف»: the engine's layout (content quads), UI Automator, and the page's own box (raw, times the CSS zoom of its ancestors)
  const doc = await page.call('DOM.getDocument', { depth: 0 }), q = await page.call('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#n-quran' });
  const quads = await page.call('DOM.getContentQuads', { nodeId: q.result && q.result.nodeId }), quad = quads.result && quads.result.quads && quads.result.quads[0];
  const nodes = uiNodes(), cand = nodes.filter(n => /المصحف/.test(n.text + ' ' + n.desc)).sort((a, b) => b.y0 - a.y0);
  const pageBox = await page.evaluate(`(() => { const e = document.getElementById('n-quran'), r = e.getBoundingClientRect(), zooms = []; for (let a = e; a && a.nodeType === 1; a = a.parentElement) zooms.push(a.tagName + ':' + getComputedStyle(a).zoom);
    let z = 1; for (let a = e; a && a !== document.documentElement; a = a.parentElement) z *= parseFloat(getComputedStyle(a).zoom) || 1;
    return { dpr: devicePixelRatio, inner: [innerWidth, innerHeight], chrome: (/Chrome\\/(\\d+)/.exec(navigator.userAgent) || [])[1], rect: [r.left, r.top, r.width, r.height].map(v => Math.round(v * 10) / 10), zooms, belowRoot: z, centreZoomed: [(r.left + r.width / 2) * z, (r.top + r.height / 2) * z].map(v => Math.round(v * 10) / 10), view, label: e.textContent.trim() }; })()`);
  if (!quad || !pageBox) { shot('tap-no-quad'); return result({ step: 'tap', error: 'no layout quad for #n-quran', quads }); }
  const qx = (quad[0] + quad[2] + quad[4] + quad[6]) / 4, qy = (quad[1] + quad[3] + quad[5] + quad[7]) / 4;
  // WebView 113 gives both the box and the quads before the CSS zoom (the first pass tapped off the screen with them);
  // the drawn place, checked by eye on the screenshot, is the box centre times the zoom below the root: tap there
  const x = Math.round(pageBox.centreZoomed[0] * pageBox.dpr), y = Math.round(pageBox.centreZoomed[1] * pageBox.dpr);
  fs.writeFileSync(path.join(OUT, 'tap-point.json'), JSON.stringify({ file: 'tap-before.png', x, y })); shot('tap-before');
  result({ step: 'tap', part: 'where', quadCss: quad.map(v => Math.round(v * 10) / 10), quadCentreCss: [qx, qy].map(v => Math.round(v * 10) / 10), tapPx: [x, y], uiautomator: cand.slice(0, 2), uiCount: nodes.length, page: pageBox,
    agree: Math.abs(pageBox.centreZoomed[0] - qx) < 3 && Math.abs(pageBox.centreZoomed[1] - qy) < 3 });
  // 2. the tap: did it reach the page, which element, where in the page's coordinates, inside that element's box?
  await page.evaluate(`(() => { window.__hits = []; const hubAt = typeof mushafHub === 'function' ? mushafHub : null; window.__hubAt = hubAt;
    for (const type of ['pointerdown', 'click']) addEventListener(type, e => { const t = e.target, el = t.closest && (t.closest('button,[onclick]') || t), r = el.getBoundingClientRect();
      __hits.push({ type, id: el.id || el.className || el.tagName, x: Math.round(e.clientX * 10) / 10, y: Math.round(e.clientY * 10) / 10, box: [r.left, r.top, r.right, r.bottom].map(v => Math.round(v * 10) / 10), inside: e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom }); }, true); return true; })()`);
  sh(`input tap ${x} ${y}`); await sleep(4000);
  const after = await page.evaluate(`({ hits: window.__hits, view, mushafEls: !!document.querySelector('#app .mushaf-hub, #app [class*=mushaf-hub]'), hubSame: typeof mushafHub === 'function' && mushafHub === window.__hubAt })`);
  shot('tap-after');
  result({ step: 'tap', part: 'tap', at: [x, y], reached: !!(after && after.hits && after.hits.length), right: !!(after && after.hits && after.hits.some(h => h.type === 'click' && h.id === 'n-quran')), view: after && after.view, finalMushaf: !!after && after.view === 'mushaf', hubSame: after && after.hubSame, hits: after && after.hits });
  // 3. one swipe in the reader: does the page turn?
  await page.evaluate(`(() => { window.__hits = []; showPage(3); return true; })()`); await sleep(6000);
  const before = await page.evaluate(`({ page: typeof currentPage !== 'undefined' ? currentPage : null, last: localStorage.lastPage, reader: !!document.querySelector('#app .mushaf-reader'), view })`);
  const [W, H] = (sh('wm size', 5000).match(/(\d+)x(\d+)/) || [0, 1080, 2280]).slice(1).map(Number);
  sh(`input swipe ${Math.round(W * .2)} ${Math.round(H * .5)} ${Math.round(W * .85)} ${Math.round(H * .5)} 250`); await sleep(3000);
  const turned = await page.evaluate(`({ page: typeof currentPage !== 'undefined' ? currentPage : null, last: localStorage.lastPage, view, hits: window.__hits.slice(0, 2) })`);
  shot('tap-swipe');
  result({ step: 'tap', part: 'swipe', before, after: turned, turned: !!before && !!turned && (before.page !== turned.page || before.last !== turned.last) });
  page.close();
}

async function stepNav() {
  const pkg = PKG.B; if (!await seed(pkg)) return result({ step: 'nav', error: 'seed failed' });
  await cold(pkg); await until(() => marks().m['splash-hidden'], 150000); const page = await devtools(pkg, 20000); if (!page) return result({ step: 'nav', error: 'no devtools' });
  await sleep(3000);
  const tabs = await page.evaluate(`(() => { const z = e => { let k = 1; for (let a = e; a && a !== document.documentElement; a = a.parentElement) k *= parseFloat(getComputedStyle(a).zoom) || 1; return k; };
    return ['n-home', 'n-quran', 'n-dua', 'n-player', 'n-more'].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(), k = z(e); return { id, cx: (r.left + r.width / 2) * k * devicePixelRatio, cy: (r.top + r.height / 2) * k * devicePixelRatio, w: r.width * k * devicePixelRatio }; }); })()`);
  const want = { 'n-home': 'home', 'n-quran': 'mushaf', 'n-dua': 'duas', 'n-player': 'recitation', 'n-more': 'more' }, rows = [];
  for (const t of tabs) for (const off of [-0.3, 0, 0.3]) {
    await page.evaluate(`(() => { home(); return true; })()`); await sleep(1500);
    const x = Math.round(t.cx + off * t.w), y = Math.round(t.cy); sh(`input tap ${x} ${y}`); await sleep(2500);
    const v = await page.evaluate('view'); if (v === undefined) return result({ step: 'nav', error: 'no answer from the page (device or page lost)', rows });
    rows.push({ tab: t.id, offset: off, at: [x, y], opened: v, right: v === want[t.id] });
  }
  result({ step: 'nav', wrong: rows.filter(r => !r.right), allRight: rows.every(r => r.right), rows });
  page.close();
}

async function rendererPids() { return sh("ps -A -o PID,NAME | grep -E 'sandboxed_process|privileged_process' | grep -v grep", 10000).trim().split('\n').map(l => l.trim().split(/\s+/)[0]).filter(Boolean); }
async function stepRenderer() {
  const pkg = PKG.B; adb(['root'], 30000); await sleep(4000); adb(['wait-for-device'], 60000);
  if (!await seed(pkg)) return result({ step: 'renderer', error: 'seed failed' });
  await cold(pkg, 5000); await sleep(8000);
  const k1 = await rendererPids(); sh('kill -9 ' + k1.join(' '), 10000); await sleep(9000);
  const alive1 = sh('pidof ' + pkg, 5000).trim();
  const k2 = await rendererPids(); sh('kill -9 ' + k2.join(' '), 10000); await sleep(6000);
  const mk = marks(), alive2 = sh('pidof ' + pkg, 5000).trim(); shot('renderer-held');
  const retryNode = uiNodes().find(n => /^(Retry|إعادة المحاولة)$/i.test(n.text) || /^(Retry|إعادة المحاولة)$/i.test(n.desc));
  result({ step: 'renderer', part: 'held', killed: [k1, k2], aliveAfterFirst: !!alive1, aliveAfterSecond: !!alive2, held: mk.all.includes('splash-failed-4'), marks: mk.all, retryShown: !!retryNode });
  if (!retryNode) return;
  adb(['logcat', '-c'], 10000); sh(`input tap ${Math.round((retryNode.x0 + retryNode.x1) / 2)} ${Math.round((retryNode.y0 + retryNode.y1) / 2)}`);
  const hidden = await until(() => marks().m['splash-hidden'], 150000); shot('renderer-retried');
  result({ step: 'renderer', part: 'retry', started: !!hidden, marks: marks().all });
  adb(['unroot'], 30000); await sleep(4000); adb(['wait-for-device'], 60000);
}

async function stepFailure(step, pkg, want, limit) {
  if (!await seed(pkg)) return result({ step, error: 'seed failed' });
  const t0 = await cold(pkg, 1500);
  const got = await until(() => { const m = marks().m; return m['splash-failed-' + want] ? m : null; }, limit);
  const mk = marks(); clearSystemDialog(); shot(step + '-message');
  const node = uiNodes().find(n => /^(Retry|إعادة المحاولة)$/i.test(n.text));
  result({ step, failedAs: want, reported: !!got, afterMs: got ? got['splash-failed-' + want] - (got['splash-shown'] || got['activity-create'] || 0) : null, retryShown: !!node, otherFailures: mk.all.filter(n => /splash-failed/.test(n)), marks: mk.all });
  sh('am force-stop ' + pkg);
}

// a fresh emulator's launcher often shows "isn't responding" over everything: wait it out, so shots and UI Automator see the app
function clearSystemDialog() {
  for (let i = 0; i < 3; i++) { const n = uiNodes(); if (!n.some(x => /isn.t responding/i.test(x.text))) return; const w = n.find(x => x.text === 'Wait');
    if (w) sh(`input tap ${Math.round((w.x0 + w.x1) / 2)} ${Math.round((w.y0 + w.y1) / 2)}`); else sh('input keyevent KEYCODE_BACK'); execFileSync('sleep', ['1']); }
}
// the app's own preferences, written as a test build may (run-as): the interface language and the launch screen's theme
function prefs(pkg, lang, dark) {
  const put = (file, xml) => sh(`run-as ${pkg} sh -c 'mkdir -p shared_prefs; echo ${Buffer.from(xml).toString('base64')} | base64 -d > shared_prefs/${file}'`, 15000);
  put('ui-language.xml', `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n<string name="language">${lang}</string>\n</map>\n`);
  put('launch-style.xml', `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n<boolean name="dark" value="${dark}" />\n<boolean name="welcomed" value="true" />\n</map>\n`);
}
async function stepPanel() {
  const pkg = PKG.B, cases = [['ar', false, [5, 6, 4, 1, 3]], ['en', false, [5, 6]], ['ur', false, [5]], ['ar', true, [5, 6]]];
  for (const [lang, dark, reasons] of cases) for (const n of reasons) {
    sh('am force-stop ' + pkg); await sleep(1200); prefs(pkg, lang, dark); adb(['logcat', '-c'], 10000);
    sh(`am start -n ${pkg}/${ACT} --ei launchFailurePreview ${n}`); const got = await until(() => marks().m['splash-failed-' + n], 20000); await sleep(1500); clearSystemDialog();
    const name = `panel-${lang}${dark ? '-dark' : ''}-${n}`; shot(name);
    const nodes = uiNodes(), retry = nodes.find(x => /^(Retry|إعادة المحاولة|دوبارہ کوشش کریں)$/i.test(x.text) || /Button/.test(x.cls) && x.text);
    result({ step: 'panel', shot: name, shown: !!got, texts: nodes.filter(x => x.text).map(x => x.text).slice(0, 8), button: retry ? [retry.text, retry.x1 - retry.x0, retry.y1 - retry.y0] : null });
  }
  sh('settings put system font_scale 1.3'); await sleep(1500);
  sh('am force-stop ' + pkg); await sleep(1200); prefs(pkg, 'ar', false); adb(['logcat', '-c'], 10000);
  sh(`am start -n ${pkg}/${ACT} --ei launchFailurePreview 6`); await until(() => marks().m['splash-failed-6'], 20000); await sleep(1500); clearSystemDialog(); shot('panel-ar-scale13-6');
  result({ step: 'panel', shot: 'panel-ar-scale13-6', texts: uiNodes().filter(x => x.text).map(x => x.text).slice(0, 8) });
  sh('settings put system font_scale 1.0'); sh('am force-stop ' + pkg);
}
async function stepRetry() {
  const pkg = PKG.D; if (!await seed(pkg)) return result({ step: 'retry', error: 'seed failed' });
  // where the button is: the same panel (reason 5, same build, same language) in preview, where UI Automator can read it
  sh('am force-stop ' + pkg); await sleep(1200); sh(`am start -n ${pkg}/${ACT} --ei launchFailurePreview 5`); await sleep(4000);
  let place = null; for (let i = 0; i < 4 && !place; i++) { clearSystemDialog(); place = uiNodes().find(n => /^(Retry|إعادة المحاولة)$/i.test(n.text)); if (!place) await sleep(2000); }
  result({ step: 'retry', part: 'place', place });
  await cold(pkg, 1500); const got = await until(() => marks().m['splash-failed-5'], 60000); await sleep(1500); clearSystemDialog(); shot('retry-before');
  let node = null; for (let i = 0; i < 4 && !node; i++) { clearSystemDialog(); node = uiNodes().find(n => /^(Retry|إعادة المحاولة)$/i.test(n.text) || /^(Retry|إعادة المحاولة)$/i.test(n.desc)); if (!node) await sleep(2000); }
  if (!node && place) { node = place; result({ step: 'retry', part: 'tap at the preview place', dump: sh('uiautomator dump /sdcard/ui2.xml', 60000).trim().slice(0, 200) }); }
  if (!got || !node) return result({ step: 'retry', error: 'no panel or no retry', reported: !!got, button: !!node });
  const before = marks().all.filter(n => n === 'web-start').length;
  sh(`input tap ${Math.round((node.x0 + node.x1) / 2)} ${Math.round((node.y0 + node.y1) / 2)}`); await sleep(30000); clearSystemDialog(); shot('retry-after');
  const all = marks().all, starts = all.filter(n => n === 'web-start').length - before;
  result({ step: 'retry', newPageLoads: starts, failedAgain: all.filter(n => n === 'splash-failed-5').length, alive: !!sh('pidof ' + pkg, 5000).trim(), marks: all });
  sh('am force-stop ' + pkg);
}

(async () => {
  log('steps', STEPS.join(','), 'webview', (sh('dumpsys package com.google.android.webview | grep -m1 versionName', 10000) || '').trim());
  // each step has its own limit; past it the step is recorded as unfinished and the next one starts
  const run = async (name, f, ms) => { log('step', name); let t; const limit = new Promise(r => { t = setTimeout(() => r('limit'), ms); });
    const r = await Promise.race([f().then(() => 'ok', e => { result({ step: name, error: String(e && e.message || e) }); return 'error'; }), limit]); clearTimeout(t);
    if (r === 'limit') { result({ step: name, error: 'time limit ' + ms / 60000 + ' min' }); sh('am force-stop ' + PKG.B + '; am force-stop ' + PKG.D + '; am force-stop ' + PKG.E + '; am force-stop ' + PKG.F, 20000); } };
  await sleep(20000); clearSystemDialog();
  for (const s of STEPS) {
    if (s === 'tap') await run('tap', stepTap, 8 * 60000);
    if (s === 'nav') await run('nav', stepNav, 8 * 60000);
    if (s === 'renderer') await run('renderer', stepRenderer, 8 * 60000);
    if (s === 'script') await run('script', () => stepFailure('script', PKG.D, 5, 120000), 5 * 60000);
    if (s === 'panel') await run('panel', stepPanel, 6 * 60000);
    if (s === 'retry') await run('retry', stepRetry, 4 * 60000);
    if (s === 'compat') await run('compat', () => stepFailure('compat', PKG.F, 6, 90000), 4 * 60000);
    if (s === 'stall') await run('stall', () => stepFailure('stall', PKG.E, 1, 150000), 6 * 60000);
  }
  log('done'); process.exit(0);
})();
