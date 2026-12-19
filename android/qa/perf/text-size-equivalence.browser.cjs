#!/usr/bin/env node
// text-size.js takes each stylesheet in as it arrives. This compares a version against an earlier one:
// the transformed stylesheets (every rule and media query), the computed font size and line height of every
// element on the home screen, and, at the moment the app is shown, that no loaded sheet is left untransformed.
// Text sizes small / medium / large, as Android and as iPhone (different interface scale), and changing the
// size after start-up. Usage (from the repository root):
//   node android/qa/perf/text-size-equivalence.browser.cjs --before DIR [--after DIR]
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? path.resolve(a[i + 1]) : d; };
const BEFORE = opt('before', null), AFTER = opt('after', path.resolve(__dirname, '../../assets'));
if (!BEFORE) { console.error('--before DIR is required'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const serve = root => new Promise(res => { const s = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); })
  .listen(0, '127.0.0.1', () => res({ s, base: 'http://127.0.0.1:' + s.address().port })); });

async function snapshot(browser, base, size, ios) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', reducedMotion: 'reduce' });
  await c.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message.split('\n')[0]));
  await p.addInitScript(([size, ios]) => {
    if (ios) Object.defineProperty(window, 'MushafiPlatform', { value: 'ios' });
    if (!sessionStorage.s) { sessionStorage.s = 1; Object.assign(localStorage, { mushafiWelcomeCompleted: '1', mushafiFirstTourPending: '0', appLanguage: 'ar', themeMode: 'light', uiTextSize: size }); }
    // at the moment the app is shown: px/rem font sizes or line heights left untransformed in loaded sheets
    const KEEP = /(^|\/)(reader|reader-ui|reader-v2|reader-position|mushaf-[\w-]+|book-turn|page-turn-style|large-screens|window-insets)\.css(\?|$)/;
    window.__untransformed = () => { let n = 0; const walk = rs => { for (const r of rs) { if (r.style) for (const q of ['font-size', 'line-height']) { const v = r.style.getPropertyValue(q); if (v && /(px|rem)/.test(v) && !v.includes('--uf')) n++; } if (r.cssRules) walk(r.cssRules); } };
      for (const sh of document.styleSheets) { if (sh.href && KEEP.test(sh.href)) continue; try { walk(sh.cssRules); } catch (e) {} } return n; };
    let seen = false; new MutationObserver((_, o) => { const h = document.documentElement; if (!h) return; if (h.classList.contains('app-booting')) { seen = true; return; }
      if (seen) { window.__atReady = window.__untransformed(); o.disconnect(); } }).observe(document, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
  }, [size, ios]);
  await p.goto(base + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__atReady !== undefined, null, { timeout: 180000 });
  await p.waitForTimeout(1500);
  const take = () => p.evaluate(() => {
    const css = [...document.styleSheets].map(sh => { let t = ''; try { t = [...sh.cssRules].map(r => r.cssText).join('\n'); } catch (e) {} return (sh.href || 'inline').split('/').pop() + '\n' + t; }).join('\n\n');
    document.querySelector('.tk-wrap')?.remove(); document.body.classList.remove('tk-open');
    // keyed by the element's path, so content that comes and goes with the clock (counters, the time of day) is named, not miscounted
    const key = e => { const p = []; for (let n = e; n && n.id !== 'app'; n = n.parentElement) p.unshift(n.tagName.toLowerCase() + (n.classList[0] ? '.' + n.classList[0] : '') + ':' + [...n.parentElement.children].indexOf(n)); return p.join('>'); };
    const els = [...document.querySelectorAll('#app *')].map(e => { const s = getComputedStyle(e); return key(e) + '=' + s.fontSize + '/' + s.lineHeight; });
    return { css, els, n: els.length, untransformed: window.__untransformed() };
  });
  const r = await take(); r.atReady = await p.evaluate(() => window.__atReady);
  // change the size after start-up, then back
  const other = size === 'l' ? 's' : 'l';
  await p.evaluate(k => uiTextSize.set(k), other); await p.waitForTimeout(400);
  const changed = await take();
  await c.close();
  const h = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
  return { ...r, cssHash: h(r.css), elsHash: h(r.els.join('|')), changedCss: h(changed.css), changedEls: h(changed.els.join('|')), errors };
}

(async () => {
  const browser = await chromium.launch(), B = await serve(BEFORE), A = await serve(AFTER); let checks = 0;
  try {
    for (const ios of [false, true]) for (const size of ['s', 'm', 'l']) {
      const tag = `${ios ? 'iPhone' : 'Android'} · size ${size}`;
      const [b, x] = [await snapshot(browser, B.base, size, ios), await snapshot(browser, A.base, size, ios)];
      assert.deepEqual(x.errors, [], tag + ' errors'); assert.deepEqual(b.errors, [], tag + ' errors (before)');
      assert.equal(x.cssHash, b.cssHash, tag + ': transformed stylesheets differ');
      const mb = new Map(b.els.map(s => s.split('='))), mx = new Map(x.els.map(s => s.split('=')));
      const only = [...mb.keys()].filter(k => !mx.has(k)).concat([...mx.keys()].filter(k => !mb.has(k)));
      const shared = [...mx.keys()].filter(k => mb.has(k)), diff = shared.filter(k => mx.get(k) !== mb.get(k));
      assert.deepEqual(diff, [], tag + ': computed text sizes differ on shared elements');
      assert.ok(only.length <= 6, tag + ': too many elements present in only one version: ' + only.join(' | '));
      if (only.length) console.log(`    (${only.length} element(s) present in only one of the two page loads — time-dependent content: ${only.slice(0, 3).join(' | ')})`);
      assert.equal(x.untransformed, 0, tag + ': rules left untransformed after load'); assert.equal(b.untransformed, 0);
      assert.equal(x.changedCss, b.changedCss, tag + ': stylesheets after changing the size');
      assert.equal(x.atReady, 0, tag + ': a loaded sheet was left untransformed when the app was shown'); assert.equal(b.atReady, 0);
      checks += 6; console.log(`  ✓ ${tag}: same stylesheets, same text sizes on ${shared.length} shared elements, same after changing the size`);
    }
    console.log(`PASS: ${checks} checks`);
  } finally { await browser.close(); B.s.close(); A.s.close(); }
})().catch(e => { console.error('FAIL:', e.message); process.exit(1); });
