'use strict';
/* Reciter → surah → listening choice, redrawn: a reciter page with a hero that folds away as you scroll,
   filters and octagram numbers; a surah card you can swipe through; a reciters grid in gold rings.
   The session, playback, downloads and back/close behaviour are home-recitation.js's own. */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const ic = n => safe(() => uiIcon(n)) || '';
  const pic = id => safe(() => recitationPortrait(id)) || '';
  const JUZ = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
  const juzOf = c => { const p = chapters[c - 1].pages?.[0] || 1; let j = 1; for (let i = 0; i < 30; i++) if (p >= JUZ[i]) j = i + 1; return j; };
  const place = c => chapters[c - 1].revelation_place === 'madinah' ? 'مدنية' : 'مكية';
  const ayat = n => n + (n >= 3 && n <= 10 ? ' آيات' : ' آية');
  const has = (r, c) => !!safe(() => surahCatalog[r].chapters[c]);
  const timed = (r, c) => !!safe(() => surahHasVerseTimings(r, c));
  const saved = () => safe(() => rhDownloadedSet()) || new Set();
  const nowPlaying = () => safe(() => fullSurahActive() && ['playing', 'loading'].includes(surahState.status) ? surahState : null);
  const star = n => `<span class="rv-no"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2l5.3 7.2 8.9-1.4-1.4 8.9L40 20l-7.2 5.3 1.4 8.9-8.9-1.4L20 40l-5.3-7.2-8.9 1.4 1.4-8.9L0 20l7.2-5.3L5.8 5.8l8.9 1.4z"/></svg><b>${n}</b></span>`;
  let filter = 'all';

  function chaptersStage(s, root, body) {
    const r = s.reader, cat = surahCatalog[r], list = chapters.filter(c => has(r, c.id)), tcount = list.filter(c => timed(r, c.id)).length;
    const sv = saved(), np = nowPlaying();
    body.innerHTML = `<div class="rv-page">
      <section class="rv-hero"><div class="rv-bg" aria-hidden="true">${pic(r)}</div>
        <div class="rv-face">${pic(r)}<span class="rv-ring"></span></div>
        <h3>${esc(cat.name)}</h3><small>${esc(cat.style || '')}</small>
        <div class="rv-stats"><span><b>${list.length}</b> سورة</span>${tcount ? `<span><b>${tcount}</b> بمتابعة الآيات</span>` : ''}${sv.size ? `<span><b>${[...sv].filter(k => k.startsWith(r + ':')).length}</b> محفوظة</span>` : ''}</div>
        <div class="rv-acts"><button class="rv-go" data-rv-start="1">${ic('play')} ابدأ من الفاتحة</button><button class="rv-alt" data-home-change>${ic('people') || ic('mic')} تغيير القارئ</button></div>
      </section>
      <div class="rv-bar"><div class="rv-mini">${pic(r)}<b>${esc(cat.name)}</b></div>
        <label class="rv-search">${ic('search')}<input type="search" placeholder="ابحث عن سورة…" aria-label="البحث في السور"></label>
        <div class="rv-chips">${[['all', 'الكل'], ['makkah', 'مكية'], ['madinah', 'مدنية'], ['amma', 'جزء عمّ'], ...(sv.size ? [['saved', 'المحفوظة']] : [])].map(([k, t]) => `<button data-f="${k}" class="${filter === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <div class="rv-list"></div></div>`;
    const input = body.querySelector('input'), box = body.querySelector('.rv-list');
    const fill = () => {
      const q = safe(() => norm(input.value.trim())) || input.value.trim();
      const rows = list.filter(c => (filter === 'all' || (filter === 'amma' ? c.id >= 78 : filter === 'saved' ? sv.has(r + ':' + c.id) : c.revelation_place === filter)) &&
        (!q || (safe(() => norm(c.name_arabic)) || c.name_arabic).includes(q) || safe(() => uiSurahSearch(c, q)) || String(c.id) === q));
      box.innerHTML = rows.map((c, i) => {
        const on = np && np.reader === r && np.chapter === c.id;
        return `<button class="rv-row${on ? ' on' : ''}" data-home-chapter="${c.id}" style="--i:${Math.min(i, 14)}">${star(c.id)}<span class="rv-tx"><b>سورة ${c.name_arabic}</b><small>${place(c.id)} · ${ayat(c.verses_count)}${sv.has(r + ':' + c.id) ? ' · <em>محفوظة</em>' : ''}</small></span>${on ? '<span class="pv-eq on"><i></i><i></i><i></i><i></i></span>' : `<i class="rv-play">${ic('play')}</i>`}</button>`;
      }).join('') || '<p class="rv-empty">لا توجد سورة مطابقة</p>';
      box.querySelectorAll('[data-home-chapter]').forEach(b => b.onclick = () => { s.chapter = +b.dataset.homeChapter; renderHomeRecitation('mode'); });
    };
    input.oninput = fill; fill();
    body.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; body.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x === b)); box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap'); fill(); });
    body.querySelector('[data-home-change]').onclick = () => renderHomeRecitation('readers');
    body.querySelector('[data-rv-start]').onclick = () => { s.chapter = 1; renderHomeRecitation('mode'); };
    // the hero folds as the list scrolls; a small header takes its place
    const hero = body.querySelector('.rv-hero'), bar = body.querySelector('.rv-bar');
    body.onscroll = () => { const k = Math.min(1, body.scrollTop / Math.max(1, hero.offsetHeight - 40)); hero.style.setProperty('--k', k.toFixed(3)); bar.classList.toggle('stuck', k >= 1); };
  }

  function modeStage(s, root, body) {
    const r = s.reader, c = s.chapter, ch = chapters[c - 1], t = timed(r, c);
    body.innerHTML = `<div class="rv-mode">
      <div class="rv-mtop"><button class="rv-nav" data-step="-1" aria-label="السورة السابقة" ${surahStep(r, c, -1) ? '' : 'disabled'}>${ic('back')}</button>
        <div class="rv-msurah"><span class="rv-mno">${star(c)}</span><h3>سورة ${ch.name_arabic}</h3><small>${place(c)} · ${ayat(ch.verses_count)} · الجزء ${juzOf(c)}</small></div>
        <button class="rv-nav" data-step="1" aria-label="السورة التالية" ${surahStep(r, c, 1) ? '' : 'disabled'}>${ic('arrow')}</button></div>
      <div class="rv-mreader">${pic(r)}<span><small>بصوت</small><b>${esc(fullReaderName(r))}</b></span></div>
      <div class="rv-choices">
        <button class="rv-choice main" data-home-listen><span class="rv-cic">${ic('headphones')}<i class="rv-waves"><i></i><i></i><i></i></i></span><b>استماع</b><small>يستمر مع قفل الشاشة</small></button>
        ${t ? `<button class="rv-choice" data-home-mushaf><span class="rv-cic">${ic('book')}</span><b>مع المصحف</b><small>تتبّع الآية والصفحة</small></button>` : `<div class="rv-choice off"><span class="rv-cic">${ic('book')}</span><b>مع المصحف</b><small>غير متاح لهذا القارئ</small></div>`}
      </div>
      <div data-rh-r="${r}" data-rh-c="${c}">${safe(() => rhDownloadCard(r, c)) || ''}</div>
      <p class="rv-swipe">اسحب يمينًا أو يسارًا للتنقل بين السور</p></div>`;
    body.querySelector('[data-home-listen]').onclick = () => startFullSurah(r, c, 'listen');
    const m = body.querySelector('[data-home-mushaf]'); if (m) m.onclick = () => { closeHomeRecitation(false); homeRecitationReturn = false; startFullSurah(r, c, 'mushaf'); };
    const go = d => { const n = surahStep(r, c, d); if (!n) return; s.chapter = n; const el = body.querySelector('.rv-mode'); el.classList.add(d > 0 ? 'out-l' : 'out-r'); setTimeout(() => { renderHomeRecitation('mode'); body.querySelector('.rv-mode')?.classList.add(d > 0 ? 'in-r' : 'in-l'); }, 170); safe(() => window.AndroidReader?.haptic?.(0)); };
    body.querySelectorAll('[data-step]').forEach(b => b.onclick = () => go(+b.dataset.step));
    let sx = null; const pane = body.querySelector('.rv-mode');
    let swiped = false;
    pane.addEventListener('pointerdown', e => { sx = e.clientX; swiped = false; });
    pane.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 60) { swiped = true; go(dx > 0 ? 1 : -1); } });
    pane.addEventListener('click', e => { if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; } }, true);
  }

  function readersStage(s, root, body) {
    const ids = surahReaderList(), plain = t => (safe(() => norm(t)) || t).toLowerCase(), fits = (id, q) => plain(surahCatalog[id].name).includes(plain(q)) || plain(uiTranslate(surahCatalog[id].name)).includes(plain(q));
    body.innerHTML = `<div class="rv-readers-p"><label class="rv-search">${ic('search')}<input type="search" placeholder="ابحث عن قارئ…" aria-label="البحث عن قارئ"></label><div class="rv-grid"></div><button class="rv-credits" onclick="openRecitationCredits()">مصادر التلاوات والصور</button></div>`;
    const input = body.querySelector('input'), grid = body.querySelector('.rv-grid');
    const fill = () => {
      const q = input.value.trim();
      grid.innerHTML = ids.filter(id => !q || fits(id, q)).map((id, i) => `<button class="rv-rd${id === s.reader ? ' on' : ''}" data-home-reader="${id}" style="--i:${Math.min(i, 15)}"><span class="rv-rf">${pic(id)}</span>${id === s.reader ? '<em>قارئك</em>' : ''}<b>${esc(surahCatalog[id].name)}</b><small>${esc((surahCatalog[id].style || '').replace('حفص · ', ''))}</small></button>`).join('') || '<p class="rv-empty">لا يوجد قارئ بهذا الاسم</p>';
      grid.querySelectorAll('[data-home-reader]').forEach(b => b.onclick = () => { s.reader = +b.dataset.homeReader; saveSurahReader(s.reader); filter = 'all'; renderHomeRecitation('chapters'); });
    };
    input.oninput = fill; fill();
  }

  const prev = window.renderHomeRecitation;
  window.rvPaintsStages = true;
  window.renderHomeRecitation = renderHomeRecitation = function (stage = 'readers', ...rest) {
    const r = prev.call(this, stage, ...rest), s = homeRecitationSession; if (!s) return r;
    const root = s.root, body = root.querySelector('.home-recitation-body');
    root.classList.toggle('rv-on', ['readers', 'chapters', 'mode'].includes(stage));
    root.classList.toggle('rv-full', stage === 'chapters');
    root.dataset.rvStage = stage;
    body.onscroll = null;
    if (stage === 'chapters') chaptersStage(s, root, body);
    else if (stage === 'mode') { modeStage(s, root, body); const h = root.querySelector('h2'); if (h) h.textContent = 'طريقة الاستماع'; }
    else if (stage === 'readers') readersStage(s, root, body);
    else return r;
    body.scrollTop = 0;
    safe(() => uiLocalize(root));
    return r;
  };
})();
