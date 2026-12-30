#!/usr/bin/env node
// Checks that two versions of the assets end up with the same cascade: the same style sheets, in the same document
// order, with the same rules (after text-size.js has converted them), on a returning reader's start and on a first run.
// Same sheets + same order + same rules = the same styles for any element, whatever moved in index.html.
// It also compares the home screen's DOM once start-up has settled (clock fixed, so time-based text matches).
// Usage (repository root):
//   node android/qa/perf/stylesheet-order.browser.cjs --a DIR_BEFORE --b DIR_AFTER
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
if (!opt('a') || !opt('b')) { console.log('usage: --a DIR_BEFORE --b DIR_AFTER (compares two versions of the assets)'); process.exit(2); }
const A = path.resolve(opt('a')), B = path.resolve(opt('b'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf' };
const serve = root => new Promise(res => { const s = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', () => res(s)); });
const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

const CASES = [
  { name: 'returning-ar-light', seed: { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ar', themeMode: 'light' } },
  { name: 'returning-en-dark-large', seed: { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'en', themeMode: 'dark', uiTextSize: 'l' } },
  { name: 'first-run', seed: {} },
];

async function snap(browser, base, c, mobile) {
  const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 820, height: 1180 }, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message.split('\n')[0]));
  await p.clock.install({ time: new Date('2026-12-20T09:30:00+03:00') });
  await p.addInitScript(s => { if (localStorage.__seeded) return; localStorage.__seeded = '1'; Object.assign(localStorage, s); }, c.seed);
  await p.goto(base + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await p.clock.runFor(4000);
  const r = await p.evaluate(() => {
    const sheets = [...document.styleSheets].map(s => {
      let text = ''; try { text = [...s.cssRules].map(r => r.cssText).join('\n'); } catch (e) { text = 'unreadable'; }
      const n = s.ownerNode, where = n && n.closest ? (n.closest('head') ? 'head' : 'body') : '?';
      return { id: s.href ? s.href.split('/').pop() : '<style' + (n && n.id ? '#' + n.id : '') + '>', where, media: s.media.mediaText, disabled: s.disabled, text };
    });
    const app = document.getElementById('app');
    return { sheets, html: document.documentElement.className + '|' + document.body.className + '|' + (app ? app.innerHTML : '') };
  });
  await ctx.close();
  return { sheets: r.sheets.map(s => ({ ...s, text: hash(s.text) })), html: r.html, errors };
}

(async () => {
  const [sa, sb] = await Promise.all([serve(A), serve(B)]);
  const ba = 'http://127.0.0.1:' + sa.address().port, bb = 'http://127.0.0.1:' + sb.address().port;
  const browser = await chromium.launch(); let fail = 0;
  try {
    for (const c of CASES) for (const mobile of [true, false]) {
      const label = c.name + (mobile ? '/phone' : '/tablet');
      const [a, b] = [await snap(browser, ba, c, mobile), await snap(browser, bb, c, mobile)];
      const ka = a.sheets.map(s => [s.id, s.media, s.disabled, s.text].join(' ')), kb = b.sheets.map(s => [s.id, s.media, s.disabled, s.text].join(' '));
      const same = ka.length === kb.length && ka.every((x, i) => x === kb[i]);
      if (!same) {
        fail++; console.log(`FAIL ${label}: style sheets differ (${ka.length} vs ${kb.length})`);
        for (let i = 0; i < Math.max(ka.length, kb.length); i++) if (ka[i] !== kb[i]) { console.log('  #' + i, 'A:', ka[i], '| B:', kb[i]); }
      } else console.log(`ok   ${label}: ${ka.length} style sheets, same order and rules`);
      const moved = a.sheets.filter((s, i) => b.sheets[i] && s.where !== b.sheets[i].where).map(s => s.id);
      if (moved.length) console.log(`     (moved between head and body: ${moved.join(', ')})`);
      if (a.html !== b.html) { fail++; let i = 0; while (a.html[i] === b.html[i]) i++; console.log(`FAIL ${label}: settled screen DOM differs at ${i}:\n  A: ${a.html.slice(Math.max(0, i - 80), i + 120)}\n  B: ${b.html.slice(Math.max(0, i - 80), i + 120)}`); }
      else console.log(`ok   ${label}: settled screen DOM identical (${a.html.length} chars)`);
      if (a.errors.length || b.errors.length) { fail++; console.log(`FAIL ${label}: page errors A ${JSON.stringify(a.errors)} B ${JSON.stringify(b.errors)}`); }
    }
  } finally { await browser.close(); sa.close(); sb.close(); }
  console.log(fail ? `${fail} check(s) failed` : 'all checks passed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
