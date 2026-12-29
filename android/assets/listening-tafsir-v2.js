'use strict';
/* «عرض التفسير كاملًا» from the listening screen — a reading sheet: verse chips to move through the surah's tafsir
   without moving the recitation (a red dot marks where it paused), the verse in the Mushaf script, the tafsir in
   Naskh with size, copy and share, its source, and a dock that says where the recitation will resume.
   Pausing, resuming and closing stay listening-tafsir.js's own session logic; this file only draws the sheet. */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const ic = {
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    orn: '<svg viewBox="0 0 120 14" aria-hidden="true"><path d="M0 7h44M76 7h44" stroke="currentColor" stroke-width="1"/><path d="M60 1l6 6-6 6-6-6z" fill="none" stroke="currentColor"/><circle cx="60" cy="7" r="1.6" fill="currentColor"/></svg>',
    star: '<svg viewBox="0 0 46 46" aria-hidden="true"><path d="M23 2l5 6 8-1 1 8 6 5-6 5-1 8-8-1-5 6-5-6-8 1-1-8-6-5 6-5 1-8 8 1z" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>'
  };
  const SIZE_KEY = 'tf2Size', SIZES = [15, 17, 19, 21, 23, 26];
  let size = SIZES.includes(+localStorage[SIZE_KEY]) ? +localStorage[SIZE_KEY] : 19;
  const reduce = () => safe(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const panel = () => document.querySelector('.feature-sheet.tf2');
  const vnum = key => +key.split(':')[1];

  function rangeOf(key) { return safe(() => tafsirSharedRange(key)) || { start: vnum(key), end: vnum(key) }; }
  function verseText(c, v) { return safe(() => chapters[c - 1].verses[v - 1].text_uthmani) || ''; }

  function show(key, dir) {
    const p = panel(), s = listeningTafsirSession; if (!p || !tafsirOf(key)) return;
    const [c, v] = key.split(':').map(Number), r = rangeOf(key);
    p.dataset.view = key; if (s) s.viewKey = key;
    p.querySelectorAll('.tf2-chip').forEach(b => { const n = +b.dataset.v, on = n >= r.start && n <= r.end; b.classList.toggle('on', on); b.setAttribute('aria-current', on && n === v ? 'true' : 'false'); });
    const cur = p.querySelector(`.tf2-chip[data-v="${v}"]`); if (cur) safe(() => cur.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduce() ? 'auto' : 'smooth' }));
    p.querySelector('[data-tf2=prev]').disabled = r.start <= 1;
    p.querySelector('[data-tf2=next]').disabled = r.end >= chapters[c - 1].verses_count;
    // the verse(s) this tafsir explains, word by word
    const q = p.querySelector('.tf2-qt'); q.textContent = '';
    let w = 0;
    for (let n = r.start; n <= r.end; n++) {
      for (const word of verseText(c, n).split(' ')) { const sp = document.createElement('span'); sp.className = 'w'; sp.style.animationDelay = Math.min(w++, 30) * 70 + 'ms'; sp.textContent = word; q.append(sp, ' '); }
      if (n < r.end) { const m = document.createElement('span'); m.className = 'tf2-qend'; m.textContent = '﴿' + ar(n) + '﴾'; q.append(m, ' '); }
    }
    p.querySelector('.tf2-med b').textContent = r.start === r.end ? r.start : r.start + '–' + r.end;
    p.querySelector('.tf2-med').classList.toggle('wide', r.start !== r.end);
    // in other languages: the published translation of the same verse(s), with its translator
    const tr = p.querySelector('.tf2-tr'), m = safe(() => listeningMeaning(key)); tr.hidden = !m;
    if (m) {
      const box = tr.querySelector('.tf2-trx'); box.textContent = ''; box.lang = m.language; box.dir = m.dir;
      for (let n = r.start; n <= r.end; n++) { const line = document.createElement('p'); line.textContent = (r.start === r.end ? '' : n + '. ') + listeningMeaning(c + ':' + n).text; box.append(line); }
      tr.querySelector('bdi').textContent = m.translator;
    }
    // the tafsir, sentence by sentence
    const tx = p.querySelector('.tf2-tx'); tx.textContent = '';
    tafsirOf(key).split(/(?<=[،.؛:])\s+/).forEach((t, i) => { const sp = document.createElement('span'); sp.className = 's'; sp.style.animationDelay = 200 + Math.min(i, 12) * 110 + 'ms'; sp.textContent = t + ' '; tx.append(sp); });
    tx.removeAttribute('aria-busy');
    const card = p.querySelector('.tf2-card'); card.classList.remove('in', 'from-l', 'from-r'); void card.offsetWidth; card.classList.add('in', dir > 0 ? 'from-l' : dir < 0 ? 'from-r' : 'fade');
    const sc = p.querySelector('#sheet-content'); if (sc) sc.scrollTop = 0;
  }

  function step(d) {
    const p = panel(); if (!p) return; const key = p.dataset.view; if (!key) return;
    const c = +key.split(':')[0], r = rangeOf(key), n = d > 0 ? r.end + 1 : r.start - 1;
    if (n < 1 || n > chapters[c - 1].verses_count) return;
    const s = listeningTafsirSession; if (s) s.navigated = true;
    show(c + ':' + n, d);
  }

  function setDock(key, confirmed) {
    const p = panel(), s = listeningTafsirSession; if (!p) return;
    const pill = p.querySelector('.tf2-pill'); if (!pill) return;
    if (!confirmed) { pill.innerHTML = '<span class="tf2-pz"><i></i><i></i></span><span>جارٍ إيقاف التلاوة…</span>'; }
    else {
      const v = vnum(key);
      pill.innerHTML = `<span class="tf2-pz"><i></i><i></i></span><span>التلاوة متوقفة عند</span> <b><span>الآية</span> <bdi data-no-translate>${v}</bdi></b>${s && s.resume ? '<span class="tf2-dot">·</span><span>تُستأنف من موضعها</span>' : ''}`;
      p.querySelectorAll('.tf2-chip').forEach(b => b.classList.toggle('here', +b.dataset.v === v));
    }
    safe(() => uiLocalize(pill));
  }

  function toast(msg) {
    const p = panel(); if (!p) return; let t = p.querySelector('.tf2-toast');
    if (!t) { t = document.createElement('div'); t.className = 'tf2-toast'; t.setAttribute('role', 'status'); p.append(t); }
    t.textContent = safe(() => uiTranslate(msg)) || msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1500);
  }
  function plain() {
    const p = panel(); if (!p) return ''; const key = p.dataset.view, [c] = key.split(':').map(Number), r = rangeOf(key);
    const verses = []; for (let n = r.start; n <= r.end; n++) verses.push(verseText(c, n) + ' ﴿' + ar(n) + '﴾');
    const m = safe(() => listeningMeaning(key)), meaning = m ? Array.from({ length: r.end - r.start + 1 }, (_, i) => listeningMeaning(c + ':' + (r.start + i)).text).join('\n') + '\n— ' + m.translator + '\n\n' : '';
    return verses.join(' ') + '\n\n' + meaning + tafsirOf(key) + '\n\n' + 'سورة ' + chapters[c - 1].name_arabic + '، ' + (r.start === r.end ? 'الآية ' + r.start : 'الآيات ' + r.start + '–' + r.end) + '\nالتفسير الميسّر';
  }
  async function copy() {
    const text = plain(); if (!text) return;
    try { if (window.AndroidReader?.copyText) AndroidReader.copyText(text); else await navigator.clipboard.writeText(text); toast('نُسخ التفسير'); } catch (e) { toast('تعذر النسخ'); }
  }
  function share() {
    const text = plain(); if (!text) return;
    try { if (window.AndroidReader?.shareText) return AndroidReader.shareText(text); if (navigator.share) return navigator.share({ text }).catch(() => {}); } catch (e) { }
    copy();
  }
  function resize(d) {
    const i = SIZES.indexOf(size), n = SIZES[Math.max(0, Math.min(SIZES.length - 1, i + d))]; if (n === size) return;
    size = n; localStorage[SIZE_KEY] = n; panel()?.style.setProperty('--tf2-fs', n + 'px');
    const p = panel(); if (p) { p.querySelector('[data-tf2=sm]').disabled = n === SIZES[0]; p.querySelector('[data-tf2=lg]').disabled = n === SIZES[SIZES.length - 1]; }
  }

  const prevOpen = window.openListeningTafsir;
  window.openListeningTafsir = openListeningTafsir = function (...a) {
    const r = prevOpen.apply(this, a);
    const s = listeningTafsirSession, content = document.querySelector('.listening-tafsir-sheet #sheet-content');
    if (!s || !content || activeSheet !== 'listening-tafsir') return r;
    const p = content.closest('.feature-sheet'), c = s.chapter, count = chapters[c - 1].verses_count;
    p.classList.add('tf2'); p.style.setProperty('--tf2-fs', size + 'px');
    const head = p.querySelector('.sheet-title');
    head.innerHTML = `<div class="tf2-t"><h2>التفسير الميسّر</h2><p><span>سورة ${chapters[c - 1].name_arabic}</span></p></div><button type="button" class="tf2-x" aria-label="إغلاق">✕</button>`;
    head.querySelector('.tf2-x').onclick = () => closeFeatureSheet();
    const nav = document.createElement('div'); nav.className = 'tf2-nav';
    nav.innerHTML = `<button type="button" class="tf2-arr" data-tf2="prev" aria-label="الآية السابقة">${ic.prev}</button><div class="tf2-chips" role="tablist">${Array.from({ length: count }, (_, i) => `<button type="button" class="tf2-chip" role="tab" data-v="${i + 1}">${i + 1}</button>`).join('')}</div><button type="button" class="tf2-arr" data-tf2="next" aria-label="الآية التالية">${ic.next}</button>`;
    head.after(nav);
    content.innerHTML = `<div class="tf2-card">
      <div class="tf2-verse"><div class="tf2-orn">${ic.orn}</div><p class="tf2-qt" lang="ar" translate="no" data-no-translate></p><div class="tf2-med">${ic.star}<b data-no-translate></b></div></div>
      <div class="tf2-tr" hidden><div class="tf2-lbl"><span>ترجمة معاني الآية</span></div><div class="tf2-trx" translate="no" data-no-translate></div><small><bdi translate="no" data-no-translate></bdi></small></div>
      <div class="tf2-lbl"><span>التفسير</span><span class="tf2-sp"></span><div class="tf2-tools">
        <button type="button" class="tf2-tool" data-tf2="sm" aria-label="تصغير الخط"><span style="font-size:12px">أ</span></button>
        <button type="button" class="tf2-tool" data-tf2="lg" aria-label="تكبير الخط"><span style="font-size:19px">أ</span></button>
        <button type="button" class="tf2-tool" data-tf2="copy" aria-label="نسخ">${ic.copy}</button>
        <button type="button" class="tf2-tool" data-tf2="share" aria-label="مشاركة">${ic.share}</button></div></div>
      <div class="tf2-body"><p class="tf2-tx" lang="ar" translate="no" data-no-translate></p></div>
      <div class="tf2-src"><i></i><span>التفسير الميسّر</span><span class="tf2-dot">·</span><span>مجمع الملك فهد لطباعة المصحف الشريف</span></div>
    </div>`;
    const dock = document.createElement('div'); dock.className = 'tf2-dock';
    dock.innerHTML = `<div class="tf2-pill" role="status"></div><button type="button" class="tf2-go">${ic.play}<span>العودة إلى الاستماع</span></button>`;
    content.after(dock); dock.querySelector('.tf2-go').onclick = () => closeFeatureSheet();
    nav.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.tf2 === 'prev') step(-1); else if (b.dataset.tf2 === 'next') step(1);
      else if (b.dataset.v) { const k = c + ':' + b.dataset.v, from = vnum(p.dataset.view || k); s.navigated = true; show(k, +b.dataset.v > from ? 1 : +b.dataset.v < from ? -1 : 0); }
    });
    content.addEventListener('click', e => {
      const b = e.target.closest('[data-tf2]'); if (!b || b.disabled) return;
      ({ sm: () => resize(-1), lg: () => resize(1), copy, share })[b.dataset.tf2]?.();
    });
    // swipe between verses (right-to-left reading: a swipe towards the start of the line goes forward)
    let x0 = null, y0 = 0;
    content.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    content.addEventListener('touchend', e => {
      if (x0 === null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const rtl = document.documentElement.dir !== 'ltr'; step((dx > 0) === rtl ? 1 : -1);
    }, { passive: true });
    resize(0); p.querySelector('[data-tf2=sm]').disabled = size === SIZES[0]; p.querySelector('[data-tf2=lg]').disabled = size === SIZES[SIZES.length - 1];
    s.navigated = false;
    show(s.confirmed && surahState.key && tafsirOf(surahState.key) ? surahState.key : s.key, 0);
    setDock(s.confirmed ? (surahState.key || s.key) : s.key, s.confirmed);
    safe(() => uiLocalize(p));
    p.setAttribute('tabindex', '-1'); safe(() => p.focus({ preventScroll: true }));
    return r;
  };

  // the pause is confirmed (or the recitation ended): mark where it stopped; follow it unless the reader moved on
  window.fillListeningTafsir = fillListeningTafsir = function (session, key) {
    if (activeSheet !== 'listening-tafsir' || !panel() || !key || !tafsirOf(key)) return;
    if (+key.split(':')[0] !== session.chapter) return;
    if (session.displayedKey === key && session.dockKey === key) return;
    session.displayedKey = session.dockKey = key;
    setDock(key, true);
    if (!session.navigated && panel().dataset.view !== key) show(key, 0);
  };
})();
