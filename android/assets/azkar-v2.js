'use strict';
/* «الأذكار والأدعية» — a living page: the hero follows the time of day (sun / moon on its arc),
   morning & evening rings, a tap-to-glorify card, and a segmented grid of أذكار / أدعية.
   Only the hub page is redrawn; every category, the reader and the counters stay as they are. */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const ic = n => safe(() => uiIcon(n)) || '';
  // drawn gold category icons (home-layout.js), the line icon when there is none
  const dic = (id, n) => safe(() => hxCatSvg(id, n)) || ic(n);
  const g = id => devotionGroups.find(x => x.id === id);
  const prog = id => safe(() => groupProgress(id)) || { done: 0, total: 0 };
  const has = id => !!g(id) && prog(id).total > 0;
  const AZKAR = ['prayer', 'sleep', 'home', 'purity', 'food', 'clothes', 'adhan', 'weather', 'travel', 'manners', 'tasbih'];
  const DUAS = ['quran', 'sunnah', 'prophets', 'tawba', 'hamm', 'rizq', 'family', 'shifa', 'witr', 'hajj'];
  const TAP = 'morning-tasbih';

  /* ---------- time of day from today's prayer times (falls back to the clock) ---------- */
  function times() {
    const now = Date.now(), d = safe(() => readPrayerData().days.find(x => x.date === khatmaDay())) || safe(() => readPrayerData().days[0]);
    if (d && d.fajr) return { now, ...d };
    const t = new Date(); t.setHours(0, 0, 0, 0); const h = x => t.getTime() + x * 3600000;
    return { now, fajr: h(4.9), sunrise: h(6.3), dhuhr: h(11.8), asr: h(14.9), maghrib: h(17.2), isha: h(18.7) };
  }
  function period() {
    const T = times(), n = T.now;
    if (n >= T.fajr && n < T.dhuhr) return { id: 'morning', T, label: 'وقت أذكار الصباح', sub: 'بعد صلاة الفجر', next: ['الظهر', T.dhuhr], sky: n < T.sunrise ? 'dawn' : 'day' };
    if (n >= T.dhuhr && n < T.asr) return { id: 'prayer', T, label: 'أذكار بعد الصلاة', sub: 'بعد صلاة الظهر', next: ['العصر', T.asr], sky: 'noon' };
    if (n >= T.asr && n < T.isha + 2 * 3600000) return { id: 'evening', T, label: 'وقت أذكار المساء', sub: n < T.maghrib ? 'بعد صلاة العصر' : 'بعد المغرب', next: n < T.maghrib ? ['المغرب', T.maghrib] : ['العشاء', T.isha], sky: n < T.maghrib ? 'dusk' : 'night' };
    return { id: 'sleep', T, label: 'أذكار النوم', sub: 'قبل أن تنام', next: ['الفجر', T.fajr + (n > T.fajr ? 86400000 : 0)], sky: 'night' };
  }
  const left = ms => { ms = Math.max(0, ms); const h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000); return h ? h + ' س ' + m + ' د' : m + ' د'; };
  // sun between sunrise and maghrib, moon through the night
  function orb(P) {
    const { T } = P, n = T.now; let f, moon = false;
    if (n >= T.sunrise && n <= T.maghrib) f = (n - T.sunrise) / (T.maghrib - T.sunrise);
    else { moon = true; const start = n > T.maghrib ? T.maghrib : T.maghrib - 86400000, end = n > T.maghrib ? T.sunrise + 86400000 : T.sunrise; f = (n - start) / (end - start); }
    f = Math.max(.04, Math.min(.96, f));
    return { f, moon, cx: 170 + 130 * Math.cos(Math.PI * f), cy: 88 - 70 * Math.sin(Math.PI * f) };
  }

  // the home screen's living sky: same sun, rays, moon, stars, clouds, rain from today's weather
  const wxKind = () => safe(() => hlWeatherKind()) || 'clear';
  const skyLayer = phase => safe(() => hlWeatherLayer(wxKind(), phase)) || '';
  function phaseNow() { const T = times(); return safe(() => hlSky(T, T.now)) || 'day'; }
  const ink = ph => /night|dawn|dusk/.test(ph) ? 'light' : 'dark';
  function ring(f, r = 30, w = 6, cls = '') {
    const c = 2 * Math.PI * r, s = (r + w) * 2;
    return `<svg class="az2-ring ${cls}" viewBox="0 0 ${s} ${s}"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" class="bg" stroke-width="${w}"/><circle cx="${s / 2}" cy="${s / 2}" r="${r}" class="fg" stroke-width="${w}" style="stroke-dasharray:${c.toFixed(1)};stroke-dashoffset:${c.toFixed(1)}" data-to="${(c * (1 - f)).toFixed(1)}"/></svg>`;
  }

  /* one living card for الصباح / المساء: it opens on the one whose time it is, and a switch inside
     moves the sky between them. Sleep / after-prayer adhkar get a slim row under it at their time. */
  let showMe = null;
  function meNow(P) { return P.id === 'morning' || P.id === 'evening' ? P.id : P.T.now < P.T.asr && P.T.now >= P.T.fajr ? 'morning' : 'evening'; }
  function mePhase(id, T) { const n = T.now; if (id === 'morning') return n >= T.fajr && n < T.sunrise ? 'dawn' : 'day'; return n >= T.maghrib || n < T.fajr ? 'night' : 'dusk'; }
  function heroInner(P, id) {
    const p = prog(id), f = p.total ? p.done / p.total : 0, done = p.total && p.done >= p.total, live = P.id === id;
    const ph = mePhase(id, P.T), title = id === 'morning' ? 'أذكار الصباح' : 'أذكار المساء';
    return { ph, html: `<div class="az2-wx">${skyLayer(ph)}</div>
      <div class="az2-sw" role="group"><i class="az2-sw-pill ${id}"></i><button data-me="morning" aria-pressed="${id === 'morning'}" class="${id === 'morning' ? 'on' : ''}">${ic('sunrise')} الصباح</button><button data-me="evening" aria-pressed="${id === 'evening'}" class="${id === 'evening' ? 'on' : ''}">${ic('moon')} المساء</button></div>
      <div class="az2-hero-in">
        <div class="az2-hero-tx"><span class="az2-kicker">${live ? '<b class="az2-live"></b>الآن · ' : 'وقتها '}${id === 'morning' ? 'بعد صلاة الفجر' : 'بعد صلاة العصر'}</span>
          <h2>${title}</h2>
          <p>${done ? 'أتممتها اليوم، تقبّل الله منك 🤍' : p.done ? 'قرأت ' + p.done + ' من ' + p.total + '، أكمل ما بقي' : p.total + ' ذكرًا · ابدأ ولو بالقليل'}</p>
          <button class="az2-cta" data-go="${id}">${done ? 'راجعها مرة أخرى' : p.done ? 'أكمل الأذكار' : 'ابدأ الآن'} <b>←</b></button></div>
        <div class="az2-hero-ring">${ring(f, 34, 7, 'big')}<b>${Math.round(f * 100)}<small>%</small></b></div>
      </div>
      ${live ? `<div class="az2-next"><span>${ic('clock') || ''}يبقى على ${P.next[0]}</span><b data-next="${P.next[1]}">${left(P.next[1] - P.T.now)}</b></div>` : `<div class="az2-next"><span>${id === 'morning' ? 'تُقرأ في الصباح بعد الفجر' : 'تُقرأ في المساء بعد العصر'}</span><b>${p.done} من ${p.total}</b></div>`}` };
  }
  function hero(P) {
    const id = showMe || meNow(P), h = heroInner(P, id);
    return `<section class="az2-hero sky2-${h.ph} ink-${ink(h.ph)}">${h.html}</section>`;
  }
  function swapHero(P, id) {
    const box = app.querySelector('.az2-hero'); if (!box || showMe === id) return;
    showMe = id; const h = heroInner(P, id);
    const ghost = box.cloneNode(true); ghost.classList.add('az2-ghost'); ghost.removeAttribute('data-go');
    box.className = `az2-hero sky2-${h.ph} ink-${ink(h.ph)}`; box.innerHTML = h.html; box.append(ghost);
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: 'ease-out', fill: 'forwards' }).onfinish = () => ghost.remove();
    box.querySelectorAll('.az2-hero-tx>*').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 120 + i * 50, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    bindHero(P);
    requestAnimationFrame(() => requestAnimationFrame(() => box.querySelectorAll('.az2-ring .fg[data-to]').forEach(c => c.style.strokeDashoffset = c.dataset.to)));
    safe(() => window.AndroidReader?.haptic?.(0));
  }
  function bindHero(P) {
    const box = app.querySelector('.az2-hero'); if (!box) return;
    box.querySelectorAll('[data-me]').forEach(b => b.onclick = e => { e.stopPropagation(); swapHero(P, b.dataset.me); });
    box.querySelectorAll('[data-go]').forEach(b => b.onclick = e => { e.stopPropagation(); duaHome(b.dataset.go); });
    // swipe the card sideways to switch too
    let sx = null; box.onpointerdown = e => { sx = e.clientX; }; box.onpointerup = e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) swapHero(P, dx > 0 ? 'morning' : 'evening'); };
  }
  function ctxRow(P) {
    if (P.id !== 'sleep' && P.id !== 'prayer') return '';
    const g0 = g(P.id); if (!g0) return '';
    const p = prog(P.id), f = p.total ? p.done / p.total : 0;
    return `<button class="az2-ctx" data-go="${P.id}"><span class="az2-ic">${ic(g0.icon)}</span><span><b>${P.label}</b><small>${P.sub} · ${p.done} من ${p.total}</small></span><span class="az2-ctx-bar"><i style="width:${(f * 100).toFixed(1)}%"></i></span><em>${ic('arrow')}</em></button>`;
  }

  function tapCard() {
    const d = safe(() => devotionById[TAP]) || { text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِه', count: 100, reference: '' };
    const st = tapState(), goal = d.count || 100, f = Math.min(1, st.n / goal);
    return `<section class="az2-tap ${st.n >= goal ? 'full' : ''}">
      <div class="az2-tap-tx"><span class="az2-kicker">${ic('beads')} سبّح بلمسة</span><p class="az2-tap-ar">${d.text}</p><small>${d.reference ? d.reference.replace(/[٠-٩]/g, x => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)) : ''} · ${goal} مرة</small>
        <button class="az2-link" data-sebha>المسبحة الكاملة ←</button></div>
      <button class="az2-tap-btn" aria-label="تسبيحة">${ring(f, 44, 6, 'tap')}<b data-n>${st.n}</b><small>من ${goal}</small></button>
    </section>`;
  }
  function tapState() { const s = safe(() => JSON.parse(localStorage.az2Tap || '{}')) || {}; return s.day === khatmaDay() ? s : { day: khatmaDay(), n: 0 }; }

  function grid(kind) {
    if (kind === 'duas') return `<div class="az2-grid duas">${DUAS.filter(has).map((id, i) => `<button style="--i:${i}" data-cat="${id}"><span class="az2-ic">${dic(id, g(id).icon)}</span><b>${g(id).title}</b><small>${prog(id).total} دعاءً</small></button>`).join('')}<button style="--i:11" data-cat="favorites" class="fav"><span class="az2-ic">${dic('favorites', 'heart')}</span><b>المفضلة</b><small>ما حفظته لنفسك</small></button></div>`;
    return `<div class="az2-grid azkar">${AZKAR.filter(has).map((id, i) => `<button style="--i:${i}" data-cat="${id}"><span class="az2-ic">${dic(id, g(id).icon)}</span><b>${g(id).title}</b><small>${prog(id).total}</small></button>`).join('')}</div>`;
  }

  let tab = 'azkar', timer = 0;
  function render() {
    const P = period();
    enterSection('duas', 'n-dua');
    app.innerHTML = `<div class="az2">
      <div class="az2-head"><div><span class="az2-verse">وَاذْكُر رَّبَّكَ كَثِيرًا</span><h1>الأذكار والأدعية</h1></div>
        <button class="az2-round" data-cat="favorites" aria-label="المفضلة">${ic('heart')}</button></div>
      <button class="az2-search" data-search>${ic('search')}<span>ابحث عن ذكر أو دعاء</span><small>${devotions.length} نصًا</small></button>
      ${hero(P)}${ctxRow(P)}${tapCard()}
      <div class="az2-seg" role="group"><i class="az2-seg-pill ${tab}"></i><button data-tab="azkar" aria-pressed="${tab === 'azkar'}" class="${tab === 'azkar' ? 'on' : ''}">${ic('moon')} الأذكار</button><button data-tab="duas" aria-pressed="${tab === 'duas'}" class="${tab === 'duas' ? 'on' : ''}">${ic('duaHands') || ic('heart')} الأدعية</button></div>
      <div class="az2-panel">${grid(tab)}</div>
      <p class="az2-foot">مختارات من القرآن والسنة بمراجعها · تعمل دون إنترنت</p></div>`;
    bind(); safe(() => uiLocalize(app)); safe(revealSection);
    requestAnimationFrame(() => requestAnimationFrame(() => app.querySelectorAll('.az2-ring .fg[data-to]').forEach(c => c.style.strokeDashoffset = c.dataset.to)));
    clearInterval(timer); timer = setInterval(() => { const b = app.querySelector('[data-next]'); if (!b || view !== 'duas') { clearInterval(timer); return; } b.textContent = left(+b.dataset.next - Date.now()); }, 30000);
  }
  function bind() {
    bindHero(period());
    app.querySelectorAll('.az2-ctx[data-go]').forEach(b => b.onclick = e => { e.stopPropagation(); duaHome(b.dataset.go); });
    app.querySelectorAll('[data-cat]').forEach(b => b.onclick = e => { e.stopPropagation(); b.classList.add('press'); setTimeout(() => duaHome(b.dataset.cat), 120); });
    app.querySelector('[data-search]').onclick = () => safe(() => globalSearch('duas'));
    app.querySelector('[data-sebha]').onclick = () => safe(() => sebhaHome());
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
      if (tab === b.dataset.tab) return; tab = b.dataset.tab;
      app.querySelectorAll('[data-tab]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)) });
      app.querySelector('.az2-seg-pill').className = 'az2-seg-pill ' + tab;
      const panel = app.querySelector('.az2-panel'); panel.classList.add('out');
      setTimeout(() => { panel.innerHTML = grid(tab); panel.classList.remove('out'); app.querySelectorAll('.az2-panel [data-cat]').forEach(x => x.onclick = () => duaHome(x.dataset.cat)); }, 160);
      safe(() => window.AndroidReader?.haptic?.(0));
    });
    const tb = app.querySelector('.az2-tap-btn');
    tb.onclick = () => {
      const d = safe(() => devotionById[TAP]) || { count: 100 }, goal = d.count || 100, s = tapState(); s.n++; localStorage.az2Tap = JSON.stringify(s);
      tb.querySelector('[data-n]').textContent = s.n;
      const c = tb.querySelector('.fg'), C = 2 * Math.PI * 44; c.style.strokeDashoffset = (C * (1 - Math.min(1, s.n / goal))).toFixed(1);
      const w = document.createElement('i'); w.className = 'az2-wave'; tb.append(w); setTimeout(() => w.remove(), 700);
      tb.classList.remove('pop'); void tb.offsetWidth; tb.classList.add('pop');
      if (s.n === goal) { app.querySelector('.az2-tap').classList.add('full'); safe(() => window.AndroidReader?.haptic?.(2)); } else safe(() => window.AndroidReader?.haptic?.(0));
    };
  }

  // used by the dhikr deck when you come back: open the right tab and light the tile you came from
  window.az2Return = function (id) {
    tab = DUAS.includes(id) || id === 'favorites' ? 'duas' : 'azkar';
    showMe = id === 'morning' || id === 'evening' ? id : null;
    render();
    const el = (id === 'morning' || id === 'evening' ? app.querySelector('.az2-hero') : null) || app.querySelector(`.az2-ctx[data-go="${id}"]`) || app.querySelector(`.az2-panel [data-cat="${id}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 110) window.scrollTo(0, Math.max(0, scrollY + r.top - innerHeight / 2 + r.height / 2));
    el.classList.add('az2-came'); setTimeout(() => el.classList.remove('az2-came'), 1600);
  };
  const prev = window.duaHome;
  window.duaHome = duaHome = function (group) { if (group && group !== 'me') return prev.apply(this, arguments); showMe = null; render(); };
})();
