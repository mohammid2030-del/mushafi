#!/usr/bin/env node
// First opening of each main screen right after start-up, so that work moved out of start-up is not just paid
// later on the first use. Headless Chromium, CPU slowed down like a phone: lab numbers, for comparing versions.
// Usage (repository root):
//   node android/qa/perf/first-open.cjs [--a DIR] [--b DIR] [--runs N] [--cpu X] [--only screen,...] [--json OUT]
// For every run: a fresh profile (returning reader, offline), wait until start-up is over (2 s with no long task,
// and with --at MS not before MS after navigation, so both versions are compared at the same moment), then open
// one screen and measure
//   shown     ms from the call until two frames after the screen's content is in place
//   blocking  sum of the part over 50 ms of every long task in the 3 s after the call
//   longest   the longest task in that time
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const A = path.resolve(opt('a', path.join(__dirname, '../../assets'))), B = opt('b', null) && path.resolve(opt('b'));
const RUNS = +opt('runs', 5), CPU = +opt('cpu', 4), OUT = opt('json', null), AT = +opt('at', 0), ONLY = opt('only', null)?.split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf' };
const serve = root => new Promise(res => { const s = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', () => res(s)); });

function seed() {
  if (localStorage.__seeded) return; localStorage.__seeded = '1';
  Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ar', pageTurnChosen: '1', mushafZoomTip: '1' });
  // The daily tasks sheet would open over every screen on the day's first start: a reader who turned that off.
  localStorage.tkSettings = JSON.stringify({ setup: true, auto: false });
  localStorage.prayerSettings = JSON.stringify({ version: 1, confirmed: true, city: 'الرياض', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', method: 'UMM_AL_QURA', autoMethod: true, asr: 'SHAFI', offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }, prayers: Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => [k, { iqama: 20, adhan: true, reminder: true, atIqama: true }])) });
  window.__long = [];
  try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true }); } catch (e) {}
}

// [name, setup (not timed), action (timed; returns when its content is in place)]
const SCREENS = [
  ['mushaf', null, async () => { await showPage(1); await until(() => view === 'reader' && document.querySelector('#app .mushaf-reader')); }],
  ['tafsir', async () => { showPage(2); await until(() => document.body.classList.contains('reading')); await new Promise(r => setTimeout(r, 1500)); },
    async () => { await showTafsir(mushafPages[pageNumber].keys[0]); await until(() => typeof tafsirMuyassar !== 'undefined' && /\S{3,}/.test((document.querySelector('.ts2-text') || {}).textContent || '')); }],
  ['index', null, async () => { await (typeof mushafHub === 'function' ? mushafHub : openQuran)(); await until(() => view === 'mushaf' && document.querySelectorAll('#app button').length > 10); }],
  ['recitation', null, async () => { await recitationHub(); await until(() => view === 'recitation' && document.querySelectorAll('#app button').length > 5); }],
  ['search', null, async () => { globalSearch('quran'); await until(() => document.querySelector('input')); const i = document.querySelector('.feature-sheet input,.sheet input,#app input,input'); i.value = 'الرحمن'; i.dispatchEvent(new Event('input', { bubbles: true })); await until(() => document.body.textContent.includes('الرحمن')); }],
  ['azkar', null, async () => { await duaHome(); await until(() => view === 'duas' && document.querySelectorAll('#app button').length > 5); }],
  ['more', null, async () => { moreHome(); await until(() => document.querySelector('.mo-ver')); }],
];

async function once(browser, base, screen) {
  const [name, setup, action] = screen;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), errors = [];
  p.on('pageerror', e => errors.push(e.message.split('\n')[0]));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await p.addInitScript(seed);
  await p.addInitScript(() => { window.until = (f, ms = 20000) => new Promise((res, rej) => { const t0 = performance.now(); const k = () => { let ok = false; try { ok = f(); } catch (e) {} if (ok) return res(); if (performance.now() - t0 > ms) return rej(Error('timeout')); setTimeout(k, 16); }; k(); }); });
  await p.goto(base + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(at => { const l = window.__long, e = l.length ? l[l.length - 1][0] + l[l.length - 1][1] : 0; return performance.now() - e > 2000 && performance.now() >= at; }, AT, { timeout: 90000, polling: 250 });
  try {
    if (setup) { await p.evaluate(`(${setup})()`); await p.waitForFunction(() => { const l = window.__long, e = l.length ? l[l.length - 1][0] + l[l.length - 1][1] : 0; return performance.now() - e > 1500; }, null, { timeout: 60000, polling: 250 }); }
    const r = await p.evaluate(async src => {
      const t0 = performance.now(); await (eval(`(${src})`))();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const shown = performance.now() - t0; await new Promise(r => setTimeout(r, Math.max(0, 3000 - shown)));
      const l = window.__long.filter(([s]) => s >= t0 && s < t0 + 3000);
      return { shown, blocking: l.reduce((a, [, d]) => a + Math.max(0, d - 50), 0), longest: Math.max(0, ...l.map(([, d]) => d)) };
    }, action.toString());
    await ctx.close(); return { shown: Math.round(r.shown), blocking: Math.round(r.blocking), longest: Math.round(r.longest), errors };
  } catch (e) { await ctx.close(); return { failed: e.message.split('\n')[0], errors }; }
}

(async () => {
  const sides = [['A', A]]; if (B) sides.push(['B', B]);
  const servers = await Promise.all(sides.map(([, r]) => serve(r))), bases = servers.map(s => 'http://127.0.0.1:' + s.address().port);
  const browser = await chromium.launch(), out = {};
  try {
    for (const screen of SCREENS) {
      if (ONLY && !ONLY.includes(screen[0])) continue;
      const rows = { A: [], B: [] };
      for (let i = 0; i < RUNS; i++) for (let s = 0; s < sides.length; s++) {
        const k = i % 2 === 0 ? s : sides.length - 1 - s;
        rows[sides[k][0]].push(await once(browser, bases[k], screen));
      }
      out[screen[0]] = {};
      for (const [n] of sides) {
        const ok = rows[n].filter(r => !r.failed), med = key => { const v = ok.map(r => r[key]).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
        out[screen[0]][n] = { shown: med('shown'), blocking: med('blocking'), longest: med('longest'), all: rows[n] };
        const fails = rows[n].filter(r => r.failed).map(r => r.failed), errs = [...new Set(rows[n].flatMap(r => r.errors))];
        console.log(`${screen[0].padEnd(10)} ${n}  shown ${med('shown')} ms · blocking ${med('blocking')} · longest ${med('longest')}  [shown: ${ok.map(r => r.shown).join(' ')}]${fails.length ? ' FAILED ' + fails.join('; ') : ''}${errs.length ? ' errors ' + errs.join('; ') : ''}`);
      }
    }
  } finally { await browser.close(); servers.forEach(s => s.close()); }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
})().catch(e => { console.error(e); process.exit(1); });
