/* Mushaf text size: pinch with two fingers on the page, or use the slider in reading settings.
   At the original size the page keeps its exact Madani layout. Larger sizes let the ayahs flow
   and wrap to the size (scrolling down), so lines can never overlap. Pinching back restores the page. */
(() => {
  const MAX = 2.2, FLOW = 1.06, KEY = 'mushafZoom', root = document.documentElement;
  const safe = f => { try { return f() } catch (e) { return null } };
  const A = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const T = s => safe(() => uiTranslate(s)) || s;
  const reduced = () => !!safe(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const tick = (k = 0) => safe(() => tactile(k));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let z = clamp(+localStorage[KEY] || 1, 1, MAX), flow = false, base = 0, pend = false;
  const chosenAtLoad = localStorage.pageTurnChosen === '1';

  /* who sees «تحديث جديد» and who sees «جديد في مصحفي»: decided once, before this version adds anything */
  if (!localStorage.mushafZoomWho) localStorage.mushafZoomWho = (localStorage.lastPage || localStorage.last || localStorage.mushafiInstalledBefore === '1') ? 'upd' : 'new';

  const reader = () => document.querySelector('#app .mushaf-reader');
  const isQuranPage = () => view === 'reader' && !!reader()?.querySelector('.page-lines');
  const stages = () => [...document.querySelectorAll('#app .mushaf-reader .page-stage')].filter(s => s.querySelector('.page-lines'));

  /* the text size of the original page, read with the page laid out as the Madani page (in the same frame, so nothing shows) */
  function measure() {
    const tops = stages().map(s => s.scrollTop / Math.max(1, s.scrollHeight - s.clientHeight));
    root.classList.remove('mz-flow');
    safe(() => fitPage());
    const sizes = [...document.querySelectorAll('#app .mushaf-reader .qline')].map(l => parseFloat(l.style.fontSize)).filter(v => v > 0).sort((a, b) => a - b);
    if (sizes.length) base = sizes[sizes.length >> 1];
    if (!base) base = Math.max(16, (stages()[0]?.clientWidth || 360) / 15);
    root.style.setProperty('--mz-base', base.toFixed(2) + 'px');
    if (flow) { root.classList.add('mz-flow'); stages().forEach((s, i) => { s.scrollTop = (tops[i] || 0) * (s.scrollHeight - s.clientHeight) }) }
  }
  function enter() {
    if (flow) return; flow = true; measure(); root.classList.add('mz-flow');
    stages().forEach(s => s.scrollTop = 0);
  }
  function leave() {
    if (!flow) return; flow = false; root.classList.remove('mz-flow');
    safe(() => fitPage()); stages().forEach(s => s.scrollTop = 0);
  }
  /* entering the flowing text cross-fades from the page; asked for once even while many frames ask */
  function enterSoft() { if (flow || pend) return; pend = true; vt(() => { pend = false; enter() }) }
  const vt = fn => { if (!reduced() && document.startViewTransition && isQuranPage()) { root.classList.add('mz-vt'); const t = document.startViewTransition(fn); t.finished.finally(() => root.classList.remove('mz-vt')); return t } fn(); return null };

  /* keep the words under the fingers (or the top of the view) where they are while the size changes */
  function apply(v, cx, cy) {
    v = clamp(v, 1, MAX + .25);
    const st = cy == null ? null : stages().find(s => { const r = s.getBoundingClientRect(); return cx >= r.left && cx <= r.right }) || stages()[0];
    let rel = 0, oy = 0;
    if (st && flow) { const r = st.getBoundingClientRect(); oy = clamp(cy - r.top, 0, r.height); rel = (st.scrollTop + oy) / Math.max(1, st.scrollHeight) }
    z = v; root.style.setProperty('--mz', v.toFixed(3));
    if (st && flow && rel) st.scrollTop = rel * st.scrollHeight - oy;
    pill(v); slider(v);
  }
  function tween(to, ms, cx, cy) {
    return new Promise(done => {
      const from = z; if (reduced() || Math.abs(to - from) < .005) { apply(to, cx, cy); return done() }
      const t0 = performance.now(), ease = t => 1 - Math.pow(1 - t, 3);
      const f = now => { const t = Math.min(1, (now - t0) / ms); apply(from + (to - from) * ease(t), cx, cy); t < 1 ? requestAnimationFrame(f) : done() };
      requestAnimationFrame(f);
    });
  }
  function save() { localStorage[KEY] = z > 1.001 ? z.toFixed(2) : '1' }

  /* settle at a size: near the original returns to the Madani page */
  async function settle(cx, cy) {
    if (z < FLOW + .04) { await tween(1, 220, cx, cy); vt(leave); z = 1; tick(1) }
    else if (z > MAX) await tween(MAX, 260, cx, cy);
    save();
  }
  /* public: used by the slider and by anything that wants to set the size */
  function set(v, live) {
    v = clamp(+v || 1, 1, MAX); if (v < FLOW) v = 1;
    if (v >= FLOW && !flow) { if (live) enter(); else enterSoft() }
    apply(v);
    if (v < FLOW && flow) { apply(1); if (live) leave(); else vt(leave) }
    if (!live) save();
  }

  /* ---------- two-finger pinch on the page ---------- */
  let g = null, raf = 0, last = null;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const mid = t => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
  const onPage = el => el?.closest?.('#app .mushaf-reader') && !el.closest('.reader-controls,.verse-toolbar,.feature-sheet,.verse-sheet,.english-page,.rc2');
  /* The pinch has to cancel touchmove, but a blocking touchmove listener on the whole document makes
     every scroll in the app wait for the main thread. It is attached only while a Quran page is open. */
  let moveOn = false;
  const syncMove = () => {
    const want = isQuranPage(); if (want === moveOn) return; moveOn = want;
    if (want) document.addEventListener('touchmove', move, { capture: true, passive: false });
    else document.removeEventListener('touchmove', move, { capture: true });
  };
  document.addEventListener('touchstart', e => {
    syncMove();
    if (e.touches.length !== 2 || !isQuranPage() || document.querySelector('.mtc-bg,.mz-tip-bg')) return;
    if (![...e.touches].every(t => onPage(t.target))) return;
    safe(() => window.MushafiBookTurn?.abort()); safe(() => clearVerseSelection());
    g = { d: Math.max(30, dist(e.touches)), z, c: mid(e.touches), crossed: z >= FLOW };
  }, { capture: true, passive: true });
  function move(e) {
    if (!g) return;
    if (e.touches.length < 2) return;
    if (e.cancelable) e.preventDefault();
    let v = g.z * dist(e.touches) / g.d;
    if (v > MAX) v = MAX + (v - MAX) * .25;           /* a little give past the largest size */
    if (v < 1) v = 1 - (1 - v) * .15;
    last = [v, ...mid(e.touches)];
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0; if (!g || !last) return; const [v, x, y] = last;
      if (v >= FLOW && !flow) enterSoft();
      if (!g.crossed && v >= FLOW) { g.crossed = true; tick() }
      apply(Math.max(1, v), x, y);
    });
  }
  const end = e => {
    if (!g || e.touches.length >= 2) return;
    const c = last ? [last[1], last[2]] : g.c; g = null; last = null; cancelAnimationFrame(raf); raf = 0;
    settle(...c);
  };
  document.addEventListener('touchend', end, { capture: true, passive: true });
  document.addEventListener('touchcancel', end, { capture: true, passive: true });
  /* iOS: the page's own pinch replaces the web view's zoom */
  document.addEventListener('gesturestart', e => { if (isQuranPage() && onPage(e.target)) e.preventDefault() }, { passive: false });
  /* trackpads and desktop browsers: ctrl + wheel is a pinch */
  addEventListener('wheel', e => {
    if (!e.ctrlKey || !isQuranPage() || !onPage(e.target)) return;
    e.preventDefault();
    const v = clamp(z * Math.exp(-e.deltaY / 200), 1, MAX);
    if (v >= FLOW && !flow) enter();
    apply(v, e.clientX, e.clientY);
    clearTimeout(end.w); end.w = setTimeout(() => settle(e.clientX, e.clientY), 260);
  }, { passive: false });

  /* ---------- size bubble ---------- */
  let pillEl, pillT;
  function pill(v) {
    if (!isQuranPage()) return;
    if (!pillEl) { pillEl = document.createElement('div'); pillEl.className = 'mz-pill'; pillEl.setAttribute('aria-live', 'polite'); document.body.append(pillEl) }
    pillEl.textContent = v < FLOW ? T('الحجم الأصلي') : T('حجم الخط') + ' ' + A(Math.round(v * 100)) + '٪';
    pillEl.classList.add('on'); clearTimeout(pillT); pillT = setTimeout(() => pillEl.classList.remove('on'), 900);
  }

  /* ---------- page changes: keep the chosen size on every page ---------- */
  const prevShow = showPage;
  showPage = function (...a) {
    const r = prevShow.apply(this, a);
    Promise.resolve(r).then(() => {
      syncMove();
      if (!isQuranPage()) return;
      root.style.setProperty('--mz', z.toFixed(3));
      if (z >= FLOW) { if (!flow) enter(); else stages().forEach(s => s.scrollTop = 0) } else if (flow) leave();
      maybeTip();
    }, () => {});
    return r;
  };
  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (flow && isQuranPage()) measure() }, 160) }, { passive: true });

  /* recitation follow: keep the ayah being recited in view when the text runs longer than the screen */
  new MutationObserver(list => {
    if (!flow || g) return;
    for (const m of list) {
      const w = m.target;
      if (!w.classList?.contains('playing') || !w.classList.contains('qword')) continue;
      const st = w.closest('.page-stage'); if (!st) return;
      const r = w.getBoundingClientRect(), s = st.getBoundingClientRect();
      if (r.top < s.top + 30 || r.bottom > s.bottom - 60) st.scrollTo({ top: st.scrollTop + r.top - s.top - s.height * .3, behavior: reduced() ? 'auto' : 'smooth' });
      return;
    }
  }).observe(document.getElementById('app') || document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });

  /* ---------- reading settings: «حجم خط المصحف» ---------- */
  const label = v => v < FLOW ? T('الأصلي') : A(Math.round(v * 100)) + '٪';
  function slider(v) {
    const box = document.querySelector('.mz-set'); if (!box) return;
    const r = box.querySelector('.mz-range'), p = (v - 1) / (MAX - 1) * 100;
    if (document.activeElement !== r) r.value = Math.round(Math.min(v, MAX) * 100);
    box.style.setProperty('--v', clamp(p, 0, 100).toFixed(1) + '%');
    box.querySelector('.mz-val').textContent = label(v);
  }
  function settingsBox() {
    const box = document.createElement('div'); box.className = 'mz-set'; box.dataset.mzRoot = '1';
    box.innerHTML = `<div class="ru-lbl mz-lbl"><span>${T('حجم خط المصحف')}</span><b class="mz-val"></b></div>
      <div class="mz-row"><span class="mz-a s" aria-hidden="true">أ</span><input type="range" class="mz-range" min="100" max="${MAX * 100}" step="5" dir="rtl" aria-label="${T('حجم خط المصحف')}"><span class="mz-a l" aria-hidden="true">أ</span></div>
      <div class="mz-ticks"><button type="button" data-z="1">${T('الأصلي')}</button><button type="button" data-z="1.6">${T('كبير')}</button><button type="button" data-z="${MAX}">${T('كبير جدًا')}</button></div>
      <p class="mz-hint">${T('أو باعد إصبعيك على صفحة المصحف للتكبير، وقرّبهما للتصغير')}</p>`;
    const r = box.querySelector('.mz-range');
    let lastStep = Math.round(z * 10);
    r.addEventListener('input', () => { const v = +r.value / 100; set(v < FLOW ? 1 : v, true); const s = Math.round(v * 10); if (s !== lastStep) { lastStep = s; tick() } });
    r.addEventListener('change', () => { const v = +r.value / 100; if (v < FLOW) { r.value = 100; set(1, true) } save(); slider(z) });
    box.querySelectorAll('[data-z]').forEach(b => b.onclick = async () => {
      const to = +b.dataset.z; tick();
      if (to >= FLOW && !flow) enterSoft();
      await tween(to, 380); if (to < FLOW) { vt(leave); z = 1 } save(); slider(z);
    });
    return box;
  }
  const prevSettings = window.showReadingSettings;
  if (typeof prevSettings === 'function') {
    showReadingSettings = function (...a) {
      const r = prevSettings.apply(this, a);
      const content = document.querySelector('.feature-sheet.ru-settings #sheet-content') || document.querySelector('.feature-sheet.ru-settings .ru-lbl')?.parentElement;
      if (content) {
        const ensure = () => {
          if (content.querySelector('[data-mz-root]')) return;
          const box = settingsBox(), papers = content.querySelector('.ru-lbl:not(.mz-lbl)');
          const anchor = [...content.querySelectorAll(':scope > .ru-lbl')].find(l => !l.closest('[data-me-root]'));
          if (anchor) anchor.before(box); else content.append(box);
          safe(() => uiLocalize(box)); slider(z);
        };
        ensure(); new MutationObserver(ensure).observe(content, { childList: true });
      }
      return r;
    };
  }

  /* ---------- one-time introduction ---------- */
  const TIP = 'mushafZoomTip';
  function tip() {
    if (document.querySelector('.mz-tip-bg')) return;
    localStorage[TIP] = '1';
    const upd = localStorage.mushafZoomWho !== 'new';
    const bg = document.createElement('div'); bg.className = 'mtc-bg mz-tip-bg' + (document.body.classList.contains('dark') ? ' dark' : '');
    bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
    bg.innerHTML = `<div class="mtc-sheet mz-tip"><i class="mtc-grab"></i>
      <div class="mtc-hd"><span class="mtc-badge"><span aria-hidden="true">✨</span> ${upd ? 'تحديث جديد للمصحف' : 'جديد في مصحفي'}</span>
        <h2>كبّر خط المصحف بإصبعين</h2>
        <p>باعد إصبعيك على الصفحة للتكبير، وقرّبهما للتصغير<br>تنساب الآيات على قدر الخط، فلا تتداخل أبدًا</p></div>
      <div class="mz-demo" aria-hidden="true"><div class="mz-dp"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><span class="mz-fg a"></span><span class="mz-fg b"></span></div>
      <button type="button" class="mtc-cta">جرّبها الآن</button>
      <div class="mtc-more"><span role="button" tabindex="0" data-a="settings">أو من إعدادات القراءة ← حجم خط المصحف</span></div></div>`;
    const close = () => { bg.classList.add('out'); setTimeout(() => bg.remove(), 220) };
    bg.querySelector('.mtc-cta').onclick = () => { close(); tick(); setTimeout(() => hint(), 260) };
    bg.querySelector('[data-a=settings]').onclick = () => { close(); setTimeout(() => safe(() => showReadingSettings()), 240) };
    bg.addEventListener('click', e => { if (e.target === bg) close() });
    safe(() => uiLocalize(bg));
    document.body.append(bg);
  }
  /* after «جرّبها الآن»: two soft finger marks open apart once on the page */
  function hint() {
    const st = stages()[0]; if (!st) return;
    const r = st.getBoundingClientRect(), h = document.createElement('div');
    h.className = 'mz-hint-fx'; h.style.left = r.left + r.width / 2 + 'px'; h.style.top = r.top + r.height / 2 + 'px';
    h.innerHTML = '<i></i><i></i>'; document.body.append(h); setTimeout(() => h.remove(), 2300);
  }
  // The tip is a dialog and takes the focus: it waits while the reader is touching or using a control (dragging the
  // page slider, typing), so it never ends a gesture half way; it comes once they have let go for a moment.
  let pressed = false, lastInput = 0;
  const note = () => { lastInput = performance.now() };
  addEventListener('pointerdown', () => { pressed = true; note() }, true);
  addEventListener('pointerup', () => { pressed = false; note() }, true);
  addEventListener('pointercancel', () => { pressed = false; note() }, true);
  addEventListener('input', note, true);
  addEventListener('keydown', note, true);
  const interacting = () => pressed || performance.now() - lastInput < 1200 || !!document.activeElement?.matches?.('input,textarea,select,[contenteditable="true"]');
  function maybeTip() {
    if (localStorage[TIP] === '1' || !chosenAtLoad || view !== 'reader') return;
    if (z > 1.001) { localStorage[TIP] = '1'; return }
    const attempt = () => {
      if (localStorage[TIP] === '1' || view !== 'reader' || !isQuranPage()) return;
      if (document.querySelector('.feature-sheet,.mtc-bg,.tk-ov,.ht2-root,.verse-sheet,.verse-toolbar,.quran-translation-guide') || root.classList.contains('welcome-pending')) return;
      if (interacting()) { setTimeout(attempt, 600); return }
      tip();
    };
    setTimeout(attempt, 900);
  }

  window.mushafZoom = { get: () => z, set: v => set(v, false), max: MAX, showTip: tip };
})();
