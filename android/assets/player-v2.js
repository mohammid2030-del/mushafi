'use strict';
/* «المشغل» — a listening room: a living now-playing card (or today's suggestion), quick tools, reciters
   in gold rings, live broadcasts that breathe, and radios that show when they are on air.
   Playback, resume, radios, downloads and live channels are recitation-hub.js's own functions. */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const ic = n => safe(() => uiIcon(n)) || '';
  const dic = n => safe(() => hxSvg(n)) || ic(n);
  const name = id => safe(() => fullReaderName(id)) || safe(() => surahCatalog[id].name) || '';
  const face = (id, cls = '') => safe(() => rhPortrait(id, cls)) || '';
  const W = t => String(t).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const mt = ms => W(safe(() => mediaTime(ms)) || '');
  const eq = on => `<span class="pv-eq${on ? ' on' : ''}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>`;

  // a suggestion when nothing has been played yet: Friday → الكهف, night → الملك, otherwise يس
  function suggestion() {
    const d = new Date(), h = d.getHours(), reader = surahCatalog[surahReader] ? surahReader : (audioReaderOrder.find(id => surahCatalog[id]) || 7);
    if (d.getDay() === 5) return { reader, chapter: 18, tag: 'يوم الجمعة' };
    if (h >= 20 || h < 4) return { reader, chapter: 67, tag: 'قبل النوم' };
    return { reader, chapter: 36, tag: 'اقتراح اليوم' };
  }

  /* the hero replaces the small follow card (rhRefresh repaints #rh-follow with this) */
  window.rhFollowMarkup = rhFollowMarkup = function () {
    const live = typeof fullSurahActive === 'function' && fullSurahActive(), last = live ? { reader: surahState.reader, chapter: surahState.chapter } : rhLast();
    const radioOn = rhRadio && rhRadio.id;
    if (!last && !radioOn) {
      const s = suggestion(), ch = chapters[s.chapter - 1];
      return `<section class="pv-hero idle"><div class="pv-hero-bg" aria-hidden="true">${face(s.reader, 'pv-bgface')}</div>
        <div class="pv-hero-in"><div class="pv-art">${face(s.reader, 'round')}<span class="pv-ring"></span></div>
          <div class="pv-tx"><span class="pv-kick">${s.tag}</span><strong class="pv-surah">سورة ${ch.name_arabic}</strong><small>${esc(name(s.reader))}</small></div></div>
        <div class="pv-ctl"><button class="pv-play" aria-label="تشغيل" onclick="startFullSurah(${s.reader},${s.chapter},'listen')">${ic('play')}</button><span class="pv-hint">ابدأ الاستماع</span></div></section>`;
    }
    if (radioOn && !live) {
      const st = rhRadios.find(r => r.id === rhRadio.id) || {}, playing = rhRadio.status === 'playing';
      return `<section class="pv-hero radio${playing ? ' on' : ''}"><div class="pv-hero-in"><div class="pv-art radio">${ic('radio')}<span class="pv-ring"></span></div>
        <div class="pv-tx"><span class="pv-kick"><i class="pv-live"></i>${playing ? 'على الهواء' : 'جارٍ الاتصال…'}</span><strong class="pv-surah">${esc(st.title || '')}</strong><small>${esc(st.place || '')}</small></div>${eq(playing)}</div>
        <div class="pv-ctl"><button class="pv-play" aria-label="إيقاف" onclick="rhRadioToggle('${rhRadio.id}')">${ic('pause')}</button><span class="pv-hint">إذاعة مباشرة</span></div></section>`;
    }
    const playing = live && ['playing', 'loading'].includes(surahState.status), ch = chapters[last.chapter - 1];
    const at = live ? surahState.position : last.position, dur = live ? surahState.duration : last.duration;
    const pct = dur && at ? Math.min(100, at / dur * 100) : 0;
    const sub = at > 5000 ? 'الدقيقة ' + mt(at) + (dur ? ' من ' + mt(dur) : '') : (live ? (playing ? 'يُتلى الآن' : 'متوقف مؤقتًا') : 'من حيث توقفت');
    return `<section class="pv-hero${playing ? ' on' : ''}"><div class="pv-hero-bg" aria-hidden="true">${face(last.reader, 'pv-bgface')}</div>
      <button class="pv-hero-in" onclick="${live ? 'fullSurahPlayerHome()' : 'rhResume()'}"><div class="pv-art">${face(last.reader, 'round')}<span class="pv-ring"></span></div>
        <div class="pv-tx"><span class="pv-kick">${live ? (playing ? '<i class="pv-live"></i>يُتلى الآن' : 'متوقف مؤقتًا') : 'تابع الاستماع'}</span><strong class="pv-surah">سورة ${ch.name_arabic}</strong><small>${esc(name(last.reader))}</small></div>${eq(playing)}</button>
      <div class="pv-prog"><span class="rh-mini-bar"><i style="width:${pct}%"></i></span><em translate="no" data-rh-sub>${sub}</em></div>
      <div class="pv-ctl"><button class="pv-sm" aria-label="السورة السابقة" onclick="pvStep(-1)">${ic('skipNext')}</button><button class="pv-play" aria-label="${playing ? 'إيقاف مؤقت' : 'تشغيل'}" onclick="rhToggle()">${ic(playing ? 'pause' : 'play')}</button><button class="pv-sm" aria-label="السورة التالية" onclick="pvStep(1)">${ic('skipPrev')}</button></div></section>`;
  };
  window.pvStep = function (d) {
    const live = fullSurahActive(), last = live ? { reader: surahState.reader, chapter: surahState.chapter } : rhLast(); if (!last) return;
    const c = Math.max(1, Math.min(114, last.chapter + d)); if (c === last.chapter) return;
    startFullSurah(last.reader, c, 'listen'); setTimeout(rhRefresh, 250);
  };

  window.rhRadioCard = rhRadioCard = function (r) {
    const on = rhRadio.id === r.id, playing = on && rhRadio.status === 'playing';
    return `<button class="pv-radio${on ? ' on' : ''}" data-radio="${r.id}" onclick="rhRadioToggle('${r.id}')"><span class="pv-radio-ic">${on ? eq(playing) : dic('radio')}</span><span class="pv-radio-tx"><strong>${r.title}</strong><small>${on ? (playing ? 'على الهواء الآن' : 'جارٍ الاتصال…') : r.place}</small></span><span class="pv-radio-go">${ic(on ? 'pause' : 'play')}</span></button>`;
  };
  const prevPaint = window.rhPaintRadios;
  window.rhPaintRadios = rhPaintRadios = function () { const r = prevPaint.apply(this, arguments); safe(rhRefresh); return r; };

  /* repaint the hero only when what it shows changes (surah, reader, playing/paused, radio); the progress line and
     time are updated in place, so the card never re-enters, shakes or blinks while a recitation plays */
  const heroKey = html => html.replace(/<div class="pv-prog">[\s\S]*?<\/div>/, '');
  window.rhRefresh = rhRefresh = function () {
    const box = document.getElementById('rh-follow'); if (view !== 'recitation' || !box) return;
    const html = rhFollowMarkup(), key = heroKey(html);
    if (box.dataset.key === key && box.querySelector('.pv-hero')) { pvTick(); return; }
    const first = !box.dataset.key; box.dataset.key = key; box.innerHTML = html;
    if (!first) box.querySelector('.pv-hero')?.classList.add('pv-still');
    safe(() => uiLocalize(box));
  };
  function pvTick() {
    if (view !== 'recitation' || !safe(fullSurahActive)) return;
    const box = document.getElementById('rh-follow'); if (!box) return;
    const at = surahState.position || 0, dur = surahState.duration || 0, playing = ['playing', 'loading'].includes(surahState.status);
    const bar = box.querySelector('.rh-mini-bar>i'); if (bar) bar.style.width = (dur && at ? Math.min(100, at / dur * 100) : 0) + '%';
    const sub = box.querySelector('[data-rh-sub]'); if (sub) { const t = at > 5000 ? 'الدقيقة ' + mt(at) + (dur ? ' من ' + mt(dur) : '') : (playing ? 'يُتلى الآن' : 'متوقف مؤقتًا'); if (sub.textContent !== t) sub.textContent = t; }
  }
  const prevUpd = window.updateFullSurahUI;
  window.updateFullSurahUI = updateFullSurahUI = function (...a) {
    const r = prevUpd.apply(this, a);
    if (view === 'recitation') pvTick();
    return r;
  };

  /* ---------- getting back from the listening screen ----------
     Listening opened from the reciter page returns to that reciter page over «المشغل» (not over the home screen);
     listening opened from «المشغل» itself returns to «المشغل». The old surah index / reciters pages are not used any more. */
  let listenFrom = null;
  function openReciterPage(stage, reader, chapter) {
    recitationHub();
    openHomeRecitation(stage === 'readers' ? 'readers' : 'chapters');
    const s = homeRecitationSession; if (!s) return;
    if (reader && surahCatalog[reader]) s.reader = reader;
    if (chapter) s.chapter = chapter;
    if (stage !== 'readers') renderHomeRecitation(stage);
  }
  const prevPlayerHome = window.fullSurahPlayerHome;
  window.fullSurahPlayerHome = fullSurahPlayerHome = function (...a) {
    const s = typeof homeRecitationSession !== 'undefined' ? homeRecitationSession : null;
    if (s) listenFrom = { via: 'reciter', origin: s.originView, reader: s.reader, chapter: s.chapter };
    else if (view === 'recitation') listenFrom = { via: 'hub' };
    else if (view !== 'surah-listen') listenFrom = null;
    const r = prevPlayerHome.apply(this, a);
    const back = document.getElementById('listen-back'); if (back && listenFrom) back.onclick = () => leaveListening();
    const stop = document.getElementById('full-player-stop'); if (stop && listenFrom) stop.onclick = () => { stopFullSurah(); leaveListening(); };
    return r;
  };
  function leaveListening() {
    const f = listenFrom; listenFrom = null; homeRecitationFullscreen = null;
    if (f && f.via === 'reciter' && f.origin === 'recitation') { openReciterPage('chapters', f.reader); return true; }
    if (f && f.via === 'reciter') { returnHomeRecitationOld(); return true; }
    recitationHub(); return true;
  }
  const returnHomeRecitationOld = () => { home(); openHomeRecitation('chapters'); };
  window.returnHomeRecitation = returnHomeRecitation = function () { if (listenFrom) return leaveListening(); returnHomeRecitationOld(); };
  const prevBack = window.handleBack;
  window.handleBack = handleBack = function (...a) {
    if (view === 'surah-listen' && !activeSheet && !selectedVerseKey && !(typeof reciterPicker !== 'undefined' && reciterPicker) && !(typeof homeRecitationSession !== 'undefined' && homeRecitationSession)) { leaveListening(); return; }
    return prevBack.apply(this, a);
  };
  // the old surah index and reciters pages now open the new reciter page / reciters grid
  window.surahIndex = surahIndex = function (reader) { openReciterPage('chapters', reader || surahState?.reader); };
  window.surahReadersHome = surahReadersHome = function () { openReciterPage('readers'); };

  const prevEnter = window.enterSection;
  window.enterSection = enterSection = function (name, ...r) { document.body.classList.toggle('pv-on', name === 'recitation'); return prevEnter.call(this, name, ...r); };

  window.recitationHub = recitationHub = function () {
    enterSection('recitation', 'n-player');
    const readers = audioReaderOrder.filter(id => surahCatalog[id]), mine = surahCatalog[surahReader] ? surahReader : null;
    const ordered = mine ? [mine, ...readers.filter(id => id !== mine)] : readers;
    const recent = rhRecent();
    app.innerHTML = `<div class="pv">
      <div class="pv-head"><div><h1>المشغل</h1><p>استمع، وتدبّر، واحفظ</p></div><button class="pv-round" aria-label="كل القراء" onclick="openHomeRecitation('readers')">${ic('search')}</button></div>
      <div id="rh-follow">${rhFollowMarkup()}</div>
      <div class="pv-tools">
        <button onclick="openHomeRecitation('chapters')"><span>${dic('book')}</span><b>السور</b><small>114 سورة</small></button>
        <button onclick="rhDownloads()"><span>${dic('download')}</span><b>تنزيلاتي</b><small>دون إنترنت</small></button>
        <button onclick="rhMemorize()"><span>${dic('repeat')}</span><b>الحفظ والتكرار</b><small>آية بآية</small></button>
      </div>
      <section class="pv-sec"><div class="pv-sec-h"><h2>القراء</h2><button class="pv-more" onclick="openHomeRecitation('readers')">عرض الكل ${ic('chevron')}</button></div>
        <div class="pv-readers">${ordered.map((id, i) => `<button class="pv-reader${id === mine ? ' mine' : ''}" style="--i:${i}" onclick="rhOpenReader(${id})"><span class="pv-rface">${face(id, 'round')}</span>${id === mine ? '<em>قارئك</em>' : ''}<b>${esc(surahCatalog[id].name)}</b></button>`).join('')}</div></section>
      <section class="pv-sec"><div class="pv-sec-h"><h2><i class="pv-live"></i>بث مباشر</h2></div>
        <div class="pv-lives">${rhLiveCard('makkah')}${rhLiveCard('madinah')}</div></section>
      <section class="pv-sec"><div class="pv-sec-h"><h2>إذاعات القرآن</h2><span class="pv-note">على مدار الساعة</span></div>
        <div class="pv-radios short" id="rh-radios">${rhRadios.map(rhRadioCard).join('')}</div><button class="pv-allr" onclick="this.previousElementSibling.classList.remove('short');this.remove()">كل الإذاعات (${rhRadios.length})</button></section>
      ${recent.length ? `<section class="pv-sec"><div class="pv-sec-h"><h2>شغّلتها مؤخرًا</h2></div><div class="pv-recent">${recent.map(v => `<button onclick="startFullSurah(${v.reader},${v.chapter},'listen')">${face(v.reader, 'round sm')}<span><strong>سورة ${chapters[v.chapter - 1].name_arabic}</strong><small>${esc(name(v.reader))}</small></span><i>${ic('play')}</i></button>`).join('')}</div></section>` : ''}
    </div>`;
    document.body.classList.add('pv-on');
    safe(() => uiLocalize(app)); safe(revealSection);
    if (!readers.length && typeof surahReady !== 'undefined') surahReady.then(() => { if (view === 'recitation' && Object.keys(surahCatalog).length) recitationHub(); }).catch(() => {});
  };
})();
