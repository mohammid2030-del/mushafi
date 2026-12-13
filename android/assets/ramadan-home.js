'use strict';
/* Home in Ramadan: three days before the 1st (season phase «prep») and through the month («live»), the top of Home
   becomes the Ramadan front in the look of «رمضان يقترب»: lanterns hanging from the top of the screen, the Mushafi
   crescent as the emblem, and in the middle what matters now: the days left before Ramadan, the time left to iftar
   by day (with the fasting arc), the minutes before Maghrib, or the time left to imsak by night. The prayer times,
   the date and the next-prayer bar stay exactly as on Home. On the day of Eid (phase «eid», 1 Shawwal) Home returns
   to its usual sky and all of this is gone.
   The front is drawn by wrapping hlSkyMarkup, so the sky's own refresh, its ticking counters (.hl-count) and its
   in-place patching keep working. The change between the two looks plays once, the first time Home shows the new
   look. In preview mode (SeasonEngine.preview) a time of day can be chosen to see each state. */
(function () {
  if (typeof hlSkyMarkup !== 'function' || typeof homeLayout !== 'function') return;
  const E = () => window.SeasonEngine;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const A = n => (typeof ar === 'function' ? ar(n) : String(n));
  const T = t => (typeof uiTranslate === 'function' ? uiTranslate(t) : t);
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  let force = null;          // the look to draw while a change between looks is about to play
  let lastKey = '';          // the middle's state when it was last drawn: it animates in only when that changes

  /* ---------- when ---------- */
  function season() { try { return E()?.state('ramadan') || null } catch (e) { return null } }
  const isRamadanLook = st => !!st && (st.phase === 'prep' || st.phase === 'live');
  function look() { return force || (isRamadanLook(season()) ? 'rh' : 'home') }
  // the look last shown, kept apart for preview so testing never changes what the real season plays
  function lastKey_() { return season()?.preview ? 'rh.look.pv' : 'rh.look' }
  function lastLook() { try { return (season()?.preview ? sessionStorage : localStorage).getItem(lastKey_()) || 'home' } catch (e) { return 'home' } }
  function setLast(v) { try { (season()?.preview ? sessionStorage : localStorage).setItem(lastKey_(), v) } catch (e) {} }

  /* Preview only: a chosen time of day. The clock is moved by a fixed offset taken when it was chosen, so the
     counters still run. */
  const TODS = [['now', 'الوقت الحالي'], ['day', 'نهار الصيام'], ['iftar', 'قبل الإفطار'], ['maghrib', 'بعد المغرب'], ['night', 'بعد التراويح'], ['suhoor', 'وقت السحور']];
  function clockShift(data) {
    const p = E()?.preview?.state?.(); if (!p || !p.on || !p.tod || p.tod === 'now') return 0;
    const at = p.set || Date.now(), d = todayOf(data, at); if (!d) return 0;
    const target = p.tod === 'day' ? d.fajr + (d.maghrib - d.fajr) * 0.55 : p.tod === 'iftar' ? d.maghrib - 7 * MIN
      : p.tod === 'maghrib' ? d.maghrib + 20 * MIN
      : p.tod === 'night' ? d.isha + 95 * MIN : d.fajr - 50 * MIN;
    return target - at;
  }
  function todayOf(data, now) { try { return hlToday(data, now) } catch (e) { return null } }
  function nextDay(data, d) { const days = data?.days || [], i = days.indexOf(d); return i >= 0 ? days[i + 1] || null : null }
  function prevDay(data, d) { const days = data?.days || [], i = days.indexOf(d); return i > 0 ? days[i - 1] : null }
  let shifting = false;
  function withClock(shift, f) {
    if (!shift || shifting) return f();
    const real = Date.now; Date.now = () => real() + shift; shifting = true;
    try { return f() } finally { Date.now = real; shifting = false }
  }

  /* ---------- drawing ---------- */
  const SPOTS = [[9, 62], [25, 38], [75, 40], [91, 64]];
  function lantern() {
    return `<svg class="rh-lsvg" width="34" height="64" viewBox="0 0 34 64" aria-hidden="true">
      <path d="M13 1h8l-1 3h-6z" fill="url(#rhG)"/><path d="M9 4h16c0 3-2 5-8 5S9 7 9 4z" fill="url(#rhG)"/>
      <path d="M8 10h18l3 6c1 9 0 20-3 27H8C5 36 4 25 5 16z" fill="url(#rhLit)"/>
      <path d="M8 10h18l3 6c1 9 0 20-3 27H8C5 36 4 25 5 16z" fill="none" stroke="url(#rhG)" stroke-width="1.4"/>
      <path d="M17 13c3 4 5 9 5 15 0 6-2 10-5 10s-5-4-5-10c0-6 2-11 5-15z" fill="#fff4d6"/>
      <path d="M10.5 16v22M23.5 16v22" stroke="rgba(160,110,40,.5)" stroke-width="1"/>
      <path d="M7 43h20l-3 5H10z" fill="url(#rhG)"/><path d="M15 48h4l-.6 6h-2.8z" fill="url(#rhG)"/><circle cx="17" cy="57" r="2.2" fill="url(#rhG)"/></svg>`;
  }
  const lanterns = () => `<div class="rh-lns" aria-hidden="true"><svg width="0" height="0" style="position:absolute"><defs><linearGradient id="rhG" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#f6e2ad"/><stop offset="1" stop-color="#b98a3e"/></linearGradient><radialGradient id="rhLit" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#fff3c8"/><stop offset=".6" stop-color="#f3cf7e"/><stop offset="1" stop-color="#c8913f"/></radialGradient></defs></svg>${SPOTS.map(([x, len], i) => `<span class="rh-ln" style="left:${x}%;--sw:${(i * 0.7).toFixed(1)}s"><span class="rh-str" style="height:calc(${len}px + var(--app-safe-top,0px))"></span>${lantern()}</span>`).join('')}</div>`;

  /* «نور الفوانيس»: the weather of Home, told through the lanterns. Clear: gold stars and halos breathing round the
     lanterns. Clouds: a warm mist drifting behind them. Rain: drops that catch the lantern light in gold, drips from the
     lanterns, and a stronger sway. Dust: a sand haze with wind streaks and lanterns swinging in the wind. Drifting
     things keep the wall clock (their delays are left out when Home compares a redraw), so a refresh never restarts them. */
  const WX_PV = [['', 'الحالي'], ['clear', 'صافي'], ['cloudy', 'غائم'], ['rain', 'مطر'], ['thunder', 'رعد'], ['dust', 'غبار']];
  function wxKind() {
    let k = '';
    try { if (season()?.preview) k = sessionStorage.getItem('rh.wx.pv') || '' } catch (e) {}
    if (!k) try { k = typeof hlWeatherKind === 'function' ? hlWeatherKind() || '' : '' } catch (e) {}
    if (/dust/.test(k)) return k === 'duststorm' ? 'storm' : 'dust';
    if (/thunder/.test(k) && k !== 'drythunder') return 'thunder';
    if (/rain|showers|sleet|snow/.test(k)) return /heavy/.test(k) ? 'heavy' : /light|showers/.test(k) ? 'light' : 'rain';
    if (/cloudy|fog|drythunder/.test(k)) return 'cloudy';
    if (/partly|fair/.test(k)) return 'partly';
    return 'clear';
  }
  function weather(night) {
    const k = wxKind(); let r = 7; const R = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    const at = (t, d) => '--d:-' + ((Date.now() / 1000 + d) % t).toFixed(2) + 's';
    const top = px => `calc(${px}px + var(--app-safe-top,0px))`;
    let h = '';
    const halos = o => SPOTS.map(([x, l], i) => `<i class="rhw-halo" style="left:${x}%;top:${top(l + 30)};--o:${o};${at(3.6, i * .9)}"></i>`).join('');
    const stars = (n, m) => { let x = ''; for (let i = 0; i < n; i++) x += `<i class="rhw-star" style="left:${(R() * 100).toFixed(1)}%;top:${top(Math.round(R() * 330))};--s:${(5 + R() * 7).toFixed(1)}px;--t:${(2.5 + R() * 3).toFixed(1)}s;${at(5, i)}"></i>`; for (let i = 0; i < m; i++) x += `<i class="rhw-dot" style="left:${(R() * 100).toFixed(1)}%;top:${top(Math.round(R() * 420))};--t:${(2 + R() * 3).toFixed(1)}s;${at(5, i * 1.7)}"></i>`; return x };
    const motes = n => { let x = ''; for (let i = 0; i < n; i++) x += `<i class="rhw-mote" style="left:${(R() * 100).toFixed(1)}%;top:${top(Math.round(40 + R() * 300))};--t:${(9 + R() * 6).toFixed(1)}s;${at(15, i * 2.3)}"></i>`; return x };
    const clouds = (list, dark) => list.map(([y, w, o, b, t, d]) => `<i class="rhw-cloud${dark ? ' dk' : ''}" style="top:${top(y)};--w:${w}px;--o:${o};--b:${b}px;--t:${t}s;${at(t, d)}"></i>`).join('');
    const rain = n => { let x = ''; for (let i = 0; i < n; i++) { const near = R() < .3; x += `<i class="rhw-drop${near ? ' nr' : ''}" style="left:${(R() * 115).toFixed(1)}%;--t:${near ? .6 : .9}s;${at(near ? .6 : .9, R() * 2)}"></i>` } return `<div class="rhw-rain">${x}</div>` };
    const gold = () => { let x = ''; SPOTS.forEach(([sx]) => { for (let i = 0; i < 8; i++) x += `<i class="rhw-drop gd" style="left:${(sx - 4 + R() * 9).toFixed(1)}%;--t:${(.7 + R() * .2).toFixed(2)}s;${at(.8, R() * 2)}"></i>` }); return `<div class="rhw-rain rhw-near">${x}</div>` };
    const drips = () => SPOTS.map(([x, l], i) => `<i class="rhw-drip" style="left:${x}%;top:${top(l + 62)};${at(2.4, i * .6)}"></i>`).join('');
    const dust = storm => { let x = `<i class="rhw-haze" style="--a:${storm ? .34 : .22}"></i>`; [[60, 120, .35, 9, 0], [200, 140, .3, 12, 4], [330, 110, .28, 10, 7]].forEach(([y, hh, a, t, d]) => x += `<i class="rhw-band" style="top:${top(y)};--h:${hh}px;--a:${a};--t:${t}s;${at(t, d)}"></i>`); for (let i = 0; i < (storm ? 40 : 24); i++) x += `<i class="rhw-grain" style="top:${top(Math.round(R() * 460))};--l:${Math.round(8 + R() * 26)}px;--t:${(1.4 + R() * 1.2).toFixed(1)}s;${at(3, R() * 3)}"></i>`; return x };
    let cls = '';
    if (k === 'clear') h = halos(1) + (night ? stars(14, 40) : motes(10));
    else if (k === 'partly') h = halos(.9) + clouds([[40, 260, .45, 14, 90, 10], [210, 220, .4, 12, 110, 60]]) + (night ? stars(6, 16) : motes(5));
    else if (k === 'cloudy') h = halos(.7) + clouds([[30, 320, .55, 14, 70, 10], [150, 260, .5, 12, 90, 40], [260, 300, .45, 16, 110, 70], [-20, 380, .5, 18, 130, 20]]);
    else if (k === 'dust' || k === 'storm') { h = dust(k === 'storm') + halos(.6); cls = 'rhw-windy' }
    else { const n = k === 'light' ? 50 : k === 'heavy' || k === 'thunder' ? 130 : 90; h = clouds([[0, 380, .6, 18, 120, 10], [110, 320, .5, 16, 100, 50]], true) + halos(.9) + rain(n) + gold() + drips() + (k === 'thunder' ? '<i class="rhw-flash"></i>' : ''); cls = 'rhw-rainy' }
    return { cls, html: `<div class="rhw rhw-${k}" aria-hidden="true">${h}</div>` };
  }

  const count = to => `<bdi class="hl-count" dir="ltr" data-to="${Math.round(to)}">${typeof hlCount === 'function' ? hlCount(to - Date.now()) : ''}</bdi>`;
  const clock = (t, zone) => (typeof prayerClock === 'function' ? prayerClock(t, zone) : '');
  const names = k => (typeof prayerNames === 'object' && prayerNames[k]) || k;
  const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  function nowNext(data, now) {
    const ev = (typeof hlEvents === 'function' ? hlEvents(data) : []).filter(e => PRAYERS.includes(e.key));
    return { cur: ev.filter(e => e.time <= now).at(-1) || null, next: ev.find(e => e.time > now) || null };
  }
  /* the arc of the fast (imsak → iftar) or of the night (iftar → imsak), with the sun or the moon on it */
  function arc(f, fromLabel, toLabel, inner, moon) {
    const k = Math.max(0, Math.min(1, f)), a = Math.PI * (1 - k);
    const x = 165 - 150 * Math.cos(a), y = 112 - 96 * Math.sin(a);
    const cx = x.toFixed(1), cy = y.toFixed(1);
    return `<div class="rh-arc${moon ? ' moon' : ''}"><svg viewBox="0 0 330 124" aria-hidden="true">
      <path d="M315 112A150 96 0 0 0 15 112" class="tr"/>
      <path d="M315 112A150 96 0 0 0 15 112" class="pr" pathLength="1" style="stroke-dasharray:${k.toFixed(3)} 1"/>
      <circle cx="${cx}" cy="${cy}" r="17" class="gl"/><circle cx="${cx}" cy="${cy}" r="7" class="dt"/></svg>
      <span class="rh-al s">${fromLabel}</span><span class="rh-al e">${toLabel}</span>
      <div class="rh-ain">${inner}</div></div>`;
  }
  const hint = (t, cls = '') => `<span class="rh-chip${cls}">${t}</span>`;

  function middle(st, data, now) {
    const zone = typeof hlZone === 'function' ? hlZone(data) : undefined;
    const d = data?.settings?.confirmed ? todayOf(data, now) : null;
    const { cur, next } = d ? nowNext(data, now) : {};
    // three days before the 1st
    if (st.phase === 'prep') {
      let start = st.start;
      if (st.preview && start - now > 3 * DAY) start = E().midnight(now) + 3 * DAY;
      const days = Math.max(1, Math.round((E().midnight(start) - E().midnight(now)) / DAY));
      const eve = days === 1 && d && now >= d.maghrib;
      let wd = ''; try { wd = new Intl.DateTimeFormat(uiLocale(), { weekday: 'long' }).format(new Date(start + 12 * HOUR)) } catch (e) {}
      const big = days === 1 ? `<div class="rh-days one"><b class="rh-g">${eve ? T('الليلة') : T('غدًا')}</b></div>` : `<div class="rh-days"><b class="rh-g">${days}</b><span>${days === 2 ? T('يومان') : T('أيام')}<small>${wd} ١ ${T('رمضان')} ${A(st.hy)} هـ${st.confirmed ? '' : ' (' + T('تقديري') + ')'}</small></span></div>`;
      return { key: 'prep' + days + (eve ? 'e' : ''), html: `<span class="rh-k">${eve ? T('أول ليالي رمضان') : days === 1 ? T('رمضان يبدأ') : T('رمضان بعد')}</span>${big}
        <p class="rh-sub">${eve ? T('صلاة التراويح الليلة بإذن الله') : `${T('حتى الأول من رمضان')} ${count(start)}`}</p>
        ${cur && next ? hint(`${names(cur.key)} ${T('الآن')} · ${names(next.key)} ${T('بعد')} ${count(next.time)}`, ' wide') : ''}`,
        bot: verse('شَهْرُ رَمَضَانَ الَّذِي أُنزِلَ فِيهِ الْقُرْآنُ', 'البقرة · ١٨٥') };
    }
    const n = st.day;
    if (!d) return { key: 'day' + n, html: `<span class="rh-k">${T('اليوم')} ${A(n)} ${T('من رمضان')}</span><div class="rh-days"><b class="rh-g">${n}</b><span>${T('رمضان')}<small>${A(st.hy)} هـ</small></span></div>` };
    const fajr = d.fajr, maghrib = d.maghrib;
    if (now >= fajr && now < maghrib) {
      const left = maghrib - now;
      if (left <= 15 * MIN) return { key: 'iftar' + n, html: `<span class="rh-k">${T('اليوم')} ${A(n)} ${T('من رمضان')}</span>
          <p class="rh-sub top">${T('اقترب الإفطار · أكثِر من الدعاء')}</p><div class="rh-big xl rh-g">${count(maghrib)}</div>
          ${hint(`«${T('ذهب الظمأ، وابتلّت العروق، وثبت الأجر إن شاء الله')}»`, ' wide')}`,
        bot: hadith('للصائم فرحتان: فرحة عند فطره، وفرحة عند لقاء ربه', 'متفق عليه') };
      const f = (now - fajr) / (maghrib - fajr);
      return { key: 'day' + n, html: `<span class="rh-k">${T('اليوم')} ${A(n)} ${T('من رمضان')}</span>
          ${arc(f, `${T('الإمساك')} ${clock(fajr, zone)}`, `${T('الإفطار')} ${clock(maghrib, zone)}`, `<span class="rh-al t">${T('الإفطار بعد')}</span><div class="rh-big rh-g">${count(maghrib)}</div>`)}
          <div class="rh-chips">${hint(`${T('صُمت')} <b>${A(Math.floor(f * 100))}٪</b> ${T('من يومك')}`)}${next && next.time < maghrib ? hint(`${names(next.key)} ${T('بعد')} ${count(next.time)}`) : ''}</div>`,
        bot: hadith('من صام رمضان إيمانًا واحتسابًا غُفر له ما تقدّم من ذنبه', 'متفق عليه') };
    }
    // the night: after Maghrib it is the night of the next day; before Fajr, the night of today
    const after = now >= maghrib, night = after ? n + 1 : n;
    const from = after ? maghrib : (prevDay(data, d)?.maghrib || maghrib - DAY), to = after ? (nextDay(data, d)?.fajr || fajr + DAY) : fajr;
    if (after && n >= st.days) return { key: 'eve', html: `<span class="rh-k">${T('ليلة العيد')}</span><p class="rh-sub top">${T('تقبّل الله منا ومنكم صالح الأعمال')}</p>
          <div class="rh-big rh-g">${count(to)}</div><p class="rh-sub">${T('حتى الفجر')}</p>`,
      bot: verse('وَلِتُكْمِلُوا الْعِدَّةَ وَلِتُكَبِّرُوا اللَّهَ عَلَىٰ مَا هَدَاكُمْ', 'البقرة · ١٨٥') };
    const third = from + (to - from) * 2 / 3, odd = night >= 21 && night % 2 === 1;
    // between Maghrib and Isha the count is to Isha; from Isha on it is to imsak
    const isha = after ? d.isha : 0, toIsha = after && isha > now;
    const kick = `<span class="rh-k">${T('ليلة')} ${A(night)} ${T('من رمضان')}${odd ? ' · ' + T('من ليالي الوتر') : ''}</span>`;
    return { key: (toIsha ? 'isha' : 'night') + night, html: toIsha ? `${kick}
        ${arc((now - from) / (isha - from), `${T('المغرب')} ${clock(from, zone)}`, `${names('isha')} ${clock(isha, zone)}`, `<span class="rh-al t">${names('isha')} ${T('بعد')}</span><div class="rh-big rh-g">${count(isha)}</div>`, true)}
        <div class="rh-chips">${hint(`${T('الإمساك')} <b>${clock(to, zone)}</b>`)}${hint(`${T('الثلث الأخير')} <b>${clock(third, zone)}</b>`)}</div>` : `${kick}
        ${arc((now - from) / (to - from), `${T('الإفطار')} ${clock(from, zone)}`, `${T('الإمساك')} ${clock(to, zone)}`, `<span class="rh-al t">${T('الإمساك بعد')}</span><div class="rh-big rh-g">${count(to)}</div>`, true)}
        <div class="rh-chips">${hint(`${T('الثلث الأخير')} <b>${clock(third, zone)}</b>`)}${hint(T('تسحّروا فإن في السحور بركة'))}</div>`,
      bot: verse('وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ', 'البقرة · ١٨٦') };
  }
  const verse = (t, ref) => `<p class="rh-ay" lang="ar" dir="rtl" translate="no"><span>﴿</span>${t}<span>﴾</span><small>${ref}</small></p>`;
  const hadith = (t, ref) => `<p class="rh-ay h" lang="ar" dir="rtl" translate="no">«${t}»<small>${T(ref)}</small></p>`;

  /* the sky's markup, turned into the Ramadan front */
  let lastMid = null;
  function front(html, data, shift) {
    const st = season(); if (!st) return html;
    const tpl = document.createElement('template'); tpl.innerHTML = html.trim();
    const sky = tpl.content.querySelector('.hl-sky'); if (!sky) return html;
    const setup = sky.classList.contains('hl-sky-setup') || !sky.querySelector('.hl-sky-times');
    // light theme: an ivory and gold front; dark theme: the night front
    sky.className = document.body.classList.contains('dark') ? 'hl-sky night rh-sky' : 'hl-sky day rh-sky rh-light';
    sky.removeAttribute('data-dusk');
    sky.querySelectorAll(':scope > .hl-veil, :scope > .hl-stars, :scope > .hl-wx').forEach(n => n.remove());
    sky.insertAdjacentHTML('afterbegin', lanterns());
    // the weather, on the real clock and the real time of day (night: from Maghrib to Fajr)
    try { const td = todayOf(data, Date.now() + shift), t = Date.now() + shift, w = weather(!td || t >= td.maghrib || t < td.fajr); sky.insertAdjacentHTML('afterbegin', w.html); if (w.cls) sky.classList.add(w.cls) } catch (e) {}
    // the weather beside the city is read on the real clock (preview moves the clock, and the cache would read as stale)
    const place = sky.querySelector('.hl-place');
    if (place && !place.querySelector('.hl-place-weather') && typeof hlWeatherChip === 'function') { const w = hlWeatherChip(); if (w) place.insertAdjacentHTML('beforeend', '<i aria-hidden="true"></i>' + w) }
    // while the front is only held for its way out (the phase has already left prep/live), keep its last middle
    const held = st.phase !== 'prep' && st.phase !== 'live';
    // drawn on the moved clock (preview), so each counter's first text already matches what the ticker will show
    const now = Date.now() + shift, m = held && lastMid ? lastMid : withClock(shift, () => middle(st, data, now));
    if (!held) lastMid = m;
    const body = sky.querySelector('.hl-sky-body');
    const anim = m.key !== lastKey; lastKey = m.key;
    const mid = `<div class="rh-mid${anim ? ' rh-in' : ''}">${m.html}</div>`;
    if (body && !setup) { body.className = 'hl-sky-body rh-body'; body.innerHTML = mid }
    else if (body) body.insertAdjacentHTML('afterbegin', mid);
    sky.insertAdjacentHTML('beforeend', `<div class="rh-bot${anim ? ' rh-in' : ''}">${m.bot || ''}</div>`);
    let out = tpl.innerHTML;
    // counters were drawn on the moved clock: put their targets back on the real one
    if (shift) out = out.replace(/data-(to|from)="(\d+)"/g, (_, k, v) => `data-${k}="${Math.round(+v - shift)}"`);
    return out;
  }

  const prevSky = hlSkyMarkup;
  hlSkyMarkup = function (data) {
    const mode = look();
    document.body.classList.toggle('rh-on', mode === 'rh');
    if (!force && lastLook() !== mode) setLast(mode);   // a look that came in on its own (e.g. at midnight) counts as seen
    if (mode !== 'rh') return prevSky.apply(this, arguments);
    const shift = clockShift(data);
    try { return front(withClock(shift, () => prevSky.call(this, data)), data, shift) } catch (e) { console.error(e); return prevSky.call(this, data) }
  };
  if (typeof hlTimesMarkup === 'function') {
    const prevTimes = hlTimesMarkup;
    hlTimesMarkup = function (data) {
      if (look() !== 'rh' || shifting) return prevTimes.apply(this, arguments);   // inside the sky the clock is already moved
      const shift = clockShift(data); if (!shift) return prevTimes.apply(this, arguments);
      return withClock(shift, () => prevTimes.call(this, data)).replace(/data-(to|from)="(\d+)"/g, (_, k, v) => `data-${k}="${Math.round(+v - shift)}"`);
    };
  }

  /* ---------- the change between looks: once, the first time Home shows the new one ---------- */
  function redraw() { const s = app.querySelector('.hl-sky-slot'); if (!s) return; s.dataset.sig = ''; try { hlRefresh() } catch (e) {} }
  const ease = 'cubic-bezier(.4,0,.2,1)';
  function headerParts() { const h = document.querySelector('header.home-logo-header'); return { h, w: h?.querySelector('.home-user-welcome'), side: [h?.querySelector('.brand-button'), h?.querySelector('.home-left-actions')].filter(Boolean) } }
  /* The animations run on the sky inside the slot, never on the slot itself: Home measures the slot (hlLift and
     its watch) to keep the sky under the status bar, and a moved slot would be measured as a gap and shifted. */
  let playing = false;
  const skyOf = () => app.querySelector('.hl-sky-slot > .hl-sky');
  async function play(to) {
    const slot = app.querySelector('.hl-sky-slot'), sky0 = skyOf();
    if (!slot || !sky0 || playing) { force = null; setLast(to); redraw(); return }
    playing = true;
    try {
      const { w, side } = headerParts();
      const sea = document.getElementById('sh-season');
      const fromY = to === 'rh' && sea ? sea.getBoundingClientRect().top : null;
      await Promise.all([
        sky0.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-28px)' }], { duration: 650, easing: ease, fill: 'forwards' }).finished,
        ...side.map(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'forwards' }).finished)
      ]).catch(() => {});
      const w0 = w?.getBoundingClientRect();
      force = null; setLast(to);
      if (view !== 'home' || !slot.isConnected) return;
      redraw();
      // the old sky may have been patched in place: drop what the fade left on it
      sky0.getAnimations().forEach(a => a.cancel()); side.forEach(e => e.getAnimations().forEach(a => a.cancel()));
      const sky = skyOf(); if (!sky) return;
      sky.getAnimations().forEach(a => a.cancel());
      try { hlLift() } catch (e) {}
      const w1 = w?.getBoundingClientRect();
      if (w && w0 && w1 && (w0.left !== w1.left || w0.top !== w1.top)) w.animate([{ translate: `${w0.left - w1.left}px ${w0.top - w1.top}px` }, { translate: '0 0' }], { duration: 900, easing: ease });
      if (to === 'rh') {
        sky.querySelector('.rh-lns')?.animate([{ transform: 'translateY(-170px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1200, easing: 'cubic-bezier(.2,.8,.2,1.08)' });
        const top = sky.getBoundingClientRect().top, dy = fromY != null ? Math.min(260, Math.max(0, fromY - top)) : 120;
        await sky.animate([{ transform: `translateY(${dy}px)`, opacity: 0 }, { transform: `translateY(${dy * 0.3}px)`, opacity: .7, offset: .45 }, { transform: 'none', opacity: 1 }], { duration: 1200, easing: ease }).finished.catch(() => {});
      } else {
        side.forEach(e => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800 }));
        await sky.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 1000, easing: ease }).finished.catch(() => {});
      }
    } finally {
      playing = false;
      // one last measure once everything is still
      if (view === 'home') try { hlLift() } catch (e) {}
    }
  }

  /* Decide, each time Home is drawn, whether the look changes now; if it does, draw the old look first and play
     the change a moment later. */
  function settle() {
    const want = isRamadanLook(season()) ? 'rh' : 'home', last = lastLook();
    if (playing) { force = null; return null }   // a change is already on screen: let it finish
    // the way out holds the front's last middle: with none drawn yet (left Home before it came in), just switch
    const change = want !== last && view === 'home' && !document.hidden && !reduce.matches && (want === 'rh' || !!lastMid);
    force = change ? last : null;
    if (!change && want !== last) setLast(want);
    return change ? () => setTimeout(() => { if (view === 'home' && force === last) play(want); else force = null }, 900) : null;
  }
  const prevLayout = homeLayout;
  homeLayout = function (...args) {
    const go = settle();
    const r = prevLayout.apply(this, args);
    if (view === 'home') { document.body.classList.toggle('rh-on', look() === 'rh'); pvPill(); go?.() }
    return r;
  };

  /* preview only: a small way back to the preview panel, since from Eid Home has no Ramadan entry */
  function pvPill() {
    document.getElementById('rh-pv')?.remove();
    const st = season();
    // previewing Eid while the real date is before Ramadan: the real countdown below would read as part of the season
    document.body.classList.toggle('rh-pv-after', !!st?.preview && ['eid', 'after', 'closed'].includes(st.phase));
    if (!st?.preview || view !== 'home') return;
    const L = { soon: 'قبل الفتح', prep: 'الاستعداد', live: 'اليوم ' + A(st.day), eid: 'العيد', after: 'ما بعد العيد', closed: 'مغلق' };
    app.insertAdjacentHTML('beforeend', `<button id="rh-pv" class="rh-pv" onclick="RH.previewPanel()"><b>${T('معاينة رمضان')}</b><span>${T(L[st.phase] || '')}</span></button>`);
  }

  /* ---------- preview (developers and store reviewers): a sheet over Home ----------
     Opened by a long press on the season's countdown or on the Ramadan front (a code is asked the first time),
     and from the «معاينة رمضان» pill while previewing. Every choice shows on Home straight away. */
  const PH = [['soon', 'قبل الفتح'], ['prep', 'الاستعداد'], ['live', 'أيام الشهر'], ['eid', 'العيد'], ['after', 'ما بعد العيد']];
  const hap = () => { try { AndroidReader?.haptic?.(0) } catch (e) {} };
  function codeSheet() {
    return new Promise(res => {
      document.querySelector('.rhp-code')?.remove();
      const w = document.createElement('div'); w.className = 'rhp-code'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', T('رمز المعاينة'));
      w.innerHTML = `<form><b>${T('رمز المعاينة')}</b><small>${T('للمطورين ومراجعي المتجر')}</small><input autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" aria-label="${T('رمز المعاينة')}"><div><button type="button" class="no">${T('إلغاء')}</button><button class="go">${T('دخول')}</button></div></form>`;
      document.body.append(w);
      const done = v => { w.remove(); res(v) };
      w.addEventListener('click', e => { if (e.target === w) done(null) });
      w.querySelector('.no').onclick = () => done(null);
      w.querySelector('form').onsubmit = e => { e.preventDefault(); done(w.querySelector('input').value) };
      setTimeout(() => w.querySelector('input').focus(), 60);
    });
  }
  async function previewPanel() {
    const eng = E(); if (!eng?.preview) return;
    if (!season()?.preview) {
      const code = eng.preview.dev ? 'dev' : await codeSheet();
      if (code == null) return;
      if (!(await eng.preview.unlock(code))) { try { showSmallNotice(T('رمز غير صحيح')) } catch (e) {} return }
    }
    paintPanel();
  }
  function paintPanel() {
    const st = season(), p = E()?.preview?.state?.() || {};
    if (!st?.preview) { closePanel(); return }
    let wx = ''; try { wx = sessionStorage.getItem('rh.wx.pv') || '' } catch (e) {}
    const seg = (items, on, act) => `<div class="rhp-seg">${items.map(([k, t]) => `<button type="button" class="${on === k ? 'on' : ''}" data-act="${act}" data-k="${k}">${T(t)}</button>`).join('')}</div>`;
    const live = st.phase === 'live', ramadan = st.phase === 'prep' || live;
    const html = `<div class="rhp-in"><div class="rhp-h"><b>${T('معاينة رمضان')}</b><button type="button" class="rhp-x" data-act="close" aria-label="${T('إغلاق')}">✕</button></div>
      <p class="rhp-t">${T('المرحلة')}</p>${seg(PH, p.phase || st.phase, 'phase')}
      ${live || p.phase === 'live' ? `<p class="rhp-t">${T('اليوم')}</p><div class="rhp-days">${Array.from({ length: 30 }, (_, i) => `<button type="button" class="${st.day === i + 1 ? 'on' : ''}" data-act="day" data-k="${i + 1}">${A(i + 1)}</button>`).join('')}</div>` : ''}
      ${ramadan ? `<p class="rhp-t">${T('وقت اليوم في واجهة الرئيسية')}</p>${seg(TODS, p.tod || 'now', 'tod')}
      <p class="rhp-t">${T('الطقس في واجهة الرئيسية')}</p>${seg(WX_PV, wx, 'wx')}` : ''}
      <div class="rhp-row"><button type="button" class="go" data-act="close">${T('تم')}</button><button type="button" data-act="end">${T('إنهاء المعاينة')}</button></div></div>`;
    let w = document.querySelector('.rhp');
    if (!w) {
      w = document.createElement('div'); w.className = 'rhp'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', T('معاينة رمضان'));
      w.addEventListener('click', e => {
        if (e.target === w) return closePanel();
        const b = e.target.closest('[data-act]'); if (!b) return;
        const k = b.dataset.k, act = b.dataset.act; hap();
        if (act === 'close') return closePanel();
        if (act === 'end') {
          // leaving a Ramadan look for the real date plays the way out, as on the real date
          const out = view === 'home' && look() === 'rh' && !reduce.matches;
          closePanel(); hush = out;
          try { E().preview.end() } finally { hush = false }
          try { sessionStorage.removeItem('rh.wx.pv') } catch (e) {}
          if (out && !isRamadanLook(season())) { try { scrollTo({ top: 0, behavior: 'smooth' }) } catch (e) {} play('home').finally(() => { if (view === 'home') pvPill() }) }
          else if (view === 'home') home();
          return
        }
        if (act === 'phase') E().preview.set(k === 'live' ? { phase: k, day: E().preview.state()?.day || 1 } : { phase: k });
        else if (act === 'day') E().preview.set({ phase: 'live', day: +k });
        else if (act === 'tod') E().preview.set({ tod: k });
        else if (act === 'wx') { try { k ? sessionStorage.setItem('rh.wx.pv', k) : sessionStorage.removeItem('rh.wx.pv') } catch (e) {} lastKey = ''; if (view === 'home') redraw() }
        if (w.isConnected) paintPanel();   // a change between looks closes it, so the change shows
      });
      document.body.append(w);
      if (!reduce.matches) w.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    }
    w.innerHTML = html;
    try { uiLocalize?.(w) } catch (e) {}
  }
  function closePanel() { document.querySelector('.rhp')?.remove() }
  // a long press opens it (as the journey card used to)
  let press = 0;
  document.addEventListener('touchstart', e => { if (view !== 'home' || !e.target.closest?.('#sh-season,.rh-sky')) return; clearTimeout(press); press = setTimeout(() => { press = 0; hap(); previewPanel() }, 1500) }, { passive: true });
  for (const ev of ['touchend', 'touchcancel', 'touchmove']) document.addEventListener(ev, () => { clearTimeout(press); press = 0 }, { passive: true });
  window.RH = { previewPanel };
  // a phase picked in the preview that changes the look plays the change, as on the real date
  let hush = false;   // set while ending the preview plays its own way out
  try { E()?.on?.(() => { if (hush) return; lastKey = ''; if (view !== 'home') return; const go = settle(); redraw(); pvPill(); if (go) { closePanel(); try { scrollTo({ top: 0, behavior: 'smooth' }) } catch (e) {} go() } }) } catch (e) {}
  // Home was first drawn before this file loaded: take it from here
  if (typeof view !== 'undefined' && view === 'home') { const go = settle(); redraw(); pvPill(); go?.() }
})();
