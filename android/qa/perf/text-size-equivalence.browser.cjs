#!/usr/bin/env node
// Text size, functional form: text-size.js takes each stylesheet in as it arrives, and the text on the home screen must
// come out the same size as in an earlier version. Compared: the computed font size and line height of every element on
// the home screen (keyed by its path), at load and after changing the size once started; and, in this version alone,
// that no loaded sheet is left untransformed, after load and at the moment the app is shown. Text sizes small / medium /
// large, as Android and as iPhone (different interface scale). Stylesheets may differ (a change may add CSS on purpose);
// text-size-css-identity.browser.cjs is the strict check that they do not. Usage (from the repository root):
//   node android/qa/perf/text-size-equivalence.browser.cjs --before DIR [--after DIR]
// Elements present in only one of the two versions are allowed in two documented cases only, each reported by count:
//  - graphics: elements inside an SVG that hold no text (icon drawings); text size does not reach them;
//  - up to 6 others: content that comes and goes with the clock between two page loads (counters, the time of day).
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), path = require('path');
const { serve, snapshot } = require('./text-size-snapshot.cjs');
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? path.resolve(a[i + 1]) : d; };
const BEFORE = opt('before', null), AFTER = opt('after', path.resolve(__dirname, '../../assets'));
if (!BEFORE) { console.error('--before DIR is required'); process.exit(2); }

function compare(tag, b, x, listB, listX, what) {
  const mb = new Map(listB.map(s => s.split('='))), mx = new Map(listX.map(s => s.split('=')));
  const shared = [...mx.keys()].filter(k => mb.has(k)), diff = shared.filter(k => mx.get(k) !== mb.get(k));
  assert.deepEqual(diff.map(k => `${k}: ${mb.get(k)} -> ${mx.get(k)}`), [], `${tag}: computed text sizes differ on shared elements (${what})`);
  const graphics = new Set([...b.graphics, ...x.graphics]);
  const only = [...mb.keys()].filter(k => !mx.has(k)).concat([...mx.keys()].filter(k => !mb.has(k)));
  const drawn = only.filter(k => graphics.has(k)), other = only.filter(k => !graphics.has(k));
  assert.ok(other.length <= 6, `${tag}: too many elements with text present in only one version (${what}): ${other.join(' | ')}`);
  return { shared: shared.length, drawn: drawn.length, other };
}

(async () => {
  const browser = await chromium.launch(), B = await serve(BEFORE), A = await serve(AFTER); let checks = 0;
  try {
    for (const ios of [false, true]) for (const size of ['s', 'm', 'l']) {
      const tag = `${ios ? 'iPhone' : 'Android'} · size ${size}`;
      const [b, x] = [await snapshot(browser, B.base, size, ios), await snapshot(browser, A.base, size, ios)];
      assert.deepEqual(x.errors, [], tag + ' errors'); assert.deepEqual(b.errors, [], tag + ' errors (before)');
      const atLoad = compare(tag, b, x, b.els, x.els, 'at load');
      const changed = compare(tag, b, x, b.changedList, x.changedList, 'after changing the size');
      assert.equal(x.untransformed, 0, tag + ': rules left untransformed after load'); assert.equal(b.untransformed, 0);
      assert.equal(x.atReady, 0, tag + ': a loaded sheet was left untransformed when the app was shown'); assert.equal(b.atReady, 0);
      if (atLoad.other.length) console.log(`    (${atLoad.other.length} element(s) with text in only one of the two page loads — time-dependent content: ${atLoad.other.slice(0, 3).join(' | ')})`);
      checks += 6; console.log(`  ✓ ${tag}: same text sizes on ${atLoad.shared} shared elements, and on ${changed.shared} after changing the size; ${atLoad.drawn} icon-drawing elements in one version only`);
    }
    console.log(`PASS: ${checks} checks`);
  } finally { await browser.close(); B.s.close(); A.s.close(); }
})().catch(e => { console.error('FAIL:', e.message); process.exit(1); });
