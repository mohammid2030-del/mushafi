#!/usr/bin/env node
// Before / after screenshots of the same screens, for checking that a rendering change leaves the look unchanged.
// Time is fixed and CSS animations are frozen at their start (Playwright animations:'disabled'), so both sides match
// frame for frame. Repeatable: the clock, the random numbers (Math.random, seeded the same on both sides) and the
// stored state (daily tasks already set up, so their first-meeting sheet does not open over every screen) are fixed;
// each shot waits for the page's fonts and is taken again until two shots in a row are the same (a screen still
// moving is reported, not hidden). The app itself is not changed. Usage (repository root):
//   node android/qa/perf/visual-compare.cjs --a DIR_BEFORE --b DIR_AFTER --out DIR [--only screen,...] [--configs name,...]
// Then: python3 android/qa/perf/visual-diff.py DIR  (lists every pair with its share of differing pixels, writes diffs)
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1'; // page fonts load and unload as pages turn; do not wait on document.fonts
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d };
const A = path.resolve(opt('a')), B = path.resolve(opt('b')), OUT = path.resolve(opt('out')); fs.mkdirSync(OUT, { recursive: true });
const ONLY = opt('only', null)?.split(','), CONF_ONLY = opt('configs', null)?.split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf' };
const serve = root => new Promise(res => { const s = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }).listen(0, '127.0.0.1', () => res(s)) });
const CONFIGS = [
  { name: 'phone-light-ar', w: 393, h: 851, theme: 'light', lang: 'ar' },
  { name: 'phone-dark-ar', w: 393, h: 851, theme: 'dark', lang: 'ar' },
  { name: 'small-light-ru', w: 320, h: 568, theme: 'light', lang: 'ru' },
  { name: 'small-dark-ur', w: 320, h: 568, theme: 'dark', lang: 'ur' },
  { name: 'ipad-light-en', w: 820, h: 1180, theme: 'light', lang: 'en' },
  { name: 'phone-light-bn-large', w: 393, h: 851, theme: 'light', lang: 'bn', size: 'l' },
  { name: 'phone-dark-ar-reduce', w: 393, h: 851, theme: 'dark', lang: 'ar', reduce: true },
];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NOW = '2026-12-20T09:41:00+03:00', DAY = '2026-12-20';
const SCREENS = [
  ['home-top', async p => { await p.evaluate(() => { home(); scrollTo(0, 0) }); await sleep(1800) }],
  ['home-full', async p => { await p.evaluate(() => { home(); scrollTo(0, 0) }); await sleep(1800) }, { fullPage: true }],
  ['home-scrolled', async p => { await p.evaluate(() => { home(); scrollTo(0, 0) }); await sleep(1500); await p.evaluate(() => document.querySelector('.hx-read,.hx-cap')?.scrollIntoView({ block: 'center' })); await sleep(1500) }],
  ['quran-index', async p => { await p.evaluate(() => (typeof mushafHub === 'function' ? mushafHub : openQuran)()); await sleep(1500) }],
  ['reader', async p => { await p.evaluate(() => showPage(50)); await sleep(2200) }],
  ['reader-controls', async p => { await p.evaluate(() => toggleControls(true)); await sleep(900) }],
  ['reader-next', async p => { await p.evaluate(() => toggleControls(false)); await sleep(400); await p.keyboard.press('ArrowRight'); await sleep(1800) }],
  ['tafsir', async p => { await p.evaluate(() => showTafsir(mushafPages[pageNumber].keys[0])); await sleep(1500) }],
  ['reading-settings', async p => { await p.evaluate(() => { handleBack(); showReadingSettings() }); await sleep(1200) }],
  ['azkar', async p => { await p.evaluate(() => { handleBack(); duaHome() }); await sleep(1500) }],
  ['player', async p => { await p.evaluate(() => recitationHub()); await sleep(1500) }],
  ['prayer', async p => { await p.evaluate(() => prayerHome()); await sleep(1500) }],
  ['qibla', async p => { await p.evaluate(() => openQibla()); await sleep(1500) }],
  ['ward', async p => { await p.evaluate(() => wardHome()); await sleep(1500) }],
  ['khatma', async p => { await p.evaluate(() => khatmaHome()); await sleep(1500) }],
  ['books', async p => { await p.evaluate(() => booksHome()); await sleep(1500) }],
  ['more', async p => { await p.evaluate(() => moreHome()); await sleep(1500) }],
  ['search', async p => { await p.evaluate(() => globalSearch('quran')); await sleep(800); await p.keyboard.type('الرحمن'); await sleep(1500) }],
];
// fonts loaded, then shots until two in a row are the same (at most 8, 350 ms apart); the last one is kept either way.
// The whole page: Playwright's fullPage resizes the window for each shot, and a resize starts the page's entrance
// motions again, so the window is made as tall as the page once, the page left to settle, and then shot as usual.
const shoot = async (p, file, o, label) => {
  const full = !!(o && o.fullPage), vp = p.viewportSize();
  if (full) { const h = await p.evaluate(() => document.documentElement.scrollHeight); await p.setViewportSize({ width: vp.width, height: Math.min(h, 8000) }); await sleep(2500) }
  await p.evaluate(() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))])).catch(() => { });
  let prev = null, buf = null, same = false;
  for (let i = 0; i < 8 && !same; i++) {
    if (i) await sleep(350);
    buf = await p.screenshot({ animations: 'disabled', caret: 'hide', timeout: 15000 });
    same = !!prev && prev.equals(buf); prev = buf;
  }
  if (full) { await p.setViewportSize(vp); await sleep(800) }
  fs.writeFileSync(file, buf); if (!same) console.log('unstable (still changing after 8 shots):', label);
};
(async () => {
  const sa = await serve(A), sb = await serve(B); const br = await chromium.launch();
  for (const c of CONFIGS) { if (CONF_ONLY && !CONF_ONLY.includes(c.name)) continue;
    for (const [side, srv] of [['a', sa], ['b', sb]]) {
      const ctx = await br.newContext({ viewport: { width: c.w, height: c.h }, deviceScaleFactor: 1, reducedMotion: c.reduce ? 'reduce' : 'no-preference' });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      // the same random numbers on both sides and on every load (the night sky's stars, for one, are placed at random)
      await ctx.addInitScript(() => { let x = 20261220; Math.random = () => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return x / 4294967296 } });
      await ctx.addInitScript(([c, day]) => { if (sessionStorage.s) return; sessionStorage.s = 1;
        Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: c.lang, themeMode: c.theme, uiTextSize: c.size || 'm', pageTurnChosen: '1', mushafZoomTip: '1', tkState: JSON.stringify({ day, done: {}, sebha: 0, seen: [], shown: true, celebrated: false }), tkSettings: JSON.stringify({ setup: true }) });
        localStorage.prayerSettings = JSON.stringify({ version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) });
      }, [c, DAY]);
      const open = async () => { const p = await ctx.newPage(); await p.clock.setFixedTime(new Date(NOW));
        await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(() => !document.documentElement.classList.contains('app-booting'), null, { timeout: 60000 }); await sleep(3500); return p };
      let p = await open();
      for (const [name, go, o] of SCREENS) { if (ONLY && !ONLY.includes(name)) continue;
        for (let attempt = 0; attempt < 2; attempt++) {
          try { await go(p); await shoot(p, path.join(OUT, `${c.name}__${name}__${side}.png`), o, `${c.name} ${name} ${side}`); break }
          catch (e) { console.log(attempt ? 'skip' : 'retry', c.name, name, side, e.message.split('\n')[0]); await p.close().catch(() => { }); p = await open() } // a stuck page: start it again
        } }
      await ctx.close();
    }
    process.stderr.write(c.name + ' done\n');
  }
  await br.close(); sa.close(); sb.close();
})().catch(e => { console.error(e); process.exit(1) });
