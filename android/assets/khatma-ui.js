'use strict';
/* «ختمتي» inside the new reader controls, with honest progress.
   - A page counts for the khatma when you stay on it at least 6 seconds (app in the background
     does not count) and then move forward, the same rule as «وردي». «قرأتها» counts it at once.
   - Going back to review never erases progress; the saved place (position) simply follows you.
   - The controls show the ward's own title, progress and a scrubber limited to the ward's pages.
   - Turning past the ward's last page opens the completion step instead of doing nothing. */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const DWELL = 6000;
  const inSession = () => typeof khatmaReading !== 'undefined' && khatmaReading && view === 'reader';
  const reviewing = () => khatmaReviewIndex !== null;
  const pagesWord = n => n === 1 ? 'صفحة' : n === 2 ? 'صفحتان' : n <= 10 ? n + ' صفحات' : n + ' صفحة';

  /* ---------- data: position follows you, read pages are only ever added ---------- */
  window.khatmaSyncCursor = khatmaSyncCursor = function (p, page = null) {
    const b = khatmaBounds(p, p.wardIndex);
    if (page !== null) p.position = page;
    p.position = Math.max(b.start, Math.min(b.end, p.position));
    const keys = Object.keys(p.read).map(Number);
    p.progressPage = keys.length ? Math.max(...keys) : 0;
    return khatmaSave(p);
  };
  function markRead(pages) {
    const p = khatmaLoad(); if (!p) return [];
    const b = khatmaBounds(p, p.wardIndex), today = khatmaDay(), added = [];
    for (const n of pages) if (n >= b.start && n <= b.end && !p.read[n]) { p.read[n] = today; added.push(n); }
    if (added.length) safe(() => khatmaSyncCursor(p));
    return added;
  }
  function unreadInWard(p) { const b = khatmaBounds(p, p.wardIndex), out = []; for (let n = b.start; n <= b.end; n++) if (!p.read[n]) out.push(n); return out; }
  window.khatmaCountedNow = () => { const p = khatmaLoad(); return !!p && shown().every(n => p.read[n]); };

  /* ---------- dwell timer ---------- */
  const T = { acc: 0, since: 0, shown: [] };
  const shown = () => safe(() => visiblePageNumbers()) || [pageNumber];
  const dwell = () => T.acc + (T.since ? Date.now() - T.since : 0);
  function restart() { T.acc = 0; T.since = document.hidden ? 0 : Date.now(); T.shown = inSession() ? shown() : []; }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (T.since) { T.acc += Date.now() - T.since; T.since = 0; } }
    else if (!T.since) T.since = Date.now();
  });
  const prevShow = window.showPage;
  window.showPage = showPage = function (...args) {
    const was = inSession() && !reviewing(), before = T.shown.slice(), read = was ? dwell() : 0;
    const r = prevShow.apply(this, args);
    Promise.resolve(r).then(() => requestAnimationFrame(() => {
      document.body.classList.toggle('kx-on', inSession());
      if (!inSession()) { T.shown = []; return; }
      const now = shown(), last = before.length ? Math.max(...before) : 0;
      if (was && before.length && Math.min(...now) === last + 1 && read >= DWELL * before.length) {
        const added = markRead(before);
        if (added.length) chip(added.length);
      }
      if (now.join() !== before.join()) restart();
      safe(() => window.rc2Refresh?.());
    }), () => {});
    return r;
  };
  const prevLeave = window.leaveReading;
  window.leaveReading = leaveReading = function (...args) { T.shown = []; document.body.classList.remove('kx-on'); return prevLeave.apply(this, args); };

  /* ---------- the small confirmation ring ---------- */
  function chip(n) {
    const p = khatmaLoad(); if (!p) return;
    const s = khatmaStats(p), goal = Math.max(1, s.target), f = Math.min(1, s.todayCount / goal), c = 75.4, done = s.todayCount >= goal;
    document.querySelectorAll('.wx-chipT').forEach(e => e.remove());
    const el = document.createElement('div'); el.className = 'wx-chipT kx' + (done ? ' done' : ''); el.setAttribute('role', 'status');
    el.innerHTML = '<span class="wx-cr"><svg viewBox="0 0 30 30"><circle class="bg" cx="15" cy="15" r="12"/><circle class="fg" cx="15" cy="15" r="12" style="stroke-dashoffset:' + (c * (1 - Math.min(1, (s.todayCount - n) / goal))).toFixed(1) + '"/></svg><b><bdi dir="ltr">' + (n ? '+' + n : '✓') + '</bdi></b></span><span><b>ورد الختمة ' + s.todayCount + ' / ' + goal + '</b><small>' + (n ? (done ? 'أتممت ورد اليوم 🤍' : 'باقي ' + pagesWord(goal - s.todayCount)) : 'هذه الصفحة محسوبة') + '</small></span>';
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.classList.add('on'); setTimeout(() => { const fg = el.querySelector('.fg'); if (fg) fg.style.strokeDashoffset = (c * (1 - f)).toFixed(1); }, 260); });
    setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 350); }, 2600);
  }
  function countNow() {
    if (!inSession() || reviewing()) return;
    const added = markRead(shown());
    safe(() => window.wardCountNow?.());
    chip(added.length);
    safe(() => window.rc2Refresh?.());
  }

  /* ---------- end of the ward ---------- */
  window.khatmaNextWard = khatmaNextWard = async function () {
    if (reviewing()) { khatmaReviewIndex = null; await openKhatmaReading(); return; }
    const p = khatmaLoad(); if (!p) return;
    const b = khatmaBounds(p, p.wardIndex);
    if (!shown().includes(b.end)) { await showPage(Math.min(b.end, pageNumber + (isSpreadView() ? 2 : 1)), undefined, {remember: false}); return; }
    // the pages on screen now were just read if you stayed on them
    if (dwell() >= DWELL * shown().length) markRead(shown());
    const left = unreadInWard(khatmaLoad());
    if (left.length) { askUnread(left); return; }
    finish();
  };
  function finish() {
    try { const p = khatmaLoad(); khatmaSyncCursor(p, khatmaBounds(p, p.wardIndex).end); } catch (e) { showSmallNotice('تعذر حفظ موضع الختمة، أعد المحاولة'); return; }
    khatmaDailyFinished();
  }
  function askUnread(left) {
    const list = left.length <= 6 ? left.join('، ') : left.slice(0, 5).join('، ') + ' و' + (left.length - 5) + ' أخرى';
    const box = featureSheet('قبل إتمام الورد', 'khatma-unread');
    box.innerHTML = `<div class="kx-unread"><span class="khatma-emblem">${uiIcon('book')}</span><h2>${left.length === 1 ? 'صفحة لم تُحسب بعد' : pagesWord(left.length) + ' لم تُحسب بعد'}</h2>
      <p>الصفحة تُحسب إذا بقيت عليها 6 ثوانٍ ثم قلّبت. ${left.length === 1 ? 'هذه الصفحة' : 'هذه الصفحات'} مرّت بسرعة: <b>${list}</b></p>
      <div class="khatma-finished-actions"><button class="primary" data-k="all">قرأتها كلها، أتمّ الورد ✓</button><button class="action" data-k="go">اذهب إلى صفحة ${left[0]}</button></div></div>`;
    box.querySelector('[data-k="all"]').onclick = () => { closeFeatureSheet(); markRead(left); finish(); };
    box.querySelector('[data-k="go"]').onclick = async () => { closeFeatureSheet(); await showPage(left[0], undefined, {remember: false}); };
  }
  // turning forward on the ward's last page: open the completion step
  let endAt = 0;
  const prevDest = window.bookTurnDestination;
  window.bookTurnDestination = bookTurnDestination = function (delta) {
    const t = prevDest.apply(this, arguments);
    if (!t && delta === 1 && inSession() && !activeSheet && !reviewing() && Date.now() - endAt > 1500) {
      const p = khatmaLoad();
      if (p && shown().includes(khatmaBounds(p, p.wardIndex).end)) { endAt = Date.now(); setTimeout(() => khatmaNextWard(), 120); }
    }
    return t;
  };
  // a calmer completion message when the reader is behind the plan
  const prevFinished = window.khatmaDailyFinished;
  window.khatmaDailyFinished = khatmaDailyFinished = function (...args) {
    const r = prevFinished.apply(this, args);
    const box = document.querySelector('.khatma-finished'), p = khatmaLoad();
    if (box && p) {
      const s = khatmaStats(p), h = box.querySelector('h2');
      if (s.delay && h) { h.textContent = 'أتممت هذا الورد، تقبّل الله منك'; const sm = box.querySelector('small'); if (sm) sm.textContent = 'أنت متأخر ' + s.delay + (s.delay === 1 ? ' يوم' : ' أيام') + ' عن خطتك، والورد التالي يقرّبك منها. ابدأ بالصفحة ' + p.position + '.'; }
      else if (s.todayCount < s.target && h) h.textContent = 'أتممت هذا الورد، تقبّل الله منك';
    }
    return r;
  };

  const prevHome = window.khatmaHome;
  window.khatmaHome = khatmaHome = function (...args) { document.querySelectorAll('.wx-chipT.kx').forEach(e => e.remove()); document.body.classList.remove('kx-on'); return prevHome.apply(this, args); };

  /* ---------- the reader controls in khatma mode ---------- */
  window.rc2Decorate = function (el) {
    if (!inSession()) return;
    const p = khatmaLoad(); if (!p) return;
    const b = khatmaBounds(p), s = khatmaStats(p), rev = reviewing(), vis = shown(), atEnd = vis.includes(b.end);
    el.classList.add('kx');
    const tt = el.querySelector('.rc2-tt small');
    if (tt) tt.innerHTML = `<span class="kx-tag">${rev ? 'مراجعة ورد سابق' : 'مصحف الختمة'}</span><span>ص ${b.start}–${b.end}</span>`;
    const back = el.querySelector('[data-rc="back"]');
    if (back) { back.setAttribute('aria-label', 'العودة إلى ختمتي'); back.onclick = e => { e.stopPropagation(); khatmaHome(); }; }
    const pos = vis[0] - b.start + 1, total = b.end - b.start + 1;
    const bl = el.querySelector('.rc2-bl');
    if (bl) {
      const counted = window.khatmaCountedNow();
      const btn = rev ? `<button type="button" class="rc2-ward kx-act" data-kx="back"><span>موضع وردك محفوظ</span><em>العودة للورد الحالي</em></button>`
        : atEnd ? `<button type="button" class="rc2-ward kx-act" data-kx="end"><span>ورد الختمة <b>${s.todayCount} / ${s.target}</b></span><em>${b.end === 604 ? 'إتمام الختمة ✓' : 'أتممت الورد ✓'}</em></button>`
        : `<button type="button" class="rc2-ward ${counted ? 'on' : ''}" data-kx="count"><span>ورد الختمة <b>${s.todayCount} / ${s.target}</b></span><em>${counted ? '✓ محسوبة' : 'قرأتها ✓'}</em></button>`;
      bl.innerHTML = `<span>صفحة <b>${vis.join('–')}</b> · ${pos} من ${total}</span>${btn}`;
      const k = bl.querySelector('[data-kx]');
      k.onclick = e => { e.stopPropagation(); const a = k.dataset.kx; if (a === 'count') countNow(); else khatmaNextWard(); };
    }
    el.querySelector('.rc2-ticks')?.remove();
    const range = el.querySelector('.rc2-range');
    if (range) {
      range.min = b.start; range.max = b.end; range.value = vis[0];
      range.style.setProperty('--v', (b.end > b.start ? (vis[0] - b.start) / (b.end - b.start) * 100 : 0).toFixed(2) + '%');
      range.setAttribute('aria-label', 'اختيار الصفحة داخل الورد');
      // read pages along the ward, as a thin gold trail under the scrubber
      const trail = document.createElement('div'); trail.className = 'kx-trail';
      for (let n = b.start; n <= b.end; n++) trail.insertAdjacentHTML('beforeend', `<i class="${p.read[n] ? 'r' : ''}"></i>`);
      range.before(trail);
    }
  };
})();

/* Back from «ختمتي» and its setup always returns to the page the khatma was opened from
   (Home, More, the Mushaf hub…), never into the khatma again: finishing the setup opens
   ختمتي from inside the setup, which used to make the setup (and so ختمتي) its own way back. */
(function () {
  let origin = null;
  const inKhatma = () => view === 'khatma' || view === 'khatma-setup' || (view === 'reader' && typeof khatmaReading !== 'undefined' && khatmaReading);
  const keep = () => {
    if (!origin || typeof systemBackParents === 'undefined') return;
    if (view === 'khatma') systemBackParents.set('khatma', origin);
    // a first plan's setup goes back where the user came from; a new plan started from ختمتي goes back to ختمتي
    let has = false; try { has = !!khatmaLoad() } catch (e) {}
    if (view === 'khatma-setup' && !has && (typeof khatmaSetupStep === 'undefined' || khatmaSetupStep === 0)) systemBackParents.set('khatma-setup', origin);
  };
  const wrap = name => {
    const prev = window[name]; if (typeof prev !== 'function') return;
    const w = function (...args) {
      if (!inKhatma() && typeof systemBackRestoring !== 'undefined' && !systemBackRestoring) { try { origin = systemBackRoute() || null } catch (e) { origin = null } }
      const r = prev.apply(this, args); keep(); return r;
    };
    if (prev.navWrapped) w.navWrapped = true;
    window[name] = w;
    try { if (name === 'khatmaHome') khatmaHome = w; else khatmaSetup = w } catch (e) {}
  };
  wrap('khatmaHome'); wrap('khatmaSetup');
})();
