'use strict';
/* Page turning, rebuilt for speed:
   - «تقليب ورقي» (curl): the leaf folds from the exact point the finger holds, follows it in both directions,
     and its back shows the paper with the text faintly through it. Single-page RTL mushaf; spreads and
     left-to-right translation books use the slide below.
   - «انزلاق سريع» (slide): the page and its neighbour move with the finger from the first touch.
   Only three layers are drawn per frame (the page under, the part still lying flat, the folded flap), and a new
   turn may start while the previous one is still settling: the old one finishes at once, so fast flipping never waits.
   Page numbers, reading anchors and the ward still change once, through the existing turn chain (bookOriginalTurn). */
(function () {
  if (typeof bookOriginalTurn !== 'function') return;
  const raw = bookOriginalTurn;           // the turn chain under the old curl (smart reading, surah follow, showPage)
  const fallbackTurn = turnPage;          // previous behaviour (used for «فوري» and anything this engine does not handle)
  const finger = { x: 0, y: 0, x0: 0, y0: 0, down: false };
  addEventListener('pointerdown', e => { if (!e.isPrimary) return; finger.x = finger.x0 = e.clientX; finger.y = finger.y0 = e.clientY; finger.down = true }, { capture: true, passive: true });
  addEventListener('pointermove', e => {
    if (!e.isPrimary) return; const t = performance.now(); finger.v = (e.clientX - finger.x) / Math.max(1, t - (finger.t || t)); finger.t = t; finger.x = e.clientX; finger.y = e.clientY;
    // keep following even if the page under the finger was re-rendered by the previous turn
    const s = S; if (s && s.phase === 'drag' && finger.down) { const dx = finger.x - finger.x0; if (Math.sign(dx) === Math.sign(s.dx || dx)) { s.dx = dx; s.F = null; if (s.built && !s.raf) s.raf = requestAnimationFrame(() => { s.raf = 0; paint(s) }) } }
  }, { capture: true, passive: true });
  addEventListener('pointerup', () => {
    finger.down = false; const v = finger.v || 0;
    // if the reader's own gesture handler lost the pointer (its page was replaced mid-drag), finish the turn here
    setTimeout(() => { const s = S; if (!s || s.phase !== 'drag' || finger.down) return; const dx = s.dx || 0, fast = Math.abs(v) > .45 && Math.sign(v) === Math.sign(dx); if (Math.abs(dx) > 60 || (fast && Math.abs(dx) > 20)) turnPage(s.delta); else cancel(s) }, 0);
  }, { capture: true, passive: true });

  let S = null;             // current turn
  let settling = null;      // promise of the commit of the previous turn
  let committing = 0;       // inside our own call to the turn chain (its showPage must not cancel the next drag)
  const styleNow = () => (typeof ptCurrent === 'function' ? ptCurrent() : pageTurnStyle());
  const engineOn = () => allowsMotion() && ['curl', 'slide'].includes(styleNow());

  function paperColor() { const c = getComputedStyle(document.body).backgroundColor; return c && c !== 'rgba(0, 0, 0, 0)' ? c : (document.body.classList.contains('dark') ? '#101013' : '#fbf7ed') }
  function previewOf(root, pages, r) {
    const p = document.createElement('div');
    p.className = root.className + ' book-snapshot';
    p.classList.toggle('khatma-one-leaf', !!(typeof khatmaReading !== 'undefined' && khatmaReading) && pages.length === 1);
    p.classList.toggle('smart-reading-single', !!(typeof smartReading !== 'undefined' && smartReading) && pages.length === 1);
    p.innerHTML = pages.map(pageLeafMarkup).join('');
    p.style.width = r.width + 'px'; p.style.height = r.height + 'px';
    try { uiLocalize(p) } catch (e) {}
    return p;
  }
  function layer(cls) { const d = document.createElement('div'); d.className = cls; return d }

  /* ---------------- build ---------------- */
  let previous = null;      // the last turn handed over to the turn chain; a new one waits until it is on screen
  function prepare(root, delta) {
    const target = bookTurnDestination(delta);
    if (!target || !root) return null;
    const ltr = root.classList.contains('ltr-book');
    const single = target.before.length === 1 && target.after.length === 1;
    const mode = styleNow() === 'curl' && single && !ltr ? 'curl' : 'slide';
    const s = { root, delta, target, mode, ltr, origin: pageNumber, request: pageRequest, phase: 'drag', x0: finger.x0, y0: finger.y0, dx: 0, built: false, dead: false };
    S = s;
    s.ready = (async () => {
      const before = previous && previous !== s ? previous.whole : null;
      if (before) { try { await before } catch (e) {} }
      if (settling) { try { await settling } catch (e) {} }
      if (s.dead) return false;
      // the previous turn may have moved the page: re-aim at the page next to what is on screen now
      if (pageNumber !== s.origin) { const t = bookTurnDestination(delta); if (!t) return false; s.target = t; s.origin = pageNumber; s.request = pageRequest; s.root = app.querySelector('.mushaf-reader') || root }
      await Promise.all(s.target.after.map(ensurePageFont));
      if (s.dead || view !== 'reader' || !s.root.isConnected) return false;
      build(s); paint(s); return true;
    })().catch(() => { dispose(s); return false });
    return s;
  }
  function build(s) {
    const root = s.root, r = root.getBoundingClientRect(), paper = paperColor();
    const scene = layer('mt-scene' + (document.body.classList.contains('dark') ? ' dark-paper' : ''));
    scene.setAttribute('aria-hidden', 'true'); scene.setAttribute('data-no-translate', ''); scene.inert = true;
    scene.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--mt-paper:${paper}`;
    s.W = r.width; s.H = r.height; s.scene = scene;
    const next = previewOf(root, s.target.after, r);
    const current = bookTurnClone(root); current.style.width = r.width + 'px'; current.style.height = r.height + 'px';
    if (s.mode === 'slide') {
      s.a = layer('mt-slide'); s.a.append(current);
      s.b = layer('mt-slide'); s.b.append(next);
      // where the incoming page waits: the side the finger pulls from
      s.side = ((s.delta > 0) !== s.ltr) ? -1 : 1;   // RTL next page waits on the left
      scene.append(s.a, s.b);
    } else {
      // curl: «top» is the leaf that moves. Forward: the current page lifts off the next one.
      // Back: the previous page comes back down over the current one.
      const forward = s.delta > 0;
      const topContent = forward ? current : next, underContent = forward ? next : current;
      const under = layer('mt-under'); under.append(underContent);
      const cast = layer('mt-cast'); const castShade = layer('mt-cast-shade'); cast.append(castShade);
      const stay = layer('mt-stay'); stay.append(topContent);
      const flap = layer('mt-flap'); const flapContent = topContent.cloneNode(true); flap.append(flapContent, layer('mt-back'));
      const sheen = layer('mt-sheen'); flap.append(sheen);
      scene.append(under, stay, cast, flap);
      Object.assign(s, { forward, stay, cast, castShade, flap, sheen });
      s.C = { x: 0, y: s.y0 == null ? s.H * .72 : Math.max(8, Math.min(s.H - 8, s.y0 - r.top)) };
    }
    document.body.append(scene);
    for (const box of next.querySelectorAll('.page-lines')) fitPageBox(box, +box.dataset.page);
    // the flap carries its own copy of the moving page: refit it too when that page is the incoming one
    if (s.flap && !s.forward) for (const box of s.flap.querySelectorAll('.page-lines')) fitPageBox(box, +box.dataset.page);
    root.dataset.bookTurning = 'mt';
    s.built = true;
  }

  /* ---------------- geometry ---------------- */
  const poly = pts => 'polygon(' + pts.map(p => p.x.toFixed(1) + 'px ' + p.y.toFixed(1) + 'px').join(',') + ')';
  function cut(pts, a, n, keep) { const out = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], dp = (p.x - a.x) * n.x + (p.y - a.y) * n.y, dq = (q.x - a.x) * n.x + (q.y - a.y) * n.y, ip = keep ? dp >= 0 : dp < 0, iq = keep ? dq >= 0 : dq < 0; if (ip) out.push(p); if (ip !== iq) { const t = dp / (dp - dq); out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }) } } return out }
  function hold(s, F) { const S0 = { x: s.W, y: s.C.y }, r = s.W, dx = F.x - S0.x, dy = F.y - S0.y, d = Math.hypot(dx, dy); return d > r ? { x: S0.x + dx * r / d, y: S0.y + dy * r / d } : F }
  // the free corner of the moving leaf, from the finger: forward starts flat (corner at the edge), back starts fully turned
  function fingerPoint(s) {
    const dx = s.dx, dy = (finger.y - s.y0) * .55;
    return s.forward ? { x: s.C.x + Math.max(0, dx), y: s.C.y + dy } : { x: 2 * s.W + Math.min(0, dx), y: s.C.y + dy };
  }
  function paint(s) {
    if (!s.built || s.dead) return;
    if (s.mode === 'slide') {
      const x = s.dx; s.a.style.transform = `translate3d(${x}px,0,0)`; s.b.style.transform = `translate3d(${x + s.side * s.W}px,0,0)`; return;
    }
    const F = hold(s, s.F || fingerPoint(s)), C = s.C, W = s.W, H = s.H;
    const dx = F.x - C.x, dy = F.y - C.y, len = Math.hypot(dx, dy), rect = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }];
    if (len < .5) { s.stay.style.clipPath = 'none'; s.flap.style.visibility = 'hidden'; s.cast.style.visibility = 'hidden'; return }
    const n = { x: dx / len, y: dy / len }, M = { x: (C.x + F.x) / 2, y: (C.y + F.y) / 2 };
    const stay = cut(rect, M, n, true), lifted = cut(rect, M, n, false);
    s.stay.style.clipPath = stay.length > 2 ? poly(stay) : 'polygon(0 0,0 0,0 0)';
    if (lifted.length < 3) { s.flap.style.visibility = 'hidden'; s.cast.style.visibility = 'hidden'; return }
    s.flap.style.visibility = s.cast.style.visibility = 'visible';
    // the flap: the lifted part reflected across the fold line
    const k = 2 * (M.x * n.x + M.y * n.y);
    s.flap.style.clipPath = poly(lifted);
    s.flap.style.transform = `matrix(${1 - 2 * n.x * n.x},${-2 * n.x * n.y},${-2 * n.x * n.y},${1 - 2 * n.y * n.y},${k * n.x},${k * n.y})`;
    const ang = Math.atan2(-n.y, -n.x) * 180 / Math.PI, fold = Math.min(150, len * .7);
    // light on the curl, measured from the fold line into the flap (flap space: the lifted side lies along -n)
    s.sheen.style.cssText = `left:${M.x}px;top:${M.y - 3000}px;transform:rotate(${ang}deg);--f:${fold}px`;
    s.cast.style.clipPath = poly(lifted);
    s.castShade.style.cssText = `left:${M.x}px;top:${M.y - 3000}px;transform:rotate(${ang}deg);opacity:${(1 - Math.min(1, len / (2 * W)) * .6).toFixed(3)}`;
  }

  /* ---------------- motion ---------------- */
  function move(root, dx) {
    if (!engineOn()) return fallbackMove(root, dx);
    const ltr = root.classList.contains('ltr-book');
    const delta = (dx > 0 ? 1 : -1) * (ltr ? -1 : 1);
    let s = S;
    if (s && s.phase !== 'drag') { finishNow(s); s = null }
    if (s && (s.root !== root && s.root !== app.querySelector('.mushaf-reader'))) { dispose(s); s = null }
    if (s && s.delta !== delta) {
      // crossing back over the start: keep the same turn and let it fold flat, unless it never really started
      if (Math.abs(dx) > 24) { dispose(s); s = null } else { s.dx = s.mode === 'slide' ? dx : 0; paint(s); return }
    }
    if (!s) s = prepare(root, delta);
    if (!s) return;
    s.dx = dx; s.F = null;
    if (s.built && !s.raf) s.raf = requestAnimationFrame(() => { s.raf = 0; paint(s) });
  }
  function animate(s, toDx, toF, ms) {
    return new Promise(res => {
      const t0 = performance.now(), fromDx = s.dx, fromF = s.mode === 'curl' ? hold(s, s.F || fingerPoint(s)) : null;
      s.finish = () => { s.dx = toDx; if (toF) s.F = toF; paint(s); res() };
      const step = t => {
        if (s.dead) return res();
        if (!s.finish) return;
        const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
        s.dx = fromDx + (toDx - fromDx) * e;
        if (toF) s.F = { x: fromF.x + (toF.x - fromF.x) * e, y: fromF.y + (toF.y - fromF.y) * e };
        paint(s);
        if (k < 1) s.anim = requestAnimationFrame(step); else { s.finish = null; res() }
      };
      s.anim = requestAnimationFrame(step);
    });
  }
  function finishNow(s) { if (s.finish) { cancelAnimationFrame(s.anim); const f = s.finish; s.finish = null; f() } }
  async function complete(s) {
    s.phase = 'finish';
    const ok = await s.ready; if (!ok || s.dead) { dispose(s); return false }
    if (s.mode === 'slide') {
      const to = -s.side * s.W, rest = Math.abs(to - s.dx) / s.W;
      await animate(s, to, null, Math.max(120, 230 * rest));
    } else {
      const to = s.forward ? { x: 2 * s.W, y: s.C.y } : { x: s.C.x, y: s.C.y };
      const from = hold(s, s.F || fingerPoint(s)), rest = Math.abs(to.x - from.x) / (2 * s.W);
      await animate(s, s.dx, to, Math.max(130, 300 * rest));
    }
    if (s.dead) return false;
    s.phase = 'commit';
    const commit = (async () => {
      try {
        if (pageNumber === s.origin && view === 'reader') { pageTurnBusy = false; committing++; try { await raw(s.delta) } finally { committing-- } }
        await settleScene(s);
      } finally { dispose(s) }
    })();
    settling = commit; await commit; if (settling === commit) settling = null;
    return true;
  }
  async function cancel(s) {
    s.phase = 'cancel';
    const ok = await s.ready; if (!ok || s.dead) { dispose(s); return }
    if (s.mode === 'slide') await animate(s, 0, null, 180);
    else await animate(s, 0, s.forward ? { x: s.C.x, y: s.C.y } : { x: 2 * s.W, y: s.C.y }, 200);
    dispose(s);
  }
  // keep the finished picture until the real page is on screen, so there is never a blank frame
  async function settleScene(s) {
    const want = s.target.after.join(','), until = performance.now() + 900, frame = () => new Promise(r => requestAnimationFrame(r));
    while (performance.now() < until) { const r = app.querySelector('.mushaf-reader'); if (r && [...r.querySelectorAll(':scope>.page-leaf')].map(l => l.dataset.page).join(',') === want) break; await frame() }
    await frame(); await frame();
  }
  function dispose(s) {
    if (!s || s.dead) return; s.dead = true; cancelAnimationFrame(s.anim); cancelAnimationFrame(s.raf); s.finish = null;
    s.scene?.remove(); if (s.root?.dataset.bookTurning === 'mt') delete s.root.dataset.bookTurning;
    if (S === s) S = null;
  }

  /* ---------------- wiring ---------------- */
  const old = window.MushafiBookTurn || {};
  const fallbackMove = old.move || (() => {});
  window.MushafiBookTurn = {
    move,
    abort() { if (S) dispose(S); old.abort?.() },
    cancelPreview(root) { if (S && S.phase === 'drag') { cancel(S); return } old.cancelPreview?.(root) },
    isBusy: () => (engineOn() ? false : !!old.isBusy?.()),
    acceptsTouch: () => engineOn(),
  };
  turnPage = async function (delta) {
    if (!engineOn() || view !== 'reader' || activeSheet || ![1, -1].includes(delta)) return fallbackTurn(delta);
    const root = app.querySelector('.mushaf-reader');
    let s = S;
    if (s && s.phase !== 'drag') { finishNow(s); if (settling) { try { await settling } catch (e) {} } s = null }
    if (s && s.delta !== delta) { dispose(s); s = null }
    if (!s) { if (!bookTurnDestination(delta)) return; const touch = finger.down; s = prepare(root, delta); if (!s) return fallbackTurn(delta); if (!touch) { s.y0 = null; s.dx = 0 } }
    try { clearVerseSelection() } catch (e) {}
    previous = s; s.whole = complete(s);
    return s.whole;
  };
  // any direct jump, leaving the reader or changing theme cancels a turn in progress
  const prevShow = showPage; showPage = function (...a) { if (!committing && S && S.phase !== 'commit') dispose(S); return prevShow.apply(this, a) };
  const prevLeave = leaveReading; leaveReading = function (...a) { if (S) dispose(S); return prevLeave.apply(this, a) };
  addEventListener('resize', () => { if (S && S.phase === 'drag') dispose(S) }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && S) dispose(S) });
})();

/* ---------------- first-time chooser ---------------- */
(function () {
  const KEY = 'pageTurnChosen';
  const updating = () => !!(localStorage.lastPage || localStorage.last || localStorage.mushafiWelcomeCompleted === '1' && localStorage.pageTurnStyle);
  function sheet() {
    if (document.querySelector('.mtc-bg')) return;
    const upd = localStorage.mushafiInstalledBefore === '1' || updating();
    let pick = 'curl';
    const bg = document.createElement('div'); bg.className = 'mtc-bg' + (document.body.classList.contains('dark') ? ' dark' : '');
    bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
    bg.innerHTML = `<div class="mtc-sheet"><i class="mtc-grab"></i>
      <div class="mtc-hd"><span class="mtc-badge">✨ ${upd ? 'تحديث جديد للمصحف' : 'جديد في مصحفي'}</span>
        <h2>${upd ? 'صار تقليب الصفحات أجمل' : 'كيف تحب تقلّب صفحات مصحفك؟'}</h2>
        <p>${upd ? 'اختر طريقتك المفضّلة، وتقدر تغيّرها متى ما حبيت' : 'جرّب كل طريقة على الصفحة الصغيرة، واختر اللي ترتاح لها'}</p></div>
      <div class="mtc-opts">
        <button type="button" class="mtc-opt on" data-v="curl"><span class="mtc-chk"></span>
          <span class="mtc-stage mtc-curl"><span class="mtc-mp b"></span><span class="mtc-leaf"></span><span class="mtc-hand"></span></span>
          <b>تقليب ورقي</b><small>الورقة تنطوي من مكان إصبعك<br>كأنك ماسك مصحف</small><span class="mtc-tag">الأقرب للمصحف</span></button>
        <button type="button" class="mtc-opt" data-v="slide"><span class="mtc-chk"></span>
          <span class="mtc-stage mtc-slide"><span class="mtc-track"><span class="mtc-mp a"></span><span class="mtc-mp b n"></span></span><span class="mtc-hand"></span></span>
          <b>انزلاق سريع</b><small>الصفحة تمشي مع إصبعك<br>خفيف وسريع جداً</small><span class="mtc-tag soft">الأسرع</span></button>
      </div>
      <div class="mtc-try"><i></i>اسحب على أي صفحة صغيرة وجرّبها بنفسك</div>
      <button type="button" class="mtc-cta">ابدأ القراءة بالتقليب الورقي</button>
      <div class="mtc-more">تقدر تغيّرها في أي وقت من <span role="button" tabindex="0" data-a="settings">إعدادات القراءة</span> · أو <span role="button" tabindex="0" data-a="none">بدون حركة</span></div></div>`;
    const cta = bg.querySelector('.mtc-cta');
    const select = v => { pick = v; bg.querySelectorAll('.mtc-opt').forEach(o => o.classList.toggle('on', o.dataset.v === v)); cta.textContent = v === 'curl' ? 'ابدأ القراءة بالتقليب الورقي' : 'ابدأ القراءة بالانزلاق السريع'; try { tactile?.() } catch (e) {} };
    const replay = opt => { opt.querySelectorAll('.mtc-leaf,.mtc-track,.mtc-hand').forEach(el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '' }) };
    bg.querySelectorAll('.mtc-opt').forEach(o => {
      o.onclick = () => { select(o.dataset.v); replay(o) };
      let sx = null; const st = o.querySelector('.mtc-stage');
      st.addEventListener('pointerdown', e => { sx = e.clientX });
      st.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 12) { select(o.dataset.v); replay(o) } sx = null });
    });
    const close = () => { bg.classList.add('out'); setTimeout(() => bg.remove(), 220) };
    const save = v => { localStorage.pageTurnStyle = v; localStorage[KEY] = '1'; if (v !== 'none' && typeof readingPrefs !== 'undefined' && !readingPrefs.motion) { readingPrefs.motion = true; localStorage.readingMotion = '1'; try { applyReadingPrefs() } catch (e) {} } };
    cta.onclick = () => { save(pick); close() };
    bg.querySelector('[data-a=none]').onclick = () => { save('none'); close() };
    bg.querySelector('[data-a=settings]').onclick = () => { save(pick); close(); setTimeout(() => { try { showReadingSettings() } catch (e) {} }, 240) };
    try { uiLocalize(bg) } catch (e) {}
    document.body.append(bg);
  }
  function maybe() {
    if (localStorage[KEY] === '1' || view !== 'reader' || document.querySelector('.mtc-bg')) return;
    if (typeof systemReducedMotion !== 'undefined' && systemReducedMotion.matches) return;
    // One sheet at a time: not over another sheet, the translation guide included, now or when the delay ends
    // (the reader may open one in between); it then waits for a later page.
    const busy = () => !!document.querySelector('.feature-sheet,.tk-ov,.ht2-root,.quran-translation-guide') || document.documentElement.classList.contains('welcome-pending');
    if (busy()) return;
    setTimeout(() => { if (view === 'reader' && localStorage[KEY] !== '1' && !busy()) sheet() }, 700);
  }
  const prev = showPage; showPage = function (...a) { const r = prev.apply(this, a); Promise.resolve(r).then(maybe, () => {}); return r };
  window.showPageTurnChooser = sheet;
})();
