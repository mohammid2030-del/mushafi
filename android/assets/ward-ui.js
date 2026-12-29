'use strict';
/* «وردي اليومي» — page, reading session inside the Mushaf, goal sheet, history, celebration.
   Data stays in wardData (goal, pages, days) so the khatma estimate, home, tasks and cloud
   backup keep working unchanged. Western digits throughout (the Mushaf page itself excepted). */
(function () {
  const JUZ = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
  const GOALS = [[2, 'صفحتان'], [5, 'صفحات'], [10, 'نصف جزء'], [20, 'جزء'], [30, 'جزء ونصف']];
  const WD = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  const WDF = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const muted = () => !!(safe(() => readJSON('tkSettings', {})) || {}).mute;
  const sound = (n, v) => { if (!muted()) safe(() => lvSound(n, v)); };
  const pad = n => String(n).padStart(2, '0');
  const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const daysAgo = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  const pagesWord = n => n === 1 ? 'صفحة' : n === 2 ? 'صفحتان' : n <= 10 ? n + ' صفحات' : n + ' صفحة';
  const surahOf = p => safe(() => chapters[+mushafPages[p].keys[0].split(':')[0] - 1].name_arabic) || '';
  const icon = n => safe(() => uiIcon(n)) || '';
  const wxDraw = n => (typeof hxSvg === 'function' && safe(() => hxSvg(n))) || icon(n);

  /* ------------------------------------------------------------------ data */
  const X = {
    get() { return Object.assign({last: 0, celebrated: ''}, safe(() => readJSON('wardX', {})) || {}); },
    set(p) { saveJSON('wardX', Object.assign(X.get(), p)); },
  };
  function dayCount(w, key) { return Array.isArray(w.days[key]) ? new Set(w.days[key]).size : 0; }
  function streaks(w) {
    // a day counts when at least one page was confirmed; today may still be on its way
    let cur = 0, k = dayCount(w, keyOf(daysAgo(0))) ? 0 : 1;
    while (dayCount(w, keyOf(daysAgo(k)))) { cur++; k++; }
    const keys = Object.keys(w.days).filter(d => dayCount(w, d)).sort();
    let best = 0, run = 0, prev = null;
    for (const d of keys) { const t = new Date(d + 'T12:00:00'); run = prev && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
    return {cur, best: Math.max(best, cur)};
  }
  // «وردي» has its own place, apart from «تابع القراءة» and «ختمتي»: the page the last session stopped on
  function nextPage() {
    const x = X.get(), at = x.at, last = x.last;
    if (Number.isInteger(at) && at >= 1 && at <= 604) return at;
    if (Number.isInteger(last) && last >= 1 && last <= 604) return last === 604 ? 1 : last + 1;
    return 1;
  }
  function info() {
    const w = wardData(), s = wardStats(), st = streaks(w), remaining = Math.max(0, 604 - s.total);
    return {w, today: s.today, goal: s.goal, total: s.total, days: s.days, remaining, streak: st.cur, best: st.best, avg: s.days ? Math.round(s.total / s.days * 10) / 10 : 0};
  }
  // counts one confirmed page quietly (the session shows its own feedback)
  function countPage(p) {
    p = +p; if (!Number.isInteger(p) || p < 1 || p > 604) return false;
    const w = wardData(), key = localDay(), before = Array.isArray(w.days[key]) ? w.days[key] : [];
    if (before.includes(p)) return false;
    w.days[key] = [...before, p]; if (!w.pages.includes(p)) w.pages.push(p);
    saveJSON('wardData', w); X.set({last: p}); safe(() => tactile(1));
    rollKhatma();
    return true;
  }
  // all 604 pages read: record the khatma and start the next one (the daily log is kept)
  function rollKhatma() {
    const w = wardData(); if (new Set(w.pages).size < 604) return false;
    const x = X.get(), list = Array.isArray(x.khatmas) ? x.khatmas : [];
    list.push(localDay()); X.set({khatmas: list});
    w.pages = []; saveJSON('wardData', w);
    setTimeout(() => khatmaDone(list.length), 700);
    return true;
  }
  const khatmaCount = () => (Array.isArray(X.get().khatmas) ? X.get().khatmas.length : 0);
  const countedToday = p => (wardData().days[localDay()] || []).includes(+p);
  if (typeof recordWardPage === 'function') { const prevRecord = recordWardPage; window.recordWardPage = recordWardPage = function (...a) { const r = prevRecord.apply(this, a); rollKhatma(); return r } }

  /* ------------------------------------------------------------------ page */
  function ring(today, goal, size) {
    const r = size / 2 - 10, c = 2 * Math.PI * r, f = Math.min(1, goal ? today / goal : 0);
    return '<svg viewBox="0 0 ' + size + ' ' + size + '"><defs><linearGradient id="wxg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3b4"/><stop offset="1" stop-color="#b8893e"/></linearGradient></defs>' +
      '<circle class="bg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '"/><circle class="fg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" style="stroke-dasharray:' + c.toFixed(2) + ';stroke-dashoffset:' + c.toFixed(2) + '" data-to="' + (c * (1 - f)).toFixed(2) + '"/></svg>';
  }
  function head(title, sub, back, extra = '') {
    return '<div class="wx-head"><button class="wx-ib" data-back aria-label="رجوع">' + icon('back') + '</button><div class="wx-ht"><h1>' + title + '</h1><small>' + sub + '</small></div>' + extra + '</div>';
  }
  window.wardHome = function () {
    enterSection('ward', 'n-home');
    const d = info(), left = Math.max(0, d.goal - d.today), np = nextPage(), done = d.today >= d.goal;
    // the calendar week as people say it here: Saturday on the right through Friday on the left
    const back = (new Date().getDay() + 1) % 7; // days since Saturday
    const week = Array.from({length: 7}, (_, i) => {
      const off = back - i, day = daysAgo(off), future = off < 0, n = future ? 0 : dayCount(d.w, keyOf(day)), pc = Math.min(100, n / d.goal * 100), full = n >= d.goal, now = off === 0;
      return '<div class="wx-d' + (full ? ' full' : '') + (now ? ' now' : '') + (future ? ' later' : '') + '"><i style="--p:' + pc + '"><b>' + (full ? '✓' : future ? '' : n) + '</b></i><span>' + WDF[day.getDay()] + '</span>' + (now ? '<em class="wx-today">اليوم</em>' : '') + '</div>';
    }).join('');
    const weekDone = Array.from({length: back + 1}, (_, i) => dayCount(d.w, keyOf(daysAgo(i))) >= d.goal).filter(Boolean).length;
    const read = new Set(d.w.pages);
    const juz = JUZ.map((start, i) => { const end = (JUZ[i + 1] || 605) - 1; let n = 0; for (let p = start; p <= end; p++) if (read.has(p)) n++; const f = n / (end - start + 1); return '<i class="' + (f >= 1 ? 'f' : f > 0 ? 'h' : '') + '" style="--f:' + Math.round(f * 100) + '%" title="الجزء ' + (i + 1) + '"></i>'; }).join('');
    app.innerHTML = '<div class="wx">' + head('وردي اليومي', 'هدفك اليوم ' + pagesWord(d.goal), 'home', '<button class="wx-ib" data-log aria-label="سجل الورد">' + wxDraw('chart') + '</button><button class="wx-ib" data-goal aria-label="الهدف">' + wxDraw('settings') + '</button>') +
      '<section class="wx-hero">' + (d.streak === 1 ? '<span class="wx-chip">🔥 أول يوم في سلسلتك</span>' : d.streak ? '<span class="wx-chip">🔥 ' + d.streak + (d.streak === 2 ? ' يومان متتاليان' : d.streak <= 10 ? ' أيام متتالية' : ' يومًا متتاليًا') + '</span>' : '<span class="wx-chip">✨ ابدأ سلسلتك اليوم</span>') +
      '<div class="wx-ring">' + ring(d.today, d.goal, 200) + '<div class="in"><b><span data-count="' + d.today + '">0</span><em> / ' + d.goal + '</em></b><small>' + (done ? 'أتممت ورد اليوم ✓' : 'صفحات اليوم') + '</small></div></div>' +
      '<p class="wx-left">' + (done ? 'ما شاء الله، وصلت هدفك اليوم 🤍' : 'باقي <b>' + pagesWord(left) + '</b> · قرابة ' + Math.max(1, left * 2) + ' دقائق') + '</p>' +
      '<button class="wx-btn" data-go>' + (done ? 'زد من وردك' : d.today ? 'كمّل وردك' : 'ابدأ وردك') + ' ←<small>' + surahOf(np) + ' · ص ' + np + '</small></button></section>' +
      '<div class="wx-sec"><h3>هذا الأسبوع</h3><span>' + weekDone + ' من 7 أيام</span></div><div class="wx-week">' + week + '</div>' +
      '<div class="wx-sec"><h3>' + (khatmaCount() ? 'طريقك للختمة ' + (khatmaCount() + 1) : 'طريقك للختمة') + '</h3><span>كل مربع جزء</span></div><div class="wx-card"><div class="wx-khr"><span><b>' + d.total + '</b> من 604 صفحة</span><span>' + '<bdi dir="ltr">' + Math.floor(d.total / 6.04) + '%</bdi>' + (d.remaining ? ' · تختم بعد ' + Math.ceil(d.remaining / d.goal) + ' يوم' : ' · ختمت ✓') + '</span></div><div class="wx-juz">' + juz + '</div></div>' +
      '<div class="wx-stats"><div><b>' + d.days + '</b><span>يوم قراءة</span></div><div><b>' + d.best + '</b><span>أطول سلسلة</span></div><div><b>' + d.avg + '</b><span>معدل يومي</span></div><div><b>' + khatmaCount() + '</b><span>' + (khatmaCount() === 1 ? 'ختمة' : 'ختمات') + '</span></div></div>' +
      '<p class="wx-note">أي صفحة تقرأها في المصحف تنحسب لك تلقائيًا إذا بقيت عليها ' + DWELL_S + ' ثوانٍ على الأقل ثم قلّبت للتالية، والتقليب السريع لا يُحسب. وتقدر تحسبها فورًا بزر «قرأتها ✓».</p></div>';
    const root = app.querySelector('.wx');
    root.querySelector('[data-back]').onclick = () => home();
    root.querySelector('[data-go]').onclick = () => startSession();
    root.querySelector('[data-goal]').onclick = () => openGoal();
    root.querySelector('[data-log]').onclick = () => wardLog();
    reveal(root);
  };
  function reveal(root) {
    root.querySelectorAll('.wx-hero,.wx-sec,.wx-week,.wx-card,.wx-stats,.wx-cal,.wx-best,.wx-list,.wx-note').forEach((e, i) => { e.style.setProperty('--i', i); e.classList.add('wx-in'); });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.querySelectorAll('.wx-ring .fg').forEach(c => { c.style.strokeDashoffset = c.dataset.to; });
      root.querySelectorAll('[data-count]').forEach(el => { const to = +el.dataset.count, t0 = performance.now(); if (!to) { el.textContent = '0'; return; } const f = t => { const k = Math.min(1, (t - t0) / 900); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    }));
  }

  /* --------------------------------------------------------------- history */
  let logMonth = null;
  window.wardLog = function () {
    enterSection('ward-log', 'n-home');
    const w = wardData(), goal = wardData().goal, now = new Date();
    if (!logMonth) logMonth = {y: now.getFullYear(), m: now.getMonth()};
    const {y, m} = logMonth, first = new Date(y, m, 1, 12), dim = new Date(y, m + 1, 0).getDate(), lead = (first.getDay() + 1) % 7; // week starts Saturday
    let cells = (w => [w[6], ...w.slice(0, 6)])(uiWeekdayInitials()).map(x => '<u translate="no">' + x + '</u>').join('') + '<i class="sp"></i>'.repeat(lead), active = 0, pages = 0;
    const today = localDay();
    for (let day = 1; day <= dim; day++) {
      const k = y + '-' + pad(m + 1) + '-' + pad(day), n = dayCount(w, k); if (n) { active++; pages += n; }
      const lv = !n ? '' : n >= goal ? 'l3' : n >= goal / 2 ? 'l2' : 'l1';
      cells += '<i class="' + lv + (k === today ? ' t' : '') + '">' + day + '</i>';
    }
    const recent = Object.keys(w.days).filter(k => dayCount(w, k)).sort().reverse().slice(0, 7).map(k => {
      const ps = [...new Set(w.days[k])].sort((a, b) => a - b), label = k === today ? 'اليوم' : k === keyOf(daysAgo(1)) ? 'أمس' : WD[new Date(k + 'T12:00:00').getDay()] + ' ' + (+k.slice(8)) + '/' + (+k.slice(5, 7));
      const range = ps.length > 1 ? '<bdi dir="ltr">' + ps[0] + '–' + ps[ps.length - 1] + '</bdi>' : ps[0];
      return '<button class="wx-row" data-page="' + ps[ps.length - 1] + '"><span class="t">' + surahOf(ps[0]) + ' · ص ' + range + '</span><span class="m">' + pagesWord(ps.length) + ' · ' + label + '</span></button>';
    }).join('');
    const isNow = y === now.getFullYear() && m === now.getMonth(), st = streaks(w);
    app.innerHTML = '<div class="wx">' + head('سجل وردي', 'كل يوم قرأت فيه', 'ward') +
      '<div class="wx-sec"><h3><button class="wx-mn" data-m="1" aria-label="الشهر السابق">‹</button> ' + MONTHS[m] + ' ' + y + ' <button class="wx-mn" data-m="-1" aria-label="الشهر التالي"' + (isNow ? ' disabled' : '') + '>›</button></h3><span>' + active + ' يوم من ' + dim + '</span></div>' +
      '<div class="wx-cal"><div class="wx-grid">' + cells + '</div><div class="wx-leg">أقل<i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i>أكملت الهدف</div></div>' +
      '<div class="wx-best"><div><b>' + pages + '</b><span>صفحة هذا الشهر</span></div><div><b>🔥 ' + st.best + '</b><span>أطول سلسلة</span></div></div>' +
      (recent ? '<div class="wx-sec"><h3>آخر ما قرأت</h3><span>اضغط للانتقال</span></div><div class="wx-list">' + recent + '</div>' : '<p class="wx-note">لم تسجّل قراءة بعد — ابدأ وردك من الصفحة السابقة.</p>') + '</div>';
    const root = app.querySelector('.wx');
    root.querySelector('[data-back]').onclick = () => { logMonth = null; wardHome(); };
    root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const k = logMonth.y * 12 + logMonth.m - +b.dataset.m; logMonth = {y: Math.floor(k / 12), m: k % 12}; sound('chip', .4); wardLog(); });
    root.querySelectorAll('[data-page]').forEach(b => b.onclick = () => showPage(+b.dataset.page));
    reveal(root);
  };

  /* ------------------------------------------------------------- goal sheet */
  let sheet = null;
  function closeGoal() { if (!sheet) return; const s = sheet; sheet = null; s.classList.remove('up'); setTimeout(() => s.remove(), 380); }
  async function openGoal() {
    if (sheet) return;
    const w = wardData(), total = w.pages.length, rem = Math.max(1, 604 - total), tk = safe(() => readJSON('tkSettings', {})) || {}, inTasks = !tk.on || tk.on.ward !== false;
    let goal = w.goal, tasksOn = inTasks;
    sheet = document.createElement('div'); sheet.className = 'wx-wrap';
    sheet.innerHTML = '<div class="wx-sheet" role="dialog" aria-modal="true"><div class="wx-grip"></div><h2>كم صفحة كل يوم؟</h2><p>ابدأ بالقليل الدائم، وتقدر تغيّره متى ما تبي</p>' +
      '<div class="wx-goals">' + GOALS.map(([n, l]) => '<button class="wx-g' + (n === goal ? ' on' : '') + '" data-n="' + n + '"><b>' + n + '</b><span>' + l + '</span></button>').join('') + '</div>' +
      '<div class="wx-est"><div><b data-min></b><span>وقتك اليومي تقريبًا</span></div><div><b data-days></b><span>تختم المصحف</span></div></div>' +
      '<button class="wx-tg" data-tasks><span>📌 يظهر في مهام اليوم</span><i class="wx-sw' + (tasksOn ? '' : ' off') + '"></i></button>' +
      '<button class="wx-btn" data-save>حفظ الهدف ✓</button></div>';
    document.body.appendChild(sheet);
    const upd = () => { sheet.querySelector('[data-min]').textContent = goal * 2 + ' دقيقة'; sheet.querySelector('[data-days]').textContent = Math.ceil(rem / goal) + ' يوم'; };
    upd();
    sheet.addEventListener('click', e => { if (e.target === sheet) closeGoal(); });
    sheet.querySelectorAll('.wx-g').forEach(b => b.onclick = () => { goal = +b.dataset.n; sheet.querySelectorAll('.wx-g').forEach(x => x.classList.toggle('on', x === b)); upd(); sound('pop', .4); safe(() => tactile()); });
    sheet.querySelector('[data-tasks]').onclick = e => { tasksOn = !tasksOn; e.currentTarget.querySelector('.wx-sw').classList.toggle('off', !tasksOn); sound('pop', .4); };
    sheet.querySelector('[data-save]').onclick = () => {
      const cur = wardData(); cur.goal = goal; saveJSON('wardData', cur);
      const t = safe(() => readJSON('tkSettings', {})) || {}; t.on = Object.assign({}, t.on || {}, {ward: tasksOn});
      if (Object.values(Object.assign({am: true, sebha: true, ward: true, ch: true, pm: true, kahf: false}, t.on)).some(Boolean)) saveJSON('tkSettings', t);
      sound('lock', .5); closeGoal(); if (view === 'ward') wardHome(); safe(() => window.tkHomeHook && view === 'home' && tkHomeHook());
    };
    await frame(); sheet.classList.add('up');
  }

  /* -------------------------------------------------- session inside the Mushaf */
  const S = {on: false, timer: 0, el: null, acc: 0, since: 0};
  function startSession() {
    S.on = true; sound('pop', .5);
    showPage(nextPage()); pageStart();
    setTimeout(() => showPill(), 450);
  }
  function endSession() { S.on = false; clearTimeout(S.timer); S.el?.remove(); S.el = null; }
  function pillEl() {
    if (S.el && S.el.isConnected) return S.el;
    const el = document.createElement('div'); el.className = 'wx-pill'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'وردك اليوم');
    el.innerHTML = '<div class="wx-mr"><svg viewBox="0 0 50 50"><circle class="bg" cx="25" cy="25" r="21"/><circle class="fg" cx="25" cy="25" r="21"/></svg><b></b></div><div class="wx-pt"><b>وردك اليوم</b><small></small></div><button class="wx-done" data-done></button><button class="wx-x" data-end aria-label="إنهاء جلسة الورد">✕</button>';
    el.querySelector('[data-done]').onclick = e => { e.stopPropagation(); confirmRead(); };
    el.querySelector('[data-end]').onclick = e => { e.stopPropagation(); endSession(); };
    ['click', 'touchstart', 'pointerdown'].forEach(t => el.addEventListener(t, e => e.stopPropagation(), {passive: true}));
    document.body.appendChild(el); S.el = el; return el;
  }
  function paintPill() {
    const el = pillEl(), d = info(), p = pageNumber, counted = countedToday(p), f = Math.min(1, d.today / d.goal), c = 131.95;
    el.querySelector('.wx-mr .fg').style.strokeDashoffset = (c * (1 - f)).toFixed(2);
    el.querySelector('.wx-mr b').textContent = d.today + '/' + d.goal;
    el.querySelector('.wx-pt small').textContent = 'ص ' + p + (counted ? ' · محسوبة اليوم' : ' · اقرأها ثم اقلب');
    const b = el.querySelector('[data-done]'); b.textContent = counted ? 'التالية ←' : 'قرأتها ✓'; b.classList.toggle('soft', counted);
    el.classList.toggle('lift', !!document.querySelector('.reader-controls:not(.hidden) .reader-bottom, .reader-bottom:not(.hidden)') && safe(() => controlsVisible));
  }
  // visible for three seconds of reading, then out of the way; a touch on the page brings it back
  const barUp = () => !!safe(() => controlsVisible) && typeof window.rc2Refresh === 'function';
  function showPill(ms = 3000) {
    if (!S.on || view !== 'reader') return;
    // while the reader bar is up it carries its own «وردي · قرأتها» button: the pill would sit on the bar's
    // buttons and repeat it, so it waits until the bar is hidden
    if (barUp()) { clearTimeout(S.timer); S.el?.classList.remove('on'); return; }
    paintPill(); const el = S.el;
    requestAnimationFrame(() => el.classList.add('on'));
    clearTimeout(S.timer); S.timer = setTimeout(() => el.classList.remove('on'), ms);
  }
  async function confirmRead() {
    const p = pageNumber;
    if (!shownPages().every(countedToday)) {
      const before = wardStats().today;
      if (shownPages().filter(x => !countedToday(x)).map(countPage).some(Boolean)) {
        sound('tick', .5); burst('+1');
        const now = wardStats();
        toast('✓ حُسبت ص ' + p, now.today >= now.goal ? 'وصلت هدفك اليوم 🎉' : 'باقي ' + pagesWord(now.goal - now.today));
        if (before < now.goal && now.today >= now.goal && X.get().celebrated !== localDay()) { paintPill(); await sleep(650); celebrate(); return; }
      }
    }
    if (p < 604) { await sleep(220); turnPage(1); } else toast('وصلت آخر المصحف 🤍', 'تقبّل الله منك');
    setTimeout(() => showPill(), 120);
  }
  function burst(t) { if (!S.el) return; const b = document.createElement('i'); b.className = 'wx-plus'; b.textContent = t; S.el.appendChild(b); setTimeout(() => b.remove(), 900); }
  function toast(a, b) {
    document.querySelector('.wx-toast')?.remove();
    const t = document.createElement('div'); t.className = 'wx-toast'; t.innerHTML = '<b>' + a + '</b>' + (b ? ' · <em>' + b + '</em>' : '');
    document.body.appendChild(t); requestAnimationFrame(() => t.classList.add('on'));
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, 1900);
  }

  /* ----------------------------------------------------------- celebration */
  async function celebrate() {
    if (document.getElementById('wx-all')) return;
    X.set({celebrated: localDay()});
    const d = info(), n = Math.min(d.streak, 7);
    const flames = Array.from({length: 7}, (_, i) => i < n - 1 ? '<i class="on">🔥</i>' : i === n - 1 ? '<i class="on now">' + d.streak + '</i>' : '<i></i>').join('');
    const a = document.createElement('div'); a.className = 'wx-all'; a.id = 'wx-all';
    a.innerHTML = '<div class="wx-big"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="86" class="bg"/><circle cx="100" cy="100" r="86" class="fg"/></svg><span>📖</span><div class="wx-rays">' + Array.from({length: 12}, (_, i) => '<i style="--r:' + i * 30 + 'deg"></i>').join('') + '</div></div>' +
      '<h2>أتممت وردك اليوم ✨</h2><p>' + pagesWord(d.today) + ' · ما شاء الله تبارك الله</p><div class="wx-fl">' + flames + '</div><p class="wx-sl">' + d.streak + (d.streak === 1 ? ' يوم' : d.streak <= 10 ? ' أيام' : ' يومًا') + ' متتالية</p>' +
      '<div class="wx-q">«أحبُّ الأعمال إلى الله أدومها وإن قلّ»<small>متفق عليه</small></div>' +
      '<div class="wx-act"><button data-close>متابعة القراءة</button><button class="p" data-share>شارك إنجازك ✨</button></div>';
    document.body.appendChild(a);
    a.querySelector('[data-close]').onclick = closeCelebration;
    a.querySelector('[data-share]').onclick = () => { const txt = 'أتممت وردي اليومي في تطبيق مصحفي 📖 🔥 ' + d.streak + ' ' + (d.streak <= 10 ? 'أيام' : 'يومًا') + ' متتالية\nhttps://mushafiapp.com'; safe(() => typeof liveShareText === 'function' ? liveShareText(txt) : navigator.share && navigator.share({text: txt})); };
    await frame(); a.classList.add('on'); sound('total', .7);
    await sleep(700); sound('confetti', .6); safe(() => lvConfetti());
  }
  function closeCelebration() { const a = document.getElementById('wx-all'); if (!a) return; a.classList.remove('on'); setTimeout(() => a.remove(), 350); setTimeout(() => showPill(), 380); }

  /* ------------------------------------------------------------- wiring */
  const origEnter = window.enterSection;
  window.enterSection = function (name, ...rest) {
    if (sheet) closeGoal();
    if (name !== 'ward-log') logMonth = name === 'ward' ? logMonth : null;
    endSession();
    return origEnter.call(this, name, ...rest);
  };
  /* Smart counting: inside a ward session, moving forward to the next page counts the page
     you just left as read, the same as pressing «قرأتها». */
  /* Smart counting inside a ward session only (ordinary Mushaf reading, «ختمتي» and the quick surahs are
     separate and never count here): a page counts when you stay on it at least DWELL_S seconds
     (time with the app in the background does not count) and then move forward to the next page.
     On a two-page spread both pages count. Flipping quickly to find a place counts nothing. */
  const DWELL_S = 6, DWELL = DWELL_S * 1000;
  const dwell = () => S.acc + (S.since ? Date.now() - S.since : 0);
  const shownPages = () => safe(() => visiblePageNumbers()) || [pageNumber];
  function pageStart() { S.acc = 0; S.since = document.hidden ? 0 : Date.now(); S.shown = view === 'reader' ? shownPages() : [] }
  const origShow = window.showPage;
  window.showPage = function (...args) {
    // «وردي» keeps its own place: pages opened in a ward session never move «تابع القراءة»
    if (S.on) args[2] = {...(args[2] || {}), remember: false};
    const wasReader = view === 'reader', inWard = S.on, shown = (S.shown || []).slice(), read = wasReader ? dwell() : 0;
    const r = origShow.apply(this, args);
    const after = () => {
      if (view === 'reader') {
        const now = shownPages(), last = shown.length ? Math.max(...shown) : 0;
        const forward = wasReader && shown.length && Math.min(...now) === last + 1;
        if (forward && inWard && S.on && read >= DWELL * shown.length) autoCount(shown.filter(p => !countedToday(p)));
        if (now.join() !== shown.join()) pageStart();
        if (S.on && Number.isInteger(pageNumber)) X.set({at: pageNumber});
        if (S.on && S.el?.classList.contains('on')) paintPill();
      } else { S.shown = []; if (S.on) endSession() }
    };
    Promise.resolve(r).then(() => requestAnimationFrame(after), () => {});
    return r;
  };
  async function autoCount(pages) {
    if (!pages.length) return;
    const before = wardStats().today;
    const done = pages.filter(p => countPage(p));
    if (!done.length) return;
    const now = wardStats();
    sound('tick', .4);
    if (S.on) { toast('✓ حُسبت ' + (done.length > 1 ? 'ص ' + done.join(' و ') : 'ص ' + done[0]) + ' تلقائيًا', now.today >= now.goal ? 'وصلت هدفك اليوم 🎉' : 'باقي ' + pagesWord(now.goal - now.today)); setTimeout(() => { showPill(); burst('+' + done.length); }, 180) }
    else chip(done.length, now);
    if (before < now.goal && now.today >= now.goal && X.get().celebrated !== localDay()) { await sleep(900); if (view === 'reader') celebrate(); }
  }
  // the quiet confirmation outside a session: a small gold ring that fills, then leaves
  function chip(n, now) {
    document.querySelector('.wx-chipT')?.remove();
    const f = Math.min(1, now.today / now.goal), c = 75.4, done = now.today >= now.goal;
    const el = document.createElement('div'); el.className = 'wx-chipT' + (done ? ' done' : ''); el.setAttribute('role', 'status');
    el.innerHTML = '<span class="wx-cr"><svg viewBox="0 0 30 30"><circle class="bg" cx="15" cy="15" r="12"/><circle class="fg" cx="15" cy="15" r="12" style="stroke-dashoffset:' + (c * (1 - Math.min(1, (now.today - n) / now.goal))).toFixed(1) + '"/></svg><b><bdi dir="ltr">' + (n ? '+' + n : '✓') + '</bdi></b></span><span><b>وردك ' + now.today + ' / ' + now.goal + '</b><small>' + (n ? (done ? 'أتممت هدف اليوم 🤍' : 'باقي ' + pagesWord(now.goal - now.today)) : 'هذه الصفحة محسوبة اليوم') + '</small></span>';
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.classList.add('on'); setTimeout(() => { const fg = el.querySelector('.fg'); if (fg) fg.style.strokeDashoffset = (c * (1 - f)).toFixed(1) }, 260) });
    setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 350) }, 2600);
  }
  // manual: count the page(s) on screen now (from the reader's controls)
  window.wardCountNow = function () {
    if (view !== 'reader') return;
    const pages = shownPages().filter(p => !countedToday(p));
    if (!pages.length) { chip(0, wardStats()); return }
    const before = wardStats().today; pages.forEach(countPage); const now = wardStats();
    sound('tick', .5); chip(pages.length, now);
    if (before < now.goal && now.today >= now.goal && X.get().celebrated !== localDay()) setTimeout(celebrate, 900);
  };
  window.wardCountedNow = () => shownPages().every(countedToday);
  async function khatmaDone(n) {
    if (document.getElementById('wx-all')) return;
    const a = document.createElement('div'); a.className = 'wx-all'; a.id = 'wx-all';
    a.innerHTML = '<div class="wx-big"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="86" class="bg"/><circle cx="100" cy="100" r="86" class="fg"/></svg><span>📖</span></div>' +
      '<h2>ختمت القرآن الكريم 🤍</h2><p>' + (n === 1 ? 'ختمتك الأولى' : 'الختمة رقم ' + n) + ' · تقبّل الله منك</p>' +
      '<div class="wx-q">«الماهرُ بالقرآنِ مع السَّفَرةِ الكرامِ البَرَرة»<small>متفق عليه</small></div>' +
      '<div class="wx-act"><button data-close>متابعة</button><button class="p" data-again>ابدأ ختمة جديدة</button></div>';
    document.body.appendChild(a);
    a.querySelector('[data-close]').onclick = closeCelebration;
    a.querySelector('[data-again]').onclick = () => { closeCelebration(); X.set({last: 0, at: 1}); if (view === 'reader') showPage(1); else startSession() };
    await frame(); a.classList.add('on'); sound('total', .7);
  }
  const origToggle = window.toggleControls;
  window.toggleControls = function (force) {
    const r = origToggle.apply(this, arguments);
    if (S.on && view === 'reader' && force === undefined) showPill();
    else if (S.on && S.el) { if (barUp()) { clearTimeout(S.timer); S.el.classList.remove('on'); } else S.el.classList.toggle('lift', !!safe(() => controlsVisible)); }
    return r;
  };
  const prevBack = window.handleNativeBack;
  window.handleNativeBack = function (...args) {
    if (document.getElementById('wx-all')) { closeCelebration(); return true; }
    if (sheet) { closeGoal(); return true; }
    if (view === 'ward-log') { logMonth = null; wardHome(); return true; }
    return prevBack ? prevBack.apply(this, args) : false;
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (S.since) { S.acc += Date.now() - S.since; S.since = 0; } S.el?.classList.remove('on'); }
    else if (S.on && !S.since) S.since = Date.now();
  });
  window.wardSession = {start: startSession, end: endSession, active: () => S.on};
})();
