#!/usr/bin/env node
// UI language audit: opens the web UI in Chromium for each language, visits the main pages,
// and lists every Arabic interface string that has no translation (no dictionary key and no {0} pattern).
// Usage (from the repository root):  node android/qa/locales/ui-audit.cjs [en ur bn tr fr am ru] [--out DIR] [--day]
//   --day: only the main tabs through the hours of a day and on a Friday (about a minute per language)
// Exits with code 1 when a language still has untranslated strings, so it can run before a release.
// Quran, hadith and dhikr text stays Arabic on purpose: strings with diacritics or quotation marks
// are skipped, and android/qa/locales/allow.txt lists any other text that should stay Arabic.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');

const ROOT = path.resolve(__dirname, '../../assets');
const args = process.argv.slice(2), outAt = args.indexOf('--out');
const DAY = args.includes('--day');
const OUT = outAt >= 0 ? path.resolve(args[outAt + 1]) : null;
const LANGS = args.filter((a, i) => !a.startsWith('--') && !(outAt >= 0 && i === outAt + 1));
const langs = LANGS.length ? LANGS : ['en', 'ur', 'bn', 'tr', 'fr', 'am', 'ru'];
const allowFile = path.join(__dirname, 'allow.txt');
const allow = new Set(fs.existsSync(allowFile) ? fs.readFileSync(allowFile, 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#')) : []);
// Text meant to stay Arabic: vocalized text (Quran, dhikr), quotations, Quran citations such as «البقرة · ١١٥»,
// Sahih Muslim book and chapter titles, and the user's city name (the test uses الرياض).
const sacred = s => (s.match(/[ً-ْ]/g) || []).length >= 3 || /[﴿﴾«»ﷺ]/.test(s) || allow.has(s)
  || /^[ء-ي ]+ · [٠-٩0-9–-]+$/.test(s) || /^(كتاب|باب) /.test(s) || !/[ء-ي]/.test(s.replace(/الرياض/g, ''));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

async function audit(browser, base, LANG) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'Asia/Riyadh' });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  // Record every Arabic string the UI asks to translate that has neither a key nor a pattern.
  await p.route('**/i18n.js', async r => {
    const res = await r.fetch();
    const body = await res.text() + `;window.__miss=new Map();window.__page='home';const __uiT=uiTranslate;uiTranslate=function(s){try{if(uiLanguage!=='ar'&&typeof s==='string'){const n=s.replace(/\\s+/g,' ').trim();if(/[\\u0621-\\u064A]/.test(n)&&!uiDictionary[n]&&!uiPatterns.some(p=>p.rx.test(n))){if(!__miss.has(n))__miss.set(n,new Set());__miss.get(n).add(__page)}}}catch(e){}return __uiT.apply(this,arguments)};`;
    r.fulfill({ response: res, body });
  });
  await p.addInitScript(L => {
    if (sessionStorage.i) return; sessionStorage.i = 1;
    Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: L, pageTurnChosen: '1', mushafZoomTip: '1', chLiveProfile: JSON.stringify({ name: 'Test', avatar: 'guest' }) });
    const s = { version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) };
    localStorage.prayerSettings = JSON.stringify(s);
  }, LANG);
  await p.goto(base + '/index.html'); await p.waitForTimeout(4000);
  // The daily-tasks sheet pauses all animations while open.
  await p.evaluate(() => { document.body.classList.remove('tk-open'); document.querySelector('.tk-wrap')?.remove() });
  const run = async (name, fn, arg) => {
    await p.evaluate(n => window.__page = n, name);
    try { await p.evaluate(fn, arg) } catch (e) { errs.push(name + ': ' + e.message.split('\n')[0]); return }
    await p.waitForTimeout(900);
    await p.evaluate(() => { try { closeFeatureSheet?.() } catch (e) { } });
  };
  const navs = await p.evaluate(() => document.querySelectorAll('.glass-nav button').length);
  for (let i = 0; i < navs; i++) await run('nav' + i, i => { document.querySelectorAll('.glass-nav button')[i].click() }, i);
  // Every page opener that takes no arguments.
  const fns = await p.evaluate(() => Object.keys(window).filter(k => { try { return typeof window[k] === 'function' && window[k].length === 0 && /(Home|Hub|Sheet|Settings|Picker|Page|Panel|Guide|Menu|Intro|Profile|Board|Library|List|Center|Tools)$/.test(k) && !/^(ui|wv|__|reset|delete|clear|remove|start[A-Z]|restart|logout|signOut|closeFeatureSheet|close|hide|finish|confirm)/i.test(k) && !/^(appSupport(PaymentReady|MarkShown|Schedule|Refresh|InstallShortcut))$/.test(k) } catch (e) { return false } }));
  if (!DAY) for (const f of fns) { await run(f, f => { window[f]() }, f); await p.evaluate(() => { try { home() } catch (e) { } }); await p.waitForTimeout(300) }
  await run('reader', () => showPage(3)); await run('reader-ctrl', () => toggleControls?.(true));
  for (const g of ['profile', 'friends']) await run('lv-' + g, g => { challengeHome(); lvGo(g) }, g);
  await run('khatma-setup', () => { khatmaHome(); window.khatmaSetup?.() });
  // Some wording depends on the time of day or on Friday: visit the main tabs again through a day and on a Friday.
  await p.evaluate(() => {
    const Real = Date; window.__shift = 0;
    window.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + window.__shift) } static now() { return Real.now() + window.__shift } };
    window.__at = (hour, friday) => { const now = new Real(), t = new Real(now); t.setHours(hour, 0, 0, 0); if (friday) t.setDate(t.getDate() + (12 - t.getDay()) % 7); window.__shift = t - now };
  });
  for (const [hour, friday] of [[5, 0], [9, 0], [13, 0], [16, 0], [18, 0], [23, 0], [10, 1], [16, 1]]) {
    await p.evaluate(([h, f]) => { window.__at(h, f); try { home() } catch (e) { } }, [hour, friday]);
    for (let i = 0; i < navs; i++) await run(`nav${i}@${hour}${friday ? ' Friday' : ''}`, i => { document.querySelectorAll('.glass-nav button')[i].click() }, i);
  }
  // Urdu shares the Arabic script: text that is already an Urdu translation is not a miss.
  const done = new Set(Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, 'locales', LANG + '.json'), 'utf8'))).map(v => v.replace(/\s+/g, ' ').trim()));
  const urdu = s => LANG === 'ur' && (/[ٹڈڑںہےۓکگیۃپچژ۰-۹]/.test(s) || /[0-9٠-٩]/.test(s));
  // Whole-text entries (locales/exact) are translated by uiWhole, which the recorder above does not see.
  const exact = JSON.parse(fs.readFileSync(path.join(ROOT, 'locales/exact', LANG + '.json'), 'utf8'));
  const miss = (await p.evaluate(() => [...__miss].map(([k, v]) => [k, [...v]]))).filter(([k]) => !sacred(k) && !done.has(k) && !(k in exact) && !urdu(k));
  await c.close();
  return { miss, errs, pages: fns.length + navs + 5 };
}

(async () => {
  const server = await serve(), base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  let total = 0;
  for (const L of langs) {
    const { miss, errs, pages } = await audit(browser, base, L);
    total += miss.length;
    console.log(`${L}: ${miss.length} untranslated strings (${pages} pages visited, ${errs.length} page errors)`);
    miss.slice(0, OUT ? 0 : 25).forEach(([k, v]) => console.log(`   ${k}   ⟨${v.slice(0, 3).join(', ')}⟩`));
    if (OUT) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, `miss-${L}.json`), JSON.stringify(miss, null, 1)) }
  }
  await browser.close(); server.close();
  process.exit(total ? 1 : 0);
})();
