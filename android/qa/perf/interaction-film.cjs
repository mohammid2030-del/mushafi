#!/usr/bin/env node
// Filmstrip of an interaction, every frame the compositor sends (CDP screencast), for a before/after look:
//   theme   More › Appearance: light -> dark (or the reverse with --theme dark), 1.3 s from the tap
//   season  the Home season card (countdown) scrolled slowly up from the bottom of the screen and out at the top,
//           with the countdown's area measured in every frame (gold pixels: digits drawn or not)
//   node android/qa/perf/interaction-film.cjs --root DIR --what theme|season --out DIR [--cpu 4] [--theme light] [--init FILE]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d };
const ROOT = path.resolve(opt('root', path.join(__dirname, '../../assets'))), OUT = opt('out', 'film'), WHAT = opt('what', 'theme');
const INIT = opt('init', null); // diagnostics: an extra init script (e.g. a test mode)
const CPU = +opt('cpu', 4), THEME = opt('theme', 'light'), W = 393, H = 851;
fs.mkdirSync(OUT, { recursive: true });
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
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(seed, ['ar', THEME, 'm']); if (INIT) await ctx.addInitScript({ path: INIT }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  p.on('pageerror', e => console.error('pageerror', e.message)); await p.goto(url); await p.waitForFunction(() => !document.documentElement.classList.contains('app-booting') && typeof view !== 'undefined' && view === 'home', null, { timeout: 120000 }).catch(async e => { console.error('state', await p.evaluate(() => [document.documentElement.className, typeof view !== 'undefined' && view])); throw e });
  await sleep(5000);
  const frames = []; let t0 = 0, rec = false;
  cdp.on('Page.screencastFrame', async f => { cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); if (rec) frames.push({ t: f.metadata.timestamp * 1000 - t0, data: f.data, top: f.metadata.scrollOffsetY }) });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  const log = {};
  if (WHAT === 'theme') {
    await p.evaluate(() => moreHome()); await sleep(2500);
    t0 = Date.now(); rec = true; await p.click(`[data-theme="${THEME === 'dark' ? 'light' : 'dark'}"]`); await sleep(1300); rec = false;
  } else {
    // the season card from below the screen, slowly up the screen and out at the top
    const y = await p.evaluate(() => { const c = document.getElementById('sh-season'); return c ? c.getBoundingClientRect().top + scrollY : -1 });
    log.cardTop = y; if (y < 0) throw new Error('no season card');
    await p.evaluate(y => scrollTo(0, Math.max(0, y - innerHeight + 40)), y); await sleep(800);
    t0 = Date.now(); rec = true;
    // touch first; some headless builds ignore synthetic touch scrolls, then the wheel-type gesture is used
    let g = 'touch'; const y0 = await p.evaluate(() => scrollY);
    for (let i = 0; i < 70; i++) { await cdp.send('Input.synthesizeScrollGesture', { x: W / 2, y: H * 0.6, yDistance: -18, speed: 900, gestureSourceType: g }); if (i === 2 && g === 'touch' && await p.evaluate(() => scrollY) === y0) g = 'mouse'; }
    log.gesture = g; log.scrolled = Math.round(await p.evaluate(() => scrollY) - y0);
    await sleep(400); rec = false;
    // where the digits are in each frame: the page tells, frame by frame, after the fact (same scroll offsets)
  }
  await cdp.send('Page.stopScreencast'); await sleep(300);
  frames.forEach((f, i) => fs.writeFileSync(path.join(OUT, `f${String(i).padStart(3, '0')}-${Math.round(f.t)}ms.png`), Buffer.from(f.data, 'base64')));
  if (WHAT === 'season') { // the digits' box at each scroll offset seen
    const tops = [...new Set(frames.map(f => Math.round(f.top)))];
    log.boxes = await p.evaluate(tops => tops.map(t => { scrollTo(0, t); const e = document.querySelector('.sh-days b'); const r = e.getBoundingClientRect(); return [t, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }), tops);
  }
  fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify({ frames: frames.map(f => ({ t: Math.round(f.t), top: f.top })), ...log }));
  console.log(WHAT, 'frames', frames.length); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1) });
