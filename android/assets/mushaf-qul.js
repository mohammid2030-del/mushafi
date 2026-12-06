'use strict';
/* محرك المصحف الجديد: أسطر كل صفحة من قاعدة QUL (تخطيط مجمع الملك فهد V2 طبعة 1421 ورموز QPC V2)
   تُقرأ صفحةً صفحة من SQLite عبر mushaf-db/page/N.json (أندرويد: MushafDb، iOS: MushafDatabase).
   المحرك السابق (أسطر pages.js) يبقى كما هو للرجوع إليه: localStorage.mushafEngine = 'legacy'.
   بيانات الصفحة الوصفية (آياتها، الجزء، الحزب) تبقى من مصدرها الحالي، وهي متطابقة في المحركين. */
(() => {
  const KEY = 'mushafEngine', MAX = 16;
  const cache = new Map(), pending = new Map();
  const on = () => { try { return localStorage[KEY] !== 'legacy' } catch (e) { return true } };
  const keep = (p, d) => { cache.delete(p); cache.set(p, d); while (cache.size > MAX) cache.delete(cache.keys().next().value); return d };
  // the same shape the renderer already reads (lines[l] = [[glyph, 's:a', end], …]) plus the layout's own line types
  const shape = j => {
    const lines = {}, rows = [];
    for (const [l, t, c, s, w] of j.lines) { rows.push({ l, t, c: !!c, s, w }); if (t === 'ayah') lines[l] = w }
    return { page: j.page, lines, rows };
  };
  function load(p) {
    if (!on() || !(p >= 1 && p <= 604)) return Promise.resolve(null);
    if (cache.has(p)) return Promise.resolve(keep(p, cache.get(p)));
    if (pending.has(p)) return pending.get(p);
    const job = fetch(`mushaf-db/page/${p}.json`)
      .then(r => { if (!r.ok) throw new Error('mushaf-db ' + r.status); return r.json() })
      .then(j => keep(p, shape(j)))
      .catch(e => { console.warn('QUL page', p, e); return null })   // the page then shows with the previous engine's lines
      .finally(() => pending.delete(p));
    pending.set(p, job);
    return job;
  }
  function set(useQul) {
    try { localStorage[KEY] = useQul ? 'qul' : 'legacy' } catch (e) { }
    cache.clear();
    try { pageMetricCache.clear() } catch (e) { }
  }
  window.mushafQul = { on, load, set, get: p => (on() && cache.get(p)) || null };
  // wherever the reader prepares a page (open, turn, spread, preload) its lines load together with its font
  const prepareFont = ensurePageFont;
  window.ensurePageFont = ensurePageFont = p => Promise.all([prepareFont(p), load(p)]).then(() => undefined);
})();
