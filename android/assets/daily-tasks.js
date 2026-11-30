'use strict';
/* «مهام اليوم»: a short daily list (morning/evening adhkar, tasbeeh, daily wird, the daily challenge, al-Kahf on
   Friday). It opens once a day when the app starts, lives as a capsule on the home page, runs the adhkar as a card
   deck inside the same sheet (position kept for the day), and celebrates when everything is done. */
(function () {
  const DEFS = [
    {id: 'am', icon: 'sunrise', title: 'أذكار الصباح', group: 'morning'},
    {id: 'sebha', icon: 'beads', title: 'سبحان الله وبحمده ×100', target: 100},
    {id: 'ward', icon: 'mushafOpen', title: 'وردي اليومي'},
    {id: 'ch', icon: 'trophy', title: 'تحدّي اليوم'},
    {id: 'pm', icon: 'moonStar', title: 'أذكار المساء', group: 'evening'},
    {id: 'kahf', icon: 'mosque', title: 'سورة الكهف', friday: true},
  ];
  const W = s => String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const day = () => localDay();
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const clock = t => new Date(t).toLocaleTimeString('ar-SA-u-nu-latn', {hour: 'numeric', minute: '2-digit'});
  function settings() { const s = readJSON('tkSettings', {}) || {}; const on = Object.assign({am: true, sebha: true, ward: true, ch: true, pm: true, kahf: false}, s.on || {}); return {on, auto: s.auto !== false, mute: !!s.mute}; }
  function saveSettings(s) { saveJSON('tkSettings', s); }
  function state() { let s = readJSON('tkState', null); if (!s || s.day !== day()) s = {day: day(), done: {}, sebha: 0, pos: {}, seen: [], shown: false, celebrated: false}; return s; }
  function save(s) { saveJSON('tkState', s); }
  const snd = (n, v) => { if (settings().mute) return; try { lvSound(n, v); } catch (e) {} };
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
  function asrTime() { try { const t = hlToday(readPrayerData()); if (t && Number.isFinite(t.asr)) return t.asr; } catch (e) {} const d = new Date(); d.setHours(15, 30, 0, 0); return +d; }
  // same list and same progress store as the adhkar section, so finishing in one place shows in the other
  function items(group) { try { if (typeof dkItems === 'function') return dkItems(group); return devotions.filter(d => (d.groups || []).includes(group)); } catch (e) { return []; } }
  const target = d => d.count || 1;
  function prog(d, group) { try { return devotionCount(d, group); } catch (e) { return 0; } }
  function setProg(d, group, n) { try { const all = readJSON('devotionProgress', {}); all[devotionProgressKey(d, group)] = Math.min(target(d), Math.max(0, n)); saveJSON('devotionProgress', all); } catch (e) {} }
  function firstOpen(group) { const list = items(group), i = list.findIndex(d => prog(d, group) < target(d)); return i < 0 ? list.length : i; }
  /** The tasks for today with their live status. */
  function tasks() {
    const st = state(), set = settings(), friday = new Date().getDay() === 5, now = Date.now();
    return DEFS.filter(d => set.on[d.id] && (!d.friday || friday) && (d.id !== 'ch' || typeof challengeHome === 'function')).map(d => {
      const t = {...d, done: !!st.done[d.id], lock: false, sub: '', bar: null, go: ''};
      if (d.group) {
        const list = items(d.group), k = firstOpen(d.group), started = k > 0 || (list[0] && prog(list[0], d.group) > 0);
        if (!t.done && list.length && k >= list.length) { t.done = true; st.done[d.id] = st.done[d.id] || Date.now(); save(st); }
        if (d.id === 'pm' && now < asrTime() && !t.done) { t.lock = true; t.sub = 'تفتح بعد صلاة العصر · ' + clock(asrTime()); }
        else if (t.done) t.sub = 'تمّت الساعة ' + clock(st.done[d.id]);
        else if (started) { t.sub = 'وصلت ' + k + ' من ' + list.length + ' · كمّل من مكانك'; t.bar = Math.round(100 * k / Math.max(1, list.length)); t.go = 'كمّل'; }
        else { t.sub = (d.id === 'am' ? 'وقتها الصباح' : 'وقتها المساء') + ' · ' + list.length + ' ذكرًا'; t.go = 'ابدأ'; }
      } else if (d.id === 'sebha') {
        const n = Math.min(d.target, st.sebha || 0); t.done = t.done || n >= d.target;
        t.sub = t.done ? 'تمّت ✓ الله يتقبّل' : n ? 'اضغط على البطاقة للتسبيح · ' + n + ' من 100' : 'اضغط على البطاقة وسبّح'; t.bar = t.done ? null : n;
      } else if (d.id === 'ward') {
        let w = {today: 0, goal: 5}; try { w = wardStats(); } catch (e) {}
        t.done = w.today >= w.goal; t.sub = Math.min(w.today, w.goal) + ' من ' + w.goal + ' صفحات' + (t.done ? ' ✓' : ''); t.bar = t.done ? null : Math.round(100 * w.today / Math.max(1, w.goal)); t.go = t.done ? '' : (w.today ? 'كمّل' : 'اقرأ');
      } else if (d.id === 'ch') {
        let r = null; try { r = lvDailyToday(); } catch (e) {}
        t.done = !!r; t.sub = r ? 'جاوبت ' + (r.correct ?? 0) + ' من 10' : '10 أسئلة جديدة اليوم'; t.go = r ? '' : 'العب';
      } else if (d.id === 'kahf') { t.sub = t.done ? 'قرأتها ✓' : 'يوم الجمعة · اضغط الدائرة إذا قرأتها'; t.go = t.done ? '' : 'اقرأ'; }
      return t;
    });
  }
  const ring = (n, total, r) => { const c = 2 * Math.PI * r; return 'stroke-dasharray:' + c.toFixed(2) + ';stroke-dashoffset:' + (c * (1 - n / Math.max(1, total))).toFixed(2); };
  const CHK = '<span class="tk-chk" data-chk><svg viewBox="0 0 20 20"><path d="M4 10.5 L8.3 14.5 L16 6"/></svg></span>';
  function streak() { const s = readJSON('tkStreak', {last: '', n: 0}); return s.last === day() || s.last === yesterday() ? s.n : 0; }

  /* ---------- home capsule ---------- */
  window.tkCapsuleMarkup = function () {
    const list = tasks(); if (!list.length) return '';
    const done = list.filter(t => t.done).length, n = streak(), next = list.find(t => !t.done && !t.lock);
    return '<button class="tk-cap" id="tk-cap" onclick="tkOpen()"><span class="tk-mini"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" class="bg"/><circle cx="22" cy="22" r="18" class="fg" id="tk-minic" style="' + ring(done, list.length, 18) + '"/></svg><span id="tk-mini-n">' + done + '/' + list.length + '</span></span>' +
      '<span class="tk-cap-t"><b>مهام اليوم</b><small id="tk-cap-s">' + (done >= list.length ? 'أكملت مهام اليوم ✓' : 'باقي ' + (list.length - done) + (next ? ' · ' + esc(next.title.replace(' ×100', '')) : '')) + '</small></span>' + (n ? '<span class="tk-fl">🔥 ' + n + '</span>' : '') + uiIcon('arrow') + '</button>';
  };
  function refreshCapsule() { const c = document.getElementById('tk-cap'); if (c) { const html = tkCapsuleMarkup(); if (html) c.outerHTML = html; else c.remove(); } }

  /* ---------- the sheet ---------- */
  const greet = () => { const h = new Date().getHours(); let name = ''; try { name = liveProfile()?.name || ''; } catch (e) {} const who = name ? ' يا ' + esc(name) : ''; return h < 12 ? 'صباح الخير' + who + ' ☀️' : h < 18 ? 'مساء النور' + who + ' 🌤️' : 'مساء الخير' + who + ' 🌙'; };
  const GRAD = '<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="tkg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3b4"/><stop offset="1" stop-color="#b48f48"/></linearGradient><linearGradient id="tkg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9ff3d0"/><stop offset=".5" stop-color="#f6e3b4"/><stop offset="1" stop-color="#d6b06a"/></linearGradient></defs></svg>';
  function itemHTML(t, next) {
    return '<button class="tk-it' + (t.done ? ' done' : '') + (t.lock ? ' lock' : '') + (next ? ' next' : '') + '" id="tk-' + t.id + '" data-id="' + t.id + '"><i class="tk-shine"></i><span class="tk-ic">' + uiIcon(t.icon) + '</span><span class="tk-t"><b>' + esc(t.title) + '</b><small>' + esc(t.sub) + '</small>' +
      (t.bar != null ? '<span class="tk-bar"><i style="width:' + t.bar + '%"></i></span>' : '') + '</span>' + (t.go ? '<span class="go">' + t.go + ' ←</span>' : t.lock ? '<span class="go lk">🔒</span>' : '') + CHK + '</button>';
  }
  function nextLabel(list) { const nx = list.find(t => !t.done && !t.lock), lk = list.find(t => !t.done && t.lock); return nx ? 'ابدأ: ' + nx.title.replace(' ×100', '') : lk ? '🔒 ' + lk.title + ' بعد العصر' : 'أكملت مهام اليوم ✓'; }
  window.tkOpen = async function (auto) {
    if (document.getElementById('tk-wrap')) return;
    const list = tasks(); if (!list.length) return tkSettings();
    const st = state(); if (auto) { st.shown = true; save(st); }
    const done = list.filter(t => t.done).length, next = list.find(t => !t.done && !t.lock), n = streak();
    lock(true);
    const w = document.createElement('div'); w.className = 'tk-wrap'; w.id = 'tk-wrap';
    w.innerHTML = GRAD + '<div class="tk-sheet" role="dialog" aria-label="مهام اليوم"><div class="tk-grip"></div><div class="tk-head"><div class="tk-hl"><h3>' + greet() + '</h3><p>خطوات صغيرة اليوم… وأجرها كبير</p>' + (n ? '<span class="tk-streak"><i>🔥</i> ' + n + (n === 1 ? ' يوم' : n <= 10 ? ' أيام متتالية' : ' يومًا متتاليًا') + '</span>' : '<span class="tk-streak"><i>🔥</i> ابدأ سلسلتك اليوم</span>') + '</div>' +
      '<div class="tk-ring"><svg viewBox="0 0 78 78"><circle class="bg" cx="39" cy="39" r="33"/><circle class="fg" id="tk-ringc" cx="39" cy="39" r="33" style="' + ring(0, 1, 33) + '"/></svg><span><b id="tk-ring-n">' + done + '/' + list.length + '</b><small>مهام</small></span></div></div>' +
      '<div class="tk-list">' + list.map(t => itemHTML(t, next && t.id === next.id)).join('') + '</div>' +
      '<div class="tk-hadith">«أحبُّ الأعمالِ إلى الله أدومُها وإن قَلّ»<small>صحيح البخاري 6464 · صحيح مسلم 783</small></div>' +
      '<div class="tk-act"><button class="tk-cfg" onclick="tkSettings(true)" aria-label="تخصيص">' + uiIcon('settings') + '</button><button onclick="tkClose()">لاحقًا</button><button class="p" id="tk-start">' + nextLabel(list) + '</button></div></div>';
    w.addEventListener('click', e => { if (e.target === w) tkClose(); });
    w.querySelector('.tk-list').addEventListener('click', onItem);
    w.querySelector('#tk-start').onclick = () => { const nx = tasks().find(t => !t.done && !t.lock); if (nx) runTask(nx.id); else tkClose(); };
    document.body.appendChild(w);
    try { lvAudioInit(); } catch (e) {}
    await sleep(30); w.classList.add('up'); snd('pop', .5);
    const els = [...w.querySelectorAll('.tk-it')]; for (const e of els) { await sleep(70); e.classList.add('in'); }
    await sleep(200); setRing(done, list.length);
    st.seen = list.filter(t => t.done).map(t => t.id); save(st);
  };
  function lock(on) { document.documentElement.classList.toggle('tk-lock', !!on); }
  function closeSettings(w) {
    const back = w.dataset.from === 'tasks'; w.classList.remove('up');
    setTimeout(() => { w.remove(); if (back) tkOpen(); else { lock(false); refreshCapsule(); } }, back ? 260 : 400);
  }
  window.tkClose = function () {
    const w = document.getElementById('tk-wrap'); if (!w) return;
    if (w.querySelector('.tk-cus')) return closeSettings(w);
    if (w.querySelector('.tk-deck')) return deckClose(false);
    w.classList.remove('up'); lock(false); setTimeout(() => w.remove(), 420); refreshCapsule();
  };
  function setRing(n, total) {
    const c = document.getElementById('tk-ringc'); if (c) c.style.cssText = ring(n, total, 33);
    const t = document.getElementById('tk-ring-n'); if (t) t.textContent = n + '/' + total;
    const list = tasks(), sb = document.getElementById('tk-start'); if (sb) sb.textContent = nextLabel(list);
    document.querySelectorAll('.tk-it.next').forEach(e => e.classList.remove('next')); const nx = list.find(x => !x.done && !x.lock); if (nx) document.getElementById('tk-' + nx.id)?.classList.add('next');
  }
  function onItem(e) {
    const it = e.target.closest('.tk-it'); if (!it) return; const id = it.dataset.id;
    if (e.target.closest('[data-chk]') && id === 'kahf') return markDone('kahf');
    if (id === 'sebha') { const t = tasks().find(x => x.id === 'sebha'); if (t && !t.done) { if (!document.querySelector('#tk-sebha .tk-sebha')) sebhaInline(); sebhaCount(); } return; }
    runTask(id);
  }
  function runTask(id) {
    const t = tasks().find(x => x.id === id); if (!t) return;
    if (t.lock) { snd('wrong', .4); const el = document.getElementById('tk-' + id); el?.classList.remove('shake'); void el?.offsetWidth; el?.classList.add('shake'); return showSmallNotice('أذكار المساء تفتح بعد صلاة العصر'); }
    if (t.group) { if (t.done) return showSmallNotice('أتممتها اليوم ✓ الله يتقبّل'); return deckOpen(id); }
    if (id === 'sebha') { if (t.done) return; return sebhaInline(); }
    if (t.done && id !== 'ch') return;
    tkClose();
    setTimeout(() => { try { if (id === 'ward') wardHome(); else if (id === 'ch') challengeHome(); else if (id === 'kahf') showPage(versePages['18:1'], '18:1'); } catch (err) {} }, 260);
  }
  async function markDone(id, msg) {
    const st = state(); if (st.done[id]) return; st.done[id] = Date.now(); if (!st.seen.includes(id)) st.seen.push(id); save(st);
    const it = document.getElementById('tk-' + id);
    if (it) {
      const t = tasks().find(x => x.id === id); it.classList.remove('next', 'lock'); it.classList.add('done');
      const small = it.querySelector('.tk-t small'); if (small && t) { small.textContent = t.sub; small.style.display = ''; } it.querySelector('.go')?.remove(); it.querySelector('.tk-bar')?.remove(); it.querySelector('.tk-sebha')?.remove();
      const r = it.getBoundingClientRect(), p = document.createElement('div'); p.className = 'tk-plus'; p.textContent = '+1'; p.style.left = (r.left + 28) + 'px'; p.style.top = r.top + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 900);
    }
    snd('correct', .8); buzz(25);
    const list = tasks(), done = list.filter(t => t.done).length; await sleep(280); setRing(done, list.length); snd('coin', .5);
    if (msg) toast(msg[0], msg[1]);
    if (done >= list.length) setTimeout(allDone, 900);
  }
  function toast(title, sub) {
    document.querySelector('.tk-toast')?.remove();
    const t = document.createElement('div'); t.className = 'tk-toast'; t.innerHTML = '<span class="tk-toast-ic">✨</span><span><b>' + esc(title) + '</b><small>' + esc(sub || '') + '</small></span>';
    document.body.appendChild(t); requestAnimationFrame(() => t.classList.add('on')); setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 500); }, 2600);
  }
  /* tasbeeh right inside its card */
  function sebhaInline() {
    const it = document.getElementById('tk-sebha'); if (!it || it.querySelector('.tk-sebha')) return;
    const st = state(), small = it.querySelector('.tk-t small');
    small.insertAdjacentHTML('afterend', '<span class="tk-sebha"><span class="tk-sb">سبحان الله وبحمده</span><b id="tk-sbn">' + (st.sebha || 0) + '</b><small>/ 100</small></span>');
    small.style.display = 'none';
    snd('chip', .5);
  }
  function sebhaCount() {
    const it = document.getElementById('tk-sebha'), btn = it?.querySelector('.tk-sb'); if (!btn) return;
    const s = state(); if (s.sebha >= 100) return; s.sebha = (s.sebha || 0) + 1; save(s);
    document.getElementById('tk-sbn').textContent = s.sebha; const bar = it.querySelector('.tk-bar i'); if (bar) bar.style.width = s.sebha + '%';
    btn.classList.remove('tap'); void btn.offsetWidth; btn.classList.add('tap'); it.classList.remove('tapped'); void it.offsetWidth; it.classList.add('tapped'); buzz(8); if (s.sebha % 10 === 0) snd('tick', .3);
    if (s.sebha >= 100) markDone('sebha', ['ما شاء الله! 🌟', 'حُطّت خطاياك بإذن الله']);
  }
  /* ---------- the adhkar deck, in the same sheet ---------- */
  let deck = null;
  async function deckOpen(id) {
    const sheet = document.querySelector('.tk-sheet'); if (!sheet) return;
    const def = DEFS.find(d => d.id === id), list = items(def.group); if (!list.length) return showSmallNotice('تعذر فتح الأذكار');
    const start = Math.min(firstOpen(def.group), list.length - 1), pos = {i: start, n: prog(list[start], def.group)};
    deck = {id, group: def.group, list, i: pos.i, n: pos.n, busy: false};
    sheet.scrollTop = 0; sheet.classList.add('decking'); sheet.style.height = Math.max(sheet.getBoundingClientRect().height, Math.min(innerHeight * 0.88, 640)) + 'px';
    sheet.querySelectorAll('.tk-it').forEach((e, k) => { if (e.dataset.id !== id) setTimeout(() => e.classList.add('away'), k * 40); });
    const me = document.getElementById('tk-' + id); me.classList.add('grow'); snd('chip', .5);
    await sleep(340);
    const d = document.createElement('div'); d.className = 'tk-deck';
    d.innerHTML = '<div class="tk-dh"><button class="x" data-x aria-label="رجوع">✕</button><div><b>' + (id === 'pm' ? 'أذكار المساء 🌙' : 'أذكار الصباح ☀️') + '</b><small>اضغط على البطاقة للعدّ · اسحب يمين للرجوع</small></div><button class="x mu" data-mute aria-label="الصوت">' + (settings().mute ? '🔇' : '🔊') + '</button><span class="n" id="tk-dn"></span></div><div class="tk-prog"><i id="tk-dp"></i></div><div class="tk-stack" id="tk-stack"></div>';
    sheet.appendChild(d);
    d.querySelector('[data-x]').onclick = () => deckClose(false);
    d.querySelector('[data-mute]').onclick = e => { const s = settings(); s.mute = !s.mute; saveSettings(s); e.currentTarget.textContent = s.mute ? '🔇' : '🔊'; };
    renderStack(); swipe(d.querySelector('#tk-stack'));
    await sleep(20); d.classList.add('on'); snd('pop', .5);
    if (pos.i || pos.n) { const t = document.createElement('div'); t.className = 'tk-resume'; t.textContent = '↩︎ كمّلنا من حيث وقفت · ' + (deck.i + 1) + ' من ' + list.length; d.appendChild(t); requestAnimationFrame(() => t.classList.add('on')); setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 400); }, 2300); }
  }
  function cardHTML(it, depth, n) {
    const c = it.count || 1, q = /^(routine-kursi|surah-)/.test(it.id), len = (it.text || '').length;
    return '<div class="tk-card" data-d="' + depth + '"><div class="ttl"><span>' + esc(it.title) + '</span><i>' + (c > 1 ? c + ' مرات' : 'مرة واحدة') + '</i></div>' +
      '<div class="txt' + (q ? ' q' : '') + (len > 330 ? ' xs' : len > 200 ? ' sm' : '') + '">' + esc(it.text) + '</div>' + (it.reference ? '<div class="ref">📖 ' + esc(W(it.reference)) + '</div>' : '') +
      (depth === 0 ? '<div class="tk-tap"><button class="tk-cnt" id="tk-cnt" aria-label="عدّ"><svg viewBox="0 0 112 112"><circle class="bg" cx="56" cy="56" r="52"/><circle class="fg" id="tk-cntc" cx="56" cy="56" r="52" style="stroke-dasharray:326.73;stroke-dashoffset:' + (326.73 * (1 - n / c)).toFixed(2) + '"/></svg><span id="tk-cntn">' + n + '</span><small>/ ' + c + '</small></button></div>' : '') + '</div>';
  }
  function renderStack(doneTag) {
    const st = document.getElementById('tk-stack'); if (!st || !deck) return;
    st.innerHTML = [3, 2, 1, 0].map(k => deck.list[deck.i + k] ? cardHTML(deck.list[deck.i + k], k, k === 0 ? deck.n : 0) : '').join('');
    if (doneTag) st.querySelector('.tk-card[data-d="0"]')?.insertAdjacentHTML('beforeend', '<span class="tk-donetag">✓ قلته</span>');
    document.getElementById('tk-dn').textContent = (deck.i + 1) + '/' + deck.list.length;
    document.getElementById('tk-dp').style.width = (100 * deck.i / deck.list.length) + '%';
  }
  function keepPos() { if (!deck) return; const it = deck.list[deck.i]; if (it) setProg(it, deck.group, deck.n); const s = state(); s.pos[deck.id] = {i: deck.i, n: deck.n}; save(s); }
  async function tick() {
    if (!deck || deck.busy) return; const it = deck.list[deck.i], c = it.count || 1, b = document.getElementById('tk-cnt');
    if (deck.n >= c) return next();
    deck.n++; document.getElementById('tk-cntn').textContent = deck.n; document.getElementById('tk-cntc').style.strokeDashoffset = (326.73 * (1 - deck.n / c)).toFixed(2);
    b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap'); const r = document.createElement('i'); r.className = 'tk-ripple'; b.parentElement.appendChild(r); setTimeout(() => r.remove(), 600);
    snd('tick', .3); buzz(10); keepPos();
    if (deck.n >= c) { await sleep(240); next(); }
  }
  async function next() {
    if (!deck || deck.busy) return; deck.busy = true; snd('lock', .5); const cur = deck.list[deck.i]; if (cur) setProg(cur, deck.group, target(cur));
    const top = document.querySelector('.tk-card[data-d="0"]'); top?.classList.add('fly');
    document.querySelectorAll('.tk-card').forEach(e => { const k = +e.dataset.d; if (k > 0) e.dataset.d = k - 1; });
    await sleep(400); deck.i++; deck.n = 0; deck.busy = false;
    if (deck.i >= deck.list.length) return deckFinish();
    keepPos(); renderStack();
  }
  async function back() {
    if (!deck || deck.busy || deck.i === 0) return; deck.busy = true; snd('chip', .45);
    const top = document.querySelector('.tk-card[data-d="0"]'); if (top) { top.style.transition = 'transform .3s, opacity .3s'; top.style.transform = 'translateX(115%) rotate(8deg)'; top.style.opacity = 0; }
    await sleep(260); deck.i--; deck.n = deck.list[deck.i].count || 1; renderStack(true);
    const nw = document.querySelector('.tk-card[data-d="0"]'); nw.style.transition = 'none'; nw.style.transform = 'translateX(-115%) rotate(-10deg)'; nw.style.opacity = 0;
    await sleep(20); nw.style.transition = ''; nw.style.transform = ''; nw.style.opacity = ''; keepPos();
    await sleep(380); deck.busy = false;
  }
  // swipe right on the card → previous dhikr; swipe left after the count is complete → next
  function swipe(el) {
    let x0 = null, y0 = 0, card = null, moved = false;
    el.addEventListener('click', e => { if (moved) { moved = false; return; } if (e.target.closest('.tk-card[data-d="0"]')) tick(); });
    el.addEventListener('touchstart', e => { moved = false; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; card = el.querySelector('.tk-card[data-d="0"]'); if (card) card.style.transition = 'none'; }, {passive: true});
    el.addEventListener('touchmove', e => { if (x0 == null || !card) return; const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0; if (Math.abs(dy) > Math.abs(dx) * 1.2) return; if (Math.abs(dx) > 10) moved = true; card.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 25) + 'deg)'; }, {passive: true});
    el.addEventListener('touchend', e => {
      if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 10) { moved = true; setTimeout(() => { moved = false; }, 350); } if (card) { card.style.transition = ''; card.style.transform = ''; }
      if (dx > 70) back(); else if (dx < -70 && deck && deck.n >= (deck.list[deck.i].count || 1)) next();
    });
  }
  async function deckFinish() {
    const id = deck.id, n = deck.list.length, st = document.getElementById('tk-stack');
    document.getElementById('tk-dp').style.width = '100%'; document.getElementById('tk-dn').textContent = n + '/' + n;
    st.innerHTML = '<div class="tk-fin" id="tk-fin"><div class="sun">' + (id === 'pm' ? '🌙' : '☀️') + '</div><h3>أتممت ' + (id === 'pm' ? 'أذكار المساء' : 'أذكار الصباح') + '</h3><p>' + (id === 'pm' ? 'في حفظ الله ورعايته الليلة' : 'في حفظ الله ورعايته اليوم') + ' 🤍</p><span class="badge">✓ إنجاز جديد · ' + n + ' ذكرًا</span></div>';
    requestAnimationFrame(() => document.getElementById('tk-fin')?.classList.add('on')); snd('total', .7); try { lvConfetti(); } catch (e) {}
    const s = state(); delete s.pos[id]; save(s);
    await sleep(2300); await deckClose(true);
    markDone(id, ['أتممت ' + (id === 'pm' ? 'أذكار المساء 🌙' : 'أذكار الصباح ☀️'), 'الله يتقبّل منك']);
  }
  async function deckClose(done) {
    const sheet = document.querySelector('.tk-sheet'), d = sheet?.querySelector('.tk-deck'); if (!d) return;
    if (!done) keepPos();
    const id = deck?.id; deck = null;
    d.classList.remove('on'); await sleep(320); d.remove();
    const list = tasks(), t = list.find(x => x.id === id), el = document.getElementById('tk-' + id);
    if (el && t && !done) el.outerHTML = itemHTML(t, false);
    sheet.querySelectorAll('.tk-it').forEach((e, k) => { e.classList.remove('grow'); setTimeout(() => { e.classList.remove('away'); e.classList.add('in'); }, k * 50); });
    await sleep(450); sheet.style.height = ''; sheet.classList.remove('decking'); setRing(list.filter(x => x.done).length, list.length);
  }
  /* ---------- all done ---------- */
  async function allDone() {
    const st = state(); if (st.celebrated) return; st.celebrated = true; save(st);
    const sk = readJSON('tkStreak', {last: '', n: 0}), before = sk.last === yesterday() ? sk.n : sk.last === day() ? sk.n - 1 : 0, after = before + 1;
    if (sk.last !== day()) saveJSON('tkStreak', {last: day(), n: after});
    tkClose();
    const days = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'], today = new Date().getDay();
    const week = Array.from({length: 7}, (_, k) => { const back = 6 - k, wd = (today - back + 7) % 7, on = back === 0 || back < before; return '<i class="' + (on && back > 0 ? 'on' : '') + (back === 0 ? ' now' : '') + '">' + (on && back > 0 ? '🔥' : days[wd]) + '</i>'; }).join('');
    const a = document.createElement('div'); a.className = 'tk-all'; a.id = 'tk-all';
    a.innerHTML = GRAD + '<div class="tk-big"><svg viewBox="0 0 190 190"><circle class="bg" cx="95" cy="95" r="86"/><circle class="fg" id="tk-bigc" cx="95" cy="95" r="86"/></svg><span>🏆</span><div class="tk-burst">' + Array.from({length: 14}, (_, i) => '<i style="--r:' + (i * 360 / 14) + 'deg"></i>').join('') + '</div></div>' +
      '<h2>أكملت مهام اليوم! 🎉</h2><p>ما شاء الله تبارك الله، الله يتقبل منك</p><div class="tk-flip">🔥 <em id="tk-st">' + before + '</em> ' + (after === 1 ? 'يوم' : 'أيام متتالية') + '</div><div class="tk-week">' + week + '</div>' +
      '<div class="tk-act"><button data-close>إغلاق</button><button class="p" data-share>شارك إنجازك ✨</button></div>';
    a.querySelector('[data-close]').onclick = () => { lock(false); a.classList.remove('on'); setTimeout(() => a.remove(), 400); refreshCapsule(); };
    a.querySelector('[data-share]').onclick = () => { const txt = 'أكملت مهام اليوم في تطبيق مصحفي 🤍 🔥 ' + after + (after === 1 ? ' يوم' : ' أيام متتالية') + '\nhttps://mushafiapp.com'; try { if (typeof liveShareText === 'function') liveShareText(txt); else if (navigator.share) navigator.share({text: txt}); } catch (e) {} };
    document.body.appendChild(a); await sleep(30); a.classList.add('on'); snd('total', .8);
    await sleep(200); document.getElementById('tk-bigc').style.strokeDashoffset = 0;
    await sleep(1100); snd('confetti'); try { lvConfetti(); } catch (e) {}
    await sleep(450); const e = document.getElementById('tk-st'); if (e) { e.classList.add('f'); setTimeout(() => { e.textContent = after; }, 300); } snd('star2');
    a.querySelector('.tk-week .now')?.classList.add('on'); const nowEl = a.querySelector('.tk-week .now'); if (nowEl) nowEl.textContent = '🔥';
    refreshCapsule();
  }
  /* ---------- settings ---------- */
  window.tkSettings = function (fromTasks) {
    document.getElementById('tk-wrap')?.remove(); lock(true);
    const s = settings(); let kinds = {}; try { kinds = dailyKinds(); } catch (e) {}
    const row = (id, icon, label, on, extra) => '<button class="tk-row" data-k="' + id + '"><em class="tk-ic sm">' + uiIcon(icon) + '</em><span>' + label + '</span>' + (extra || '') + '<i class="tk-sw' + (on ? '' : ' off') + '"></i></button>';
    const w = document.createElement('div'); w.className = 'tk-wrap'; w.id = 'tk-wrap'; if (fromTasks) w.dataset.from = 'tasks';
    w.innerHTML = '<div class="tk-sheet tk-cus"><div class="tk-grip"></div><h3>خصّص مهامك</h3><p class="tk-sub">اختر مهامك اليومية</p><h4>المهام</h4>' +
      DEFS.map(d => row('t-' + d.id, d.icon, d.title + (d.friday ? ' (الجمعة)' : ''), s.on[d.id])).join('') +
      '<h4>التذكير</h4>' + row('r-morning', 'bell', 'تذكير بأذكار الصباح', kinds.morning, '<span class="tk-time">5:00 ص</span>') + row('r-evening', 'bell', 'تذكير بأذكار المساء', kinds.evening, '<span class="tk-time">5:00 م</span>') +
      '<h4>متى تطلع القائمة؟</h4>' + row('auto', 'sun', 'أول ما أفتح التطبيق (مرة في اليوم)', s.auto) +
      '<div class="tk-act"><button class="p" data-done>تم</button></div></div>';
    w.addEventListener('click', e => {
      if (e.target === w || e.target.closest('[data-done]')) return closeSettings(w);
      const r = e.target.closest('.tk-row'); if (!r) return; const k = r.dataset.k, sw = r.querySelector('.tk-sw'), on = sw.classList.contains('off'), cur = settings();
      if (k.startsWith('t-')) { cur.on[k.slice(2)] = on; if (!Object.values(cur.on).some(Boolean)) return showSmallNotice('خلّ مهمة وحدة على الأقل'); }
      else if (k === 'auto') cur.auto = on;
      else if (k.startsWith('r-')) { try { if (setDailyKind(k.slice(2), on) === false) return showSmallNotice('فعّل الإشعارات من إعدادات الجوال'); } catch (err) { return; } }
      saveSettings(cur); sw.classList.toggle('off', !on); snd('pop', .4);
    });
    document.body.appendChild(w); requestAnimationFrame(() => w.classList.add('up'));
  };
  /* ---------- home hook: capsule, return toasts, the once-a-day sheet ---------- */
  window.tkHomeHook = function () {
    const list = tasks(); if (!list.length) return;
    const st = state(), fresh = list.filter(t => t.done && !st.seen.includes(t.id));
    if (fresh.length && st.seen.length + fresh.length > 0 && st.shown) {
      const t = fresh[0], left = list.filter(x => !x.done).length;
      setTimeout(() => toast({ward: 'أكملت وردك اليومي 📖', ch: 'كفو! أكملت تحدّي اليوم 🏆'}[t.id] || ('أكملت ' + t.title + ' ✓'), left ? 'باقي ' + left + (left === 1 ? ' مهمة' : ' مهام') : 'أكملت كل المهام 🎉'), 500);
    }
    st.seen = list.filter(t => t.done).map(t => t.id); save(st);
    if (list.every(t => t.done) && !st.celebrated) return setTimeout(allDone, 1200);
    if (settings().auto && !st.shown && list.some(t => !t.done) && !window.activeSheet && view === 'home') setTimeout(() => { if (view === 'home' && !document.querySelector('.feature-sheet,.dev-intro,.tk-wrap')) tkOpen(true); }, 1100);
  };
  const prevBack = window.handleNativeBack;
  window.handleNativeBack = function (...args) {
    const all = document.getElementById('tk-all'); if (all) { all.querySelector('[data-close]').click(); return true; }
    if (document.getElementById('tk-wrap')) { tkClose(); return true; }
    return prevBack ? prevBack.apply(this, args) : false;
  };
  // the home page may have been laid out before this file loaded
  function bootstrap() {
    if (view !== 'home' || !document.querySelector('.hl-sky')) return;
    if (!document.getElementById('tk-cap')) { const q = document.querySelector('.hl-quick'), html = tkCapsuleMarkup(); if (q && html) q.insertAdjacentHTML('afterend', html); }
    tkHomeHook();
  }
  if (document.readyState === 'complete') setTimeout(bootstrap, 300); else window.addEventListener('load', () => setTimeout(bootstrap, 300));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && view === 'home' && !document.getElementById('tk-wrap')) { refreshCapsule(); tkHomeHook(); } });
})();
