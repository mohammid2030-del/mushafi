'use strict';
/* «مهام اليوم» — a short daily list: morning/evening adhkar, tasbeeh, the daily wird, the daily challenge and
   al-Kahf on Friday. It opens once a day when the app starts, lives as a capsule on the home page, runs the adhkar
   as a card deck inside the same sheet and celebrates when everything is done.

   One overlay is created per opening and kept until the sheet closes: views (list, settings, deck) swap inside it,
   so the dimmed backdrop never disappears and comes back (that was the flash). The page behind is not restyled
   while the sheet is open; touches outside the sheet are simply stopped. */
(function () {
  /* ------------------------------------------------------------------ data */
  const DEFS = [
    {id: 'am', icon: 'sunrise', title: 'أذكار الصباح', group: 'morning'},
    {id: 'sebha', icon: 'beads', title: 'سبحان الله وبحمده ×100', target: 100},
    {id: 'ward', icon: 'mushafOpen', title: 'وردي اليومي'},
    {id: 'ch', icon: 'trophy', title: 'تحدّي اليوم'},
    {id: 'pm', icon: 'moonStar', title: 'أذكار المساء', group: 'evening'},
    {id: 'kahf', icon: 'mosque', title: 'سورة الكهف', friday: true},
  ];
  const DONE_TEXT = {ward: 'أكملت وردك اليومي 📖', ch: 'كفو! أكملت تحدّي اليوم 🏆', am: 'أتممت أذكار الصباح ☀️', pm: 'أتممت أذكار المساء 🌙'};
  const westDigits = s => String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = () => localDay();
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };
  const clock = t => new Date(t).toLocaleTimeString('ar-SA-u-nu-latn', {hour: 'numeric', minute: '2-digit'});
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };

  const Store = {
    settings() {
      const s = readJSON('tkSettings', {}) || {};
      return {on: Object.assign({am: true, sebha: true, ward: true, ch: true, pm: true, kahf: false}, s.on || {}), auto: s.auto !== false, mute: !!s.mute, setup: !!s.setup};
    },
    saveSettings(s) { saveJSON('tkSettings', s); },
    state() {
      const s = readJSON('tkState', null), blank = {day: today(), done: {}, sebha: 0, seen: [], shown: false, celebrated: false};
      return s && s.day === today() ? Object.assign(blank, s) : blank;
    },
    save(s) { saveJSON('tkState', s); },
    patch(fn) { const s = Store.state(); fn(s); Store.save(s); return s; },
    streak() { const s = readJSON('tkStreak', {last: '', n: 0}); return s.last === today() || s.last === yesterday() ? s.n : 0; },
  };
  const sound = (name, vol) => { if (!Store.settings().mute) safe(() => lvSound(name, vol)); };
  const buzz = ms => safe(() => navigator.vibrate && navigator.vibrate(ms));

  // Adhkar share the adhkar section's list and progress store, so finishing in either place shows in both.
  const Adhkar = {
    items(group) { return safe(() => typeof dkItems === 'function' ? dkItems(group) : devotions.filter(d => (d.groups || []).includes(group))) || []; },
    target: d => d.count || 1,
    count(d, group) { return safe(() => devotionCount(d, group)) || 0; },
    set(d, group, n) { safe(() => { const all = readJSON('devotionProgress', {}); all[devotionProgressKey(d, group)] = Math.min(Adhkar.target(d), Math.max(0, n)); saveJSON('devotionProgress', all); }); },
    firstOpen(group) { const list = Adhkar.items(group), i = list.findIndex(d => Adhkar.count(d, group) < Adhkar.target(d)); return i < 0 ? list.length : i; },
  };
  function asrTime() {
    const t = safe(() => hlToday(readPrayerData()));
    if (t && Number.isFinite(t.asr)) return t.asr;
    const d = new Date(); d.setHours(15, 30, 0, 0); return +d;
  }

  /** Today's tasks with their live status. Reads only; `sync()` stores what was completed elsewhere. */
  function tasks() {
    const st = Store.state(), set = Store.settings(), friday = new Date().getDay() === 5, now = Date.now();
    return DEFS.filter(d => set.on[d.id] && (!d.friday || friday) && (d.id !== 'ch' || typeof challengeHome === 'function')).map(d => {
      const t = {...d, done: !!st.done[d.id], lock: false, sub: '', bar: null, go: ''};
      if (d.group) {
        const list = Adhkar.items(d.group), k = Adhkar.firstOpen(d.group), started = k > 0 || (list[0] && Adhkar.count(list[0], d.group) > 0);
        if (list.length && k >= list.length) t.done = true;
        if (t.done) t.sub = 'تمّت الساعة ' + clock(st.done[d.id] || now);
        else if (d.id === 'pm' && now < asrTime()) { t.lock = true; t.sub = 'تفتح بعد صلاة العصر · ' + clock(asrTime()); }
        else if (started) { t.sub = 'وصلت ' + k + ' من ' + list.length + ' · كمّل من مكانك'; t.bar = Math.round(100 * k / Math.max(1, list.length)); t.go = 'كمّل'; }
        else { t.sub = (d.id === 'am' ? 'وقتها الصباح' : 'وقتها المساء') + ' · ' + list.length + ' ذكرًا'; t.go = 'ابدأ'; }
      } else if (d.id === 'sebha') {
        const n = Math.min(d.target, st.sebha || 0); t.done = t.done || n >= d.target;
        t.sub = t.done ? 'تمّت ✓ الله يتقبّل' : n ? 'اضغط على البطاقة للتسبيح · ' + n + ' من 100' : 'اضغط على البطاقة وسبّح'; t.bar = t.done ? null : n;
      } else if (d.id === 'ward') {
        const w = safe(() => wardStats()) || {today: 0, goal: 5};
        t.done = w.today >= w.goal; t.sub = Math.min(w.today, w.goal) + ' من ' + w.goal + ' صفحات' + (t.done ? ' ✓' : '');
        t.bar = t.done ? null : Math.round(100 * w.today / Math.max(1, w.goal)); t.go = t.done ? '' : (w.today ? 'كمّل' : 'اقرأ');
      } else if (d.id === 'ch') {
        const r = safe(() => lvDailyToday()); t.done = !!r; t.sub = r ? 'جاوبت ' + (r.correct ?? 0) + ' من 10' : '10 أسئلة جديدة اليوم'; t.go = r ? '' : 'العب';
      } else if (d.id === 'kahf') { t.done = t.done || !!safe(() => fridayKahf.done()); t.sub = t.done ? 'قرأتها ✓' : 'يوم الجمعة · اضغط الدائرة إذا قرأتها'; t.go = t.done ? '' : 'اقرأ'; }
      return t;
    });
  }
  /** Stores completion times for tasks finished elsewhere (adhkar section, wird, challenge). */
  function sync(list = tasks()) {
    const st = Store.state(); let changed = false;
    for (const t of list) if (t.done && !st.done[t.id]) { st.done[t.id] = Date.now(); changed = true; }
    if (changed) Store.save(st);
    return st;
  }
  const summary = list => ({done: list.filter(t => t.done).length, total: list.length, next: list.find(t => !t.done && !t.lock), locked: list.find(t => !t.done && t.lock)});
  const ringStyle = (n, total, r) => { const c = 2 * Math.PI * r; return 'stroke-dasharray:' + c.toFixed(2) + ';stroke-dashoffset:' + (c * (1 - n / Math.max(1, total))).toFixed(2); };
  const nextLabel = s => s.next ? 'ابدأ: ' + s.next.title.replace(' ×100', '') : s.locked ? '🔒 ' + s.locked.title + ' بعد العصر' : 'أكملت مهام اليوم ✓';
  const dayWord = n => n === 1 ? 'يوم' : n <= 10 ? 'أيام متتالية' : 'يومًا متتاليًا';

  /* ------------------------------------------------------------- capsule */
  window.tkCapsuleMarkup = function () {
    const list = tasks(); if (!list.length) return '';
    return '<button class="tk-cap" id="tk-cap" onclick="tkOpen()">' + capsuleInner(list) + '</button>';
  };
  function capsuleInner(list) {
    const s = summary(list), streak = Store.streak();
    return '<span class="tk-mini"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" class="bg"/><circle cx="22" cy="22" r="18" class="fg" style="' + ringStyle(s.done, s.total, 18) + '"/></svg><span>' + s.done + '/' + s.total + '</span></span>' +
      '<span class="tk-cap-t"><b>مهام اليوم</b><small>' + (s.done >= s.total ? 'أكملت مهام اليوم ✓' : 'باقي ' + (s.total - s.done) + (s.next ? ' · ' + esc(s.next.title.replace(' ×100', '')) : '')) + '</small></span>' +
      (streak ? '<span class="tk-fl">🔥 ' + streak + '</span>' : '') + uiIcon('arrow');
  }
  /** Updates the capsule in place (no element swap, so the home page does not reflow). */
  function refreshCapsule() {
    const cap = document.getElementById('tk-cap'); if (!cap) return;
    const list = tasks(); if (!list.length) return cap.remove();
    const html = capsuleInner(list); if (cap.dataset.html !== html) { cap.innerHTML = html; cap.dataset.html = html; }
  }

  /* -------------------------------------------------------- overlay sheet */
  const GRAD = '<svg width="0" height="0" class="tk-defs" aria-hidden="true"><defs><linearGradient id="tkg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3b4"/><stop offset="1" stop-color="#b48f48"/></linearGradient><linearGradient id="tkg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9ff3d0"/><stop offset=".5" stop-color="#f6e3b4"/><stop offset="1" stop-color="#d6b06a"/></linearGradient></defs></svg>';
  const Sheet = {
    wrap: null, body: null, view: '', from: '',
    isOpen() { return !!this.wrap; },
    /** Opens the overlay if needed, then shows `html` as the sheet content (cross-fading when a view was showing). */
    async show(view, html, bind) {
      const first = !this.wrap;
      if (first) {
        this.wrap = document.createElement('div'); this.wrap.className = 'tk-wrap';
        this.wrap.innerHTML = GRAD + '<div class="tk-sheet" role="dialog" aria-modal="true"><div class="tk-grip"></div><div class="tk-body"></div></div>';
        this.body = this.wrap.querySelector('.tk-body');
        this.wrap.addEventListener('click', e => { if (e.target === this.wrap) tkClose(); });
        // keep the page behind still: stop touches that are not on the sheet itself
        this.wrap.addEventListener('touchmove', e => { if (!e.target.closest('.tk-sheet')) e.preventDefault(); }, {passive: false});
        document.body.appendChild(this.wrap); document.body.classList.add('tk-open');
      } else {
        this.body.classList.add('swap'); await sleep(140);
        if (!this.body) return;
      }
      this.view = view; this.body.innerHTML = html; this.wrap.querySelector('.tk-sheet').scrollTop = 0; bind && bind(this.body);
      await frame(); if (!this.wrap) return;
      if (first) this.wrap.classList.add('up'); else this.body.classList.remove('swap');
    },
    async close() {
      const w = this.wrap; if (!w) return; this.wrap = this.body = null; this.view = '';
      w.classList.remove('up'); document.body.classList.remove('tk-open'); await sleep(380); w.remove(); refreshCapsule();
    },
  };

  /* ------------------------------------------------------------ list view */
  const CHK = '<span class="tk-chk" data-chk><svg viewBox="0 0 20 20"><path d="M4 10.5 L8.3 14.5 L16 6"/></svg></span>';
  function greeting() {
    const h = new Date().getHours(), name = safe(() => liveProfile()?.name) || '', who = name ? ' يا ' + esc(name) : '';
    return (h < 12 ? 'صباح الخير' : h < 18 ? 'مساء النور' : 'مساء الخير') + who + (h < 12 ? ' ☀️' : h < 18 ? ' 🌤️' : ' 🌙');
  }
  function itemHTML(t, isNext) {
    return '<button class="tk-it' + (t.done ? ' done' : '') + (t.lock ? ' lock' : '') + (isNext ? ' next' : '') + '" id="tk-' + t.id + '" data-id="' + t.id + '"><i class="tk-shine"></i><span class="tk-ic">' + uiIcon(t.icon) + '</span>' +
      '<span class="tk-t"><b>' + esc(t.title) + '</b><small>' + esc(t.sub) + '</small>' + (t.bar != null ? '<span class="tk-bar"><i style="width:' + t.bar + '%"></i></span>' : '') + '</span>' +
      (t.go ? '<span class="go">' + t.go + ' ←</span>' : t.lock ? '<span class="go lk">🔒</span>' : '') + CHK + '</button>';
  }
  function listHTML(list) {
    const s = summary(list), streak = Store.streak();
    return '<div class="tk-head"><div class="tk-hl"><h3>' + greeting() + '</h3><p>خطوات صغيرة اليوم… وأجرها كبير</p><span class="tk-streak"><i>🔥</i> ' + (streak ? streak + ' ' + dayWord(streak) : 'ابدأ سلسلتك اليوم') + '</span></div>' +
      '<div class="tk-ring"><svg viewBox="0 0 78 78"><circle class="bg" cx="39" cy="39" r="33"/><circle class="fg" cx="39" cy="39" r="33" style="' + ringStyle(0, 1, 33) + '"/></svg><span><b>' + s.done + '/' + s.total + '</b><small>مهام</small></span></div></div>' +
      '<div class="tk-list">' + list.map(t => itemHTML(t, s.next && t.id === s.next.id)).join('') + '</div>' +
      '<div class="tk-hadith">«أحبُّ الأعمالِ إلى الله أدومُها وإن قَلّ»<small>صحيح البخاري 6464 · صحيح مسلم 783</small></div>' +
      '<div class="tk-act"><button class="tk-cfg" data-cfg aria-label="تخصيص">' + uiIcon('settings') + '</button><button data-later>لاحقًا</button><button class="p" data-start>' + nextLabel(s) + '</button></div>';
  }
  async function showList(animate) {
    const list = tasks(), s = summary(list);
    await Sheet.show('list', listHTML(list), body => {
      body.querySelector('.tk-list').addEventListener('click', onItem);
      body.querySelector('[data-cfg]').onclick = () => showSettings(true);
      body.querySelector('[data-later]').onclick = () => tkClose();
      body.querySelector('[data-start]').onclick = () => { const n = summary(tasks()).next; if (n) runTask(n.id); else tkClose(); };
    });
    if (!Sheet.body) return;
    const items = [...Sheet.body.querySelectorAll('.tk-it')];
    if (animate) { for (const e of items) { await sleep(60); e.classList.add('in'); } await sleep(160); } else items.forEach(e => e.classList.add('in'));
    updateHeader(s);
    Store.patch(st => { st.seen = list.filter(t => t.done).map(t => t.id); });
  }
  function updateHeader(s = summary(tasks())) {
    const b = Sheet.body; if (!b || Sheet.view !== 'list') return;
    const fg = b.querySelector('.tk-ring .fg'); if (fg) fg.style.cssText = ringStyle(s.done, s.total, 33);
    const n = b.querySelector('.tk-ring b'); if (n) n.textContent = s.done + '/' + s.total;
    const start = b.querySelector('[data-start]'); if (start) start.textContent = nextLabel(s);
    b.querySelectorAll('.tk-it.next').forEach(e => e.classList.remove('next')); if (s.next) b.querySelector('#tk-' + s.next.id)?.classList.add('next');
  }
  function onItem(e) {
    const el = e.target.closest('.tk-it'); if (!el) return; const id = el.dataset.id;
    if (id === 'kahf' && e.target.closest('[data-chk]')) return complete('kahf');
    if (id === 'sebha') return sebhaTap();
    runTask(id);
  }
  function runTask(id) {
    const t = tasks().find(x => x.id === id); if (!t) return;
    if (t.lock) { sound('wrong', .4); const el = document.getElementById('tk-' + id); if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } return showSmallNotice('أذكار المساء تفتح بعد صلاة العصر'); }
    if (t.group) return t.done ? showSmallNotice('أتممتها اليوم ✓ الله يتقبّل') : Deck.open(id);
    if (id === 'sebha') return sebhaTap();
    if (t.done && id !== 'ch') return;
    Sheet.close();
    setTimeout(() => safe(() => { if (id === 'ward') wardHome(); else if (id === 'ch') challengeHome(); else if (id === 'kahf') openSmartSurah('kahf'); }), 260);
  }
  /** Marks a task done inside the open list and advances the ring. */
  async function complete(id, message) {
    if (id === 'kahf') safe(() => fridayKahf.finish());
    const st = Store.patch(s => { if (!s.done[id]) s.done[id] = Date.now(); if (!s.seen.includes(id)) s.seen.push(id); });
    const list = tasks(), t = list.find(x => x.id === id), el = Sheet.body?.querySelector('#tk-' + id);
    if (el && t) {
      el.classList.remove('next', 'lock'); el.classList.add('done');
      const small = el.querySelector('.tk-t small'); small.textContent = t.sub; small.hidden = false;
      el.querySelectorAll('.go,.tk-bar,.tk-sebha').forEach(x => x.remove());
      const r = el.getBoundingClientRect(), p = document.createElement('div'); p.className = 'tk-plus'; p.textContent = '+1'; p.style.left = (r.left + 28) + 'px'; p.style.top = r.top + 'px';
      document.body.appendChild(p); setTimeout(() => p.remove(), 900);
    }
    sound('correct', .8); buzz(25); await sleep(260); const s = summary(list); updateHeader(s); sound('coin', .5);
    if (message) toast(message[0], message[1]);
    if (s.done >= s.total && !st.celebrated) setTimeout(celebrate, 900);
  }
  function toast(title, sub) {
    document.querySelector('.tk-toast')?.remove();
    const t = document.createElement('div'); t.className = 'tk-toast'; t.innerHTML = '<span class="tk-toast-ic">✨</span><span><b>' + esc(title) + '</b><small>' + esc(sub || '') + '</small></span>';
    document.body.appendChild(t); frame().then(() => t.classList.add('on'));
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 450); }, 2600);
  }

  /* -------------------------------------------- tasbeeh inside its own card */
  function sebhaTap() {
    const el = Sheet.body?.querySelector('#tk-sebha'), t = tasks().find(x => x.id === 'sebha'); if (!el || !t || t.done) return;
    if (!el.querySelector('.tk-sebha')) {
      const small = el.querySelector('.tk-t small'); small.hidden = true;
      small.insertAdjacentHTML('afterend', '<span class="tk-sebha"><span class="tk-sb">سبحان الله وبحمده</span><b>0</b><small>/ 100</small></span>');
      if (!el.querySelector('.tk-bar')) el.querySelector('.tk-t').insertAdjacentHTML('beforeend', '<span class="tk-bar"><i style="width:0"></i></span>');
    }
    const st = Store.patch(s => { s.sebha = Math.min(100, (s.sebha || 0) + 1); });
    el.querySelector('.tk-sebha b').textContent = st.sebha; el.querySelector('.tk-bar i').style.width = st.sebha + '%';
    const btn = el.querySelector('.tk-sb'); btn.classList.remove('tap'); void btn.offsetWidth; btn.classList.add('tap');
    buzz(8); if (st.sebha % 10 === 0) sound('tick', .3);
    if (st.sebha >= 100) complete('sebha', ['ما شاء الله! 🌟', 'حُطّت خطاياك بإذن الله']);
  }

  /* ------------------------------------------ adhkar deck, in the same sheet */
  const Deck = {
    s: null,
    async open(id) {
      const body = Sheet.body, def = DEFS.find(d => d.id === id), list = Adhkar.items(def.group);
      if (!body || !list.length) return showSmallNotice('تعذر فتح الأذكار');
      const i = Math.min(Adhkar.firstOpen(def.group), list.length - 1), resumed = i > 0 || Adhkar.count(list[i], def.group) > 0;
      this.s = {id, group: def.group, list, i, n: Adhkar.count(list[i], def.group), busy: false};
      const sheet = body.parentElement; sheet.scrollTop = 0; sheet.classList.add('decking');
      body.querySelectorAll('.tk-it').forEach((e, k) => { if (e.dataset.id !== id) setTimeout(() => e.classList.add('away'), k * 35); });
      body.querySelector('#tk-' + id)?.classList.add('grow'); sound('chip', .5);
      await sleep(300); if (!Sheet.wrap || !this.s) return;
      const d = document.createElement('div'); d.className = 'tk-deck';
      d.innerHTML = '<div class="tk-dh"><button class="x" data-x aria-label="رجوع">✕</button><div class="tk-dt"><b>' + (id === 'pm' ? 'أذكار المساء 🌙' : 'أذكار الصباح ☀️') + '</b><small>اضغط على البطاقة للعدّ · اسحب يمين للرجوع</small></div>' +
        '<button class="x" data-mute aria-label="الصوت">' + (Store.settings().mute ? '🔇' : '🔊') + '</button><span class="n"></span></div><div class="tk-prog"><i></i></div><div class="tk-stack"></div>';
      sheet.appendChild(d);
      d.querySelector('[data-x]').onclick = () => this.close(false);
      d.querySelector('[data-mute]').onclick = e => { const s = Store.settings(); s.mute = !s.mute; Store.saveSettings(s); e.currentTarget.textContent = s.mute ? '🔇' : '🔊'; };
      this.render(); this.bindGestures(d.querySelector('.tk-stack'));
      await frame(); d.classList.add('on'); sound('pop', .5);
      setTimeout(() => { if (this.deckEl() === d && d.classList.contains('on')) sheet.classList.add('deck-on'); }, 420);
      if (resumed) { const r = document.createElement('div'); r.className = 'tk-resume'; r.textContent = '↩︎ كمّلنا من حيث وقفت · ' + (i + 1) + ' من ' + list.length; d.appendChild(r); await frame(); r.classList.add('on'); setTimeout(() => { r.classList.remove('on'); setTimeout(() => r.remove(), 350); }, 2300); }
    },
    deckEl() { return Sheet.wrap?.querySelector('.tk-deck'); },
    /* Every card carries the same layout (title, text, reference, counter), so a card
       moving up the stack never re-flows. Cards behind the top one show only their
       shell; their content fades in as they reach the front. The stack is updated in
       place — cards are added or removed one at a time, never rebuilt. */
    card(it, depth, n) {
      const c = Adhkar.target(it), q = /^(routine-kursi|surah-)/.test(it.id), len = (it.text || '').length;
      return '<div class="tk-card" data-d="' + depth + '" data-key="' + esc(it.id) + '"><div class="ttl"><span>' + esc(it.title) + '</span><i>' + (c > 1 ? c + ' مرات' : 'مرة واحدة') + '</i></div>' +
        '<div class="txt' + (q ? ' q' : '') + (len > 330 ? ' xs' : len > 200 ? ' sm' : '') + '">' + esc(it.text) + '</div>' + (it.reference ? '<div class="ref">📖 ' + esc(westDigits(it.reference)) + '</div>' : '<div class="ref"></div>') +
        '<div class="tk-tap"><span class="tk-cnt" aria-hidden="true"><svg viewBox="0 0 112 112"><circle class="bg" cx="56" cy="56" r="52"/><circle class="fg" cx="56" cy="56" r="52" style="stroke-dasharray:326.73;stroke-dashoffset:' + (326.73 * (1 - Math.min(n, c) / c)).toFixed(2) + '"/></svg><span>' + n + '</span><small>/ ' + c + '</small></span></div></div>';
    },
    cardAt(k, depth) { const s = this.s, it = s.list[k]; if (!it) return null; const t = document.createElement('div'); t.innerHTML = this.card(it, depth, Adhkar.count(it, s.group)); return t.firstChild; },
    top() { return this.deckEl()?.querySelector('.tk-card[data-d="0"]:not(.fly):not(.out)'); },
    header() {
      const s = this.s, d = this.deckEl(); if (!s || !d) return;
      d.querySelector('.n').textContent = Math.min(s.i + 1, s.list.length) + '/' + s.list.length;
      d.querySelector('.tk-prog i').style.width = (100 * s.i / s.list.length) + '%';
    },
    render() {
      const s = this.s, d = this.deckEl(); if (!s || !d) return;
      const stack = d.querySelector('.tk-stack'); stack.textContent = '';
      for (const k of [3, 2, 1, 0]) { const el = this.cardAt(s.i + k, k); if (el) stack.appendChild(el); }
      this.header();
    },
    async tick() {
      const s = this.s, card = this.top(); if (!s || s.busy || !card) return;
      const it = s.list[s.i], c = Adhkar.target(it); if (s.n >= c) return this.next();
      s.n++; Adhkar.set(it, s.group, s.n);
      const cnt = card.querySelector('.tk-cnt'); cnt.querySelector('span').textContent = s.n; cnt.querySelector('.fg').style.strokeDashoffset = (326.73 * (1 - s.n / c)).toFixed(2);
      cnt.classList.remove('tap'); void cnt.offsetWidth; cnt.classList.add('tap');
      const r = document.createElement('i'); r.className = 'tk-ripple'; cnt.parentElement.appendChild(r); setTimeout(() => r.remove(), 600);
      sound('tick', .3); buzz(10);
      if (s.n >= c) { await sleep(240); this.next(); }
    },
    async next() {
      const s = this.s, d = this.deckEl(), card = this.top(); if (!s || s.busy || !d || !card) return; s.busy = true;
      Adhkar.set(s.list[s.i], s.group, Adhkar.target(s.list[s.i])); sound('lock', .5);
      const stack = d.querySelector('.tk-stack');
      card.classList.add('fly');
      stack.querySelectorAll('.tk-card:not(.fly)').forEach(e => { e.dataset.d = +e.dataset.d - 1; });
      const back = this.cardAt(s.i + 4, 3); if (back) stack.prepend(back);
      s.i++; s.n = s.i < s.list.length ? Adhkar.count(s.list[s.i], s.group) : 0; this.header();
      if (s.i >= s.list.length) { await sleep(380); card.remove(); s.busy = false; return this.finish(); }
      await sleep(300); if (this.s !== s) return; s.busy = false;
      setTimeout(() => card.remove(), 250);
    },
    async back() {
      const s = this.s, d = this.deckEl(); if (!s || s.busy || s.i === 0 || !d) return; s.busy = true; sound('chip', .45);
      const stack = d.querySelector('.tk-stack');
      s.i--; s.n = Adhkar.target(s.list[s.i]); Adhkar.set(s.list[s.i], s.group, s.n);
      const card = this.cardAt(s.i, 0); card.classList.add('in-left'); card.insertAdjacentHTML('beforeend', '<span class="tk-donetag">✓ قلته</span>');
      stack.querySelectorAll('.tk-card').forEach(e => { const k = +e.dataset.d + 1; if (k > 3) e.remove(); else e.dataset.d = k; });
      stack.appendChild(card); this.header();
      await frame(); card.classList.remove('in-left');
      await sleep(420); s.busy = false;
    },
    // tap anywhere on the card counts; swipe right → previous dhikr; swipe left once the count is complete → next
    bindGestures(stack) {
      let x0 = null, y0 = 0, card = null, swiped = false;
      stack.addEventListener('click', e => { if (swiped) { swiped = false; return; } const c = e.target.closest('.tk-card'); if (c && c === this.top()) this.tick(); });
      stack.addEventListener('touchstart', e => { swiped = false; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; card = this.top(); }, {passive: true});
      stack.addEventListener('touchmove', e => {
        if (x0 == null || !card) return; const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
        if (Math.abs(dy) > Math.abs(dx) * 1.2) return; if (Math.abs(dx) > 10) swiped = true;
        card.style.transition = 'none'; card.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 25) + 'deg)';
      }, {passive: true});
      stack.addEventListener('touchend', e => {
        if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (card) { card.style.transition = ''; card.style.transform = ''; }
        if (swiped) setTimeout(() => { swiped = false; }, 350);
        const s = this.s; if (dx > 70) this.back(); else if (dx < -70 && s && s.n >= Adhkar.target(s.list[s.i])) this.next();
      });
    },
    async finish() {
      const s = this.s, d = this.deckEl(); if (!s || !d) return; const n = s.list.length, pm = s.id === 'pm', id = s.id;
      d.querySelector('.tk-prog i').style.width = '100%'; d.querySelector('.n').textContent = n + '/' + n;
      d.querySelector('.tk-stack').innerHTML = '<div class="tk-fin"><div class="sun">' + (pm ? '🌙' : '☀️') + '</div><h3>أتممت ' + (pm ? 'أذكار المساء' : 'أذكار الصباح') + '</h3><p>' + (pm ? 'في حفظ الله ورعايته الليلة' : 'في حفظ الله ورعايته اليوم') + ' 🤍</p><span class="badge">✓ إنجاز جديد · ' + n + ' ذكرًا</span></div>';
      await frame(); d.querySelector('.tk-fin')?.classList.add('on'); sound('total', .7); safe(() => lvConfetti());
      await sleep(2300); if (this.s !== s) return; await this.close(true);
      complete(id, [DONE_TEXT[id], 'الله يتقبّل منك']);
    },
    async close(done) {
      const d = this.deckEl(), body = Sheet.body, id = this.s?.id; this.s = null; if (!d || !body) return;
      body.parentElement.classList.remove('deck-on'); d.classList.remove('on'); await sleep(300); d.remove(); if (!Sheet.body) return;
      if (!done) { const t = tasks().find(x => x.id === id), el = body.querySelector('#tk-' + id); if (t && el) { el.outerHTML = itemHTML(t, false); body.querySelector('#tk-' + id).classList.add('in'); } }
      body.querySelectorAll('.tk-it').forEach((e, k) => { e.classList.remove('grow'); setTimeout(() => e.classList.remove('away'), k * 45); });
      body.parentElement.classList.remove('decking'); updateHeader();
    },
  };

  /* -------------------------------------------------------- settings view */
  function settingsHTML() {
    const s = Store.settings(), kinds = safe(() => dailyKinds()) || {};
    const row = (key, icon, label, on, extra = '') => '<button class="tk-row" data-k="' + key + '"><span class="tk-ic sm">' + uiIcon(icon) + '</span><span class="tk-rl">' + label + '</span>' + extra + '<i class="tk-sw' + (on ? '' : ' off') + '"></i></button>';
    return '<div class="tk-cus"><h3>خصّص مهامك</h3><p class="tk-sub">اختر مهامك اليومية</p><h4>المهام</h4>' +
      DEFS.map(d => row('t-' + d.id, d.icon, d.title + (d.friday ? ' (الجمعة)' : ''), s.on[d.id])).join('') +
      '<h4>التذكير</h4>' + row('r-morning', 'bell', 'تذكير بأذكار الصباح', kinds.morning, '<span class="tk-time">5:00 ص</span>') + row('r-evening', 'bell', 'تذكير بأذكار المساء', kinds.evening, '<span class="tk-time">5:00 م</span>') +
      '<h4>متى تطلع القائمة؟</h4>' + row('auto', 'sun', 'أول ما أفتح التطبيق (مرة في اليوم)', s.auto) +
      '<div class="tk-act"><button class="p" data-done>تم</button></div></div>';
  }
  async function showSettings(fromList) {
    Sheet.from = fromList ? 'list' : '';
    await Sheet.show('settings', settingsHTML(), body => {
      body.querySelector('[data-done]').onclick = () => leaveSettings();
      body.querySelector('.tk-cus').addEventListener('click', e => {
        const r = e.target.closest('.tk-row'); if (!r) return;
        const k = r.dataset.k, sw = r.querySelector('.tk-sw'), on = sw.classList.contains('off'), cur = Store.settings();
        if (k.startsWith('t-')) { cur.on[k.slice(2)] = on; if (!Object.values(cur.on).some(Boolean)) return showSmallNotice('خلّ مهمة وحدة على الأقل'); }
        else if (k === 'auto') cur.auto = on;
        else if (k.startsWith('r-') && safe(() => setDailyKind(k.slice(2), on)) === false) return showSmallNotice('فعّل الإشعارات من إعدادات الجوال');
        Store.saveSettings(cur); sw.classList.toggle('off', !on); sound('pop', .4);
      });
    });
  }
  /* First meeting (new install or an update that brings daily tasks): the user picks
     their tasks and reminders first; nothing is saved until «تأكيد وحفظ». */
  async function showSetup() {
    const draft = Store.settings(), kinds = safe(() => dailyKinds()) || {}, rem = {morning: !!kinds.morning, evening: !!kinds.evening};
    let i = 0;
    const row = (key, icon, label, on, extra = '') => '<button class="tk-row" style="--i:' + (i++) + '" data-k="' + key + '"><span class="tk-ic sm">' + uiIcon(icon) + '</span><span class="tk-rl">' + label + '</span>' + extra + '<i class="tk-sw' + (on ? '' : ' off') + '"></i></button>';
    const html = '<div class="tk-cus setup"><span class="tk-new">✨ جديد في مصحفي</span><h3>مهامي اليومية</h3><p class="tk-sub">اختر اللي تبي تسويه كل يوم، ونذكّرك فيه أول ما تفتح التطبيق. تقدر تعدّلها بعدين من ⚙️</p><h4>المهام</h4>' +
      DEFS.map(d => row('t-' + d.id, d.icon, d.title + (d.friday ? ' (الجمعة)' : ''), draft.on[d.id])).join('') +
      '<h4>التذكير</h4>' + row('r-morning', 'bell', 'تذكير بأذكار الصباح', rem.morning, '<span class="tk-time">5:00 ص</span>') + row('r-evening', 'bell', 'تذكير بأذكار المساء', rem.evening, '<span class="tk-time">5:00 م</span>') +
      '<h4>متى تطلع القائمة؟</h4>' + row('auto', 'sun', 'أول ما أفتح التطبيق (مرة في اليوم)', draft.auto) +
      '<div class="tk-act"><button data-later>لاحقًا</button><button class="p" data-save>تأكيد وحفظ ✓</button></div></div>';
    await Sheet.show('setup', html, body => {
      body.querySelector('.tk-cus').addEventListener('click', e => {
        const r = e.target.closest('.tk-row'); if (!r) return;
        const k = r.dataset.k, sw = r.querySelector('.tk-sw'), on = sw.classList.contains('off');
        if (k.startsWith('t-')) { const next = Object.assign({}, draft.on, {[k.slice(2)]: on}); if (!Object.values(next).some(Boolean)) return showSmallNotice('خلّ مهمة وحدة على الأقل'); draft.on = next; }
        else if (k === 'auto') draft.auto = on; else rem[k.slice(2)] = on;
        sw.classList.toggle('off', !on); sound('pop', .4); buzz(6);
      });
      body.querySelector('[data-later]').onclick = () => Sheet.close();
      body.querySelector('[data-save]').onclick = async () => {
        for (const k of ['morning', 'evening']) if (rem[k] !== !!kinds[k] && safe(() => setDailyKind(k, rem[k])) === false) { showSmallNotice('فعّل الإشعارات من إعدادات الجوال'); rem[k] = false; }
        draft.setup = true; Store.saveSettings(draft); Store.patch(st => { st.shown = true; });
        sound('lock', .5); buzz(12); refreshCapsule();
        if (!tasks().length) return Sheet.close();
        await showList(true);
      };
    });
  }
  function leaveSettings() { if (Sheet.from === 'list') showList(false); else Sheet.close(); }

  /* ------------------------------------------------------------ all done */
  async function celebrate() {
    if (Store.state().celebrated || document.getElementById('tk-all')) return;
    Store.patch(s => { s.celebrated = true; });
    const sk = readJSON('tkStreak', {last: '', n: 0}), before = sk.last === yesterday() ? sk.n : sk.last === today() ? Math.max(0, sk.n - 1) : 0, after = before + 1;
    if (sk.last !== today()) saveJSON('tkStreak', {last: today(), n: after});
    await Sheet.close();
    const names = uiWeekdayInitials(), wd = new Date().getDay();
    const week = Array.from({length: 7}, (_, k) => { const ago = 6 - k, lit = ago > 0 && ago < after; return '<i class="' + (lit ? 'on' : '') + (ago === 0 ? ' now' : '') + '">' + (lit ? '🔥' : names[(wd - ago + 7) % 7]) + '</i>'; }).join('');
    const a = document.createElement('div'); a.className = 'tk-all'; a.id = 'tk-all';
    a.innerHTML = GRAD + '<div class="tk-big"><svg viewBox="0 0 190 190"><circle class="bg" cx="95" cy="95" r="86"/><circle class="fg" cx="95" cy="95" r="86"/></svg><span>🏆</span><div class="tk-burst">' + Array.from({length: 14}, (_, i) => '<i style="--r:' + (i * 360 / 14) + 'deg"></i>').join('') + '</div></div>' +
      '<h2>أكملت مهام اليوم! 🎉</h2><p>ما شاء الله تبارك الله، الله يتقبل منك</p><div class="tk-flip">🔥 <em>' + before + '</em> ' + dayWord(after) + '</div><div class="tk-week">' + week + '</div>' +
      '<div class="tk-act"><button data-close>إغلاق</button><button class="p" data-share>شارك إنجازك ✨</button></div>';
    a.querySelector('[data-close]').onclick = closeCelebration;
    a.querySelector('[data-share]').onclick = () => { const txt = 'أكملت مهام اليوم في تطبيق مصحفي 🤍 🔥 ' + after + ' ' + dayWord(after) + '\nhttps://mushafiapp.com'; safe(() => typeof liveShareText === 'function' ? liveShareText(txt) : navigator.share && navigator.share({text: txt})); };
    document.body.appendChild(a); await frame(); a.classList.add('on'); sound('total', .8);
    await sleep(200); a.querySelector('.tk-big .fg').style.strokeDashoffset = '0';
    await sleep(1100); sound('confetti'); safe(() => lvConfetti());
    await sleep(450); if (!a.isConnected) return;
    const em = a.querySelector('.tk-flip em'); em.classList.add('f'); setTimeout(() => { em.textContent = after; }, 300); sound('star2');
    const now = a.querySelector('.tk-week .now'); now.classList.add('on'); now.textContent = '🔥';
    refreshCapsule();
  }
  function closeCelebration() { const a = document.getElementById('tk-all'); if (!a) return; a.classList.remove('on'); setTimeout(() => a.remove(), 380); refreshCapsule(); }

  /* ---------------------------------------------------------- public API */
  window.tkOpen = async function (auto) {
    if (Sheet.isOpen()) return;
    safe(() => lvAudioInit());
    if (auto) Store.patch(s => { s.shown = true; });
    if (!Store.settings().setup) { sound('pop', .5); return showSetup(); }
    const list = tasks(); if (!list.length) return showSettings(false);
    sound('pop', .5); await showList(true);
  };
  window.tkSettings = () => showSettings(Sheet.isOpen() && Sheet.view === 'list');
  /** Closes the innermost layer: deck → list, settings → list (when opened from it), else the sheet. */
  window.tkClose = function () {
    if (!Sheet.isOpen()) return;
    if (Deck.s) return Deck.close(false);
    if (Sheet.view === 'settings') return leaveSettings();
    Sheet.close();
  };
  /** Called after the home page is laid out: keeps the capsule current, greets finished tasks, opens once a day. */
  window.tkHomeHook = function () {
    const list = tasks(); if (!list.length) return;
    const before = Store.state(), st = sync(list), fresh = list.filter(t => t.done && !before.seen.includes(t.id));
    refreshCapsule();
    if (fresh.length && before.shown && !Sheet.isOpen()) {
      const left = list.filter(t => !t.done).length, t = fresh[0];
      setTimeout(() => toast(DONE_TEXT[t.id] || ('أكملت ' + t.title + ' ✓'), left ? 'باقي ' + left + (left === 1 ? ' مهمة' : ' مهام') : 'أكملت كل المهام 🎉'), 500);
    }
    Store.patch(s => { s.seen = list.filter(t => t.done).map(t => t.id); });
    autoShow(launched ? 700 : 0);
  };

  /* The automatic open (and the all-done celebration) waits for the opening
     screen: it plays only once the curtain has faded, never under it. */
  let launched = typeof hlLaunchDone !== 'undefined' && hlLaunchDone, autoTimer = 0;
  function homeFree() {
    const root = document.documentElement;
    return launched && !document.hidden && view === 'home' && !window.activeSheet && !Sheet.isOpen()
      && !root.classList.contains('app-booting') && !root.classList.contains('welcome-pending')
      && localStorage.mushafiFirstTourPending !== '1'
      && !document.querySelector('.feature-sheet,.dev-intro,.first-tour,.t2,#tk-all,.ac-wrap,.rate-overlay,.wn');
  }
  function autoShow(delay) {
    clearTimeout(autoTimer);
    if (!launched) return;
    autoTimer = setTimeout(() => {
      if (!window.acHold && document.readyState !== 'complete') { autoShow(300); return; }   // app-cards.js is still on its way
      if (!homeFree() || window.acHold?.()) return;   // one greeting per opening (app-cards.js)
      const list = tasks(); if (!list.length) return;
      const st = Store.state();
      if (list.every(t => t.done)) { if (!st.celebrated) celebrate(); return; }
      if (Store.settings().auto && !st.shown) tkOpen(true);
    }, delay);
  }
  const previousLaunch = window.onMushafiLaunchDone;
  window.onMushafiLaunchDone = function (...args) {
    const out = previousLaunch ? previousLaunch.apply(this, args) : undefined;
    launched = true; autoShow(450);
    return out;
  };
  if (previousLaunch && previousLaunch.devIntro) window.onMushafiLaunchDone.devIntro = true;
  const previousResume = window.onMushafiResumeHome;
  // called by the native shell when the opening screen comes back after a long absence
  window.onMushafiResumeHome = function (...args) {
    launched = false; clearTimeout(autoTimer);
    if (document.getElementById('tk-all')) closeCelebration();
    if (Sheet.isOpen()) Sheet.close();
    return previousResume ? previousResume.apply(this, args) : undefined;
  };
  // first run: the tasks follow the app tour instead of covering it
  if (typeof window.finishFirstTour === 'function') {
    const previousTour = window.finishFirstTour;
    window.finishFirstTour = function (...args) { const out = previousTour.apply(this, args); autoShow(2600); return out; };
  }

  const previousBack = window.handleNativeBack;
  window.handleNativeBack = function (...args) {
    if (document.getElementById('tk-all')) { closeCelebration(); return true; }
    if (Sheet.isOpen()) { tkClose(); return true; }
    return previousBack ? previousBack.apply(this, args) : false;
  };
  // the home page may have been laid out before this file loaded
  function bootstrap() {
    if (view !== 'home' || !document.querySelector('.hl-sky')) return;
    if (!document.getElementById('tk-cap')) { const q = document.querySelector('.hl-quick'), html = tkCapsuleMarkup(); if (q && html) q.insertAdjacentHTML('afterend', html); else if (html) document.querySelector('.hc-i[data-k="tasks"]:empty')?.insertAdjacentHTML('beforeend', html); }
    tkHomeHook();
  }
  if (document.readyState === 'complete') setTimeout(bootstrap, 300); else window.addEventListener('load', () => setTimeout(bootstrap, 300));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && view === 'home' && !Sheet.isOpen()) tkHomeHook(); });
})();
