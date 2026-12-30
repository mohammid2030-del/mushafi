// WebView compatibility: the Array.prototype.at fallback in index.html, checked against the browser's own
// implementation, then a full start-up with the APIs a WebView 86–91 lacks taken away. Assets served on :8765.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const ROOT = process.env.ROOT || 'http://127.0.0.1:8765/';
const html = fs.readFileSync(path.join(__dirname, '../../assets/index.html'), 'utf8');
const poly = /<script>(\/\* WebView before 92 has no Array\.prototype\.at[\s\S]*?)<\/script>/.exec(html)[1];
const SEED = `if (!localStorage.__seeded) { localStorage.__seeded='1'; Object.assign(localStorage,{mushafiWelcomeCompleted:'1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}',mushafiFirstTourPending:'0',appLanguage:'ar',pageTurnChosen:'1',mushafZoomTip:'1'}); }`;
(async () => {
  const b = await chromium.launch(); let failed = 0;
  // 1. the fallback against the native method: positive, negative, out of range, non-integer, NaN, strings, Infinity, holes, array-likes
  { const p = await b.newPage();
    const r = await p.evaluate(poly => { const native = Array.prototype.at; delete Array.prototype.at; new Function(poly)(); const mine = Array.prototype.at; Object.defineProperty(Array.prototype, 'at', { value: native, writable: true, configurable: true });
      const arrays = [[], [1], [1, 2, 3], ['a', , 'c'], [undefined, null, 0]], idx = [0, 1, 2, 3, -1, -2, -3, -4, 1.7, -1.2, NaN, '1', '-1', '', null, undefined, Infinity, -Infinity, 2 ** 53, {}];
      const out = []; for (const a of arrays) for (const i of idx) { const x = native.call(a, i), y = mine.call(a, i); if (!Object.is(x, y)) out.push([JSON.stringify(a), String(i), x, y]); }
      const like = { length: 2, 0: 'x', 1: 'y' }; if (mine.call(like, -1) !== 'y') out.push(['array-like', -1]);
      return { mismatches: out, enumerable: Object.keys(Array.prototype).includes('at'), name: mine.name, keepsNative: (() => { const n = Array.prototype.at; new Function(poly)(); return Array.prototype.at === n; })() }; }, poly);
    const ok = !r.mismatches.length && !r.enumerable && r.keepsNative;
    console.log(ok ? 'PASS' : 'FAIL', 'fallback matches the native Array.prototype.at; native kept when present', JSON.stringify(r)); failed += !ok; await p.close(); }
  // 2. full start-up without the APIs a WebView 86–91 lacks (Array/String/TypedArray .at, crypto.randomUUID): ready, no script errors, the five tabs open their screens
  { const ctx = await b.newContext({ viewport: { width: 393, height: 830 } }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message.slice(0, 100))); await ctx.route(/workers\.dev|islamhouse|githubusercontent/, r => r.abort());
    await p.addInitScript(s => eval(s), SEED + `window.__calls=[];window.AndroidReader={startupReady(){__calls.push('ready')},startupFailed(r){__calls.push('failed:'+r)}};delete Array.prototype.at;delete String.prototype.at;delete Object.getPrototypeOf(Int8Array.prototype).at;delete Crypto.prototype.randomUUID;`);
    await p.goto(ROOT + 'index.html'); await p.waitForFunction(() => window.__calls.length, null, { timeout: 60000 });
    const opened = {}; for (const [id, want] of [['n-quran', 'mushaf'], ['n-dua', 'duas'], ['n-player', 'recitation'], ['n-more', 'more'], ['n-home', 'home']]) { await p.click('#' + id); await p.waitForTimeout(400); opened[id] = await p.evaluate(() => view) === want; }
    const calls = await p.evaluate(() => window.__calls), ok = calls[0] === 'ready' && Object.values(opened).every(Boolean) && !errs.length;
    console.log(ok ? 'PASS' : 'FAIL', 'start-up as on WebView 86–91', JSON.stringify({ calls, opened, errs })); failed += !ok; await ctx.close(); }
  await b.close(); process.exit(failed ? 1 : 0);
})();
