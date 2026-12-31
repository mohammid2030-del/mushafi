'use strict';
/* Cards that greet the person on Home, at most one per opening of the app, in this order:
   –. news    – «الجديد في مصحفي», once after an update (never on a first install); before everything else (acHold)
   0. friday  – on Friday from Fajr to Maghrib until Al-Kahf is read; it takes the opening before the tasks list (acHold)
   –. times   – outside Saudi Arabia, once: the times are now each country's own, and where to check them; not for whoever
                saw that card in «الجديد في مصحفي»
   1. iqama   – outside Saudi Arabia, asks once for the mosque's iqama times («لا أرغب» turns the iqama alerts off)
   2. ch      – every third opening of the day until today's challenge is played
   3. ehsan   – every five days, inside Saudi Arabia only (ehsanAvailable)
   4. rating  – app-rating.js decides when it is due
   They never cover the daily tasks, the first tour or any open sheet; a card that finds no room waits for the next opening. */
(() => {
  const KEY = 'mushafi.cards.v1', AWAY = 10000, EHSAN_DAYS = 5, CH_EVERY = 3, STEP = 5, FIRST = 10, MAX = 60;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const patch = fn => { const s = load(); fn(s); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} return s; };
  const civil = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  const T = (s, ...a) => a.reduce((t, x, i) => t.replace('{' + i + '}', x), uiTranslate(s)), haptic = n => { try { window.AndroidReader?.haptic?.(n); } catch (e) {} };

  /* ------------------------------------------------ when */
  let used = true, shown = false, tasksSeen = false, timer = 0, tries = 0, hiddenAt = 0;
  function opened() {
    const day = civil();
    patch(s => { if (s.day !== day) { s.day = day; s.opens = 0; s.ch = 0; } s.opens++; if (s.first == null) s.first = day; });
    used = false; shown = false; tasksSeen = false; tries = 0; wait(1800);
  }
  function wait(ms) { clearTimeout(timer); timer = setTimeout(attempt, ms); }
  function free() {
    const root = document.documentElement;
    try { if (localStorage.mushafiWelcomeCompleted !== '1' || localStorage.mushafiFirstTourPending === '1') return false; } catch (e) { return false; }
    return !document.hidden && view === 'home' && !window.activeSheet && !root.classList.contains('app-booting') && !root.classList.contains('welcome-pending')
      && !document.body.classList.contains('onboarding-mode') && !document.body.classList.contains('tk-open')
      && !document.querySelector('.tk-wrap,#tk-all,.feature-sheet,.dev-intro,.first-tour,.t2,#wv2,.hj-dialog,.ac-wrap,.rate-overlay,[role="dialog"][aria-modal="true"]');
  }
  function attempt() {
    if (used || document.hidden) return;
    if (document.querySelector('.tk-wrap,#tk-all')) tasksSeen = true;
    if (free()) {
      const card = due();
      if (!card) return;
      used = true; shown = true; clearTimeout(timer); show[card]();
      return;
    }
    if (++tries < 90) wait(2000);
  }
  function due() {
    if (!tasksSeen && newsDue()) return 'news';
    if (!tasksSeen && fridayDue()) return 'friday';
    if (timesDue()) return 'times';
    if (iqamaDue()) return 'iqama';
    if (tasksSeen) return null;   // the tasks list was this opening's card
    if (challengeDue()) return 'ch';
    if (ehsanDue()) return 'ehsan';
    if (typeof rateDue === 'function' && rateDue()) return 'rating';
    return null;
  }

  /* ------------------------------------------------ what's new */
  const WHATS_NEW = '3.1.77', NEWS_KEY = 'mushafi.whatsNew.v1', NEWS_MAX = 2;   // the release the cards in whats-new.js speak of
  const news = () => { try { return JSON.parse(localStorage.getItem(NEWS_KEY)) || {}; } catch (e) { return {}; } };
  const newsSave = s => { try { localStorage.setItem(NEWS_KEY, JSON.stringify(s)); } catch (e) {} };
  const newsSeen = () => newsSave({seen: WHATS_NEW});
  const release = v => String(v || '').split('.').reduce((n, x) => n * 1000 + (+x || 0), 0), newsOld = s => release(s.seen) >= release(WHATS_NEW);
  // Someone who has not been through the welcome yet is new here: for them nothing has changed.
  try { if (localStorage.mushafiWelcomeCompleted !== '1' && !newsOld(news())) { newsSeen(); patch(s => { s.times = 1; }); } } catch (e) {}
  /** Until it is touched or closed; if something else takes the screen first, once more at the next opening. */
  function newsDue() { const s = news(); return !newsOld(s) && !(s.of === WHATS_NEW && s.shows >= NEWS_MAX); }
  window.openWhatsNew = () => MushafiData.load('whatsNew').then(() => whatsNew.open(newsSeen)).catch(() => showSmallNotice('تعذر فتح الشاشة الآن'));

  /* ------------------------------------------------ prayer times abroad */
  /** What the person abroad should know of their own settings; the same words here and in «الجديد في مصحفي». */
  window.timesAbroad = {
    away() { try { const s = readPrayerData().settings; return !!s.confirmed && s.timezone !== 'Asia/Riyadh'; } catch (e) { return false; } },
    words() {
      const s = readPrayerData().settings;
      if (!prayerIsAuto(s)) return 'اخترت طريقة الحساب بنفسك. جرّب «تلقائي حسب المنطقة»، ثم قارن الأوقات بمسجدك.';
      if (Object.values(s.offsets || {}).some(Number)) return 'عدّلت بعض الدقائق بنفسك من قبل. راجعها، فقد لا تحتاج إليها الآن.';
      return 'أنت على التلقائي، فلا تحتاج إلى تغيير شيء. وللتأكد، قارن الأوقات بمسجدك.';
    },
    seen() { if (!load().times) patch(s => { s.times = 1; }); }
  };
  const timesDue = () => !load().times && timesAbroad.away();

  /* ------------------------------------------------ Friday */
  const FKEY = 'mushafi.friday.v1', FIRST_PAGE = 293, PAGES = 12, READ_MS = 6000, F_MAX = 3, MIN = 60000;
  const fClock = () => { try { return smartContext(); } catch (e) { const d = new Date(); return {date: '', friday: d.getDay() === 5}; } };
  /** Today's record. A new day starts an empty one, so nothing is carried to the next Friday. */
  function fState() {
    const day = fClock().date, blank = {day, pages: [], done: false, ck: {}, sal: 0, shows: 0, at: 0};
    try { const s = JSON.parse(localStorage.getItem(FKEY)); return s && s.day === day ? {...blank, ...s} : blank; } catch (e) { return blank; }
  }
  const fPatch = fn => { const s = fState(); fn(s); try { localStorage.setItem(FKEY, JSON.stringify(s)); } catch (e) {} return s; };
  /** Fajr, Dhuhr and Maghrib of today in the person's city; usual hours while no city is chosen. */
  function fTimes() {
    const at = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return +d; };
    try { const day = fClock().date, t = (readPrayerData().days || []).find(d => d.date === day); if (t && [t.fajr, t.dhuhr, t.maghrib].every(Number.isFinite)) return {fajr: t.fajr, dhuhr: t.dhuhr, maghrib: t.maghrib, real: true}; } catch (e) {}
    return {fajr: at(5, 0), dhuhr: at(12, 0), maghrib: at(18, 0), real: false};
  }
  function kahfDone() {
    const s = fState(); if (s.done) return true;
    try { if (smartProgress().days[s.day]?.kahf) return true; } catch (e) {}
    return false;
  }
  function kahfFinish(on = true) {
    fPatch(s => { s.done = on; });
    try { smartMark('kahf', fClock().date, on); } catch (e) {}
    if (!on) try { const t = readJSON('tkState', null); if (t?.done?.kahf) { delete t.done.kahf; saveJSON('tkState', t); } } catch (e) {}
  }
  const kahfNext = () => { const p = fState().pages; for (let n = FIRST_PAGE; n < FIRST_PAGE + PAGES; n++) if (!p.includes(n)) return n; return FIRST_PAGE; };
  function fridayDue() {
    if (!dailyReminderContent?.friday || !fClock().friday || kahfDone()) return false;
    const now = Date.now(), t = fTimes(), s = fState();
    if (now < t.fajr || now >= t.maghrib || (now >= t.dhuhr - 30 * MIN && now < t.dhuhr + 60 * MIN)) return false;   // not during the khutbah and the prayer
    return s.shows < F_MAX && (!s.shows || load().opens - s.at >= 3 || load().opens < s.at);
  }
  /** A page of Al-Kahf counts once it has stayed on screen for a few seconds, wherever it was opened from. */
  let readTimer = 0;
  function kahfWatch() {
    clearTimeout(readTimer);
    if (document.hidden || view !== 'reader' || !fClock().friday) return;
    const shownNow = () => { try { return visiblePageNumbers(); } catch (e) { return [pageNumber]; } }, pages = shownNow(), mine = pages.filter(p => p >= FIRST_PAGE && p < FIRST_PAGE + PAGES);
    if (!mine.length) return;
    readTimer = setTimeout(() => {
      if (document.hidden || view !== 'reader' || shownNow().join() !== pages.join() || !fClock().friday) return;
      const s = fPatch(x => { x.pages = [...new Set([...x.pages, ...mine])].sort((a, b) => a - b); });
      if (s.pages.length === PAGES && !kahfDone()) kahfFinish();
    }, READ_MS * mine.length);
  }
  window.fridayKahf = {done: kahfDone, finish: () => { if (fClock().friday && !kahfDone()) kahfFinish(); }, next: () => fClock().friday && !kahfDone() ? kahfNext() : FIRST_PAGE, pages: () => fClock().friday ? fState().pages : []};
  /** True while the daily tasks list must wait for another opening. */
  window.acHold = () => shown || (!tasksSeen && (newsDue() || fridayDue() || timesDue()));

  /* ------------------------------------------------ iqama */
  /** Only where the times are still the app's estimate: a value the person set is never questioned. */
  function iqamaDue() {
    if (load().iqama) return false;
    let s; try { s = readPrayerData().settings; } catch (e) { return false; }
    if (!s?.confirmed || (s.timezone === 'Asia/Riyadh' && ehsanInSaudi(Number(s.latitude), Number(s.longitude)))) return false;
    const base = prayerIqamaDefaults(s.timezone);
    return prayerKeys.every((k, i) => s.prayers[k].iqama === base[i]);
  }
  const iqamaAnswered = answer => patch(s => { s.iqama = answer; });
  function saveIqama(values) {
    const x = copyPrayerSettings();
    prayerKeys.forEach((k, i) => { x.prayers[k].iqama = values[i]; if (values[i]) x.prayers[k].reminder = true; });
    x.fajrIqamaAuto = false;
    if (!savePrayerConfig(x)) return false;
    iqamaAnswered(values.some(Boolean) ? 'set' : 'off'); return true;
  }

  /* ------------------------------------------------ challenge */
  function challengePlayed() {
    if (typeof lvDailyToday !== 'function' || typeof ChallengeCore === 'undefined' || lvDailyToday()) return true;
    try { if (challengeProgress().daily[ChallengeCore.day()]) return true; } catch (e) {}
    try { const c = JSON.parse(sessionStorage.hxChallenge || 'null'); return !!(c && c.day === ChallengeCore.day() && c.j?.done); } catch (e) { return false; }
  }
  function challengeDue() { const s = load(); return navigator.onLine !== false && s.opens - (s.ch || 0) >= CH_EVERY && !challengePlayed(); }
  function challengePlay() {
    if (typeof liveProfile === 'function' && !liveProfile()) return challengeHome();
    challengeOrigin = 'home'; lvNavStack = ['home']; lvNavCur = 'home'; lvProfileSync(); lvNavCur = 'daily'; LV_PAGES.daily();
  }

  /* ------------------------------------------------ Ehsan */
  function ehsanDue() {
    if (typeof ehsanAvailable !== 'function' || !ehsanAvailable() || !dailyReminderContent?.charity?.length) return false;
    const s = load(); return civil() - (s.ehsan ?? s.first ?? civil()) >= EHSAN_DAYS;
  }

  /* ------------------------------------------------ the sheet */
  function sheet(name, html, label) {
    document.querySelector('.ac-wrap')?.remove();
    const w = document.createElement('div'); w.className = 'ac-wrap ac-' + name; w.innerHTML = `<section class="ac-card" role="dialog" aria-modal="true" aria-label="${label}" tabindex="-1">${html}</section>`;
    w.addEventListener('click', e => { if (e.target === w) window.acClose(); });
    document.body.append(w); uiLocalize(w); const card = w.firstElementChild; card.focus({preventScroll: true}); return card;
  }
  window.acClose = function () {
    const w = document.querySelector('.ac-wrap:not(.out)'); if (!w) return false;
    w.classList.add('out'); setTimeout(() => w.remove(), 240); return true;
  };
  const later = '<button type="button" class="ac-no" data-later>لاحقًا</button>';
  const minutes = n => T(n <= 10 ? '{0} دقائق' : '{0} دقيقة').replace('{0}', n);

  /* The Friday card: three tabs over one sunrise. Everything in it is kept for the day. */
  function fridayCard() {
    const data = dailyReminderContent.friday, guide = dailyReminderContent.fridayGuide;
    fPatch(s => { s.shows++; s.at = load().opens; });
    const hadith = x => `<p class="fr-hadith" translate="no" lang="ar" dir="rtl">«${esc(x.text)}»</p>`, source = x => `<button type="button" class="fr-src" data-src="${esc(x.url)}">${esc(x.reference)}</button>`;
    const note = x => `<p class="fr-note">${esc(x.body)}</p>${source(x)}`;
    const card = sheet('friday', `<div class="fr-sky" aria-hidden="true"><svg viewBox="0 0 360 60" preserveAspectRatio="none"><path fill="#1b1720" d="M0 60V34C40 26 60 13 100 17c30 3 38 20 62 23h36c24-3 32-20 62-23 40-4 60 9 100 17v26z"/><path fill="#0d0b10" d="M0 60V47c60-9 90-3 130 3h100c40-6 70-12 130-3v13z"/></svg></div>
      <div class="fr-top"><span>اليوم الجمعة</span><span data-left hidden></span></div><h2>جمعتك، ذكر وطمأنينة</h2>
      <div class="fr-tabs" role="tablist">${[['kahf', 'الكهف'], ['sunan', 'السنن'], ['fadl', 'الفضل']].map(([k, n]) => `<button type="button" role="tab" data-tab="${k}">${n}</button>`).join('')}</div>
      <div class="fr-body" role="tabpanel"></div><button type="button" class="ac-no" data-later>لاحقًا</button>`, 'جمعتك، ذكر وطمأنينة');
    const body = card.querySelector('.fr-body'), later = card.querySelector('[data-later]');
    const tabs = {
      kahf() {
        const s = fState(), done = kahfDone(), n = done ? PAGES : s.pages.length, half = done && s.pages.length < PAGES;
        body.innerHTML = `<div class="fr-pages" role="progressbar" aria-valuemin="0" aria-valuemax="${PAGES}" aria-valuenow="${n}" aria-label="${esc(T('سورة الكهف'))}">${Array.from({length: PAGES}, (_, i) => `<i class="${done || s.pages.includes(FIRST_PAGE + i) ? 'on' : ''}"></i>`).join('')}</div>
          <div class="fr-count" data-no-translate><span>${esc(T('قرأت {0} من {1} صفحة', n, PAGES))}</span><span dir="ltr">${Math.round(n / PAGES * 100)}%</span></div>
          ${done ? `<h3 class="fr-end">أتممت سورة الكهف</h3><p class="fr-note">تقبّل الله منك</p><p class="fr-note">لن تظهر لك البطاقة إلى الجمعة القادمة.</p>${half ? '<button type="button" class="fr-undo" data-undo>لم أكملها بعد</button>' : ''}`
          : `<button type="button" class="ac-go" data-read data-no-translate>${esc(s.pages.length ? T('تابع القراءة من صفحة {0}', kahfNext()) : T('ابدأ القراءة'))}</button><div class="fr-two"><button type="button" data-listen>استمع إليها</button><button type="button" data-done>قرأتها ✓</button></div>`}
          <details class="fr-more"><summary>المصدر</summary>${note(guide[1])}</details>`;
        const on = (q, fn) => { const b = body.querySelector(q); if (b) b.onclick = fn; };
        on('[data-read]', () => { window.acClose(); openSmartSurah('kahf'); });
        on('[data-listen]', () => { window.acClose(); startFullSurah(surahReaderWith(18), 18, 'listen'); });
        on('[data-done]', () => { kahfFinish(); haptic(3); open('kahf'); });
        on('[data-undo]', () => { kahfFinish(false); haptic(0); open('kahf'); });
      },
      sunan() {
        const s = fState();
        body.innerHTML = data.sunan.map(x => `<div class="fr-sunnah${s.ck[x.id] ? ' on' : ''}"><button type="button" class="fr-ck" role="checkbox" aria-checked="${!!s.ck[x.id]}" data-ck="${x.id}"><u aria-hidden="true">✓</u><span>${esc(x.title)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span></button><button type="button" class="fr-why" aria-expanded="false" aria-label="${esc(T('المصدر'))}">${uiIcon('book')}</button><div class="fr-proof" hidden>${hadith(x)}${source(x)}${x.guide ? note(guide[x.guide]) : ''}</div></div>`).join('') +
          `<div class="fr-sal"><span><b>الصلاة على النبي ﷺ</b><small>اضغط مع كل صلاة</small></span><button type="button" data-sal aria-label="${esc(T('الصلاة على النبي ﷺ'))}">${s.sal}</button></div>
          <details class="fr-more"><summary>المزيد من آداب الجمعة</summary>${[guide[0], guide[2], guide[3]].map(x => `<h4>${esc(x.title)}</h4>${note(x)}`).join('')}</details>`;
        body.querySelectorAll('[data-ck]').forEach(b => b.onclick = () => { const id = b.dataset.ck, on = !fState().ck[id]; fPatch(x => { x.ck[id] = on; }); b.setAttribute('aria-checked', on); b.parentElement.classList.toggle('on', on); haptic(0); });
        body.querySelectorAll('.fr-why').forEach(b => b.onclick = () => { const p = b.nextElementSibling; p.hidden = !p.hidden; b.setAttribute('aria-expanded', !p.hidden); });
        const sal = body.querySelector('[data-sal]'); sal.onclick = () => { sal.textContent = fPatch(x => { x.sal++; }).sal; haptic(0); };
      },
      fadl() { body.innerHTML = data.virtues.map(x => `<article class="fr-virtue"><b>${esc(x.title)}</b>${hadith(x)}${source(x)}</article>`).join(''); }
    };
    function open(name) {
      card.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === name; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      tabs[name](); body.scrollTop = 0; later.textContent = kahfDone() ? 'تم' : 'لاحقًا';
      body.querySelectorAll('[data-src]').forEach(b => b.onclick = () => dailySource(b.dataset.src));
      uiLocalize(card);
    }
    const left = card.querySelector('[data-left]');
    const tick = () => {
      if (!left.isConnected) return clearInterval(clock);
      const t = fTimes(), m = Math.ceil((t.maghrib - Date.now()) / MIN);
      left.hidden = !t.real || m <= 0; left.textContent = m >= 60 ? T('المغرب بعد {0} س {1} د', Math.floor(m / 60), m % 60) : T('المغرب بعد {0} د', m);
    };
    left.setAttribute('data-no-translate', ''); const clock = setInterval(tick, 20000); tick();
    card.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { open(b.dataset.tab); haptic(0); });
    later.onclick = window.acClose; open('kahf');
  }

  const show = {
    news() {
      MushafiData.load('whatsNew').then(() => {
        if (!free()) { used = false; shown = false; wait(2000); return; }
        const s = news(); newsSave({...s, of: WHATS_NEW, shows: s.of === WHATS_NEW ? s.shows + 1 : 1});
        whatsNew.open(newsSeen);
      }).catch(() => {});
    },
    friday: fridayCard,
    times() {
      timesAbroad.seen();
      const card = sheet('times', `<svg class="ac-clock" viewBox="0 0 74 74" aria-hidden="true"><circle cx="37" cy="37" r="32"/><path d="M37 37V21"/><path class="ac-hand" d="M37 37h15"/></svg>
        <h2>مواقيت أدق خارج المملكة</h2><p>صار لكل بلد طريقته في الحساب.</p><p>${timesAbroad.words()}</p>
        <button type="button" class="ac-go" data-check>راجع إعدادات المواقيت</button><button type="button" class="ac-no" data-later>تم</button>`, 'مواقيت أدق خارج المملكة');
      card.querySelector('[data-check]').onclick = () => { window.acClose(); openPrayerSettings('location'); };
      card.querySelector('[data-later]').onclick = window.acClose;
    },
    iqama() {
      const values = [0, 0, 0, 0, 0], on = !!readPrayerData().settings.enabled;
      const card = sheet('iqama', `<svg class="ac-clock" viewBox="0 0 74 74" aria-hidden="true"><circle cx="37" cy="37" r="32"/><path d="M37 37V21"/><path class="ac-hand" d="M37 37h15"/></svg>
        <h2>متى تُقام الصلاة في مسجدك؟</h2><p>أدخل المدة بعد الأذان، وننبّهك قبل الإقامة.</p>
        <div class="ac-rows">${prayerKeys.map((k, i) => `<div class="ac-row" data-i="${i}"><b>${prayerNames[k]}</b><i class="ac-ok" aria-hidden="true">✓</i><button type="button" data-d="${STEP}" aria-label="زيادة">+</button><span class="ac-v" aria-live="polite">لم تُحدَّد</span><button type="button" data-d="-${STEP}" aria-label="إنقاص">−</button></div>`).join('')}</div>
        <button type="button" class="ac-go" data-save disabled>${on ? 'حفظ وتفعيل التنبيه' : 'حفظ'}</button><button type="button" class="ac-no" data-off>لا أرغب</button>
        <small class="ac-note">تقدر تغيّرها أي وقت من الإعدادات، في قسم «الصلاة والأذان».</small>`, 'الإقامة');
      card.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
        const r = b.parentElement, i = +r.dataset.i, d = +b.dataset.d;
        values[i] = d > 0 ? (values[i] ? Math.min(MAX, values[i] + STEP) : FIRST) : (values[i] === STEP ? 0 : Math.max(0, values[i] - STEP));
        r.classList.toggle('set', values[i] > 0); r.querySelector('.ac-v').textContent = values[i] ? minutes(values[i]) : T('لم تُحدَّد');
        card.querySelector('[data-save]').disabled = !values.some(Boolean); haptic(0);
      });
      card.querySelector('[data-save]').onclick = () => { if (saveIqama(values)) finished(card, 'حُفظت مدد الإقامة', on ? 'ننبّهك قبل الإقامة للصلوات التي حددتها فقط.' : 'فعّل تنبيهات الصلاة من الإعدادات ليصلك التنبيه قبل الإقامة.'); };
      card.querySelector('[data-off]').onclick = () => { if (saveIqama([0, 0, 0, 0, 0])) finished(card, 'لن تصلك تنبيهات الإقامة', 'تنبيهات الأذان تبقى كما هي. وإذا رغبت لاحقًا فأدخل المدد من الإعدادات.'); };
    },
    async ch() {
      patch(s => { s.ch = s.opens; });
      let q = null; try { const easy = (await challengeLoad()).filter(x => x.difficulty === 1 && x.question.length <= 60 && x.options.every(o => o.length <= 26)); q = easy[(civil() * 7 + load().opens) % easy.length]; } catch (e) {}
      if (!free()) return;
      const card = sheet('ch', `<div class="ac-cup" aria-hidden="true">🏆</div><h2>تحدّي اليوم بانتظارك</h2>
        <div class="ac-chips"><span>10 أسئلة</span><span>30 ثانية لكل سؤال</span><span>نفس الأسئلة للجميع</span></div>
        ${q ? `<small class="ac-try">جرّب سؤالًا على السريع</small><h3 class="ac-q">${esc(q.question)}</h3><div class="ac-opts">${q.options.map(o => `<button type="button">${esc(o)}</button>`).join('')}</div>` : ''}
        <button type="button" class="ac-go" data-play>العب تحدّي اليوم</button>${later}`, 'تحدّي اليوم');
      const opts = [...card.querySelectorAll('.ac-opts button')];
      opts.forEach((b, i) => b.onclick = () => { opts.forEach((x, j) => { x.disabled = true; if (j === q.correct) x.classList.add('ok'); else if (j === i) x.classList.add('bad'); }); haptic(i === q.correct ? 3 : 1); });
      card.querySelector('[data-play]').onclick = () => { window.acClose(); setTimeout(challengePlay, 180); };
      card.querySelector('[data-later]').onclick = window.acClose;
    },
    ehsan() {
      const list = dailyReminderContent.charity, n = load().ehsanN || 0, m = list[n % list.length];
      patch(s => { s.ehsan = civil(); s.ehsanN = n + 1; });
      const text = m.type === 'tip' ? `<p class="ac-tip">${esc(m.text)}</p>` : `<p class="ac-${m.type}" translate="no" lang="ar" dir="rtl">${m.type === 'ayah' ? '﴿' + esc(m.text) + '﴾' : '«' + esc(m.text) + '»'}</p><small class="ac-ref">${esc(m.reference)}</small>`;
      const card = sheet('ehsan', `<img src="images/ehsan-logo.png" alt="إحسان"><h2>${esc(m.title)}</h2>${text}<button type="button" class="ac-go" data-give>تبرّع عبر إحسان في ثوانٍ</button>${later}`, 'تبرّع عبر إحسان');
      card.querySelector('[data-give]').onclick = () => { window.acClose(); ehsanDonate(); };
      card.querySelector('[data-later]').onclick = window.acClose;
    },
    rating() { rateAsk(); }
  };
  function finished(card, title, text) {
    haptic(3);
    card.innerHTML = `<div class="ac-tick" aria-hidden="true">✓</div><h2>${title}</h2><p>${text}</p><button type="button" class="ac-go" data-done>تم</button>`;
    uiLocalize(card); card.querySelector('[data-done]').onclick = window.acClose; card.focus({preventScroll: true});
  }

  /* ------------------------------------------------ hooks */
  let started = false;
  const start = () => { if (!started) { started = true; opened(); } };
  if (typeof hlLaunchDone !== 'undefined' && hlLaunchDone) start();
  const launch = window.onMushafiLaunchDone;
  window.onMushafiLaunchDone = function (...args) { const out = launch ? launch.apply(this, args) : undefined; start(); return out; };
  if (launch && launch.devIntro) window.onMushafiLaunchDone.devIntro = true;
  document.addEventListener('visibilitychange', () => {
    kahfWatch();
    if (document.hidden) { hiddenAt = Date.now(); clearTimeout(timer); return; }
    if (!started) return;
    if (hiddenAt && Date.now() - hiddenAt >= AWAY) opened(); else if (!used) wait(1500);
  });
  // Whatever else opens (a tapped notification, a widget, another page) takes the screen: a card never stays over or under it.
  const drop = () => { clearTimeout(timer); document.querySelector('.ac-wrap')?.remove(); document.querySelector('.rate-overlay')?.remove(); window.whatsNew?.leave(); window.homeEdit?.leave(); if (!used) wait(2000); };
  const prevSheet = featureSheet; window.featureSheet = featureSheet = function (...args) { drop(); return prevSheet.apply(this, args); };
  const prevSection = enterSection; window.enterSection = enterSection = function (name, ...args) { if (name !== 'home') drop(); return prevSection.call(this, name, ...args); };
  const prevPage = showPage; window.showPage = showPage = function (...args) { drop(); const r = prevPage.apply(this, args); Promise.resolve(r).then(kahfWatch, () => {}); return r; };
  const back = window.handleNativeBack;
  window.handleNativeBack = function (...args) { return window.acClose() || !!window.whatsNew?.close() || (back ? back.apply(this, args) : false); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') window.acClose(); });
  /** The person restored the app's estimates on purpose: do not ask again. */
  window.acIqamaAnswered = () => iqamaAnswered('set');
})();
