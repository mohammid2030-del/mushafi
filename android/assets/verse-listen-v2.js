'use strict';
/* «استماع الآية» from the Mushaf, redrawn: the verse in a gold card with previous / next, one calm gold play button
   inside a ring that fills as the verse plays, reciters as portraits, and repeat as two choices whose dots light
   with each pass. Playback, state and closing stay verse-listening.js's own (inlineVerse, play/pause/stop). */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const RING = 2 * Math.PI * 74;
  const IC = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
    load: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>'
  };
  const PHOTO = r => safe(() => surahReaderPortraits[r]) ? `<img src="images/${surahReaderPortraits[r]}.png" alt="">` : `<b>${(safe(() => audioIndex[r].name) || '؟').trim().split(/\s+/).pop().slice(0, 1)}</b>`;
  const SHORT = {7: 'العفاسي', 133: 'المعيقلي', 6: 'الحصري', 2: 'عبد الباسط', 3: 'السديس', 1001: 'الحذيفي', 1002: 'محمد أيوب', 1003: 'خالد المهنا', 1004: 'إبراهيم الأخضر', 1005: 'أحمد النفيس'};
  const shortName = r => (safe(() => uiLocale()) || 'ar') === 'ar' && SHORT[r] ? SHORT[r] : (safe(() => audioIndex[r].name) || '');
  let est = { key: null, t0: 0, dur: 0, raf: 0 };

  function available(key) { return (safe(() => audioReaderOrder.filter(r => audioVerseAvailable(r, key))) || []) }
  function stepKey(key, d) {
    const [c, v] = key.split(':').map(Number), n = v + d;
    return n >= 1 && n <= chapters[c - 1].verses_count ? c + ':' + n : null;
  }

  function build(key) {
    const content = document.querySelector('.inline-verse-panel'); if (!content || activeSheet !== 'verse-audio') return;
    const panel = content.closest('.feature-sheet'); panel.classList.add('va2');
    const [c, v] = key.split(':').map(Number), ch = chapters[c - 1], page = safe(() => versePages[key]) || '';
    const head = panel.querySelector('.sheet-title');
    if (head) {
      head.innerHTML = `<div class="va2-t"><h2>استماع الآية</h2><div class="va2-chips"><span>سورة ${ch.name_arabic}</span><span>الآية <bdi data-no-translate>${v}</bdi></span>${page ? `<span>صفحة <bdi data-no-translate>${page}</bdi></span>` : ''}</div></div><button type="button" class="va2-x" aria-label="إغلاق">✕</button>`;
      head.querySelector('.va2-x').onclick = () => closeFeatureSheet();
    }
    const list = available(key), cnt = inlineVerse.count;
    content.innerHTML = `
      <div class="va2-verse"><p class="inline-verse-text va2-vt" lang="ar" translate="no" data-no-translate>${esc(ch.verses[v - 1].text_uthmani)}</p>
        <div class="va2-vn"><button type="button" class="va2-arr" data-va="prev" aria-label="الآية السابقة" ${stepKey(key, -1) ? '' : 'disabled'}>${IC.prev}</button>
          <small>تُتلى هذه الآية فقط، ويبقى المصحف على صفحتك</small>
          <button type="button" class="va2-arr" data-va="next" aria-label="الآية التالية" ${stepKey(key, 1) ? '' : 'disabled'}>${IC.next}</button></div></div>
      <div class="va2-pl"><div class="va2-ring"><svg viewBox="0 0 176 176" aria-hidden="true"><circle cx="88" cy="88" r="74" class="bg"/><circle cx="88" cy="88" r="74" class="fg" style="stroke-dasharray:${RING.toFixed(1)};stroke-dashoffset:${RING.toFixed(1)}"/></svg>
          <button type="button" class="va2-play" data-va="toggle" aria-label="تشغيل">${IC.play}</button></div>
        <div class="va2-st"><span class="va2-eq" aria-hidden="true"><i></i><i></i><i></i></span><span id="inline-verse-status" role="status" aria-live="polite"></span></div>
        <button type="button" class="va2-stop" data-va="stop" aria-label="إيقاف">${IC.stop}<span>إيقاف</span></button></div>
      <div class="va2-lbl"><span>القارئ</span>${list.length > 3 ? '<small>اسحب لرؤية الكل</small>' : ''}</div>
      <div class="va2-rail">${list.map(r => `<button type="button" class="va2-rc${r === inlineVerse.reader ? ' on' : ''}" data-r="${r}" aria-pressed="${r === inlineVerse.reader}"><span class="ph">${PHOTO(r)}</span><span class="nm">${esc(shortName(r))}</span></button>`).join('')}</div>
      <div class="va2-lbl"><span>التكرار</span></div>
      <div class="va2-seg">${[1, 3].map(n => `<button type="button" class="va2-sg${cnt === n ? ' on' : ''}" data-n="${n}"><span>${n === 1 ? 'مرة واحدة' : 'ثلاث مرات'}</span><span class="d">${'<i></i>'.repeat(n)}</span></button>`).join('')}</div>
      <p class="va2-note">إغلاق النافذة ينهي استماع الآية؛ أما استماع السور في قسم التلاوة فمستقل.</p>
      <button type="button" id="inline-verse-toggle" hidden></button>`;
    content.onclick = e => {
      const b = e.target.closest('[data-va],[data-r],[data-n]'); if (!b || b.disabled) return;
      if (b.dataset.va === 'toggle') { if (['playing', 'loading'].includes(inlineVerse.status)) pauseInlineVerse(); else if (inlineVerse.status === 'paused') resumeInlineVerse(); else playInlineVerse(); }
      else if (b.dataset.va === 'stop') stopInlineVerse();
      else if (b.dataset.va === 'prev' || b.dataset.va === 'next') { const k = stepKey(inlineVerse.key, b.dataset.va === 'next' ? 1 : -1); if (k) { const was = ['playing', 'loading'].includes(inlineVerse.status); showInlineVerseAudio(k); safe(() => highlightVerse(k)); if (was) playInlineVerse(); } }
      else if (b.dataset.r) { const r = +b.dataset.r; if (r === inlineVerse.reader) return; stopInlineVerse(); inlineVerse.reader = r; localStorage.verseReader = r; inlineVerse.completed = 0; inlineVerse.message = ''; content.querySelectorAll('.va2-rc').forEach(x => { const on = +x.dataset.r === r; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on) }); refreshInlineVerse(); }
      else if (b.dataset.n) { const n = +b.dataset.n; if (n === inlineVerse.count) return; stopInlineVerse(); inlineVerse.count = n; localStorage.verseRepeat = n; inlineVerse.completed = 0; inlineVerse.message = ''; content.querySelectorAll('.va2-sg').forEach(x => x.classList.toggle('on', +x.dataset.n === n)); refreshInlineVerse(); }
    };
    const sel = content.querySelector('.va2-rc.on'); if (sel) safe(() => sel.scrollIntoView({inline: 'center', block: 'nearest'}));
    safe(() => uiLocalize(panel));
    paint();
  }

  // the ring follows the audio where the page plays it; with the phone's player it eases along an estimate
  function progress() {
    const s = inlineVerse.status;
    if (s === 'ended') return 1;
    if (!['playing', 'paused', 'loading'].includes(s)) return 0;
    const per = 1 / inlineVerse.count, done = inlineVerse.completed * per;
    let part = 0;
    const a = typeof inlineVerseAudio !== 'undefined' ? inlineVerseAudio : null;
    if (!window.AndroidReader?.audioPlaySession && !window.AndroidReader?.audioPlay && a && a.duration > 0) part = Math.min(1, a.currentTime / a.duration);
    else if (s === 'playing') {
      const passKey = inlineVerse.key + ':' + inlineVerse.reader + ':' + inlineVerse.completed;
      if (est.key !== passKey) { const words = (chapters[+inlineVerse.key.split(':')[0] - 1].verses[+inlineVerse.key.split(':')[1] - 1].text_uthmani || '').split(' ').length; est = {key: passKey, t0: performance.now(), dur: Math.max(3000, words * 650)}; }
      part = Math.min(.92, 1 - Math.exp(-(performance.now() - est.t0) / est.dur * 1.6));
    } else if (est.key) part = Math.min(.92, 1 - Math.exp(-(performance.now() - est.t0) / est.dur * 1.6));
    return Math.min(1, done + part * per);
  }
  function paint() {
    const panel = document.querySelector('.feature-sheet.va2'); if (!panel || activeSheet !== 'verse-audio') return;
    const s = inlineVerse.status, on = ['playing', 'loading'].includes(s);
    panel.classList.toggle('va2-on', s === 'playing'); panel.classList.toggle('va2-load', s === 'loading');
    const btn = panel.querySelector('.va2-play'), proxy = panel.querySelector('#inline-verse-toggle');
    if (btn) { const ic = s === 'loading' ? IC.load : on ? IC.pause : IC.play; if (btn.dataset.ic !== ic) { btn.innerHTML = ic; btn.dataset.ic = ic } btn.setAttribute('aria-label', on ? 'إيقاف مؤقت' : s === 'paused' ? 'استئناف' : 'تشغيل'); btn.disabled = !!proxy?.disabled }
    const fg = panel.querySelector('.va2-ring .fg'); if (fg && s !== 'paused') fg.style.strokeDashoffset = (RING * (1 - progress())).toFixed(1);
    panel.querySelectorAll('.va2-sg.on .d i').forEach((d, i) => d.classList.toggle('done', i < inlineVerse.completed || s === 'ended'));
    panel.querySelector('.va2-stop')?.classList.toggle('show', ['playing', 'paused', 'loading'].includes(s));
    cancelAnimationFrame(est.raf); if (s === 'playing') est.raf = requestAnimationFrame(paint);
  }

  const prevShow = window.showInlineVerseAudio;
  window.showInlineVerseAudio = showInlineVerseAudio = function (key) {
    const r = prevShow.apply(this, arguments);
    if (view === 'reader' || activeSheet === 'verse-audio') safe(() => build(inlineVerse.key || key));
    return r;
  };
  const prevRefresh = window.refreshInlineVerse;
  window.refreshInlineVerse = refreshInlineVerse = function (...a) {
    const r = prevRefresh.apply(this, a);
    if (inlineVerse.status !== 'playing') est.key = inlineVerse.status === 'paused' ? est.key : null;
    const st = document.getElementById('inline-verse-status'); if (st && document.querySelector('.va2')) st.textContent = st.textContent.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('استماع الآية ·', 'يُتلى الآن ·');
    safe(paint);
    return r;
  };
})();
