'use strict';
/* «مصحفي» tab pages: the hub, the surah / juz index and the khatma (home and plan step).
   The Mushaf reader itself and the bottom navigation are not touched. Each page function is wrapped,
   so navigation history and every existing action keep working; only the page body is redrawn. */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const icon = n => safe(() => uiIcon(n)) || '';
  const JUZ = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
  const dateFmt = day => safe(() => new Intl.DateTimeFormat('ar-u-nu-latn-ca-gregory', {day: 'numeric', month: 'long', year: 'numeric'}).format(khatmaDate(day))) || day;
  const surahOfPage = p => { const k = safe(() => mushafPages[p].keys[0]) || '1:1', c = +k.split(':')[0]; return {c, v: +k.split(':')[1], ch: chapters[c - 1]}; };
  const juzOfPage = p => { let j = 1; for (let i = 0; i < 30; i++) if (p >= JUZ[i]) j = i + 1; return j; };
  const pagesWord = n => n === 1 ? 'صفحة' : n === 2 ? 'صفحتان' : n <= 10 ? n + ' صفحات' : n + ' صفحة';
  function ring(f, size = 54, w = 6) { const r = size / 2 - w, c = 2 * Math.PI * r; return `<svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="bg" stroke-width="${w}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="fg" stroke-width="${w}" style="stroke-dasharray:${c.toFixed(2)};stroke-dashoffset:${c.toFixed(2)}" data-to="${(c * (1 - f)).toFixed(2)}"/></svg>`; }
  function animate(root) {
    root.querySelectorAll('.mq-in').forEach((e, i) => e.style.setProperty('--i', i));
    requestAnimationFrame(() => requestAnimationFrame(() => root.querySelectorAll('svg .fg[data-to]').forEach(c => { c.style.strokeDashoffset = c.dataset.to; })));
  }
  function plan() { return safe(() => { let p = khatmaLoad(); if (!p) return null; p = safe(() => khatmaSyncCursor(p)) || p; return {p, s: khatmaStats(p)}; }); }
  function streak(p) {
    const days = new Set(Object.values(p.read || {})); let n = 0, d = safe(() => khatmaDay());
    if (!d) return 0; if (!days.has(d)) d = khatmaAddDay(d, -1);
    while (days.has(d)) { n++; d = khatmaAddDay(d, -1); }
    return n;
  }

  /* «تابع القراءة»: a page you can flip through, with a smart line and the juz strip. */
  const pageAyat = p => safe(() => mushafPages[p].keys.slice(0, 7).map(k => { const [c, v] = k.split(':').map(Number); return chapters[c - 1].verses[v - 1].text_uthmani; }).join(' ۝ ')) || '';
  const juzRange = j => [JUZ[j - 1], j < 30 ? JUZ[j] - 1 : 604];
  // Fixed sentences (one per Arabic number form) so every language can translate them exactly.
  function smartLine(p) {
    const h = surahOfPage(p), next = h.c < 114 ? safe(() => chapterPages[h.c + 1]) : 605, sEnd = Math.max(p, (next || 605) - 1);
    const j = juzOfPage(p), [, jEnd] = juzRange(j), left = jEnd - p + 1, mins = Math.round(left * 1.6), sLeft = sEnd - p + 1, name = h.ch.name_arabic;
    if (sLeft <= 1) return `تختم سورة ${name} في هذه الصفحة`;
    if (sLeft === 2) return `باقي صفحتان على ختم سورة ${name}`;
    if (sLeft <= 6) return `باقي ${sLeft} صفحات على ختم سورة ${name}`;
    if (left <= 2) return `أوشكت على إتمام الجزء ${j}`;
    return `باقي ${left} ${left <= 10 ? 'صفحات' : 'صفحة'} على نهاية الجزء · نحو ${mins} ${mins <= 10 ? 'دقائق' : 'دقيقة'}`;
  }
  function stripHTML(p) {
    const [a, b] = juzRange(juzOfPage(p));
    return Array.from({length: b - a + 1}, (_, i) => `<i class="${a + i < p ? 'r' : a + i === p ? 'on' : ''}"></i>`).join('');
  }
  function contFill(card, p, last) {
    const h = surahOfPage(p), here = p === last;
    card.querySelector('.mqc-sheet i').textContent = h.ch.name_arabic;
    card.querySelector('.mqc-sheet b').textContent = pageAyat(p);
    card.querySelector('.mqc-pno').textContent = p;
    card.querySelector('.mqc-k').textContent = `${here ? 'تابع القراءة' : 'اقرأ من هنا'} · الجزء ${juzOfPage(p)}`;
    card.querySelector('.mqc-s').textContent = 'سورة ' + h.ch.name_arabic;
    card.querySelector('.mqc-m').textContent = smartLine(p);
    card.querySelector('.mqc-strip').innerHTML = stripHTML(p);
    card.querySelector('.mqc-go span').textContent = here ? 'أكمل من حيث وقفت' : `افتح صفحة ${p}`;
    card.querySelector('[data-prev]').disabled = p <= Math.max(1, last - 3);
    card.querySelector('[data-next]').disabled = p >= Math.min(604, last + 3);
    card.classList.toggle('moved', !here);
    safe(() => uiLocalize(card));
  }
  function contCard(p) {
    return `<div class="mqc mq-in" role="group" aria-label="تابع القراءة">
      <span class="mqc-orn" aria-hidden="true"></span>
      <div class="mqc-top">
        <div class="mqc-book" data-book aria-hidden="true"><span class="mqc-sheet back"></span><span class="mqc-sheet"><i></i><b></b><em class="mqc-pno"></em></span></div>
        <div class="mqc-tx"><span class="mqc-k"></span><span class="mqc-s"></span><span class="mqc-m"></span>
          <span class="mqc-nav"><button type="button" data-prev aria-label="الصفحة السابقة">${icon('arrow')}</button><small>اسحب الصفحة للتنقل</small><button type="button" data-next aria-label="الصفحة التالية">${icon('arrow')}</button></span></div>
      </div>
      <div class="mqc-strip" aria-hidden="true"></div>
      <button type="button" class="mqc-go"><span></span>${icon('arrow')}</button></div>`;
  }
  function wireCont(card, last) {
    if (!card) return; let p = last;
    const book = card.querySelector('[data-book]'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const to = (n, dir) => { n = Math.max(Math.max(1, last - 3), Math.min(Math.min(604, last + 3), n)); if (n === p) return; p = n; book.classList.remove('fl', 'fr'); void book.offsetWidth; if (!reduce) book.classList.add(dir > 0 ? 'fl' : 'fr'); contFill(card, p, last); safe(() => tactile?.()); };
    const open = () => { if (reduce) return safe(() => showPage(p)); book.classList.add('open'); setTimeout(() => safe(() => showPage(p)), 260); };
    // right-to-left: the next page lies to the left, as in a printed mushaf
    card.querySelector('[data-next]').onclick = () => to(p + 1, 1);
    card.querySelector('[data-prev]').onclick = () => to(p - 1, -1);
    card.querySelector('.mqc-go').onclick = open;
    let sx = null, moved = false;
    book.addEventListener('pointerdown', e => { sx = e.clientX; moved = false; });
    book.addEventListener('pointermove', e => { if (sx === null) return; const dx = e.clientX - sx; if (Math.abs(dx) > 8) moved = true; book.style.setProperty('--tilt', Math.max(-14, Math.min(14, dx / 6)) + 'deg'); });
    const up = e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; book.style.removeProperty('--tilt'); if (Math.abs(dx) > 34) to(p + (dx > 0 ? 1 : -1), dx > 0 ? 1 : -1); else if (!moved) open(); };
    book.addEventListener('pointerup', up); book.addEventListener('pointercancel', () => { sx = null; book.style.removeProperty('--tilt'); });
    contFill(card, p, last);
  }
  /* ------------------------------------------------------------------ hub */
  const prevHub = window.mushafHub;
  window.mushafHub = function (...args) {
    const r = prevHub.apply(this, args);
    const box = app.querySelector('.mushaf-hub'); if (!box) return r;
    const last = safe(() => lastReading()) || {page: 1}, page = Math.min(604, Math.max(1, +last.page || 1)), here = surahOfPage(page), k = plan();
    const ayah = (safe(() => mushafPages[page].keys.slice(0, 6).map(k => { const [c, v] = k.split(':').map(Number); return chapters[c - 1].verses[v - 1].text_uthmani; }).join(' ۝ ')) || '');
    const pct = k ? Math.min(100, Math.floor(k.s.total / 604 * 100)) : 0;
    const ksub = !k ? 'ابدأ خطة تناسبك' : k.s.done ? 'أتممت ختمتك 🤍' : k.s.todayCount >= k.s.target ? 'أتممت ورد اليوم ✓' : 'ورد اليوم ' + pagesWord(k.s.target) + ' · باقي ' + Math.max(0, k.s.target - k.s.todayCount);
    const quick = [[18, 'الكهف'], [36, 'يس'], [67, 'الملك'], [55, 'الرحمن']];
    box.className = 'mushaf-hub mq';
    box.innerHTML = `${contCard(page)}
      <div class="mq-tiles"><button class="mq-tile mq-in" onclick="mushafHubOpen()"><span class="mq-ic">${icon('mushafOpen')}</span><b>المصحف الشريف</b><small>114 سورة · 30 جزءًا</small></button>
        <button class="mq-tile mq-in" onclick="mushafHubKhatma()"><span class="mq-ring">${ring(pct / 100)}<b>${pct}%</b></span><b>ختمتي</b><small>${ksub}</small></button></div>
      <div class="mq-sec mq-in"><h3>سور تُقرأ كثيرًا</h3><span>بلمسة</span></div>
      <div class="mq-quick mq-in">${quick.map(([c, n]) => `<button onclick="mqQuickRead(${c})"><b>${n}</b><span>ص ${safe(() => chapterPages[c]) || ''}</span></button>`).join('')}</div>`;
    wireCont(box.querySelector('.mqc'), page);
    animate(box);
    return r;
  };

  /* «سور تُقرأ كثيرًا» opens the surah without moving «تابع القراءة»: until you leave the reader, its pages are not remembered */
  let quickPending = false, quickOn = false;
  window.mqQuickRead = function (c) { quickPending = true; try { read(c); } finally { quickPending = false; } };
  const prevQuickShow = window.showPage;
  window.showPage = showPage = function (...args) {
    if (quickPending) quickOn = true; else if (view !== 'reader') quickOn = false;
    if (quickOn) args[2] = {...(args[2] || {}), remember: false};
    return prevQuickShow.apply(this, args);
  };
  const prevQuickLeave = window.leaveReading;
  if (typeof prevQuickLeave === 'function') window.leaveReading = leaveReading = function (...a) { quickOn = false; return prevQuickLeave.apply(this, a); };

  /* ---------------------------------------------------------------- index */
  const prevOpen = window.openQuran;
  window.openQuran = function (...args) {
    const r = prevOpen.apply(this, args);
    app.querySelector('.app-segments')?.classList.add('mq-seg');
    const sf = app.querySelector('.search-field'); if (sf) sf.classList.add('mq-search');
    const last = safe(() => lastReading());
    if (sf && last && +last.page > 1 && !app.querySelector('.mq-last')) {
      const p = +last.page, h = surahOfPage(p);
      sf.insertAdjacentHTML('afterend', `<button class="mq-last" data-last>📍 آخر ما قرأت <b>${h.ch.name_arabic} · ص ${p}</b><em>متابعة ←</em></button>`);
      app.querySelector('[data-last]').onclick = () => safe(() => showPage(p));
    }
    return r;
  };
  const prevResults = window.renderQuranResults;
  window.renderQuranResults = function (query) {
    const r = prevResults.apply(this, arguments);
    const el = document.getElementById('quran-results'); if (!el) return r;
    const q = String(query || '').trim(), tab = typeof quranTab === 'string' ? quranTab : 'surahs';
    const lastPage = +(safe(() => lastReading().page) || 0), here = lastPage ? surahOfPage(lastPage).c : 0;
    if (tab === 'juz' && !q) {
      const k = plan(), readSet = new Set(Object.keys(k?.p.read || {}).map(Number)), nowJuz = k ? juzOfPage(k.p.position) : 0;
      el.innerHTML = `<div class="mq-sec"><h3>30 جزءًا</h3><span>${k ? 'اللون يبيّن تقدّم ختمتك' : 'اضغط على الجزء لفتحه'}</span></div><div class="mq-jgrid">` + JUZ.map((start, i) => {
        const end = (JUZ[i + 1] || 605) - 1; let n = 0; for (let x = start; x <= end; x++) if (readSet.has(x)) n++;
        const f = n / (end - start + 1), cls = f >= 1 ? 'done' : (i + 1) === nowJuz ? 'now' : '', key = safe(() => partStart(juzIndex[i])) || '1:1';
        return `<button class="mq-j ${cls}" style="--f:${Math.round(f * 100)}%" data-key="${key}" aria-label="الجزء ${i + 1}"><b>${i + 1}</b><span>${(i + 1) === nowJuz && f < 1 ? 'هنا' : 'جزء'}</span></button>`;
      }).join('') + '</div>';
      el.querySelectorAll('[data-key]').forEach(b => b.onclick = () => { const [c, v] = b.dataset.key.split(':').map(Number); safe(() => read(c, v)); });
      return r;
    }
    // surah rows: rebuilt with an octagon number, the name in Mushaf style, revelation and verse count,
    // and the page and juz; a small juz heading marks where each juz begins (plain list only)
    let prevJuz = 0;
    el.querySelectorAll('.index-row').forEach(row => {
      row.classList.add('mq-row');
      const m = (row.getAttribute('onclick') || '').match(/read\((\d+)(?:,(\d+))?\)/);
      if (tab === 'surahs' && m && row.classList.contains('row')) {
        const c = chapters[+m[1] - 1]; if (!c) return;
        const page = +(safe(() => chapterPages[c.id]) || 1), juz = juzOfPage(page), mk = c.revelation_place === 'makkah';
        row.innerHTML = `<span class="index-number mq-oct"><b>${c.id}</b></span><span class="index-title mq-name"><strong>${c.name_arabic}${c.id === here ? '<span class="mq-tag">هنا</span>' : ''}</strong><small><i class="mq-rv ${mk ? 'mk' : 'md'}">${mk ? 'مكية' : 'مدنية'}</i>${c.verses_count} ${c.verses_count <= 10 && c.verses_count >= 3 ? 'آيات' : 'آية'}</small></span><span class="index-page mq-pg"><b>${page}</b><small>صفحة</small></span>`;
        if (c.id === here) row.classList.add('cur');
        if (!q && juz !== prevJuz) { row.insertAdjacentHTML('beforebegin', `<div class="mq-juzh"><span>الجزء ${juz}</span></div>`); }
        prevJuz = juz;
        return;
      }
      const num = row.querySelector('.index-number');
      if (num) { num.classList.add('mq-oct'); num.innerHTML = '<b>' + toWest(num.textContent) + '</b>'; }
      const pg = row.querySelector('.index-page'); if (pg) { pg.classList.add('mq-pg'); pg.innerHTML = '<b>' + toWest(pg.textContent) + '</b><small>صفحة</small>'; }
      const small = row.querySelector('.index-title small'); if (small) small.textContent = toWest(small.textContent);
    });
    el.querySelectorAll('.list-count').forEach(e => { e.textContent = toWest(e.textContent); });
    return r;
  };
  function toWest(s) { return String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }

  /* --------------------------------------------------------------- khatma */
  const prevKh = window.khatmaHome;
  window.khatmaHome = function (...args) {
    const r = prevKh.apply(this, args);
    const hero = app.querySelector('.khatma-hero'), k = plan(); if (!hero || !k) return r;
    const {p, s} = k, pct = Math.floor(s.total / 604 * 100), pos = Math.min(604, Math.max(1, p.position || 1)), here = surahOfPage(pos), st = streak(p);
    const status = s.done ? '✓ أتممت ختمتك، تقبّل الله منك' : s.delay ? 'متأخر ' + s.delay + (s.delay === 1 ? ' يوم' : ' أيام') + ' عن خطتك' : s.ahead ? '✓ متقدم ' + s.ahead + (s.ahead === 1 ? ' يوم' : ' أيام') + ' عن خطتك' : '✓ تسير وفق خطتك';
    const read = new Set(Object.keys(p.read || {}).map(Number)), nowJuz = juzOfPage(pos);
    let segs = ''; const R = 88, C = 105;
    for (let i = 0; i < 30; i++) {
      const start = JUZ[i], end = (JUZ[i + 1] || 605) - 1; let n = 0; for (let x = start; x <= end; x++) if (read.has(x)) n++;
      const f = n / (end - start + 1), a0 = i / 30 * 2 * Math.PI - Math.PI / 2 + .022, a1 = (i + 1) / 30 * 2 * Math.PI - Math.PI / 2 - .022, am = a0 + (a1 - a0) * f;
      const P = a => [(C + R * Math.cos(a)).toFixed(2), (C + R * Math.sin(a)).toFixed(2)];
      segs += `<path d="M${P(a0)} A${R} ${R} 0 0 1 ${P(a1)}" class="mq-seg-bg"/>`;
      if (f > 0) segs += `<path d="M${P(a0)} A${R} ${R} 0 0 1 ${P(am)}" class="mq-seg-fg" style="--d:${(i * .025).toFixed(3)}s"/>`;
    }
    const todayLeft = Math.max(0, s.target - s.todayCount), tf = s.target ? Math.min(1, s.todayCount / s.target) : 1;
    hero.outerHTML = `<section class="mq-kh mq-in"><span class="mq-st ${s.delay ? 'late' : ''}">${status}</span>
        <div class="mq-big"><svg viewBox="0 0 210 210">${segs}</svg><div class="in"><b>${pct}%</b><span>${s.total} من 604 صفحة</span><em>${s.done ? 'ختمة مباركة' : 'الجزء ' + nowJuz}</em></div></div>
        <p class="mq-note">كل قطعة جزء${s.done ? '' : ' · تختم بإذن الله ' + dateFmt(s.end)}</p></section>
      ${s.done ? '' : `<section class="mq-today mq-in"><div class="t"><b>ورد اليوم</b><span>${s.todayCount} من ${s.target} ${s.target === 1 ? 'صفحة' : 'صفحات'}</span></div><span class="mq-bar"><i style="width:${(tf * 100).toFixed(1)}%"></i></span>
        <p>${todayLeft ? 'تكمل من <b>' + here.ch.name_arabic + '</b> · صفحة ' + pos : 'أتممت ورد اليوم ✓ ويمكنك الزيادة'}</p><button class="mq-gbtn" onclick="openKhatmaReading()">ادخل مصحف الختمة ←</button></section>`}
      <div class="mq-mini mq-in"><div><b>🔥 ${st}</b><span>${st === 1 ? 'يوم' : 'أيام'} متتالية</span></div><div><b>${Math.round(s.rate) || 1}</b><span>صفحة يوميًا</span></div><div><b>${s.done ? '✓' : s.remainingDays}</b><span>${s.done ? 'اكتملت' : 'يومًا متبقيًا'}</span></div></div>`;
    app.querySelector('.khatma-summary')?.remove();
    animate(app);
    return r;
  };

  /* --------------------------------------------- new plan: duration cards */
  const DURS = [[7, 'أسبوع', 'همّة'], [15, '15 يومًا', ''], [30, 'شهر', 'الأكثر اختيارًا'], [40, '40 يومًا', ''], [60, 'شهرين', ''], [0, 'مدة أخرى', '']];
  const prevSetup = window.khatmaSetup;
  window.khatmaSetup = function (step = 0, editing = false) {
    const r = prevSetup.apply(this, arguments);
    const steps = app.querySelector('.khatma-steps');
    if (steps) { const total = editing ? 1 : 3, cur = editing ? 0 : step; steps.classList.add('mq-steps'); steps.innerHTML = Array.from({length: total}, (_, i) => `<i class="${i <= cur ? 'on' : ''}"></i>`).join('') + `<small>${['أهلًا بك', 'الخطة', 'التذكير'][step] || ''}</small>`; }
    if (step === 1) {
      const root = document.getElementById('khatma-setup-content'), presets = root?.querySelector('.khatma-presets'), custom = root?.querySelector('.khatma-custom');
      if (presets && custom) {
        root.querySelector('.khatma-section-title').innerHTML = 'كم تبي تختم؟<small>اختر ما تقدر تداوم عليه، وإن قلّ</small>';
        const d = khatmaDraft, isPreset = d.dailyPages === null && DURS.some(x => x[0] === d.days);
        presets.outerHTML = `<div class="mq-dur">${DURS.map(([n, t, tag]) => `<button data-d="${n}" class="${(n && isPreset && d.days === n) || (!n && !isPreset) ? 'on' : ''}">${tag ? `<em>${tag}</em>` : ''}<b>${t}</b><span>${n ? Math.ceil(604 / n) + ' صفحة يوميًا' + (n === 30 ? ' · جزء' : '') : 'بالأيام أو الأشهر أو الصفحات'}</span></button>`).join('')}</div><section class="mq-plan" aria-live="polite"></section>`;
        custom.classList.toggle('mq-hide', isPreset);
        const kind = document.getElementById('khatma-plan-kind'), input = document.getElementById('khatma-plan-value');
        root.querySelectorAll('.mq-dur [data-d]').forEach(b => b.onclick = () => {
          root.querySelectorAll('.mq-dur [data-d]').forEach(x => x.classList.toggle('on', x === b));
          const n = +b.dataset.d; custom.classList.toggle('mq-hide', !!n);
          if (n) { kind.value = 'days'; input.value = n; }
          safe(() => window.AndroidReader?.haptic?.(0));
          khatmaPlanPreview();
        });
        khatmaPlanPreview();
      }
    }
    return r;
  };
  const prevPreview = window.khatmaPlanPreview;
  window.khatmaPlanPreview = function (...args) {
    const ok = prevPreview.apply(this, args), box = app.querySelector('.mq-plan');
    if (box && ok) {
      const d = khatmaDraft, daily = Math.ceil(d.dailyPages || 604 / d.days), endDay = safe(() => khatmaAddDay(khatmaDay(), d.days - 1));
      const n = Math.min(15, d.days), marks = Array.from({length: n}, (_, i) => { const day = n === 1 ? d.days : Math.round(1 + i * (d.days - 1) / (n - 1)); return `<i class="${i === n - 1 ? 'e' : i === 0 ? 'f' : ''}">${day}</i>`; }).join('');
      box.innerHTML = `<span class="h">خطتك</span><div class="r"><span>وردك اليومي</span><b>${pagesWord(daily)} ≈ ${Math.max(2, Math.round(daily * 1.5))} دقيقة</b></div><div class="r"><span>تختم بإذن الله</span><b>${endDay ? dateFmt(endDay) : ''}</b></div><div class="mq-cal">${marks}</div>`;
    } else if (box) box.innerHTML = '';
    return ok;
  };
})();
