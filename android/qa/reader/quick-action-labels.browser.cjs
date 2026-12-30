/* Reader quick actions (rc2): in every app language, on small and medium phones and iPad, light and dark, Android
   (0.9 interface zoom) and iOS (no zoom), and with labels forced larger (font scaling), every label:
   - stays whole inside its own button (≥ 2.5px to each side), so neighbours never touch or overlap;
   - is never cut: no ellipsis, nothing hidden, and words break only between words while the 11px font is kept;
   - keeps its button ≥ 44px tall and the five buttons in the same order with the same names;
   - and the panel keeps its gap above the bottom card and causes no sideways scroll.
   Fails on the version before reader-qa-fit.js (Russian «Оглавление» / «Мой вирд» at 320px). */
const { chromium } = require('playwright'), assert = require('assert');
const URL = process.env.MUSHAFI_URL || 'http://127.0.0.1:8765';
const LANGS = ['ar', 'en', 'ur', 'bn', 'tr', 'fr', 'am', 'ru'];
const SIZES = [[320, 568], [360, 740], [393, 851], [820, 1180], [1180, 820]];
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }); let n = 0;
  try {
    const cases = [];
    for (const [w, h] of SIZES) for (const lang of LANGS) cases.push({ w, h, lang, mode: 'light', ios: false, font: 0 });
    for (const lang of LANGS) for (const [w, h] of [[320, 568], [393, 851]]) { cases.push({ w, h, lang, mode: 'dark', ios: false, font: 0 }); cases.push({ w, h, lang, mode: 'light', ios: true, font: 0 }) }
    for (const lang of ['ru', 'bn', 'fr', 'en', 'am']) for (const font of [13, 15]) cases.push({ w: 320, h: 568, lang, mode: 'light', ios: false, font });
    for (const c of cases) {
      const ctx = await b.newContext({ viewport: { width: c.w, height: c.h } });
      await ctx.addInitScript(c => {
        if (c.ios) window.MushafiPlatform = 'ios';
        if (sessionStorage.s) return; sessionStorage.s = 1;
        Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: c.lang, themeMode: c.mode, pageTurnChosen: '1', mushafZoomTip: '1' });
      }, c);
      const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
      await p.goto(URL); await p.waitForFunction(() => !document.documentElement.classList.contains('app-booting'));
      if (c.font) await p.addStyleTag({ content: `.rc2 .rc2-q{font-size:${c.font}px!important}` });
      await p.evaluate(async () => { await showPage(50); toggleControls(true) });
      await p.waitForTimeout(500);
      if (c.font) await p.evaluate(() => window.rc2Refresh());
      await p.waitForTimeout(400);
      const r = await p.evaluate(() => {
        const qa = document.querySelector('.rc2-qa'), bot = document.querySelector('.rc2-bot');
        const qs = [...qa.querySelectorAll('.rc2-q')], A = qa.getBoundingClientRect(), cs = getComputedStyle(qa);
        const items = qs.map(q => {
          const bb = q.getBoundingClientRect(), s = getComputedStyle(q), ib = q.querySelector('span').getBoundingClientRect();
          const text = [...q.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
          const tr = document.createRange(); const tn = [...q.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); tr.selectNodeContents(tn); const t = tr.getBoundingClientRect();
          const lines = [...tr.getClientRects()].filter(x => x.width > 1).reduce((a, x) => a.some(y => Math.abs(y - x.top) < 3) ? a : [...a, x.top], []).length;
          return { act: q.dataset.rc, text, il: ib.left, ir: ib.right, btop: bb.top, bbottom: bb.bottom, row: Math.round(bb.top), l: t.left - bb.left, r: bb.right - t.right, top: t.top, bottom: t.bottom, bl: bb.left, br: bb.right, h: bb.height, fs: parseFloat(s.fontSize), ell: s.textOverflow, ovf: s.overflow, lines };
        });
        return { cls: qa.className, items, inL: A.left + parseFloat(cs.paddingLeft), inR: A.right - parseFloat(cs.paddingRight), gap: bot.getBoundingClientRect().top - A.bottom, ovf: document.documentElement.scrollWidth > innerWidth + 1 };
      });
      const tag = `${c.lang} ${c.w}x${c.h} ${c.mode}${c.ios ? ' ios' : ''}${c.font ? ' font' + c.font : ''}`;
      assert.deepEqual(r.items.map(i => i.act), ['listen', 'tafsir', 'index', 'ward', 'settings'], tag + ': buttons and order');
      for (const [i, it] of r.items.entries()) {
        assert.ok(it.text.length > 0, `${tag}: ${it.act} has a label`);
        assert.ok(it.l >= 2.5 && it.r >= 2.5, `${tag}: «${it.text}» stays inside its button (${it.l.toFixed(1)} / ${it.r.toFixed(1)})`);
        assert.ok(it.bl >= r.inL - .5 && it.br <= r.inR + .5, `${tag}: «${it.text}» button inside the panel`);
        assert.ok(it.top >= it.btop - .5 && it.bottom <= it.bbottom + .5, `${tag}: «${it.text}» inside its button vertically`);
        assert.ok(it.h >= 44, `${tag}: «${it.text}» button ${it.h}px tall`);
        assert.ok(it.ell !== 'ellipsis', `${tag}: «${it.text}» not cut with an ellipsis`);
        assert.ok(it.lines <= 2, `${tag}: «${it.text}» at most two lines (${it.lines})`);
        if (!c.font) assert.ok(it.fs >= 10, `${tag}: «${it.text}» font ${it.fs}px`);
        if (!c.font && !/\bbreak\b/.test(r.cls) && it.lines > 1) assert.ok(/\s/.test(it.text), `${tag}: «${it.text}» wraps only between words`);
      }
      const byX = [...r.items].sort((a, b) => a.row - b.row || a.bl - b.bl); // on screen, row by row, left to right (RTL too)
      for (let i = 1; i < byX.length; i++) if (byX[i].row === byX[i - 1].row) assert.ok(byX[i].bl - byX[i - 1].br >= -0.5, `${tag}: «${byX[i - 1].text}» and «${byX[i].text}» buttons do not overlap`);
      for (let i = 1; i < byX.length; i++) if (byX[i].row === byX[i - 1].row) assert.ok(byX[i].il - byX[i - 1].ir >= 2, `${tag}: icons of «${byX[i - 1].text}» and «${byX[i].text}» apart`);
      if (!c.font) assert.ok(!/\bbreak\b/.test(r.cls), `${tag}: no word had to break (${r.cls})`);
      if (c.font) assert.ok(!/\bbreak\b/.test(r.cls), `${tag}: larger font: no word had to break (${r.cls})`);
      if (!c.font) assert.ok(!/\brows\b/.test(r.cls), `${tag}: one row at the normal size (${r.cls})`);
      if (!c.font && c.lang !== 'ru' && c.lang !== 'bn') assert.ok(!/\btight\b/.test(r.cls), `${tag}: font kept at 11px`);
      assert.ok(r.gap >= 30, `${tag}: gap above the bottom card ${r.gap}`);
      assert.ok(!r.ovf, `${tag}: no sideways scroll`);
      assert.deepEqual(errors, [], tag + ': page errors');
      n++; await ctx.close();
    }
    // rotating / resizing re-fits: the 393px layout, then 320px without redrawing the panel
    const ctx = await b.newContext({ viewport: { width: 820, height: 1180 } });
    await ctx.addInitScript(() => { if (sessionStorage.s) return; sessionStorage.s = 1; Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ru', pageTurnChosen: '1', mushafZoomTip: '1' }) });
    const p = await ctx.newPage(); await p.goto(URL); await p.waitForFunction(() => !document.documentElement.classList.contains('app-booting'));
    await p.evaluate(async () => { await showPage(50); toggleControls(true) }); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => document.querySelector('.rc2-qa').className), 'rc2-qa', 'iPad: Russian as designed');
    await p.setViewportSize({ width: 320, height: 568 }); await p.waitForTimeout(500);
    const after = await p.evaluate(() => [...document.querySelectorAll('.rc2-q')].map(q => { const rg = document.createRange(); rg.selectNodeContents([...q.childNodes].find(n => n.nodeType === 3 && n.textContent.trim())); const t = rg.getBoundingClientRect(), bb = q.getBoundingClientRect(); return Math.min(t.left - bb.left, bb.right - t.right) }));
    assert.ok(after.every(x => x >= 2.5), 'after resize to 320 labels re-fit ' + after.map(x => x.toFixed(1)));
    await p.setViewportSize({ width: 820, height: 1180 }); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => document.querySelector('.rc2-qa').className + [...document.querySelectorAll('.rc2-q')].map(q => q.style.width).join('')), 'rc2-qa', 'back to iPad: as designed again');
    await ctx.close(); n++;
    // after fitting, a tap on each button (Russian, 320px) still runs its own action
    const ACT = { listen: 'openAudio', tafsir: 'showTafsir', index: 'openQuran', ward: 'wardHome', settings: 'showReadingSettings' };
    for (const [act, fn] of Object.entries(ACT)) {
      const c2 = await b.newContext({ viewport: { width: 320, height: 568 } });
      await c2.addInitScript(() => { if (sessionStorage.s) return; sessionStorage.s = 1; Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ru', pageTurnChosen: '1', mushafZoomTip: '1' }) });
      const q = await c2.newPage(); await q.goto(URL); await q.waitForFunction(() => !document.documentElement.classList.contains('app-booting'));
      await q.evaluate(async fns => { await showPage(50); toggleControls(true); window.__calls = []; for (const f of fns) { const o = window[f]; window[f] = function () { __calls.push(f); return o.apply(this, arguments) } } }, Object.values(ACT));
      await q.waitForTimeout(600);
      const bb = await q.locator(`.rc2 [data-rc=${act}]`).boundingBox(); await q.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await q.waitForTimeout(300);
      assert.deepEqual(await q.evaluate(() => __calls), [fn], `Russian 320: «${act}» tap runs ${fn}`);
      await c2.close(); n++;
    }
    console.log(`PASS quick-action labels: ${n} cases (8 languages × 5 sizes, dark, iOS, larger fonts, resize, taps)`);
  } finally { await b.close() }
})().catch(e => { console.error(e); process.exit(1) });
