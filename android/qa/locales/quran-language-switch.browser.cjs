#!/usr/bin/env node
// Regression test: the Mushaf text language switch (Arabic ↔ translation of the meanings) must be reachable from the
// reader panel that users actually see (rc2), in every app language that has a translation.
// From 7f1ecdd (2026-12-06) to this test the switch lived only in the old tap controls, which are always hidden:
// translations could not be opened, and a reader who had chosen one could not go back to Arabic.
// Usage (from android/): node qa/locales/quran-language-switch.browser.cjs [--root DIR] [--lang xx,yy] [--shots DIR]
// Serves the assets itself; no network beyond the app's own files. Headless Chromium: not a device test.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), http = require('http');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.resolve(opt('root', path.join(__dirname, '../../assets')));
const LANGS = opt('lang', 'en,ur,bn,tr,fr,am,ru').split(','), SHOTS = opt('shots', null);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r) });
const DIR = { en: 'ltr', ur: 'rtl', bn: 'ltr', tr: 'ltr', fr: 'ltr', am: 'ltr', ru: 'ltr' };
const PAGE = { en: 'Page 50 of 604', tr: 'Sayfa 50 / 604', bn: 'পাতা 50 604-এর মধ্যে' }; // the Turkish and Bengali wording fixed with this switch
const FILE = { en: 'english', ur: 'urdu', bn: 'bengali', tr: 'turkish', fr: 'french', am: 'amharic', ru: 'russian' };
let passed = 0; const ok = (name, info) => { passed++; console.log('PASS', name, info === undefined ? '' : JSON.stringify(info)) };

async function open(ctx, base, page) {
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(base + '/index.html');
  await p.waitForFunction(() => !document.documentElement.classList.contains('app-booting'), null, { timeout: 120000 });
  await p.evaluate(async page => { await showPage(page); toggleControls(true) }, page);
  await p.waitForSelector('.rc2 .rc2-bot');
  return { p, errors };
}
const finishGuide = async p => { await p.waitForSelector('.quran-translation-guide'); for (let i = 0; i < 3; i++) await p.locator('[data-quran-guide-next]').click(); await p.waitForSelector('.quran-translation-guide', { state: 'detached' }) };
const state = p => p.evaluate(() => {
  const leaf = document.querySelector('.mushaf-reader .page-leaf'), sw = document.querySelector('.rc2 .rc2-ql');
  const btns = [...(sw?.querySelectorAll('button') || [])], pressed = btns.filter(b => b.getAttribute('aria-checked') === 'true').map(b => b.dataset.quranLanguage);
  const a11y = { group: sw?.getAttribute('role'), groupName: sw?.getAttribute('aria-label') || '', roles: btns.map(b => b.getAttribute('role')), tabbable: btns.filter(b => b.tabIndex === 0).map(b => b.dataset.quranLanguage),
    tickOnChosenOnly: btns.every(b => (getComputedStyle(b.querySelector('.rc2-ql-tick')).display !== 'none') === (b.getAttribute('aria-checked') === 'true')), minHeight: Math.min(...btns.map(b => b.getBoundingClientRect().height)),
    distinct: btns.length === 2 && getComputedStyle(btns[0]).backgroundImage !== getComputedStyle(btns[1]).backgroundImage };
  const qa = document.querySelector('.rc2-qa')?.getBoundingClientRect(), bot = document.querySelector('.rc2-bot')?.getBoundingClientRect();
  return { saved: localStorage.quranTextLanguage || null, english: leaf?.classList.contains('english-page'), leafDir: leaf?.dir || leaf?.getAttribute('dir'), leafLang: leaf?.lang,
    switchShown: !!sw && getComputedStyle(sw).visibility === 'visible' && sw.getBoundingClientRect().height > 0, buttons: btns.length, pressed, a11y, pageLabel: document.querySelector('.rc2 .rc2-bl>span')?.innerText.replace(/\s+/g, ' '),
    gapQaBot: qa && bot ? Math.round(bot.top - qa.bottom) : null, overflow: document.documentElement.scrollWidth > innerWidth + 1,
    oldControlsHidden: getComputedStyle(document.querySelector('.reader-controls')).visibility === 'hidden', page: pageNumber,
    firstText: document.querySelector('.english-verse-text')?.textContent || document.querySelector('.page-lines')?.textContent?.slice(0, 40) };
});

let arGap = null; // gap between the quick actions and the bottom card in the Arabic app (no switch)
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  try {
    // Arabic app: no translation exists for it, so the switch stays away and the panel keeps its usual layout.
    {
      const ctx = await b.newContext({ viewport: { width: 393, height: 851 }, serviceWorkers: 'block' });
      await ctx.route(u => !u.href.startsWith(base), r => r.abort());
      await ctx.addInitScript(() => { if (sessionStorage.s) return; sessionStorage.s = 1; Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', tkSettings: '{"auto":false}', appLanguage: 'ar', pageTurnChosen: '1', mushafZoomTip: '1' }) });
      const { p, errors } = await open(ctx, base, 50), s = await state(p);
      assert.equal(s.switchShown, false); assert.equal(s.english, false);
      const qaBottom = await p.evaluate(() => getComputedStyle(document.querySelector('.rc2-qa')).bottom); arGap = s.gapQaBot;
      assert.deepEqual(errors, []);
      ok('ar: no switch, Arabic Mushaf, panel unchanged', { qaBottom });
      await ctx.close();
    }
    for (const lang of LANGS) {
      for (const [w, h, ts] of [[393, 851, 'm'], [320, 568, 's'], [320, 568, 'l']]) {
        const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
        await ctx.route(u => !u.href.startsWith(base), r => r.abort());
        await ctx.addInitScript(([lang, ts]) => { if (localStorage.mushafiWelcomeCompleted) return; Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', tkSettings: '{"auto":false}', appLanguage: lang, uiTextSize: ts, pageTurnChosen: '1', mushafZoomTip: '1' }) }, [lang, ts]);
        let { p, errors } = await open(ctx, base, 50);
        const tag = `${lang} ${w}x${h} text-${ts}`;
        // 1. Arabic first: the switch is in the visible panel, Arabic pressed; the old controls stay hidden.
        let s = await state(p);
        assert.equal(s.switchShown, true, tag + ' switch visible: ' + JSON.stringify(s)); assert.equal(s.buttons, 2); assert.deepEqual(s.pressed, ['ar']);
        assert.equal(s.english, false); assert.equal(s.oldControlsHidden, true); assert.equal(s.overflow, false, tag + ' overflow');
        assert.equal(s.a11y.group, 'radiogroup'); assert.ok(s.a11y.groupName.length > 0, tag + ' group has a name'); assert.deepEqual(s.a11y.roles, ['radio', 'radio']);
        assert.deepEqual(s.a11y.tabbable, ['ar'], tag + ' roving focus on the chosen one'); assert.equal(s.a11y.tickOnChosenOnly, true, tag + ' check mark on the chosen language only');
        assert.ok(s.a11y.minHeight >= 44, tag + ' touch size ' + s.a11y.minHeight); assert.equal(s.a11y.distinct, true, tag + ' chosen one looks different');
        if (PAGE[lang]) assert.equal(s.pageLabel, PAGE[lang], tag + ' page count wording');
        assert.ok(Math.abs(s.gapQaBot - arGap) <= 1, tag + ' quick actions keep their usual gap above the bottom card: ' + s.gapQaBot + ' vs ' + arGap);
        const arabic = s.firstText;
        await p.locator('.rc2 [data-quran-language="ar"]').focus(); await p.keyboard.press(lang === 'ur' ? 'ArrowLeft' : 'ArrowRight');
        assert.equal(await p.evaluate(() => document.activeElement?.dataset.quranLanguage), lang, tag + ' arrow key moves focus');
        assert.equal(await p.locator('.quran-translation-guide').count(), 0, tag + ' arrow key alone does not switch');
        if (SHOTS && w === 393 && ts === 'm') await p.screenshot({ path: path.join(SHOTS, `ql-${lang}-arabic.png`) });
        // 2. Choose the translation: the guide opens first (existing flow), then the page shows the translation.
        await p.locator(`.rc2 [data-quran-language="${lang}"]`).click();
        await finishGuide(p);
        await p.waitForSelector('.mushaf-reader .english-page');
        await p.evaluate(() => toggleControls(true)); await p.waitForSelector('.rc2 .rc2-ql');
        s = await state(p);
        assert.equal(s.saved, lang); assert.equal(s.english, true); assert.equal(s.leafDir, DIR[lang], tag + ' text direction'); assert.equal(s.leafLang, lang);
        assert.deepEqual(s.pressed, [lang]); assert.equal(s.page, 50, tag + ' same page');
        const want = JSON.parse(fs.readFileSync(path.join(ROOT, `quran-${FILE[lang]}-meanings.json`))).verses;
        const shown = await p.evaluate(() => [...document.querySelectorAll('.english-verse-text')].map(e => [e.dataset.key, e.textContent]));
        assert.ok(shown.length > 0); for (const [k, t] of shown) assert.equal(t, want[k], tag + ' translation text of ' + k + ' is the file text');
        if (SHOTS && w === 393 && ts === 'm') { await p.screenshot({ path: path.join(SHOTS, `ql-${lang}-translation.png`) }); }
        // 3. Reader functions still work on the translated page: next page, verse tafsir, bookmark, listen sheet.
        await p.evaluate(async () => { await showPage(51) }); assert.equal(await p.evaluate(() => pageNumber), 51);
        assert.equal(await p.locator('.mushaf-reader .english-page').count() > 0, true, tag + ' next page translated');
        const key = await p.evaluate(() => document.querySelector('.english-verse-text').dataset.key);
        await p.evaluate(k => showTafsir(k), key); await p.waitForSelector('.ts2'); await p.evaluate(() => closeFeatureSheet());
        await p.evaluate(() => toggleControls(true)); await p.waitForSelector('.rc2 [data-rc="mark"]');
        const markedBefore = await p.evaluate(k => saved.includes(k), await p.evaluate(() => mushafPages[pageNumber].keys[0]));
        await p.locator('.rc2 [data-rc="mark"]').click();
        assert.notEqual(await p.evaluate(() => saved.includes(mushafPages[pageNumber].keys[0])), markedBefore, tag + ' bookmark toggles');
        await p.evaluate(() => toggleControls(true)); await p.waitForSelector('.rc2 .rc2-ql');
        // 4. Restart the app: the choice is kept and restored.
        await p.close();
        ({ p, errors: errors } = await open(ctx, base, 51));
        await p.waitForSelector('.mushaf-reader .english-page');
        s = await state(p);
        assert.equal(s.saved, lang); assert.equal(s.english, true); assert.deepEqual(s.pressed, [lang], tag + ' restored after restart');
        // 5. Back to Arabic from the panel: applies at once, Arabic text identical to before.
        await p.locator('.rc2 [data-quran-language="ar"]').click();
        await p.waitForFunction(() => !document.querySelector('.mushaf-reader .english-page'));
        await p.evaluate(async () => { await showPage(50); toggleControls(true) }); await p.waitForSelector('.rc2 .rc2-ql');
        s = await state(p);
        assert.equal(s.saved, 'ar'); assert.equal(s.english, false); assert.deepEqual(s.pressed, ['ar']); assert.equal(s.firstText, arabic, tag + ' Arabic text unchanged');
        assert.deepEqual(errors, [], tag + ' page errors');
        ok(`${tag}: switch visible, guide → translation (${DIR[lang]}), file text, next page, tafsir, bookmark, restored after restart, back to Arabic`);
        await ctx.close();
      }
    }
    // Dark theme and the khatma panel keep the switch.
    {
      const ctx = await b.newContext({ viewport: { width: 393, height: 851 }, serviceWorkers: 'block' });
      await ctx.route(u => !u.href.startsWith(base), r => r.abort());
      await ctx.addInitScript(() => { if (sessionStorage.s) return; sessionStorage.s = 1; Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', tkSettings: '{"auto":false}', appLanguage: 'en', themeMode: 'dark', pageTurnChosen: '1', mushafZoomTip: '1' }) });
      const { p, errors } = await open(ctx, base, 50), s = await state(p);
      assert.equal(s.switchShown, true); assert.equal(await p.evaluate(() => document.body.classList.contains('dark')), true);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ql-en-dark.png') });
      // rc2Decorate is shared with khatma-ui.js: the khatma decoration must still run with the switch added.
      const both = await p.evaluate(() => { const el = document.createElement('div'); el.innerHTML = '<div class="rc2-bot"><div class="rc2-bl"></div></div>'; let khatma = false; return typeof window.rc2Decorate === 'function' && (window.rc2Decorate(el), !!el.querySelector('.rc2-ql')) });
      assert.equal(both, true);
      // With the wird / khatma button in the page row the switch takes its own line, never squeezing that button.
      const withButton = await p.evaluate(() => { const el = document.createElement('div'); el.className = 'rc2'; el.innerHTML = '<div class="rc2-qa"></div><div class="rc2-bot"><div class="rc2-bl"><span>x</span><button class="rc2-ward">wird</button></div></div>'; document.body.append(el); window.rc2Decorate(el); const g = el.querySelector('.rc2-ql'), r = { inRow: !!el.querySelector('.rc2-bl .rc2-ql'), first: el.querySelector('.rc2-bot').firstElementChild === g }; el.remove(); return r });
      assert.deepEqual(withButton, { inRow: false, first: true });
      assert.deepEqual(errors, []);
      ok('dark theme: switch shown; rc2Decorate chain intact');
      await ctx.close();
    }
    console.log(`\nall ${passed} checks passed`);
  } finally { await b.close(); srv.close() }
})().catch(e => { console.error(e); process.exit(1) });
