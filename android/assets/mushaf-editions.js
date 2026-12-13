'use strict';
/* مكتبة المصاحف: مصحف المدينة (مدمج في التطبيق) ومصحف التجويد الملوّن.
   مصحف التجويد = خطوط صفحات مجمع الملك فهد V4 الملوّنة (نشر مكتبة QUL)، رموزها مطابقة لبيانات mushaf/qpc-v2.db
   فتبقى الصفحات والأسطر والتنقل والعلامات كما هي، ويتغيّر خط الصفحة فقط. تُحمَّل مرة عند الطلب في أندرويد
   (MushafTajweed.java يتحقق من كل ملف ببصمته في mushaf/tajweed-v4.json) وتُقرأ من mushaf-tajweed/pN.woff2. */
(() => {
  const N = () => window.AndroidReader;
  const supported = () => { try { return typeof N()?.tajweedState === 'function' } catch (e) { return false } };
  const st = { ready: false, busy: false, size: 50965893 };
  let progress = -1, switchWhenReady = false;
  const refresh = () => { if (!supported()) return; try { Object.assign(st, JSON.parse(N().tajweedState() || '{}')) } catch (e) {} };
  refresh();
  const active = () => localStorage.mushafEdition === 'tajweed' && st.ready;
  const isEn = () => { try { return uiLocale() === 'en' } catch (e) { return false } };
  const T = (ar, en) => isEn() ? en : ar;
  const mb = () => isEn() ? Math.round(st.size / 1048576) + ' MB' : ar(Math.round(st.size / 1048576)) + ' م.ب';
  const dark = () => document.body.classList.contains('dark');

  window.mushafEditionFontUrl = p => active() ? `mushaf-tajweed/p${p}.${p === 328 ? 'woff' : 'woff2'}` : null;

  // ألوان الليل الموجودة في الخط نفسه (اللوحة 1)، مع نص بلون حبر التطبيق الليلي ورؤوس آيات ذهبية
  const NIGHT = 'override-colors:0 #fbf6ea,13 #fbf6ea,14 #fbf6ea,10 #c99d52,11 #f3dca6,12 #1d1a16';
  let palettes = false;
  function paletteStyles() {
    if (palettes) return; palettes = true;
    let css = `@font-face{font-family:BasmalaTJ;src:url(mushaf-tajweed/p1.woff2) format("woff2");font-display:block}@font-palette-values --tjb{font-family:BasmalaTJ;base-palette:1;${NIGHT}}`;
    for (let p = 1; p <= 604; p++) css += `@font-palette-values --tj${p}{font-family:Page${p};base-palette:1;${NIGHT}}body.dark.mushaf-tajweed .qline:is([style*="Page${p};"],[style$="Page${p}"]){font-palette:--tj${p}}`;
    const el = document.createElement('style'); el.id = 'tajweed-palettes'; el.textContent = css; document.head.appendChild(el);
  }
  function apply() { document.body.classList.toggle('mushaf-tajweed', active()); if (active()) paletteStyles() }
  function dropFonts() {
    try { pageFontFaces.forEach(f => document.fonts.delete(f)); pageFontFaces.clear(); loadedPageFonts.clear() } catch (e) {}
  }
  function use(edition) {
    if (edition === 'tajweed' && !st.ready) return;
    localStorage.mushafEdition = edition; dropFonts(); apply();
    try { if (view === 'reader') showPage(pageNumber) } catch (e) {}
    repaint();
  }
  function download() {
    if (!supported() || st.busy) return;
    switchWhenReady = true; st.busy = true; progress = 0;
    try { N().tajweedDownload() } catch (e) { st.busy = false; progress = -1 }
    repaint();
  }
  window.onMushafTajweed = e => {
    if (!e) return;
    if (e.type === 'progress') { st.busy = true; progress = e.progress }
    else if (e.type === 'ready') {
      st.busy = false; st.ready = true; progress = -1;
      if (switchWhenReady) { switchWhenReady = false; use('tajweed') }
      try { showSmallNotice(T('مصحف التجويد جاهز ويعمل بدون إنترنت', 'The Tajweed Mushaf is ready and works offline')) } catch (x) {}
    } else if (e.type === 'deleted') {
      st.ready = false; if (localStorage.mushafEdition === 'tajweed') use('madinah');
    } else {
      st.busy = false; progress = -1; switchWhenReady = false;
      if (e.type === 'error') try { showSmallNotice(T('تعذّر تحميل مصحف التجويد، تحقّق من الاتصال وحاول مجددًا', 'Could not download the Tajweed Mushaf. Check your connection and try again.')) } catch (x) {}
    }
    repaint();
  };

  /* ---------------- دليل الألوان (المعاني مأخوذة من مواضع كل لون في خط المصحف نفسه) ---------------- */
  const LEGEND = [
    ['#B50000', '#E30000', 'مد لازم', 'Necessary prolongation', '٦ حركات', '6 counts'],
    ['#F40000', '#FF5E8E', 'مد متصل ومنفصل', 'Connected and separated madd', '٤ أو ٥ حركات', '4 or 5 counts'],
    ['#FF7B00', '#FF8E3B', 'مد عارض للسكون', 'Madd before a pause', 'عند الوقف · ٢ أو ٤ أو ٦', 'when stopping · 2, 4 or 6'],
    ['#CE9E00', '#FFC1E0', 'مد طبيعي', 'Natural madd', 'حركتان', '2 counts'],
    ['#09B000', '#26B55D', 'غنّة', 'Ghunnah', 'الإخفاء والإدغام بغنّة والمشدّد', 'ikhfa, idgham with ghunnah, doubled n/m'],
    ['#3F48E6', '#3C84D5', 'تفخيم', 'Heavy letters', '', ''],
    ['#2FADFF', '#00DEFF', 'قلقلة', 'Qalqalah', '', ''],
    ['#A3A5A5', '#999999', 'لا يُنطق', 'Not pronounced', 'همزة الوصل واللام الشمسية وما يُدغم', 'hamzat al-wasl, sun lam, merged letters']
  ];
  window.tajweedLegend = function () {
    const content = featureSheet(T('ألوان التجويد', 'Tajweed colours'), 'tajweed-legend');
    content.closest('.feature-sheet')?.classList.add('me-legend-sheet');
    const d = dark();
    content.innerHTML = `<div class="me-legend" translate="no">${LEGEND.map(([l, n, a, e, ha, he]) => `<div><i style="background:${d ? n : l}"></i><span><b>${T(a, e)}</b>${(isEn() ? he : ha) ? `<small>${T(ha, he)}</small>` : ''}</span></div>`).join('')}</div>
      <p class="me-note">${T('الألوان من خط مصحف التجويد لمجمع الملك فهد لطباعة المصحف الشريف، نشر مكتبة القرآن الشاملة QUL.', 'Colours from the King Fahd Complex tajweed Mushaf font, published by the Quranic Universal Library (QUL).')}</p>`;
  };

  /* ---------------- شاشة المصاحف ---------------- */
  const img = n => `images/editions/${n}-${dark() ? 'dark' : 'light'}.jpg`;
  const SOON = [['ورش عن نافع', 'Warsh from Nafi', 'و'], ['قالون عن نافع', 'Qalun from Nafi', 'ق'], ['الدوري عن أبي عمرو', 'Al-Duri from Abu Amr', 'د'], ['شعبة عن عاصم', "Shu'bah from Asim", 'ش'], ['السوسي عن أبي عمرو', 'Al-Susi from Abu Amr', 'س']];
  function tajweedAction(compact) {
    if (!supported()) return `<span class="me-tag soon">${T('قريبًا على هذا الجهاز', 'Coming soon on this device')}</span>`;
    if (st.busy) {
      const pct = Math.max(0, progress);
      return `<div class="me-dl"><div class="me-bar"><span style="width:${pct}%"></span></div><span>${T('جارٍ التحميل', 'Downloading')} <b translate="no">${isEn() ? pct + '%' : ar(pct) + '٪'}</b></span><button type="button" class="me-link" data-me="cancel">${T('إلغاء', 'Cancel')}</button></div>`;
    }
    if (!st.ready) return `<button type="button" class="me-tag dl" data-me="download">↓ ${T('تحميل', 'Download')} · <span translate="no">${mb()}</span></button>`;
    return active() ? `<span class="me-tag cur">✓ ${T('تقرأ به الآن', 'Reading now')}</span>` : `<button type="button" class="me-tag use" data-me="use-tajweed">${T('اقرأ به', 'Read with it')}</button>`;
  }
  function libBody() {
    const cur = active() ? 'tajweed' : 'madinah';
    return `<div class="me-grp">${T('رواية حفص عن عاصم', 'Hafs from Asim')}</div>
      <div class="me-row"><div class="me-th ${cur === 'madinah' ? 'on' : ''}"><img src="${img('madinah')}" alt=""></div><div class="me-ri"><b>${T('مصحف المدينة النبوية', 'Madinah Mushaf')}</b><small>${T('مجمع الملك فهد · ٦٠٤ صفحات · ١٥ سطرًا', 'King Fahd Complex · 604 pages · 15 lines')}</small>
        ${cur === 'madinah' ? `<span class="me-tag cur">✓ ${T('تقرأ به الآن', 'Reading now')}</span>` : `<button type="button" class="me-tag use" data-me="use-madinah">${T('اقرأ به', 'Read with it')}</button>`}</div></div>
      <div class="me-row"><div class="me-th ${cur === 'tajweed' ? 'on' : ''}"><img src="${img('tajweed')}" alt=""></div><div class="me-ri"><b>${T('مصحف التجويد الملوّن', 'Colour-coded Tajweed Mushaf')}</b><small>${T('نفس صفحات مصحف المدينة وأسطره، مع تلوين أحكام التجويد', 'The same Madinah pages and lines, with the tajweed rules in colour')}</small>
        <div class="me-chips">${LEGEND.map(c => `<i style="background:${dark() ? c[1] : c[0]}"></i>`).join('')}</div>${tajweedAction()}
        ${st.ready && !st.busy ? `<div class="me-links"><button type="button" class="me-link" data-me="legend">${T('دليل الألوان', 'Colour guide')}</button><button type="button" class="me-link mute" data-me="delete">${T('حذف التنزيل', 'Remove download')}</button></div>` : ''}</div></div>
      <div class="me-grp">${T('روايات أخرى', 'Other narrations')}</div>
      ${SOON.map(([a, e, l]) => `<div class="me-soon"><span class="me-dot" translate="no">${l}</span><b>${T(a, e)}</b><span class="me-tag soon">${T('قريبًا', 'Soon')}</span></div>`).join('')}
      <p class="me-foot">${T('المصاحف بخطوط مجمع الملك فهد لطباعة المصحف الشريف، ومصحف التجويد يُحمَّل مرة واحدة ويعمل بدون إنترنت.', 'Mushaf fonts by the King Fahd Glorious Quran Printing Complex. The Tajweed Mushaf downloads once and works offline.')}</p>`;
  }
  function bind(root) {
    root.querySelectorAll('[data-me]').forEach(b => b.onclick = () => {
      const a = b.dataset.me;
      if (a === 'download') download();
      else if (a === 'cancel') { try { N().tajweedCancel() } catch (e) {} }
      else if (a === 'use-tajweed') use('tajweed');
      else if (a === 'use-madinah') use('madinah');
      else if (a === 'legend') tajweedLegend();
      else if (a === 'delete') { if (confirm(T('حذف ملفات مصحف التجويد من الجهاز؟ يمكنك تحميلها مجددًا في أي وقت.', 'Remove the Tajweed Mushaf files from this device? You can download them again any time.'))) { try { N().tajweedDelete() } catch (e) {} } }
    });
  }
  function repaint() {
    document.querySelectorAll('[data-me-root]').forEach(root => { root.innerHTML = root.dataset.meRoot === 'settings' ? settingsBody() : libBody(); bind(root) });
    document.querySelectorAll('.me-entry small').forEach(s => s.textContent = entryNote());
  }
  window.mushafEditions = function () {
    enterSection('mushaf-editions', 'n-quran');
    app.innerHTML = sectionHeading(T('المصاحف', 'Mushafs'), T('اختر المصحف الذي تقرأ به، ويمكنك التبديل في أي وقت', 'Choose the Mushaf you read from; switch any time'), 'mushafHub()') + `<div class="me-lib" data-me-root="lib">${libBody()}</div>`;
    bind(app);
    try { uiLocalize(app) } catch (e) {}
    try { revealSection() } catch (e) {}
  };

  /* ---------------- في إعدادات القراءة ---------------- */
  function settingsBody() {
    const cur = active() ? 'tajweed' : 'madinah';
    return `<div class="ru-lbl">${T('المصحف', 'Mushaf')}</div>
      <div class="me-pick">
        <button type="button" class="${cur === 'madinah' ? 'on' : ''}" data-me="use-madinah"><img src="${img('madinah')}" alt=""><span>${T('مصحف المدينة', 'Madinah')}</span></button>
        <button type="button" class="${cur === 'tajweed' ? 'on' : ''}" data-me="${st.ready ? 'use-tajweed' : supported() && !st.busy ? 'download' : ''}" ${!supported() ? 'disabled' : ''}><img src="${img('tajweed')}" alt=""><span>${T('مصحف التجويد', 'Tajweed')}</span>
          <small>${!supported() ? T('قريبًا', 'Soon') : st.busy ? (isEn() ? Math.max(0, progress) + '%' : ar(Math.max(0, progress)) + '٪') : st.ready ? '' : '↓ ' + mb()}</small></button>
      </div>${cur === 'tajweed' ? `<button type="button" class="me-link legend" data-me="legend">${T('دليل ألوان التجويد', 'Tajweed colour guide')}</button>` : ''}`;
  }
  const prevSettings = window.showReadingSettings;
  if (typeof prevSettings === 'function') {
    showReadingSettings = function (...args) {
      const r = prevSettings.apply(this, args);
      const panel = document.querySelector('.feature-sheet.ru-settings');
      const content = panel?.querySelector('.ru-lbl')?.parentElement;
      if (content) {
        const ensure = () => { if (!content.querySelector('[data-me-root]')) { const box = document.createElement('div'); box.dataset.meRoot = 'settings'; box.className = 'me-settings'; box.innerHTML = settingsBody(); content.prepend(box); bind(box); try { uiLocalize(box) } catch (e) {} } };
        ensure(); new MutationObserver(ensure).observe(content, { childList: true });
      }
      return r;
    };
  }

  /* ---------------- مدخل في صفحة المصحف ---------------- */
  const entryNote = () => active() ? T('تقرأ الآن بمصحف التجويد الملوّن', 'Reading the Tajweed Mushaf') : T('مصحف المدينة · مصحف التجويد الملوّن', 'Madinah · Colour-coded Tajweed');
  if (typeof mushafHub === 'function') {
    const prevHub = mushafHub;
    mushafHub = function (...args) {
      const r = prevHub.apply(this, args);
      const hub = app.querySelector('.mushaf-hub');
      if (hub && !hub.querySelector('.me-entry')) {
        const html = `<button class="me-entry me-banner" onclick="mushafEditions()"><span class="me-entry-ic">${uiIcon('mushafOpen')}</span><span class="me-entry-t"><b>${T('المصاحف', 'Mushafs')}</b><small>${entryNote()}</small></span><span class="me-dots" aria-hidden="true">${[0, 3, 4, 5, 6].map(i => LEGEND[i]).map(x => `<i style="background:${x[0]}"></i>`).join('')}</span><span class="me-entry-go">${uiIcon('back')}</span></button>`;
        const cont = hub.querySelector('.mqx');
        if (cont) cont.insertAdjacentHTML('afterend', html); else hub.insertAdjacentHTML('afterbegin', html);
      }
      return r;
    };
  }

  /* ---------------- تجويد الآية في نافذة الضغط المطوّل (مصحف التجويد فقط) ----------------
     أحكام كل كلمة مقروءة من خط المصحف نفسه: لكل حرف رسومي قناع بتّات بترتيب LEGEND (mushaf/tajweed-v4-rules.json) */
  const RULES = [
    { ix: [3], m: 6, t: ['حرف مدّ بعده سكون أصلي ثابت وصلًا ووقفًا، يُمدّ ست حركات لزومًا.', 'A madd letter followed by an original sukun; held for 6 counts.'] },
    { ix: [9], m: 5, mt: ['٤ أو ٥', '4 or 5'], t: ['حرف مدّ بعده همزة: في كلمته فهو متصل، أو في الكلمة التالية فهو منفصل. يُمدّ أربع أو خمس حركات.', 'A madd letter followed by a hamzah, in the same word (connected) or the next word (separated); 4 or 5 counts.'] },
    { ix: [4], m: 6, mt: ['٢ أو ٤ أو ٦', '2, 4 or 6'], t: ['حرف مدّ بعده حرف سكّنتَه للوقف: يجوز مدّه حركتين أو أربعًا أو ستًا، وفي الوصل حركتان.', 'A madd letter before a letter you stop on: 2, 4 or 6 counts when stopping; 2 when continuing.'] },
    { ix: [5], m: 2, t: ['مدّ يُمدّ بمقدار حركتين، كالمدّ الطبيعي ومدّ البدل والعوض والصلة الصغرى.', 'Held for 2 counts: natural madd, badal, iwad and the short silah.'] },
    { ix: [6], m: 2, t: ['صوت أغنّ يخرج من الخيشوم بمقدار حركتين: في النون والميم المشدّدتين، والإخفاء، والإدغام بغنّة.', 'A nasal sound from the nose for 2 counts: doubled nun and mim, ikhfa and idgham with ghunnah.'] },
    { ix: [7], t: ['حرف يُنطق مفخّمًا يمتلئ به الفم: حروف الاستعلاء «خُصّ ضغطٍ قِظ»، والراء المفخّمة، ولام لفظ الجلالة بعد فتح أو ضم.', 'A heavy letter that fills the mouth: the raised letters, a heavy ra, and the lam of Allah after a fatha or damma.'] },
    { ix: [8], t: ['اضطراب الحرف الساكن حتى يُسمع له نبرة قوية، في حروف «قُطْبُ جَدٍ».', 'A bounce on a silent qaf, ta, ba, jim or dal.'] },
    { ix: [1, 2, 15], t: ['حروف تُكتب ولا تُلفظ: همزة الوصل في الوصل، واللام الشمسية، والحرف المُدغم في ما بعده.', 'Written but not pronounced: hamzat al-wasl when continuing, the sun lam, and merged letters.'] }
  ];
  let ruleMap = null, ruleJob = null;
  function rules() {
    if (ruleMap) return Promise.resolve(ruleMap);
    return ruleJob || (ruleJob = fetch('mushaf/tajweed-v4-rules.json').then(r => r.json()).then(j => {
      ruleMap = {}; for (const p in j) { const s = j[p], m = new Map(); for (let i = 0; i + 1 < s.length; i += 2) m.set(s[i], s.charCodeAt(i + 1) - 0x100); ruleMap[p] = m }
      return ruleMap;
    }).catch(() => { ruleJob = null; return null }));
  }
  // كلمات الآية من صفحاتها (قد تمتد الآية إلى الصفحة التالية) مع قناع أحكام كل كلمة
  async function ayahWords(key) {
    const p0 = typeof versePages !== 'undefined' ? versePages[key] : 0; if (!p0) return [];
    const [map] = await Promise.all([rules()]); if (!map) return [];
    const out = [];
    for (const p of [p0, p0 + 1]) {
      if (p > 604) break;
      const d = await (window.mushafQul?.load?.(p) || null); if (!d) break;
      let n = 0;
      for (const r of d.rows) for (const w of (r.w || [])) if (w[1] === key && !w[2]) { n++; let m = 0; for (const ch of w[0]) m |= map[p]?.get(ch) || 0; out.push({ g: w[0], p, m }) }
      if (!n && p > p0) break;
      if (d.rows.some(r => (r.w || []).some(w => w[1] === key && w[2]))) break;   // نهاية الآية في هذه الصفحة
    }
    return out;
  }
  const spotDone = new Set();
  function spot(i, p) {   // لوحة تُبقي لون الحكم وتُبهت ما سواه
    const name = `--tjs${i}x${p}${dark() ? 'd' : ''}`;
    if (!spotDone.has(name)) {
      spotDone.add(name);
      const keep = RULES[i].ix, fade = dark() ? 'rgba(251,246,234,.34)' : 'rgba(40,30,15,.2)', ov = [];
      const silent = keep.includes(15), soft = dark() ? 'rgba(251,246,234,.2)' : 'rgba(40,30,15,.11)', strong = dark() ? '#d6d6d6' : '#6b6e70';
      for (let k = 0; k < 16; k++) ov.push(k + ' ' + (keep.includes(k) ? (silent ? strong : null) : silent ? soft : fade));   // الرمادي يحتاج تباينًا أوضح
      for (let k = ov.length - 1; k >= 0; k--) if (ov[k].endsWith(' null')) ov.splice(k, 1);
      let el = document.getElementById('tajweed-spot'); if (!el) { el = document.createElement('style'); el.id = 'tajweed-spot'; document.head.appendChild(el) }
      el.textContent += `@font-palette-values ${name}{font-family:Page${p};base-palette:${dark() ? 1 : 0};override-colors:${ov.join(',')}}`;
    }
    return name;
  }
  const numAr = n => isEn() ? String(n) : ar(n);
  function wordsLabel(n) {
    if (isEn()) return n === 1 ? 'in 1 word' : `in ${n} words`;
    return n === 1 ? 'في كلمة واحدة' : n === 2 ? 'في كلمتين' : `في ${ar(n)} ${n <= 10 ? 'كلمات' : 'كلمة'}`;
  }
  function tjxRender(box, key, words, sel) {
    const found = RULES.map((r, i) => ({ i, n: words.filter(w => w.m & (1 << i)).length })).filter(r => r.n);
    if (!found.length) { box.remove(); return }
    const col = i => dark() ? LEGEND[i][1] : LEGEND[i][0], name = i => T(LEGEND[i][2], LEGEND[i][3]);
    const cur = found.find(r => r.i === sel);
    const meter = i => {
      const r = RULES[i]; if (!r.m) return '';
      const label = r.mt ? T(r.mt[0], r.mt[1]) : numAr(r.m);
      return `<span class="tjx-meter" aria-label="${label}">${Array.from({ length: 6 }, (_, k) => `<i${k < r.m ? ` style="background:${col(i)}"` : ''}></i>`).join('')}<em>${label} ${T(r.m === 2 && !r.mt ? 'حركتان' : 'حركات', 'counts')}</em></span>`;
    };
    const chev = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    box.innerHTML = `<div class="tjx-h"><b><span class="tjx-ic"></span>${T('تجويد الآية', 'Tajweed of this ayah')}</b>${cur ? `<button type="button" class="tjx-all" data-tjx="all">${T('عرض الكل', 'Show all')}</button>` : `<small>${T('اضغط حكمًا ليُضيء في الآية', 'Tap a rule to light it up')}</small>`}</div>
      <div class="tjx-chips" role="tablist">${found.map(r => `<button type="button" role="tab" aria-selected="${r.i === sel}" class="${r.i === sel ? 'on' : ''}" style="--c:${col(r.i)}" data-tjx="${r.i}"><i></i>${name(r.i)}<em translate="no">${numAr(r.n)}</em></button>`).join('')}</div>
      ${cur ? `<div class="tjx-card" style="--c:${col(cur.i)}">
        <div class="tjx-card-h"><b>${name(cur.i)} <small>${wordsLabel(cur.n)}</small></b>${meter(cur.i)}</div>
        <p>${T(RULES[cur.i].t[0], RULES[cur.i].t[1])}</p>
        <div class="tjx-ayah" translate="no" aria-label="${T('الآية مع إبراز الحكم', 'The ayah with the rule highlighted')}">${words.map(w => `<span style="font-family:Page${w.p};font-palette:${spot(cur.i, w.p)}">${w.g}</span>`).join(' ')}</div>
        <div class="tjx-nav"><button type="button" data-tjx="prev" aria-label="${T('الحكم السابق', 'Previous rule')}">${chev('M9 6l6 6-6 6')}</button><span translate="no">${numAr(found.indexOf(cur) + 1)} ${T('من', 'of')} ${numAr(found.length)}</span><button type="button" data-tjx="next" aria-label="${T('الحكم التالي', 'Next rule')}">${chev('M15 6l-6 6 6 6')}</button></div>
        <div class="tjp-wrap" data-key="${key}">${playerHtml(key)}</div>
      </div>` : ''}`;
    const bar = box.closest('.verse-toolbar');
    const q = bar?.querySelector('.lp2-q'); if (q) q.classList.toggle('tjx-hide', !!cur);
    const pw = box.querySelector('.tjp-wrap'); if (pw) bindPlayer(pw, key);
    box.querySelectorAll('.tjx-h [data-tjx], .tjx-chips [data-tjx], .tjx-nav [data-tjx]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      const a = b.dataset.tjx, at = cur ? found.indexOf(cur) : -1;
      const next = a === 'all' ? null : a === 'prev' ? found[(at - 1 + found.length) % found.length].i : a === 'next' ? found[(at + 1) % found.length].i : (+a === sel ? null : +a);
      try { tactile(1) } catch (x) {}
      tjxRender(box, key, words, next);
      try { positionVerseToolbar() } catch (x) {}
      if (next != null) box.querySelector('.tjx-card')?.scrollIntoView?.({ block: 'nearest' });
    });
    try { uiLocalize(box) } catch (e) {}
  }

  /* ---------- مشغّل الآية داخل بطاقة التجويد (يستعمل تلاوة الآية نفسها في التطبيق) ---------- */
  const SHORT = { 7: 'العفاسي', 133: 'المعيقلي', 6: 'الحصري', 2: 'عبد الباسط', 3: 'السديس', 1001: 'الحذيفي', 1002: 'محمد أيوب', 1003: 'خالد المهنا', 1004: 'إبراهيم الأخضر', 1005: 'أحمد النفيس' };
  const tjp = { open: false, timer: 0, est: null };
  const g = f => { try { return f() } catch (e) { return undefined } };
  const rName = r => !isEn() && SHORT[r] ? SHORT[r] : (g(() => audioIndex[r].name) || '');
  const rPhoto = r => g(() => surahReaderPortraits[r]) ? `<img src="images/${surahReaderPortraits[r]}.png" alt="" decoding="async">` : `<b>${(rName(r) || '؟').trim().split(/\s+/).pop().slice(0, 1)}</b>`;
  const readersFor = key => g(() => audioReaderOrder.filter(r => audioVerseAvailable(r, key))) || [];
  const vStatus = key => g(() => inlineVerse.key === key ? inlineVerse.status : 'stopped') || 'stopped';
  const IC = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    spin: '<svg viewBox="0 0 24 24" class="tjp-spin" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9"/></svg>',
    down: '<svg viewBox="0 0 24 24" class="s" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>'
  };
  function playerHtml(key) {
    const rs = readersFor(key); if (!rs.length) return '';
    const st = vStatus(key), on = st === 'playing' || st === 'loading' || st === 'paused';
    const reader = rs.includes(g(() => inlineVerse.reader)) ? inlineVerse.reader : rs[0];
    const count = g(() => inlineVerse.count) || 1, done = g(() => inlineVerse.completed) || 0;
    const sub = st === 'loading' ? T('جارٍ تجهيز الآية…', 'Preparing…') : st === 'paused' ? T('متوقفة مؤقتًا', 'Paused') : on
      ? (count > 1 ? T(`المرة ${ar(Math.min(done + 1, count))} من ${ar(count)} · ${rName(reader)}`, `Time ${Math.min(done + 1, count)} of ${count} · ${rName(reader)}`) : rName(reader))
      : st === 'ended' ? T('اكتملت التلاوة · أعدها لتتقن الحكم', 'Done · play again to master it') : T('اسمع الحكم بصوت القارئ', 'Hear the rule from the reciter');
    return `<div class="tjp ${on ? 'on' : ''} ${st === 'playing' ? 'live' : ''}">
        <button type="button" class="tjp-btn" data-tjp="play" aria-label="${st === 'playing' ? T('إيقاف مؤقت', 'Pause') : T('تشغيل الآية', 'Play the ayah')}"><svg class="tjp-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle class="v" cx="24" cy="24" r="21"/></svg>${st === 'loading' ? IC.spin : st === 'playing' ? IC.pause : IC.play}</button>
        <div class="tjp-mid"><b>${on ? (st === 'paused' ? T('متوقفة', 'Paused') : T('يُتلى الآن', 'Reciting')) : T('استمع للآية', 'Listen to the ayah')}</b><small>${sub}</small>${st === 'playing' ? '<span class="tjp-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>' : ''}</div>
        <button type="button" class="tjp-reader ${tjp.open ? 'open' : ''}" data-tjp="readers" aria-expanded="${tjp.open}" aria-label="${T('القارئ', 'Reciter')}: ${rName(reader)}"><span class="tjp-ph">${rPhoto(reader)}</span><span>${rName(reader)}</span>${IC.down}</button>
      </div>
      ${tjp.open ? `<div class="tjp-readers" role="listbox">${rs.map(r => `<button type="button" role="option" aria-selected="${r === reader}" class="${r === reader ? 'on' : ''}" data-tjp="r${r}"><span class="tjp-ph">${rPhoto(r)}</span><span>${rName(r)}</span></button>`).join('')}</div>` : ''}
      <div class="tjp-rep"><span>${T('التكرار', 'Repeat')}</span>${[1, 3, 5].map(n => `<button type="button" class="${count === n ? 'on' : ''}" data-tjp="x${n}" aria-pressed="${count === n}" translate="no">×${numAr(n)}</button>`).join('')}<em>${count > 1 ? T('تُعاد الآية لتثبيت الحكم', 'Repeats to fix the rule') : T('كرّر لتتقن النطق', 'Repeat to perfect it')}</em></div>`;
  }
  function paintRing(w, key) {
    const v = w.querySelector('.tjp-ring .v'); if (!v) return;
    const st = vStatus(key), count = g(() => inlineVerse.count) || 1, done = g(() => inlineVerse.completed) || 0;
    let part = 0;
    if (st === 'playing') {
      const pass = key + ':' + done;
      if (!tjp.est || tjp.est.pass !== pass) { const n = (g(() => chapters[+key.split(':')[0] - 1].verses[+key.split(':')[1] - 1].text_uthmani) || '').split(' ').length; tjp.est = { pass, t0: performance.now(), dur: Math.max(3000, n * 650) } }
      part = Math.min(.92, 1 - Math.exp(-(performance.now() - tjp.est.t0) / tjp.est.dur * 1.6));
    } else if (st !== 'paused') tjp.est = null;
    const p = st === 'ended' ? 1 : (st === 'playing' || st === 'paused') ? (done + part) / count : 0;
    v.style.strokeDashoffset = 132 * (1 - Math.max(0, Math.min(1, p)));
  }
  function bindPlayer(w, key) {
    let last = '';
    const repaint = force => {
      const sig = [vStatus(key), g(() => inlineVerse.completed), g(() => inlineVerse.count), g(() => inlineVerse.reader), tjp.open].join('|');
      if (force || sig !== last) { last = sig; w.innerHTML = playerHtml(key); w.querySelectorAll('[data-tjp]').forEach(b => b.onclick = act); w.closest('.tjx-card')?.querySelector('.tjx-ayah')?.classList.toggle('tjp-live', vStatus(key) === 'playing'); try { uiLocalize(w) } catch (e) {} }
      paintRing(w, key);
    };
    const start = () => g(() => {
      if (inlineVerse.key !== key) { stopInlineVerse(); inlineVerse.key = key; inlineVerse.completed = 0; inlineVerse.message = '' }
      const rs = readersFor(key); if (!rs.length) return;
      if (!rs.includes(inlineVerse.reader)) { inlineVerse.reader = rs[0]; localStorage.verseReader = inlineVerse.reader }
      playInlineVerse();
    });
    function act(e) {
      e.stopPropagation(); const a = this.dataset.tjp, st = vStatus(key);
      try { tactile(1) } catch (x) {}
      if (a === 'play') { if (st === 'playing') g(() => pauseInlineVerse()); else if (st === 'paused') g(() => resumeInlineVerse()); else if (st !== 'loading') start() }
      else if (a === 'readers') { tjp.open = !tjp.open }
      else if (a[0] === 'r') { const r = +a.slice(1), was = st === 'playing' || st === 'loading' || st === 'paused'; g(() => { inlineVerse.reader = r; localStorage.verseReader = r }); tjp.open = false; if (was) { g(() => stopInlineVerse()); start() } }
      else if (a[0] === 'x') { const n = +a.slice(1); g(() => { inlineVerse.count = n; if (n !== 5) localStorage.verseRepeat = n }) }
      repaint(true);
      try { positionVerseToolbar() } catch (x) {}
    }
    clearInterval(tjp.timer);
    tjp.timer = setInterval(() => {
      if (!w.isConnected) {   // أُغلقت النافذة أو تغيّر الحكم: لا تترك التلاوة تعمل بلا مشغّل ظاهر
        clearInterval(tjp.timer); tjp.timer = 0;
        setTimeout(() => { if (!document.querySelector(`.tjp-wrap[data-key="${key}"]`) && ['playing', 'loading', 'paused'].includes(vStatus(key))) g(() => stopInlineVerse()) }, 60);
        return;
      }
      repaint(false);
    }, 250);
    repaint(true);
  }
  // حين تملأ النافذة الشاشة وتصير قابلة للتمرير لا معنى للسهم المشير إلى الآية (كان يظهر فوق الأزرار)
  if (typeof positionVerseToolbar === 'function') {
    const prevPos = positionVerseToolbar;
    positionVerseToolbar = function (...a) {
      const r = prevPos.apply(this, a);
      const bar = document.querySelector('.verse-toolbar.lp2');
      if (bar) bar.classList.toggle('tall', bar.scrollHeight > bar.clientHeight + 2);
      return r;
    };
  }
  if (typeof selectVerse === 'function') {
    const prevSelect = selectVerse;
    selectVerse = function (key, ...rest) {
      const r = prevSelect.call(this, key, ...rest);
      if (active()) {
        const bar = document.querySelector('.verse-toolbar.lp2'), acts = bar?.querySelector('.lp2-a');
        if (acts && !bar.querySelector('.tjx')) {
          tjp.open = false; const box = document.createElement('div'); box.className = 'tjx'; box.hidden = true; acts.after(box); bar.classList.add('has-tjx');
          ayahWords(key).then(words => {
            if (!box.isConnected || !words.length) { box.remove(); return }
            box.hidden = false; tjxRender(box, key, words, null); setTimeout(() => box.classList.add('seen'), 600);
            try { positionVerseToolbar() } catch (e) {}
          }).catch(() => box.remove());
        }
      }
      return r;
    };
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) { refresh(); repaint() } });
  apply();
})();
