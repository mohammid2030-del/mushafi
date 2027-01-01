/* «الجديد في مصحفي»: after an update, one swipe through what changed, each card tried in place.
   Loaded only when it is about to be shown (MushafiData 'whatsNew'); app-cards.js decides when that is, and «المزيد» opens
   it again. For the next release: change WHATS_NEW in app-cards.js and the cards below.
   Trying is free: only «اختيار» of a muezzin changes a setting; city and language are shown, with the way to them in the settings. The reciters are heard here
   (Al-Fatihah alone) and nothing about them is kept: the Player stays as the person left it. */
(function () {
'use strict';
/* Mushafi icons: solid gold gradient (WN_G), thin gold line (wn-l), white detail, dark accent (wn-k).
   Every moving part carries a class wa-*, played by .wn-play on the tile (on entering the card, or on a tap). */
const WN_G = 'fill="url(#wnGold)"', wnStar = (x, y, c = '') => `<path class="wa-star ${c}" ${WN_G} d="M${x} ${y-3}l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>`;
const wnWave = (d, c) => `<path class="wn-l wa-wave ${c}" d="${d}"/>`;
const WN_ART = {
minaret:`<path ${WN_G} d="M18 37V20.4h8V37zM15.4 16.6h13.2L27 20.4H17zM18.4 16.6v-2.2a3.6 3.6 0 0 1 7.2 0v2.2z"/><path class="wn-l" d="M22 10.8V8.6M12.5 37h19"/><path ${WN_G} d="M22.8 3.6a2.3 2.3 0 1 0 1.2 3.9 1.9 1.9 0 1 1-1.2-3.9z"/><path fill="#fff" fill-opacity=".85" d="M20.4 30v-3a1.6 1.6 0 0 1 3.2 0v3z"/>${wnWave('M12.6 13.4a7 7 0 0 0 0 8.4','')}${wnWave('M31.4 13.4a7 7 0 0 1 0 8.4','')}${wnWave('M8.4 10.2a12.4 12.4 0 0 0 0 14.8','wn-d2')}${wnWave('M35.6 10.2a12.4 12.4 0 0 1 0 14.8','wn-d2')}`,
reciter:`<path class="wn-l" d="M9 26v-4a13 13 0 0 1 26 0v4" style="stroke-width:2.6"/><rect ${WN_G} x="6.6" y="23.4" width="7" height="12.4" rx="3.2"/><rect ${WN_G} x="30.4" y="23.4" width="7" height="12.4" rx="3.2"/><g ${WN_G}><rect class="wa-eq" x="16.6" y="21" width="2.8" height="12" rx="1.4"/><rect class="wa-eq wn-d1" x="20.6" y="17.6" width="2.8" height="18" rx="1.4"/><rect class="wa-eq wn-d2" x="24.6" y="22.4" width="2.8" height="9.6" rx="1.4"/></g>`,
friday:`<g class="wa-rise"><path ${WN_G} d="M12.5 35v-9.5a9.5 9.5 0 0 1 19 0V35z"/><path class="wn-l" d="M7.5 35V20M36.5 35V20M6 20h3M35 20h3M22 16v-3"/><path fill="#fff" fill-opacity=".82" d="M19.5 35v-5a2.5 2.5 0 0 1 5 0v5z"/></g><path class="wn-l" d="M4.5 35h35"/><path class="wa-moon" ${WN_G} d="M23.2 5.2a3.4 3.4 0 1 0 2 5.4 2.8 2.8 0 1 1-2-5.4z"/>${wnStar(34,11)}${wnStar(10.5,12,'wn-d2')}`,
pin:`<ellipse class="wn-l wa-ripple" cx="22" cy="36.6" rx="9" ry="3"/><ellipse class="wn-l wa-ripple wn-d2" cx="22" cy="36.6" rx="14" ry="4.4"/><g class="wa-drop"><path ${WN_G} d="M22 36.5C16 29.4 10.8 24 10.8 17.4a11.2 11.2 0 0 1 22.4 0c0 6.6-5.2 12-11.2 19.1z"/><circle cx="22" cy="17.4" r="7.4" fill="#fff" fill-opacity=".9"/><path class="wn-k" d="M17.8 21.4v-2.8a4.2 4.2 0 0 1 8.4 0v2.8zM21.6 11.6h.8v3h-.8z"/></g>`,
lang:`<g class="wa-tilt"><path ${WN_G} d="M8 7.5h17a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4H15.500l-5 4.6v-4.6H8a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4z"/><text x="16.5" y="19.6" fill="#fff" font-size="13" font-weight="700" text-anchor="middle">ع</text></g><g class="wa-tilt2"><path class="wn-k" d="M23 20.500h13a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-1.500v4l-4.6-4H23a4 4 0 0 1-4-4v-7a4 4 0 0 1 4-4z"/><text x="29.5" y="32" fill="#fff" font-size="10.5" font-weight="700" text-anchor="middle">A</text></g>`,
home:`<g class="wa-tilt"><rect ${WN_G} x="6" y="6" width="14" height="14" rx="4.2"/><path d="M13 10v6M10 13h6" stroke="#fff" stroke-width="2"/></g><rect class="wn-k" x="24" y="6" width="14" height="14" rx="4.2"/><rect class="wn-k" x="6" y="24" width="14" height="14" rx="4.2"/><g class="wa-tilt2"><rect ${WN_G} x="24" y="24" width="14" height="14" rx="4.2"/></g>`,
seal:`<g class="wa-spin"><rect ${WN_G} x="11" y="11" width="22" height="22" rx="2.6"/><rect ${WN_G} x="11" y="11" width="22" height="22" rx="2.6" transform="rotate(45 22 22)"/></g><circle cx="22" cy="22" r="9.4" fill="none" stroke="#fff" stroke-opacity=".5"/><path class="wa-draw" pathLength="1" d="M17.2 22.400l3.4 3.4 6.4-7" stroke="#fff" stroke-width="2.8"/>`,
drop:`<path class="wa-fall" ${WN_G} d="M22 7c5.6 7 9.6 11.6 9.6 17.200a9.6 9.6 0 0 1-19.2 0C12.4 18.6 16.4 14 22 7z"/><path d="M16.4 24.600a5.8 5.8 0 0 0 3.6 5" stroke="#fff" stroke-opacity=".8" stroke-width="1.7"/><path class="wa-fall wn-d1" ${WN_G} d="M8.5 11c1.9 2.4 3 3.8 3 5.400a3 3 0 0 1-6 0c0-1.6 1.1-3 3-5.400z"/><path class="wa-fall wn-d2" ${WN_G} d="M35.5 11c1.9 2.4 3 3.8 3 5.400a3 3 0 0 1-6 0c0-1.6 1.1-3 3-5.400z"/><path class="wn-l wa-ripple" d="M12 38.500q10 3 20 0"/>`,
oud:`<g class="wa-press"><rect class="wn-k" x="17.5" y="8" width="7" height="5" rx="1.4"/></g><rect ${WN_G} x="16" y="13.6" width="10" height="4" rx="1"/><path ${WN_G} d="M12.5 18.600h17a3 3 0 0 1 3 3V34a3.5 3.5 0 0 1-3.5 3.500H13A3.5 3.5 0 0 1 9.5 34V21.600a3 3 0 0 1 3-3z"/><path fill="#fff" fill-opacity=".85" d="M21 23l1.5 3.500L26 28l-3.5 1.500L21 33l-1.5-3.500L16 28l3.5-1.500z"/><g class="wa-puff" ${WN_G}><circle cx="30" cy="10" r="1.5"/><circle cx="34.5" cy="7" r="1.3"/><circle cx="34.5" cy="12.6" r="1.3"/><circle cx="38.5" cy="9.8" r="1.1"/></g>`,
sunrise:`<g class="wa-rays"><path class="wn-l" d="M22 6.500v4M11.4 11l2.8 2.800M32.6 11l-2.8 2.800M6.5 22h4M33.5 22h4"/></g><path class="wa-rise" ${WN_G} d="M12.5 27.500a9.5 9.5 0 0 1 19 0z"/><path class="wn-l" d="M6 27.500h32"/><path class="wn-l" opacity=".55" d="M10 33c4-2 8-2 12 0s8 2 12 0"/>`,
minbar:`<g ${WN_G}><rect class="wa-step" x="7" y="30" width="7.5" height="6.5" rx="1"/><rect class="wa-step wn-d1" x="13.5" y="25" width="7.5" height="11.5" rx="1"/><rect class="wa-step wn-d2" x="20" y="20" width="7.5" height="16.5" rx="1"/></g><path ${WN_G} d="M26.5 36.500V16.400c0-3.4 4.5-5.2 4.5-7.9 0 2.7 4.5 4.5 4.5 7.900v20.100z"/><path fill="#fff" fill-opacity=".85" d="M28.8 27v-7a2.2 2.2 0 0 1 4.4 0v7z"/>${wnWave('M23.5 9.600a6 6 0 0 0 0 6','')}${wnWave('M19.3 7a10.5 10.5 0 0 0 0 9.6','wn-d2')}<path class="wn-l" d="M5 36.500h33"/>`,
dua:`<g class="wa-lift"><path ${WN_G} d="M20.8 37h-5.400c-2.6-1.8-4.3-4.4-5-7.600L8.2 20c-.5-2.2 2.1-3 3-1l2.2 5.2-.4-11c0-2 2.6-2.1 2.9-.1l1.2 8.400c2.2 1.2 3.7 3.4 3.7 6z"/><path ${WN_G} transform="matrix(-1 0 0 1 44 0)" d="M20.8 37h-5.400c-2.6-1.8-4.3-4.4-5-7.600L8.2 20c-.5-2.2 2.1-3 3-1l2.2 5.2-.4-11c0-2 2.6-2.1 2.9-.1l1.2 8.400c2.2 1.2 3.7 3.4 3.7 6z"/></g>${wnStar(22,10)}${wnStar(27.5,5.5,'wn-d1')}${wnStar(16.5,5.5,'wn-d2')}`,
cloud:`<path ${WN_G} d="M13 33.500a8 8 0 0 1-1.2-15.9 11 11 0 0 1 21-1.200A8.6 8.6 0 0 1 32 33.500z"/><g class="wa-spin" stroke="#fff" stroke-width="2.1"><path d="M16.8 24.200a5.3 5.3 0 0 1 9.4-2.600M27.2 25.800a5.3 5.3 0 0 1-9.4 2.6"/><path d="M26.9 18.800v3.200h-3.200M17.1 31.200V28h3.2"/></g>`,
text:`<text class="wa-grow" x="28" y="24" ${WN_G} font-size="31" font-weight="700" text-anchor="middle">ع</text><text x="10.5" y="25" class="wn-k" font-size="15" font-weight="700" text-anchor="middle">ع</text><path class="wn-l wa-line" d="M5 40h34"/>`,
mic:`<rect ${WN_G} x="16.5" y="5.5" width="11" height="20" rx="5.5"/><path d="M19.7 11v5" stroke="#fff" stroke-opacity=".75" stroke-width="1.7"/><path class="wn-l" d="M12 20.500a10 10 0 0 0 20 0M22 30.500V36M17 36.500h10"/>${wnWave('M8 15a14 14 0 0 0 0 9','')}${wnWave('M36 15a14 14 0 0 1 0 9','')}`,
clock:`<rect x="19.5" y="4" width="5" height="3.4" rx="1.2" ${WN_G}/><circle cx="22" cy="23" r="15" ${WN_G}/><circle cx="22" cy="23" r="11.6" fill="#fff" fill-opacity=".9"/><path class="wn-k2" d="M22 13.400v1.600M22 31v1.600M12.4 23H14M30 23h1.6"/><g class="wa-hand"><path class="wn-k2" style="stroke-width:2.3" d="M22 23v-7"/></g><g class="wa-hand2"><path class="wn-k2" style="stroke-width:2.3" d="M22 23l4.6 2.8"/></g><circle cx="22" cy="23" r="1.7" class="wn-k"/>`,
voice:`<g ${WN_G}><rect class="wa-eq" x="5" y="18" width="3.6" height="9" rx="1.8"/><rect class="wa-eq wn-d1" x="11" y="12.5" width="3.6" height="20" rx="1.8"/><rect class="wa-eq wn-d2" x="17" y="8" width="3.6" height="29" rx="1.8"/><rect class="wa-eq wn-d1" x="23" y="13.5" width="3.6" height="17" rx="1.8"/></g><g class="wa-pop"><circle ${WN_G} cx="32.5" cy="28.5" r="8.5"/><path class="wa-draw" pathLength="1" d="M28.6 28.800l2.7 2.7 5-5.6" stroke="#fff" stroke-width="2.4"/></g>`,
bell:`<path class="wn-l" d="M18.5 35a3.7 3.7 0 0 0 7 0"/><g class="wa-ring"><path ${WN_G} d="M22 6.500c6 0 9.5 4.2 9.5 9.800V23l3.5 7.500H9L12.5 23v-6.700c0-5.6 3.5-9.8 9.5-9.800z"/></g>`,
sliders:`<path class="wn-l" d="M7 15h30M7 29h30" style="stroke-width:2.6"/><circle class="wa-slide" ${WN_G} cx="16" cy="15" r="5.5"/><circle class="wa-slide2" ${WN_G} cx="28" cy="29" r="5.5"/>`,
kaaba:`<path fill="#4a4238" d="M22 8.500l13 5-13 5-13-5z"/><path fill="#1f1a15" d="M9 13.500l13 5V36L9 31z"/><path fill="#332c24" d="M22 18.500l13-5V31l-13 5z"/><path class="wa-line" ${WN_G} d="M9 17.600l13 5v3l-13-5zM22 22.600l13-5v3l-13 5z"/><path ${WN_G} d="M27 28l4-1.500v5l-4 1.500z"/><path d="M22 8.500l13 5v17.500l-13 5-13-5V13.500z" stroke="#d6b06a" stroke-opacity=".55"/>`,
madinah:`<g class="wa-rise"><path ${WN_G} d="M12 25c0-7 4.5-8.5 7.5-13 3 4.5 7.5 6 7.5 13zM10.5 26h18v10h-18z"/><path class="wn-l" d="M19.5 12V7"/><path fill="#fff" fill-opacity=".85" d="M17.3 36v-5a2.2 2.2 0 0 1 4.4 0v5z"/><path ${WN_G} d="M32 36V15h4.500v21zM31 13.200h6.500L36.6 15h-4.700zM32.3 13.200c0-2 2-2.6 2-4.7 0 2.1 2 2.7 2 4.700z"/></g><path class="wn-l" d="M6 36h33"/>`,
aqsa:`<path class="wa-rise" ${WN_G} d="M13.5 21c0-6 4-9 8.5-9s8.5 3 8.5 9z"/><path class="wn-l" d="M22 12V7.5"/><path ${WN_G} d="M14.5 22h15v3.500h-15z"/><path class="wn-k" d="M8.5 26.500h27V36h-27z"/><path fill="#fff" fill-opacity=".8" d="M20 36v-4a2 2 0 0 1 4 0v4zM12 33v-2.500a1.5 1.5 0 0 1 3 0V33zM29 33v-2.500a1.5 1.5 0 0 1 3 0V33z"/>`,
egypt:`<path class="wa-rise" ${WN_G} d="M4 35l11-17 11 17z"/><path class="wn-k wa-rise wn-d1" d="M21 35l8.5-13L38 35z"/><path fill="#fff" fill-opacity=".3" d="M15 18l11 17H17z"/><circle class="wa-moon" ${WN_G} cx="31.5" cy="12.5" r="4.5"/><path class="wn-l" d="M3 35.500h38"/>`,
studio:`<g class="wa-tilt"><rect ${WN_G} x="10" y="6" width="24" height="32" rx="6"/><path fill="#fff" fill-opacity=".28" d="M10 31l7-8 5 5 5-7 7 9v2a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z"/><path d="M16 13.500h12M18.500 17.500h7" stroke="#fff" stroke-width="2"/></g>${wnStar(37.5,9)}${wnStar(6,30,'wn-d2')}`,
book:`<path ${WN_G} d="M22 12.500c-3.6-2.4-8-3-12-2v17.200c4-1 8.4-.4 12 2 3.6-2.4 8-3 12-2V10.500c-4-1-8.4-.4-12 2z"/><path d="M22 12.500v17.200M13.2 16c2.5-.4 4.9 0 6.7 1M13.2 19.600c2.5-.4 4.9 0 6.7 1M13.2 23.200c2.5-.4 4.9 0 6.7 1M30.8 16c-2.5-.4-4.9 0-6.7 1M30.8 19.600c-2.5-.4-4.9 0-6.7 1M30.8 23.200c-2.5-.4-4.9 0-6.7 1" stroke="#fff" stroke-opacity=".75" stroke-width="1.2"/><path class="wn-l" d="M13 37.500l18-6.500M31 37.500l-18-6.5"/>${wnStar(22,6)}`
};
const icon = (k, c = '') => `<span class="wn-ic ${c}" aria-hidden="true"><svg viewBox="0 0 44 44" fill="none" stroke-linecap="round" stroke-linejoin="round">${WN_ART[k]}</svg></span>`;
const play = (e, wait = 0) => { if (!e) return; e.classList.remove('wn-play'); void e.offsetWidth; e.style.setProperty('--w', wait + 'ms'); e.classList.add('wn-play') };
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>', STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>', TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
const T = (s, ...a) => a.reduce((t, x, i) => t.replace('{' + i + '}', x), uiTranslate(s));
const safe = fn => { try { return fn() } catch (e) { return undefined } };
const haptic = n => safe(() => window.AndroidReader?.haptic?.(n));
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('reduce-motion');

const WN_READERS = [2092, 2217, 2031, 2062, 2112, 2086, 2012, 2058, 2219, 2107, 2139, 2078, 2069, 2072, 2183];
const PLACE_ICON = ['kaaba', 'madinah', 'aqsa', 'egypt', 'book'];
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
// Each language in its own words, copied from its catalog (checked by qa/home/whats-new.browser.cjs).
const LANGS = [['ar', 'العربية', 'الرئيسية|المصحف|الأذكار|المشغل|المزيد|الفجر|الظهر|العصر|المغرب|العشاء|مواقيت الصلاة'], ['en', 'English', 'Home|Quran|Adhkar|Player|More|Fajr|Dhuhr|Asr|Maghrib|Isha|Prayer times'], ['ur', 'اردو', 'مرکزی صفحہ|مصحف|اذکار|پلیئر|مزید|فجر|ظہر|عصر|مغرب|عشاء|نماز کے اوقات'], ['bn', 'বাংলা', 'হোম|মুসহাফ|যিকির|প্লেয়ার|আরও|ফজর|যোহর|আসর|মাগরিব|ইশা|নামাজের সময়সূচি'], ['tr', 'Türkçe', 'Ana Sayfa|Mushaf|Zikirler|Oynatıcı|Diğer|Sabah|Öğle|İkindi|Akşam|Yatsı|Namaz vakitleri'], ['fr', 'Français', 'Accueil|Coran|Adhkar|Lecteur|Plus|Fajr|Dhuhr|Asr|Maghrib|Isha|Horaires de prière'], ['am', 'አማርኛ', 'መነሻ|ቁርኣን|ዚክሮች|ማጫወቻ|ተጨማሪ|ፈጅር|ዙህር|ዐስር|መግሪብ|ዒሻእ|የሶላት ሰዓቶች'], ['ru', 'Русский', 'Главная|Коран|Азкары|Плеер|Ещё|Фаджр|Зухр|Аср|Магриб|Иша|Время намаза']];
const HOME_TILES = ['mushaf', 'times', 'qibla', 'sebha', 'ward', 'khatma', 'travel', 'books'];
const SUNAN = [['drop', 'الاغتسال'], ['oud', 'السواك والطيب'], ['sunrise', 'التبكير إلى المسجد'], ['minbar', 'الإنصات للخطبة'], ['dua', 'الإكثار من الدعاء']];
const FIXES = [
  ['cloud', 'بياناتك تبقى معك', 'ما حفظته قبل تسجيل الدخول ينضم إلى حسابك، والمزامنة أصبحت أثبت.'],
  ['text', 'نص كبير مرتّب', 'إذا كبّرت خط جوالك تبقى الصفحات واضحة دون تداخل.'],
  ['mic', '«اكتشف الآية» أوضح', 'يخبرك إذا لم يكن متأكدًا من النتيجة.'],
  ['clock', 'إقامة الفجر في السعودية', 'أصبحت بعد الأذان بـ 25 دقيقة.', () => readPrayerData().settings?.timezone === 'Asia/Riyadh'],
  ['voice', 'تصحيح تسجيل', 'أذان منصور الزهراني أصبح بصوته بعد أن كان بتسجيل قارئ آخر.']];

// The studio's card: four of its scenes (pictures that are in the app), each with a verse that speaks of what is seen.
// Scene, chapter, verse, and the height (%) at which the verse stands.
const WN_SCENES = [['kaaba-night', 106, 3, 24], ['camels-film', 88, 17, 19], ['stars', 85, 1, 30], ['sea', 55, 19, 28]];

const media = new Audio(); media.preload = 'none';
let turnTimer = 0, demoTimer = 0, touching = false;
let root = null, deck, slides, at = -1, seen = null, opener = null, mzStart = 0, mzTimer = 0, frame = 0;
let S = {};   // what is being tried; nothing here is saved
const $ = q => root.querySelector(q), $$ = q => [...root.querySelectorAll(q)];

function open(onSeen) {
  root?.remove(); seen = onSeen || null; at = -1; touching = false;
  opener = document.activeElement;
  const voice = readPrayerData().settings?.voice || 'afasy';
  S = { place: 0, mz: voice, mine: voice, mzOn: false, reader: 0, kahf: 5, city: null, scene: 0, lang: Math.max(0, LANGS.findIndex(l => l[0] === uiLocale())) };
  root = document.createElement('div'); root.className = 'wn'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'الجديد في مصحفي'); root.tabIndex = -1;
  const head = (k, h, p) => `<div class="wn-hd">${icon(k)}<div><h2>${h}</h2><p>${p}</p></div></div>`;
  const byHand = !!safe(() => automaticLocationState())?.manual;   // the city was picked by the person, not found by the phone
  const away = timesAbroad.away();   // for them the card about the times abroad comes first
  // Where the person changes it, in the app's own words for each step.
  const way = (...steps) => `<div class="wn-box wn-way"><b>غيّرها متى شئت من الإعدادات</b><p>${['المزيد', ...steps].map(x => `<span>${x}</span>`).join('<i aria-hidden="true"></i>')}</p></div>`;
  const abroad = `<section data-k="abroad" aria-label="مواقيت أدق خارج المملكة">${head('clock', 'مواقيت أدق خارج المملكة', 'صار لكل بلد طريقته في الحساب.')}<div class="wn-box wn-abroad" data-no-translate></div>
<div class="wn-box wn-check"><p>${away ? timesAbroad.words() : 'إذا سافرت والطريقة تلقائية، تُحسب المواقيت بطريقة البلد الذي أنت فيه.'}</p>${away ? '<button type="button" data-check>راجع إعدادات المواقيت</button>' : ''}</div>${way('الصلاة والأذان', 'حساب المواقيت', 'طريقة الحساب')}</section>`;
  root.innerHTML = `<div class="wn-in"><svg width="0" height="0" class="wn-defs" aria-hidden="true"><linearGradient id="wnGold" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="#e8cc8e"/><stop offset="1" stop-color="#a97c37"/></linearGradient></svg>
<header><div class="wn-bars"></div><button type="button" class="wn-skip">تخطي</button></header>
<div class="wn-deck" tabindex="0" role="group" aria-label="الجديد في مصحفي">
<section class="wn-cover" aria-label="الجديد في مصحفي"><div class="wn-wall" aria-hidden="true">${[1, 2, 3, 4].map(n => `<img src="images/new/wall-${n}.webp" alt="" decoding="async">`).join('')}</div><div class="wn-title"><img class="wn-logo" src="images/mushafi-official-icon.png" alt="" width="76" height="76"><h2>الجديد في مصحفي</h2><p>أصوات جديدة، ومدينتك، ولغتك.</p><p>جرّبها هنا قبل أن تبدأ.</p></div></section>${away ? abroad : ''}
<section data-k="studio" aria-label="استديو مصحفي">${head('studio', 'استديو مصحفي', 'آية بصوت قارئك فوق أجمل المناظر')}<div class="wn-st" aria-hidden="true" data-no-translate>${WN_SCENES.map(x => `<img src="studio/m/${x[0]}.webp" alt="" decoding="async">`).join('')}<p lang="ar" dir="rtl" translate="no"></p></div>
<div class="wn-box wn-check"><p>اختر الآية والقارئ والمشهد، وشاركها فيديو أو صورة.</p><button type="button" data-studio>افتح الاستديو</button></div></section>
<section class="wn-mz" data-k="mz" aria-label="المؤذن"><div class="wn-place" aria-hidden="true">${MUEZZIN_PLACES.map(p => `<img src="images/${p[0]}" alt="" decoding="async">`).join('')}<p></p></div>${head('minaret', '29 مؤذنًا، اختر من يناديك', 'اضغط على المؤذن لتسمعه.')}
<div class="wn-row wn-tabs" role="tablist" aria-label="أقسام المؤذنين">${MUEZZIN_PLACES.map((p, i) => `<button type="button" role="tab" data-place="${i}">${icon(PLACE_ICON[i], 'wn-t')}<span>${p[1]}</span></button>`).join('')}</div><div class="wn-row wn-faces"></div>
<div class="wn-now"><button type="button" class="wn-pl" data-mzplay></button><div class="wn-grow"><b data-mzname></b><small data-mzplace></small></div><button type="button" class="wn-pick" data-mzpick></button></div></section>
<section data-k="reader" aria-label="القارئ">${head('reciter', '15 قارئًا جديدًا', 'المصحف كاملًا بصوت كل واحد منهم.')}<div class="wn-stage"><img alt="" decoding="async"><div><button type="button" class="wn-pl" data-rplay></button><div class="wn-grow"><b data-rname></b><small>سورة الفاتحة</small></div></div></div><div class="wn-row wn-thumbs"></div></section>
<section aria-label="يوم الجمعة">${head('friday', 'جمعتك، ذكر وطمأنينة', 'بطاقة تظهر لك كل جمعة من الفجر إلى المغرب.')}<div class="wn-box wn-kahf"><div class="wn-ring"><svg viewBox="0 0 120 120" aria-hidden="true">${ringArt()}</svg><b data-no-translate><span></span><small></small></b></div><div class="wn-grow"><b>سورة الكهف</b><small data-kt></small><button type="button" data-kahf></button></div></div>
<div class="wn-box">${SUNAN.map(x => `<button type="button" class="wn-ck" role="checkbox" aria-checked="${x[0] === 'drop'}">${icon(x[0], 'wn-s')}<span class="wn-grow">${x[1]}</span><i>${TICK}</i></button>`).join('')}</div><small class="wn-note">للتجربة فقط، ولا يُحفظ منها شيء.</small></section>
<section data-k="city" aria-label="اختر مدينتك">${head('pin', 'اختر مدينتك بنفسك', 'المواقيت والقبلة دون مشاركة موقعك.')}<div class="wn-sky"><svg viewBox="0 0 392 190" preserveAspectRatio="none" aria-hidden="true"></svg><p data-no-translate><span dir="auto"></span><small></small></p></div><div class="wn-times" data-no-translate></div>
<div class="wn-chips" aria-hidden="true" data-no-translate></div>${way('الصلاة والأذان', 'حساب المواقيت', byHand ? 'المدينة المختارة' : 'اختيار المدينة يدويًا')}${byHand ? '' : '<small class="wn-note">إذا كان تحديد الموقع مفعّلًا عندك، فإنه يبقى كما هو.</small>'}</section>
<section data-k="lang" aria-label="اللغة">${head('lang', 'مصحفي بلغتك', 'ترجمة أوضح وأشمل في سبع لغات.')}<div class="wn-demo" data-no-translate></div><div class="wn-langs" aria-hidden="true" data-no-translate>${LANGS.map(l => `<span lang="${l[0]}"><i>${window.languageFlags?.[l[0]] || ''}</i>${l[1]}</span>`).join('')}</div>${way('اللغة')}</section>
<section data-k="home" aria-label="تخصيص الرئيسية">${head('home', 'عدّل الرئيسية مثل ما تحب', 'انقل واستبدل وكبّر، وأبقِ ما يهمك فقط.')}<div class="wn-tiles" aria-hidden="true">${HOME_TILES.map(k => `<span data-t="${k}">${homeCustom.art(k)}<b>${homeCustom.TOOLS[k][0]}</b></span>`).join('')}</div>${way('تخصيص الرئيسية')}<small class="wn-note">وإن لم تغيّر شيئًا، تبقى رئيسيتك كما هي.</small></section>
${away ? '' : abroad}<section aria-label="وأصلحنا أيضًا">${head('seal', 'وأصلحنا أيضًا', 'اضغط على الأيقونات لترى حركتها.')}<ul class="wn-fx">${FIXES.filter(x => !x[3] || safe(x[3])).map(x => `<li>${icon(x[0], 'wn-s')}<div><b>${x[1]}</b><small>${x[2]}</small></div></li>`).join('')}</ul></section>
</div><footer><button type="button" class="wn-go"></button></footer></div>`;
  document.body.append(root); deck = $('.wn-deck'); slides = [...deck.children];
  $('.wn-bars').innerHTML = slides.map((s, i) => `<button type="button" data-go="${i}" aria-label="${s.getAttribute('aria-label')}"><i></i></button>`).join('');
  bind(); setPlace(Math.max(0, MUEZZIN_PLACES.findIndex(p => p[3].includes(voice)))); setReader(0);
  // The reciters’ list comes a moment after start-up, perhaps after this opened by itself.
  const box = root; surahReady.then(() => surahMoreReady).catch(() => { }).then(() => { if (root === box && $$('.wn-thumbs button').length !== readers().length) { $('.wn-thumbs').textContent = ''; setReader(0) } }); setKahf(); setLang(S.lang); setScene(0); cities();
  uiLocalize(root); turned(); new ResizeObserver(fit).observe(deck);
  root.focus({ preventScroll: true });
}

/* ------------------------------------------------ the deck */
const sign = () => getComputedStyle(deck).direction === 'rtl' ? -1 : 1;
const go = (i, smooth = !calm()) => deck.scrollTo({ left: sign() * Math.max(0, Math.min(slides.length - 1, i)) * deck.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
const on = (...k) => k.includes(slides?.[at]?.dataset.k);   // the card in view
const fit = () => { if (root && at >= 0) go(at, false) };
function turned() {
  if (!root) return;
  const i = Math.max(0, Math.min(slides.length - 1, Math.round(Math.abs(deck.scrollLeft) / (deck.clientWidth || 1))));
  if (i === at) return;
  if (at >= 0) looked();
  at = i; hush(); turnReader(); turnDemo(); if (on('mz')) showMine(); if (on('abroad')) timesAbroad.seen(); const last = i === slides.length - 1;
  $$('.wn-bars button').forEach((b, j) => { b.classList.toggle('on', j <= i); j === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current') });
  slides.forEach((s, j) => { s.inert = j !== i });
  root.classList.toggle('wn-over', !i || on('mz')); $('.wn-skip').hidden = last;
  $('.wn-go').textContent = i ? last ? 'ابدأ' : 'التالي' : 'اكتشف الجديد'; uiLocalize($('footer'));
  [...slides[i].querySelectorAll('.wn-ic,.wn-logo')].forEach((e, n) => { e.classList.remove('wn-tap'); play(e, Math.min(n, 8) * 90) });
}
// Seen as soon as the person does anything with it; a card taken away by a call or a notification comes once more.
const looked = () => { if (seen) { seen(); seen = null } };
function close() {
  if (!root) return false;
  const w = root; hush(); clearTimeout(turnTimer); clearTimeout(demoTimer); looked(); root = null; w.classList.add('wn-out'); setTimeout(() => w.remove(), calm() ? 0 : 260);
  if (opener?.isConnected) opener.focus({ preventScroll: true }); opener = null; return true;
}
/** Another screen takes over: leave at once. */
function leave() { if (!root) return; hush(); clearTimeout(turnTimer); clearTimeout(demoTimer); root.remove(); root = null }

/* ------------------------------------------------ sound: the clips of the phone, and one surah from the network */
function hush() {
  clearTimeout(mzTimer); cancelAnimationFrame(frame);
  if (S.mzOn) { S.mzOn = false; window.AndroidReader?.stopPrayerVoice?.() }
  if (!media.paused) media.pause(); S.reading = false; if (root) sound();
}
function quietOthers() { safe(() => { if (fullSurahActive() && surahState.status !== 'paused') pauseFullSurah() }); safe(() => { if (['playing', 'loading'].includes(playback.status)) stopAudio() }) }
function sound() {
  const button = (b, on) => { b.innerHTML = on ? STOP : PLAY; b.setAttribute('aria-label', uiTranslate(on ? 'إيقاف' : 'استماع')) };
  button($('[data-mzplay]'), S.mzOn); button($('[data-rplay]'), S.reading);
  $$('.wn-face').forEach(b => b.classList.toggle('on', b.dataset.mz === S.mine)); rings();
}
function rings() {
  if (!root) return;
  const p = S.mzOn && mzStart ? Math.min(1, (Date.now() - mzStart) / 1000 / (MUEZZIN_SECONDS[S.mz] || 20)) : 0;
  $$('.wn-face').forEach(b => b.style.setProperty('--p', S.mzOn && b.dataset.mz === S.mz ? p : b.dataset.mz === S.mine ? 1 : 0));
  cancelAnimationFrame(frame); if (S.mzOn) frame = requestAnimationFrame(rings);
}
function playMuezzin(v) {
  const again = S.mzOn && v === S.mz; hush(); S.mz = v;
  if (!again && window.AndroidReader?.previewPrayerVoice) {
    quietOthers(); S.mzOn = true; mzStart = 0; begun = ''; AndroidReader.previewPrayerVoice(v);
    mzTimer = setTimeout(() => { S.mzOn = false; if (root) sound() }, (MUEZZIN_SECONDS[v] || 20) * 1000 + 1500);
  }
  muezzin();
}
// The end of the previous clip is reported after the next one was asked for: «stopped» counts only once the new one began.
let begun = '';
const reported = window.onPrayerPreview;
window.onPrayerPreview = function (on) {
  if (root && S.mzOn) { if (on) { begun = S.mz; mzStart = Date.now() } else if (begun === S.mz) { begun = ''; S.mzOn = false; clearTimeout(mzTimer) } sound() }
  return reported?.apply(this, arguments);
};
function playReader() {
  if (S.reading) { hush(); turnReader(); return }
  hush(); quietOthers(); const url = surahCatalog[readers()[S.reader]]?.chapters[1]?.url; if (!url) return;
  clearTimeout(turnTimer); S.reading = true; if (media.src !== url) media.src = url; media.currentTime = 0;
  media.play().catch(e => { if (e.name !== 'AbortError') failed() }); sound();
}
const failed = () => { if (!S.reading) return; S.reading = false; if (root) { sound(); turnReader(); showSmallNotice('تعذر تشغيل التلاوة، تحقق من الاتصال بالإنترنت') } };
media.addEventListener('ended', () => { S.reading = false; if (root) { sound(); turnReader() } });
media.addEventListener('pause', () => { if (S.reading && !media.ended && !media.error) { S.reading = false; if (root) { sound(); turnReader() } } });
media.addEventListener('error', failed);
document.addEventListener('visibilitychange', () => { if (!root) return; if (document.hidden) hush(); turnReader(); turnDemo() });

/* ------------------------------------------------ muezzins */
function setPlace(i) {
  hush(); S.place = i; const list = MUEZZIN_PLACES[i][3]; S.mz = list.includes(S.mine) ? S.mine : list[0];
  $$('.wn-place img').forEach((x, j) => x.classList.toggle('on', j === i)); $('.wn-place p').textContent = MUEZZIN_PLACES[i][1];
  $$('[data-place]').forEach((b, j) => { b.setAttribute('aria-selected', j === i); b.tabIndex = j === i ? 0 : -1 });
  const f = $('.wn-faces'); f.innerHTML = list.map(v => `<button type="button" class="wn-face" data-mz="${v}"><span class="wn-av">${MUEZZIN_PHOTOS[v] ? `<img src="images/${MUEZZIN_PHOTOS[v]}" alt="" decoding="async">` : MUEZZIN_BLANK}</span><span>${esc(prayerVoices[v])}</span></button>`).join(''); f.scrollLeft = 0;
  uiLocalize(f); uiLocalize($('.wn-place')); muezzin(); showMine();
}
/** The chosen muezzin and his place are in view, however far along their rows. */
function showMine() { inRow($('.wn-tabs'), $$('[data-place]')[S.place], false); inRow($('.wn-faces'), $(`.wn-face[data-mz="${S.mz}"]`), false) }
function inRow(row, el, smooth = !calm()) { if (!row || !el) return; const a = row.getBoundingClientRect(), b = el.getBoundingClientRect(); row.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2, behavior: smooth ? 'smooth' : 'instant' }) }
function muezzin() {
  $('[data-mzname]').textContent = prayerVoices[S.mz]; $('[data-mzplace]').textContent = MUEZZIN_PLACES[S.place][1];
  const mine = S.mine === S.mz, b = $('[data-mzpick]'); b.textContent = mine ? 'المختار الآن' : 'اختيار'; b.classList.toggle('ok', mine);
  uiLocalize($('.wn-now')); sound();
}
function chooseMuezzinHere() {
  if (S.mine === S.mz) return; const s = copyPrayerSettings(); s.voice = S.mz; if (!savePrayerConfig(s)) return;
  S.mine = S.mz; haptic(3); muezzin(); safe(() => { if (view === 'prayer') renderPrayerPage() });
}

/* ------------------------------------------------ reciters */
const readers = () => WN_READERS.filter(id => surahCatalog[id]?.chapters[1]);
function setReader(i) {
  const list = readers(); if (!list.length) return; hush(); S.reader = i; const id = list[i], img = $('.wn-stage img');
  const box = $('.wn-thumbs'); if (!box.children.length) box.innerHTML = list.map((r, n) => `<button type="button" data-reader="${n}" aria-label="${esc(surahCatalog[r].name)}"><i style="--n:${WN_READERS.indexOf(r)}"></i></button>`).join('');
  [...box.children].forEach((b, n) => b.setAttribute('aria-pressed', n === i));
  img.src = `images/${surahReaderPortraits[id]}.png`; img.classList.remove('new'); void img.offsetWidth; img.classList.add('new');
  $('[data-rname]').textContent = surahCatalog[id].name; uiLocalize($('.wn-stage')); sound();
  if (on('reader')) inRow(box, box.children[i]); turnReader();
}
/** Every ten seconds the next reciter, also after one was picked; never while one is heard, or a finger is down. */
const READER_TURN = 10000;
function turnReader() {
  clearTimeout(turnTimer); if (!root || !on('reader') || S.reading || touching || document.hidden) return;
  turnTimer = setTimeout(async () => {
    const list = readers(), from = S.reader, next = (from + 1) % list.length, img = new Image(); img.src = `images/${surahReaderPortraits[list[next]]}.png`;
    await img.decode().catch(() => { });   // the name never changes before its picture is ready
    if (!root || !on('reader') || S.reading || touching || document.hidden || S.reader !== from) return;
    if (root.contains(document.activeElement) && document.activeElement.matches('.wn-stage :focus-visible,.wn-thumbs :focus-visible')) { turnReader(); return }
    setReader(next);
  }, READER_TURN);
}

/* ------------------------------------------------ Friday: a sample, apart from the person's own reading */
function ringArt() { const p = a => (60 + 52 * Math.sin(a)).toFixed(1) + ' ' + (60 - 52 * Math.cos(a)).toFixed(1); return Array.from({ length: 12 }, (_, i) => `<path d="M${p(i * Math.PI / 6 + .06)}A52 52 0 0 1 ${p((i + 1) * Math.PI / 6 - .06)}"/>`).join('') }
function setKahf() {
  const n = S.kahf, end = n === 12; $$('.wn-ring path').forEach((p, i) => p.classList.toggle('on', i < n));
  $('.wn-ring b span').textContent = n; $('.wn-ring small').textContent = '\u2066/ 12\u2069';
  $('[data-kt]').textContent = end ? 'أتممت سورة الكهف' : 'يُحفظ تقدّمك صفحة بعد صفحة'; $('[data-kahf]').textContent = end ? 'ابدأ من جديد' : 'اقرأ صفحة'; uiLocalize($('.wn-kahf'));
}

/* ------------------------------------------------ city */
function setCity(row) {
  S.city = row; const now = Date.now(), base = readPrayerData().settings, place = row ? cityPlaces.place(row) : null;
  const data = place ? browserPrayerSnapshot({ ...copyPrayerSettings(), ...place, confirmed: true }, now) : base.confirmed && readPrayerData().days ? readPrayerData() : browserPrayerSnapshot(copyPrayerSettings(), now);
  const zone = data.settings.timezone, day = data.days[1], next = data.days.slice(1).flatMap(d => PRAYERS.map(k => [k, d[k]])).find(p => p[1] > now), left = next ? Math.ceil((next[1] - now) / 60000) : 0;
  const name = uiTranslate({ fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }[next?.[0]] || '');
  $('.wn-sky p span').textContent = place ? place.city : base.confirmed && base.city ? uiTranslate(base.city) : uiTranslate('اختر مدينتك');
  $('.wn-sky small').textContent = next ? left >= 60 ? T('{0} · بعد {1} س {2} د', name, Math.floor(left / 60), left % 60) : T('{0} · بعد {1} د', name, left) : '';
  $('.wn-times').innerHTML = PRAYERS.map(k => `<span>${esc(uiTranslate({ fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }[k]))}<b dir="ltr">${clock(day[k], zone)}</b></span>`).join('');
  const minute = t => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t)).split(':'); return +h * 60 + +m };
  const rtl = sign() < 0, X = v => rtl ? 392 - v / 1440 * 392 : v / 1440 * 392, rise = minute(day.sunrise), set = minute(day.maghrib), mid = (rise + set) / 2, half = Math.max(1, (set - rise) / 2), Y = v => 150 - 78 * (1 - ((v - mid) / half) ** 2), pts = [], n = minute(now);
  for (let v = 0; v <= 1440; v += 20) pts.push(X(v).toFixed(1) + ' ' + Math.min(230, Y(v)).toFixed(1));
  $('.wn-sky svg').innerHTML = `<path d="M${pts.join('L')}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="3 5"/>${PRAYERS.map(k => { const v = minute(day[k]); return `<circle cx="${X(v).toFixed(1)}" cy="${Math.min(170, Y(v)).toFixed(1)}" r="4" fill="#fff"/>` }).join('')}${Y(n) < 150 ? `<circle cx="${X(n).toFixed(1)}" cy="${Y(n).toFixed(1)}" r="22" fill="#ffdf9b" opacity=".3"/><circle cx="${X(n).toFixed(1)}" cy="${Y(n).toFixed(1)}" r="12" fill="#ffe7ae"/>` : ''}<path fill="#1b1720" d="M0 190v-32c60-12 90 4 150 2 14-1 20-1 26-2v-14h5v-10c0-9 8-14 15-19 7 5 15 10 15 19v10h5v14c50 6 110-10 176 0v32zM228 160v-46l4-9 4 9v46zM156 160v-46l4-9 4 9v46z"/>`;
  $$('.wn-chips span').forEach(b => b.classList.toggle('on', b.row === row));
  for (const e of [$('.wn-sky p'), $('.wn-times')]) { e.classList.remove('new'); void e.offsetWidth; e.classList.add('new') }
}
const clock = (t, zone) => new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit', hour12: uiLocale() !== 'ru' }).format(new Date(t)).replace(/\s*[AP]M/i, '');
// Cities seen one after another with their own times: the person's own first, if known. Nothing here is chosen or kept.
const SAMPLES = ['مكة المكرمة', 'المدينة المنورة', 'القاهرة', 'إسطنبول', 'لندن', 'جاكرتا'];
function cities() {
  MushafiData.load('cities').then(() => {
    if (!root) return;
    const base = readPrayerData().settings, mine = base.confirmed && base.city ? base.city : '', own = mine && cityPlaces.search(mine, 1)[0];
    const rows = SAMPLES.map(n => cityPlaces.search(n, 1)[0]).filter(r => r && (!own || cityPlaces.name(r) !== cityPlaces.name(own)));
    S.cities = mine ? [null, ...rows] : rows;
    $('.wn-chips').replaceChildren(...S.cities.map(row => { const b = document.createElement('span'); b.row = row; b.dir = 'auto'; b.textContent = row ? cityPlaces.name(row) : uiTranslate(mine); return b }));
    safe(() => setCity(S.cities[0])); safe(setAbroad); turnDemo();
  }).catch(() => { });
}
/** Today's Fajr and Maghrib by each country's own method: the person's city first when it is abroad. */
const ABROAD = ['بغداد', 'مسقط', 'باريس', 'برلين'];
function setAbroad() {
  const now = Date.now(), base = readPrayerData(), mine = timesAbroad.away() && base.days ? base : null, own = mine && cityPlaces.search(base.settings.city || '', 1)[0];
  const rows = ABROAD.map(n => cityPlaces.search(n, 1)[0]).filter(r => r && (!own || cityPlaces.name(r) !== cityPlaces.name(own))).slice(0, mine ? 3 : 4)
    .map(r => [cityPlaces.name(r), browserPrayerSnapshot({ ...copyPrayerSettings(), ...cityPlaces.place(r), confirmed: true, method: 'AUTO', autoMethod: true, offsets: {} }, now)]);
  if (mine) rows.unshift([own ? cityPlaces.name(own) : uiTranslate(base.settings.city), mine]);
  $('.wn-abroad').innerHTML = rows.map(([n, d], i) => `<div${mine && !i ? ' class="on"' : ''}><p><b dir="auto">${esc(n)}</b><small>${esc(uiTranslate(prayerMethodLabel(d.settings)))}</small></p>${['fajr', 'maghrib'].map(k => `<span>${esc(uiTranslate(k === 'fajr' ? 'الفجر' : 'المغرب'))}<b dir="ltr">${clock(d.days[1][k], d.settings.timezone)}</b></span>`).join('')}</div>`).join('');
}
/** The city and language cards show one after another by themselves; a finger on the card holds them. */
const CITY_TURN = 4000, LANG_TURN = 3000, HOME_TURN = 2500;
/** Two tiles of the small Home trade places, or one grows. */
function moveTile() {
  const box = $('.wn-tiles'), all = [...box.children], was = new Map(all.map(e => [e, [e.offsetLeft, e.offsetTop]])), n = S.tile = (S.tile || 0) + 1, one = all[n * 3 % all.length], two = all[(n * 3 + 5) % all.length];
  all.forEach(e => e.classList.remove('big')); if (n % 3 === 0) one.classList.add('big'); else { const mark = document.createComment(''); one.replaceWith(mark); two.replaceWith(one); mark.replaceWith(two) }
  for (const [e, [x, y]] of was) { const dx = x - e.offsetLeft, dy = y - e.offsetTop; if ((dx || dy) && !calm()) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1)' }) }
}
function turnDemo() {
  clearTimeout(demoTimer); if (!root || !on('studio', 'city', 'lang', 'home') || touching || document.hidden) return;
  demoTimer = setTimeout(() => {
    if (on('home')) moveTile(); else if (on('studio')) setScene((S.scene + 1) % WN_SCENES.length); else if (on('lang')) setLang((S.lang + 1) % LANGS.length);
    else if (S.cities?.length) safe(() => setCity(S.cities[(S.cities.indexOf(S.city) + 1) % S.cities.length]));
    turnDemo();
  }, on('studio') ? SCENE_TURN : on('home') ? HOME_TURN : on('lang') ? LANG_TURN : CITY_TURN);
}

/* ------------------------------------------------ the studio */
const SCENE_TURN = 4600;
/** A scene and its verse, the words one after another as a reciter says them. */
function setScene(i) {
  S.scene = i; const [, c, a, y] = WN_SCENES[i], t = chapters.find(x => x.id === c).verses[a - 1].text_uthmani, p = $('.wn-st p');
  $$('.wn-st img').forEach((x, j) => x.classList.toggle('on', j === i)); p.style.top = y + '%';
  p.innerHTML = t.split(' ').map((w, n) => `<span style="--n:${n}">${esc(w)}</span>`).join(' ');
}

/* ------------------------------------------------ languages */
function setLang(i) {
  S.lang = i; const l = LANGS[i], w = l[2].split('|'), d = $('.wn-demo'), data = readPrayerData(), day = data.days?.[1];
  d.lang = l[0]; d.dir = /ar|ur/.test(l[0]) ? 'rtl' : 'ltr'; d.classList.remove('new'); void d.offsetWidth; d.classList.add('new');
  d.innerHTML = `<strong>${w[10]}</strong>${day ? `<ul>${PRAYERS.map((k, j) => `<li>${w[5 + j]}<b>${clock(day[k], data.settings.timezone)}</b></li>`).join('')}</ul>` : ''}<p>${w.slice(0, 5).map(x => `<span>${x}</span>`).join('')}</p>`;
  $$('.wn-langs span').forEach((b, j) => b.classList.toggle('on', j === i));
}
/* ------------------------------------------------ taps */
function bind() {
  deck.addEventListener('scroll', turned, { passive: true });
  $('.wn-go').onclick = () => at === slides.length - 1 ? close() : go(at + 1); $('.wn-skip').onclick = close;
  $('.wn-bars').onclick = e => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go) };
  root.onkeydown = e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return }
    if (e.key === 'Tab') { const f = [...root.querySelectorAll('button,.wn-deck')].filter(x => !x.hidden && !x.disabled && x.tabIndex >= 0 && !x.closest('[inert]')), a = document.activeElement; if (e.shiftKey ? a === f[0] || a === root : a === f.at(-1)) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0]).focus() } return }
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key] * sign(); if (!step) return;
    if (e.target === deck || e.target === root) { e.preventDefault(); go(at + step) }
    else if (e.target.dataset.place) { e.preventDefault(); const i = Math.max(0, Math.min(MUEZZIN_PLACES.length - 1, S.place + step)); setPlace(i); $$('[data-place]')[i].focus() }
  };
  const tap = (q, fn) => { $(q).onclick = e => { const b = e.target.closest('button'); if (b) { looked(); fn(b) } } };
  if ($('[data-check]')) $('[data-check]').onclick = () => { close(); openPrayerSettings('location') };
  $('[data-studio]').onclick = () => { close(); openStudio() };
  tap('.wn-tabs', b => setPlace(+b.dataset.place));
  tap('.wn-faces', b => playMuezzin(b.dataset.mz)); tap('[data-mzplay]', () => playMuezzin(S.mz)); tap('[data-mzpick]', chooseMuezzinHere);
  tap('.wn-thumbs', b => { setReader(+b.dataset.reader); playReader() }); tap('[data-rplay]', playReader);
  for (const s of slides.filter(x => ['studio', 'reader', 'city', 'lang', 'home'].includes(x.dataset.k))) s.addEventListener('pointerdown', () => { touching = true; turnReader(); turnDemo() });
  for (const end of ['pointerup', 'pointercancel']) root.addEventListener(end, () => { if (touching) { touching = false; turnReader(); turnDemo() } });
  tap('[data-kahf]', () => { S.kahf = S.kahf < 12 ? S.kahf + 1 : 0; setKahf(); haptic(0) });
  root.querySelectorAll('.wn-ck').forEach(b => b.onclick = () => { b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); haptic(0) });
  root.addEventListener('click', e => { const i = e.target.closest('.wn-ic,.wn-logo') || e.target.closest('.wn-ck,.wn-tabs button,.wn-fx li')?.querySelector('.wn-ic'); if (i) { i.classList.add('wn-tap'); play(i) } });
}
window.whatsNew = { open, close, leave, langs: LANGS };
})();
