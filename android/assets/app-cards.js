'use strict';
/* Cards that greet the person on Home, at most one per opening of the app, in this order:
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
  const T = s => uiTranslate(s), haptic = n => { try { window.AndroidReader?.haptic?.(n); } catch (e) {} };

  /* ------------------------------------------------ when */
  let used = true, tasksSeen = false, timer = 0, tries = 0, hiddenAt = 0;
  function opened() {
    const day = civil();
    patch(s => { if (s.day !== day) { s.day = day; s.opens = 0; s.ch = 0; } s.opens++; if (s.first == null) s.first = day; });
    used = false; tasksSeen = false; tries = 0; wait(1800);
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
      used = true; clearTimeout(timer); show[card]();
      return;
    }
    if (++tries < 90) wait(2000);
  }
  function due() {
    if (iqamaDue()) return 'iqama';
    if (tasksSeen) return null;   // the tasks list was this opening's card
    if (challengeDue()) return 'ch';
    if (ehsanDue()) return 'ehsan';
    if (typeof rateDue === 'function' && rateDue()) return 'rating';
    return null;
  }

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

  const show = {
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
    if (document.hidden) { hiddenAt = Date.now(); clearTimeout(timer); return; }
    if (!started) return;
    if (hiddenAt && Date.now() - hiddenAt >= AWAY) opened(); else if (!used) wait(1500);
  });
  const back = window.handleNativeBack;
  window.handleNativeBack = function (...args) { return window.acClose() || (back ? back.apply(this, args) : false); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') window.acClose(); });
  /** The person restored the app's estimates on purpose: do not ask again. */
  window.acIqamaAnswered = () => iqamaAnswered('set');
})();
