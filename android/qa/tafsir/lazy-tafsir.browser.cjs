#!/usr/bin/env node
// Tafsir loaded on demand (android/assets/lazy-data.js): every place that shows the tafsir still shows the same text.
// Usage (from the repository root):  node android/qa/tafsir/lazy-tafsir.browser.cjs [--before DIR]
//   --before  assets of the version before lazy loading (e.g. from `git archive`); when given, the shared-tafsir
//             verse ranges of all 6236 verses and the listening-tafsir texts are compared with that version.
// All network outside the app's own files is cut, so every check also runs as it would offline.
// Exits with code 1 on the first failed check.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), http = require('http'), vm = require('vm');

const ROOT = path.resolve(__dirname, '../../assets');
const bi = process.argv.indexOf('--before'), BEFORE = bi > 0 ? path.resolve(process.argv[bi + 1]) : null;
const ctx = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(ROOT, 'tafsir.js'), 'utf8') + ';this.t=tafsirMuyassar', ctx);
const TAFSIR = ctx.t, KEYS = Object.keys(TAFSIR);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg' };
function serve(root) {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => res({ s, base: 'http://127.0.0.1:' + s.address().port }));
  });
}
function seed() {
  if (sessionStorage.seeded) return; sessionStorage.seeded = 1;
  Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ar', themeMode: 'light', pageTurnChosen: '1', mushafZoomTip: '1' });
}

let browser, passed = 0;
const ok = (name) => { passed++; console.log('  ✓ ' + name); };

// A fresh app page; counts requests for tafsir.js; `block(n)` makes the first n tafsir.js requests fail (n = Infinity: all).
async function open(base, { cpu = 1, block = 0 } = {}) {
  const c = await browser.newContext({ viewport: { width: 393, height: 851 }, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', reducedMotion: 'reduce', serviceWorkers: 'block' });
  const state = { tafsirRequests: 0, block, errors: [] };
  await c.route('**/*', r => {
    const u = r.request().url();
    if (!u.startsWith(base)) return r.abort(); // offline: nothing outside the app
    if (u.endsWith('/tafsir.js')) { state.tafsirRequests++; if (state.block > 0) { state.block--; return r.abort(); } }
    return r.continue();
  });
  const p = await c.newPage();
  p.on('pageerror', e => state.errors.push(e.message.split('\n')[0]));
  if (cpu > 1) { const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu }); }
  await p.addInitScript(seed);
  await p.goto(base + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => !document.documentElement.classList.contains('app-booting'), null, { timeout: 180000 });
  await p.waitForTimeout(300);
  return { p, c, state };
}
const sheetText = p => p.locator('.ts2 .ts2-text').textContent();
async function waitSheet(p, key) {
  const [c, v] = key.split(':');
  await p.waitForFunction(([c, v]) => { const chips = document.querySelector('.ts2 .ts2-chips')?.textContent || '';
    return chips.includes('الآية ' + v) && document.querySelector('.ts2 .ts2-text')?.textContent; }, [c, toW(v)], { timeout: 30000 });
}
const toW = n => String(n); // the sheet writes verse numbers with W(), Western digits

(async () => {
  browser = await chromium.launch();
  const { s, base } = await serve(ROOT);
  try {
    console.log('start-up');
    {
      const { p, c, state } = await open(base);
      const r = await p.evaluate(() => ({ defined: typeof tafsirMuyassar !== 'undefined', ready: MushafiData.ready('tafsir'),
        res: performance.getEntriesByType('resource').some(e => e.name.endsWith('/tafsir.js')) }));
      assert.equal(r.defined, false); assert.equal(r.ready, false); assert.equal(r.res, false); assert.equal(state.tafsirRequests, 0);
      assert.deepEqual(state.errors, []);
      ok('tafsir.js is not loaded at start-up, and start-up has no errors');
      await c.close();
    }

    console.log('tafsir sheet (opened before the mushaf, so nothing was prefetched)');
    {
      const { p, c, state } = await open(base, { cpu: 4 });
      const t0 = Date.now();
      await p.evaluate(() => showTafsir('2:255'));
      await waitSheet(p, '2:255');
      const ms = Date.now() - t0;
      assert.equal(await sheetText(p), TAFSIR['2:255']);
      assert.equal(state.tafsirRequests, 1);
      ok(`first tafsir shows the exact text of 2:255 (${ms} ms on first use, CPU ×4, includes drawing the sheet)`);

      // swipe on the verse card: right = next verse, left = previous (RTL), across surah borders too
      const swipe = async dx => { const b = await p.locator('.ts2 .ts2-card').boundingBox(), y = b.y + b.height / 2, x = b.x + b.width / 2;
        await p.mouse.move(x - dx / 2, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y, { steps: 4 }); await p.mouse.up(); };
      await swipe(160); await waitSheet(p, '2:256'); assert.equal(await sheetText(p), TAFSIR['2:256']);
      await swipe(-160); await waitSheet(p, '2:255'); assert.equal(await sheetText(p), TAFSIR['2:255']);
      ok('swiping between verses shows the right verse and text (2:255 → 2:256 → 2:255)');
      await p.evaluate(() => showTafsir('1:7')); await waitSheet(p, '1:7');
      await swipe(160); await waitSheet(p, '2:1'); assert.equal(await sheetText(p), TAFSIR['2:1']);
      ok('swiping past the last verse of a surah goes to the next surah (1:7 → 2:1)');
      for (const k of ['114:6', '9:1', '18:110', '36:1', '67:30']) { await p.evaluate(k => showTafsir(k), k); await waitSheet(p, k); assert.equal(await sheetText(p), TAFSIR[k]); }
      ok('sample verses across the Quran match the source text (114:6, 9:1, 18:110, 36:1, 67:30)');
      assert.equal(state.tafsirRequests, 1); assert.equal(await p.locator('script[data-lazy=tafsir]').count(), 1);
      assert.deepEqual(state.errors, []);
      ok('tafsir.js was requested once in the whole session; no page errors');
      const all = await p.evaluate(keys => keys.filter(k => tafsirOf(k) === undefined).length, KEYS);
      assert.equal(all, 0); assert.equal(KEYS.length, 6236);
      const same = await p.evaluate(keys => keys.map(k => tafsirOf(k)), KEYS);
      assert.ok(same.every((t, i) => t === TAFSIR[KEYS[i]]));
      ok('all 6236 verses read back exactly as in tafsir.js');
      await c.close();
    }

    console.log('requests at the same time');
    {
      const { p, c, state } = await open(base);
      await p.evaluate(() => { showTafsir('3:1'); showTafsir('3:2'); MushafiData.load('tafsir'); MushafiData.prefetch('tafsir'); });
      await waitSheet(p, '3:2'); await p.waitForTimeout(400);
      assert.equal(await sheetText(p), TAFSIR['3:2']);
      assert.equal(state.tafsirRequests, 1); assert.equal(await p.locator('script[data-lazy=tafsir]').count(), 1);
      assert.deepEqual(state.errors, []);
      ok('four requests before the file arrived share one load; the last verse asked for is the one shown');
      await c.close();
    }

    console.log('opening the mushaf prefetches; long-press preview');
    {
      const { p, c, state } = await open(base);
      await p.evaluate(() => read(2, 5));
      await p.waitForFunction(() => MushafiData.ready('tafsir'), null, { timeout: 30000 });
      assert.equal(state.tafsirRequests, 1);
      ok('opening the mushaf loads the tafsir in the background');
      await p.waitForTimeout(500);
      await p.evaluate(() => selectVerse('2:5'));
      const q = await p.locator('.verse-toolbar.lp2 .lp2-q').textContent();
      assert.ok(q.includes(TAFSIR['2:5'].slice(0, 40)), q);
      ok('long-press on a verse shows the tafsir preview');
      assert.deepEqual(state.errors, []);
      await c.close();
    }

    console.log('learning lessons that quote the tafsir');
    {
      const { p, c, state } = await open(base);
      const lesson = await p.evaluate(() => { for (const c of learnCourses) for (const l of c.lessons) if (l.tafsir) return { cid: c.id, lid: l.id, key: l.surah ? l.surah + ':1' : l.key }; return null; });
      assert.ok(lesson, 'a lesson with tafsir');
      await p.evaluate(l => learnLesson(l.cid, l.lid), lesson);
      await p.waitForFunction(() => document.querySelector('#learn-practice .learn-tafsir p')?.textContent, null, { timeout: 30000 });
      assert.equal(await p.locator('#learn-practice .learn-tafsir p').textContent(), TAFSIR[lesson.key]);
      assert.deepEqual(state.errors, []);
      ok(`lesson ${lesson.lid} shows the tafsir of ${lesson.key} on first open`);
      await c.close();
    }

    console.log('listening tafsir (shared verse ranges)');
    const listening = async (b) => {
      const { p, c, state } = await open(b);
      const r = await p.evaluate(async keys => {
        if (typeof MushafiData !== 'undefined') await MushafiData.load('tafsir');
        const ranges = keys.map(k => { const r = tafsirSharedRange(k); return r.start + '-' + r.end; });
        const infos = ['1:1', '2:255', '2:256', '18:10', '114:6'].map(k => { surahState.chapter = +k.split(':')[0]; return listeningTafsirInfo(k); });
        return { ranges, infos };
      }, KEYS);
      await c.close(); return { ...r, errors: state.errors };
    };
    {
      const now = await listening(base);
      assert.equal(now.ranges.length, 6236); assert.ok(now.infos.every(i => i && i.text));
      assert.deepEqual(now.errors, []);
      ok('listening tafsir builds its card for verses in five surahs');
      if (BEFORE) {
        const b = await serve(BEFORE), old = await listening(b.base); b.s.close();
        assert.deepEqual(now.ranges, old.ranges); assert.deepEqual(now.infos, old.infos);
        ok('shared-tafsir ranges of all 6236 verses and the listening cards equal the version before lazy loading');
      }
      const { p, c, state } = await open(base);
      const first = await p.evaluate(() => { surahState.chapter = 2; return listeningTafsirInfo('2:255'); });
      assert.equal(first, null);
      await p.waitForFunction(() => MushafiData.ready('tafsir'), null, { timeout: 30000 });
      assert.equal(await p.evaluate(() => listeningTafsirInfo('2:255').text), TAFSIR['2:255']);
      assert.deepEqual(state.errors, []);
      ok('listening before the tafsir is loaded: no card for a moment, the load starts, then the card has the text');
      await c.close();
    }

    console.log('a new user finishes the welcome');
    {
      // The welcome's last step used to check the tafsir among the start-up library; it must finish without it.
      const c = await browser.newContext({ viewport: { width: 393, height: 851 }, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', reducedMotion: 'reduce' });
      await c.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message.split('\n')[0]));
      await p.goto(base + '/index.html');
      await p.waitForSelector('#wv2 [data-act="lang-next"]', { timeout: 120000, state: 'attached' });
      const act = async a => { await p.evaluate(a => document.querySelector('#wv2 [data-act="' + a + '"]').click(), a); await p.waitForTimeout(450); };
      await act('lang-next');
      for (let i = 0; i < 20 && !(await p.evaluate(() => !!document.querySelector('.wv-setup')?.offsetParent)); i++) await act('next');
      await act('start'); await p.waitForTimeout(2500);
      const r = await p.evaluate(() => ({ err: document.querySelector('.wv-setup .wv-err')?.textContent || '', done: localStorage.mushafiWelcomeCompleted || '', tafsir: typeof tafsirMuyassar !== 'undefined' }));
      assert.equal(r.err, ''); assert.equal(r.done, '1'); assert.equal(r.tafsir, false); assert.deepEqual(errors, []);
      ok('the welcome finishes («ابدأ») without loading the tafsir');
      await c.close();
    }

    console.log('when loading fails');
    {
      const { p, c, state } = await open(base, { block: 1 });
      await p.evaluate(() => showTafsir('1:1')); await waitSheet(p, '1:1');
      assert.equal(await sheetText(p), TAFSIR['1:1']); assert.equal(state.tafsirRequests, 2);
      ok('one failed load: retried quietly, the sheet shows the text');
      await c.close();
    }
    {
      const { p, c, state } = await open(base, { block: Infinity });
      await p.evaluate(() => showTafsir('1:1')); await waitSheet(p, '1:1');
      assert.equal(await sheetText(p), 'التفسير غير متاح لهذه الآية.');
      assert.deepEqual(state.errors, []);
      ok('the file cannot be read at all: the sheet opens with the existing «not available» line, no page error');
      state.block = 0;
      await p.evaluate(() => showTafsir('1:2')); await waitSheet(p, '1:2');
      assert.equal(await sheetText(p), TAFSIR['1:2']);
      ok('the next tafsir opened after the file is readable again loads it and shows the text');
      await c.close();
    }
    console.log(`PASS: ${passed} checks`);
  } finally { await browser.close(); s.close(); }
})().catch(e => { console.error('FAIL:', e.message); process.exit(1); });
