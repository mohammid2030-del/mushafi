#!/usr/bin/env node
// Welcome v2 (welcome-v2.js): the language step a new user sees first.
// Carries over the checks of the first welcome's test (archive/welcome-v1): greetings rotate, every app language is
// offered once, the current one is chosen, choosing applies and saves the language and its direction, the step fits
// four screen sizes with its Continue button on screen, dark theme. Headless Chromium: not a device test.
// Usage (from android/): node qa/welcome/languages.browser.cjs [--root DIR]
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), http = require('http');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.resolve(opt('root', path.join(__dirname, '../../assets')));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r) });
const RTL = ['ar', 'ur'];
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 393, height: 851 }, serviceWorkers: 'block' });
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    await ctx.addInitScript(() => { if (sessionStorage.s) return; sessionStorage.s = 1; localStorage.appLanguage = 'ar'; localStorage.themeMode = 'light' });
    const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(base + '/index.html');
    await p.waitForSelector('#wv2 .wv-scr.wv-lang.on', { timeout: 120000 });
    // Greetings rotate (1.4 s each in welcome-v2.js): at least four different ones in 6 s.
    const seen = new Set();
    for (let i = 0; i < 12; i++) { seen.add(await p.locator('#wv2 .wv-hello span.on').getAttribute('lang')); await p.waitForTimeout(500) }
    assert.ok(seen.size >= 4, 'greetings rotate: ' + [...seen]);
    assert.equal(await p.evaluate(() => uiLocale()), 'ar', 'rotation does not change the app language');
    // Every app language once, as a radio group, the current one chosen.
    const list = await p.evaluate(() => ({ role: document.querySelector('#wv2 .wv-list').getAttribute('role'), langs: [...document.querySelectorAll('#wv2 .wv-list [data-lang]')].map(e => e.dataset.lang), checked: [...document.querySelectorAll('#wv2 .wv-list [aria-checked="true"]')].map(e => e.dataset.lang), expected: UI_LANGUAGES.map(l => l[0]) }));
    assert.equal(list.role, 'radiogroup'); assert.deepEqual(list.langs, list.expected); assert.deepEqual(list.checked, ['ar']);
    console.log('PASS greetings rotate, all', list.langs.length, 'languages offered, Arabic chosen');
    for (const lang of ['en', 'ur', 'bn', 'tr', 'fr', 'am', 'ru', 'ar']) {
      await p.locator(`#wv2 .wv-list [data-lang="${lang}"]`).click();
      await p.waitForFunction(l => uiLocale() === l && document.querySelector(`#wv2 .wv-list [data-lang="${l}"]`)?.getAttribute('aria-checked') === 'true', lang, { timeout: 30000 });
      const s = await p.evaluate(() => ({ saved: localStorage.appLanguage, lang: document.documentElement.lang, dir: document.documentElement.dir, checked: [...document.querySelectorAll('#wv2 .wv-list [aria-checked="true"]')].map(e => e.dataset.lang), stage: document.querySelector('#wv2 .wv-scr.on')?.dataset.s }));
      assert.equal(s.saved, lang); assert.equal(s.lang, lang); assert.equal(s.dir, RTL.includes(lang) ? 'rtl' : 'ltr'); assert.deepEqual(s.checked, [lang]); assert.equal(s.stage, 'lang', 'stays on the language step');
      for (const size of [{ width: 320, height: 568 }, { width: 393, height: 851 }, { width: 851, height: 393 }, { width: 1180, height: 820 }]) {
        await p.setViewportSize(size); await p.waitForTimeout(150);
        const g = await p.evaluate(() => { const btn = document.querySelector('#wv2 .wv-lang [data-act="lang-next"]'), list = document.querySelector('#wv2 .wv-list'); btn.scrollIntoView({ block: 'nearest' }); const r = btn.getBoundingClientRect(); return { overflow: document.documentElement.scrollWidth > innerWidth + 1, btnTop: r.top, btnBottom: r.bottom, h: innerHeight, listScrolls: list.scrollHeight > list.clientHeight + 1 } });
        assert.equal(g.overflow, false, lang + ' no sideways overflow ' + JSON.stringify(size));
        assert.ok(g.btnTop >= 0 && g.btnBottom <= g.h + 1, lang + ' Continue reachable on screen ' + JSON.stringify({ size, g }));
      }
      await p.setViewportSize({ width: 393, height: 851 });
      console.log('PASS', lang, 'chosen, saved, direction', RTL.includes(lang) ? 'rtl' : 'ltr', ', four layouts');
    }
    // Continue goes on to the introduction.
    const light = await p.evaluate(() => getComputedStyle(document.getElementById('wv2')).backgroundColor);
    await p.locator('#wv2 .wv-lang [data-act="lang-next"]').click();
    await p.waitForSelector('#wv2 .wv-scr.wv-intro.on');
    // Dark theme (a new user whose theme is already dark): the welcome opens dark.
    const ctxDark = await b.newContext({ viewport: { width: 393, height: 851 }, serviceWorkers: 'block' });
    await ctxDark.route(u => !u.href.startsWith(base), r => r.abort());
    await ctxDark.addInitScript(() => { if (sessionStorage.s) return; sessionStorage.s = 1; localStorage.appLanguage = 'en'; localStorage.themeMode = 'dark' });
    const d = await ctxDark.newPage(); d.on('pageerror', e => errors.push(e.message));
    await d.goto(base + '/index.html'); await d.waitForSelector('#wv2 .wv-scr.wv-lang.on', { timeout: 120000 });
    const dark = await d.evaluate(() => getComputedStyle(document.getElementById('wv2')).backgroundColor);
    assert.notEqual(dark, light, 'the welcome opens dark for a dark theme');
    await ctxDark.close();
    assert.deepEqual(errors, []);
    console.log('PASS Continue goes to the introduction, dark theme opens dark, no page errors');
  } finally { await b.close(); srv.close() }
})().catch(e => { console.error(e); process.exit(1) });
