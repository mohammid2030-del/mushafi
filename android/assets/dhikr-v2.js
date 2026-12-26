'use strict';
/* The dhikr deck, made alive: a sky that matches the section (morning / evening / night), a segmented path
   of every dhikr in the section (tap to jump), a counting ring that fills with each tap and a soft wave
   from where your finger touched, a calm check when a dhikr is complete, and a gentle completion card.
   Counting, progress keys, sources, sharing and favourites are the deck's own (dhikr-deck.js). */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const W = n => String(n);
  const sky = g => g === 'morning' ? 'morning' : g === 'evening' ? 'evening' : g === 'sleep' || g === 'witr' ? 'night' : 'paper';
  const kindIcon = d => d.kind === 'quran' ? 'book' : 'scroll';
  const times = n => n + ' ' + (n === 1 || n > 10 ? 'مرة' : 'مرات');
  let tap = null;
  const R = 31, C = 2 * Math.PI * R;

  const CHECK = '<svg viewBox="0 0 24 24" class="dv-ck"><path d="m5 12 4 4L19 6"/></svg>';
  function beads(c, t) {
    if (t === 1) return `<span class="dv-one">المس عند إتمام القراءة</span>`;
    if (t <= 12) return `<span class="dv-beads">${Array.from({ length: t }, (_, i) => `<i class="${i < c ? 'on' : ''}"></i>`).join('')}</span>`;
    return `<span class="dv-line"><i style="width:${(c / t * 100).toFixed(2)}%"></i></span>`;
  }
  function pillMarkup(c, t) {
    const done = c >= t;
    return `<span class="dv-pill${done ? ' done' : ''}${t === 1 ? ' one' : ''}">
      <span class="dv-go">${t > 1 ? `<span class="dv-cn"><b class="dv-odo"><span>${c}</span></b><small>من ${t}</small></span>` : ''}${beads(c, t)}</span>
      <span class="dv-ok">${CHECK}<b>تمّت القراءة</b></span></span>`;
  }
  function updatePill(btn, prev, c, t) {
    const pill = btn.querySelector('.dv-pill'); if (!pill) { btn.innerHTML = pillMarkup(c, t); return; }
    const odo = pill.querySelector('.dv-odo');
    if (odo) { odo.innerHTML = `<span class="out">${prev}</span><span class="in">${c}</span>`; }
    const bs = pill.querySelectorAll('.dv-beads i'); if (bs[c - 1]) bs[c - 1].classList.add('on', 'now');
    const ln = pill.querySelector('.dv-line i'); if (ln) ln.style.width = (c / t * 100).toFixed(2) + '%';
    if (c >= t) setTimeout(() => pill.classList.add('done'), t > 1 ? 180 : 0);
  }

  // التسبيح والاستغفار now opens in the same deck (it used to fall back to the old list page)
  window.dkEligible = dkEligible = function (group) { return !!group && !['all', 'variants', 'me'].includes(group) && devotionItemsForGroup(group).length > 0; };
  // any single dhikr opened from search, suggestions or shortcuts lands in the deck at that dhikr
  const prevOpenDevotion = window.openDevotion;
  window.openDevotion = openDevotion = function (id, group) {
    const item = devotionById[id], g = group === 'favorites' ? 'favorites' : (group && group !== 'all' ? group : item?.groups?.find(x => dkEligible(x)));
    if (item && g && dkEligible(g)) {
      const i = dkItems(g).findIndex(d => d.id === id || (DK_TAHLIL.includes(id) && DK_TAHLIL.includes(d.id)));
      if (i >= 0) { dkMemory[g] = i; dk.group = g; return dhikrDeck(g); }
    }
    return prevOpenDevotion.apply(this, arguments);
  };

  window.dhikrDeck = dhikrDeck = function (group) {
    enterSection('dua-category', 'n-dua');
    const items = dkItems(group);
    let index = dk.group === group && dkMemory[group] != null ? dkMemory[group] : -1;
    dk = { group, items, index: 0, busy: false };
    if (index < 0 || index > items.length) { index = items.findIndex(d => !dkDone(d)); if (index < 0) index = 0; }
    dk.index = index;
    const title = group === 'favorites' ? 'مفضلة الأدعية' : devotionGroupName(group);
    app.innerHTML = `<section class="dk dv sky-${sky(group)}" id="dk">
      <div class="dv-bg" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="dv-head">
        <button class="dv-back" onclick="duaHome()" aria-label="رجوع">${uiIcon('back')}</button>
        <div class="dv-tt"><h1>${esc(title)}</h1><small id="dv-sub"></small></div>
        ${group === 'tasbih' ? `<button class="dv-back dv-sebha" onclick="sebhaHome()" aria-label="المسبحة الإلكترونية">${uiIcon('beads')}</button>` : ''}<span class="dv-pct" id="dv-pct"></span>
      </div>
      <div class="dv-path" id="dv-path" role="tablist" aria-label="الأذكار في هذا القسم"></div>
      <div class="dk-top dv-hidden"><button id="dk-prev"></button><span id="dk-pos"></span><i id="dk-bar"></i><button id="dk-next"></button></div>
      <div class="dk-stack" id="dk-stack"></div>
      ${group === 'prayer' ? '<button class="dk-reset dv-reset" id="dk-prayer-reset">إعادة العدّ لصلاة جديدة</button>' : ''}
    </section>`;
    const reset = document.getElementById('dk-prayer-reset'); if (reset) reset.onclick = () => { resetPrayerSession(); dkMemory.prayer = 0; dkRender(); };
    document.getElementById('dk-stack').addEventListener('pointerdown', e => { tap = { x: e.clientX, y: e.clientY }; }, true);
    dkRender(); dkLocalize(app); revealSection();
    enter();
  };

  /* ---------- coming in: the tile you touched opens into the card ---------- */
  let origin = null, leaving = false;
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest?.('[data-go],[data-cat],.az2-cta,.azkar-category-list button,.az-today button');
    origin = el ? { r: el.getBoundingClientRect(), t: Date.now() } : null;
  }, true);
  const ease = 'cubic-bezier(.2,.85,.2,1)';
  function enter() {
    const root = document.getElementById('dk'); if (!root || !root.animate) return;
    const front = root.querySelector('.dk-card[data-depth="0"]'), backs = root.querySelectorAll('.dk-card:not([data-depth="0"])');
    root.querySelectorAll('.dv-head>*').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 60 + i * 50, easing: ease, fill: 'backwards' }));
    root.querySelectorAll('.dv-path>button').forEach((el, i) => el.animate([{ opacity: 0, transform: 'scaleX(0)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 160 + i * 18, easing: ease, fill: 'backwards' }));
    backs.forEach((el, i) => el.animate([{ opacity: 0, translate: '0 50px' }, { opacity: 1, translate: '0 0' }], { duration: 500, delay: 260 + i * 70, easing: ease, fill: 'backwards' }));
    if (!front) return;
    const kids = [...front.children].filter(x => !x.classList.contains('dv-glow'));
    kids.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(12px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 480, delay: 380 + i * 60, easing: ease, fill: 'backwards' }));
    const o = origin && Date.now() - origin.t < 1500 ? origin.r : null; origin = null;
    if (!o) { front.animate([{ opacity: 0, transform: 'translateY(60px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: ease, fill: 'backwards' }); return; }
    const t = front.getBoundingClientRect(), m = document.createElement('div'); m.className = 'dv-morph'; document.body.append(m);
    front.style.opacity = '0';
    const a = m.animate([
      { left: o.left + 'px', top: o.top + 'px', width: o.width + 'px', height: o.height + 'px', borderRadius: '22px', opacity: .9 },
      { left: t.left + 'px', top: t.top + 'px', width: t.width + 'px', height: t.height + 'px', borderRadius: '30px', opacity: 1 }], { duration: 460, easing: ease, fill: 'forwards' });
    a.onfinish = () => { front.style.opacity = ''; m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).onfinish = () => m.remove(); };
  }

  /* ---------- going back: the deck settles away, then the hub lights the tile you came from ---------- */
  function exit() {
    const root = document.getElementById('dk'); if (!root || !root.animate) return Promise.resolve();
    const all = [];
    const front = root.querySelector('.dk-card[data-depth="0"]');
    if (front) all.push(front.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(40px) scale(.9)' }], { duration: 300, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).finished);
    root.querySelectorAll('.dk-card:not([data-depth="0"])').forEach((el, i) => all.push(el.animate([{ opacity: 1 }, { opacity: 0, translate: '0 70px' }], { duration: 260, delay: i * 40, fill: 'forwards' }).finished));
    root.querySelectorAll('.dv-head,.dv-path').forEach(el => all.push(el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 240, fill: 'forwards' }).finished));
    return Promise.race([Promise.all(all), new Promise(r => setTimeout(r, 420))]);
  }
  const prevHome = window.duaHome;
  window.duaHome = duaHome = function (group) {
    if (!group && view === 'dua-category' && document.getElementById('dk')) {
      if (leaving) return; leaving = true;
      const from = dk.group;
      // the user may have gone elsewhere (Home tab, system back) while the deck settled away: stay there
      exit().then(() => { leaving = false; if (view !== 'dua-category' || !document.getElementById('dk')) return; if (window.az2Return) window.az2Return(from); else prevHome.call(this); });
      return;
    }
    return prevHome.apply(this, arguments);
  };

  window.dkCardMarkup = dkCardMarkup = function (d, i, depth) {
    const saved = duaFavorites().includes(d.id), c = dkCount(d), t = dkTarget(d), done = c >= t, disputed = d.routineEvidence?.disputed;
    const tahlil = DK_TAHLIL.includes(d.id);
    return `<article class="dk-card dv-card${done ? ' is-done' : ''}" data-depth="${depth}" style="--depth:${depth}" ${depth ? 'aria-hidden="true"' : ''}>
      <div class="dv-chips"><span class="dv-kind">${uiIcon(kindIcon(d))}${dkKind(d)}</span>${t > 1 ? `<span class="dv-times">${times(t)}</span>` : ''}</div>
      <h2 class="dk-title dv-title">${tahlil ? 'التهليل' : esc(d.title)}</h2>
      ${tahlil ? `<div class="dk-choice dv-choice" role="group" aria-label="عدد مرات التهليل">${[[0, 'عشر مرات'], [1, 'مائة مرة']].map(([k, tt]) => `<button type="button" data-dk-choice="${k}" class="${DK_TAHLIL[k] === d.id ? 'on' : ''}" aria-pressed="${DK_TAHLIL[k] === d.id}">${tt}</button>`).join('')}</div>` : ''}
      <div class="dk-body"><div class="devotion-text dk-text${d.kind === 'quran' ? ' dhikr-quran' : ''}" data-dk-text="${d.id}" data-base="${dkSize(d)}" lang="ar" dir="rtl" translate="no" style="font-size:${uiTextPx(dkSize(d))}"></div></div>
      <div class="dv-foot">
        <button class="dv-icon" data-dk-share aria-label="مشاركة">${uiIcon('share')}</button>
        <button class="dv-count" data-dk-count aria-label="تأكيد القراءة">${pillMarkup(c, t)}</button>
        <button class="dv-icon${saved ? ' is-saved' : ''}" data-dk-fav aria-label="${saved ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}">${uiIcon('heart')}</button>
      </div>
      <button class="dk-ref dv-ref${disputed ? ' is-disputed' : ''}" data-dk-source>${uiIcon(disputed ? 'info' : 'book')}<span translate="no" dir="rtl">${esc(String(d.reference || '').replace(/[٠-٩]/g, x => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)))}</span>${disputed ? '<em>في تصحيحه خلاف</em>' : ''}</button>
      <div class="dv-glow" aria-hidden="true"></div>
    </article>`;
  };

  window.dkEndMarkup = dkEndMarkup = function (depth) {
    const n = dk.items.length, done = dk.items.filter(dkDone).length, title = dk.group === 'favorites' ? 'مفضلتك' : devotionGroupName(dk.group);
    const f = n ? done / n : 0, r = 54, c = 2 * Math.PI * r;
    return `<article class="dk-card dk-end dv-end" data-depth="${depth}" style="--depth:${depth}" ${depth ? 'aria-hidden="true"' : ''}>
      <div class="dv-end-ring"><svg viewBox="0 0 128 128"><circle cx="64" cy="64" r="${r}" class="bg"/><circle cx="64" cy="64" r="${r}" class="fg" style="stroke-dasharray:${c.toFixed(1)};--off:${(c * (1 - f)).toFixed(1)};stroke-dashoffset:${c.toFixed(1)}"/></svg><span>${f >= 1 ? '✓' : Math.round(f * 100) + '%'}</span></div>
      <h2>${f >= 1 ? 'أتممت ' + esc(title) : 'وصلت إلى نهاية ' + esc(title)}</h2>
      <p class="dv-end-stat">${done} من ${n} · تقبّل الله منك</p>
      <p class="dv-end-ayah">أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ</p><small class="dv-end-src">سورة الرعد · الآية 28</small>
      <div class="dk-end-actions dv-end-actions"><button data-dk-back>العودة للأذكار</button><button class="primary" data-dk-restart>ابدأ من جديد</button></div>
    </article>`;
  };

  function paintPath() {
    const path = document.getElementById('dv-path'); if (!path) return;
    const n = dk.items.length, done = dk.items.filter(dkDone).length;
    path.innerHTML = dk.items.map((d, i) => `<button class="${dkDone(d) ? 'd' : ''}${i === dk.index ? ' c' : ''}" data-i="${i}" aria-label="الذكر ${i + 1}"></button>`).join('');
    path.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (i === dk.index || dk.busy) return; const step = i > dk.index ? 1 : -1; dk.index = i - step; dkGo(step); });
    const sub = document.getElementById('dv-sub'), pct = document.getElementById('dv-pct');
    if (sub) sub.textContent = dk.index < n ? 'الذكر ' + (dk.index + 1) + ' من ' + n : 'اكتمل القسم';
    if (pct) { pct.textContent = done + '/' + n; pct.classList.toggle('full', done === n); }
    const p = document.getElementById('dv-prev'), x = document.getElementById('dv-next');
    if (p) p.disabled = dk.index === 0; if (x) x.disabled = dk.index >= n;
  }
  const prevRender = window.dkRender;
  window.dkRender = dkRender = function (enter = 0) {
    const r = prevRender.call(this, enter);
    paintPath();
    const end = document.querySelector('.dv-end[data-depth="0"] .fg');
    if (end) requestAnimationFrame(() => requestAnimationFrame(() => { end.style.strokeDashoffset = end.style.getPropertyValue('--off'); }));
    return r;
  };

  window.dkCountTap = dkCountTap = function (card) {
    const d = dk.items[dk.index]; if (!d || dkDone(d)) { if (d) dkGo(1); return; }
    const key = devotionProgressKey(d, dk.group), all = readJSON('devotionProgress', {}), t = dkTarget(d);
    all[key] = Math.min(t, Math.max(0, +all[key] || 0) + 1); saveJSON('devotionProgress', all);
    safe(() => tactile());
    const c = all[key], btn = card.querySelector('.dv-count');
    updatePill(btn, c - 1, c, t);
    btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
    // a soft wave from where the finger touched
    if (tap) { const r = card.getBoundingClientRect(), w = document.createElement('i'); w.className = 'dv-wave'; w.style.left = (tap.x - r.left) + 'px'; w.style.top = (tap.y - r.top) + 'px'; card.append(w); setTimeout(() => w.remove(), 900); tap = null; }
    if (c >= t) {
      card.classList.add('is-done', 'dv-complete');
      paintPath();
      setTimeout(() => { if (view === 'dua-category' && dk.items[dk.index] === d) dkGo(1); }, 900);
    }
  };

  const prevGo = window.dkGo;
  window.dkGo = dkGo = function (step) { tap = null; return prevGo.apply(this, arguments); };
})();
