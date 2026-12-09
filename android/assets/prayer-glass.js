'use strict';
/* «مصحفي» identity on the prayer-times page: glass cards, drawn gold icons, a live sky card,
   a clearer month view (day strip + day card + day list) and the night arc.
   Overrides the view helpers of prayer-page.js; data, settings and alerts are unchanged. */
(function () {
  if (typeof renderPrayerPage !== 'function' || typeof ppMonthDates !== 'function') return;
  const G = 'url(#pgG)';
  function defs() {
    if (document.getElementById('pg-defs')) return;
    document.body.insertAdjacentHTML('beforeend', '<svg id="pg-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="pgG" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#f6e2ad"/><stop offset="1" stop-color="#b98a3e"/></linearGradient></defs></svg>');
  }
  const S = (b, s = 22) => `<svg class="pg-svg" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${b}</svg>`;
  const P = {
    fajr: `<path d="M4 17h16" stroke="${G}" stroke-width="1.8" stroke-linecap="round"/><path d="M7 17a5 5 0 0 1 10 0z" fill="${G}"/><path d="M12 5.5v2.5M5.5 9.5l1.6 1.6M18.5 9.5l-1.6 1.6" stroke="${G}" stroke-width="1.8" stroke-linecap="round"/><path d="M6 20.5h12" stroke="${G}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>`,
    sunrise: `<path d="M3.5 18h17" stroke="${G}" stroke-width="1.8" stroke-linecap="round"/><path d="M6.5 18a5.5 5.5 0 0 1 11 0z" fill="${G}"/><path d="M12 4v3M10 6l2-2 2 2" stroke="${G}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    dhuhr: `<circle cx="12" cy="12" r="4.6" fill="${G}"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" stroke="${G}" stroke-width="1.8" stroke-linecap="round"/>`,
    asr: `<circle cx="9" cy="9" r="3.6" fill="${G}"/><path d="M9 2.5v1.6M3.5 9h1.6M4.9 4.9l1.1 1.1M13.1 4.9l-1.1 1.1" stroke="${G}" stroke-width="1.6" stroke-linecap="round"/><path d="M8 20h10a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5 1.5A2.8 2.8 0 0 0 8 20z" fill="${G}" opacity=".85"/>`,
    maghrib: `<path d="M3.5 15h17" stroke="${G}" stroke-width="1.8" stroke-linecap="round"/><path d="M6.5 15a5.5 5.5 0 0 1 11 0z" fill="${G}"/><path d="M6 18.5h12M8.5 21.5h7" stroke="${G}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`,
    isha: `<path d="M14 3.5a8.5 8.5 0 1 0 6.5 13.6A7 7 0 0 1 14 3.5z" fill="${G}"/><path d="M18.5 4.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="${G}"/>`,
    cal: `<rect x="3" y="5" width="18" height="16" rx="3" fill="${G}"/><path d="M3 10h18" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/><path d="M8 3v4M16 3v4" stroke="${G}" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="15.5" r="2" fill="#fff" fill-opacity=".8"/>`,
    bell: `<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" fill="${G}"/><path d="M10 20.5a2 2 0 0 0 4 0" stroke="${G}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
    shield: `<path d="M12 2.5l7.5 3v5.5c0 5-3.3 8.6-7.5 10.5C7.8 19.6 4.5 16 4.5 11V5.5z" fill="${G}"/><path d="M8.5 12l2.5 2.5 4.5-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    local: `<circle cx="12" cy="12" r="4.6" fill="${G}"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6" stroke="${G}" stroke-width="1.8" stroke-linecap="round"/>`
  };
  const I = (k, s) => S(P[k], s);
  const BELL = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>`;
  const BELL_OFF = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l1.5 2H8"/><path d="M10 20.5a2 2 0 0 0 4 0M4 4l16 16"/></svg>`;
  const MOON = `<svg class="pg-moon" width="46" height="46" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3.5a8.5 8.5 0 1 0 6.5 13.6A7 7 0 0 1 14 3.5z" fill="#f6e7c1"/><path d="M18.5 4.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="#f6e7c1"/></svg>`;
  const SUN = `<span class="pg-sun" aria-hidden="true"></span>`;
  const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const isAr = () => { try { return uiLocale() === 'ar' } catch (e) { return true } };

  /* ---------- tabs ---------- */
  ppTabs = function () {
    const t = [['today', 'dhuhr', 'اليوم'], ['month', 'cal', 'الشهر'], ['night', 'isha', 'الليل'], ['alerts', 'bell', 'التنبيهات']];
    return `<div class="pg-tabs" role="tablist">${t.map(([id, ic, label]) => `<button role="tab" aria-selected="${prayerTab === id}" class="pg-glass${prayerTab === id ? ' on' : ''}" onclick="ppTab('${id}')"><span class="pg-tic">${I(ic)}</span><span>${label}</span></button>`).join('')}</div>`;
  };

  /* ---------- hero (next prayer, live sky) ---------- */
  function heroProgress(data, phase, now = Date.now()) {
    if (!phase) return 0;
    let from;
    if (phase.kind === 'iqama') from = phase.prayer.time;
    else { const past = prayerTimeline(data).filter(p => p.time <= now); from = past.length ? past[past.length - 1].time : phase.target - 6 * 3600000 }
    return Math.max(0, Math.min(1, (now - from) / Math.max(1, phase.target - from)));
  }
  const SKY = { fajr: 'night', isha: 'night', dhuhr: 'day', asr: 'day', maghrib: 'dusk' };
  ppHero = function (data) {
    const phase = prayerPhase(data), s = data.settings;
    if (!phase) return '';
    const iq = phase.kind === 'iqama', sky = SKY[phase.key] || 'night', tomorrow = phase.prayer.date !== data.days[1].date;
    const voice = s.voice || 'afasy', vname = prayerVoices[voice] || '';
    const vshort = voice === 'silent' || voice === 'announce' ? vname : (typeof uiTranslate === 'function' ? uiTranslate(vname) : vname).split(/\s+/).slice(-1)[0];
    const iqMin = s.prayers?.[phase.key]?.iqama || 0;
    return `<section class="pg-hero sky-${sky}${iq ? ' is-iqama' : ''}">
      <span class="pg-stars"></span>${sky === 'day' ? SUN : MOON}
      <div class="pg-hk"><span data-prayer-phase>${iq ? 'حتى الإقامة' : 'الصلاة القادمة'}</span>${tomorrow ? '<i>·</i><span>غدًا</span>' : ''}</div>
      <h2 data-prayer-name>${iq ? '<span>إقامة</span> ' : ''}<span>${prayerNames[phase.key]}</span></h2>
      <div class="pg-hrow"><strong class="pg-htime" data-prayer-time>${prayerClock(phase.target, s.timezone)}</strong><span class="pg-hcd"><small>الوقت المتبقي</small><b data-prayer-countdown dir="ltr">${prayerDuration(phase.target - Date.now())}</b></span></div>
      <div class="pg-pb"><i style="width:${(heroProgress(data, phase) * 100).toFixed(1)}%"></i></div>
      <div class="pg-chips">${!iq && iqMin > 0 ? `<span class="pg-chip"><span>الإقامة</span> <bdi>${prayerClock(phase.prayer.iqama, s.timezone)}</bdi></span>` : ''}<button class="pg-chip pg-mz" onclick="openMuezzinSheet()" aria-label="اختيار المؤذن">${typeof muezzinAvatar === 'function' ? muezzinAvatar(voice) : ''}<span>${esc(vshort)}</span></button></div>
    </section>`;
  };

  /* ---------- today's list ---------- */
  ppTable = function (data) {
    const day = data.days[1 + prayerPageDate], s = data.settings, phase = prayerPhase(data), now = Date.now();
    return `<div class="pg-sh"><h2>${prayerPageDate ? 'مواقيت الغد' : 'مواقيت اليوم'}</h2><div class="pg-seg pg-glass" role="group"><button class="${!prayerPageDate ? 'on' : ''}" onclick="prayerPageDate=0;renderPrayerPage()">اليوم</button><button class="${prayerPageDate ? 'on' : ''}" onclick="prayerPageDate=1;renderPrayerPage()">غدًا</button></div></div>
    <div class="pg-list pg-glass">
      <div class="pg-labels"><span>الصلاة</span><span>الأذان</span><span>الإقامة</span><span></span></div>
      ${KEYS.map(k => {
        const cur = phase?.prayer.date === day.date && phase.key === k, past = !cur && !prayerPageDate && day[k] < now;
        const pr = s.prayers?.[k], on = s.enabled && pr && pr.adhan !== false;
        return `<div class="pg-row${cur ? ' is-current' : ''}${past ? ' past' : ''}" data-prayer-row="${k}"><span class="pg-ic">${I(k)}</span><span class="pg-n"><strong>${prayerNames[k]}</strong><small>القادمة</small></span><time class="pg-a">${prayerClock(day[k], s.timezone)}</time><span class="pg-q${k === 'sunrise' ? ' none' : ''}">${k === 'sunrise' ? '—' : ppIqama(s, k, day[k])}</span>${pr ? `<button class="pg-bell${on ? '' : ' off'}" onclick="openPrayerSettings('alerts')" aria-label="التنبيهات">${on ? BELL : BELL_OFF}</button>` : '<span class="pg-bell"></span>'}</div>`;
      }).join('')}
    </div>`;
  };
  ppDuhaNight = function (data) {
    const s = data.settings, today = data.days[1], now = Date.now(), duhaDay = now < today.duhaEnd ? today : data.days[2], active = now >= duhaDay.duha && now < duhaDay.duhaEnd, night = prayerNight(data);
    return `<div class="pg-cards">
      <div class="pg-card pg-glass${active ? ' live' : ''}"><span class="pg-tile">${I('sunrise')}</span><span class="pg-t"><strong>${active ? 'وقت الضحى الآن' : duhaDay === today ? 'الضحى' : 'ضحى الغد'}</strong><small>من ${prayerClock(duhaDay.duha, s.timezone)} إلى ${prayerClock(duhaDay.duhaEnd, s.timezone)}</small></span></div>
      <button class="pg-card pg-glass" onclick="ppTab('night')"><span class="pg-tile">${I('isha')}</span><span class="pg-t"><strong>أوقات الليل</strong><small><span>بداية الثلث الأخير</span> <bdi>${prayerClock(night.lastThird, s.timezone)}</bdi></small></span><span class="pg-go">${uiIcon('chevron')}</span></button>
      <button class="pg-card pg-glass" onclick="ppTab('month')"><span class="pg-tile">${I('cal')}</span><span class="pg-t"><strong>مواقيت الشهر</strong><small>مع المناسبات الإسلامية</small></span><span class="pg-go">${uiIcon('chevron')}</span></button>
    </div>`;
  };

  /* ---------- night ---------- */
  function nightCd(n, now) {
    if (now < n.start) return ['حتى بداية الليل', n.start - now];
    if (now < n.lastThird) return ['حتى الثلث الأخير', n.lastThird - now];
    return ['الثلث الأخير الآن · حتى الفجر', n.end - now];
  }
  const arcPt = t => { const u = 1 - t; return [u * u * 310 + 2 * u * t * 160 + t * t * 10, u * u * 100 + 2 * u * t * -10 + t * t * 100] };
  ppNight = function (data) {
    const n = prayerNight(data), s = data.settings, now = Date.now(), live = now >= n.start && now < n.end;
    const frac = live ? (now - n.start) / n.length : 0, [lab, ms] = nightCd(n, now);
    const marks = [[0, n.start, 'المغرب'], [1 / 3, n.firstThird, 'الثلث الأول'], [2 / 3, n.lastThird, 'الثلث الأخير'], [1, n.end, 'الفجر']];
    const rows = [['المغرب', n.start], ['نهاية الثلث الأول', n.firstThird], ['منتصف الليل الشرعي', n.middle], ['بداية الثلث الأخير', n.lastThird, true], ['الفجر', n.end]];
    const cur = arcPt(frac);
    return `<section class="pg-night pg-glass">
      <div class="pg-nh"><span><h2>أوقات الليل</h2><p><span>من غروب الشمس إلى طلوع الفجر</span> · <span>${live ? 'هذه الليلة' : 'الليلة القادمة'}</span></p></span><span class="pg-tile">${I('isha')}</span></div>
      <div class="pg-arc"><svg viewBox="0 0 320 120" preserveAspectRatio="none" aria-hidden="true"><path d="M310 100 Q160 -10 10 100" fill="none" class="pg-arc-bg" stroke-width="6" stroke-linecap="round"/>${live ? `<path class="pg-arc-fg" d="M310 100 Q160 -10 10 100" pathLength="100" stroke-dasharray="${(frac * 100).toFixed(2)} 200" fill="none" stroke="${G}" stroke-width="6" stroke-linecap="round"/>` : ''}${[0, 1 / 3, 1 / 2, 2 / 3, 1].map(t => { const [x, y] = arcPt(t); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${t === 2 / 3 ? 5 : 3.6}" fill="${G}"/>` }).join('')}${live ? `<circle class="pg-arc-now" cx="${cur[0].toFixed(1)}" cy="${cur[1].toFixed(1)}" r="7" stroke="${G}" stroke-width="3"/>` : ''}</svg>
        ${marks.map(([t, time, name]) => `<span class="pg-lb${t === 2 / 3 ? ' hi' : ''}" style="left:${(arcPt(t)[0] / 320 * 100).toFixed(1)}%"><b>${prayerClock(time, s.timezone)}</b><span>${name}</span></span>`).join('')}</div>
      <div class="pg-cdn"><span data-pg-nlabel>${lab}</span><b data-pg-ncd dir="ltr">${prayerDuration(ms)}</b></div>
      <div class="pg-nrows">${rows.map(([label, t, hi]) => `<div class="${hi ? 'hi' : ''}${t <= now && live ? ' done' : ''}"><i></i><span>${label}</span><time>${prayerClock(t, s.timezone)}</time></div>`).join('')}</div>
      <details class="pp-how pg-how"><summary>${uiIcon('info')}<span>كيف تُحسب أوقات الليل؟</span></summary><p>يُقسم الزمن من المغرب إلى الفجر إلى أجزاء متساوية لحساب منتصف الليل والثلث الأخير، وليس بناءً على الساعة ١٢ منتصف الليل.</p></details>
    </section>`;
  };

  /* ---------- month ---------- */
  let pgList = 'week';
  const wdName = d => { const w = new Intl.DateTimeFormat(uiLocale(), { weekday: isAr() ? 'long' : 'short' }).format(d); return isAr() ? w.replace(/^ال/, '') : w };
  const wdLong = d => new Intl.DateTimeFormat(uiLocale(), { weekday: 'long' }).format(d);
  const hShort = h => h ? `${ar(h.d)} ${PP_HIJRI_MONTHS[h.m - 1]}` : '';
  function weekOf(date) { const back = (date.getDay() + 1) % 7; const st = ppAddDays(date, -back); return Array.from({ length: 7 }, (_, i) => ppAddDays(st, i)) }
  window.pgSetList = function (m) { pgList = m; const sy = scrollY; renderPrayerPage(); scrollTo(0, sy) };
  ppMonthView = function (data) {
    const s = data.settings, { list, today } = ppMonthDates(s), first = list[0], last = list[list.length - 1], tk = ppKey(today);
    if (!ppSelected || !list.some(d => ppKey(d) === ppKey(ppSelected))) ppSelected = list.find(d => ppKey(d) === tk) || first;
    const h1 = ppHijri(first), h2 = ppHijri(last);
    const gTitle = ppFmt(first, { month: 'long', year: 'numeric' }), gTitle2 = first.getMonth() === last.getMonth() ? gTitle : ppFmt(first, { month: 'long' }) + ' – ' + ppFmt(last, { month: 'long', year: 'numeric' });
    const hTitle = h1 && h2 ? (h1.m === h2.m ? `${PP_HIJRI_MONTHS[h1.m - 1]} ${ar(h1.y)} هـ` : `${PP_HIJRI_MONTHS[h1.m - 1]} – ${PP_HIJRI_MONTHS[h2.m - 1]} ${ar(h2.y)} هـ`) : '';
    const hj = ppCal === 'h', title = hj ? hTitle : gTitle, sub = hj ? gTitle2 : hTitle;
    const info = list.map(date => { const h = ppHijri(date); return { date, h, occ: ppOccasion(h), k: ppKey(date) } });
    const big = x => hj ? (x.h ? ar(x.h.d) : '') : ar(x.date.getDate());
    const headCard = `<section class="pg-mh pg-glass"><button class="pg-nb" aria-label="الشهر السابق" onclick="ppShift(-1)">${uiIcon('chevronR')}</button><span class="pg-mt"><h2>${title}</h2><p>${sub}</p></span><button class="pg-nb" aria-label="الشهر التالي" onclick="ppShift(1)">${uiIcon('chevron')}</button></section>`;
    const strip = `<div class="pg-strip" role="listbox">${info.map(x => `<button role="option" aria-selected="${x.k === ppKey(ppSelected)}" class="pg-wd pg-glass${x.k === tk ? ' today' : ''}${x.k === ppKey(ppSelected) ? ' on' : ''}" onclick="ppPickKey('${x.k}')" aria-label="${ppFmt(x.date, { weekday: 'long', day: 'numeric', month: 'long' })}${x.h ? ' · ' + ppHStr(x.h) : ''}${x.occ ? ' · ' + x.occ.name : ''}"><small>${wdName(x.date)}</small><b>${big(x)}</b>${x.occ ? `<i class="occ-${x.occ.kind}"></i>` : ''}</button>`).join('')}</div>`;
    /* list rows */
    const sel = ppKey(ppSelected), wk = weekOf(ppSelected).map(ppKey);
    const shown = pgList === 'all' ? info : info.filter(x => wk.includes(x.k));
    const occRange = i => { const id = info[i].occ.id; let j = i; while (j + 1 < info.length && info[j + 1].occ?.id === id) j++; return info[j] };
    const rowsHtml = shown.map(x => {
      const i = info.indexOf(x), prev = info[i - 1];
      let banner = '';
      if (x.occ && (!prev || prev.occ?.id !== x.occ.id || x === shown[0])) {
        const end = occRange(i), multi = end !== x;
        banner = `<div class="pg-ev occ-${x.occ.kind}"><i></i><span>${x.occ.name}</span><em>${multi ? `${ppFmt(x.date, { day: 'numeric' })}–${ppFmt(end.date, { day: 'numeric', month: 'long' })}` : ppFmt(x.date, { weekday: 'long', day: 'numeric', month: 'long' })}</em></div>`;
      } else if (x.h && x.h.d === 1 && i > 0) banner = `<div class="pg-ev occ-month"><i></i><span><span>بداية شهر</span> <span>${PP_HIJRI_MONTHS[x.h.m - 1]}</span></span><em>${ppFmt(x.date, { weekday: 'long', day: 'numeric', month: 'long' })}</em></div>`;
      const t = ppDayTimes(s, x.date);
      const subTxt = hj ? ppFmt(x.date, { day: 'numeric', month: 'short' }) : hShort(x.h);
      return banner + `<button class="pg-dr${x.k === tk ? ' today' : ''}${x.k === sel ? ' on' : ''}${x.date < today && x.k !== tk ? ' past' : ''}${x.date.getDay() === 5 ? ' fri' : ''}" onclick="ppPickKey('${x.k}',true)"><span class="pg-dt"><b>${big(x)}</b><small>${wdLong(x.date)}<em>${subTxt}</em></small></span>${['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(p => `<time>${t ? ppShort(t[p], s.timezone) : '—'}</time>`).join('')}</button>`;
    }).join('');
    const listCard = `<div class="pg-sh"><h2>أيام الشهر</h2><div class="pg-seg pg-glass" role="group"><button class="${pgList === 'week' ? 'on' : ''}" onclick="pgSetList('week')">الأسبوع</button><button class="${pgList === 'all' ? 'on' : ''}" onclick="pgSetList('all')">الشهر كاملًا</button></div></div>
      <div class="pg-days pg-glass"><div class="pg-dh"><span>اليوم</span>${['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(p => `<span><i>${I(p, 16)}</i>${prayerNames[p]}</span>`).join('')}</div>${rowsHtml}</div>`;
    const calSeg = `<div class="pg-calseg"><div class="pg-seg pg-glass" role="group" aria-label="نوع التقويم"><button class="${!hj ? 'on' : ''}" onclick="ppSetCal('g')">ميلادي</button><button class="${hj ? 'on' : ''}" onclick="ppSetCal('h')">هجري</button></div></div>`;
    const hijriAdj = ppHijriOffset();
    return headCard + calSeg + strip + ppDayCard(s, ppSelected, data) + listCard
      + `<section class="pg-adjust pg-glass"><div><strong>ضبط التاريخ الهجري</strong><small>حسب تقويم أم القرى. إذا أُعلن ثبوت الهلال بخلافه، عدّل بيوم.</small></div><div class="pp-stepper"><button onclick="ppAdjust(-1)" ${hijriAdj <= -2 ? 'disabled' : ''} aria-label="إنقاص يوم">−</button><b>${hijriAdj > 0 ? '+' : ''}${ar(hijriAdj)}</b><button onclick="ppAdjust(1)" ${hijriAdj >= 2 ? 'disabled' : ''} aria-label="زيادة يوم">+</button></div></section>`;
  };
  ppDayCard = function (s, date, data) {
    const t = ppDayTimes(s, date), next = ppDayTimes(s, ppAddDays(date, 1)), h = ppHijri(date), occ = ppOccasion(h), info = occ ? PP_INFO[occ.id] : null;
    const night = t && next ? { mid: t.maghrib + (next.fajr - t.maghrib) / 2, last: t.maghrib + (next.fajr - t.maghrib) * 2 / 3 } : null;
    const phase = data ? prayerPhase(data) : null, tp = prayerLocalParts(Date.now(), s.timezone), isToday = ppKey(date) === ppKey(new Date(tp.year, tp.month - 1, tp.day));
    const nextKey = isToday && phase && phase.prayer.date === data.days[1].date ? phase.key : '';
    return `<section class="pg-day pp-day pg-glass">
      <div class="pg-dayh"><span><h2>${ppFmt(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><p>${ppHStr(h)}</p></span>${occ ? `<em class="pg-tag occ-${occ.kind}">${occ.name}</em>` : isToday ? '<em class="pg-tag">اليوم</em>' : ''}</div>
      ${t ? `<div class="pg-g6">${KEYS.map(k => `<div class="${k === nextKey ? 'nx' : ''}"><i>${I(k)}</i><small>${prayerNames[k]}</small><b>${ppShort(t[k], s.timezone)}</b></div>`).join('')}</div>` : '<p class="small-note">تعذر حساب هذا اليوم.</p>'}
      ${info ? `<div class="pp-occ pg-occ occ-${occ.kind}"><strong>${info.title}</strong><p>${info.points[0][0]}</p>${info.points[0][1] ? `<small>${info.points[0][1]}</small>` : ''}</div>` : ''}
      <details class="pp-more pg-more"><summary><span>عرض التفاصيل</span>${uiIcon('chevron')}</summary>
        ${t ? `<h4 class="pp-more-h">الإقامة</h4><div class="pp-more-grid">${KEYS.filter(k => k !== 'sunrise').map(k => `<div><span>${prayerNames[k]}</span><time>${ppShort(t[k] + (s.prayers?.[k]?.iqama || 0) * 60000, s.timezone)}</time></div>`).join('')}</div>` : ''}
        ${night ? `<h4 class="pp-more-h">الليل والضحى</h4><div class="pp-more-grid night"><div><span>منتصف الليل</span><time>${prayerClock(night.mid, s.timezone)}</time></div><div><span>الثلث الأخير</span><time>${prayerClock(night.last, s.timezone)}</time></div><div><span>الضحى</span><time>${prayerClock(t.duha, s.timezone)}</time></div></div>` : ''}
        ${info ? `<div class="pp-info">${info.points.slice(1).map(([txt, src]) => `<p>${txt}${src ? `<small>${src}</small>` : ''}</p>`).join('')}${info.moon ? '<p class="pp-moon">يعتمد على ثبوت رؤية الهلال؛ التاريخ المعروض حسب تقويم أم القرى وقد يختلف بيوم في بلدك. يمكنك ضبطه من «ضبط التاريخ الهجري».</p>' : ''}</div>` : ''}
      </details>
    </section>`;
  };

  /* ---------- page ---------- */
  const prevRender = renderPrayerPage;
  renderPrayerPage = function (...args) {
    defs();
    const r = prevRender.apply(this, args);
    if (view !== 'prayer') return r;
    const page = app.querySelector('.prayer-page.pp');
    if (!page) return r;
    page.classList.add('pg');
    app.querySelector('.screen-heading')?.classList.add('pg-head');
    const src = page.querySelector('.prayer-source-card');
    if (src && !src.querySelector('.pg-tile')) {
      const ic = src.querySelector('div > .ui-icon, div > svg');
      const remote = /AlAdhan/.test(src.textContent);
      if (ic) ic.outerHTML = `<span class="pg-tile">${I(remote ? 'shield' : 'local')}</span>`;
    }
    const st = page.querySelector('.prayer-status-note');
    if (st && !st.querySelector('.pg-tile')) { const ic = st.querySelector('.ui-icon,svg'); if (ic) ic.outerHTML = `<span class="pg-tile">${I('bell', 18)}</span>` }
    const strip = page.querySelector('.pg-strip'), on = strip?.querySelector('.on');
    if (strip && on) strip.scrollLeft += (on.getBoundingClientRect().left + on.offsetWidth / 2) - (strip.getBoundingClientRect().left + strip.clientWidth / 2);
    return r;
  };
  setInterval(() => {
    if (document.hidden || view !== 'prayer') return;
    const page = app.querySelector('.prayer-page.pg'); if (!page) return;
    try {
      const data = readPrayerData(), now = Date.now();
      const bar = page.querySelector('.pg-pb i'); if (bar) bar.style.width = (heroProgress(data, prayerPhase(data, now), now) * 100).toFixed(1) + '%';
      const cd = page.querySelector('[data-pg-ncd]');
      if (cd) { const [lab, ms] = nightCd(prayerNight(data, now), now); cd.textContent = prayerDuration(ms); const l = page.querySelector('[data-pg-nlabel]'); const tl = typeof uiTranslate === 'function' ? uiTranslate(lab) : lab; if (l && l.textContent !== tl) l.textContent = tl }
    } catch (e) {}
  }, 1000);
  if (typeof view !== 'undefined' && view === 'prayer') renderPrayerPage();
})();
