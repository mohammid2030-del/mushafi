'use strict';
/* Text size («المزيد» ← «المظهر»): small, medium or large.
   The interface (cards, icons, spacing) always keeps one calm scale, BASE, applied with the zoom tablets
   use (--ui-text × --ui-zoom, large-screens.css). Only the text follows the chosen size: every font
   size and line height in the stylesheets is written once as calc(original × var(--uf)), and --uf is
   the chosen size over BASE. «صغير» is BASE itself; «متوسط» (the default) gives text its original
   size; «كبير» a little more. The Mushaf reader keeps its own sizes. Loaded early in <head>.

   The phone's own text size (Android font size, iOS Dynamic Type) is applied here too, in the same rules, and
   nowhere else: the native shells no longer enlarge the page themselves (Android WebView textZoom stays 100%),
   they only report the scale (AndroidReader.systemTextScale(), window.MushafiSystemTextScale, and later
   window.onMushafiTextScale(s)). Doing it here means the layout knows the text is bigger: line heights grow with
   it, the narrow-screen breakpoints arrive sooner, and html gets ts-l / ts-xl / ts-xxl for components that must
   rearrange. Like Android 14's own font scaling, small text gets the whole scale and large text (titles,
   counters) less: past 16px each extra pixel grows by half, never below its written size. The scale is held to
   0.85–2 (Android's largest setting is 2; iOS accessibility sizes beyond that keep 2 for the interface). */
(function () {
  /* iOS (WKWebView): CSS zoom mis-measures viewport units and can leave touches landing off their
     targets, so on iOS the interface is never zoomed (scale 1, tablets included) and text sizes alone
     follow the choice. */
  const IOS = window.MushafiPlatform === 'ios';
  const BASE = IOS ? 1 : 0.9;
  const F = { s: 0.9, m: 1, l: 1.12 };
  const SYS_MIN = 0.85, SYS_MAX = 2;
  const clampSys = v => { v = +v; return Number.isFinite(v) && v > 0 ? Math.min(SYS_MAX, Math.max(SYS_MIN, v)) : 1; };
  function readSys() {
    try { if (window.AndroidReader && typeof AndroidReader.systemTextScale === 'function') return clampSys(AndroidReader.systemTextScale()); } catch (e) {}
    try { if (window.MushafiSystemTextScale != null) return clampSys(window.MushafiSystemTextScale); } catch (e) {}
    return 1;
  }
  let sys = readSys();
  const get = () => { try { const v = localStorage.uiTextSize; return F[v] ? v : 'm'; } catch (e) { return 'm'; } };
  const root = document.documentElement;
  root.style.setProperty('--ui-text', String(BASE));
  if (IOS) { root.style.setProperty('--ui-zoom', '1'); root.classList.add('no-ui-zoom'); }
  // a registered number (a size change used to ease through it)
  try { CSS.registerProperty({ name: '--uf', syntax: '<number>', inherits: true, initialValue: '1' }); } catch (e) {}

  /* The Mushaf reader, its page turns and the tablet scale keep their sheets as written. */
  const KEEP = /(^|\/)(reader|reader-ui|reader-v2|reader-position|mushaf-[\w-]+|book-turn|page-turn-style|large-screens|window-insets)\.css(\?|$)/;
  const own = sh => !(sh.href && KEEP.test(sh.href));

  /* Text: font sizes and line heights in px or rem follow the phone's scale (--sys-up above 1, --sys-down below
     1) and the chosen size (--uf). Done once per rule; with both scales at 1 every value is exactly as written. */
  const done = new WeakSet();
  const SIZE = /(px|rem)/;
  // v + growth: growth is v × (scale − 1) up to the pivot, half of that rate past it, never negative. At scale 1 the
  // growth is exactly 0, so every value is the one written (not a rounded copy of it).
  const sysOf = (v, pivot) => `(${v} + max(0px, min(${v} * (var(--sys-up, 1) - 1), ${pivot}px * var(--sys-up, 1) + (${v} - ${pivot}px) * .5 - ${v}))) * var(--sys-down, 1)`;
  // With the phone at its normal size the rule is written exactly as before (value × --uf), so the app looks the
  // same to the pixel; every rule written is remembered, and rewritten with the phone's scale if that ever differs.
  const written = [];
  let withSys = sys !== 1;
  const form = (v, p) => withSys ? `calc(${sysOf(v, p === 'font-size' ? 16 : 24)} * var(--uf, 1))` : `calc(${v} * var(--uf, 1))`;
  function textRule(st) {
    for (const p of ['font-size', 'line-height']) {
      const v = st.getPropertyValue(p);
      if (!v || !SIZE.test(v) || v.includes('--uf')) continue;
      const pr = st.getPropertyPriority(p);
      st.setProperty(p, form(v, p), pr);
      written.push([st, p, v, pr, false]);
    }
    if (!st.getPropertyValue('font-size')) fontRule(st);
  }
  /* A «font:» shorthand that holds a var() (font: 500 12.5px/1.4 var(--ui-font)) does not expose font-size to the
     page, so the rule above never sees it: 142 rules in 33 sheets (home quick icons, «كل المواقيت», the dhikr reader's
     labels…). Under 3.1.75 the WebView's textZoom still enlarged them; now that the page applies the phone's scale
     itself, they take it here: the size, and a px line height, inside the shorthand. They take the phone's scale
     only, not the chosen size, exactly as before (they never followed it), so at the phone's normal size they are
     left untouched and look as they always did. */
  // the size, then an optional «/ line-height» (px, rem, a plain number or normal); only px and rem are scaled
  const FONT_SIZE = /(^|\s)((?:\d*\.)?\d+(?:px|rem))(?:\s*\/\s*((?:\d*\.)?\d+(?:px|rem)?|normal))?(?=\s)/;
  const fontForm = v => v.replace(FONT_SIZE, (m, a, fs, lh) => `${a}calc(${sysOf(fs, 16)})${lh ? ' / ' + (SIZE.test(lh) ? `calc(${sysOf(lh, 24)})` : lh) : ''}`);
  function fontRule(st) {
    const v = st.getPropertyValue('font');
    if (!v || !v.includes('var(') || v.includes('--sys-up') || !FONT_SIZE.test(v)) return;
    const pr = st.getPropertyPriority('font');
    if (withSys) st.setProperty('font', fontForm(v), pr);
    written.push([st, 'font', v, pr, 'font']);
  }
  /* The reader's own sheets (KEEP) also style things seen outside the Mushaf (the reciter picker, the verse sheet):
     they take the phone's scale alone, never the chosen size, and keep their breakpoints. While reading, the
     scale is 1 (large-screens.css), so the Mushaf is exactly as written. Untouched while the phone is at 1. */
  const keepForm = (v, p) => `calc(${sysOf(v, p === 'font-size' ? 16 : 24)})`;
  function keepRule(st) {
    for (const p of ['font-size', 'line-height']) {
      const v = st.getPropertyValue(p);
      if (!v || !SIZE.test(v) || v.includes('--sys-up')) continue;
      const pr = st.getPropertyPriority(p);
      if (withSys) st.setProperty(p, keepForm(v, p), pr);
      written.push([st, p, v, pr, true]);
    }
    if (!st.getPropertyValue('font-size')) fontRule(st);
  }
  function useSys() {
    if (withSys) return; withSys = true;
    for (const [st, p, v, pr, keep] of written) { try { st.setProperty(p, keep === 'font' ? fontForm(v) : keep ? keepForm(v, p) : form(v, p), pr); } catch (e) {} }
    for (const sh of keepLater) { try { if (sh.cssRules) walkKeep(sh.cssRules); } catch (e) {} }
    keepLater.clear();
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
  const keepDone = new WeakSet(), keepLater = new Set();
  function walkKeep(rules) {
    for (const r of rules) {
      if (r.style && !keepDone.has(r)) { keepDone.add(r); try { keepRule(r.style); } catch (e) {} }
      if (r.cssRules) walkKeep(r.cssRules);
    }
  }
  function sweepSheet(sh, f) {
    if (!sh) return sweep(f); // no sheet object to read: fall back to all of them
    if (!own(sh)) {
      if (!withSys) { keepLater.add(sh); return; }   // at scale 1 they stay as written: no work while the app starts
      let rules; try { rules = sh.cssRules; } catch (e) { return; } if (rules) walkKeep(rules); return;
    }
    let rules; try { rules = sh.cssRules; } catch (e) { return; }
    if (rules) walk(rules, f);
  }
  function sweep(f) {
    for (const sh of document.styleSheets) sweepSheet(sh, f);
  }
  const uf = k => +(F[k] / BASE).toFixed(4);
  /* Text that no rule sizes inherits the browser's 16px from body (no stylesheet gives body a size). textZoom used
     to enlarge it with everything else; it takes the phone's scale here, on body itself, and only while that scale
     is not 1, so at the normal size body is exactly as before. */
  function bodySize() {
    const b = document.body; if (!b) return;
    if (sys !== 1) b.style.setProperty('font-size', `calc(${sysOf('16px', 16)})`); else b.style.removeProperty('font-size');
  }
  function apply(k) {
    root.style.setProperty('--uf', String(uf(k)));
    root.style.setProperty('--sys-up', String(Math.max(1, sys)));
    root.style.setProperty('--sys-down', String(Math.min(1, sys)));
    // how much bigger body text is than designed, for components that rearrange (prayer row, tab bar, grids)
    const e = sys * F[k];
    root.classList.toggle('ts-l', e >= 1.15); root.classList.toggle('ts-xl', e >= 1.4); root.classList.toggle('ts-xxl', e >= 1.75);
    sweep(F[k] * sys);
    bodySize();
  }
  apply(get());
  document.addEventListener('DOMContentLoaded', bodySize);
  // stylesheets further down the page, and those added later, are taken in as they arrive
  document.addEventListener('DOMContentLoaded', () => sweep(F[get()] * sys));
  addEventListener('load', () => sweep(F[get()] * sys));
  try {
    new MutationObserver(list => {
      let any = false;
      for (const m of list) for (const n of m.addedNodes) {
        if (n.nodeName === 'STYLE') any = true;
        // A stylesheet that just arrived: take in that sheet alone. Every other sheet was taken in when it
        // arrived (each rule once), so walking all of them again on every arrival — about 100 times while
        // the app starts — changed nothing and cost ~1 s of the main thread on a slow phone.
        else if (n.nodeName === 'LINK' && n.rel === 'stylesheet') n.addEventListener('load', () => sweepSheet(n.sheet, F[get()] * sys), { once: true });
      }
      if (any) sweep(F[get()] * sys);
    }).observe(root, { childList: true, subtree: true });
  } catch (e) {}

  /* Change the size: the text takes its new size at once, while `anchor` (the button pressed) is held where
     it is on screen. It used to grow over 0.4 s, but that laid the whole app out again on every frame,
     which was slow on iPhone and could blank the glass cards while it ran. */
  function set(k, anchor) {
    if (!F[k] || k === get()) return;
    const y0 = anchor && anchor.isConnected ? anchor.getBoundingClientRect().top : null;
    const hold = () => { if (y0 == null || !anchor.isConnected) return; const dy = anchor.getBoundingClientRect().top - y0; if (Math.abs(dy) > 0.5) window.scrollBy(0, dy); };
    try { localStorage.uiTextSize = k; } catch (e) {}
    apply(k); hold();
    requestAnimationFrame(() => {
      hold();
      try { if (typeof view !== 'undefined' && view === 'home') { if (typeof hlBleed === 'function') hlBleed(); if (typeof hlLift === 'function') hlLift(); } } catch (e) {}
      try { window.dispatchEvent(new Event('resize')); } catch (e) {}   // whatever measured the page measures it again
    });
  }
  /* The phone's text size changed while the app is open (the native shells call this). */
  window.onMushafiTextScale = v => {
    const next = clampSys(v); if (Math.abs(next - sys) < 0.005) return;
    sys = next; if (sys !== 1) useSys(); apply(get());
    requestAnimationFrame(() => { try { window.dispatchEvent(new Event('resize')); } catch (e) {} });
  };
  /* Reading text sized in script (adhkar, tafsir, the reader's own size): the phone's scale only, since those
     screens have their own size control. Gives a CSS length for element.style.fontSize. */
  const px = n => `calc(${sysOf(`${+n}px`, 16)})`;
  // the same in pixels, for code that fits text by measuring it (the dhikr cards); outside reading only
  const pxValue = n => { n = +n || 0; const up = Math.max(1, sys), down = Math.min(1, sys); return (n + Math.max(0, Math.min(n * (up - 1), 16 * up + (n - 16) * .5 - n))) * down; };
  window.uiTextSize = { get, set, sizes: F, base: BASE, px, pxValue, system: () => sys };
  window.uiTextPx = px;
})();
