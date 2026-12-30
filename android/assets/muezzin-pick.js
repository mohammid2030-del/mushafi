'use strict';
// Muezzin on the prayer-times page: who calls the adhan, changed in one tap.
// Portrait files; a muezzin without one (raml, omar, ghazi) shows an empty profile picture.
const MUEZZIN_PHOTOS = { afasy: 'mishary-alafasy.png', nafees: 'ahmad-alnafees.png', qatami: 'nasser-alqatami.png', dosari: 'yasser-aldosari.png', yamani: 'wadee-alyamani.png', zamil: 'majed-alzamil.png', luhaidan: 'muhammad-alluhaidan.png', abdulbasit: 'abdulbasit-abdulsamad.png', husary: 'mahmoud-alhusary.png', minshawi: 'muhammad-alminshawi.png' };
for (const v of ['mulla', 'hadrawi', 'majed', 'naif', 'hassan', 'najdi', 'bukhari', 'sami', 'rajab', 'afifi', 'qazzaz', 'toubar', 'rifat', 'mustafa_i', 'mansour', 'mustafa']) MUEZZIN_PHOTOS[v] = 'muezzin/' + v + '.webp';
const MUEZZIN_PLACES = [
  ['live-makkah.jpg', 'الحرم المكي', 'مكة المكرمة', ['mulla', 'hadrawi', 'raml', 'majed', 'naif', 'hassan']],
  ['live-madinah.jpg', 'الحرم المدني', 'المدينة المنورة', ['najdi', 'bukhari', 'omar', 'sami', 'rajab', 'afifi']],
  ['muezzin/place-aqsa.jpg', 'المسجد الأقصى', 'القدس الشريف', ['qazzaz']],
  ['muezzin/place-egypt.jpg', 'مصر', 'أصوات مصر الخالدة', ['abdulbasit', 'husary', 'minshawi', 'toubar', 'rifat', 'mustafa_i']],
  ['muezzin/place-qurra.jpg', 'قرّاء معروفون', 'بأصوات قرّاء تعرفهم', ['afasy', 'qatami', 'dosari', 'yamani', 'zamil', 'luhaidan', 'nafees', 'ghazi', 'mansour', 'mustafa']]
];
// Length of each clip in seconds, for the ring around the one being played.
const MUEZZIN_SECONDS = { abdulbasit: 25.9, afasy: 20, afifi: 28.9, bukhari: 16.2, dosari: 22, ghazi: 27.9, hadrawi: 22, hassan: 17.1, husary: 12.3, luhaidan: 26.1, majed: 20.4, mansour: 23.8, minshawi: 28.3, mulla: 26.8, mustafa: 21.8, mustafa_i: 21.2, nafees: 17.2, naif: 17.6, najdi: 18.5, omar: 23, qatami: 22, qazzaz: 25.9, rajab: 18.7, raml: 25.2, rifat: 24.4, sami: 26.6, toubar: 21.5, yamani: 15.3, zamil: 24.8, announce: 3 };
const MUEZZIN_BLANK = '<svg class="mz-blank" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="31" r="14"/><path d="M12 80Q12 51 40 51T68 80Z"/></svg>';
if (typeof iconPaths === 'object' && !iconPaths.clock) iconPaths.clock = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
function muezzinAvatar(voice, size = '') {
  if (voice === 'silent') return `<span class="mz-avatar mz-icon ${size}">${uiIcon('mute')}</span>`;
  if (voice === 'announce') return `<span class="mz-avatar mz-icon ${size}">${uiIcon('clock')}</span>`;
  const photo = MUEZZIN_PHOTOS[voice];
  return `<span class="mz-avatar ${size}">${photo ? `<img src="images/${photo}" alt="" decoding="async">` : MUEZZIN_BLANK}</span>`
}
function muezzinPickMarkup() {
  const voice = readPrayerData().settings?.voice || 'afasy';
  const name = prayerVoices[voice] || '', short = voice === 'silent' ? 'صامت' : voice === 'announce' ? 'تنبيه' : (typeof uiTranslate==='function'?uiTranslate(name):name).split(/\s+/).slice(-1)[0];
  return `<button class="mz-pick" onclick="openMuezzinSheet()" aria-label="اختيار المؤذن: ${esc(name)}"><span class="mz-face">${muezzinAvatar(voice)}<span class="mz-badge">${uiIcon('down')}</span></span><span class="mz-short">${esc(short)}</span></button>`
}
let mzSelected = '', mzPlaying = '', mzTimer = 0;
function openMuezzinSheet() {
  const current = readPrayerData().settings?.voice || 'afasy';
  mzSelected = current; mzPlaying = '';
  const box = featureSheet('اختر المؤذن', 'muezzin'); box.closest('.feature-sheet').classList.add('muezzin-sheet');
  const extra = v => `<button type="button" class="mz-extra" data-mz="${v}">${muezzinAvatar(v)}<span class="mz-n">${esc(prayerVoices[v])}<small></small></span><span class="mz-state"></span></button>`;
  box.innerHTML = `<div class="mz-scroll"><p class="mz-note">اضغط على المؤذن لتسمعه، ثم اختره.</p>
    <div class="mz-hero" aria-hidden="true">${MUEZZIN_PLACES.map(p => `<div><img src="images/${p[0]}" alt="" decoding="async"><p><strong>${p[1]}</strong><span>${p[2]}</span></p></div>`).join('')}</div>
    <div class="mz-tabs" role="tablist" aria-label="أقسام المؤذنين">${MUEZZIN_PLACES.map((p, i) => `<button type="button" role="tab" id="mz-tab-${i}" aria-controls="mz-grid">${p[1]}</button>`).join('')}</div>
    <div class="mz-grid" id="mz-grid" role="tabpanel"></div>
    <div class="mz-extras">${extra('announce')}${extra('silent')}</div>
    <button type="button" class="mz-credits" aria-expanded="false">مصادر الصور</button><p class="mz-credit-text" hidden>صور علي أحمد ملا ونصر الدين طوبار ومحمد رفعت ومصطفى إسماعيل، وصور الأقصى ومصر ومحراب المسجد الكبير بالكويت، من ويكيميديا كومنز بعد قص الإطار أو إزالة الخلفية:</p><p class="mz-credit-text" hidden data-no-translate dir="ltr">Al-Aqsa: Godot13 (CC BY-SA 4.0) · Egypt: Hesham Ebaid (CC0) · Kuwait: Zairon (CC BY 4.0) · Mustafa Ismail (CC BY 4.0) · Ali Mulla (CC0)</p></div>
    <div class="mz-bar"><span class="mz-bar-face"></span><p aria-live="polite"></p><button type="button" class="mz-ok">اختيار</button></div>`;
  const hero = box.querySelector('.mz-hero'), tabs = box.querySelector('.mz-tabs'), grid = box.querySelector('.mz-grid');
  let place = -1, hold = 0;
  const middle = (row, item, smooth) => { const a = row.getBoundingClientRect(), b = item.getBoundingClientRect(); row.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2, behavior: smooth ? 'smooth' : 'auto' }) };
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('reduce-motion');
  const show = (i, smooth = !calm()) => {
    if (i === place) return; place = i;
    [...tabs.children].forEach((t, j) => { t.setAttribute('aria-selected', j === i); t.tabIndex = j === i ? 0 : -1 });
    grid.setAttribute('aria-labelledby', 'mz-tab-' + i); middle(tabs, tabs.children[i], smooth);
    grid.innerHTML = MUEZZIN_PLACES[i][3].map((v, n) => `<button type="button" class="mz-one" data-mz="${v}" style="--i:${n}"><span class="mz-ring">${muezzinAvatar(v, 'xl')}<span class="mz-state"></span></span><span class="mz-n">${esc(prayerVoices[v])}<small></small></span></button>`).join('');
    uiLocalize?.(grid); muezzinState()
  };
  const go = i => { hold = Date.now() + 700; middle(hero, hero.children[i], !calm()); show(i) };
  tabs.onclick = e => { const t = e.target.closest('[role=tab]'); if (t) go([...tabs.children].indexOf(t)) };
  tabs.onkeydown = e => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return; e.preventDefault(); const i = Math.max(0, Math.min(MUEZZIN_PLACES.length - 1, place + (document.documentElement.dir === 'rtl' ? -step : step))); go(i); tabs.children[i].focus() };
  hero.onscroll = () => { if (Date.now() < hold) return; const r = hero.getBoundingClientRect(), c = r.left + r.width / 2, i = [...hero.children].findIndex(d => { const b = d.getBoundingClientRect(); return b.left <= c && b.right >= c }); if (i >= 0) show(i) };
  box.querySelector('.mz-scroll').addEventListener('click', e => { const b = e.target.closest('[data-mz]'); if (b) previewMuezzin(b.dataset.mz) });
  box.querySelector('.mz-ok').onclick = () => chooseMuezzin(mzSelected);
  box.querySelector('.mz-credits').onclick = e => { const t = [...box.querySelectorAll('.mz-credit-text')], open = t[0].hidden; t.forEach(p => p.hidden = !open); e.currentTarget.setAttribute('aria-expanded', open); if (open) t[1].scrollIntoView({ block: 'nearest' }) };
  uiLocalize?.(box);
  const start = Math.max(0, MUEZZIN_PLACES.findIndex(p => p[3].includes(current)));
  hold = Date.now() + 700; middle(hero, hero.children[start], false); show(start, false)
}
function muezzinState() {
  const sheet = document.querySelector('.muezzin-sheet'); if (!sheet) return;
  const saved = readPrayerData().settings?.voice || 'afasy', T = t => typeof uiTranslate === 'function' ? uiTranslate(t) : t;
  sheet.querySelectorAll('[data-mz]').forEach(b => {
    const v = b.dataset.mz, on = v === mzPlaying;
    b.classList.toggle('play', on); b.classList.toggle('mine', v === saved); b.classList.toggle('picked', v === mzSelected); b.setAttribute('aria-pressed', v === mzSelected);
    b.querySelector('.mz-state').innerHTML = on ? uiIcon('pause') : v === saved ? uiIcon('check') : v === 'silent' ? '' : uiIcon('play');
    b.querySelector('small').textContent = on ? T('يؤذّن الآن') : v === saved ? T('المختار الآن') : '';
    const ring = b.querySelector('.mz-ring'); if (ring) { ring.style.setProperty('--sec', (MUEZZIN_SECONDS[v] || 20) + 's') }
  });
  sheet.querySelector('.mz-bar-face').innerHTML = muezzinAvatar(mzSelected);
  const place = MUEZZIN_PLACES.find(p => p[3].includes(mzSelected));
  sheet.querySelector('.mz-bar p').innerHTML = `<strong>${esc(T(prayerVoices[mzSelected]))}</strong>${place ? `<small>${esc(T(place[1]))}</small>` : ''}`;
  const ok = sheet.querySelector('.mz-ok'); ok.disabled = mzSelected === saved; ok.textContent = T(ok.disabled ? 'المختار الآن' : 'اختيار')
}
function previewMuezzin(voice) {
  const native = window.AndroidReader, again = voice === mzPlaying;
  clearTimeout(mzTimer); native?.stopPrayerVoice?.(); mzPlaying = ''; mzSelected = voice;
  if (!again && voice !== 'silent' && native?.previewPrayerVoice) { mzPlaying = voice; native.previewPrayerVoice(voice); mzTimer = setTimeout(() => { mzPlaying = ''; muezzinState() }, (MUEZZIN_SECONDS[voice] || 20) * 1000 + 1500) }
  muezzinState()
}
// The phone reports the end of the previous clip after the next one was asked for, so «stopped» is believed only once the new one has begun.
window.onPrayerPreview = (function (previous) {
  let begun = '';
  return function (playing) { if (playing) begun = mzPlaying; else if (begun && begun === mzPlaying) { begun = ''; mzPlaying = ''; clearTimeout(mzTimer); muezzinState() } if (typeof previous === 'function') previous(playing) }
})(window.onPrayerPreview);
const muezzinCloseSheet = closeFeatureSheet;
closeFeatureSheet = function (...args) { if (activeSheet === 'muezzin') { clearTimeout(mzTimer); mzPlaying = ''; window.AndroidReader?.stopPrayerVoice?.() } return muezzinCloseSheet.apply(this, args) };
function chooseMuezzin(voice) {
  window.AndroidReader?.stopPrayerVoice?.();
  const settings = copyPrayerSettings();
  if (settings.voice !== voice) { settings.voice = voice; if (!savePrayerConfig(settings)) return; showSmallNotice(voice === 'silent' ? 'تصلك التنبيهات دون صوت الأذان' : 'المؤذن الآن: ' + prayerVoices[voice]) }
  closeFeatureSheet();
  if (view === 'prayer') renderPrayerPage(); else if (view === 'prayer-settings') prayerQuietRender('alerts')
}
const muezzinPreviousRender = renderPrayerPage;
renderPrayerPage = function (...args) {
  const r = muezzinPreviousRender.apply(this, args);
  if (view === 'prayer' && readPrayerData().settings?.confirmed) {
    const head = app.querySelector('.screen-heading');
    if (head && !head.querySelector('.mz-pick')) { head.classList.add('mz-heading'); head.insertAdjacentHTML('beforeend', muezzinPickMarkup()); uiLocalize?.(head) }
  }
  return r
};
