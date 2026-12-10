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

  document.addEventListener('visibilitychange', () => { if (!document.hidden) { refresh(); repaint() } });
  apply();
})();
