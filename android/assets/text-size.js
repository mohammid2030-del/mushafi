'use strict';
/* Text size («المزيد» ← «المظهر»): small, medium or large.
   The interface (cards, icons, spacing) always keeps one calm scale, BASE, applied with the zoom tablets
   use (--ui-text × --ui-zoom, large-screens.css). Only the text follows the chosen size: every font
   size and line height in the stylesheets is written once as calc(original × var(--uf)), and --uf is
   the chosen size over BASE. «صغير» is BASE itself; «متوسط» (the default) gives text its original
   size; «كبير» a little more. The Mushaf reader keeps its own sizes. Loaded early in <head>. */
(function () {
  /* iOS (WKWebView): CSS zoom mis-measures viewport units and can leave touches landing off their
     targets, so on iOS the interface is never zoomed (scale 1, tablets included) and text sizes alone
     follow the choice. */
  const IOS = window.MushafiPlatform === 'ios';
  const BASE = IOS ? 1 : 0.9;
  const F = { s: 0.9, m: 1, l: 1.12 };
  const get = () => { try { const v = localStorage.uiTextSize; return F[v] ? v : 'm'; } catch (e) { return 'm'; } };
  const root = document.documentElement;
  root.style.setProperty('--ui-text', String(BASE));
  if (IOS) { root.style.setProperty('--ui-zoom', '1'); root.classList.add('no-ui-zoom'); }
  // a registered number, so a change of size can ease from one to the other (html.uf-anim)
  try { CSS.registerProperty({ name: '--uf', syntax: '<number>', inherits: true, initialValue: '1' }); } catch (e) {}

  /* The Mushaf reader, its page turns and the tablet scale keep their sheets as written. */
  const KEEP = /(^|\/)(reader|reader-ui|reader-v2|reader-position|mushaf-[\w-]+|book-turn|page-turn-style|large-screens|window-insets)\.css(\?|$)/;
  const own = sh => !(sh.href && KEEP.test(sh.href));

  /* Text: font sizes and line heights in px or rem follow --uf. Done once per rule. */
  const done = new WeakSet();
  const SIZE = /(px|rem)/;
  function textRule(st) {
    for (const p of ['font-size', 'line-height']) {
      const v = st.getPropertyValue(p);
      if (!v || !SIZE.test(v) || v.includes('--uf')) continue;
      st.setProperty(p, `calc(${v} * var(--uf, 1))`, st.getPropertyPriority(p));
    }
  }
  /* Breakpoints: bigger text needs the narrow-screen layouts sooner, as on a narrower phone. Each width
     or height in a media query is multiplied by the size, from its original text; «متوسط» leaves
     every query as written. */
  const orig = new WeakMap();
  function walk(rules, f) {
    for (const r of rules) {
      if (r.style && !done.has(r)) { done.add(r); try { textRule(r.style); } catch (e) {} }
      if (r.media && r.cssRules) {
        if (!orig.has(r)) orig.set(r, r.media.mediaText);
        const o = orig.get(r);
        const t = f === 1 ? o : o.replace(/\((min|max)-(width|height)\s*:\s*([\d.]+)px\)/g, (m, a, b, v) => `(${a}-${b}: ${+(v * f).toFixed(1)}px)`);
        if (t !== r.media.mediaText) r.media.mediaText = t;
      }
      if (r.cssRules) walk(r.cssRules, f);
    }
  }
  function sweep(f) {
    for (const sh of document.styleSheets) {
      if (!own(sh)) continue;
      let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      if (rules) walk(rules, f);
    }
  }
  const uf = k => +(F[k] / BASE).toFixed(4);
  function apply(k) { root.style.setProperty('--uf', String(uf(k))); sweep(F[k]); }
  apply(get());
  // stylesheets further down the page, and those added later, are taken in as they arrive
  document.addEventListener('DOMContentLoaded', () => sweep(F[get()]));
  addEventListener('load', () => sweep(F[get()]));
  try {
    new MutationObserver(list => {
      let any = false;
      for (const m of list) for (const n of m.addedNodes) {
        if (n.nodeName === 'STYLE') any = true;
        else if (n.nodeName === 'LINK' && n.rel === 'stylesheet') n.addEventListener('load', () => sweep(F[get()]), { once: true });
      }
      if (any) sweep(F[get()]);
    }).observe(root, { childList: true, subtree: true });
  } catch (e) {}

  /* Change the size: the text grows or shrinks smoothly in place (--uf is a registered number that
     transitions), while `anchor` (the button pressed) is held where it is on screen. */
  function set(k, anchor) {
    if (!F[k] || k === get()) return;
    let still = false; try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    const y0 = anchor && anchor.isConnected ? anchor.getBoundingClientRect().top : null;
    const hold = () => { if (y0 == null || !anchor.isConnected) return; const dy = anchor.getBoundingClientRect().top - y0; if (Math.abs(dy) > 0.5) window.scrollBy(0, dy); };
    try { localStorage.uiTextSize = k; } catch (e) {}
    if (!still) root.classList.add('uf-anim');
    apply(k);
    const end = performance.now() + (still ? 0 : 420);
    const step = () => { hold(); if (performance.now() < end) requestAnimationFrame(step); else finish(); };
    const finish = () => {
      root.classList.remove('uf-anim'); hold();
      try { if (typeof view !== 'undefined' && view === 'home') { if (typeof hlBleed === 'function') hlBleed(); if (typeof hlLift === 'function') hlLift(); } } catch (e) {}
      try { window.dispatchEvent(new Event('resize')); } catch (e) {}   // whatever measured the page measures it again
    };
    if (still) { hold(); finish(); } else requestAnimationFrame(step);
  }
  window.uiTextSize = { get, set, sizes: F, base: BASE };
})();
