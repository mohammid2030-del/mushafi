'use strict';
/* Reader quick actions (rc2): keep every label whole and apart from its neighbours. Some languages have long labels
   (Russian «Оглавление», Bengali «আমার ওয়ির্দ») that do not fit a fifth of a small phone, and they ran into each other.
   Nothing changes where every label fits its equal share (Arabic and most phones). Otherwise, one step at a time:
     fit   widths follow the labels: each button gets what its label needs, the room left is shared equally
     wrap  a label may take two lines, broken only between words (each button at least as wide as its longest word)
     tight the label font goes from 11px to 10px, no smaller, then fit / wrap again
     rows  the buttons take two rows (or more), in the same order, each label whole
     break only if one word is wider than the whole panel: it breaks rather than being hidden
   Labels are never cut off or hidden, and the buttons, their order and their names stay the same.
   Re-checked when the panel is drawn, when fonts load and whenever its width changes (rotation, iPad split view). */
(function () {
  const PAD = 3, MIN = 44; // room each label keeps on each side (neighbours stay ≥ 6px apart); the app's minimum button width (accessibility.css)
  const ctx = document.createElement('canvas').getContext('2d');
  const label = q => [...q.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
  function width(text, q) { ctx.font = getComputedStyle(q).font; return ctx.measureText(text).width }
  function share(qs, needs, room) {
    const extra = (room - needs.reduce((a, b) => a + b, 0)) / qs.length;
    qs.forEach((q, i) => { q.style.flex = 'none'; q.style.width = (needs[i] + extra) + 'px' });
  }
  function fit(qa) {
    if (!qa.isConnected || !qa.offsetWidth) return;
    const qs = [...qa.querySelectorAll('.rc2-q')]; if (!qs.length) return;
    qa.classList.remove('fit', 'wrap', 'tight', 'rows', 'break'); qs.forEach(q => { q.style.flex = q.style.width = '' });
    const cs = getComputedStyle(qa), gap = parseFloat(cs.columnGap) || 0;
    const inner = qa.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const full = () => qs.map(q => Math.max(MIN, Math.ceil(width(label(q), q)) + 2 * PAD));
    const word = () => qs.map(q => Math.max(MIN, Math.ceil(Math.max(...label(q).split(/\s+/).map(w => width(w, q)))) + 2 * PAD));
    const sum = a => a.reduce((x, y) => x + y, 0);
    let need = full();
    if (Math.max(...need) <= (inner - gap * (qs.length - 1)) / qs.length) return; // all fit their equal share: as designed
    qa.classList.add('fit'); const room = () => inner - (parseFloat(getComputedStyle(qa).columnGap) || 0) * (qs.length - 1);
    for (const tight of [false, true]) {
      if (tight) { qa.classList.add('tight'); need = full() }
      if (sum(need) <= room()) return share(qs, need, room());
      qa.classList.add('wrap'); const w = word();
      if (sum(w) <= room()) return share(qs, w, room());
      qa.classList.remove('wrap');
    }
    // rows: the fewest rows where every word still fits (5 → 3 + 2 …), same order, buttons as wide as the row allows
    qa.classList.add('wrap', 'rows'); const w = word(), g = parseFloat(getComputedStyle(qa).columnGap) || 0;
    for (let per = qs.length - 1; per >= 1; per--) {
      const cell = (inner - g * (per - 1)) / per;
      if (Math.max(...w) <= cell || per === 1) {
        if (Math.max(...w) > cell) qa.classList.add('break'); // a single word wider than the panel: break it, never hide it
        qs.forEach(q => { q.style.flex = 'none'; q.style.width = cell + 'px' }); return;
      }
    }
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(es => es.forEach(e => fit(e.target))) : null;
  const seen = new WeakSet();
  const prev = window.rc2Decorate;
  window.rc2Decorate = function (el) {
    if (typeof prev === 'function') try { prev(el) } catch (e) { }
    const qa = el.querySelector('.rc2-qa'); if (!qa) return;
    fit(qa);
    if (ro && !seen.has(qa)) { seen.add(qa); ro.observe(qa) }
    document.fonts?.ready?.then(() => fit(qa));
  };
})();
