#!/usr/bin/env node
// Static audit of the app's stylesheets, parsed by Chromium itself (CSSOM), as loaded by index.html.
// Usage (from the repository root): node android/qa/perf/css-audit.cjs [--root DIR] [--json OUT]
// Reports: bytes / rules / declarations per file and in total; load order (head / body, before or after the app shell);
// exact duplicate rules (same @media/@supports context, selector and declarations); the same selector + property set
// to different values in more than one place (later ones win: overrides, possible conflicts); !important;
// rendering-heavy features: backdrop-filter, filter, box-shadow, gradients, infinite animations, will-change,
// transition: all, :has(), universal and deep descendant selectors.
// Report only: nothing here proves a rule unused or safe to remove (states, languages and themes change what matches).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), http = require('http');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.resolve(opt('root', path.join(__dirname, '../../assets'))), OUT = opt('json', null);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const serve = () => new Promise(res => { const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }).listen(0, '127.0.0.1', () => res(s)) });
(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const headEnd = html.indexOf('</head>'), links = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map(m => ({ href: m[1], inHead: m.index < headEnd, at: m.index }));
  const b = await chromium.launch(); const p = await b.newPage();
  await p.addInitScript(() => { Object.assign(localStorage, { mushafiWelcomeCompleted: '1', 'mushafi.whatsNew.v1': '{"seen":"999.0.0"}', mushafiFirstTourPending: '0', appLanguage: 'ar' }) });
  await p.goto(url); await p.waitForLoadState('load'); await p.waitForTimeout(1500);
  const sheets = await p.evaluate(() => {
    const out = [];
    for (const s of document.styleSheets) {
      const href = s.ownerNode && s.ownerNode.getAttribute && s.ownerNode.getAttribute('href'); // text-size.js rewrites sheets in place, so s.href can read null
      if (!href) continue; const file = href.split('/').pop().split('?')[0]; const rules = [];
      const walk = (list, ctx) => { for (const r of list) {
        if (r.type === 1) rules.push({ ctx, sel: r.selectorText, decl: r.style.cssText, props: [...r.style].map(k => [k, r.style.getPropertyValue(k) + (r.style.getPropertyPriority(k) ? '!important' : '')]) });
        else if (r.cssRules) walk(r.cssRules, ctx + '|' + (r.conditionText || r.media?.mediaText || r.name || r.constructor.name));
        else rules.push({ ctx, other: r.constructor.name, text: r.cssText.slice(0, 80) });
      } };
      try { walk(s.cssRules, '') } catch (e) { }
      out.push({ file, rules });
    }
    return out;
  });
  await b.close(); srv.close();
  const files = sheets.map(s => { const bytes = fs.statSync(path.join(ROOT, s.file)).size; const st = s.rules.filter(r => r.sel); const l = links.find(x => x.href.split('?')[0] === s.file); return { file: s.file, bytes, rules: st.length, decls: st.reduce((a, r) => a + r.props.length, 0), inHead: l ? l.inHead : null, important: st.reduce((a, r) => a + r.props.filter(p => p[1].endsWith('!important')).length, 0) } });
  const total = files.reduce((a, f) => ({ bytes: a.bytes + f.bytes, rules: a.rules + f.rules, decls: a.decls + f.decls, important: a.important + f.important }), { bytes: 0, rules: 0, decls: 0, important: 0 });
  // exact duplicates
  const seen = new Map(); let dupRules = 0, dupBytes = 0; const dupByFile = {};
  for (const s of sheets) for (const r of s.rules) if (r.sel) { const k = r.ctx + '§' + r.sel + '§' + r.decl; if (seen.has(k)) { dupRules++; dupBytes += (r.sel + '{' + r.decl + '}').length; const key = seen.get(k) + ' ⇄ ' + s.file; dupByFile[key] = (dupByFile[key] || 0) + 1 } else seen.set(k, s.file) }
  // same selector+property, different values, in different places
  const sp = new Map();
  for (const s of sheets) for (const r of s.rules) if (r.sel) for (const [k, v] of r.props) { const key = r.ctx + '§' + r.sel + '§' + k; if (!sp.has(key)) sp.set(key, []); sp.get(key).push([s.file, v]) }
  let overrides = 0, crossFile = 0, sameFile = 0; const ovByPair = {};
  for (const [, arr] of sp) { const vals = new Set(arr.map(a => a[1])); if (arr.length > 1 && vals.size > 1) { overrides++; const fs_ = new Set(arr.map(a => a[0])); if (fs_.size > 1) { crossFile++; const pair = [...fs_].join(' → '); ovByPair[pair] = (ovByPair[pair] || 0) + 1 } else sameFile++ } }
  // heavy features
  const all = sheets.flatMap(s => s.rules.filter(r => r.sel).map(r => ({ ...r, file: s.file })));
  const count = (pred) => { const by = {}; let n = 0; for (const r of all) if (pred(r)) { n++; by[r.file] = (by[r.file] || 0) + 1 } return { n, top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8) } };
  const has = (r, k, re) => r.props.some(([p, v]) => p === k && (!re || re.test(v)));
  const heavy = {
    backdropFilter: count(r => r.props.some(([p, v]) => /backdrop-filter$/.test(p) && v !== 'none' && !/^none/.test(v))),
    filter: count(r => r.props.some(([p, v]) => p === 'filter' && v !== 'none' && !/^none/.test(v))),
    boxShadow: count(r => has(r, 'box-shadow', /^(?!none)/)),
    multiShadow: count(r => r.props.some(([p, v]) => p === 'box-shadow' && v.split(/,(?![^(]*\))/).length >= 3)),
    gradients: count(r => r.props.some(([, v]) => /gradient\(/.test(v))),
    infiniteAnim: count(r => r.props.some(([p, v]) => (p === 'animation-iteration-count' && /infinite/.test(v)) || (p === 'animation' && /infinite/.test(v)))),
    willChange: count(r => has(r, 'will-change', /^(?!auto)/)),
    transitionAll: count(r => r.props.some(([p, v]) => p === 'transition-property' && /(^|,\s*)all\b/.test(v))),
    has: count(r => /:has\(/.test(r.sel)),
    universal: count(r => /(^|[\s>+~,])\*(?![=\w])/.test(r.sel)),
    deepDesc: count(r => r.sel.split(',').some(x => x.trim().split(/\s+/).length >= 5)),
    blendMode: count(r => r.props.some(([p, v]) => /blend-mode/.test(p) && v !== 'normal')),
    contain: count(r => r.props.some(([p]) => p === 'contain' || p === 'content-visibility')),
  };
  const keyframes = sheets.reduce((a, s) => a + s.rules.filter(r => r.other === 'CSSKeyframesRule').length, 0);
  const res = { total: { files: files.length, ...total, headFiles: files.filter(f => f.inHead).length, bodyFiles: files.filter(f => f.inHead === false).length, headBytes: files.filter(f => f.inHead).reduce((a, f) => a + f.bytes, 0) }, files: files.sort((a, b) => b.bytes - a.bytes), duplicates: { rules: dupRules, bytes: dupBytes, top: Object.entries(dupByFile).sort((a, b) => b[1] - a[1]).slice(0, 10) }, overrides: { selectorProps: overrides, crossFile, sameFile, top: Object.entries(ovByPair).sort((a, b) => b[1] - a[1]).slice(0, 12) }, heavy, keyframes };
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
  const kb = n => (n / 1024).toFixed(1) + ' KB';
  console.log(`CSS: ${res.total.files} files, ${kb(total.bytes)}, ${total.rules} rules, ${total.decls} declarations, ${total.important} !important`);
  console.log(`  in <head>: ${res.total.headFiles} files (${kb(res.total.headBytes)}); in <body>: ${res.total.bodyFiles} files`);
  console.log('  largest:', files.slice(0, 12).map(f => `${f.file} ${kb(f.bytes)}`).join(', '));
  console.log(`exact duplicate rules: ${dupRules} (${kb(dupBytes)})`, JSON.stringify(res.duplicates.top));
  console.log(`selector+property set to different values in >1 place: ${overrides} (across files ${crossFile}, same file ${sameFile})`);
  console.log('  top file pairs:', JSON.stringify(res.overrides.top));
  for (const [k, v] of Object.entries(heavy)) console.log(`${k}: ${v.n}`, JSON.stringify(v.top));
  console.log('keyframes:', keyframes);
})().catch(e => { console.error(e); process.exit(1) });
