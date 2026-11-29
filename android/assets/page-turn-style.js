'use strict';
/* Page turning: three styles (paper curl, slide, instant) and the neighbouring pages prepared ahead,
   so a turn never waits for a page font to load. */
const PT_STYLES = [['curl', 'طيّ الورقة', 'انثناء وظل يتبعان إصبعك'], ['slide', 'انزلاق', 'الأسرع مع حركة ناعمة'], ['none', 'فوري', 'بلا حركة، تتبدّل الصفحة مباشرة']];
function ptCurrent() { return !allowsMotion() ? 'none' : pageTurnStyle() }

// Prepare the pages either side of what is on screen (fonts are the slow part of a turn).
let ptPrefetchTimer = 0;
function ptPrefetch() {
  clearTimeout(ptPrefetchTimer);
  ptPrefetchTimer = setTimeout(() => {
    if (view !== 'reader') return;
    const shown = visiblePageNumbers(), first = shown[0], last = shown.at(-1), step = shown.length;
    const want = [last + 1, first - 1]; if (step > 1) want.push(last + 2, first - 2);
    want.filter(p => p >= 1 && p <= 604).forEach(p => { try { ensurePageFont(p)?.catch?.(() => {}) } catch (e) {} });
  }, 90);
}
const ptShowPage = showPage;
showPage = function (...args) { const r = ptShowPage.apply(this, args); Promise.resolve(r).then(ptPrefetch, () => {}); return r };

// Slide: the old page glides out while the new one glides in.
let ptSliding = false;
const ptTurn = turnPage;
turnPage = async function (delta) {
  if (ptCurrent() !== 'slide' || ptSliding || view !== 'reader' || activeSheet || ![1, -1].includes(delta)) return ptTurn(delta);
  const root = app.querySelector('.mushaf-reader'), target = bookTurnDestination(delta);
  if (!root || !target) return ptTurn(delta);
  ptSliding = true;
  let layer = null;
  try {
    await Promise.all(target.after.map(ensurePageFont));
    if (view !== 'reader' || !root.isConnected) return;
    const r = root.getBoundingClientRect(), g = delta * (root.classList.contains('ltr-book') ? -1 : 1);
    layer = document.createElement('div'); layer.className = 'pt-slide-layer' + (document.body.classList.contains('dark') ? ' dark-paper' : '');
    layer.setAttribute('aria-hidden', 'true'); layer.setAttribute('data-no-translate', ''); layer.inert = true;
    layer.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    const ghost = bookTurnClone(root); ghost.style.width = r.width + 'px'; ghost.style.height = r.height + 'px';
    // an opaque sheet of paper, so the outgoing page never shows through the incoming one
    const paper = getComputedStyle(document.body).backgroundColor; ghost.style.background = paper && paper !== 'rgba(0, 0, 0, 0)' ? paper : (document.body.classList.contains('dark') ? '#101013' : '#fbf7ed');
    layer.append(ghost); document.body.append(layer);
    await ptTurn(delta);
    const fresh = app.querySelector('.mushaf-reader');
    if (!fresh || fresh === root || ![...fresh.querySelectorAll(':scope>.page-leaf')].map(l => l.dataset.page).join(',').includes(String(target.after[0]))) return;
    const ease = 'cubic-bezier(.22,.8,.24,1)', ms = window.ptSlideMs || 260;
    const a = ghost.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${g * 100}%,0,0)` }], { duration: ms, easing: ease, fill: 'forwards' });
    fresh.animate([{ transform: `translate3d(${-g * 30}%,0,0)` }, { transform: 'translate3d(0,0,0)' }], { duration: ms, easing: ease });
    await a.finished.catch(() => {});
  } finally { layer?.remove(); ptSliding = false }
};

// Reading comfort sheet: choose the style.
const ptReadingSettings = showReadingSettings;
showReadingSettings = function (...args) {
  const result = ptReadingSettings.apply(this, args);
  const sheet = document.querySelector('.feature-sheet'), row = sheet?.querySelector('#pref-motion')?.closest('.preference-row');
  if (!row) return result;
  const reduced = systemReducedMotion.matches;
  const box = document.createElement('div'); box.className = 'pt-choice';
  const paint = () => {
    const cur = ptCurrent();
    box.innerHTML = `<span class="pt-choice-head"><strong>تقليب الصفحات</strong><small>${reduced ? 'تقليل الحركة مفعّل من إعدادات جهازك؛ التقليب فوري' : (PT_STYLES.find(s => s[0] === cur) || PT_STYLES[0])[2]}</small></span>
      <div class="pt-options" role="radiogroup" aria-label="تقليب الصفحات">${PT_STYLES.map(([id, label]) => `<button type="button" role="radio" aria-checked="${cur === id}" class="${cur === id ? 'on' : ''}" data-pt="${id}" ${reduced && id !== 'none' ? 'disabled' : ''}>${ptIcon(id)}<span>${label}</span></button>`).join('')}</div>`;
    try { uiLocalize(box) } catch (e) {}
    box.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => {
      const id = b.dataset.pt;
      if (id === 'none') { localStorage.pageTurnStyle = 'none' }
      else { localStorage.pageTurnStyle = id; if (!readingPrefs.motion) { readingPrefs.motion = true; localStorage.readingMotion = '1'; applyReadingPrefs() } }
      try { if (readingPrefs.haptics) tactile() } catch (e) {}
      paint();
    });
  };
  paint(); row.replaceWith(box);
  return result;
};
function ptIcon(id) {
  const p = { curl: '<path d="M5 4h9l5 5v11H5z"/><path d="M14 4v5h5"/><path d="M5 20c4-1 7-4 9-8"/>', slide: '<rect x="3" y="5" width="9" height="14" rx="2"/><path d="M15 9l3 3-3 3"/><path d="M18 12h-4"/>', none: '<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M13 8l-3 4h4l-3 4"/>' }[id];
  return `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// ---- Slide that follows the finger ----
// The pages either side are built ahead of time and kept painted just off screen, so a drag only moves layers
// that are ready (no work on the main thread). On release the slide runs on the compositor while the real page
// is rebuilt underneath, so the turn feels instant. Past a third of the width (or a quick flick) turns the page;
// otherwise it springs back.
const ptReady = new Map();   // "p" or "p,q" -> { el, target, g }
let ptDrag = null;
function ptPaper() { const c = getComputedStyle(document.body).backgroundColor; return c && c !== 'rgba(0, 0, 0, 0)' ? c : (document.body.classList.contains('dark') ? '#101013' : '#fbf7ed') }
function ptPlainReader(root) { return root && !root.querySelector('.english-page-content') && !document.body.classList.contains('translation-reading') }
function ptSide(delta, root) { return delta * (root.classList.contains('ltr-book') ? -1 : 1) }  // +1: comes from the left (RTL next page)
function ptPrepare(target, delta) {
  const root = app.querySelector('.mushaf-reader'), key = target.after.join(',');
  if (!root || ptReady.has(key) || !ptPlainReader(root)) return;
  const r = root.getBoundingClientRect(), g = ptSide(delta, root), el = document.createElement('div');
  el.className = 'mushaf-reader pt-neighbor' + (isSpreadView() ? ' spread' : '') + (root.classList.contains('ltr-book') ? ' ltr-book' : '');
  el.setAttribute('aria-hidden', 'true'); el.inert = true;
  el.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;pointer-events:none;z-index:31;background:${ptPaper()};will-change:transform;contain:strict;transform:translate3d(${-g * r.width}px,0,0)`;
  el.innerHTML = target.after.map(pageLeafMarkup).join('');
  document.body.append(el);
  el.querySelectorAll('.page-lines').forEach(b => fitPageBox(b, +b.dataset.page || target.p));
  ptReady.set(key, { el, target, g, w: r.width });
}
function ptClearReady(keep) { for (const [k, v] of ptReady) if (!keep || !keep.includes(k)) { v.el.remove(); ptReady.delete(k) } }
function ptPrepareAround() {
  if (window.PT_SCROLL) return;
  if (view !== 'reader' || ptCurrent() !== 'slide' || ptDrag) return;
  const root = app.querySelector('.mushaf-reader'); if (root) root.style.willChange = 'transform';
  const ts = [1, -1].map(d => [d, bookTurnDestination(d)]).filter(x => x[1]);
  ptClearReady(ts.map(x => x[1].after.join(',')));
  ts.filter(([, t]) => !ptReady.has(t.after.join(','))).forEach(([d, t], i) => Promise.all(t.after.map(ensurePageFont)).then(() => setTimeout(() => {
    if (view !== 'reader' || ptDrag) return;
    const now = bookTurnDestination(d);
    if (now && now.after.join(',') === t.after.join(',')) ptPrepare(now, d);
  }, 30 + i * 40)).catch(() => {}));
}
const ptShowPage2 = showPage;
showPage = function (...args) { if (!ptDrag) ptClearReady(); const r = ptShowPage2.apply(this, args); Promise.resolve(r).then(() => { if (!ptDrag) setTimeout(ptPrepareAround, 0) }, () => {}); return r };
addEventListener('resize', () => ptClearReady());
const ptFrame = () => new Promise(r => requestAnimationFrame(() => r()));

window.MushafiSlideDrag = {
  active: () => !!ptDrag,
  move(root, dx, t) {
    if (ptCurrent() !== 'slide' || ptSliding || activeSheet || root.classList.contains('pt-scroll')) return;
    if (!ptDrag) {
      const g = dx > 0 ? 1 : -1, delta = g * (root.classList.contains('ltr-book') ? -1 : 1);
      const target = bookTurnDestination(delta), ready = target && ptReady.get(target.after.join(','));
      if (!ready) return;                               // not prepared yet: the normal turn on release still works
      ptDrag = { root, ready, delta, g, w: ready.w, last: [[t, dx]], dx: 0 };
      root.style.boxShadow = '0 0 28px rgba(40,30,10,.18)';
    }
    const d = ptDrag;
    if (dx * d.g < 0) dx = 0;                           // dragged back past the start: stop at the start
    d.dx = dx; d.last.push([t, dx]); if (d.last.length > 5) d.last.shift();
    d.root.style.transform = `translate3d(${dx}px,0,0)`;
    d.ready.el.style.transform = `translate3d(${dx - d.g * d.w}px,0,0)`;
  },
  async end(dx, t) {
    const d = ptDrag; if (!d) return false;
    const [t0, x0] = d.last[0], v = (d.dx - x0) / Math.max(1, t - t0);   // px per ms
    const go = Math.abs(d.dx) > d.w * 0.3 || (Math.abs(v) > 0.35 && Math.sign(v) === d.g);
    const ease = 'cubic-bezier(.2,.8,.25,1)', remaining = go ? d.w - Math.abs(d.dx) : Math.abs(d.dx), ms = Math.round(Math.max(120, Math.min(280, remaining / Math.max(1.1, Math.abs(v)))));
    if (!go) {
      const back = [d.root.animate([{ transform: `translate3d(${d.dx}px,0,0)` }, { transform: 'translate3d(0,0,0)' }], { duration: ms, easing: ease }),
        d.ready.el.animate([{ transform: `translate3d(${d.dx - d.g * d.w}px,0,0)` }, { transform: `translate3d(${-d.g * d.w}px,0,0)` }], { duration: ms, easing: ease })];
      d.root.style.transform = ''; d.ready.el.style.transform = `translate3d(${-d.g * d.w}px,0,0)`;
      await Promise.all(back.map(a => a.finished)).catch(() => {});
      d.root.style.boxShadow = ''; ptDrag = null; return true;
    }
    // the outgoing page keeps sliding as a snapshot while the real page is rebuilt underneath
    const r = d.root.getBoundingClientRect(), ghost = bookTurnClone(d.root);
    ghost.style.cssText += `;position:fixed;left:${r.left - d.dx}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:30;pointer-events:none;will-change:transform;transform:translate3d(${d.dx}px,0,0);background:${ptPaper()};box-shadow:0 0 28px rgba(40,30,10,.18)`;
    document.body.append(ghost);
    d.root.style.transform = ''; d.root.style.boxShadow = '';
    const to = d.g * d.w;
    const anims = [ghost.animate([{ transform: `translate3d(${d.dx}px,0,0)` }, { transform: `translate3d(${to}px,0,0)` }], { duration: ms, easing: ease, fill: 'forwards' }),
      d.ready.el.animate([{ transform: `translate3d(${d.dx - d.g * d.w}px,0,0)` }, { transform: 'translate3d(0,0,0)' }], { duration: ms, easing: ease, fill: 'forwards' })];
    ptSliding = true;
    try {
      await ptFrame();                                   // let the slide start on the compositor first
      await Promise.all([Promise.all(anims.map(a => a.finished)).catch(() => {}), ptTurn(d.delta)]);
      await ptFrame(); await ptFrame();
    } finally {
      d.ready.el.remove(); ptReady.delete(d.ready.target.after.join(','));
      ptSliding = false; ptDrag = null;
    }
    // the page we just left is already built: keep it (parked off screen) as the page to go back to
    const back = bookTurnDestination(-d.delta);
    ptClearReady();
    if (back && back.after.join(',') === d.ready.target.before.join(',') && ptPlainReader(app.querySelector('.mushaf-reader'))) {
      anims.forEach(a => a.cancel());
      ghost.className = ghost.className.replace('book-snapshot', '') + ' pt-neighbor'; ghost.inert = true; ghost.setAttribute('aria-hidden', 'true');
      ghost.style.left = r.left - d.dx + 'px'; ghost.style.zIndex = '31'; ghost.style.boxShadow = ''; ghost.style.contain = 'strict';
      ghost.style.transform = `translate3d(${d.g * d.w}px,0,0)`;
      ptReady.set(back.after.join(','), { el: ghost, target: back, g: -d.g, w: d.w });
    } else ghost.remove();
    setTimeout(ptPrepareAround, 0);
    return true;
  },
  cancel() { const d = ptDrag; if (!d) return; d.root.style.transform = ''; d.root.style.boxShadow = ''; d.ready.el.style.transform = `translate3d(${-d.g * d.w}px,0,0)`; ptDrag = null }
};
