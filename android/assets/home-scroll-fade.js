/* Home: blocks fade in as they scroll into view and fade out as they leave, both ways.
   Opacity is set per frame from each block's place on screen; the one-time entrance in
   home-layout.js (.hx-rv) keeps its slide, its opacity is taken over here.
   NOT LOADED by the app any more: measured on a phone at 120 Hz (Galaxy S25 Ultra), rewriting every block's style on
   each scroll frame held the page to about 69 frames a second against about 109 without it. Home now scrolls with
   no fade, as it always did on iPhone and iPad, and the blocks keep their one-time entrance (.hx-rv) with its fade.
   Internal test builds load this file on demand only, for the comparison in More › «اختبار سلاسة الواجهة» (perf-lab.js). */
(() => {
  // iPhone / iPad: rewriting opacity, position and scale of every block on each scroll frame,
  // over the glass blur, made WebKit drop frames and run out of memory (the page reloaded).
  if (window.MushafiPlatform === 'ios' || document.documentElement.classList.contains('platform-ios')) return;
  const SEL = '.hl-sky-slot>*,.sh-season>*,.hl-quick,.tk-cap,.hx-read,.hl-head,.hx-bento>*,.hx-tri>*,.hx-tools>*,.hx-ehsan,.hx-cap,.daily-dua-card,.home-footer';
  const ZONE = 170;                       // how far from an edge a block takes to fade
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // No list of styled blocks is kept: one held the whole previous Home in memory after leaving it, until the next scroll.
  let queued = false, styled = false;
  // html.hsf-off (internal test builds only, More › «اختبار سلاسة الواجهة»): the fade is left to the CSS version or switched off
  const off = () => document.documentElement.classList.contains('hsf-off');
  const edges = () => {
    const nav = document.querySelector('nav.glass-nav');
    const bottom = nav && nav.getBoundingClientRect().height ? nav.getBoundingClientRect().top : innerHeight - 80;
    return [0, Math.min(innerHeight, bottom + 30)];
  };
  function clear() {
    if (!styled) return;
    styled = false;
    const app = document.getElementById('app');
    if (app) app.querySelectorAll(SEL).forEach(el => { if (el.style.opacity) { el.style.opacity = ''; el.style.translate = ''; el.style.scale = '' } });
  }
  function frame() {
    queued = false;
    if (typeof view === 'undefined' || view !== 'home' || reduce.matches || off()) return clear();
    const app = document.getElementById('app'); if (!app) return;
    const items = [...app.querySelectorAll(SEL)].filter(el => el.offsetParent !== null);
    const [top, bottom] = edges();
    for (const el of items) {
      const r = el.getBoundingClientRect(); if (!r.height) continue;
      const z = ZONE;
      const out = Math.max(0, Math.min(1, (r.bottom - top) / z));     // leaving through the top
      const inn = Math.max(0, Math.min(1, (bottom - r.top) / z));      // coming in from the bottom
      const o = Math.min(out, inn), e = o * o * (3 - 2 * o);
      if (e > .999) { if (el.style.opacity) { el.style.opacity = ''; el.style.translate = ''; el.style.scale = '' } continue }
      el.style.opacity = e.toFixed(3);
      el.style.translate = inn < out ? `0 ${((1 - e) * 26).toFixed(1)}px` : `0 ${(-(1 - e) * 10).toFixed(1)}px`;
      el.style.scale = (0.96 + 0.04 * e).toFixed(4);
      styled = true;
    }
  }
  const kick = () => { if (!queued && (styled || !off())) { queued = true; requestAnimationFrame(frame) } };
  window.homeScrollFadeKick = kick;
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  if (typeof homeLayout === 'function') {
    const prev = homeLayout;
    homeLayout = function (...a) { const r = prev.apply(this, a); kick(); setTimeout(kick, 60); return r };
  }
  document.head.insertAdjacentHTML('beforeend', '<style id="hsf-css">html:not(.hsf-off) #app .hx-rv{transition-property:transform}</style>');
  kick();
})();
