'use strict';
/* Text size («المزيد» ← «المظهر»): small, medium or large. It scales the whole interface, text and
   icons together, with the same zoom tablets use (--ui-zoom, large-screens.css), so every screen lays
   itself out again at the new size instead of clipping or overlapping. The Mushaf reader keeps its own
   size. Loaded early in <head> so the saved size is there before the first paint. */
(function () {
  const F = { s: 0.9, m: 1, l: 1.12 };
  const get = () => { try { const v = localStorage.uiTextSize; return F[v] ? v : 'm'; } catch (e) { return 'm'; } };
  /* A bigger size gives each screen fewer CSS pixels, like a narrower phone: the stylesheets' own
     breakpoints for narrow and short screens (max-width:350px, max-height:500px …) must follow that
     width, not the glass's, or a screen keeps its roomy layout in too little room and its words
     overlap. So each width or height in a media query is multiplied by the size, from its original
     text. Medium leaves every query exactly as written. The Mushaf reader and the tablet scale
     (large-screens.css) are not zoomed by the size and keep theirs. */
  const KEEP = /(^|\/)(reader|reader-ui|reader-v2|reader-position|mushaf-[\w-]+|book-turn|page-turn-style|large-screens|window-insets)\.css(\?|$)/;
  const orig = new WeakMap();
  let scaled = 1;
  function scaleRules(rules, f) {
    for (const r of rules) {
      if (r.media && r.cssRules) {
        if (!orig.has(r)) orig.set(r, r.media.mediaText);
        const o = orig.get(r);
        const t = f === 1 ? o : o.replace(/\((min|max)-(width|height)\s*:\s*([\d.]+)px\)/g, (m, a, b, v) => `(${a}-${b}: ${+(v * f).toFixed(1)}px)`);
        if (t !== r.media.mediaText) r.media.mediaText = t;
      }
      if (r.cssRules) scaleRules(r.cssRules, f);
    }
  }
  function scaleQueries(f) {
    if (f === scaled && f === 1) return;
    for (const sh of document.styleSheets) {
      if (sh.href && KEEP.test(sh.href)) continue;
      let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      if (rules) scaleRules(rules, f);
    }
    scaled = f;
  }
  const apply = k => { document.documentElement.style.setProperty('--ui-text', String(F[k])); scaleQueries(F[k]); };
  apply(get());
  // stylesheets further down the page load after this file: scale theirs as they arrive
  if (F[get()] !== 1) {
    document.addEventListener('DOMContentLoaded', () => scaleQueries(F[get()]));
    addEventListener('load', () => scaleQueries(F[get()]));
  }
  /* Change the size in one frame. `anchor` (an element) stays where it is on screen, so the control
     under the finger does not jump away while the page reflows around it. */
  function set(k, anchor) {
    if (!F[k] || k === get()) return;
    const change = () => {
      const y0 = anchor && anchor.isConnected ? anchor.getBoundingClientRect().top : null;
      try { localStorage.uiTextSize = k; } catch (e) {}
      apply(k);
      // Home's sky is sized in screen pixels for the old size: measure it again before the new picture is taken
      try { if (typeof view !== 'undefined' && view === 'home') { if (typeof hlBleed === 'function') hlBleed(); if (typeof hlLift === 'function') hlLift(); } } catch (e) {}
      if (y0 != null) { const dy = anchor.getBoundingClientRect().top - y0; if (Math.abs(dy) > 0.5) window.scrollBy(0, dy); }
    };
    const done = () => requestAnimationFrame(() => { try { window.dispatchEvent(new Event('resize')); } catch (e) {} });   // whatever measured the page measures it again
    let still = false; try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (still || typeof document.startViewTransition !== 'function') { change(); done(); return; }
    /* The screen zooms from the old size to the new one around the button pressed (View Transitions:
       the old picture grows or shrinks into the new while they cross), so text and icons follow the
       choice smoothly instead of jumping. */
    const h = document.documentElement, r0 = F[get()], r1 = F[k];
    const box = anchor && anchor.isConnected ? anchor.getBoundingClientRect() : null;
    h.style.setProperty('--ts-r', String(r0 / r1));
    h.style.setProperty('--ts-ri', String(r1 / r0));
    h.style.setProperty('--ts-o', box ? `50% ${Math.round(box.top + box.height / 2)}px` : '50% 40%');
    h.classList.add('ts-morph');
    const clear = () => h.classList.remove('ts-morph');
    let t; try { t = document.startViewTransition(change); } catch (e) { clear(); change(); done(); return; }
    t.finished.catch(() => {}).then(() => { clear(); done(); });
  }
  window.uiTextSize = { get, set, sizes: F };
})();
