// Bottom-bar touches under both zoom models of Chromium: the current one and the older one of WebView before 128
// (StandardizedBrowserZoom off). Against the assets served on :8765 (python3 -m http.server 8765 in android/assets).
// Real touches on each bottom-bar tab (centre, ±30 % of its drawn width) under both zoom models; which screen opens
const { chromium } = require('playwright'); const fs = require('fs');
const T = fs.readFileSync('/home/user/mushafi/android/qa/perf/startup-readiness.browser.cjs', 'utf8'); const SEED = eval(T.match(/const SEED = (`[\s\S]*?`);/)[1]);
const ROOT = process.env.ROOT || 'http://127.0.0.1:8765/';
(async () => { let bad = 0; for (const [name, flags] of [['standard', []], ['legacy (WebView <128)', ['--disable-blink-features=StandardizedBrowserZoom']]]) {
  const b = await chromium.launch({ args: flags }); const ctx = await b.newContext({ viewport: { width: 393, height: 830 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2.75 });
  await ctx.route(/workers\.dev|islamhouse/, r => r.abort()); await ctx.addInitScript(s => eval(s), SEED);
  await ctx.addInitScript(() => localStorage.setItem('mushafi.whatsNew.v1', '{"seen":"99.0.0"}'));   // the What's New screen opens over the bar
  const p = await ctx.newPage(); await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__mushafiBoot && window.__mushafiBoot.phase === 'ready', null, { timeout: 60000 }); await p.waitForTimeout(2000);
  const tabs = await p.evaluate(() => { const legacy = (() => { const n = document.querySelector('nav'); return Math.abs(n.offsetWidth / n.getBoundingClientRect().width - 1) < .01 })();
    return ['n-home', 'n-quran', 'n-dua', 'n-player', 'n-more'].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); let z = 1; if (legacy) for (let a = e; a && a !== document.documentElement; a = a.parentElement) z *= parseFloat(getComputedStyle(a).zoom) || 1; return { id, cx: (r.left + r.width / 2) * z, cy: (r.top + r.height / 2) * z, w: r.width * z } }) });
  const want = { 'n-home': 'home', 'n-quran': 'mushaf', 'n-dua': 'duas', 'n-player': 'recitation', 'n-more': 'more' }, rows = [];
  for (const t of tabs) for (const off of [-0.3, 0, 0.3]) { await p.evaluate(() => home()); await p.waitForTimeout(400); await p.touchscreen.tap(t.cx + off * t.w, t.cy); await p.waitForTimeout(700); const v = await p.evaluate(() => view); rows.push(`${t.id}${off ? (off > 0 ? '+30%' : '-30%') : ' centre'}→${v}${v === want[t.id] ? '' : ' ✗'}`); if (v !== want[t.id]) bad++; }
  console.log(name + ':\n  ' + rows.join('\n  ')); await b.close(); } console.log(bad ? 'WRONG ' + bad : 'ALL RIGHT'); process.exit(bad ? 1 : 0); })();
