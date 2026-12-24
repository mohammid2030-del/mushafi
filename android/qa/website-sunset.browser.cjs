#!/usr/bin/env node
// Website version only: the Google Play notice and the end screen (assets/website-sunset.js), with a stand-in for the
// native bridge (WebsiteSunset.state()). The date logic itself is covered by qa/unit WebsiteSunsetPolicyTest.
// Usage (from the repository root): node android/qa/website-sunset.browser.cjs [--shots DIR]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '../assets');
const shotsAt = process.argv.indexOf('--shots'), SHOTS = shotsAt > 0 ? path.resolve(process.argv[shotsAt + 1]) : null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
const serve = () => new Promise(res => { const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }).listen(0, '127.0.0.1', () => res(s)) });
const DAY = 864e5, END = Date.parse('2027-02-14T21:00:00Z');
let pass = 0, fail = 0;
const check = (ok, label) => { if (ok) { pass++; console.log('  ✓ ' + label) } else { fail++; console.log('  ✗ ' + label) } };

async function open(browser, base, o) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: o.dpr || 1, hasTouch: true, isMobile: true, timezoneId: 'Asia/Riyadh', permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await c.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message));
  await p.addInitScript(o => {
    if (o.now) { const real = Date, off = o.now - real.now(); Date = class extends real { constructor(...a) { if (a.length) super(...a); else super(real.now() + off) } static now() { return real.now() + off } } }
    if (!sessionStorage.seeded) {
      sessionStorage.seeded = 1;
      Object.assign(localStorage, { mushafiWelcomeCompleted: '1', mushafiFirstTourPending: '0', appLanguage: o.lang || 'ar', themeMode: o.dark ? 'dark' : 'light', pageTurnChosen: '1', mushafZoomTip: '1', ...(o.storage || {}) });
      const s = { version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) };
      localStorage.prayerSettings = JSON.stringify(s);
    }
    window.__calls = [];
    if (o.stuckBooting) { // keeps html.app-booting on, as when the app's own scripts cannot run
      const keep = () => { const h = document.documentElement; h.classList.add('app-booting'); new MutationObserver(() => { if (!h.classList.contains('app-booting')) h.classList.add('app-booting') }).observe(h, { attributes: true, attributeFilter: ['class'] }) };
      if (document.documentElement) keep(); else new MutationObserver((m, ob) => { if (document.documentElement) { ob.disconnect(); keep() } }).observe(document, { childList: true });
    }
    if (o.bridge === false) return;
    window.__state = o.state;
    const r = window.AndroidReader || {};
    r.isPlayStoreBuild = () => !!o.play;
    r.websiteSunset = () => { if (window.__state === 'throw') throw new Error('bridge'); return JSON.stringify(window.__state || { phase: 'none' }) };
    r.refreshWebsiteSunset = () => window.__calls.push('refresh');
    r.openGooglePlayListing = () => { window.__calls.push('listing'); return o.playOpens !== false };
    r.exportAppBackup = text => { try { JSON.parse(text); window.__calls.push('backup') } catch (e) { window.__calls.push('bad-backup') } };
    r.openGooglePlayVersion = () => { window.__calls.push('app'); return o.playOpens !== false };
    if (o.friday) r.consumeFridayReminder = () => true; // a Friday reminder was tapped: the app opens its Friday guide
    window.AndroidReader = r;
  }, o);
  await p.goto(base + '/index.html');
  await p.waitForTimeout(o.wait || 3500);
  return { c, p };
}
const shown = p => p.evaluate(() => { const o = document.getElementById('website-sunset'); return o ? o.className : '' });
const countdown = (days, extra) => ({ phase: 'countdown', endsAt: END, daysLeft: days, canMove: true, playInstalled: false, block: false, ...extra });
const ended = extra => ({ phase: 'ended', endsAt: END, daysLeft: 0, canMove: true, playInstalled: false, block: true, ...extra });

(async () => {
  const server = await serve(), base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch();
  const today = Date.parse('2027-01-15T09:00:00+03:00');

  console.log('Nothing before an approved date, in the Play build, on iOS, or when the bridge fails');
  for (const [label, o] of [['no entry (phase none)', { state: { phase: 'none' } }], ['Google Play build', { play: true, state: countdown(30) }], ['iOS / browser (no bridge)', { bridge: false }], ['bridge throws', { state: 'throw' }], ['malformed state', { state: { phase: 'countdown' } }]]) {
    const { c, p } = await open(browser, base, o); check(!(await shown(p)), label + ': nothing shown'); check(!p.errs.length, label + ': no page errors ' + p.errs.join('|')); await c.close();
  }

  console.log('Countdown notice and reminders');
  {
    const { c, p } = await open(browser, base, { now: today, state: countdown(30) });
    check((await shown(p)).includes('ws-notice'), 'first launch: notice shown');
    const txt = await p.locator('#website-sunset').innerText();
    const appDigits = await p.evaluate(() => (30).toLocaleString(uiLocale()));
    check(txt.includes('Google Play') && txt.includes(appDigits) && txt.includes('فبراير'), 'shows Google Play, 30 days (digits as elsewhere in the app: ' + appDigits + ') and the date');
    check(txt.includes('النسختان تطبيقان منفصلان، ولا تنتقل بياناتك المحلية تلقائيًا'), 'separate app / data warning');
    check(txt.includes('ستتوقف هذه النسخة بتاريخ') && txt.includes('يمكنك حذف النسخة القديمة بنفسك'), 'stop date line and «delete the old one yourself»');
    check(txt.includes('تحميل من Google Play') && txt.includes('تذكيري لاحقًا'), 'buttons: «تحميل من Google Play» and «تذكيري لاحقًا»');
    check(!/سيُحذف|سيتم حذف|will be (deleted|removed)/.test(txt), 'never says the old app will be deleted');
    check(await p.evaluate(() => [...document.body.children].filter(e => e.id !== 'website-sunset').every(e => e.inert)), 'app behind is inert while open');
    check(await p.evaluate(() => document.activeElement?.id === 'ws-title'), 'focus moves to the title');
    await p.click('[data-act=play]'); check((await p.evaluate(() => __calls)).includes('listing'), 'Play button opens the listing');
    await p.click('[data-act=later]'); check(!(await shown(p)), '«تذكيري لاحقًا» closes it');
    // 2027-01-15 is a Friday: the app's own Friday sheet may open at the same time and keep the page inert itself.
    check(await p.evaluate(() => !document.querySelector('[data-sunset-inert]') && (!document.getElementById('app')?.inert || !!document.querySelector('.feature-sheet'))), 'app usable again (only what the notice made inert is restored)');
    await p.reload(); await p.waitForTimeout(3000); check(!(await shown(p)), 'same day: not shown again');
    await c.close();
  }
  const seen = day => ({ websiteSunsetSeen: JSON.stringify({ endsAt: END, day, mode: 'countdown' }) });
  for (const [label, day, left, want] of [['2 days after, 28 left', '2027-01-13', 28, false], ['3 days after', '2027-01-12', 27, true], ['last week: next day', '2027-01-14', 6, true], ['clock moved back 5 days', '2027-01-20', 25, true], ['date extended (new endsAt)', null, 40, true]]) {
    const storage = day ? seen(day) : { websiteSunsetSeen: JSON.stringify({ endsAt: END - 9 * DAY, day: '2027-01-15', mode: 'countdown' }) };
    const { c, p } = await open(browser, base, { now: today, state: countdown(left), storage });
    check(!!(await shown(p)) === want, `${label}: ${want ? 'shown' : 'not shown'}`); await c.close();
  }
  {
    const { c, p } = await open(browser, base, { now: today, state: countdown(30), storage: { mushafiWelcomeCompleted: '0' }, wait: 5000 });
    check(!(await shown(p)) || !(await p.evaluate(() => document.documentElement.classList.contains('welcome-pending'))), 'not drawn over the welcome screen');
    await c.close();
  }

  {
    const { c, p } = await open(browser, base, { now: today, state: countdown(30), stuckBooting: true, wait: 8000 });
    check(!(await shown(p)), 'app still starting: not shown at once');
    await p.waitForTimeout(16000);
    check(!!(await shown(p)), 'app never finishes starting (very old WebView): notice shown after about 20 s');
    check(await p.evaluate(() => { const t = document.getElementById('ws-title'); return !!t && getComputedStyle(t).visibility === 'visible' && t.getBoundingClientRect().height > 0 }), 'and it is visible although the app is still hidden');
    await c.close();
  }

  {
    const { c, p } = await open(browser, base, { now: END + DAY, state: ended(), stuckBooting: true, wait: 6000 });
    check(await p.evaluate(() => { const t = document.getElementById('ws-title'); return !!t && document.getElementById('website-sunset').classList.contains('ws-end') && getComputedStyle(t).visibility === 'visible' }), 'app never finishes starting: end screen shown and visible at once');
    await c.close();
  }

  console.log('After the end date');
  {
    const { c, p } = await open(browser, base, { now: END + DAY, state: ended(), playOpens: false });
    check((await shown(p)).includes('ws-end'), 'end screen shown');
    check(!(await p.locator('#website-sunset [data-act=later]').count()), 'no way to dismiss it');
    await p.keyboard.press('Escape'); await p.mouse.click(10, 10); check((await shown(p)).includes('ws-end'), 'Escape / tap outside keep it');
    const txt = await p.locator('#website-sunset').innerText(); check(txt.includes('لم نحذف هذا التطبيق ولا بياناته') && txt.includes('توقفت جميع تنبيهات هذه النسخة'), 'says nothing was deleted and that all alerts of this version stopped');
    await p.click('[data-act=backup]'); check((await p.evaluate(() => __calls)).includes('backup'), 'existing backup export works from the end screen (valid JSON)');
    await p.click('[data-act=play]'); check(await p.locator('.ws-fallback').isVisible(), 'Play cannot open: link + copy shown');
    await p.click('[data-act=copy]'); check((await p.evaluate(() => navigator.clipboard.readText())) === 'https://play.google.com/store/apps/details?id=com.mohammedasif.mushafi', 'link copied');
    await p.click('[data-act=retry]'); check((await p.evaluate(() => __calls)).includes('refresh'), '«تحقق من الحالة» asks native to read the date again');
    await p.evaluate(e => { window.__state = { phase: 'countdown', endsAt: e, daysLeft: 14, canMove: true, playInstalled: false, block: false }; window.onWebsiteSunset({}) }, END + 14 * DAY);
    check(!(await shown(p)).includes('ws-end'), 'date extended remotely: end screen removed');
    await p.evaluate(() => { window.__state = { phase: 'none' }; window.onWebsiteSunset({}) }); check(!(await shown(p)), 'cancelled remotely: nothing shown');
    check(!p.errs.length, 'no page errors ' + p.errs.join('|')); await c.close();
  }
  {
    const { c, p } = await open(browser, base, { now: END + DAY, state: ended({ playInstalled: true }) });
    check((await p.locator('[data-act=play]').innerText()).includes('فتح'), 'Play version installed: button opens it');
    await p.click('[data-act=play]'); check((await p.evaluate(() => __calls)).includes('app'), 'opens the installed Play version'); await c.close();
  }
  {
    const { c, p } = await open(browser, base, { now: END + DAY, state: ended({ canMove: false, block: false }) });
    check((await shown(p)).includes('ws-notice-ended'), 'Android 6 / no Play Store: notice only');
    await p.click('[data-act=later]'); check(!(await shown(p)), 'and it can be closed (app keeps working)');
    await p.reload(); await p.waitForTimeout(3000); check(!(await shown(p)), 'once a day'); await c.close();
  }
  {
    const { c, p } = await open(browser, base, { now: END + DAY, state: ended(), wait: 2500 });
    const before = await p.evaluate(() => Object.keys(localStorage).length);
    await p.waitForTimeout(1500);
    check((await p.evaluate(() => Object.keys(localStorage).filter(k => k !== 'websiteSunsetSeen').length)) >= before - 1, 'no stored data removed');
    await c.close();
  }

  // Another sheet opened by the app (the Friday guide, Friday 09:00) must not cover the notice or take its taps.
  {
    const { c, p } = await open(browser, base, { now: today, state: countdown(30), friday: true, wait: 6000 });
    const st = await p.evaluate(() => { const o = document.getElementById('website-sunset'), b = o && o.querySelector('[data-act=play]'); if (!b) return {}; const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { sheet: !!document.querySelector('.feature-sheet'), inert: o.inert || o.hasAttribute('aria-hidden'), hit: !!(at && at.closest('#website-sunset')) } });
    check(st.sheet, 'Friday guide opened while the notice is up (test set-up)');
    check(!st.inert && st.hit, 'the notice stays on top and its buttons still take taps');
    await p.click('[data-act=play]', { timeout: 5000 }).catch(() => {}); check((await p.evaluate(() => __calls)).includes('listing'), 'Play button works with the Friday guide open');
    await p.click('[data-act=later]', { timeout: 5000 }).catch(() => {});
    check(!(await shown(p)) && await p.evaluate(() => { const s = document.querySelector('.feature-sheet'); return !!s && !s.inert }), 'after «تذكيري لاحقًا» the Friday guide is there and usable');
    await c.close();
  }
  // Large system text (Android WebView textZoom, up to 200% here): every font scaled, small 360 px phone.
  for (const lang of ['ar', 'am', 'ru']) for (const [mode, state] of [['notice', countdown(30)], ['end', ended()]]) {
    const { c, p } = await open(browser, base, { now: mode === 'end' ? END + DAY : today, state, lang });
    await p.setViewportSize({ width: 360, height: 640 });
    const res = await p.evaluate(() => { const all = [...document.querySelectorAll('#website-sunset, #website-sunset *')]; const sizes = all.map(e => parseFloat(getComputedStyle(e).fontSize)); all.forEach((e, i) => e.style.setProperty('font-size', sizes[i] * 2 + 'px', 'important'));
      const card = document.querySelector('.ws-card'); if (!card) return { missing: true };
      const wide = [...card.querySelectorAll('*')].filter(e => e.tagName !== 'svg' && e.tagName !== 'path' && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible').map(e => e.className);
      const b = document.querySelector('#website-sunset [data-act=play]'); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect();
      return { wide, reach: r.top >= 0 && r.bottom <= innerHeight, min: Math.min(...[...card.querySelectorAll('p,span,b,button,h2')].map(e => parseFloat(getComputedStyle(e).fontSize))) } });
    check(!res.missing && !res.wide.length && res.reach, `${lang} ${mode} at 200% text, 360 px: no sideways overflow, Play button reachable by scrolling${res.wide && res.wide.length ? ' ' + res.wide : ''}`);
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.evaluate(() => document.querySelector('#website-sunset').scrollTop = 0); await p.screenshot({ path: path.join(SHOTS, `zoom200-${mode}-${lang}.png`) }) }
    await c.close();
  }
  // Smallest text on the card at normal size: nothing under 14 px.
  {
    const { c, p } = await open(browser, base, { now: today, state: countdown(30) });
    const min = await p.evaluate(() => Math.min(...[...document.querySelectorAll('.ws-card p,.ws-card span,.ws-card b,.ws-card button,.ws-card h2,.ws-badge')].filter(e => e.offsetParent).map(e => parseFloat(getComputedStyle(e).fontSize))));
    check(min >= 14, `smallest visible text on the notice is ${min} px (>= 14)`); await c.close();
  }

  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    for (const lang of ['ar', 'en', 'ur', 'bn', 'tr', 'fr', 'am', 'ru']) for (const dark of [false, true]) for (const [mode, state] of [['notice', countdown(30)], ['end', ended()]]) {
      const { c, p } = await open(browser, base, { now: mode === 'end' ? END + DAY : today, state, lang, dark, dpr: 2 });
      const overflow = await p.evaluate(() => { const card = document.querySelector('.ws-card'); if (!card) return 'missing'; return [...card.querySelectorAll('*')].some(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.tagName !== 'svg') ? 'overflow' : '' });
      check(!overflow, `${lang} ${dark ? 'dark' : 'light'} ${mode}: drawn, no overflow`);
      await p.screenshot({ path: path.join(SHOTS, `${mode}-${lang}-${dark ? 'dark' : 'light'}.png`) }); await c.close();
    }
  }
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
