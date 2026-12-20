#!/usr/bin/env node
// Text size, strict form: the stylesheets text-size.js leaves behind must be identical to an earlier version's, at
// load and after changing the size. Use it for work that must not change any CSS (moving, splitting or reordering
// sheets, loading them differently). A change that adds or edits CSS on purpose fails here by design; check it with
// text-size-equivalence.browser.cjs, which compares the computed text sizes. Text sizes small / medium / large, as
// Android and as iPhone. Usage (from the repository root):
//   node android/qa/perf/text-size-css-identity.browser.cjs --before DIR [--after DIR]
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), path = require('path');
const { serve, snapshot } = require('./text-size-snapshot.cjs');
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? path.resolve(a[i + 1]) : d; };
const BEFORE = opt('before', null), AFTER = opt('after', path.resolve(__dirname, '../../assets'));
if (!BEFORE) { console.error('--before DIR is required'); process.exit(2); }
const differing = (b, x) => [...new Set([...Object.keys(b.sheets), ...Object.keys(x.sheets)])].filter(k => b.sheets[k] !== x.sheets[k]);

(async () => {
  const browser = await chromium.launch(), B = await serve(BEFORE), A = await serve(AFTER); let checks = 0;
  try {
    for (const ios of [false, true]) for (const size of ['s', 'm', 'l']) {
      const tag = `${ios ? 'iPhone' : 'Android'} · size ${size}`;
      const [b, x] = [await snapshot(browser, B.base, size, ios), await snapshot(browser, A.base, size, ios)];
      assert.deepEqual(x.errors, [], tag + ' errors'); assert.deepEqual(b.errors, [], tag + ' errors (before)');
      assert.equal(x.cssHash, b.cssHash, `${tag}: transformed stylesheets differ (${differing(b, x).join(', ')})`);
      assert.equal(x.changedCss, b.changedCss, tag + ': stylesheets after changing the size');
      checks += 2; console.log(`  ✓ ${tag}: same transformed stylesheets, at load and after changing the size`);
    }
    console.log(`PASS: ${checks} checks`);
  } finally { await browser.close(); B.s.close(); A.s.close(); }
})().catch(e => { console.error('FAIL:', e.message); process.exit(1); });
