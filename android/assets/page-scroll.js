'use strict';
/* Page turning by the system's own scrolling (style "slide"): the current page sits between the pages before and
   after it in a horizontal strip that snaps one page at a time. The finger, the glide and the snap are run by the
   system on its own thread, so turning stays smooth even while the app is busy. When the strip settles on another
   page, showPage runs as usual (bookmarks, ward, audio…), and the page just left is reused as the way back. */
(function () {
  const enabled = () => typeof ptCurrent === 'function' && ptCurrent() === 'slide';
  window.PT_SCROLL = true;
  let reuse = null, settling = false;

  function eligible(root) { return root && enabled() && !root.querySelector('.english-page-content') && !root.classList.contains('ltr-book') && !root.classList.contains('pt-scroll') }
  function sidePanel(target) {
    const el = document.createElement('div');
    el.className = 'pt-panel pt-side'; el.dataset.pages = target.after.join(','); el.dataset.p = target.p;
    el.setAttribute('aria-hidden', 'true'); el.inert = true;
    el.innerHTML = target.after.map(pageLeafMarkup).join('');
    return el;
  }
  function keepInView(track, cur, fn) {           // add a panel without the current page moving
    const before = cur.getBoundingClientRect().left; fn(); track.scrollLeft += cur.getBoundingClientRect().left - before;
  }
  function place(track, cur, delta, el) { keepInView(track, cur, () => delta < 0 ? cur.before(el) : cur.after(el)) }
  function addSide(root, track, cur, delta) {
    const target = bookTurnDestination(delta); if (!target) return;
    const key = target.after.join(',');
    if (reuse && reuse.dataset.pages === key) { const el = reuse; reuse = null; place(track, cur, delta, el); return }
    Promise.all(target.after.map(ensurePageFont)).then(() => setTimeout(() => {
      if (!root.isConnected || track.querySelector(`.pt-panel[data-pages="${key}"]`)) return;
      const now = bookTurnDestination(delta); if (!now || now.after.join(',') !== key) return;
      const el = sidePanel(now); place(track, cur, delta, el);
      el.querySelectorAll('.page-lines').forEach(b => fitPageBox(b, +b.dataset.page));
      keepInView(track, cur, () => {});
    }, 20)).catch(() => {});
  }
  function install() {
    const root = app.querySelector('.mushaf-reader');
    if (view !== 'reader' || !eligible(root)) { reuse = null; return }
    const leaves = [...root.querySelectorAll(':scope>.page-leaf')]; if (!leaves.length) return;
    const track = document.createElement('div'); track.className = 'pt-track';
    const cur = document.createElement('div'); cur.className = 'pt-panel pt-current'; cur.dataset.pages = visiblePageNumbers().join(',');
    leaves[0].before(track); leaves.forEach(l => cur.append(l)); track.append(cur);
    root.classList.add('pt-scroll');
    addSide(root, track, cur, -1); addSide(root, track, cur, 1);
    reuse = null;
    let timer = 0;
    const done = () => { clearTimeout(timer); timer = setTimeout(() => settle(root, track, cur), 60) };
    track.addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(() => settle(root, track, cur), 140) }, { passive: true });
    track.addEventListener('scrollend', done);
  }
  function settle(root, track, cur) {
    if (settling || !root.isConnected) return;
    const tr = track.getBoundingClientRect(); let best = null, bestD = 1e9;
    for (const p of track.children) { const d = Math.abs(p.getBoundingClientRect().left - tr.left); if (d < bestD) { bestD = d; best = p } }
    if (!best || best === cur || bestD > 2) return;      // still moving, or back on the same page
    settling = true;
    const back = cur.cloneNode(true); back.classList.remove('pt-current'); back.classList.add('pt-side'); back.inert = true; back.setAttribute('aria-hidden', 'true');
    back.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    reuse = back;
    Promise.resolve(showPage(+best.dataset.p)).finally(() => { settling = false });
  }
  const previous = showPage;
  showPage = function (...args) { const r = previous.apply(this, args); Promise.resolve(r).then(install, () => {}); return r };
  addEventListener('resize', () => { reuse = null });
})();
