'use strict';
/* «سور تُقرأ كثيرًا» on the Mushaf hub: a card for the surah that suits this moment (Friday → الكهف, night → الملك,
   morning → المعوذتان) with its authentic virtue and source, a rail of the surahs, and a details sheet for each.
   Only surahs with a sound (صحيح / حسن) hadith on their particular virtue are listed. Reading opens the surah without
   moving «تابع القراءة» (mqQuickRead); listening uses the full-surah player. */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const esc2 = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const I = {
    kahf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20c0-6 4-11 9-11s9 5 9 11"/><path d="M8 20c0-3 2-6 4-6s4 3 4 6"/><path d="M12 3v2M5 6l1.3 1.3M19 6l-1.3 1.3"/></svg>',
    mulk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/></svg>',
    sajda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19h18"/><path d="M6 19c1-4 3-6 6-6s5 2 6 6"/><circle cx="12" cy="8" r="2.5"/></svg>',
    baqara: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>',
    fatiha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>',
    ikhlas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>',
    muaw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 5a2 2 0 012-2h5v18H6a2 2 0 01-2-2zM20 5a2 2 0 00-2-2h-5v18h5a2 2 0 002-2z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'
  };
  // sources checked: dorar.net / sunnah.com (gradings as stated)
  // h/src/g: the main hadith; more: further hadiths; note: a caution under the source; when: lines; whenSrc: their evidence
  const S = [
    {id: 'kahf', c: 18, name: 'الكهف', tag: 'يوم الجمعة', why: 'نورٌ ما بين الجمعتين',
      h: '«من قرأ سورة الكهف في يوم الجمعة أضاء له من النور ما بين الجمعتين»', src: 'رواه الحاكم والبيهقي', g: 'صححه الألباني', note: 'وفي ثبوته مرفوعًا إلى النبي ﷺ خلاف بين أهل العلم',
      more: [{h: '«من حفظ عشر آيات من أول سورة الكهف عُصم من الدجال»', src: 'رواه مسلم (809)', g: 'صحيح'}],
      when: ['يُستحب قراءتها ليلة الجمعة أو يومها']},
    {id: 'mulk', c: 67, name: 'الملك', tag: 'كل ليلة', why: 'تشفع لصاحبها حتى يُغفر له',
      h: '«إن سورة من القرآن ثلاثون آية شفعت لرجل حتى غُفر له، وهي سورة تبارك الذي بيده الملك»', src: 'رواه الترمذي (2891) وأبو داود وابن ماجه', g: 'حسّنه الترمذي والألباني',
      when: ['يُستحب قراءتها كل ليلة قبل النوم، ولا ينحصر فضلها في هذا الوقت'], whenSrc: 'لحديث الترمذي (2892) وصححه الألباني، وفي صحته خلاف'},
    {id: 'sajda', c: 32, name: 'السجدة', tag: 'قبل النوم', why: 'كان النبي ﷺ لا ينام حتى يقرأها',
      h: '«كان النبي ﷺ لا ينام حتى يقرأ: الم تنزيل السجدة، وتبارك الذي بيده الملك»', src: 'رواه الترمذي (2892)', g: 'صححه الألباني',
      more: [{h: '«كان النبي ﷺ يقرأ في الجمعة في صلاة الفجر: الم تنزيل السجدة، وهل أتى على الإنسان»', src: 'رواه البخاري (891) ومسلم (880)', g: 'صحيح'}],
      when: ['يُستحب قراءتها قبل النوم مع سورة الملك، عند من صحّح الحديث كالألباني', 'وتُقرأ في الركعة الأولى من صلاة فجر الجمعة، سنة ثابتة في الصحيحين']},
    {id: 'baqara', c: 2, name: 'البقرة', tag: 'في بيتك', why: 'ينفر الشيطان من البيت الذي تُقرأ فيه',
      h: '«لا تجعلوا بيوتكم مقابر، إن الشيطان ينفر من البيت الذي تُقرأ فيه سورة البقرة»', src: 'رواه مسلم (780)', g: 'صحيح',
      more: [{h: '«من قرأ بالآيتين من آخر سورة البقرة في ليلة كفتاه»', src: 'رواه البخاري (5009) ومسلم (807)', g: 'صحيح'}],
      when: ['يُستحب الإكثار من قراءتها في البيت، وقراءة آخر آيتين منها كل ليلة']},
    {id: 'fatiha', c: 1, name: 'الفاتحة', tag: 'كل صلاة', why: 'أعظم سورة في القرآن',
      h: '«الحمد لله رب العالمين، هي السبع المثاني والقرآن العظيم الذي أوتيته»', src: 'رواه البخاري (4474)', g: 'صحيح',
      more: [{h: '«لا صلاة لمن لم يقرأ بفاتحة الكتاب»', src: 'رواه البخاري (756) ومسلم (394)', g: 'صحيح'}],
      when: ['في كل ركعة من الصلاة']},
    {id: 'ikhlas', c: 112, name: 'الإخلاص', tag: 'تعدل ثلث القرآن', why: 'تعدل ثلث القرآن',
      h: '«والذي نفسي بيده، إنها لتعدل ثلث القرآن»', src: 'رواه البخاري (5013)', g: 'صحيح', note: 'وفضلها في معادلة ثلث القرآن لا يعني أنها تغني عن قراءة القرآن كاملًا',
      when: ['ثلاث مرات صباحًا ومساءً وقبل النوم، مع سورتي الفلق والناس'], whenSrc: 'الصباح والمساء: أبو داود (5082) والترمذي (3575) · قبل النوم: البخاري (5017)'},
    {id: 'muaw', c: 113, name: 'المعوذتان', tag: 'صباحًا ومساءً', why: 'للتحصّن من الشرور بإذن الله', place: 'مكية على أحد الأقوال',
      h: '«قل: ﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾ والمعوذتين حين تمسي وحين تصبح ثلاث مرات، تكفيك من كل شيء»', src: 'رواه أبو داود (5082) والترمذي (3575)', g: 'حسن',
      when: ['ثلاث مرات صباحًا ومساءً وقبل النوم، مع سورة الإخلاص', 'ويُسن عند النوم النفث في الكفين ومسح الجسد بهما'], whenSrc: 'رواه البخاري (5017)'}
  ];
  const byId = id => S.find(s => s.id === id);

  function moment() {
    const now = new Date(), d = now.getDay(), h = now.getHours();
    if (d === 5) return {id: 'kahf', label: 'اليوم الجمعة'};
    if (d === 4 && h >= 18) return {id: 'kahf', label: 'ليلة الجمعة'};
    if (h >= 18 || h < 4) return {id: 'mulk', label: 'الليلة، قبل أن تنام'};
    if (h < 11) return {id: 'muaw', label: 'أذكار الصباح'};
    return {id: 'kahf', label: 'الجمعة القادمة'};
  }
  function meta(s, inSheet) {
    const ch = chapters[s.c - 1];
    return [s.id === 'muaw' ? (inSheet ? '<span>سورتان</span>' : '<span>الفلق والناس</span>') : `<bdi data-no-translate>${ch.verses_count}</bdi> <span>آية</span>`, `<span>صفحة</span> <bdi data-no-translate>${ch.pages[0]}</bdi>`, s.place ? `<span>${s.place}</span>` : ch.revelation_place === 'makkah' ? '<span>مكية</span>' : '<span>مدنية</span>'];
  }
  const title = s => s.id === 'muaw' ? 'المعوذتان' : 'سورة ' + s.name;
  const sub = s => s.id === 'muaw' ? '<p class="so-sub">سورة الفلق وسورة الناس</p>' : '';
  const quote = (s, cls = '') => `<div class="so-hq ${cls}" lang="ar" data-no-translate>${esc2(s.h)}<small>${esc2(s.src)}<span class="so-grade">${esc2(s.g)}</span></small>${s.note ? `<em class="so-note2">${esc2(s.note)}</em>` : ''}</div>`;

  function markup() {
    const m = moment(), s = byId(m.id);
    const stars = s.id !== 'mulk' ? '' : Array.from({length: 18}, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 70).toFixed(1)}%;animation-delay:${(Math.random() * 3.4).toFixed(2)}s"></i>`).join('');
    return `<div class="so mq-in">
      <div class="so-head"><h3>سور تُقرأ كثيرًا</h3><p>ولماذا يُكثر المسلمون من قراءتها</p></div>
      <section class="so-spot so-${s.id}"><div class="so-sky" aria-hidden="true">${stars}</div>${s.id === 'mulk' ? '<span class="so-moon" aria-hidden="true"></span>' : s.id === 'kahf' ? '<span class="so-sun" aria-hidden="true"></span>' : ''}
        <span class="so-when"><i></i><span>${m.label}</span></span>
        <h2>${title(s)}</h2>${sub(s)}<div class="so-why">${s.why}</div>${quote(s)}
        <div class="so-acts"><button type="button" class="so-btn p" data-so-read="${s.id}">${I.book}<span>اقرأها الآن</span></button><button type="button" class="so-btn s" data-so-listen="${s.id}">${I.play}<span>استمع</span></button></div>
      </section>
      <div class="so-rail">${S.map((x, i) => `<button type="button" class="so-c${x.id === s.id ? ' on' : ''}" data-so-open="${x.id}" style="animation-delay:${150 + i * 70}ms">${x.id === s.id ? '<span class="so-dot"></span>' : ''}<span class="so-ic">${I[x.id]}</span><b>${x.name}</b><span class="so-tag">${x.tag}</span><span class="so-mt">${meta(x).slice(0, 2).join(' · ')}</span></button>`).join('')}</div>
      <div class="so-note"><i></i><span>فضائل هذه السور ثابتة بأحاديث صحيحة أو حسنة، مع ذكر المصدر ودرجته.</span></div>
    </div>`;
  }

  function read(id) { const s = byId(id); if (!s) return; closeSheet(true); safe(() => (window.mqQuickRead || window.read)(s.c)); }
  function listen(id) {
    const s = byId(id); if (!s) return; closeSheet(true);
    const reader = safe(() => surahCatalog[surahReader] ? surahReader : (audioReaderOrder.find(r => surahCatalog[r]) || 7)) || 7;
    safe(() => startFullSurah(reader, s.c, 'listen'));
  }

  let sheetEl = null;
  function openSheet(id) {
    const s = byId(id); if (!s) return; closeSheet(true);
    const ov = document.createElement('div'); ov.className = 'so-ov';
    const sh = document.createElement('section'); sh.className = 'so-sh'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', title(s));
    sh.innerHTML = `<div class="so-gr"></div><div class="so-top"><span class="so-big">${I[s.id]}</span><div><h2>${title(s)}</h2>${sub(s)}<div class="so-meta">${meta(s, true).map(t => `<em>${t}</em>`).join('')}</div></div></div>
      <div class="so-why2"><span>لماذا تُقرأ كثيرًا؟</span> <span>${s.why}</span></div>${quote(s)}
      ${(s.more || []).map(m => quote(m, 'so-extra')).join('')}
      <div class="so-when2">${I.clock}<span><b>متى تُقرأ؟</b>${s.when.map(w => `<span class="so-wl">${esc2(w)}</span>`).join('')}${s.whenSrc ? `<small class="so-ws">${esc2(s.whenSrc)}</small>` : ''}</span></div>
      <div class="so-acts"><button type="button" class="so-btn p" data-so-read="${s.id}">${I.book}<span>اقرأها الآن</span></button><button type="button" class="so-btn s" data-so-listen="${s.id}">${I.play}<span>استمع</span></button></div>`;
    document.body.append(ov, sh); sheetEl = {ov, sh};
    ov.onclick = () => closeSheet();
    sh.addEventListener('click', act);
    // drag the sheet down to close
    let y0 = null, dy = 0;
    sh.addEventListener('touchstart', e => { if (sh.scrollTop > 0) return; y0 = e.touches[0].clientY; dy = 0; sh.style.transition = 'none'; }, {passive: true});
    sh.addEventListener('touchmove', e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translateY(${dy}px)`; }, {passive: true});
    sh.addEventListener('touchend', () => { if (y0 === null) return; y0 = null; sh.style.transition = ''; sh.style.transform = ''; if (dy > 90) closeSheet(); }, {passive: true});
    safe(() => uiLocalize(sh));
    requestAnimationFrame(() => requestAnimationFrame(() => { ov.classList.add('on'); sh.classList.add('on'); }));
  }
  function closeSheet(now) {
    if (!sheetEl) return false; const {ov, sh} = sheetEl; sheetEl = null;
    if (now) { ov.remove(); sh.remove(); return true; }
    ov.classList.remove('on'); sh.classList.remove('on'); setTimeout(() => { ov.remove(); sh.remove(); }, 450); return true;
  }
  function act(e) {
    const b = e.target.closest('[data-so-read],[data-so-listen],[data-so-open]'); if (!b) return;
    if (b.dataset.soRead) read(b.dataset.soRead); else if (b.dataset.soListen) listen(b.dataset.soListen); else openSheet(b.dataset.soOpen);
  }

  const prevHub = window.mushafHub;
  window.mushafHub = function (...args) {
    const r = prevHub.apply(this, args);
    const box = app.querySelector('.mushaf-hub'); if (!box) return r;
    box.querySelectorAll('.mq-sec,.mq-quick').forEach(e => e.remove());
    box.insertAdjacentHTML('beforeend', markup());
    const so = box.querySelector('.so'); so.addEventListener('click', act);
    safe(() => uiLocalize(so));
    return r;
  };
  const prevBack = window.handleNativeBack;
  window.handleNativeBack = function (...a) { if (closeSheet()) return true; return prevBack ? prevBack.apply(this, a) : false; };
  const prevEnter = window.enterSection;
  if (typeof prevEnter === 'function') window.enterSection = enterSection = function (...a) { closeSheet(true); return prevEnter.apply(this, a); };
})();
