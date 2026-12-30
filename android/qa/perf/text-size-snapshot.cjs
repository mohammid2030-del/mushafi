// Shared by the text-size tests: serves two copies of the assets and takes a snapshot of one page load.
// A snapshot holds the transformed stylesheets (as text, and hashed per sheet), the computed font size and line height
// of every element on the home screen keyed by its path, the rules left untransformed after load and when the app was
// shown, and the same after changing the size once started. Not a test itself (no .browser.cjs name).
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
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
    if (!sessionStorage.s) { sessionStorage.s = 1; Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ar', themeMode: 'light', uiTextSize: size }); }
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
    // graphics: elements inside an SVG with no text of their own; text size cannot reach them
    const graphics = [...document.querySelectorAll('#app svg *')].filter(e => !e.textContent.trim()).map(key);
    return { css, els, graphics, n: els.length, untransformed: window.__untransformed() };
  });
  const r = await take(); r.atReady = await p.evaluate(() => window.__atReady);
  // change the size after start-up, then back
  const other = size === 'l' ? 's' : 'l';
  await p.evaluate(k => uiTextSize.set(k), other); await p.waitForTimeout(400);
  const changed = await take();
  await c.close();
  const h = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
  const sheets = Object.fromEntries(r.css.split('\n\n').map(t => [t.split('\n')[0], h(t)]));
  return { ...r, sheets, changedList: changed.els, cssHash: h(r.css), elsHash: h(r.els.join('|')), changedCss: h(changed.css), changedEls: h(changed.els.join('|')), errors };
}

module.exports = { serve, snapshot };
