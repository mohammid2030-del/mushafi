'use strict';
/* Reader redesign: the controls shown on a tap, the reading settings, and the tafsir sheet.
   Everything here calls the existing reader functions (showPage, openQuran, showTafsir data, inline verse audio,
   saveFeatureVerse…); page rendering and the turn chain are untouched. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const W = n => String(n);
  const I = {
    x: '<path d="M6 6l12 12M18 6 6 18"/>', play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    share: '<path d="M12 4v11M8 8l4-4 4 4M5 13v6h14v-6"/>', mark: '<path d="M6 4h12v17l-6-4-6 4z"/>', size: '<path d="M4 18 9 6l5 12M6 14h6M15 18l3-7 3 7M16 16h4"/>',
    back: '<path d="M9 6l6 6-6 6"/>', search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4-4"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    head: '<path d="M4 15a8 8 0 0 1 16 0"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
    tafsir: '<path d="M5 4h11l3 3v13H5z"/><path d="M9 10h6M9 14h6M9 18h3"/>', ward: '<path d="M4 19V5M4 19h16M8 15l3-4 3 2 4-6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    curl: '<path d="M5 4h9l5 5v11H5z"/><path d="M14 4v5h5"/><path d="M5 20c4-1 7-4 9-8"/>', slide: '<rect x="3" y="5" width="9" height="14" rx="2"/><path d="M15 9l3 3-3 3"/><path d="M18 12h-4"/>',
    none: '<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M13 8l-3 4h4l-3 4"/>', frame: '<rect x="4" y="3" width="16" height="18" rx="2"/><rect x="7" y="6" width="10" height="12" rx="1"/>',
    vib: '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4 9v6M20 9v6"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
    moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>', follow: '<path d="M4 12h12M12 6l6 6-6 6"/><path d="M20 4v16"/>'
  };
  const ic = (n, s = 20) => `<svg class="ru-i" viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true">${I[n]}</svg>`;
  const safe = f => { try { return f() } catch (e) { return undefined } };
  const firstKey = p => mushafPages[p]?.keys?.[0];
  const chapterOf = p => { const k = firstKey(p); return k ? chapters[+k.split(':')[0] - 1] : null };

  /* ================= preferences ================= */
  const pref = {
    get paper() { const v = localStorage.mushafPaper; return ['white', 'cream', 'antique', 'night'].includes(v) ? v : 'white' },
    get frame() { return false },
    get awake() { return localStorage.readingKeepAwake !== '0' },
    get autoNight() { return localStorage.readingAutoNight === '1' },
  };
  function applyPaper() {
    const b = document.body;
    ['cream', 'antique'].forEach(p => b.classList.toggle('paper-' + p, pref.paper === p));
    b.classList.toggle('mushaf-frame', pref.frame);
  }
  function nightNow() {
    const d = safe(() => readPrayerData());
    const now = Date.now();
    const day = d?.days?.find(x => x && x.sunrise && x.maghrib && Math.abs(x.maghrib - now) < 30 * 3600e3 && new Date(x.date || x.maghrib).toDateString() === new Date(now).toDateString()) || d?.days?.[0];
    if (day && day.sunrise && day.maghrib) return now >= day.maghrib || now < day.sunrise;
    const h = new Date().getHours(); return h >= 18 || h < 6;
  }
  let forcedDark = false;
  function applyReaderNight() {
    const want = view === 'reader' && (pref.paper === 'night' || (pref.autoNight && nightNow()));
    if (want && !document.body.classList.contains('dark')) { forcedDark = true; document.body.classList.add('dark'); document.documentElement.style.colorScheme = 'dark'; safe(() => AndroidReader?.setAppTheme?.(true)) }
    else if (!want && forcedDark) { forcedDark = false; safe(() => applyAppTheme()) }
  }
  function applyAwake() { safe(() => window.AndroidReader?.setKeepAwakeReading?.(pref.awake)) }
  applyPaper(); applyAwake();
  setInterval(() => { if (view === 'reader') applyReaderNight() }, 60000);

  /* ================= reading settings ================= */
  const turnStyles = [['curl', 'تقليب ورقي'], ['slide', 'انزلاق سريع'], ['none', 'بدون حركة']];
  const papers = [['white', 'أبيض', '#ffffff', '#222'], ['cream', 'كريمي', '#f6edd8', '#2a2116'], ['antique', 'عتيق', '#e9e0cc', '#3a3020'], ['night', 'ليلي', '#0f0d0b', '#e8d9b6']];
  const row = (id, icon, title, note, on) => `<label class="ru-row"><span class="ru-ri">${(typeof hxSvg === 'function' && safe(() => hxSvg(icon))) || ic(icon, 18)}</span><span class="ru-rt"><b>${title}</b>${note ? `<small>${note}</small>` : ''}</span><input type="checkbox" role="switch" class="ru-tg" data-pref="${id}" ${on ? 'checked' : ''}></label>`;
  showReadingSettings = function () {
    safe(() => hideVerseToolbar());
    const content = featureSheet('إعدادات القراءة', 'reading-settings');
    const panel = content.closest('.feature-sheet'); panel.classList.add('ru-settings');
    const reduced = safe(() => systemReducedMotion.matches);
    const paint = () => {
      const turn = reduced ? 'none' : (allowsMotion() ? pageTurnStyle() : 'none');
      content.innerHTML = `
        <div class="ru-lbl">لون الورق</div>
        <div class="ru-papers">${papers.map(([v, l, bg, ink]) => `<button type="button" class="ru-pp ${pref.paper === v ? 'on' : ''}" data-paper="${v}"><i style="background:${bg};color:${ink}"></i>${l}</button>`).join('')}</div>
        <div class="ru-lbl">تقليب الصفحات</div>
        <div class="ru-turns">${turnStyles.map(([v, l]) => `<button type="button" class="ru-tc ${turn === v ? 'on' : ''}" data-turn="${v}" ${reduced && v !== 'none' ? 'disabled' : ''}>${ic(v, 24)}<span>${l}</span></button>`).join('')}</div>
        ${reduced ? '<p class="ru-note">تقليل الحركة مفعّل من إعدادات جهازك، فالتقليب يكون بدون حركة.</p>' : ''}
        <div class="ru-lbl">راحة القراءة</div>
        <div class="ru-rows">
          ${row('haptics', 'vib', 'اهتزاز خفيف', 'عند التقليب والضغط المطوّل وحفظ العلامة', readingPrefs.haptics)}
          ${row('awake', 'sun', 'إبقاء الشاشة مضيئة', 'أثناء القراءة في المصحف', pref.awake)}
          ${row('night', 'moon', 'الوضع الليلي تلقائياً', 'بعد المغرب حتى الشروق، حسب مدينتك', pref.autoNight)}
          ${row('follow', 'follow', 'متابعة التلاوة', 'الانتقال إلى صفحة الآية التي تُتلى', readingPrefs.follow)}
        </div>`;
      safe(() => uiLocalize(content));
      content.querySelectorAll('[data-paper]').forEach(b => b.onclick = () => { localStorage.mushafPaper = b.dataset.paper; applyPaper(); applyReaderNight(); tick(); paint() });
      content.querySelectorAll('[data-turn]').forEach(b => b.onclick = () => {
        const v = b.dataset.turn; localStorage.pageTurnStyle = v; localStorage.pageTurnChosen = '1';
        if (v !== 'none' && !readingPrefs.motion) { readingPrefs.motion = true; localStorage.readingMotion = '1'; safe(() => applyReadingPrefs()) }
        tick(); paint();
      });
      content.querySelectorAll('[data-pref]').forEach(inp => inp.onchange = () => {
        const on = inp.checked;
        switch (inp.dataset.pref) {
          case 'frame': localStorage.mushafFrame = on ? '1' : '0'; applyPaper(); refit(); break;
          case 'haptics': readingPrefs.haptics = on; localStorage.readingHaptics = on ? '1' : '0'; break;
          case 'awake': localStorage.readingKeepAwake = on ? '1' : '0'; applyAwake(); break;
          case 'night': localStorage.readingAutoNight = on ? '1' : '0'; applyReaderNight(); break;
          case 'follow': readingPrefs.follow = on; localStorage.audioFollow = on ? '1' : '0'; break;
        }
        tick();
      });
    };
    paint();
  };
  const tick = () => safe(() => { if (readingPrefs.haptics) tactile() });
  function refit() { if (view === 'reader') safe(() => document.querySelectorAll('.mushaf-reader .page-lines').forEach(b => fitPageBox(b, +b.dataset.page))) }

  /* ================= controls on tap ================= */
  let rcOn = false;
  function wardToday() { return safe(() => { const s = wardStats(); return { n: s.today, goal: s.goal } }) || null }
  function rcMarkup() {
    const p = pageNumber, ch = chapterOf(p), info = mushafPages[p] || {}, key = firstKey(p), marked = safe(() => saved.includes(key)), wd = safe(() => window.wardSession?.active()) ? wardToday() : null;
    return `<div class="rc2-top"><button type="button" class="rc2-b" data-rc="back" aria-label="الخروج من المصحف">${ic('back')}</button>
      <div class="rc2-tt"><b>سورة ${ch ? ch.name_arabic : ''}</b><small><span>الجزء ${W(info.juz || '')}</span><span>الحزب ${W(info.hizb || '')}</span></small></div>
      <button type="button" class="rc2-b" data-rc="search" aria-label="البحث">${ic('search')}</button>
      <button type="button" class="rc2-b ${marked ? 'on' : ''}" data-rc="mark" aria-label="علامة">${ic('mark')}</button></div>
    <div class="rc2-qa">
      <button type="button" class="rc2-q main" data-rc="listen"><span>${ic('head')}</span>استماع</button>
      <button type="button" class="rc2-q" data-rc="tafsir"><span>${ic('tafsir')}</span>التفسير</button>
      <button type="button" class="rc2-q" data-rc="index"><span>${ic('list')}</span>الفهرس</button>
      <button type="button" class="rc2-q" data-rc="ward"><span>${ic('ward')}</span>وردي</button>
      <button type="button" class="rc2-q" data-rc="settings"><span>${ic('gear')}</span>القراءة</button></div>
    <div class="rc2-bot"><div class="rc2-bl"><span>صفحة <b>${W(p)}</b> من 604</span>${wd ? `<button type="button" class="rc2-ward ${safe(() => wardCountedNow()) ? 'on' : ''}" data-rc="count"><span>وردي <b>${W(wd.n)} / ${W(wd.goal)}</b></span><em>${safe(() => wardCountedNow()) ? '✓ محسوبة' : 'قرأتها ✓'}</em></button>` : ''}</div>
      <div class="rc2-scrub"><div class="rc2-ticks">${Array.from({ length: 30 }, (_, i) => `<i style="right:${(i / 29 * 100).toFixed(2)}%"></i>`).join('')}</div>
        <input type="range" class="rc2-range" min="1" max="604" value="${p}" aria-label="اختيار الصفحة" dir="rtl" style="--v:${((p - 1) / 603 * 100).toFixed(2)}%">
        <div class="rc2-bubble" hidden></div></div></div>`;
  }
  function rcRender() {
    let el = $('.rc2');
    if (!rcOn || view !== 'reader') { el?.remove(); document.body.classList.remove('rc2-on'); return }
    /* a fresh bar ignores taps for a moment: the tap on the page that shows it must not land on the button that appears under the finger */
    if (!el) { el = document.createElement('div'); el.className = 'rc2 rc2-arm'; document.body.append(el); setTimeout(() => el.classList.remove('rc2-arm'), 380) }
    el.innerHTML = rcMarkup(); document.body.classList.add('rc2-on'); safe(() => uiLocalize(el));
    el.querySelectorAll('[data-rc]').forEach(b => b.onclick = e => { e.stopPropagation(); rcAct(b.dataset.rc) });
    const range = el.querySelector('.rc2-range'), bubble = el.querySelector('.rc2-bubble');
    range.oninput = () => {
      const v = +range.value, ch = chapterOf(v), juz = mushafPages[v]?.juz, lo = +range.min || 1, hi = +range.max || 604, f = hi > lo ? (v - lo) / (hi - lo) * 100 : 0; range.style.setProperty('--v', f.toFixed(2) + '%');
      bubble.hidden = false; bubble.style.right = `calc(${f.toFixed(2)}% - 52px)`;
      bubble.innerHTML = `${ch ? ch.name_arabic : ''}<small>صفحة ${W(v)} · الجزء ${W(juz || '')}</small>`;
    };
    range.onchange = () => { bubble.hidden = true; safe(() => showPage(+range.value)) };
    ['pointerdown', 'click'].forEach(t => el.addEventListener(t, e => e.stopPropagation()));
    safe(() => window.rc2Decorate?.(el));
  }
  window.rc2Refresh = () => { if (rcOn) rcRender() };
  function rcAct(a) {
    const key = firstKey(pageNumber);
    switch (a) {
      case 'back': $('.reader-controls .reader-exit')?.click(); break;
      case 'search': rcSet(false); window.__rcFrom = Date.now(); safe(() => globalSearch('quran')); break;
      case 'mark': safe(() => saveFeatureVerse(key)); tick(); rcRender(); break;
      case 'listen': rcSet(false); const l = $('.reader-controls .listen-now'); if (l) l.click(); else safe(() => openAudio(key)); break;
      case 'tafsir': rcSet(false); showTafsir(key); break;
      case 'index': rcSet(false); window.__rcFrom = Date.now(); safe(() => openQuran()); break;
      case 'ward': rcSet(false); window.__rcFrom = Date.now(); safe(() => wardHome()); break;
      case 'settings': safe(() => showReadingSettings()); break;
      case 'count': safe(() => wardCountNow()); setTimeout(rcRender, 60); break;
    }
  }
  function rcSet(on) { rcOn = on; rcRender() }
  /* the old tap controls stay hidden (CSS); whenever any path shows or hides them, the new panel follows at once,
     so returning from a sheet never flashes the old panel first */
  safe(() => new MutationObserver(list => {
    for (const m of list) {
      const t = m.target; if (!t.classList?.contains('reader-controls') || t.classList.contains('full-surah-controls')) continue;
      const on = !t.classList.contains('hidden') && view === 'reader';
      if (on !== rcOn) rcSet(on);
    }
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }));
  const prevToggle = window.toggleControls;
  window.toggleControls = toggleControls = function (force) {
    const r = prevToggle.apply(this, arguments);
    rcSet(typeof controlsVisible !== 'undefined' ? controlsVisible : !rcOn);
    return r;
  };

  /* ================= tafsir ================= */
  let tsKey = null, tsTimer = 0;
  const tsSize = () => { const v = +localStorage.tafsirSize2; return [17, 19, 21, 23].includes(v) ? v : 19 };
  function verseGlyphs(key) {
    const p = versePages[key], out = [];
    for (const page of [p, p + 1]) {
      const d = window.mushafQul?.get(page) || mushafPages[page]; if (!d) continue;
      const words = []; for (const ln of Object.keys(d.lines).sort((a, b) => a - b)) for (const w of d.lines[ln]) if (w[1] === key) words.push(w[0]);
      if (words.length) out.push({ page, words });
    }
    return out;
  }
  function nextKey(key, d) {
    const [c, v] = key.split(':').map(Number);
    if (d > 0) return v < chapters[c - 1].verses_count ? c + ':' + (v + 1) : (c < 114 ? (c + 1) + ':1' : null);
    return v > 1 ? c + ':' + (v - 1) : (c > 1 ? (c - 1) + ':' + chapters[c - 2].verses_count : null);
  }
  function stopVerse() { clearInterval(tsTimer); tsTimer = 0; safe(() => { if (inlineVerse.status === 'playing' || inlineVerse.status === 'loading') stopInlineVerse() }) }
  showTafsir = async function (key) {
    if (!versePages[key]) return;
    if (!MushafiData.ready('tafsir')) { try { await MushafiData.load('tafsir') } catch (e) { } } // first tafsir of the session
    safe(() => hideVerseToolbar()); safe(() => highlightVerse(key));
    if (tsKey !== key) stopVerse();
    tsKey = key;
    const [c, v] = key.split(':').map(Number), ch = chapters[c - 1], p = versePages[key];
    let content = $('.ts2 #sheet-content');
    if (!content || activeSheet !== 'tafsir') { content = featureSheet('تفسير الآية', 'tafsir'); content.closest('.feature-sheet').classList.add('ts2') }
    const segs = verseGlyphs(key);
    const pageKeys = [...new Set(mushafPages[p].keys)], idx = pageKeys.indexOf(key);
    const marked = safe(() => saved.includes(key));
    content.innerHTML = `
      <div class="ts2-h"><div class="ts2-chips"><span>${ch.name_arabic}</span><span>الآية ${W(v)}</span><span>صفحة ${W(p)}</span></div><button type="button" class="ts2-x" aria-label="إغلاق">${ic('x', 16)}</button></div>
      <div class="ts2-card" role="group" aria-label="${ch.name_arabic}، الآية ${W(v)}"><span class="ts2-med">${ic('tafsir', 14)} تفسير الآية</span>
        <div class="ts2-ayah" aria-hidden="true">${segs.map(s => `<span style="font-family:Page${s.page}">${s.words.join(' ')}</span>`).join(' ')}</div>
        <div class="ts2-sr">${ch.verses[v - 1].text_uthmani}</div>
        ${pageKeys.length <= 16 ? `<div class="ts2-dots">${pageKeys.map((k, i) => `<i class="${i === idx ? 'on' : ''}"></i>`).join('')}</div>` : `<div class="ts2-count">${W(idx + 1)} / ${W(pageKeys.length)} في هذه الصفحة</div>`}
      </div>
      <div class="ts2-src"><b>التفسير الميسر</b><small>مجمع الملك فهد · يعمل دون إنترنت</small></div>
      <div class="ts2-text" style="font-size:${uiTextPx(tsSize())}">${(tafsirOf(key) || 'التفسير غير متاح لهذه الآية.').replace(/[<>&]/g, m => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[m]))}</div>
      <p class="ts2-note">اسحب بطاقة الآية يميناً أو يساراً للانتقال بين الآيات</p>
      <div class="ts2-dock"><button type="button" class="ts2-play" data-ts="play">${ic('play', 16)}<span>استمع للآية</span><span class="ts2-pr"><i></i></span></button>
        <button type="button" class="ts2-db ${marked ? 'on' : ''}" data-ts="mark" aria-label="علامة">${ic('mark')}</button>
        <button type="button" class="ts2-db" data-ts="copy" aria-label="نسخ">${ic('copy')}</button>
        <button type="button" class="ts2-db" data-ts="share" aria-label="مشاركة">${ic('share')}</button>
        <button type="button" class="ts2-db" data-ts="size" aria-label="حجم الخط">${ic('size')}</button></div>`;
    safe(() => uiLocalize(content));
    safe(() => segs.forEach(s => ensurePageFont(s.page)));
    content.querySelector('.ts2-x').onclick = () => { stopVerse(); closeFeatureSheet() };
    content.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => tsAct(b.dataset.ts, key, b, content));
    // swipe between verses on the card (RTL: pulling to the right brings the next verse)
    const card = content.querySelector('.ts2-card'); let sx = null, sy = 0;
    card.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY });
    card.addEventListener('pointerup', e => {
      if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { const k = nextKey(key, dx > 0 ? 1 : -1); if (k) { tick(); card.classList.add(dx > 0 ? 'go-l' : 'go-r'); setTimeout(() => showTafsir(k), 140) } }
    });
    paintPlay(content);
  };
  function paintPlay(content) {
    const b = content.querySelector('.ts2-play'); if (!b) return;
    const st = safe(() => inlineVerse.key === tsKey ? inlineVerse.status : 'stopped') || 'stopped';
    const busy = st === 'playing' || st === 'loading';
    b.classList.toggle('on', busy); b.querySelector('svg').outerHTML = ic(busy ? 'pause' : 'play', 16);
    b.querySelector('span').textContent = st === 'loading' ? 'جارٍ التجهيز…' : st === 'playing' ? 'إيقاف الاستماع' : 'استمع للآية';
    if (!busy && tsTimer) { clearInterval(tsTimer); tsTimer = 0 }
  }
  function tsAct(a, key, btn, content) {
    switch (a) {
      case 'play': {
        const st = safe(() => inlineVerse.key === key ? inlineVerse.status : 'stopped');
        if (st === 'playing' || st === 'loading') { stopVerse(); paintPlay(content); return }
        const ok = safe(() => {
          if (inlineVerse.key !== key) { stopInlineVerse(); inlineVerse.key = key; inlineVerse.completed = 0; inlineVerse.message = '' }
          const avail = audioReaderOrder.filter(r => audioVerseAvailable(r, key));
          if (!avail.length) return false;
          if (!avail.includes(inlineVerse.reader)) { inlineVerse.reader = avail[0]; localStorage.verseReader = inlineVerse.reader }
          playInlineVerse(); return true;
        });
        if (!ok) { safe(() => openAudio(key)); return }
        clearInterval(tsTimer); tsTimer = setInterval(() => { if (!document.contains(content)) { clearInterval(tsTimer); return } paintPlay(content) }, 300);
        paintPlay(content); break;
      }
      case 'mark': safe(() => saveFeatureVerse(key)); btn.classList.toggle('on', !!safe(() => saved.includes(key))); tick(); break;
      case 'copy': safe(() => copySelectedVerse(key)); tick(); break;
      case 'share': safe(() => shareSelectedVerse(key)); break;
      case 'size': { const s = [17, 19, 21, 23], n = s[(s.indexOf(tsSize()) + 1) % s.length]; localStorage.tafsirSize2 = n; content.querySelector('.ts2-text').style.fontSize = uiTextPx(n); tick(); break }
    }
  }
  const prevClose = closeFeatureSheet;
  closeFeatureSheet = function (...a) { if (activeSheet === 'tafsir') stopVerse(); return prevClose.apply(this, a) };


  /* ================= long press on a verse ================= */
  function lpText(key) { const t = tafsirOf(key) || ''; return t.length > 110 ? t.slice(0, 110).replace(/\s+\S*$/, '') + '…' : t }
  selectVerse = function (key, anchor) {
    if (!versePages[key]) return;
    safe(() => closeFeatureSheet()); highlightVerse(key); hideVerseToolbar();
    selectionAnchor = anchor || document.querySelector('.qword[data-key="' + key + '"]');
    const [c, v] = key.split(':').map(Number), ch = chapters[c - 1], p = versePages[key], info = mushafPages[p] || {};
    const marked = safe(() => saved.includes(key)), tx = lpText(key);
    const bar = document.createElement('div');
    bar.className = 'verse-toolbar lp2'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'خيارات ' + safe(() => verseReference(key)));
    bar.innerHTML = `<div class="lp2-h"><span class="lp2-m">${W(v)}</span><div class="lp2-t"><b>سورة ${ch.name_arabic} · الآية ${W(v)}</b><small>الجزء ${W(info.juz || '')} · الحزب ${W(info.hizb || '')} · صفحة ${W(p)}</small></div><button type="button" class="lp2-x selection-close" aria-label="إلغاء تحديد الآية">${ic('x', 15)}</button></div>
      <div class="lp2-a"><button type="button" class="main" data-lp="tafsir"><i>${ic('tafsir', 24)}</i>تفسير</button><button type="button" data-lp="audio"><i>${ic('head', 24)}</i>استماع</button><button type="button" data-lp="mark" class="${marked ? 'on' : ''}"><i>${ic('mark', 24)}</i>${marked ? 'محفوظة' : 'علامة'}</button><button type="button" data-lp="share"><i>${ic('share', 24)}</i>مشاركة</button></div>
      ${tx ? `<button type="button" class="lp2-q" data-lp="tafsir"><b><bdi>من التفسير الميسر</bdi></b><span class="lp2-qt" lang="ar" dir="rtl" translate="no">${tx.replace(/[<>&]/g, '')}</span></button>` : ''}
      <div class="lp2-c"><button type="button" data-lp="copy">${ic('copy', 15)}نسخ</button><button type="button" data-lp="card">${ic('frame', 15)}بطاقة للمشاركة</button><button type="button" data-lp="repeat">${ic('head', 15)}تكرار ×3</button></div>
      <i class="lp2-arrow"></i>`;
    bar.querySelector('.lp2-x').onclick = clearVerseSelection;
    bar.querySelectorAll('[data-lp]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      switch (b.dataset.lp) {
        case 'tafsir': showTafsir(key); break;
        case 'audio': hideVerseToolbar(); safe(() => openAudio(key)); break;
        case 'mark': safe(() => saveFeatureVerse(key)); tick(); { const m = !!safe(() => saved.includes(key)); b.classList.toggle('on', m); b.lastChild.textContent = m ? 'محفوظة' : 'علامة' } break;
        case 'share': case 'card': safe(() => shareSelectedVerse(key)); break;
        case 'copy': safe(() => copySelectedVerse(key)); tick(); break;
        case 'repeat': safe(() => { inlineVerse.count = 3; localStorage.verseRepeat = '3'; showInlineVerseAudio(key); playInlineVerse() }); break;
      }
    });
    ['pointerdown', 'click'].forEach(t => bar.addEventListener(t, e => e.stopPropagation()));
    safe(() => uiLocalize(bar));
    document.body.append(bar);
    positionVerseToolbar();
    safe(() => tactile(1));
  };
  const prevPos = positionVerseToolbar;
  positionVerseToolbar = function () {
    const bar = document.querySelector('.verse-toolbar.lp2'); if (!bar) return prevPos();
    const words = [...document.querySelectorAll('.mushaf-reader .qword[data-key="' + selectedVerseKey + '"]')];
    if (!words.length) return prevPos();
    let t = Infinity, b = -Infinity; words.forEach(w => { const r = w.getBoundingClientRect(); t = Math.min(t, r.top); b = Math.max(b, r.bottom) });
    const h = bar.offsetHeight, m = 12, safeTop = 12 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-safe-top')) || 0);
    let top, below = false;
    if (t - h - 16 >= safeTop) top = t - h - 16; else if (b + h + 16 <= innerHeight - m) { top = b + 16; below = true } else top = Math.max(safeTop, Math.min(innerHeight - h - m, t - h - 16));
    bar.style.top = top + 'px'; bar.classList.toggle('below', below);
    const anchor = selectionAnchor?.getBoundingClientRect?.(), ax = anchor ? (anchor.left + anchor.right) / 2 : innerWidth / 2;
    const br = bar.getBoundingClientRect();
    bar.querySelector('.lp2-arrow').style.left = Math.max(26, Math.min(br.width - 26, ax - br.left)) + 'px';
  };
  /* ================= hooks ================= */
  const prevShow = showPage;
  showPage = function (...a) {
    const r = prevShow.apply(this, a);
    Promise.resolve(r).then(() => { applyPaper(); applyReaderNight(); applyAwake(); if (rcOn) rcRender() }, () => {});
    return r;
  };
  const prevLeave = leaveReading;
  leaveReading = function (...a) { rcOn = false; rcRender(); const r = prevLeave.apply(this, a); if (forcedDark) { forcedDark = false; safe(() => applyAppTheme()) } return r };
})();

/* Pages opened from inside the Mushaf (index, search, «وردي») go back to the same Mushaf page, not to the home screen. */
(function () {
  if (typeof systemBackRoute !== 'function') return;
  const prevRoute = systemBackRoute;
  window.systemBackRoute = systemBackRoute = function () {
    if (view === 'reader' && Date.now() - (window.__rcFrom || 0) < 2000 && typeof surahReading !== 'undefined' && !surahReading && !(typeof smartReading !== 'undefined' && smartReading)) {
      const p = pageNumber;
      const r = typeof khatmaReading !== 'undefined' && khatmaReading ? () => openKhatmaReading() : () => showPage(p);
      r.fromReader = true; return r;
    }
    return prevRoute.apply(this, arguments);
  };
  // once you are back in the Mushaf (or open another page of it), those "back to the Mushaf" links are spent;
  // otherwise the index and the Mushaf would keep sending you to each other
  const prevShow = window.showPage;
  window.showPage = showPage = function (...a) {
    if (view !== 'reader' && typeof systemBackParents !== 'undefined') for (const [k, fn] of [...systemBackParents]) if (fn && fn.fromReader) systemBackParents.delete(k);
    return prevShow.apply(this, a);
  };
})();
