'use strict';
// Home arrangement: a sky header that follows the day's prayers, today's times, a quick row,
// then features grouped in tiles. Every card still comes from its own module; this file only
// places them, so their own updates (weather, smart shortcut, recitation, challenge) keep working.
Object.assign(iconPaths, {kaaba: '<path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5z"/><path d="M4 7.5 12 11l8-3.5M12 11v9"/><path d="M4 10.5l8 3.5 8-3.5"/>', 
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8 4.8-2.2Z"/>',
  live: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="m8 3 4 3 4-3"/><path d="m10.5 10 4 2.5-4 2.5v-5Z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M9.5 17h5"/>',
  cap: '<path d="m3 9 9-4.5L21 9l-9 4.5L3 9Z"/><path d="M7 11v4.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V11M21 9v5"/>',
  scroll: '<path d="M7 4h11a2 2 0 0 1 2 2v1h-4"/><path d="M16 7v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1h10"/><path d="M7 4a2 2 0 0 0-2 2v11M9 9h4M9 12.5h4"/>',
  volume: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4v-5Z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>',
  mute: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4v-5Z"/><path d="m16 10 4 4M20 10l-4 4"/>'
});

const HL_KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
let hlTimer = null;

function hlZone(data) { return data?.settings?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone }
function hlDateKey(t, zone) { return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t)) }
function hlToday(data, now = Date.now()) {
  const days = (data?.days || []).filter(d => Number.isFinite(d.fajr) && Number.isFinite(d.isha));
  const key = hlDateKey(now, hlZone(data));
  return days.find(d => d.date === key) || days.find(d => hlDateKey(d.dhuhr, hlZone(data)) === key) || null
}
function hlEvents(data) {
  return (data?.days || []).flatMap(d => HL_KEYS.filter(k => Number.isFinite(d[k])).map(k => ({ key: k, time: d[k] }))).sort((a, b) => a.time - b.time)
}
function hlLeft(ms, long) {
  const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60), r = m % 60;
  if (h && r) return 'بعد ' + ar(h) + ' س و' + ar(r) + ' د';
  if (h) return 'بعد ' + ar(h) + ' س';
  return long ? 'بعد ' + ar(m) + ' دقيقة' : 'بعد ' + ar(m) + ' د'
}
// The pill counts down to the second like a clock: «الفجر بعد 05:54:33».
function hlCount(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000)), p = n => String(n).padStart(2, '0');
  return p(Math.floor(t / 3600)) + ':' + p(Math.floor(t % 3600 / 60)) + ':' + p(t % 60)
}
function hlTick() {
  if (view !== 'home' || document.hidden) return;
  hlDuskApply(app); hlStatusInk();
  const now = Date.now(); let due = false;
  app.querySelectorAll('.hl-count[data-to]').forEach(el => { const ms = +el.dataset.to - now; if (ms <= 0) due = true; const t = hlCount(ms); if (el.textContent !== t) el.textContent = t });
  // The bar moves 0.1% at a time, a fraction of a pixel: easing such a step over a second restyled and laid out Home on
  // every frame of that second, so it is set at once; larger moves (back from the background, a new prayer) still ease.
  app.querySelectorAll('.hl-pbar i[data-to]').forEach(el => { const f = +el.dataset.from, t = +el.dataset.to; if (!(t > f)) return;
    const w = Math.min(100, Math.max(0, (now - f) / (t - f) * 100)).toFixed(1) + '%'; if (el.style.width === w) return;
    el.style.transitionDuration = Math.abs(parseFloat(w) - (parseFloat(el.style.width) || 0)) < 0.5 ? '0s' : ''; el.style.width = w });
  if (due) { const sky = app.querySelector('.hl-sky-slot'); if (sky) { sky.dataset.sig = ''; hlRefresh() } }
}
function hlRemain(ms) {
  const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60), r = m % 60;
  return h ? 'بقي ' + ar(h) + ' س و' + ar(r) + ' د' : 'بقي ' + ar(m) + ' د'
}
// The sky follows the part of the day we are in.
function hlSky(today, now) {
  if (!today) return 'day';
  if (now < today.fajr || now >= today.isha) return 'night';
  if (now < today.sunrise) return 'dawn';
  if (now < today.asr) return 'day';
  if (now < today.maghrib - 25 * 60000) return 'afternoon';
  return now < hlDusk(today).end ? 'dusk' : 'night'
}
/* Sunset: from 25 min before the Maghrib adhan the sun goes down; after the adhan evening falls, and by 10 min after
   the Maghrib iqama it is night. Levels move every second (hlTick), so it happens on screen, not in one jump. */
function hlDusk(today) {
  let iq = 10; try { const v = Number(readPrayerData()?.settings?.prayers?.maghrib?.iqama); if (Number.isFinite(v) && v >= 0 && v <= 90) iq = v } catch (e) {}
  return { start: today.maghrib - 25 * 60000, adhan: today.maghrib, end: today.maghrib + (iq + 10) * 60000 }
}
function hlDuskApply(root = app) {
  const sky = root.querySelector?.('.hl-sky.dusk[data-dusk]'); if (!sky) return;
  const [start, adhan, end] = sky.dataset.dusk.split(',').map(Number), now = Date.now();
  const k = x => Math.min(1, Math.max(0, x)), ease = x => x * x * (3 - 2 * x);
  sky.style.setProperty('--sun', ease(k((now - start) / (adhan + 4 * 60000 - start))).toFixed(4));
  sky.style.setProperty('--night', ease(k((now - adhan) / (end - adhan))).toFixed(4));
}

/* ---------- sky header ---------- */
function hlSkyMarkup(data) {
  const s = data?.settings || {};
  if (!s.confirmed) return `<section class="hl-sky day hl-sky-setup"><div class="hl-sky-body"><span class="hl-sky-kicker">مواقيت الصلاة</span><h2>حدّد موقعك</h2><p>لتظهر مواقيت صلاتك وحالة يومك هنا</p><button class="hl-pill" onclick="hlLocate()">${uiIcon('pin')}<span>تحديد الموقع</span></button><button type="button" class="city-link" onclick="openCityPicker()">اختر مدينتك بدلًا من ذلك</button></div></section>`;
  const now = Date.now(), today = hlToday(data, now), phase = typeof prayerPhase === 'function' ? prayerPhase(data, now) : null;
  if (data.error || !today || !phase) return `<section class="hl-sky day"><div class="hl-sky-body"><span class="hl-sky-kicker">مواقيت الصلاة</span><h2>تعذر حساب المواقيت</h2><p>${esc(data.error || 'راجع الموقع والمنطقة الزمنية')}</p><button class="hl-pill" onclick="prayerHome()">${uiIcon('settings')}<span>مراجعة الإعدادات</span></button></div></section>`;
  const events = hlEvents(data), current = events.filter(e => e.time <= now).at(-1);
  const weather = hlWeatherChip(), sky = hlSky(today, now), wx = hlWeatherKind(), dark = /night|dawn|dusk/.test(sky);
  const night = hlNightVerse(data, today, now), dua = hlDua(today, now);
  const dusk = sky === 'dusk' ? hlDusk(today) : null;
  return `<section class="hl-sky ${sky}${wx ? ' wx wx-' + wx + (HL_WX_LOOK[wx] ? ' wx-' + HL_WX_LOOK[wx] : '') : ''}"${dusk ? ` data-dusk="${dusk.start},${dusk.adhan},${dusk.end}"` : ''} aria-label="حالة يومك">
    <span class="hl-veil" aria-hidden="true"></span>
    <span class="hl-stars" aria-hidden="true"></span>
    ${hlWeatherLayer(wx, sky)}
    <div class="hl-sky-top">
      <div class="hl-place"><button class="hl-place-city" onclick="prayerHome()" aria-label="الموقع">${uiIcon('pin')}<span>${esc(hlCityName(s))}</span></button>${weather ? '<i aria-hidden="true"></i>' + weather : ''}</div>
    </div>
    <div class="hl-sky-body">
      ${night
        ? `<p class="hl-verse hl-words" data-hl-slot="head" data-hl-key="fajr-verse" lang="ar" dir="rtl" translate="no">${hlWords('﴿وَقُرْآنَ الْفَجْرِ | إِنَّ قُرْآنَ الْفَجْرِ كَانَ مَشْهُودًا﴾')}<small>الإسراء · ٧٨</small></p>`
        : `<div class="hl-now hl-words" data-hl-slot="head" data-hl-key="now-${current ? current.key : 'isha'}"><span class="hl-sky-kicker">أنت الآن في وقت</span><h2>${current ? prayerNames[current.key] : prayerNames.isha}</h2></div>`}
      ${dua ? `<p class="hl-dua hl-words" data-hl-slot="dua" data-hl-key="dua-${dua.key}" lang="ar" dir="rtl" translate="no">${hlWords(dua.text)}<small>${dua.source}</small></p>` : ''}
    </div>
    <div class="hl-sky-times">${hlTimesMarkup(data)}</div>
  </section>`
}
/* ---------- the city we are in (automatic location has no name of its own) ---------- */
const HL_AUTO_NAMES = ['موقعي الحالي', 'الموقع الحالي', 'Current location'];
function hlCityKey(s) { return Number.isFinite(s.latitude) && Number.isFinite(s.longitude) ? s.latitude.toFixed(2) + ',' + s.longitude.toFixed(2) + '|' + uiLocale() : '' }
function hlCityName(s) {
  const name = String(s.city || '').trim();
  if (name && !HL_AUTO_NAMES.includes(name)) return name;
  const key = hlCityKey(s); if (!key) return name || 'موقعي';
  const cache = readJSON('hlCityName', {});
  if (cache.key === key && cache.name) return cache.name;
  hlRequestCity(s, key);
  // nearest known city while the device looks the name up
  let best = null, dist = Infinity;
  for (const [city, lat, lon] of (typeof prayerCities !== 'undefined' ? prayerCities : [])) {
    const d = Math.hypot(lat - s.latitude, (lon - s.longitude) * Math.cos(s.latitude * Math.PI / 180)) * 111;
    if (d < dist) { dist = d; best = city }
  }
  return best && dist < 45 ? best : (name || 'موقعي')
}
let hlCityPending = '';
function hlRequestCity(s, key) {
  if (hlCityPending === key || !window.AndroidReader?.reverseGeocode) return;
  hlCityPending = key;
  try { AndroidReader.reverseGeocode(s.latitude, s.longitude, uiLocale(), key) } catch (e) {}
}
window.onCityName = function (result) {
  try { result = typeof result === 'string' ? JSON.parse(result) : result } catch (e) { return }
  if (!result?.key || result.key !== hlCityPending) return;
  hlCityPending = '';
  const name = String(result.name || '').trim().slice(0, 40);
  if (!name) return;
  saveJSON('hlCityName', { key: result.key, name });
  const sky = app.querySelector('.hl-sky-slot'); if (sky) { sky.dataset.sig = ''; hlRefresh() }
};

function hlWeatherChip() {
  try {
    const loc = homeWeatherLocation(), c = loc && homeWeatherCache(loc.key);
    if (!c) return '';
    return `<button class="hl-place-weather" onclick="openWeatherCredits()" aria-label="الطقس">${homeWeatherIcon(c.symbol)}<span dir="ltr">${ar(Math.round(c.temperature))}°</span></button>`
  } catch (e) { return '' }
}
/* ---------- a short dua for the coming prayer, and the Fajr verse at night ---------- */
// From half an hour before each adhan its dua shows; Isha's stays through the night until Fajr's.
// Each prayer has a pool of authentic duas; a different one shows each day (rotates by the local date).
const HL_DUAS = {
  fajr: [
    { text: 'اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ', source: 'رواه مسلم ٥٩١' },
    { text: 'رَبِّ إِنِّي لِمَا أَنْزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ', source: 'القصص · ٢٤' },
    { text: 'اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ', source: 'رواه الترمذي ٣٣٩١' },
    { text: 'رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي', source: 'طه · ٢٥–٢٦' },
    { text: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا،|وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ رَسُولًا', source: 'رواه أبو داود ١٥٢٩، وأصله في مسلم ١٨٨٤' },
    { text: 'رَبِّ زِدْنِي عِلْمًا', source: 'طه · ١١٤' },
    { text: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى، وَالْعَفَافَ وَالْغِنَى', source: 'رواه مسلم ٢٧٢١' },
  ],
  dhuhr: [
    { text: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', source: 'البقرة · ٢٠١' },
    { text: 'رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي، رَبَّنَا وَتَقَبَّلْ دُعَاءِ', source: 'إبراهيم · ٤٠' },
    { text: 'اللَّهُمَّ اغْفِرْ لِي، وَارْحَمْنِي، وَاهْدِنِي، وَعَافِنِي، وَارْزُقْنِي', source: 'رواه مسلم ٢٦٩٧' },
    { text: 'رَبَّنَا آتِنَا مِنْ لَدُنْكَ رَحْمَةً وَهَيِّئْ لَنَا مِنْ أَمْرِنَا رَشَدًا', source: 'الكهف · ١٠' },
    { text: 'اللَّهُمَّ مُصَرِّفَ الْقُلُوبِ صَرِّفْ قُلُوبَنَا عَلَى طَاعَتِكَ', source: 'رواه مسلم ٢٦٥٤' },
    { text: 'رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ', source: 'البقرة · ١٢٧' },
  ],
  asr: [
    { text: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ', source: 'رواه أبو داود ١٥٢٢' },
    { text: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ', source: 'رواه الترمذي ٢١٤٠' },
    { text: 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً إِنَّكَ أَنْتَ الْوَهَّابُ', source: 'آل عمران · ٨' },
    { text: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', source: 'رواه الترمذي ٣٥١٣' },
    { text: 'رَبِّ هَبْ لِي حُكْمًا وَأَلْحِقْنِي بِالصَّالِحِينَ', source: 'الشعراء · ٨٣' },
    { text: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ زَوَالِ نِعْمَتِكَ، وَتَحَوُّلِ عَافِيَتِكَ، وَفُجَاءَةِ نِقْمَتِكَ، وَجَمِيعِ سَخَطِكَ', source: 'رواه مسلم ٢٧٣٩' },
    { text: 'رَبِّ اغْفِرْ وَارْحَمْ وَأَنْتَ خَيْرُ الرَّاحِمِينَ', source: 'المؤمنون · ١١٨' },
  ],
  maghrib: [
    { text: 'اللَّهُمَّ بِكَ أَمْسَيْنَا وَبِكَ أَصْبَحْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ', source: 'رواه الترمذي ٣٣٩١' },
    { text: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ', source: 'رواه مسلم ٢٧٠٩' },
    { text: 'رَبَّنَا ظَلَمْنَا أَنْفُسَنَا وَإِنْ لَمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ', source: 'الأعراف · ٢٣' },
    { text: 'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ', source: 'الأنبياء · ٨٧' },
    { text: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ', source: 'التوبة · ١٢٩' },
    { text: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا', source: 'الفرقان · ٧٤' },
  ],
  isha: [
    { text: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا', source: 'رواه البخاري ٦٣٢٤' },
    { text: 'اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ', source: 'رواه الترمذي ٣٣٩٨' },
    { text: 'رَبَّنَا اصْرِفْ عَنَّا عَذَابَ جَهَنَّمَ إِنَّ عَذَابَهَا كَانَ غَرَامًا', source: 'الفرقان · ٦٥' },
    { text: 'رَبَّنَا فَاغْفِرْ لَنَا ذُنُوبَنَا وَكَفِّرْ عَنَّا سَيِّئَاتِنَا وَتَوَفَّنَا مَعَ الْأَبْرَارِ', source: 'آل عمران · ١٩٣' },
    { text: 'رَبِّ أَعُوذُ بِكَ مِنْ هَمَزَاتِ الشَّيَاطِينِ وَأَعُوذُ بِكَ رَبِّ أَنْ يَحْضُرُونِ', source: 'المؤمنون · ٩٧–٩٨' },
  ],
};
function hlNormDua(t) { return String(t || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ء/g, '').replace(/[^\u0621-\u064A]/g, '') }
function hlSameDua(a, b) { a = hlNormDua(a); b = hlNormDua(b); if (!a || !b) return false; const k = Math.min(14, a.length, b.length); return a.includes(b.slice(0, k)) || b.includes(a.slice(0, k)) }
function hlDayNumber(now) { const d = new Date(now); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) }
function hlDua(today, now) {
  if (!today) return null;
  let key = 'isha';
  for (const k of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) if (Number.isFinite(today[k]) && now >= today[k] - 30 * 60000) key = k;
  // Before Fajr the night's Isha dua belongs to the previous evening.
  let day = hlDayNumber(now);
  if (key === 'isha' && Number.isFinite(today.fajr) && now < today.fajr - 30 * 60000) day -= 1;
  const pool = HL_DUAS[key];
  let index = ((day % pool.length) + pool.length) % pool.length;
  // Never show the same dua as the daily dua from the Sunnah below.
  let below = null; try { if (typeof dailyPoolItem === 'function' && dailyReminderContent) below = dailyPoolItem(new Date(now)) } catch (e) {}
  for (let i = 0; below && i < pool.length && hlSameDua(pool[index].text, below.text); i++) index = (index + 1) % pool.length;
  return { key: key + '-' + index, ...pool[index] }
}
// From 10 pm until the Fajr adhan the head of the sky shows ﴿وقرآن الفجر…﴾.
function hlNightVerse(data, today, now) {
  if (!today) return false;
  const hour = +new Intl.DateTimeFormat('en-GB', { timeZone: hlZone(data), hour: '2-digit', hour12: false }).format(new Date(now)) % 24;
  return hour >= 22 || now < today.fajr
}
function hlWords(text) { let i = 0; return String(text).split('|').map(line => `<span class="hl-line">${line.trim().split(/\s+/).map(w => `<span style="--i:${i++}">${esc(w)}</span>`).join(' ')}</span>`).join('<br>') }
// Words rise in one by one when a new dua or the verse appears, and again when the app opens.
let hlLaunchDone = false, hlShown = {};
function hlAnimate(root = app, replay = false) {
  root.querySelectorAll('.hl-words').forEach(el => {
    const slot = el.dataset.hlSlot, key = el.dataset.hlKey;
    const fresh = replay || hlShown[slot] !== key; hlShown[slot] = key;
    if (!fresh) return;
    el.classList.remove('hl-play'); el.classList.add('hl-wait');
    if (hlLaunchDone) requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.remove('hl-wait'); el.classList.add('hl-play') }))
  })
}
window.onMushafiLaunchDone = function () {
  hlLaunchDone = true;
  if (view === 'home') hlAnimate(app, true)
};
// No native opening screen (browser preview): play after a moment.
setTimeout(() => { if (!hlLaunchDone) window.onMushafiLaunchDone() }, window.AndroidReader ? 9000 : 1200);

/* ---------- the sky follows the weather (MET Norway symbol codes from the weather cache) ---------- */
// Kinds without a sky colour of their own borrow the closest one.
const HL_WX_LOOK = { showers: 'lightrain', sleet: 'rain', heavysnow: 'snow', drythunder: 'cloudy', dust: 'fog', duststorm: 'cloudy' };
function hlWeatherKind() {
  try {
    if (window.hlWeatherPreview) return window.hlWeatherPreview;
    const loc = homeWeatherLocation(), c = loc && homeWeatherCache(loc.key), s = String(c?.symbol || '');
    if (!s) return '';
    if (c?.dust >= 500) return 'duststorm';
    if (c?.dust >= 150) return 'dust';
    if (/thunder/.test(s)) return 'thunder';
    if (/sleet/.test(s)) return 'sleet';
    if (/heavysnow/.test(s)) return 'heavysnow';
    if (/snow/.test(s)) return 'snow';
    if (/rainshowers/.test(s)) return 'showers';
    if (/heavyrain/.test(s)) return 'heavyrain';
    if (/lightrain/.test(s)) return 'lightrain';
    if (/rain/.test(s)) return 'rain';
    if (/fog/.test(s)) return 'fog';
    if (/^cloudy/.test(s)) return 'cloudy';
    if (/partlycloudy/.test(s)) return 'partly';
    if (/fair/.test(s)) return 'fair';
    return 'clear'
  } catch (e) { return '' }
}
// The living sky (same as Apple TV): sun and rays, moon and stars, clouds drifting right across, separate rain drops, snow, fog, dust and lightning.
function hlWeatherLayer(kind, phase) {
  kind = kind || 'clear'; phase = phase || 'day';
  const sunny = /clear|fair|partly/.test(kind), wet = /rain|thunder/.test(kind);
  // Drifting things run on the wall clock, so a redraw (refresh, coming back to Home) carries on where they were instead of jumping back.
  let wx = {}; try { wx = homeWeatherCache(homeWeatherLocation().key) || {} } catch (e) {} const wind = Number.isFinite(wx.wind) ? wx.wind : null;
  const pace = wind === null ? 1 : Math.min(1.5, Math.max(.55, 1.5 - wind * .1)); // stronger wind, faster clouds
  const at = (t, d) => ((Date.now() / 1000 + d) % t).toFixed(2);
  const cloud = (y, w, o, b, t, d, c) => { t = Math.round(t * pace); return `<div class="ps-cloud" style="top:calc(var(--hl-lift,0px) + ${y}px);--w:${w}px;--o:${o};--b:${b}px;--t:${t}s;--d:-${at(t, d)}s;${c ? '--c:' + c : ''}"><i></i></div>` };
  const cover = Number.isFinite(wx.cloud) ? wx.cloud : null;
  let h = '';
  if (sunny && (phase === 'day' || phase === 'afternoon')) h += '<div class="ps-rays"></div><div class="ps-sun"></div>';
  if (phase === 'dusk') h += '<div class="ps-low"></div>' + (sunny ? '<div class="ps-lowsun"></div>' : '');
  if (phase === 'dawn') h += '<div class="ps-dawn"></div>';
  if (sunny && (phase === 'night' || phase === 'dawn' || phase === 'dusk')) {
    let sky = phase === 'dawn' ? '' : '<div class="ps-moon"></div>';
    let r = 5; const R = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 60; i++) sky += `<i class="ps-star" style="left:${R() * 100}%;top:${R() * 70}%;--t:${2 + R() * 4}s;--d:-${R() * 5}s;opacity:${(phase === 'dawn' ? .3 : .5) + R() * .5}"></i>`;
    h += phase === 'dusk' ? `<div class="ps-nightfall">${sky}</div>` : sky;
  }
  const dark = /night|dawn|dusk/.test(phase);
  const thunder = /thunder/.test(kind), showers = kind === 'showers';
  const rainy = /rain|thunder|showers|sleet/.test(kind) && kind !== 'drythunder', snowy = /snow|sleet/.test(kind);
  const heavy = /heavy|thunder/.test(kind) && kind !== 'drythunder';
  const tone = heavy ? (dark ? 'rgba(96,100,118,.97)' : 'rgba(132,138,154,.97)') : (rainy || snowy || kind === 'cloudy' || kind === 'drythunder') ? (dark ? 'rgba(140,146,162,.95)' : 'rgba(186,192,204,.95)') : phase === 'dusk' ? 'color-mix(in srgb,rgba(214,214,228,.95) calc(var(--night,0) * 100%),rgba(248,208,192,.95))' : phase === 'dawn' ? 'rgba(236,222,222,.95)' : dark ? 'rgba(214,214,228,.95)' : 'rgba(255,255,255,.96)';
  const op = dark ? 0.36 : 0.85;
  if (showers && !dark) h += '<div class="ps-rays"></div><div class="ps-sun"></div>';
  if (showers && dark) h += '<div class="ps-moon"></div>';
  // a fair sky has one or two clouds, a partly cloudy one three or four, as the real cloud cover says
  if (kind === 'partly' || kind === 'fair' || showers) h += cloud(150, 230, op, 5, 60, 30, tone) + (kind !== 'fair' || cover === null || cover >= 25 ? cloud(60, 160, op * .7, 4, 85, 10, tone) : '') + (kind !== 'fair' ? cloud(300, 190, op * .55, 6, 105, 70, tone) : '') + (kind === 'partly' && cover !== null && cover >= 60 ? cloud(220, 260, op * .75, 6, 95, 50, tone) : '');
  if (kind === 'cloudy' || ((rainy || snowy || kind === 'drythunder') && !showers)) h += cloud(40, 300, op, 7, 90, 40, tone) + cloud(170, 240, op * .9, 6, 75, 20, tone) + cloud(300, 220, op * .7, 6, 110, 60, tone) + cloud(-10, 360, op * .6, 9, 130, 100, tone);
  let r = 11; const R = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  if (rainy && kind !== 'sleet' || kind === 'sleet') {
    const n = kind === 'sleet' ? 45 : /light/.test(kind) || showers ? 45 : heavy ? 160 : 90; let d = '';
    for (let i = 0; i < n; i++) { const near = R() < .3; d += `<i class="ps-drop" style="left:${(showers ? 15 + R() * 70 : R() * 120)}%;--dw:${near ? 2 : 1.2}px;--h:${near ? 22 + R() * 10 : 11 + R() * 8}px;--a:${near ? .55 : .3 + R() * .2};--t:${(near ? .55 + R() * .15 : .8 + R() * .3) * (heavy ? .85 : 1)}s;--d:-${R() * 2}s"></i>` }
    h += `<div class="ps-rain">${d}</div>`;
  }
  if (snowy) {
    const n = kind === 'sleet' ? 30 : kind === 'heavysnow' ? 110 : 65; let d = '';
    for (let i = 0; i < n; i++) { const near = R() < .3; d += `<i class="ps-flake" style="left:${R() * 104 - 2}%;--s:${near ? 7 + R() * 4 : 3 + R() * 3}px;--a:${near ? .95 : .55 + R() * .3};--t:${near ? 6 + R() * 2 : 9 + R() * 5}s;--d:-${R() * 12}s"></i>` }
    h += `<div class="ps-rain">${d}</div>`;
  }
  if (kind === 'fog') h += '<div class="ps-haze"></div>' + [[40, 200, .9, 26, 0], [180, 220, .95, 34, 14], [320, 200, .85, 30, 20], [-30, 180, .8, 40, 8], [430, 160, .7, 36, 4]].map(([y, hh, a, t, d]) => `<div class="ps-fog" style="--y:${y}px;--h:${hh}px;--a:${dark ? a * .5 : a};--t:${t}s;--d:-${at(t, d)}s"></div>`).join('');
  if (/dust/.test(kind)) {
    const storm = kind === 'duststorm';
    h += `<div class="ps-dusttint" style="--a:${storm ? (dark ? .5 : .62) : (dark ? .25 : .34)}"></div>`;
    if (!storm) h += `<div class="ps-dimsun${dark ? ' moon' : ''}"></div>`;
    h += [[30, 200, .7, 18, 0], [170, 230, .8, 24, 9], [310, 210, .7, 21, 4], [440, 180, .55, 27, 13]].map(([y, hh, a, t, d]) => `<div class="ps-dband" style="--y:${y}px;--h:${hh}px;--a:${a * (storm ? 1 : .55)};--t:${storm ? t * .5 : t}s;--d:-${at(storm ? t * .5 : t, d)}s"></div>`).join('');
    let g = ''; const n = storm ? 120 : 45;
    for (let i = 0; i < n; i++) g += `<i class="ps-grain" style="--y:${R() * 520 - 20}px;--l:${20 + R() * 50}px;--a:${.35 + R() * .45};--dy:${R() * 40 - 10}px;--t:${(storm ? .6 : 1.4) + R() * (storm ? .6 : 1.4)}s;--d:-${R() * 3}s"></i>`;
    h += `<div class="ps-rain">${g}</div>`;
  }
  if (thunder) {
    const bolt = (x, t, d) => `<svg class="ps-bolt" style="left:${x}%;--t:${t}s;--d:${d}s" viewBox="0 0 90 230"><path d="M52 0 L40 52 L56 60 L30 120 L46 126 L22 230"/><path class="br" d="M40 52 L18 84 L24 104"/><path class="br" d="M30 120 L60 150 L58 176"/></svg>`;
    if (kind === 'drythunder') h += `<div class="ps-flash far" style="--fx:30%;--t:8s;--d:-1s"></div><div class="ps-flash far" style="--fx:75%;--t:11s;--d:-6s"></div>`;
    else h += `<div class="ps-flash" style="--fx:72%;--t:7s;--d:-1s"></div>${bolt(80, 7, -1)}<div class="ps-flash" style="--fx:22%;--t:10s;--d:-7s"></div>${bolt(-4, 10, -7)}`;
  }
  return `<div class="hl-wx" aria-hidden="true">${h}</div>`
}
// Sun path from Fajr (right) to Isha (left); dots mark each prayer, the marker shows now.
function hlArc(today, now) {
  const P0 = [338, 132], P1 = [180, 18], P2 = [22, 132];
  const at = t => { const u = 1 - t; return [u * u * P0[0] + 2 * u * t * P1[0] + t * t * P2[0], u * u * P0[1] + 2 * u * t * P1[1] + t * t * P2[1]] };
  const span = today.isha - today.fajr, pos = time => Math.min(1, Math.max(0, (time - today.fajr) / span));
  const tn = pos(now), night = now < today.fajr || now >= today.isha;
  const pts = HL_KEYS.map(k => at(pos(today[k])));
  const path = (a, b) => { const n = 24; let d = ''; for (let i = 0; i <= n; i++) { const p = at(a + (b - a) * i / n); d += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1) } return d };
  const [mx, my] = night ? at(now >= today.isha ? 1 : 0) : at(tn);
  return `<svg class="hl-arc" viewBox="0 0 360 150" aria-hidden="true">
    <path class="hl-arc-rest" d="${path(0, 1)}"/>
    ${night ? '' : `<path class="hl-arc-done" d="${path(0, tn)}"/>`}
    ${pts.map(([x, y], i) => `<circle class="hl-arc-dot${HL_KEYS[i] === 'sunrise' ? ' minor' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${HL_KEYS[i] === 'sunrise' ? 2.6 : 3.6}"/>`).join('')}
    <circle class="hl-arc-halo" cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="15"/>
    <circle class="hl-arc-sun ${night ? 'moon' : ''}" cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="7.5"/>
  </svg>`
}


/* ---------- today's times ---------- */
/* ---------- mute today's adhan voice (the notification still arrives) ---------- */
function hlMutes() { const now = Date.now(); return (readJSON('prayerMuteToday', []) || []).filter(m => m && Number.isFinite(m.at) && m.at > now - 7200000) }
function hlIsMuted(key, at) { return hlMutes().some(m => m.key === key && Math.abs(m.at - at) < 90000) }
function hlSoundButton(key, at, on, now) {
  const past = at <= now, muted = on && hlIsMuted(key, at);
  const label = !on ? 'الأذان متوقف لهذه الصلاة' : past ? 'مضى وقت هذه الصلاة' : muted ? 'أذان هذه الصلاة صامت اليوم' : 'كتم أذان هذه الصلاة اليوم';
  return `<button class="hl-sound${!on || muted ? ' off' : ''}${past ? ' past' : ''}${muted ? ' muted' : ''}" ${past ? 'disabled' : ''} onclick="hlToggleMute('${key}',${at},${on})" aria-label="${label}" aria-pressed="${muted}">${uiIcon(!on || muted ? 'mute' : 'volume')}</button>`
}
function hlToggleMute(key, at, on) {
  if (at <= Date.now()) return;
  if (!on) { showSmallNotice('الأذان متوقف لهذه الصلاة من إعدادات الصلاة'); return }
  let list = hlMutes(); const muted = list.some(m => m.key === key && Math.abs(m.at - at) < 90000);
  list = muted ? list.filter(m => !(m.key === key && Math.abs(m.at - at) < 90000)) : [...list, { key, at }];
  saveJSON('prayerMuteToday', list);
  try { window.AndroidReader?.setPrayerMute?.(JSON.stringify(list)) } catch (e) {}
  window.AndroidReader?.haptic?.(0);
  showSmallNotice(muted ? `عاد أذان ${prayerNames[key]}` : `أذان ${prayerNames[key]} صامت اليوم، والإشعار يصلك`);
  const times = app.querySelector('.hl-sky-times'); if (times) { times.innerHTML = hlTimesMarkup(readPrayerData()); uiLocalize?.(times) }
}
// keep the device in step after restarts
setTimeout(() => { try { window.AndroidReader?.setPrayerMute?.(JSON.stringify(hlMutes())) } catch (e) {} }, 1200);

function hlTimesMarkup(data) {
  const s = data?.settings || {}; if (!s.confirmed) return '';
  const now = Date.now(), today = hlToday(data, now); if (!today) return '';
  const zone = hlZone(data), phase = prayerPhase(data, now), events = hlEvents(data);
  const nextKey = phase && hlDateKey(phase.prayer?.time || phase.target, zone) === today.date ? phase.key : null;
  const tomorrow = !nextKey && !!phase, activeKey = nextKey || (phase ? phase.key : null);
  const d = new Date(now);
  let greg = '', hijri = '';
  // Gregorian date in Western digits; the Hijri date keeps Arabic digits
  try { greg = new Intl.DateTimeFormat(uiLocale(), { numberingSystem: 'latn', timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' }).format(d) } catch (e) {}
  try { hijri = hijriDateText(d, zone) } catch (e) {}
  const idx = prayerKeys.indexOf(activeKey);
  let pct = 0, from = 0;
  if (phase) {
    from = events.filter(e => e.time <= now && e.time < phase.target).at(-1)?.time || (phase.target - 3600000);
    pct = Math.min(100, Math.max(0, (now - from) / (phase.target - from) * 100));
  }
  // the gold line between the icons fills up to the coming prayer
  const fill = tomorrow ? 100 : idx > 0 ? Math.min(100, Math.max(0, (idx - 1 + (phase?.kind === 'iqama' ? 1 : pct / 100)) / (prayerKeys.length - 1) * 100)) : 0;
  const cols = prayerKeys.map(k => {
    const active = k === activeKey, t = active && phase ? (phase.prayer?.time || phase.target) : today[k];
    const past = !active && (tomorrow || today[k] < now), on = !!s.prayers?.[k]?.adhan;
    return `<div class="hl-pc${active ? ' active' : ''}${past ? ' past' : ''}">
      <span class="hl-pc-ic" aria-hidden="true">${hxSvg('p_' + k)}</span>
      <strong>${prayerNames[k]}${active && tomorrow ? ' <span>غدًا</span>' : ''}</strong>
      <span class="hl-time">${prayerClock(t, zone)}</span>${hlSoundButton(k, t, on, now)}
    </div>`
  }).join('');
  const iq = phase?.kind === 'iqama';
  const bar = phase ? `<div class="hl-pnext">
      <div class="hl-pnext-l"><strong>${iq ? '<span>إقامة</span> ' : ''}<span>${prayerNames[phase.key]}</span>${tomorrow ? ' <span>غدًا</span>' : ''}</strong><small>${iq ? 'حتى الإقامة' : 'حتى الأذان'}</small></div>
      <span class="hl-pbar"><i data-from="${from}" data-to="${phase.target}" style="width:${pct.toFixed(1)}%"></i></span>
      <span class="hl-count" dir="ltr" data-to="${phase.target}">${hlCount(phase.target - now)}</span>
    </div>` : '';
  return `<section class="hl-times hl-ptx">
    <div class="hl-times-head"><div><strong>${esc(greg)}</strong><small>${esc(hijri)}${s.city ? ' · <span>' + esc(hlCityName(s)) + '</span>' : ''}</small></div><button class="hl-link" onclick="prayerHome()"><span>كل المواقيت</span>${uiIcon('arrow')}</button></div>
    <div class="hl-pcols${tomorrow ? ' tomorrow' : ''}" style="--fill:${fill.toFixed(1)}%">${cols}</div>
    ${bar}
  </section>`
}

/* ---------- tiles ---------- */

function hlHead(title, link, action) {
  return `<div class="hl-head"><h2>${title}</h2>${link ? `<button class="hl-link" onclick="${action}"><span>${link}</span>${uiIcon('arrow')}</button>` : ''}</div>`
}
function hlRow(icon, title, sub, action) {
  return `<button class="hl-item" onclick="${action}"><span class="hl-item-ico">${uiIcon(icon)}</span><span class="hl-item-text"><strong>${title}</strong>${sub ? `<small>${sub}</small>` : ''}</span><span class="hl-item-arrow">${uiIcon('arrow')}</span></button>`
}
/* ---------- sections under the prayer times: capsule, reading card, bento, daily trio, tools ---------- */
function hlCap(icon, label, action) { return `<button class="hx-ci" onclick="${action}"><i>${uiIcon(icon)}</i><span>${label}</span></button>` }
function hxIco(icon, size = '') { return `<span class="hx-ti ${size}">${uiIcon(icon)}</span>` }
// Drawn feature icons on glass tiles, in Mushafi's gold (light and dark come from CSS: .hx-s1/.hx-s2/.hx-ln).
// Each drawing has its own gradient id, so the same icon can appear on more than one page.
let hxArtSeq = 0;
function hxArt(cls, body, extra = '') {
  const id = 'hxg' + (++hxArtSeq);
  return `<span class="hx-art hx-gl ${cls}" aria-hidden="true"><svg viewBox="0 0 44 44"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" class="hx-s1"/><stop offset="1" class="hx-s2"/></linearGradient></defs>${hxFx(body).replace(/\$G/g, `url(#${id})`)}</svg>${extra}</span>`
}
// A twinkling star animated inside an SVG is restyled, laid out and committed on the main thread every frame, about
// 60 times a second, wherever it is on the page and even off screen. The same star drawn in its own small SVG, inside a
// foreignObject at the same place in the drawing, is an HTML box whose transform and opacity animate on the compositor.
// The star keeps its own coordinates and its transform origin (the centre of its bounding box), so size, place, colour,
// timing and the reduced-motion and off-screen rules (all on .hx-star) stay the same. A star not listed here is left as
// it was (a test checks the list against every drawing). The box is an <hx-fx> element and its drawing is reset in
// home-layout.css, so that screen rules written for any span or svg inside an icon (sizes, borders, positions, spins)
// cannot reach it. iOS keeps the original drawing until checked on a device: WebKit draws foreignObject content its own
// way.
const HX_FX_BOX = { // star path -> its bounding box [x, y, width, height] in the 44-unit drawing (getBBox)
  'M36.500 5.500l.9 2.100 2.100.9-2.100.9-.9 2.100-.9-2.100-2.100-.9 2.100-.9z': [33.5, 5.5, 6, 6],
  'M22 4l.8 1.8 1.8.8-1.8.8L22 9.2l-.8-1.8-1.8-.8 1.8-.8z': [19.4, 4, 5.2, 5.2],
  'M22 10.5l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z': [19.1, 10.5, 5.8, 5.6],
  'M32 12.4l1.1 2.4 2.5.3-1.9 1.7.5 2.6-2.2-1.3-2.2 1.3.5-2.6-1.9-1.7 2.5-.3z': [28.4, 12.4, 7.2, 7],
  'M32.6 5.6a3.6 3.6 0 1 0 3.4 4.9 2.9 2.9 0 1 1-3.4-4.9z': [29.043, 5.6, 6.957, 7.2],
  'M33 10.5l1 2.2 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z': [29.7, 10.5, 6.6, 6.4],
  'M35 5.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z': [32, 5.5, 6, 6],
  'M36 4l.8 1.8 1.8.8-1.8.8L36 9.2l-.8-1.8-1.8-.8 1.8-.8z': [33.4, 4, 5.2, 5.2],
  'M36 5.5l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z': [33.1, 5.5, 5.8, 5.8],
  'M36.5 30l.7 1.5 1.5.7-1.5.7-.7 1.5-.7-1.5-1.5-.7 1.5-.7z': [34.3, 30, 4.4, 4.4],
  'M37.5 22l.6 1.3 1.4.6-1.4.6-.6 1.3-.6-1.3-1.4-.6 1.4-.6z': [35.5, 22, 4, 3.8]
};
// Off on iOS (WebKit draws HTML inside SVG its own way; kept as it was until tried on a device) and where foreignObject is missing.
// iOS trial, internal test builds only (MushafiInternalBuild, see BridgeScript.swift): a tester switches it on in
// More → «تجربة داخلية» (localStorage.hxFxIOS = '1', then the page reloads); switching it off brings the old drawing
// back. App Store builds never read the key.
const hxFxIOS = window.MushafiPlatform === 'ios' || document.documentElement.classList.contains('platform-ios');
const hxFxOn = (!hxFxIOS || (window.MushafiInternalBuild === true && (() => { try { return localStorage.hxFxIOS === '1' } catch (e) { return false } })())) && typeof SVGForeignObjectElement === 'function';
// The fajr icon's rays are drawn the same way: a group, its bounding box, and the origin its CSS rule gives (22px 27px).
const HX_FX_RAYS = {'M22 7v4M11.4 11.4l2.8 2.8M32.6 11.4l-2.8 2.8M6.5 22.5h4M33.5 22.5h4': [6.5, 7, 31, 15.5, 22, 27]};
function hxFxBox(cls, b, ox, oy, inner) {
  // HTML inside a foreignObject is laid out and snapped in whole CSS pixels of its own coordinates, after the page zoom
  // (0.9 to 1.15 here): at the icon's scale that moved the star by up to 1.4 device pixels. The box is therefore laid
  // out 64 times larger and scaled back, so that snapping is 64 times finer. It sits on whole drawing units with room
  // to grow, its drawing uses the icon's own coordinates, and the transform origin is the one the shape had.
  const [x, y, w, h] = b, K = 64, X = Math.floor(x - 3), Y = Math.floor(y - 3), W = Math.ceil(x + w + 3) - X, H = Math.ceil(y + h + 3) - Y, n = v => +v.toFixed(3);
  return `<foreignObject class="hx-fo" x="${X * K}" y="${Y * K}" width="${W * K}" height="${H * K}" transform="scale(${1 / K})"><hx-fx class="${cls}" style="width:${W * K}px;height:${H * K}px;transform-origin:${n((ox - X) * K)}px ${n((oy - Y) * K)}px"><svg class="hx-fxs" aria-hidden="true" viewBox="${X} ${Y} ${W} ${H}">${inner}</svg></hx-fx></foreignObject>`;
}
function hxFx(body) {
  if (!hxFxOn) return body;
  body = body.replace(/<g class="hx-rays hx-ln"([^>]*)><path d="([^"]+)"\/><\/g>/g, (m, attrs, d) => {
    const r = HX_FX_RAYS[d]; return r ? hxFxBox('hx-rays', r, r[4], r[5], `<g class="hx-ln"${attrs}><path d="${d}"/></g>`) : m;
  });
  return body.replace(/<path class="hx-star" d="([^"]+)"([^>]*)\/>/g, (m, d, rest) => {
    const b = HX_FX_BOX[d]; return b ? hxFxBox('hx-star', b, b[0] + b[2] / 2, b[1] + b[3] / 2, `<path d="${d}"${rest}/>`) : m;
  });
}
function hxArc(f) {
  const c = 2 * Math.PI * 17;
  return `<circle class="hx-trk" cx="22" cy="22" r="17" fill="none" stroke-width="3"/><circle class="hx-arc" cx="22" cy="22" r="17" fill="none" stroke="$G" stroke-width="3" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - f)).toFixed(1)}" style="--c:${c.toFixed(1)}" transform="rotate(-90 22 22)"/>`
}
function hxFajrArt() {
  return hxArt('hx-fajr', `<g class="hx-rays hx-ln" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="M22 7v4M11.4 11.4l2.8 2.8M32.6 11.4l-2.8 2.8M6.5 22.5h4M33.5 22.5h4"/></g>
    <path d="M12.5 27.5a9.5 9.5 0 0 1 19 0z" fill="$G"/><path d="M16.5 24.5a6 6 0 0 1 4-3.6" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.4" stroke-linecap="round"/>
    <path class="hx-ln" d="M6 27.5h32" stroke-width="1.9" stroke-linecap="round"/>
    <path class="hx-ln" d="M10 33c4-2 8-2 12 0s8 2 12 0" fill="none" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>
    <path class="hx-star" d="M35 5.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="$G"/>`)
}
function hxKhatmaArt() {
  let p = 0; try { const k = khatmaLoad(); if (k) p = Math.min(1, khatmaStats(k).total / 604) } catch (e) {}
  return hxArt('hx-khatma', hxArc(Math.max(.06, p)) + `<path d="M22 16.5c-2.6-1.7-5.4-2-8-1.4v12.6c2.6-.6 5.4-.3 8 1.4 2.6-1.7 5.4-2 8-1.4V15.1c-2.6-.6-5.4-.3-8 1.4z" fill="$G"/><path d="M22 16.5v12.6" stroke="#fff" stroke-opacity=".75" stroke-width="1.2"/>`)
}
function hxMushafArt(cls = '') {
  return hxArt('hx-mushaf ' + cls, `<path d="M22 12.5c-3.6-2.4-8-3-12-2v17.2c4-1 8.4-.4 12 2 3.6-2.4 8-3 12-2V10.5c-4-1-8.4-.4-12 2z" fill="$G"/>
    <path d="M22 12.5v17.2" stroke="#fff" stroke-opacity=".7" stroke-width="1.3"/>
    <path d="M13.2 16c2.5-.4 4.9 0 6.7 1M13.2 19.6c2.5-.4 4.9 0 6.7 1M13.2 23.2c2.5-.4 4.9 0 6.7 1M30.8 16c-2.5-.4-4.9 0-6.7 1M30.8 19.6c-2.5-.4-4.9 0-6.7 1M30.8 23.2c-2.5-.4-4.9 0-6.7 1" fill="none" stroke="#fff" stroke-opacity=".72" stroke-width="1.1" stroke-linecap="round"/>
    <path class="hx-ln" d="M13 37.5l18-6.5M31 37.5l-18-6.5" stroke-width="2.1" stroke-linecap="round"/>
    <path class="hx-star" d="M22 4l.8 1.8 1.8.8-1.8.8L22 9.2l-.8-1.8-1.8-.8 1.8-.8z" fill="$G"/>`)
}
function hxCupArt(cls = '') {
  return hxArt('hx-trophy ' + cls, `<path d="M14.5 9h15v7.5a7.5 7.5 0 0 1-15 0z" fill="$G"/>
    <path class="hx-ln" d="M14.5 11.5h-4a1.4 1.4 0 0 0-1.4 1.6c.5 3.6 2.8 5.8 6 6.2M29.5 11.5h4a1.4 1.4 0 0 1 1.4 1.6c-.5 3.6-2.8 5.8-6 6.2" fill="none" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M20 23.6h4l.8 4.4h-5.6z" fill="$G"/><rect x="15" y="28" width="14" height="4.6" rx="1.6" fill="$G"/>
    <path d="M17.6 12v4.2c0 1.6.6 3 1.6 4" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M22 11.6l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="#fff" fill-opacity=".9"/>`)
}
function hxTrophyArt() { return `<span class="hx-ti xl hx-gl hx-xl-art">${hxCupArt()}</span>` }
function hxPlaneArt() {
  return hxArt('hx-plane', `<path d="M33.6 8.6c1.4-1.4 3.4-1.6 4-1 .6.6.4 2.6-1 4l-5.4 5.4 3 13.4-2.6 2.6-6-10.8-5.4 5.4.6 4.6-2 2-2.6-5-5-2.6 2-2 4.6.6 5.4-5.4L12.4 13.8 15 11.2l13.4 3z" fill="$G"/>
    <path d="M30.5 11.4l-9 9" stroke="#fff" stroke-opacity=".6" stroke-width="1.2" stroke-linecap="round"/><path class="hx-ln" d="M6 36c5-1.4 9-1.4 13 0" fill="none" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>`)
}
function hxCardArt() {
  return hxArt('hx-rcard', `<rect x="12" y="7.5" width="20" height="29" rx="3.2" fill="$G" transform="rotate(-8 22 22)"/><path d="M24.6 14.2a5.6 5.6 0 1 0 4 9.4 4.6 4.6 0 0 1-4-9.4z" fill="#fff" fill-opacity=".9" transform="rotate(-8 22 22)"/><path d="M16 29.6h11M17.6 32.6h7.6" stroke="#fff" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round" transform="rotate(-8 22 22)"/>`)
}
function hxCrescentArt() {
  return hxArt('hx-moon', `<path d="M27 7.5a14 14 0 1 0 9.5 22.8A11.5 11.5 0 0 1 27 7.5z" fill="$G"/><path d="M14.6 16.6a10 10 0 0 1 5-5.4" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="1.4" stroke-linecap="round"/>
    <path class="hx-star" d="M32 12.4l1.1 2.4 2.5.3-1.9 1.7.5 2.6-2.2-1.3-2.2 1.3.5-2.6-1.9-1.7 2.5-.3z" fill="$G"/><path class="hx-star" d="M37.5 22l.6 1.3 1.4.6-1.4.6-.6 1.3-.6-1.3-1.4-.6 1.4-.6z" fill="$G"/>`)
}
function hxWardArt(f) {
  return hxArt('hx-ward', hxArc(Math.max(.04, f)) + `<rect x="15.5" y="13" width="13" height="18" rx="2.4" fill="$G"/><path d="M18.4 18.2h5.2M18.4 21.6h7.2M18.4 25h4.6" stroke="#fff" stroke-opacity=".85" stroke-width="1.5" stroke-linecap="round"/><path class="hx-rb" d="M24.6 13v5.6l1.7-1.2 1.7 1.2V13z"/>`)
}
function hxSebhaArt(n) {
  let beads = '';
  for (let i = 0; i < 15; i++) { const a = (118 + i * 304 / 14) * Math.PI / 180; beads += `<circle cx="${(22 + 13.5 * Math.cos(a)).toFixed(2)}" cy="${(20 + 13.5 * Math.sin(a)).toFixed(2)}" r="2.3" fill="$G"/>` }
  return hxArt('hx-sebha', beads + `<circle cx="22" cy="34.2" r="2.6" fill="$G"/><path d="M20.3 36.6h3.4l1.4 5h-6.2z" fill="$G"/>`, `<b class="hx-count${n >= 1000 ? ' sm' : ''}" data-n="${n}">0</b>`)
}
function hxKaabaArt() {
  return hxArt('hx-kaaba', `<path d="M22 8.5l13 5-13 5-13-5z" class="hx-k1"/><path d="M9 13.5l13 5V36L9 31z" class="hx-k2"/><path d="M22 18.5l13-5V31l-13 5z" class="hx-k3"/>
    <path d="M9 17.6l13 5v2.8l-13-5zM22 22.6l13-5v2.8l-13 5z" fill="$G"/><path d="M27.2 27.6l4-1.5v5.2l-4 1.5z" fill="$G"/>
    <path d="M22 8.5l13 5-13 5-13-5z" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width=".8"/>`)
}
function hxBooksArt() {
  return hxArt('hx-books', `<rect x="9.5" y="29" width="25" height="5.5" rx="1.6" fill="$G"/><rect x="11.5" y="22.6" width="21.5" height="5.5" rx="1.6" class="hx-k4"/><rect x="10.5" y="16.2" width="22.5" height="5.5" rx="1.6" fill="$G" transform="rotate(-5 22 19)"/>
    <path d="M12.5 31.8h19M14.5 25.4h15" stroke="#fff" stroke-opacity=".7" stroke-width="1.1" stroke-linecap="round"/><path class="hx-rb" d="M27 9.5h3.4v7.8l-1.7-1.3-1.7 1.3z"/>`)
}
function hxBookmarkArt() {
  return hxArt('hx-bmk', `<path d="M14.5 8.5h15a1.6 1.6 0 0 1 1.6 1.6v25.6L22 29.8l-9.1 5.9V10.1a1.6 1.6 0 0 1 1.6-1.6z" fill="$G"/>
    <path d="M22 13.6l1.3 2.7 3 .4-2.2 2.1.5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.2-2.1 3-.4z" fill="#fff" fill-opacity=".9"/>`)
}
function hxMosqueArt() {
  return hxArt('hx-mosque', `<path d="M12.5 34V24.5a9.5 9.5 0 0 1 19 0V34z" fill="$G"/><path class="hx-ln" d="M7.5 34V18.5M36.5 34V18.5M5.5 34h33" stroke-width="2" stroke-linecap="round"/><path class="hx-ln" d="M6 18.5h3M35 18.5h3" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M19.5 34v-5a2.5 2.5 0 0 1 5 0v5z" fill="#fff" fill-opacity=".8"/><path d="M22 15v-3.4" class="hx-ln" stroke-width="1.5"/><path d="M22.9 6.6a2.4 2.4 0 1 0 .9 4.2 2 2 0 1 1-.9-4.2z" fill="$G"/>`)
}
function hxTasksArt() {
  return hxArt('hx-tasks', `<rect x="11" y="8.5" width="22" height="27" rx="3.6" fill="$G"/><path d="M15.5 16l2 2 3.4-3.6M15.5 23l2 2 3.4-3.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M23.5 16.8h5M23.5 23.8h5M15.5 30.5h13" stroke="#fff" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round"/>`)
}
const HX_TOOL_ART = {book: () => hxBooksArt(), bookmark: () => hxBookmarkArt(), settings: () => hxMosqueArt()};
function hxTool(icon, label, action) { return `<button class="hx-tool" onclick="${action}">${HX_TOOL_ART[icon] ? HX_TOOL_ART[icon]() : hxIco(icon, 's')}<span>${label}</span></button>` }
function hxChallengeCard() {
  return `<button class="hx-big" id="hx-challenge" onclick="challengeHome()"><em class="hx-new">جديد</em><span class="hx-glow"></span><span class="hx-spk a">✦</span><span class="hx-spk b">✦</span><span class="hx-spk c">✧</span><span class="hx-spk d">✦</span>${hxTrophyArt()}<b>تحدّي مصحفي</b><small id="hx-ch-sub">تحدّي اليوم جاهز · 10 أسئلة</small><span class="hx-who" id="hx-ch-who"></span></button>`
}
function hxWard() {
  let st = {today: 0, goal: 5}; try { st = wardStats() } catch (e) {}
  return `<button class="hx-t" onclick="wardHome()">${hxWardArt(Math.min(1, (st.today || 0) / Math.max(1, st.goal)))}<b>وردي اليومي</b><small>${st.today >= st.goal ? 'أكملت هدفك ✓' : (st.today || 0) + ' من ' + st.goal + ' صفحات'}</small></button>`
}
function hxSebha() {
  let n = 0; try { n = +readJSON('sebha', {count: 0}).count || 0 } catch (e) {}
  return `<button class="hx-t" onclick="sebhaHome()">${hxSebhaArt(n)}<b>المسبحة</b><small>تسبيحاتك</small></button>`
}
// Today's real numbers for the challenge card (players today, top three pictures, or «done»), cached for a few minutes.
async function hxChallengeLive() {
  const sub = document.getElementById('hx-ch-sub'), who = document.getElementById('hx-ch-who'); if (!sub || typeof lvDailyApi !== 'function') return;
  const paint = j => { if (!sub.isConnected || !j) return;
    if (j.done) sub.textContent = 'أكملت تحدّي اليوم ✓ · شوف ترتيبك';
    who.innerHTML = (j.avatars || []).slice(0, 3).map(a => `<img src="images/avatars/${encodeURIComponent(a)}.webp" alt="">`).join('') + (j.players ? `<span>${j.players.toLocaleString('en-US')} لعبوه اليوم</span>` : '<span>كن أول من يلعب اليوم</span>'); };
  let c = null; try { c = JSON.parse(sessionStorage.hxChallenge || 'null') } catch (e) {}
  if (c && c.day === ChallengeCore.day() && Date.now() - c.t < 180000) return paint(c.j);
  if (!navigator.onLine) return;
  try { const j = await lvDailyApi('start', {peek: true}); sessionStorage.hxChallenge = JSON.stringify({day: ChallengeCore.day(), t: Date.now(), j}); paint(j) } catch (e) {}
}
// Each block comes in once when it first scrolls into view; numbers and rings fill as it appears.
function hxReveal(root) {
  const items = [...root.querySelectorAll('.hx-cap,.hx-read,.hx-bento>*,.hx-tri>*,.hx-tools,.hx-tools>*,.hx-play,.hc-grid:not(.hc-on)>.hc-i>:not(.tk-cap,.hx-ehsan,.hl-head,.daily-dua-card)')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const run = el => {
    el.classList.add('hx-in');
    const ring = el.querySelector('.hx-ring'); if (ring) hxTween(600, 1200, v => ring.style.setProperty('--p', (+ring.dataset.p * v) + '%'), reduce);
    const cnt = el.querySelector('.hx-count'); if (cnt) hxTween(600, 1200, v => cnt.textContent = Math.round(+cnt.dataset.n * v).toLocaleString('en-US'), reduce);
  };
  // The sky above (stars, sun rays, the next-prayer card's sheen) loops too; it is never revealed, only paused when out of view.
  hxPauseOffscreen([...items, ...root.querySelectorAll('.hl-sky-slot')]);
  if (reduce || !('IntersectionObserver' in window)) return items.forEach(run);
  const groups = new Map(); items.forEach(el => { const g = el.parentElement; groups.set(g, (groups.get(g) || 0) + 1); el.style.setProperty('--d', ((groups.get(g) - 1) * 0.09) + 's'); el.classList.add('hx-rv') });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); run(e.target) } }), {threshold: 0.25});
  items.forEach(el => io.observe(el));
}
// A block's looping decorations (stars, sparkles, glow, rays) run on the main thread every frame, so they pause while
// the block is wholly out of view or not yet revealed (opacity 0) and resume, from the same frame, when it scrolls back.
// One observer for the Home on screen; a new Home drops the old one's elements.
let hxPauseIO = null;
function hxPauseOffscreen(items) {
  if (hxPauseIO) hxPauseIO.disconnect(); hxPauseIO = null;
  if (!('IntersectionObserver' in window)) return;
  hxPauseIO = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('hx-off', !e.isIntersecting)), {threshold: 0});
  items.forEach(el => hxPauseIO.observe(el));
}
function hxTween(delay, ms, fn, now) { if (now) return fn(1); setTimeout(() => { const t0 = performance.now(); const f = t => { const p = Math.min(1, (t - t0) / ms); fn(1 - Math.pow(1 - p, 3)); if (p < 1) requestAnimationFrame(f) }; requestAnimationFrame(f) }, delay) }
function hlNode(html) { return document.createRange().createContextualFragment(html).firstElementChild }
function hlOpenMushaf() { const tab = document.getElementById('n-quran'); if (tab) tab.click(); else showPage(+(localStorage.lastPage || 1)) }

function homeLayout() {
  if (view !== 'home' || app.querySelector('.hl-sky')) return;
  const take = sel => { const el = app.querySelector(sel); if (el) el.remove(); return el };
  const reading = take('.reading-hero'), quick = take('.quick-grid'), dua = take('.daily-dua-card'),
    fajr = take('.fajr-home-card'), charity = take('.home-charity-card'), recitation = take('.home-recitation-card'),
    challenge = take('.challenge-entry'), footer = take('.home-footer');
  const smart = quick?.querySelectorAll(':scope > button')[1];
  // Kept in the page (hidden) so their own refresh code still finds them.
  const keep = [take('#home-weather') || take('.home-weather'), take('.home-prayer-widget')].filter(Boolean);
  const rest = [...app.children];   // notices and anything another module added
  const data = readPrayerData();
  const frag = document.createElement('div');
  frag.innerHTML = `<div class="hl-sky-slot">${hlSkyMarkup(data)}</div>
    <div class="hl-quick hx-cap">${hlCap('book', 'المصحف', 'hlOpenMushaf()')}${hlCap('clock', 'المواقيت', 'prayerHome()')}${hlCap('compass', 'القبلة', 'openQibla()')}<span class="hl-smart-slot"></span></div>
    ${typeof tkCapsuleMarkup === 'function' ? tkCapsuleMarkup() : ''}
    ${typeof hxStudioCard === 'function' ? hxStudioCard() : ''}
    <div class="hl-reading-slot"></div>
    <div class="hl-dua-slot"></div>
    <div class="hl-charity-slot"></div>
    <div class="hl-rest"></div>
    ${hlHead('المميزات')}
    <div class="hx-bento" id="hl-features">${typeof challengeHome === 'function' ? hxChallengeCard() : ''}
      <button class="hx-sm" onclick="fajrHome('home')">${hxFajrArt()}<span><b>صحبة الفجر</b><small>مع أصحابك</small></span></button>
      <button class="hx-sm" onclick="khatmaHome()">${hxKhatmaArt()}<span><b>ختمتي</b><small>خطتك وتقدمك</small></span></button></div>
    <div class="hx-tri">${hxWard()}${hxSebha()}<button class="hx-t" onclick="hajjHome('home')">${hxKaabaArt()}<b>الحج والعمرة</b><small>خطوة بخطوة</small></button></div>
    ${hlHead('علم وأدوات')}
    <div class="hx-tools" id="hl-tools">${hxTool('book', 'الكتب', "booksHome('home')")}${hxTool('bookmark', 'مكتبتي', 'libraryHome()')}${typeof openPrayerSettings === 'function' ? hxTool('settings', 'إعدادات الصلاة', 'openPrayerSettings()') : ''}</div>
    <div class="hl-recitation-slot"></div>
    <div class="hl-footer-slot"></div>`;
  const put = (slot, el, head) => { const s = frag.querySelector(slot); if (!s) return; if (!el) { s.remove(); return } if (head) s.insertAdjacentHTML('beforebegin', head); s.replaceWith(el) };
  const restBox = frag.querySelector('.hl-rest'); rest.forEach(el => restBox.append(el)); if (!rest.length) restBox.remove();
  if (smart) { const ico = smart.querySelector('.ui-icon')?.dataset.icon || 'star', label = smart.textContent.replace(/\s+/g, ' ').trim(), go = smart.getAttribute('onclick') || "duaHome('morning')"; put('.hl-smart-slot', hlNode(hlCap(ico, esc(label), go))) } else put('.hl-smart-slot', hlNode(hlCap('sun', 'أذكار الصباح', "duaHome('morning')")));
  // Big cards become quiet rows on the page background.
  let readingRow = null;
  if (reading) {
    const resume = !!localStorage.lastPage, title = reading.querySelector('h2')?.textContent || '', meta = reading.querySelector('p')?.textContent.replace(/\s+/g, ' ').trim() || '';
    const go = reading.querySelector('.hero-continue')?.getAttribute('onclick') || 'hlOpenMushaf()';
    let last = null; try { last = lastReading() } catch (e) {}
    readingRow = last ? hlNode(`<button class="hx-read" id="hl-reading" onclick="${go}"><span class="hx-orn">۞</span>${hxMushafArt('hx-read-art')}<span class="hx-rt"><small>${resume ? 'تابع القراءة' : 'ابدأ القراءة'} · الجزء ${last.juz}</small><span class="hx-sura">سورة ${esc(last.name)}</span><small>صفحة ${last.page} من 604</small><span class="hx-pb"><i style="--w:${Math.max(2, Math.round(last.page / 604 * 100))}%"></i></span></span><span class="hx-go">${uiIcon('arrow')}</span></button>`)
      : hlNode(`<div class="hl-list" id="hl-reading">${hlRow('book', resume ? 'تابع القراءة' : 'ابدأ القراءة', esc(title + (meta ? ' · ' + meta : '')), go)}</div>`)
  }
  put('.hl-reading-slot', readingRow);
  put('.hl-charity-slot', ehsanAvailable() ? hlNode(hlEhsanCard()) : null);
  // The player has its own tab, so Home no longer repeats it.
  put('.hl-recitation-slot', null);
  put('.hl-dua-slot', dua);
  put('.hl-footer-slot', footer);
  fajr?.remove(); challenge?.remove(); reading?.remove();
  if (typeof homeCustom === 'object') try { homeCustom.arrange(frag) } catch (e) { console.error(e) }
  // the recitation card stays (hidden) so its player can still open from it
  if (recitation) { recitation.classList.add('hl-hidden'); frag.append(recitation) } if (charity) charity.remove();
  keep.forEach(el => { el.classList.add('hl-hidden'); frag.append(el) });
  app.replaceChildren(...frag.childNodes);
  uiLocalize?.(app);
  hlLift();
  hlAnimate(app);
  hxReveal(app); hxChallengeLive(); hlLiftWatch(); ehsanCheckReturn(); if (typeof tkHomeHook === 'function') tkHomeHook();
  hlStart()
}
// «تبرّع عبر إحسان»: Ehsan's official FastDonation link for Mushafi users. Payment happens on ehsan.sa only;
// Android opens it in the isolated in-app browser, iPhone in Safari (App Store 3.2.2).
function hlEhsanCard() {
  return `<button class="hx-ehsan" id="hl-ehsan" onclick="ehsanDonate()"><img class="hx-ehsan-logo" src="images/ehsan-logo.png" alt="إحسان"><span class="hx-ehsan-t"><b>تبرّع عبر إحسان</b><small>عطاؤك يصل في ثوانٍ</small></span><span class="hx-ehsan-go">تبرّع <svg class="hx-ehsan-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg></span></button>`
}
// Ehsan accepts donations only inside Saudi Arabia, so the card is shown only there: by the location the
// user confirmed for prayer times, or (before any location) by the device time zone.
const EHSAN_SAUDI = [[34.95,29.36],[36.07,29.19],[36.75,29.87],[37.5,30],[37.67,30.33],[37,31.5],[39.2,32.15],[40.4,31.95],[42.08,31.1],[44.72,29.2],[46.55,29.1],[47.7,28.53],[48.45,28.55],[48.9,27.9],[49.9,27.1],[50.35,26.6],[50.3,25.9],[50.6,25.2],[50.9,24.65],[51.35,24.5],[51.6,24.25],[52.58,22.94],[55.2,22.7],[55.67,22],[55,20],[52,19],[49.12,18.62],[48.18,18.17],[47,16.95],[46.37,17.23],[45.4,17.33],[44,17.4],[43.3,17.55],[43.2,16.6],[42.78,16.37],[41.6,16.5],[40.5,18.5],[38.8,21.5],[37.5,24],[36.6,25.2],[35.9,26.5],[35,27.8],[34.75,28.5],[34.85,29]];
function ehsanInSaudi(lat, lng) {
  let inside = false;
  for (let i = 0, j = EHSAN_SAUDI.length - 1; i < EHSAN_SAUDI.length; j = i++) {
    const [xi, yi] = EHSAN_SAUDI[i], [xj, yj] = EHSAN_SAUDI[j];
    if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function ehsanAvailable() { let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '' } catch (e) {} if (zone !== 'Asia/Riyadh') return false; try { const st = readPrayerData()?.settings || {}, lat = Number(st.latitude), lng = Number(st.longitude); if (st.confirmed && Number.isFinite(lat) && Number.isFinite(lng)) return ehsanInSaudi(lat, lng); } catch (e) {} return true }
function ehsanDonate() {
  const r = window.AndroidReader;
  if (typeof r?.openEhsanDonation !== 'function') { showSmallNotice('التبرع عبر إحسان متاح في تطبيق مصحفي'); return }
  // Older app builds without a return report (they opened the Safari app): greet the user when the app comes back.
  if (typeof r.ehsanConsumeReturnKind !== 'function') try { sessionStorage.ehsanAwayAt = String(Date.now()) } catch (e) {}
  r.openEhsanDonation();
}
// Return from Ehsan:
// - «done»: payment finished (Android saw Ehsan's success page, or Ehsan sent mushafi-app://ehsan/done).
// - «back»: the user reached the payment step, or came back from Safari, and the result is unknown.
function ehsanCheckReturn() {
  let kind = '';
  try { const r = window.AndroidReader; if (typeof r?.ehsanConsumeReturnKind === 'function') kind = r.ehsanConsumeReturnKind() || ''; else if (r?.ehsanConsumeReturn?.() === true) kind = 'done' } catch (e) {}
  let away = 0; try { away = +sessionStorage.ehsanAwayAt || 0; if (kind || away) sessionStorage.removeItem('ehsanAwayAt') } catch (e) {}
  if (kind) { ehsanReturned(kind); return }
  const gone = Date.now() - away;
  if (away && gone > 15000 && gone < 7200000) ehsanReturned('back');
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(ehsanCheckReturn, 700) });
function ehsanReturned(kind = 'done') {
  const open = document.querySelector('.ehsan-thanks');
  if (open) { if (kind !== 'done' || open.dataset.kind === 'done') return; open.remove() }
  const done = kind === 'done', box = document.createElement('div');
  box.className = 'ehsan-thanks'; box.dataset.kind = done ? 'done' : 'back'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = done
    ? `<div class="ehsan-thanks-sheet"><span class="ehsan-thanks-ok">${uiIcon('check')}</span><b>تقبّل الله منك</b><p>عدتَ إلى مصحفي بعد التبرع عبر إحسان.<br>إيصال التبرع يصلك من إحسان مباشرة.</p><button class="ehsan-thanks-main">متابعة إلى مصحفي</button><button class="ehsan-thanks-again">تبرّع مرة أخرى</button></div>`
    : `<div class="ehsan-thanks-sheet"><img class="ehsan-thanks-logo" src="images/mushafi-official-icon.png" alt=""><b>أهلًا بعودتك إلى مصحفي</b><p>إذا أتممت تبرعك، فإيصاله يصلك من إحسان مباشرة.</p><button class="ehsan-thanks-main">متابعة إلى مصحفي</button><button class="ehsan-thanks-again">العودة إلى إحسان</button></div>`;
  const close = () => box.remove();
  box.addEventListener('click', e => { if (e.target === box) close() });
  box.querySelector('.ehsan-thanks-main').onclick = close;
  box.querySelector('.ehsan-thanks-again').onclick = () => { close(); ehsanDonate() };
  document.body.append(box); uiLocalize?.(box); box.querySelector('.ehsan-thanks-main').focus();
}
// «تحديد الموقع» on Home asks for the location straight away, then shows prayer times.
function hlLocate() { try { requestAutomaticLocationPermission() } catch (e) {} prayerHome() }
function hlWidgets() { if (window.AndroidReader?.openWidgets) AndroidReader.openWidgets(); else showSmallNotice('أضف ويدجت مصحفي من الشاشة الرئيسية لجهازك') }

function hlRefresh() {
  if (view !== 'home' || document.hidden) return;
  const data = readPrayerData(), sky = app.querySelector('.hl-sky-slot'), times = app.querySelector('.hl-times-slot');
  const signature = Math.floor(Date.now() / 30000) + '|' + JSON.stringify(data?.settings?.city || '') + '|' + (data?.days?.[0]?.fajr || 0);
  if (!sky || sky.dataset.sig === signature) return;
  sky.dataset.sig = signature;
  hlPatchSky(sky, hlSkyMarkup(data));
  if (times) times.innerHTML = hlTimesMarkup(data);
  uiLocalize?.(sky); if (times) uiLocalize?.(times);
  hlLift(); hlAnimate(sky)
}
/* Update the sky in place: only the parts whose content changed are redrawn. The weather layer and the stars are never
   taken out and put back while the weather is the same (that restarts their animations: clouds jumped back), and the
   countdown's own text is left to hlTick. */
function hlPatchSky(slot, html) {
  const box = document.createElement('div'); box.innerHTML = html;
  const old = slot.querySelector(':scope > .hl-sky'), next = box.firstElementChild;
  // compare without what changes on its own: drift offsets, the ticking countdown, the words' play state and the Ayah Finder button added later
  const norm = el => { const c = el.cloneNode(true); c.querySelectorAll('.af-entry-wrap').forEach(n => n.remove()); c.querySelectorAll('.hl-count').forEach(n => { n.textContent = '' });
    [c, ...c.querySelectorAll('.hl-words')].forEach(n => n.classList?.remove('hl-play', 'hl-wait')); return c.outerHTML.replace(/--d:[^;"]*/g, '') };
  const same = (a, b) => norm(a) === norm(b);
  if (!old || !next || old.children.length !== next.children.length || [...old.children].some((c, i) => c.tagName !== next.children[i].tagName || (c.getAttribute('class') || '').split(' ')[0] !== (next.children[i].getAttribute('class') || '').split(' ')[0])) { slot.replaceChildren(...box.childNodes); return }
  for (const a of [...next.attributes]) if (a.name !== 'style' && old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
  [...next.children].forEach((n, i) => { const o = old.children[i]; if (!same(o, n)) o.replaceWith(n.cloneNode(true)) });
}
// The sky runs up behind the header and the status bar, so the top of Home is one scene.
function hlLift() {
  const slot = app.querySelector('.hl-sky-slot'); if (!slot || view !== 'home') { document.body.classList.remove('hl-sky-on'); return }
  hlBleed();
  slot.style.marginTop = '0px';
  // On tablets the page is zoomed: convert screen pixels back into the slot's own CSS pixels.
  const rect = slot.getBoundingClientRect(), zoom = slot.offsetWidth ? rect.width / slot.offsetWidth : 1;
  const top = (rect.top + scrollY) / (zoom > 0.5 && zoom < 3 ? zoom : 1);
  slot.style.setProperty('--hl-lift', top + 'px');
  slot.style.marginTop = -top + 'px';
  const phase = slot.querySelector('.hl-sky')?.classList;
  const wet = ['wx-lightrain', 'wx-rain', 'wx-heavyrain', 'wx-thunder', 'wx-snow'].some(k => phase?.contains(k));
  document.body.dataset.hlSky = wet ? 'night' : ['night', 'dawn', 'dusk', 'afternoon'].find(k => phase?.contains(k)) || 'day';
  document.body.classList.add('hl-sky-on'); hlDuskApply(slot); hlStatusInk()
}
// The phone's clock and icons sit on the sky: light over a dark sky, as in the app's theme everywhere else (below the
// sky, on another screen, or under a sheet that covers the top).
let hlInk = false;
function hlStatusInk() {
  const sky = view === 'home' && document.body.classList.contains('hl-sky-on') && /night|dawn|dusk/.test(document.body.dataset.hlSky) && app.querySelector('.hl-sky');
  const light = !!sky && sky.getBoundingClientRect().bottom > 180 && !!document.elementFromPoint(innerWidth / 2, 4)?.closest('.hl-sky-slot,.app-header');
  if (light !== hlInk) { hlInk = light; window.AndroidReader?.setStatusInk?.(light) }
}
addEventListener('scroll', hlStatusInk, { passive: true });

/* Full-bleed sky measured in real screen pixels: viewport units inside the zoomed tablet
   layout can resolve differently in WKWebView after navigating, so the sky is sized from the
   actual viewport and re-checked on resize, rotation, return and scroll. */
function hlBleed() {
  const sky = app.querySelector('.hl-sky'); if (!sky || !sky.offsetWidth || view !== 'home') return;
  const vw = document.documentElement.clientWidth, set = (p, v) => sky.style.setProperty(p, v, 'important');
  sky.style.removeProperty('left');
  // k: screen px -> the sky's own px; own: getBoundingClientRect px -> own px. Both are 1 / zoom, except on WebView
  // before 128, whose rects come out already unzoomed (the ratio reads 1 under a real zoom): there the zoom is read from
  // the elements themselves (the root's own value is the device scale there, so it is left out) and rects count as own px.
  let r = sky.getBoundingClientRect(), k = sky.offsetWidth / r.width || 1, own = k;
  if (Math.abs(k - 1) < 0.01) { let z = 1; for (let a = sky; a && a !== document.documentElement; a = a.parentElement) z *= parseFloat(getComputedStyle(a).zoom) || 1; if (Math.abs(z - 1) > 0.01) { k = 1 / z; own = 1 } }
  const w = vw * k, P = sky.parentElement.getBoundingClientRect().width * own, m = (P - w) / 2, pad = Math.max(20, (w - 860) / 2);
  set('width', w + 'px'); set('max-width', 'none'); set('margin-left', m + 'px'); set('margin-right', m + 'px'); set('padding-left', pad + 'px'); set('padding-right', pad + 'px');
  r = sky.getBoundingClientRect(); if (Math.abs(r.left) > 0.5) set('left', (-r.left * own) + 'px');
}
let hlBleedQ = 0;
function hlBleedCheck() {
  if (hlBleedQ) return; hlBleedQ = requestAnimationFrame(() => { hlBleedQ = 0;
    const sky = app.querySelector('.hl-sky'); if (!sky || view !== 'home') return;
    const r = sky.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    if (Math.abs(r.left) > 1 || Math.abs(r.width - vw) > 1) hlBleed();
  });
}
addEventListener('scroll', hlBleedCheck, { passive: true });
addEventListener('orientationchange', () => setTimeout(hlBleed, 250));
addEventListener('pageshow', () => setTimeout(hlBleed, 50));
if (window.visualViewport) visualViewport.addEventListener('resize', hlBleedCheck);
let hlTickTimer = null;
function hlStart() {
  clearInterval(hlTimer); hlTimer = setInterval(hlRefresh, 15000);
  // the countdown ticks on the second boundary
  clearTimeout(hlTickTimer); clearInterval(hlTickTimer);
  hlTickTimer = setTimeout(() => { hlTick(); hlTickTimer = setInterval(hlTick, 1000) }, 1000 - Date.now() % 1000);
}

const hlPreviousEnter = enterSection;
enterSection = function (...args) { document.body.classList.remove('hl-sky-on'); hlStatusInk(); return hlPreviousEnter.apply(this, args) };
addEventListener('resize', () => { if (view === 'home') hlLift() });
const hlPreviousHome = home;
home = function (...args) { const r = hlPreviousHome.apply(this, args); try { homeLayout() } catch (e) { console.error(e) } return r };
if (typeof renderHomeWeather === 'function') {
  const hlPreviousWeather = renderHomeWeather;
  renderHomeWeather = function (...args) { const r = hlPreviousWeather.apply(this, args); const sky = app.querySelector('.hl-sky-slot'); if (sky) { sky.dataset.sig = ''; hlRefresh() } return r };
}
const hlPreviousPrayerChange = window.onPrayerNativeChanged;
window.onPrayerNativeChanged = function (...args) { const r = typeof hlPreviousPrayerChange === 'function' ? hlPreviousPrayerChange.apply(this, args) : undefined; const sky = app.querySelector('.hl-sky-slot'); if (sky) { sky.dataset.sig = ''; hlRefresh() } return r };
document.addEventListener('visibilitychange', () => { const sky = app.querySelector('.hl-sky-slot'); if (sky && !document.hidden) { sky.dataset.sig = ''; hlRefresh() } });

/* After a long time in the background the app reopens on Home (native shells call this). */
window.onMushafiResumeHome = function () {
  if (document.documentElement.classList.contains('welcome-pending')) return;
  try { if (document.querySelector('.feature-sheet')) closeFeatureSheet() } catch (e) {}
  try { if (typeof closeHomeRecitation === 'function' && document.querySelector('.home-recitation-overlay')) closeHomeRecitation(false) } catch (e) {}
  document.querySelectorAll('.sheet-overlay,.feature-sheet,.verse-toolbar').forEach(n => n.remove());
  try { home() } catch (e) {}
  try { window.scrollTo(0, 0) } catch (e) {}
};
// The sky must always reach the very top edge. Layout can still shift after Home is drawn
// (system insets, fonts, the opening screen fading), so for a few seconds watch the sky's
// top and lift it again the moment a gap appears — no waiting for a later event.
var hlWatchUntil = 0, hlWatchQ = 0;
function hlLiftWatch(ms = 3000) {
  hlWatchUntil = Math.max(hlWatchUntil, performance.now() + ms); if (hlWatchQ) return;
  const step = () => {
    hlWatchQ = 0; if (view !== 'home' || performance.now() > hlWatchUntil) return;
    const slot = app.querySelector('.hl-sky-slot');
    if (slot && Math.abs(slot.getBoundingClientRect().top + scrollY) > 0.5) hlLift();
    hlWatchQ = requestAnimationFrame(step);
  };
  hlWatchQ = requestAnimationFrame(step);
}
addEventListener('load', () => hlLiftWatch());
document.fonts?.ready?.then(() => { if (view === 'home') hlLiftWatch() });
document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'home') hlLiftWatch(1500) });
{ const hlPrevLaunch = window.onMushafiLaunchDone; window.onMushafiLaunchDone = function (...a) { const r = hlPrevLaunch?.apply(this, a); hlLiftWatch(2000); return r } }
// When the system insets arrive after Home is drawn, run the sky up behind the status bar again.
if (typeof window.onMushafiWindowInsets === 'function') {
  const hlPreviousInsets = window.onMushafiWindowInsets;
  window.onMushafiWindowInsets = function (...args) { const r = hlPreviousInsets.apply(this, args); try { if (view === 'home') hlLift() } catch (e) {} return r };
}
// One shared gold gradient for line icons on glass (Home shortcuts, Adhkar, Duas, Player): drawn in gold like the feature icons.
(function hxGoldDefs() {
  const add = () => { if (document.getElementById('hxGoldU')) return; document.body.insertAdjacentHTML('afterbegin', '<svg class="hx-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs><linearGradient id="hxGoldU" gradientUnits="userSpaceOnUse" x1="4" y1="2" x2="15" y2="23"><stop offset="0" class="hx-u1"/><stop offset="1" class="hx-u2"/></linearGradient></defs></svg>') };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
// Drawn gold icons for the rest of the app (Home shortcuts, Adhkar and Duas categories, Player tools, radios).
// hxSvg(key) gives the drawing alone, to sit inside an existing glass tile; '' when there is no drawing.
const HX_DRAW = {
  clock: `<rect x="19.5" y="4" width="5" height="3.4" rx="1.2" fill="$G"/><circle cx="22" cy="23" r="15" fill="$G"/><circle cx="22" cy="23" r="11.6" fill="#fff" fill-opacity=".86"/>
    <path class="hx-ln" d="M22 13.4v1.6M22 31v1.6M12.4 23H14M30 23h1.6" stroke-width="1.5" stroke-linecap="round"/><path class="hx-ln" d="M22 16.5V23l4.6 2.8" fill="none" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="22" cy="23" r="1.7" class="hx-rb"/>`,
  compass: `<circle cx="22" cy="22" r="16" fill="$G"/><circle cx="22" cy="22" r="12.4" fill="#fff" fill-opacity=".86"/><path class="hx-ln" d="M22 11.4v1.8M22 30.8v1.8M11.4 22h1.8M30.8 22h1.8" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M22 12.5l3.6 9.5h-7.2z" class="hx-rb"/><path d="M18.4 22h7.2L22 31.5z" fill="$G"/><circle cx="22" cy="22" r="1.9" fill="#fff"/><rect x="19.6" y="2.6" width="4.8" height="4.8" rx=".8" class="hx-k2"/><path d="M19.6 4.3h4.8" stroke="$G" stroke-width="1"/>`,
  sun: `<path d="M22 4.5v4.5M22 35v4.5M4.5 22H9M35 22h4.5M9.6 9.6l3.2 3.2M31.2 31.2l3.2 3.2M34.4 9.6l-3.2 3.2M12.8 31.2l-3.2 3.2" stroke="$G" stroke-width="2.6" stroke-linecap="round"/><circle cx="22" cy="22" r="9" fill="$G"/><path d="M16.8 20a5.6 5.6 0 0 1 3.6-3.8" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"/>`,
  moon: `<path d="M27 7.5a14 14 0 1 0 9.5 22.8A11.5 11.5 0 0 1 27 7.5z" fill="$G"/><path d="M14.6 16.6a10 10 0 0 1 5-5.4" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="1.4" stroke-linecap="round"/>
    <path class="hx-star" d="M32 12.4l1.1 2.4 2.5.3-1.9 1.7.5 2.6-2.2-1.3-2.2 1.3.5-2.6-1.9-1.7 2.5-.3z" fill="$G"/><path class="hx-star" d="M37.5 22l.6 1.3 1.4.6-1.4.6-.6 1.3-.6-1.3-1.4-.6 1.4-.6z" fill="$G"/>`,
  mosque: `<path d="M12.5 34V24.5a9.5 9.5 0 0 1 19 0V34z" fill="$G"/><path class="hx-ln" d="M7.5 34V18.5M36.5 34V18.5M5.5 34h33" stroke-width="2" stroke-linecap="round"/><path class="hx-ln" d="M6 18.5h3M35 18.5h3" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M19.5 34v-5a2.5 2.5 0 0 1 5 0v5z" fill="#fff" fill-opacity=".8"/><path d="M22 15v-3.4" class="hx-ln" stroke-width="1.5"/><path d="M22.9 6.6a2.4 2.4 0 1 0 .9 4.2 2 2 0 1 1-.9-4.2z" fill="$G"/>`,
  bed: `<rect x="5" y="13" width="4.6" height="24" rx="2" fill="$G"/><rect x="5" y="24" width="34" height="8" rx="2.6" fill="$G"/><rect x="11.5" y="18.5" width="9" height="5.5" rx="2.6" fill="#fff" fill-opacity=".85"/>
    <path d="M22 18.5h12.5a4.5 4.5 0 0 1 4.5 4.5v1H22z" class="hx-k4"/><path class="hx-ln" d="M36.5 32v5" stroke-width="2.4" stroke-linecap="round"/><path class="hx-star" d="M32.6 5.6a3.6 3.6 0 1 0 3.4 4.9 2.9 2.9 0 1 1-3.4-4.9z" fill="$G"/>`,
  house: `<path d="M7 20L22 8l15 12v16.5a1.5 1.5 0 0 1-1.5 1.5h-27A1.5 1.5 0 0 1 7 36.5z" fill="$G"/><path d="M18.5 38v-8a3.5 3.5 0 0 1 7 0v8z" fill="#fff" fill-opacity=".75"/><path class="hx-ln" d="M4.5 21L22 7l17.5 14" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="11" y="22" width="5" height="5" rx="1" fill="#fff" fill-opacity=".7"/>`,
  drop: `<path d="M21 6c5.5 7.4 11 13.4 11 19.8a11 11 0 0 1-22 0C10 19.4 15.5 13.4 21 6z" fill="$G"/><path d="M15 26a6 6 0 0 0 4 5.6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.7" stroke-linecap="round"/><path d="M35 8c1.7 2.1 3.2 3.9 3.2 5.7a3.2 3.2 0 0 1-6.4 0c0-1.8 1.5-3.6 3.2-5.7z" fill="$G" opacity=".75"/>`,
  cup: `<path class="hx-ln" d="M15 5.5c-1.5 2 1.5 3.5 0 5.5M20.5 4.5c-1.5 2 1.5 3.5 0 5.5M26 5.5c-1.5 2 1.5 3.5 0 5.5" fill="none" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><path d="M8.5 15h22v10a9 9 0 0 1-9 9h-4a9 9 0 0 1-9-9z" fill="$G"/>
    <path class="hx-ln" d="M30.5 17.5H33a4 4 0 0 1 0 8h-2.5" fill="none" stroke-width="2.3"/><path class="hx-ln" d="M5.5 38h28" stroke-width="2.3" stroke-linecap="round"/><path d="M12.5 19v5a6 6 0 0 0 3 5" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"/>`,
  shirt: `<path d="M16 6l-9 5-3 9 6 2.5V38.5h24V22.5l6-2.5-3-9-9-5c-.8 2.6-3.2 4-6 4s-5.2-1.4-6-4z" fill="$G"/><path d="M22 10v13" stroke="#fff" stroke-opacity=".75" stroke-width="1.4"/><circle cx="22" cy="15" r="1.1" fill="#fff"/><circle cx="22" cy="19.5" r="1.1" fill="#fff"/><path d="M11 13l-2 6" stroke="#fff" stroke-opacity=".55" stroke-width="1.3" stroke-linecap="round"/>`,
  adhan: `<path class="hx-ln" d="M33.5 18a6 6 0 0 1 0 8M37 15a11 11 0 0 1 0 14M10.5 18a6 6 0 0 0 0 8M7 15a11 11 0 0 0 0 14" fill="none" stroke-width="1.8" stroke-linecap="round" opacity=".8"/><path d="M17 39V18.5h10V39z" fill="$G"/><rect x="14.5" y="15.5" width="15" height="3.4" rx="1.2" class="hx-k4"/>
    <path d="M18.5 15.5v-3a3.5 3.5 0 0 1 7 0v3z" fill="$G"/><path class="hx-ln" d="M22 9V5.5" stroke-width="1.5"/><path d="M20 39v-5a2 2 0 0 1 4 0v5z" fill="#fff" fill-opacity=".8"/><path d="M20 23h4M20 27h4" stroke="#fff" stroke-opacity=".6" stroke-width="1.3"/>`,
  rain: `<path d="M13 27a7 7 0 0 1-.6-14 9.5 9.5 0 0 1 18.3 2.2A6 6 0 0 1 31 27z" fill="$G"/><path d="M14 17.5a4 4 0 0 1 3.4-2.6" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"/>
    <path class="hx-ln" d="M15 31.5l-1.8 4.5M22 31.5l-1.8 4.5M29 31.5l-1.8 4.5" stroke-width="2.2" stroke-linecap="round"/>`,
  chat: `<path d="M35 16h.5a3.5 3.5 0 0 1 3.5 3.5v9a3.5 3.5 0 0 1-3.5 3.5H35v4.5L29.5 32H22" class="hx-k4"/><path d="M8.5 8h21a3.5 3.5 0 0 1 3.5 3.5v12a3.5 3.5 0 0 1-3.5 3.5H17l-6.5 5.5V27h-2A3.5 3.5 0 0 1 5 23.5v-12A3.5 3.5 0 0 1 8.5 8z" fill="$G"/>
    <circle cx="13" cy="17.5" r="1.9" fill="#fff"/><circle cx="19" cy="17.5" r="1.9" fill="#fff"/><circle cx="25" cy="17.5" r="1.9" fill="#fff"/>`,
  scroll: `<rect x="11.5" y="8" width="21" height="28" fill="$G"/><rect x="8.5" y="5" width="27" height="6" rx="3" class="hx-k4"/><rect x="8.5" y="33" width="27" height="6" rx="3" class="hx-k4"/><path d="M15.5 16h13M15.5 20.5h13M15.5 25h13M15.5 29.5h8" stroke="#fff" stroke-opacity=".8" stroke-width="1.4" stroke-linecap="round"/>`,
  news: `<rect x="10.5" y="10.5" width="23" height="23" rx="2.6" fill="$G"/><rect x="10.5" y="10.5" width="23" height="23" rx="2.6" transform="rotate(45 22 22)" fill="$G"/><path d="M22 14.6l1.9 5.5 5.5 1.9-5.5 1.9-1.9 5.5-1.9-5.5-5.5-1.9 5.5-1.9z" fill="#fff" fill-opacity=".92"/>`,
  star: `<path d="M22 4.5l5.1 10.5 11.4 1.6-8.3 8 2 11.4L22 30.6l-10.2 5.4 2-11.4-8.3-8 11.4-1.6z" fill="$G"/><path d="M18.4 14.8l2.5-5.2" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"/><path class="hx-star" d="M36.5 30l.7 1.5 1.5.7-1.5.7-.7 1.5-.7-1.5-1.5-.7 1.5-.7z" fill="$G"/>`,
  heart: `<path d="M22 37s-15-8.6-15-19.2A8.3 8.3 0 0 1 22 13a8.3 8.3 0 0 1 15 4.8C37 28.4 22 37 22 37z" fill="$G"/><path d="M11.4 18.3a4.6 4.6 0 0 1 4.1-4.1" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/><path class="hx-star" d="M36 5.5l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z" fill="$G"/>`,
  fav: `<path d="M22 37s-15-8.6-15-19.2A8.3 8.3 0 0 1 22 13a8.3 8.3 0 0 1 15 4.8C37 28.4 22 37 22 37z" fill="$G"/><path d="M22 18.2l1.5 3.1 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4-2.5-2.4 3.4-.5z" fill="#fff" fill-opacity=".92"/>`,
  cloudSun: `<g class="hx-ln" stroke-width="1.7" stroke-linecap="round"><path d="M29 4.5v2.6M38.5 14H36M35.7 7.3l-1.8 1.8M22.3 7.3l1.8 1.8"/></g><circle cx="29" cy="14" r="6.3" fill="$G"/>
    <path d="M12 35a7 7 0 0 1-.5-14 9 9 0 0 1 17.2 2A6 6 0 0 1 29 35z" fill="#fffaf0" fill-opacity=".95" class="hx-cl"/><path d="M12 35a7 7 0 0 1-.5-14 9 9 0 0 1 17.2 2A6 6 0 0 1 29 35z" fill="none" class="hx-ln" stroke-width="1.7"/>`,
  sprout: `<path class="hx-ln" d="M22 38V19" stroke-width="2.4" stroke-linecap="round"/><path d="M22 23c-1-6.5-6-10-13-10 0 7 5 11 13 10z" fill="$G"/><path d="M22 19c.6-6 5-10 12-10.5.4 7-4.5 11-12 10.5z" fill="$G"/>
    <path d="M12.5 16.5c3 1.6 5.4 3.6 7.6 5.6M31 11.5c-2.6 1.6-4.8 3.6-6.8 5.8" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.3" stroke-linecap="round"/><path class="hx-ln" d="M10 38.5h24" stroke-width="2.3" stroke-linecap="round"/>`,
  people: `<circle cx="14.5" cy="12" r="5" fill="$G"/><circle cx="29.5" cy="12" r="5" fill="$G"/><path d="M5.5 34a9 9 0 0 1 18 0z" fill="$G"/><path d="M20.5 34a9 9 0 0 1 18 0z" fill="$G"/>
    <circle cx="22" cy="25" r="3.6" class="hx-k4"/><path d="M15.5 39a6.5 6.5 0 0 1 13 0z" class="hx-k4"/>`,
  pulse: `<path d="M22 37s-15-8.6-15-19.2A8.3 8.3 0 0 1 22 13a8.3 8.3 0 0 1 15 4.8C37 28.4 22 37 22 37z" fill="$G"/><path d="M8.5 22h7.5l2.5-4.5 4 9 2.5-4.5h10.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  download: `<path class="hx-ln" d="M7 27v6a3 3 0 0 0 3 3h24a3 3 0 0 0 3-3v-6" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 5.5h8v12h6L22 29 12 17.5h6z" fill="$G"/><path d="M20.5 8v8" stroke="#fff" stroke-opacity=".65" stroke-width="1.4" stroke-linecap="round"/>`,
  repeat: `<path class="hx-ln" d="M9 20a9 9 0 0 1 9-9h12M35 24a9 9 0 0 1-9 9H14" fill="none" stroke-width="2.8" stroke-linecap="round"/><path d="M28 5l7 6-7 6z" fill="$G"/><path d="M16 27l-7 6 7 6z" fill="$G"/>
    <path d="M22 16.5l1.6 3.6 3.9.4-2.9 2.6.8 3.9-3.4-2-3.4 2 .8-3.9-2.9-2.6 3.9-.4z" fill="$G"/>`,
  radio: `<path class="hx-ln" d="M12 14.5L31 6" stroke-width="2" stroke-linecap="round"/><rect x="5" y="14" width="34" height="23" rx="5" fill="$G"/><circle cx="28.5" cy="25.5" r="6.2" fill="#fff" fill-opacity=".86"/><circle cx="28.5" cy="25.5" r="2.5" class="hx-rb"/>
    <path d="M10.5 21h9M10.5 25.5h9M10.5 30h6" stroke="#fff" stroke-opacity=".85" stroke-width="1.6" stroke-linecap="round"/>`
};
const HX_ALIAS = {home: 'house', speaker: 'adhan', pillars: 'kaaba', playlist: 'book', mushafOpen: 'book', moonStar: 'moon', sunrise: 'fajr'};
// Adhkar and Duas categories by id
const HX_CAT = {prayer: 'mosque', sleep: 'bed', home: 'house', daily: 'house', purity: 'drop', food: 'cup', clothes: 'shirt', adhan: 'adhan', weather: 'rain', manners: 'chat', tasbih: 'beads', travel: 'plane',
  quran: 'book', sunnah: 'scroll', prophets: 'star', tawba: 'heart', hamm: 'cloudSun', rizq: 'sprout', family: 'people', shifa: 'pulse', witr: 'moon', hajj: 'kaaba', favorites: 'fav', morning: 'sun', evening: 'moon'};
function hxDrawn(key) {
  key = HX_ALIAS[key] || key;
  try {
    if (key === 'book') return hxMushafArt();
    if (key === 'kaaba') return hxKaabaArt();
    if (key === 'trophy') return hxCupArt();
    if (key === 'bookmark') return hxBookmarkArt();
    if (key === 'plane') return hxPlaneArt();
    if (key === 'fajr') return hxFajrArt();
    if (key === 'beads') return hxSebhaArt(0).replace(/<b class="hx-count[^>]*>0<\/b>/, '');
  } catch (e) { return '' }
  return HX_DRAW[key] ? hxArt('hx-d-' + key, HX_DRAW[key]) : '';
}
function hxSvg(key) { const m = hxDrawn(key).match(/<svg[\s\S]*<\/svg>/); return m ? m[0].replace('<svg ', '<svg class="hx-dsvg" ') : '' }
function hxCatSvg(id, fallback) { return hxSvg(HX_CAT[id] || fallback) }
// the Home shortcuts draw their icons too
{ const hlCapPlain = hlCap; hlCap = function (icon, label, action) { const s = hxSvg(icon); return s ? `<button class="hx-ci hx-ci-d" onclick="${action}"><i>${s}</i><span>${label}</span></button>` : hlCapPlain(icon, label, action) } }
// Bottom bar: drawn gold icons in place of the line icons (the open tab in full gold, the others softer).
const HX_NAV = {
  home: `<path d="M7 20.5L22 8.5l15 12V36a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z" fill="$G"/><path d="M18.4 38v-8.4a3.6 3.6 0 0 1 7.2 0V38z" fill="#fff" fill-opacity=".85"/><path class="hx-ln" d="M4 22L22 7.5 40 22" fill="none" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  book: `<path d="M22 11c-4.4-3-9.6-3.6-15-2.4v24c5.4-1.2 10.6-.6 15 2.4 4.4-3 9.6-3.6 15-2.4v-24c-5.4-1.2-10.6-.6-15 2.4z" fill="$G"/><path d="M22 11v24" stroke="#fff" stroke-opacity=".8" stroke-width="1.8"/><path d="M11 15.5c2.6-.4 5.2 0 7.6 1.1M11 20.5c2.6-.4 5.2 0 7.6 1.1M33 15.5c-2.6-.4-5.2 0-7.6 1.1M33 20.5c-2.6-.4-5.2 0-7.6 1.1" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.6" stroke-linecap="round"/>`,
  heart: `<path d="M22 38s-16-9.2-16-20.5A8.8 8.8 0 0 1 22 12.4a8.8 8.8 0 0 1 16 5.1C38 28.8 22 38 22 38z" fill="$G"/><path d="M11.2 17.8a5 5 0 0 1 4.4-4.4" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>`,
  headphones: `<path class="hx-ln" d="M8 27v-5a14 14 0 0 1 28 0v5" fill="none" stroke-width="3" stroke-linecap="round"/><rect x="5.5" y="23.5" width="9" height="14" rx="3.6" fill="$G"/><rect x="29.5" y="23.5" width="9" height="14" rx="3.6" fill="$G"/><path d="M9 27v6M33 27v6" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/>`,
  grid: `<rect x="6" y="6" width="14" height="14" rx="4.2" fill="$G"/><rect x="24" y="6" width="14" height="14" rx="4.2" fill="$G"/><rect x="6" y="24" width="14" height="14" rx="4.2" fill="$G"/><rect x="24" y="24" width="14" height="14" rx="4.2" fill="$G" opacity=".55"/><path d="M31 27.6l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="#fff"/>`
};
function hxNavIcons() {
  const nav = document.querySelector('body>nav.glass-nav') || document.querySelector('body>nav'); if (!nav) return;
  nav.querySelectorAll(':scope>button>.ui-icon[data-icon]:not(.hx-nav-ic)').forEach(ic => {
    const body = HX_NAV[ic.dataset.icon]; if (!body) return;
    const m = hxArt('', body).match(/<svg[\s\S]*<\/svg>/); if (!m) return;
    ic.outerHTML = m[0].replace('<svg ', `<svg class="ui-icon hx-nav-ic" data-icon="${ic.dataset.icon}" aria-hidden="true" `);
  });
}
(function () {
  const go = () => { hxNavIcons(); const nav = document.querySelector('body>nav'); if (nav && !nav.dataset.hxNav) { nav.dataset.hxNav = '1'; new MutationObserver(() => hxNavIcons()).observe(nav, {childList: true, subtree: true}); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(go)); else setTimeout(go);
  addEventListener('load', go);
})();
// More: settings and about rows
Object.assign(HX_DRAW, {
  globe: `<circle cx="22" cy="22" r="16" fill="$G"/><path d="M6.5 22h31M22 6c-5 4.6-7.4 10-7.4 16s2.4 11.4 7.4 16M22 6c5 4.6 7.4 10 7.4 16S27 33.4 22 38M9 14.5h26M9 29.5h26" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.4"/>`,
  eye: `<path d="M3.5 22C8 14 14.5 10 22 10s14 4 18.5 12C36 30 29.5 34 22 34S8 30 3.5 22z" fill="$G"/><circle cx="22" cy="22" r="7.4" fill="#fff" fill-opacity=".9"/><circle cx="22" cy="22" r="3.8" class="hx-rb"/><circle cx="23.6" cy="20.4" r="1.2" fill="#fff"/>`,
  lock: `<path class="hx-ln" d="M14 19v-4.5a8 8 0 0 1 16 0V19" fill="none" stroke-width="3" stroke-linecap="round"/><rect x="8.5" y="18" width="27" height="20" rx="5" fill="$G"/><circle cx="22" cy="26.5" r="2.8" fill="#fff"/><path d="M22 28v4.4" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`,
  grid: `<rect x="6" y="6" width="14" height="14" rx="4.2" fill="$G"/><rect x="24" y="6" width="14" height="14" rx="4.2" fill="$G"/><rect x="6" y="24" width="14" height="14" rx="4.2" fill="$G"/><rect x="24" y="24" width="14" height="14" rx="4.2" fill="$G" opacity=".55"/><path d="M31 27.6l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="#fff"/>`,
  info: `<circle cx="22" cy="22" r="16" fill="$G"/><circle cx="22" cy="14.5" r="2.3" fill="#fff"/><path d="M22 20.5v11" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><path d="M11.5 15a12 12 0 0 1 5-5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.5" stroke-linecap="round"/>`,
  letter: `<rect x="5" y="10" width="34" height="24" rx="4" fill="$G"/><path d="M6.5 12.5L22 24l15.5-11.5" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2" stroke-linejoin="round"/><path class="hx-star" d="M36 4l.8 1.8 1.8.8-1.8.8L36 9.2l-.8-1.8-1.8-.8 1.8-.8z" fill="$G"/>`,
  feedback: `<path d="M8.5 7h21a3.5 3.5 0 0 1 3.5 3.5v14a3.5 3.5 0 0 1-3.5 3.5H17l-6.5 6v-6h-2A3.5 3.5 0 0 1 5 24.5v-14A3.5 3.5 0 0 1 8.5 7z" fill="$G"/><path d="M11 14h16M11 19h11" stroke="#fff" stroke-opacity=".85" stroke-width="1.8" stroke-linecap="round"/><path d="M28.5 25.5l7.6-7.6a2 2 0 0 1 2.9 2.9L31.4 28.4 27.5 29.5z" class="hx-k4"/>`
});
// Inner pages: privacy, weather source, developer, reading settings, ward, challenge
Object.assign(HX_DRAW, {
  pin: `<path d="M22 39s-12-11.6-12-21a12 12 0 0 1 24 0c0 9.4-12 21-12 21z" fill="$G"/><circle cx="22" cy="18" r="4.8" fill="#fff" fill-opacity=".9"/><path d="M14.4 14a8.4 8.4 0 0 1 4-4.4" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.5" stroke-linecap="round"/>`,
  mic: `<rect x="15" y="4.5" width="14" height="22" rx="7" fill="$G"/><path d="M19 10.5v9" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/><path class="hx-ln" d="M10 20.5a12 12 0 0 0 24 0M22 32.5V38M16 38.5h12" fill="none" stroke-width="2.6" stroke-linecap="round"/>`,
  steps: `<path d="M10.5 6c3.6-.3 6 3 6 8 0 3.8-1.3 6.4-1.6 8.6-.3 2-5.8 2.2-6.6 0C7.6 20 6 17.4 6 13.6 6 9 7.4 6.2 10.5 6z" fill="$G"/><rect x="8.3" y="25.2" width="7.6" height="6" rx="3" fill="$G"/><path d="M33.5 12.5c-3.6-.3-6 3-6 8 0 3.8 1.3 6.4 1.6 8.6.3 2 5.8 2.2 6.6 0 .7-2.1 2.3-4.7 2.3-8.5 0-4.6-1.4-7.4-4.5-8.1z" fill="$G"/><rect x="28.1" y="31.7" width="7.6" height="6" rx="3" fill="$G"/>`,
  bell: `<path d="M22 6.5a3 3 0 0 1 3 3v.6a11 11 0 0 1 8 10.6v6.8l3.4 4.2a1.4 1.4 0 0 1-1.1 2.3H8.7a1.4 1.4 0 0 1-1.1-2.3L11 27.5v-6.8a11 11 0 0 1 8-10.6v-.6a3 3 0 0 1 3-3z" fill="$G"/><path d="M17.5 38a4.6 4.6 0 0 0 9 0z" class="hx-rb"/><path d="M15 20.5a7.6 7.6 0 0 1 3.6-5.8" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"/>`,
  shield: `<path d="M22 4.5L8 10v11c0 9.6 6 16.6 14 19.5 8-2.9 14-9.9 14-19.5V10z" fill="$G"/><path d="M22 9.4l-9.4 3.8v7.6c0 6.8 4 12 9.4 14.4" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.4"/><path d="M15.8 22.4l4.4 4.4 8.2-8.6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  cloud: `<path d="M13 34a8 8 0 0 1-1.2-15.9A10.5 10.5 0 0 1 32 15.6 9.3 9.3 0 0 1 31.5 34z" fill="$G"/><path d="M14.5 23.5a4.6 4.6 0 0 1 3.6-3.6" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/>`,
  phone: `<rect x="11.5" y="4" width="21" height="36" rx="5" fill="$G"/><rect x="14.5" y="8.5" width="15" height="24" rx="2" fill="#fff" fill-opacity=".86"/><rect x="18.5" y="35" width="7" height="2" rx="1" fill="#fff"/><path class="hx-ln" d="M17.5 14h9M17.5 18.5h9M17.5 23h6" stroke-width="1.6" stroke-linecap="round"/>`,
  bulb: `<path d="M22 4.5a12.5 12.5 0 0 0-7.4 22.6c1.3 1 2 2.4 2 4v.9h10.8v-.9c0-1.6.7-3 2-4A12.5 12.5 0 0 0 22 4.5z" fill="$G"/><rect x="16.6" y="33.5" width="10.8" height="3" rx="1.5" class="hx-rb"/><rect x="18.2" y="37.6" width="7.6" height="2.6" rx="1.3" class="hx-rb"/><path d="M14.4 15.4a8 8 0 0 1 4.4-5.2" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>`,
  bug: `<path class="hx-ln" d="M15 12l-4-4M29 12l4-4M10 22H5.5M38.5 22H34M10.5 31l-4.5 3.5M33.5 31l4.5 3.5" fill="none" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="22" cy="25" rx="11" ry="13" fill="$G"/><path d="M15 13.5a7 7 0 0 1 14 0z" class="hx-rb"/><path d="M22 15v22" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/>`,
  gear: `<path d="M19.4 4.5h5.2l.9 4.4 3.3 1.4 3.8-2.5 3.7 3.7-2.5 3.8 1.4 3.3 4.4.9v5.2l-4.4.9-1.4 3.3 2.5 3.8-3.7 3.7-3.8-2.5-3.3 1.4-.9 4.4h-5.2l-.9-4.4-3.3-1.4-3.8 2.5-3.7-3.7 2.5-3.8-1.4-3.3-4.4-.9v-5.2l4.4-.9 1.4-3.3-2.5-3.8 3.7-3.7 3.8 2.5 3.3-1.4z" fill="$G"/><circle cx="22" cy="22" r="6" fill="#fff" fill-opacity=".9"/>`,
  vib: `<rect x="13.5" y="5" width="17" height="34" rx="4.5" fill="$G"/><rect x="16.5" y="9" width="11" height="22" rx="1.6" fill="#fff" fill-opacity=".86"/><path class="hx-ln" d="M8.5 15v14M4.5 18.5v7M35.5 15v14M39.5 18.5v7" stroke-width="2.4" stroke-linecap="round"/>`,
  follow: `<rect x="6" y="8" width="20" height="28" rx="3.6" fill="$G"/><path d="M10.5 15h11M10.5 20h11M10.5 25h7" stroke="#fff" stroke-opacity=".85" stroke-width="1.8" stroke-linecap="round"/><path class="hx-ln" d="M24 22h14M32 16l6 6-6 6" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  chart: `<rect x="7" y="22" width="7" height="14" rx="2.2" fill="$G" opacity=".7"/><rect x="18.5" y="13" width="7" height="23" rx="2.2" fill="$G"/><rect x="30" y="7" width="7" height="29" rx="2.2" fill="$G"/><path class="hx-ln" d="M5 39.5h34" stroke-width="2.4" stroke-linecap="round"/>`,
  sliders: `<path class="hx-ln" d="M6 12.5h32M6 22h32M6 31.5h32" stroke-width="2.6" stroke-linecap="round"/><circle cx="28" cy="12.5" r="5" fill="$G"/><circle cx="15" cy="22" r="5" fill="$G"/><circle cx="25" cy="31.5" r="5" fill="$G"/><circle cx="28" cy="12.5" r="1.8" fill="#fff"/><circle cx="15" cy="22" r="1.8" fill="#fff"/><circle cx="25" cy="31.5" r="1.8" fill="#fff"/>`
});
Object.assign(HX_ALIAS, {sync: 'repeat', mail: 'letter', settings: 'sliders'});
// Prayer icons for the times strip on Home
Object.assign(HX_DRAW, {
  p_fajr: `<path d="M6 30h32" stroke="$G" stroke-width="2.6" stroke-linecap="round"/><path d="M12 30a10 10 0 0 1 20 0z" fill="$G"/><path d="M22 9v5M10 14l3 3M34 14l-3 3" stroke="$G" stroke-width="2.4" stroke-linecap="round"/><path d="M14 35h16" stroke="$G" stroke-width="2.2" stroke-linecap="round" opacity=".6"/>`,
  p_dhuhr: `<circle cx="22" cy="22" r="8.5" fill="$G"/><path d="M22 5v5M22 34v5M5 22h5M34 22h5M10 10l3.4 3.4M30.6 30.6 34 34M34 10l-3.4 3.4M13.4 30.6 10 34" stroke="$G" stroke-width="2.4" stroke-linecap="round"/>`,
  p_asr: `<circle cx="17" cy="20" r="8" fill="$G"/><path d="M17 6v4M5 20H3M8 11l-2-2M26 11l2-2" stroke="$G" stroke-width="2.2" stroke-linecap="round"/><path d="M20 36h12a7 7 0 0 0 0-14 9 9 0 0 0-15 5 5 5 0 0 0 3 9z" fill="#fff" fill-opacity=".9" stroke="$G" stroke-width="1.6"/>`,
  p_maghrib: `<path d="M4 28h36" stroke="$G" stroke-width="2.6" stroke-linecap="round"/><path d="M11 28a11 11 0 0 1 22 0z" fill="$G"/><path d="M8 34h28M13 39h18" stroke="$G" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>`,
  p_isha: `<path d="M26 7a14 14 0 1 0 10 23A11.5 11.5 0 0 1 26 7z" fill="$G"/><path d="M33 11l1 2.2 2.3.3-1.7 1.6.4 2.4-2-1.2-2 1.2.4-2.4-1.7-1.6 2.3-.3z" fill="$G"/>`
});
// first Home render runs last, once every drawing table above is defined
if (view === 'home') homeLayout();

// «استديو مصحفي»: its card on Home; the studio itself is loaded when opened
function hxStudioArt() {
  return hxArt('hx-stu', `<rect x="8" y="11" width="28" height="22" rx="5" fill="$G"/><path d="M10.5 30l7.500-8 5 5 4-4 6.500 7" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/><circle cx="28.600" cy="17.400" r="2.300" fill="#fff" fill-opacity=".9"/><path class="hx-star" d="M36.500 5.500l.9 2.100 2.100.9-2.100.9-.9 2.100-.9-2.100-2.100-.9 2.100-.9z" fill="$G"/>`)
}
// another scene every day
function hxStudioCard() { const d = ['card', 'peak', 'sea', 'dunes', 'wave', 'mist', 'clouds'][new Date().getDay()]; return `<button class="hx-studio" id="hl-studio" onclick="openStudio()"><img src="studio/${d === 'card' ? 't/card' : 'm/' + d}.jpg" alt=""><span><span><b>استديو مصحفي</b><small>آية بصوت قارئك فوق أجمل المناظر</small></span><i>صمّم</i></span></button>` }
function openStudio() { return MushafiData.load('studioScenes').then(() => MushafiData.load('studioEngine')).then(() => MushafiData.load('studioMix')).then(() => MushafiData.load('studio')).then(() => window.studio.open()).catch(() => showSmallNotice('تعذر فتح الشاشة الآن')) }
