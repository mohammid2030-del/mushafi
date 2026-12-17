'use strict';
/* بطاقات رمضان — Ramadan greeting cards with the user's name.
   A gallery of photo templates in two sizes (Snap 9:16 and X 16:9), and an editor: the name, its font, colour, size
   and place (drag it on the card), the «تهنئة من» line on or off, and the card's language. Every card is drawn on
   the device (canvas); nothing is sent anywhere, and no sign-in is needed. Shared and saved through the same native
   bridges as the other share cards (hajjShareFile / hajjSaveFile). */
(function () {
  const safe = fn => { try { return fn() } catch (e) { return undefined } };
  const I = n => safe(() => uiIcon(n)) || '';
  const T = s => safe(() => uiTranslate(s)) || s;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const DIR = 'ramadan-cards/img/';
  const SIZES = { snap: [1080, 1920], x: [1600, 900] };

  /* Templates. pos: where the text sits on the Snap card · tone d = dark text on a light photo · ty: the photo's top
     (full width) · sc: the photo shrunk to that share of the width with soft edges · xo: the photo's focus on the X card ·
     py: where the words start on the Snap card (share of its height), below a moon or lantern at the top ·
     zb: where the scene starts (share of the height): the words never reach below it (default .52) */
  const TPL = [
    { k: 'gold-lines', n: 'خطوط ذهبية', c: 'simple', bg: '#f9f1e3', pos: 'top', tone: 'd', acc: '#a8834a', g: 'Amiri', nm: 'Aref Ruqaa', xo: [.3, .85] },
    { k: 'oasis', n: 'واحة الفانوس', c: 'lanterns', bg: '#4b6597', pos: 'top', tone: 'l', acc: '#f3cf94', g: 'Reem Kufi', nm: 'Aref Ruqaa', xo: [.3, .85] },
    { k: 'sand-stars', n: 'نجوم رملية', c: 'simple', bg: '#f5e2cb', pos: 'top', tone: 'd', acc: '#9a6b2c', g: 'El Messiri', nm: 'Aref Ruqaa', xo: [.5, .85] },
    { k: 'kaaba-water', n: 'مكة مائية', c: 'makkah', bg: '#cbd0df', pos: 'top', tone: 'd', acc: '#a0673a', g: 'Amiri', nm: 'Aref Ruqaa', xo: [.4, .85] },
    { k: 'madinah-window', n: 'نافذة المدينة', c: 'madinah', bg: '#f8ece1', pos: 'top', tone: 'd', acc: '#4d7a5c', g: 'Aref Ruqaa', nm: 'Amiri', xo: [.5, .8] },
    { k: 'aqsa', n: 'القدس', c: 'mosques', bg: '#f7eada', pos: 'top', tone: 'd', acc: '#8a6a2e', g: 'Amiri', nm: 'Reem Kufi', xo: [.5, .8] },
    { k: 'cannon-paper', n: 'مدفع ورقي', c: 'lanterns', bg: '#f9ebd7', pos: 'top', tone: 'd', acc: '#9a6b2c', g: 'Rakkas', nm: 'Aref Ruqaa', xo: [.5, .85], py: .25, zb: .6 },
    { k: 'paper-mosque', n: 'مسجد ورقي', c: 'simple', bg: '#f2dec6', pos: 'top', tone: 'd', acc: '#8a6338', g: 'Reem Kufi', nm: 'Aref Ruqaa', xo: [.7, .85] },
    { k: 'cannon-night', n: 'مدفع الإفطار', c: 'lanterns', bg: '#000522', pos: 'top', tone: 'l', acc: '#f0c48a', g: 'Reem Kufi', nm: 'Aref Ruqaa', xo: [.3, .85], sy: [.6, .5] },
    { k: 'dates-night', n: 'تمر وهلال', c: 'simple', bg: '#00041d', pos: 'top', tone: 'l', acc: '#e6d2bd', g: 'El Messiri', nm: 'Amiri', xo: [.3, .9] },
    { k: 'full-moon', n: 'بدر وباب', c: 'mosques', bg: '#0b1632', pos: 'top', tone: 'l', acc: '#f2c88f', g: 'Amiri', nm: 'Aref Ruqaa', xo: [.6, .85] },
    { k: 'gold-mosque', n: 'مسجد ذهبي', c: 'mosques', bg: '#f9ecdc', pos: 'top', tone: 'd', acc: '#a8834a', g: 'Lalezar', nm: 'Aref Ruqaa', xo: [.5, .8] },
    { k: 'night-lanterns', n: 'ليل الفوانيس', c: 'lanterns', bg: '#070d27', pos: 'top', tone: 'l', acc: '#f0b97a', g: 'Rakkas', nm: 'Aref Ruqaa', xo: [.5, .8] },
    { k: 'cannon-dusk', n: 'مدفع الغروب', c: 'lanterns', bg: '#1d223c', pos: 'top', tone: 'l', acc: '#f3cf94', g: 'Aref Ruqaa', nm: 'Amiri', xo: [.4, .85] },
    { k: 'white-arch', n: 'محراب أبيض', c: 'simple', bg: '#fbf8f1', pos: 'top', tone: 'd', acc: '#9c7a3c', g: 'El Messiri', nm: 'Amiri', xo: [.8, .7] },
    { k: 'madinah-rose', n: 'المدينة الوردية', c: 'madinah', bg: '#f9e5db', pos: 'top', tone: 'd', acc: '#2f6f4f', g: 'Amiri', nm: 'Aref Ruqaa', xo: [.5, .8] },
    { k: 'basil-frame', n: 'إطار الريحان', c: 'simple', bg: '#f9f2e3', pos: 'top', py: .12, mw: .62, tone: 'd', acc: '#5f7f3f', g: 'Aref Ruqaa', nm: 'Amiri', xo: [.5, .85] },
    { k: 'kaaba-above', n: 'الكعبة من الأعلى', c: 'makkah', bg: '#fbf2e6', pos: 'top', tone: 'd', acc: '#a8834a', g: 'Amiri', nm: 'Aref Ruqaa', xo: [.5, .6], py: .13, zb: .4 },
    { k: 'madinah-umbrellas', n: 'مظلات المسجد النبوي', c: 'madinah', bg: '#ece0d3', pos: 'top', tone: 'd', acc: '#8a5a3a', g: 'Reem Kufi', nm: 'Aref Ruqaa', xo: [.6, .7], grad: 1 },
    { k: 'moon-mosque', n: 'مسجد الهلال', c: 'mosques', bg: '#000628', pos: 'top', tone: 'l', acc: '#f2c88f', g: 'Lalezar', nm: 'Aref Ruqaa', xo: [.5, .6], zb: .34 },
    { k: 'madinah-sky', n: 'سماء المدينة', c: 'madinah', bg: '#71a5e8', pos: 'top', tone: 'd', acc: '#2f5f8a', g: 'El Messiri', nm: 'Aref Ruqaa', xo: [.7, .8] },
    { k: 'dates-dusk', n: 'تمر الغروب', c: 'lanterns', bg: '#d8ab7d', pos: 'top', tone: 'd', acc: '#7a4b22', g: 'Rakkas', nm: 'Aref Ruqaa', xo: [.3, .85], py: .23, zb: .58 },
    { k: 'makkah-gold', n: 'مكة الذهبية', c: 'makkah', bg: '#f9e7cc', pos: 'top', tone: 'd', acc: '#8a6a2e', g: 'Amiri', nm: 'Aref Ruqaa', xo: [.4, .8] },
    { k: 'haramain', n: 'الحرمان', c: 'makkah', bg: '#fbecde', pos: 'top', tone: 'd', acc: '#a8834a', g: 'Aref Ruqaa', nm: 'Amiri', xo: [.5, .85] },
    { k: 'haramain-water', n: 'الحرمان المائية', c: 'madinah', bg: '#fbfaf8', pos: 'top', tone: 'd', acc: '#2f6f4f', g: 'El Messiri', nm: 'Aref Ruqaa', xo: [.5, .8], py: .2, zb: .56 },
    { k: 'madinah-old', n: 'المدينة العتيقة', c: 'madinah', bg: '#f7e4c8', pos: 'top', tone: 'd', acc: '#7a5a2e', g: 'Amiri', nm: 'Reem Kufi', xo: [.6, .8] },
    { k: 'haramain-gold', n: 'الحرمان بالذهب', c: 'makkah', bg: '#fbf2e0', pos: 'top', tone: 'd', acc: '#a8834a', g: 'Kufam', nm: 'Aref Ruqaa', xo: [.5, .85] }
  ];
  const CATS = [['all', 'الكل'], ['makkah', 'مكة'], ['madinah', 'المدينة'], ['mosques', 'مساجد'], ['lanterns', 'فوانيس'], ['simple', 'بسيطة']];
  const FONTS = [['Aref Ruqaa', 'رقعة'], ['Reem Kufi', 'كوفي'], ['El Messiri', 'مسيري'], ['Amiri', 'أميري'], ['Rakkas', 'ركّاس'], ['Lalezar', 'لاله‌زار'], ['Kufam', 'كوفام'], ['Marhey', 'مرهي'], ['Lemonada', 'ليمونادة'],
    ['Noto Kufi Arabic', 'كوفي عريض'], ['Cairo', 'القاهرة'], ['Katibeh', 'كاتبة'], ['Jomhuria', 'جمهورية'], ['Mirza', 'ميرزا'], ['Gulzar', 'نستعليق'], ['Badeen Display', 'بديع'],
    ['Blaka', 'بلاكا'], ['App', 'حديث']];
  /* The greeting's words on an Arabic card: a small line above (label), the title (g) and the line under it (sub).
     The first is the default; cards in other languages keep their own words (WORDS). */
  const PHRASES = [
    { label: 'مبارك عليكم الشهر', g: 'رمضان كريم', sub: 'تقبّل الله صيامكم وقيامكم' },
    { label: 'أهلًا رمضان', g: 'رمضان كريم', sub: 'تقبّل الله صيامكم' },
    { label: 'تهنئة رمضان', g: 'مبارك عليكم الشهر', sub: 'الله يتقبّل صيامكم وقيامكم وصالح أعمالكم' },
    { label: 'كل عام وأنتم بخير', g: 'رمضان مبارك', sub: 'أعاده الله علينا وعليكم باليُمن والبركات' },
    { label: 'أقبل شهر الخير', g: 'رمضان كريم', sub: 'جعله الله شهر خير وبركة عليكم' },
    { label: 'اللهم بلّغنا رمضان', g: 'شهر القرآن', sub: 'أعاننا الله وإياكم على صيامه وقيامه' },
    { label: 'مبارك عليكم الشهر', g: 'رمضان', sub: 'شهر الرحمة والمغفرة والعتق من النار' },
    { label: 'رمضان يجمعنا', g: 'كل عام وأنتم بخير', sub: 'تقبّل الله منا ومنكم صالح الأعمال' }
  ];
  const COLORS = ['', '#2a2219', '#ffffff', '#e9c27a', '#c9a35c', '#1e6b52', '#7a4b22', '#1f3a4a', '#b0485a', '#7c5cc4'];
  const LAYOUTS = [['classic', 'كلاسيكي'], ['stack', 'متدرّج'], ['side', 'جانبي'], ['calm', 'هادئ']];
  const EFFECTS = [['none', 'بدون'], ['gold', 'ذهبي متدرّج'], ['glow', 'لامع'], ['shadow', 'بظل']];
  const byKey = k => TPL.find(t => t.k === k) || TPL[0];

  /* The card's words in each of the app's languages. The card speaks the language picked for it, not the app's. */
  const WORDS = {
    ar: { label: 'مبارك عليكم الشهر', g: 'رمضان كريم', sub: 'تقبّل الله صيامكم وقيامكم', from: 'تهنئة من', brand: 'مصحفي', rtl: 1 },
    en: { label: 'Ramadan Mubarak', g: 'Ramadan Kareem', sub: 'May Allah accept your fasting and prayers', from: 'With love from', brand: 'Mushafi' },
    ur: { label: 'آپ سب کو ماہِ مبارک', g: 'رمضان کریم', sub: 'اللہ آپ کے روزے اور قیام قبول فرمائے', from: 'منجانب', brand: 'مصحفی', rtl: 1 },
    bn: { label: 'রমজান মোবারক', g: 'রমজান কারীম', sub: 'আল্লাহ আপনার রোজা ও নামাজ কবুল করুন', from: 'শুভেচ্ছান্তে', brand: 'Mushafi' },
    tr: { label: 'Ramazanınız mübarek olsun', g: 'Hayırlı Ramazanlar', sub: 'Allah oruçlarınızı ve ibadetlerinizi kabul etsin', from: 'Sevgilerle', brand: 'Mushafi' },
    fr: { label: 'Ramadan Moubarak', g: 'Ramadan Karim', sub: 'Qu’Allah accepte votre jeûne et vos prières', from: 'De la part de', brand: 'Mushafi' },
    am: { label: 'የተባረከ ወር ይሁንላችሁ', g: 'ረመዷን ከሪም', sub: 'አላህ ጾማችሁንና ሶላታችሁን ይቀበል', from: 'ከልብ ምኞት ከ', brand: 'Mushafi' },
    ru: { label: 'Благословенного месяца', g: 'Рамадан Карим', sub: 'Да примет Аллах ваш пост и молитвы', from: 'С любовью от', brand: 'Mushafi' }
  };
  const LANG_NAMES = { ar: 'العربية', en: 'English', ur: 'اردو', bn: 'বাংলা', tr: 'Türkçe', fr: 'Français', am: 'አማርኛ', ru: 'Русский' };
  const uiLang = () => safe(() => uiLocale()) || 'ar';

  /* ---------- saved choices ---------- */
  const KEY = 'ramadanCards';
  function load() { const s = safe(() => JSON.parse(localStorage.getItem(KEY) || '{}')) || {}; return Object.assign({ name: '', from: true, fmt: 'snap', k: TPL[0].k, font: '', color: '', fx: 'none', size: 1, pos: {}, lang: '', lay: 'classic', ph: 0, tfont: '' }, s) }
  function save() { safe(() => localStorage.setItem(KEY, JSON.stringify(S))) }
  let S = load();
  const cardLang = () => WORDS[S.lang] ? S.lang : (WORDS[uiLang()] ? uiLang() : 'ar');

  /* ---------- «جديد»: shown until the third day of Ramadan, then gone for good ---------- */
  function isNew() {
    if (safe(() => localStorage.getItem('ramadanCardsNewGone')) === '1') return false;
    const st = safe(() => window.SeasonEngine?.state('ramadan'));
    if (!st) return true;
    const gone = (st.phase === 'live' && st.day >= 3) || ['eid', 'after', 'closed'].includes(st.phase);
    if (gone && !st.preview) { safe(() => localStorage.setItem('ramadanCardsNewGone', '1')); return false }
    return !gone;
  }

  /* ---------- drawing ---------- */
  const imgs = {};
  function photo(k) { return imgs[k] || (imgs[k] = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = DIR + k + '.jpg' })) }
  const fontsReady = {};
  function loadFonts(list) {
    return Promise.all(list.map(f => fontsReady[f] || (fontsReady[f] = safe(() => Promise.all([document.fonts.load(`80px "${fam(f)}"`, 'رمضان كريم Ramadan'), document.fonts.load('600 40px AppArabic')]).catch(() => {})) || Promise.resolve())));
  }
  const fam = f => f === 'App' ? 'AppArabic' : 'RC ' + f;
  const stack = f => `"${fam(f)}", AppArabic, UiBengali, UiEthiopic, system-ui, sans-serif`;
  const uiStack = 'AppArabic, UiBengali, UiEthiopic, system-ui, sans-serif';

  function cover(g, im, x, y, w, h, fx = .5, fy = .5) {
    const r = Math.max(w / im.width, h / im.height), sw = w / r, sh = h / r;
    g.drawImage(im, (im.width - sw) * fx, (im.height - sh) * fy, sw, sh, x, y, w, h);
  }
  function rrect(g, x, y, w, h, r) {  // a rounded rectangle path, drawn by hand for older web views
    r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})` }
  function fitFont(g, text, size, max, family, weight = '') {
    let s = size; g.font = `${weight}${s}px ${family}`;
    while (s > 12 && g.measureText(text).width > max) { s *= .94; g.font = `${weight}${s}px ${family}` }
    return s;
  }

  /* Draws one card. o: {name, from, font, color, fx, size, pos:[x,y] or null, lang}. Returns the name's box (card px). */
  async function draw(canvas, t, fmt, o, scale = 1) {
    const [W, H] = SIZES[fmt], L = fmt === 'x';
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    const g = canvas.getContext('2d'); g.setTransform(scale, 0, 0, scale, 0, 0);
    const words0 = WORDS[o.lang] || WORDS.ar, dk = t.tone === 'd';
    const words = words0 === WORDS.ar && PHRASES[o.ph] ? Object.assign({}, words0, PHRASES[o.ph]) : words0;
    const titleFont = o.tfont || t.g;
    const nameFont = o.font || t.nm;
    const [im] = await Promise.all([photo(t.k), loadFonts([titleFont, nameFont])]);
    g.fillStyle = t.bg; g.fillRect(0, 0, W, H);
    if (im) {
      if (L) {
        const iw = W * .5;
        // the rest of the card is the photo's own sky: its top third, softened into a top-to-bottom wash
        const s1 = document.createElement('canvas'); s1.width = 16; s1.height = 6; s1.getContext('2d').drawImage(im, im.width * .25, 0, im.width * .65, im.height * .3, 0, 0, 16, 6);
        const s2 = document.createElement('canvas'); s2.width = 1; s2.height = 6; s2.getContext('2d').drawImage(s1, 0, 0, 1, 6);
        g.drawImage(s2, 0, 0, W, H);
        const c = document.createElement('canvas'); c.width = Math.round(iw * scale); c.height = Math.round(H * scale);
        const cg = c.getContext('2d'); cg.scale(scale, scale); cover(cg, im, 0, 0, iw, H, t.xo[0], t.xo[1]);
        cg.globalCompositeOperation = 'destination-in'; const lg = cg.createLinearGradient(0, 0, iw, 0); lg.addColorStop(.6, '#000'); lg.addColorStop(1, 'rgba(0,0,0,0)'); cg.fillStyle = lg; cg.fillRect(0, 0, iw, H);
        g.drawImage(c, 0, 0, iw, H);
      } else if (t.sc) {
        const iw = W * t.sc, ih = iw * im.height / im.width, top = t.ty ?? H * .05, c = document.createElement('canvas');
        c.width = Math.round(iw * scale); c.height = Math.round(ih * scale);
        const cg = c.getContext('2d'); cg.scale(scale, scale); cg.drawImage(im, 0, 0, iw, ih);
        cg.globalCompositeOperation = 'destination-in'; cg.translate(iw / 2, ih / 2); cg.scale(1, ih / iw);
        const rg = cg.createRadialGradient(0, 0, 0, 0, 0, iw / 2); rg.addColorStop(.82, '#000'); rg.addColorStop(1, 'rgba(0,0,0,0)'); cg.fillStyle = rg; cg.fillRect(-iw / 2, -iw / 2, iw, iw);
        g.drawImage(c, (W - iw) / 2, top, iw, ih);
      } else if (t.ty != null) {
        const ih = W * im.height / im.width;
        if (t.mask === 'top') {
          const c = document.createElement('canvas'); c.width = Math.round(W * scale); c.height = Math.round(ih * scale);
          const cg = c.getContext('2d'); cg.scale(scale, scale); cg.drawImage(im, 0, 0, W, ih);
          cg.globalCompositeOperation = 'destination-in'; const lg = cg.createLinearGradient(0, 0, 0, ih); lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(.14, '#000'); cg.fillStyle = lg; cg.fillRect(0, 0, W, ih);
          g.drawImage(c, 0, t.ty, W, ih);
        } else g.drawImage(im, 0, t.ty, W, ih);
      } else cover(g, im, 0, 0, W, H, ...(t.sy || [.5, .5]));
      if (t.grad && !L) {
        const top = t.pos === 'top', lg = g.createLinearGradient(0, top ? 0 : H, 0, top ? H * .45 : H * .55);
        lg.addColorStop(0, t.bg); lg.addColorStop(.49, hexA(t.bg, .8)); lg.addColorStop(1, hexA(t.bg, 0)); g.fillStyle = lg; g.fillRect(0, 0, W, H);
      }
    }
    // the words, in the layout picked (LAYOUTS), always inside the photo's empty space: above the scene on Snap,
    // the right half on X. A layout taller than that space is drawn smaller, never over the scene.
    const lay = LAYOUTS.some(l => l[0] === o.lay) ? o.lay : 'classic', G = L ? 1 : (t.gs || 1);
    const ink = dk ? '#2a2219' : '#fbf3e6', sub = dk ? 'rgba(42,34,25,.72)' : 'rgba(251,243,230,.8)';
    const end = words.rtl ? -1 : 1, side = lay === 'side';
    // side: every line starts at one edge (the reading side), with a gold rule beside it
    let cx = L ? W - W * .26 : W / 2, maxW = L ? W * .46 : W * (t.mw || .86);  // mw: a narrower text column for framed photos
    if (side) { maxW = L ? W * .4 : W * Math.min(.76, (t.mw || 1) - .06); cx = L ? (words.rtl ? W * .93 : W * .55) : W / 2 + (words.rtl ? 1 : -1) * Math.min(W * .38, (maxW + W * .06) / 2) }
    g.textAlign = side ? 'start' : 'center'; g.textBaseline = 'middle'; g.direction = words.rtl ? 'rtl' : 'ltr';
    const gFam = stack(titleFont), nFam = stack(nameFont), name = String(o.name || '').trim(), showName = !!name, showFrom = showName && o.from !== false;
    const top0 = L ? 0 : t.py ? H * t.py : t.pos === 'top' ? H * (t.gs ? .045 : .075) : 0;
    const room = (L ? H * .84 : t.pos === 'top' ? H * (t.zb || .52) - top0 : H * .45);
    let box = null;
    const build = (S1, lean) => {
      const rows = [], add = (h, mt, fn) => rows.push({ h, mt: mt || 0, fn });
      const fromAt = (x, y) => { g.font = `600 ${36 * S1}px ${uiStack}`; g.fillStyle = o.color && o.fx !== 'gold' ? o.color : t.acc; g.fillText(words.from, x, y) };
      const label = () => {
        if (lean) return;  // dropped first when the space is tight, so the rest stays large
        const ls = fitFont(g, words.label, 46 * S1, maxW * .8, uiStack, '600 ');
        add(ls * 1.45, 0, cy => { g.font = `600 ${ls}px ${uiStack}`; g.fillStyle = t.acc; g.fillText(words.label, cx, cy) });
      };
      const title = (k = 1) => {
        const gs = fitFont(g, words.g, (titleFont === 'Lalezar' || titleFont === 'Rakkas' ? 150 : titleFont === 'Jomhuria' ? 220 : 165) * S1 * G * k, maxW, gFam);
        add(gs * 1.25, 10 * S1, cy => { g.font = `${gs}px ${gFam}`; g.fillStyle = ink; g.fillText(words.g, cx, cy) });
      };
      const subline = () => {
        const ss = fitFont(g, words.sub, 56 * S1, maxW, uiStack, '600 ');
        add(ss * 1.45, 12 * S1, cy => { g.font = `600 ${ss}px ${uiStack}`; g.fillStyle = sub; g.fillText(words.sub, cx, cy) });
      };
      const from = mt => add(36 * S1 * 1.4, mt, cy => { if (!o.pos) fromAt(cx, cy) });
      const plainName = mt => {
        const ns = fitFont(g, name, 120 * S1 * G * (o.size || 1), L ? W * .9 : W * .92, nFam), h = ns * 1.5;
        add(h, mt, cy => {
          g.font = `${ns}px ${nFam}`;
          const w = g.measureText(name).width, px = o.pos ? o.pos[0] * W : cx, py = o.pos ? o.pos[1] * H : cy;
          const bx = side ? (words.rtl ? px - w : px) : px - w / 2;
          box = { x: bx - ns * .25, y: py - h / 2, w: w + ns * .5, h, cx: px, cy: py };
          nameText(g, name, px, py, ns, o.color || t.acc, o.fx, w);
          if (o.pos && showFrom) fromAt(px, py - h / 2 - 36 * S1 * .6);  // a moved name takes «تهنئة من» along
        });
      };
      // the name in a capsule: the template's colour (or the one picked), the words in whatever reads on it
      const pillName = mt => {
        const ns = fitFont(g, name, 78 * S1 * (o.size || 1), maxW * .78, nFam), ph = ns * 1.75;
        add(ph, mt, cy => {
          g.font = `${ns}px ${nFam}`;
          const w = g.measureText(name).width, pw = Math.max(w + ns * 1.7, maxW * .5), px = o.pos ? o.pos[0] * W : side ? cx + end * pw / 2 : cx, py = o.pos ? o.pos[1] * H : cy;
          box = { x: px - pw / 2, y: py - ph / 2, w: pw, h: ph, cx: px, cy: py };
          const fill = o.color || t.acc, n = parseInt(fill.slice(1), 16), lum = .299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255);
          g.save();
          if (o.fx === 'gold') { const lg = g.createLinearGradient(0, py - ph / 2, 0, py + ph / 2); lg.addColorStop(0, '#f3d892'); lg.addColorStop(1, '#b08236'); g.fillStyle = lg }
          else g.fillStyle = fill;
          if (o.fx === 'glow') { g.shadowColor = fill; g.shadowBlur = ph * .5 } else if (o.fx === 'shadow' || o.fx === 'gold') { g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = ph * .25; g.shadowOffsetY = ph * .08 }
          rrect(g, px - pw / 2, py - ph / 2, pw, ph, ph / 2); g.fill(); g.restore();
          g.font = `${ns}px ${nFam}`; g.fillStyle = o.fx === 'gold' || lum > 150 ? '#1f1810' : '#fffaf0'; g.save(); g.textAlign = 'center'; g.fillText(name, px, py + ns * .04); g.restore();
          if (o.pos && showFrom) fromAt(px, py - ph / 2 - 36 * S1 * .9);
        });
      };
      // «رمضان» large and «كريم» smaller under its end, as one piece
      const stacked = (mt, k = 1) => {
        const parts = words.g.split(' ');
        if (parts.length > 2) { rows.push({ h: 0, mt, fn: () => {} }); return title(1.1) }  // «كل عام وأنتم بخير» reads as one line, not one big word
        const big = parts[0], small = parts.slice(1).join(' ');
        const bs = fitFont(g, big, 250 * S1 * G * k, maxW * .96, gFam), ss = small ? fitFont(g, small, bs * .5, maxW * .7, gFam) : 0, deep = /Ruqaa|Rakkas|Lalezar|Gulzar|Katibeh/.test(titleFont) ? 1.2 : .98, h = bs * deep + ss * .9;
        add(h, mt, cy => {
          const y0 = cy - h / 2;
          g.font = `${bs}px ${gFam}`; g.fillStyle = t.acc; g.fillText(big, cx, y0 + bs * .55);
          if (!small) return;
          const bw = g.measureText(big).width; g.font = `${ss}px ${gFam}`;
          const sw = g.measureText(small).width, sx = cx + end * Math.min(bw * .14, Math.max(0, bw / 2 - sw / 2));
          g.fillStyle = ink; g.fillText(small, sx, y0 + bs * deep + ss * .4);
        });
      };
      const ornament = mt => add(24 * S1, mt, cy => {
        const r = 7 * S1, len = maxW * .2; g.fillStyle = t.acc;
        g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.fill();
        for (const sd of [-1, 1]) { const x0 = cx + sd * r * 2.2, x1 = x0 + sd * len, lg = g.createLinearGradient(x1, 0, x0, 0); lg.addColorStop(0, hexA(t.acc, 0)); lg.addColorStop(1, t.acc); g.fillStyle = lg; g.fillRect(Math.min(x0, x1), cy - .75, len, 1.5) }
      });
      // the greeting on two even lines
      const greeting = () => {
        const ws = words.sub.split(' '); let best = [words.sub, ''], diff = 1e9;
        g.font = `600 ${74 * S1}px ${uiStack}`;
        for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '), d = Math.abs(g.measureText(a).width - g.measureText(b).width); if (d < diff) { diff = d; best = [a, b] } }
        const lines = best.filter(Boolean), fs = Math.min(...lines.map(l => fitFont(g, l, 74 * S1, maxW * .92, uiStack, '600 ')));
        add(fs * 1.45 * lines.length, 0, cy => { g.font = `600 ${fs}px ${uiStack}`; g.fillStyle = dk ? 'rgba(42,34,25,.86)' : 'rgba(251,243,230,.92)'; lines.forEach((l, i) => g.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * fs * 1.45)) });
      };
      if (lay === 'side') {
        label(); title(1.05); subline();
        if (showFrom) from(46 * S1);
        if (showName) plainName(showFrom ? 0 : 42 * S1);
      } else if (lay === 'stack') {
        greeting();
        if (showFrom) from(34 * S1);
        if (showName) pillName(showFrom ? 4 * S1 : 34 * S1);
        stacked(30 * S1);
      } else if (lay === 'calm') {
        title(1.15); ornament(20 * S1);
        if (showFrom) from(30 * S1);
        if (showName) plainName(showFrom ? 0 : 30 * S1);
      } else {
        label(); title(); subline();
        if (showFrom) from(50 * S1);
        if (showName) plainName(showFrom ? 0 : 46 * S1);
      }
      return rows;
    };
    const S0 = L ? .72 : 1, sum = rs => rs.reduce((a, r) => a + r.h + r.mt, 0);
    let rows = build(S0), total = sum(rows);
    if (total > room * 1.15) { const r2 = build(S0, 1), t2 = sum(r2); if (t2 < total) { rows = r2; total = t2 } }
    if (total > room) { const k = room / total, lean = rows.length < build(S0).length; rows = build(S0 * k, lean); total = sum(rows) }
    let y = L ? (H - total) / 2 : t.pos === 'top' ? top0 : H - H * .085 - total;
    const y0 = y;
    for (const r of rows) { y += r.mt; r.fn(y + r.h / 2); y += r.h }
    if (side) {  // the gold rule along the reading edge
      const x = cx - end * 26 * S0, lg = g.createLinearGradient(0, y0, 0, y);
      lg.addColorStop(0, hexA(t.acc, 0)); lg.addColorStop(.2, t.acc); lg.addColorStop(.8, t.acc); lg.addColorStop(1, hexA(t.acc, 0));
      g.fillStyle = lg; g.fillRect(x - 1.5, y0, 3, y - y0);
    }
    g.textAlign = 'center';
    // «مصحفي» under the card
    g.globalAlpha = .55; g.font = `600 ${22 * S0}px ${uiStack}`; g.fillStyle = ink; g.direction = words.rtl ? 'rtl' : 'ltr';
    g.fillText(words.brand, L ? cx : W / 2, L ? H - 44 : H - 56); g.globalAlpha = 1;
    return box;
  }
  function nameText(g, name, x, y, size, color, fx, w) {
    g.save();
    if (fx === 'gold') { const lg = g.createLinearGradient(0, y - size / 2, 0, y + size / 2); lg.addColorStop(0, '#f8e3a6'); lg.addColorStop(.5, '#d4a84c'); lg.addColorStop(1, '#9a6b23'); g.fillStyle = lg; g.shadowColor = 'rgba(80,50,10,.35)'; g.shadowBlur = size * .08; g.shadowOffsetY = size * .03 }
    else { g.fillStyle = color; if (fx === 'glow') { g.shadowColor = color; g.shadowBlur = size * .35 } else if (fx === 'shadow') { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = size * .12; g.shadowOffsetY = size * .05 } }
    g.fillText(name, x, y);
    if (fx === 'glow') { g.shadowBlur = size * .12; g.fillText(name, x, y) }
    g.restore();
  }
  const opts = (k, fmt) => ({ name: S.name, from: S.from, font: S.font, color: S.color, fx: S.fx, size: S.size, pos: S.pos[k + '|' + fmt] || null, lang: cardLang(), lay: S.lay, ph: S.ph, tfont: S.tfont });

  /* ---------- share / save ---------- */
  async function deliver(action) {
    const t = byKey(S.k), c = document.createElement('canvas');
    await draw(c, t, S.fmt, opts(t.k, S.fmt), 1);
    const data = c.toDataURL('image/jpeg', .92), name = `Mushafi-Ramadan-${S.fmt}.jpg`;
    const method = action === 'save' ? 'hajjSaveFile' : 'hajjShareFile';
    try { if (typeof window.AndroidReader?.[method] === 'function') { AndroidReader[method](data, 'image/jpeg', name); return } } catch (e) {}
    try {
      if (action !== 'save' && navigator.canShare) {
        const blob = await (await fetch(data)).blob(), file = new File([blob], name, { type: 'image/jpeg' });
        if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return }
      }
    } catch (e) { if (e.name === 'AbortError') return }
    const a = document.createElement('a'); a.href = data; a.download = name; document.body.append(a); a.click(); a.remove();
    safe(() => showSmallNotice('حُفظت الصورة'));
  }

  /* ---------- the gallery ---------- */
  let cat = 'all', drawSerial = 0;
  const seg = () => `<div class="rc-seg" role="radiogroup" aria-label="مقاس البطاقة">${[['snap', 'سناب', '9:16'], ['x', 'X', '16:9']].map(([v, t, r]) => `<button type="button" role="radio" data-fmt="${v}" aria-checked="${S.fmt === v}" class="${S.fmt === v ? 'on' : ''}"><b>${t}</b><bdi>${r}</bdi></button>`).join('')}</div>`;
  function paintThumbs(root, sel, scale) {
    const mine = ++drawSerial;
    // One card per frame, so opening the gallery or switching size never stalls the page.
    const list = [...root.querySelectorAll(sel)];
    (async () => { for (const cv of list) { if (mine !== drawSerial) return; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); if (mine !== drawSerial || !cv.isConnected) return; const t = byKey(cv.dataset.k); await draw(cv, t, S.fmt, Object.assign(opts(t.k, S.fmt), { name: S.name || T('اسمك') }), scale); cv.closest('.rc-thumb')?.classList.add('ready'); } })();
  }
  window.ramadanCardsHome = function () {
    enterSection('rcards', 'n-more');
    const list = TPL.filter(t => cat === 'all' || t.c === cat);
    app.innerHTML = `<div class="rc">${sectionHeading('بطاقات رمضان', 'هنّئ أحبابك باسمك', 'moreHome()')}
      <section class="rc-hero"><div><b>هنّئ أحبابك باسمك</b><small>اختر قالبًا، اكتب اسمك، وشاركه مباشرة</small></div><span class="rc-hero-w" translate="no">رمضان</span></section>
      ${seg()}
      <div class="rc-chips" role="tablist">${CATS.map(([v, t]) => `<button type="button" role="tab" data-cat="${v}" aria-selected="${cat === v}" class="${cat === v ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="rc-grid ${S.fmt}">${list.map((t, i) => `<button type="button" class="rc-thumb" style="--i:${i}" data-open="${t.k}"><span class="rc-frame"><canvas data-k="${t.k}" aria-hidden="true"></canvas></span><b>${t.n}</b></button>`).join('')}</div>
    </div>`;
    app.querySelectorAll('[data-fmt]').forEach(b => b.onclick = () => { if (S.fmt === b.dataset.fmt) return; S.fmt = b.dataset.fmt; save(); ramadanCardsHome() });
    app.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { cat = b.dataset.cat; ramadanCardsHome() });
    app.querySelectorAll('[data-open]').forEach(b => b.onclick = () => ramadanCardsEdit(b.dataset.open));
    safe(() => uiLocalize(app)); safe(revealSection);
    paintThumbs(app, '.rc-grid canvas', S.fmt === 'x' ? .3 : .33);
  };

  /* ---------- the editor ---------- */
  let tab = 'lay', ftarget = 'title', box = null, painting = 0, again = false;
  window.ramadanCardsEdit = function (k) {
    if (k) S.k = byKey(k).k; save();
    enterSection('rcards-edit', 'n-more');
    const t = byKey(S.k), showLang = uiLang() !== 'ar';
    app.innerHTML = `<div class="rc rc-ed">${sectionHeading('تصميم البطاقة', '', 'ramadanCardsHome()')}
      ${seg()}
      <div class="rc-stage ${S.fmt}"><div class="rc-canvas"><canvas id="rcCard" aria-label="معاينة البطاقة" role="img"></canvas><div class="rc-sel" hidden></div></div><span class="rc-hint">اسحب الاسم لتغيير مكانه</span></div>
      <div class="rc-strip">${TPL.map(x => `<button type="button" class="rc-mini ${x.k === t.k ? 'on' : ''}" data-k="${x.k}" aria-label="${esc(x.n)}"><canvas data-k="${x.k}"></canvas></button>`).join('')}</div>
      <div class="rc-name"><label class="rc-in"><input id="rcName" maxlength="24" autocomplete="off" placeholder="اسمك" value="${esc(S.name)}" dir="auto"></label>
        <button type="button" class="rc-tg ${S.from ? 'on' : ''}" id="rcFrom" role="switch" aria-checked="${S.from}"><span>«تهنئة من»</span><i></i></button></div>
      ${showLang ? `<div class="rc-lang"><span>لغة البطاقة</span>${[uiLang(), 'ar'].filter((v, i, a) => WORDS[v] && a.indexOf(v) === i).map(v => `<button type="button" data-lang="${v}" class="${cardLang() === v ? 'on' : ''}" translate="no">${LANG_NAMES[v]}</button>`).join('')}</div>` : ''}
      <div class="rc-tabs" role="tablist">${[['lay', 'التنسيق'], ['text', 'العبارة'], ['font', 'الخط'], ['color', 'اللون'], ['size', 'الحجم'], ['place', 'المكان']].map(([v, l]) => `<button type="button" role="tab" data-tab="${v}" aria-selected="${tab === v}" class="${tab === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="rc-panel" id="rcPanel"></div>
      <div class="rc-actions"><button type="button" class="rc-go" id="rcShare">${I('share')}<span>مشاركة</span></button><button type="button" class="rc-sv" id="rcSave">${I('download')}<span>حفظ في الصور</span></button></div>
    </div>`;
    const cv = app.querySelector('#rcCard'), sel = app.querySelector('.rc-sel');
    const paint = async () => {
      if (painting) { again = true; return } painting = 1;
      do {
        again = false; const t = byKey(S.k);
        box = await draw(cv, t, S.fmt, opts(t.k, S.fmt), 1);
        const [W, H] = SIZES[S.fmt];
        if (box) { sel.hidden = false; Object.assign(sel.style, { left: box.x / W * 100 + '%', top: box.y / H * 100 + '%', width: box.w / W * 100 + '%', height: box.h / H * 100 + '%' }) } else sel.hidden = true;
      } while (again);
      painting = 0;
    };
    const panel = () => {
      const p = app.querySelector('#rcPanel'), t = byKey(S.k), cur = S.font || t.nm, nm = esc(S.name.trim() || T('اسمك'));
      if (tab === 'lay') p.innerHTML = `<div class="rc-lays">${LAYOUTS.map(([v, l]) => `<button type="button" data-lay="${v}" class="${(S.lay || 'classic') === v ? 'on' : ''}"><canvas data-lay="${v}" aria-hidden="true"></canvas><small>${l}</small></button>`).join('')}</div>`;
      else if (tab === 'text') p.innerHTML = cardLang() === 'ar'
        ? `<div class="rc-phr">${PHRASES.map((x, i) => `<button type="button" data-ph="${i}" class="${(S.ph || 0) === i ? 'on' : ''}"><small>${esc(x.label)}</small><b>${esc(x.g)}</b><span>${esc(x.sub)}</span></button>`).join('')}</div>`
        : `<p class="rc-note">العبارات المتعددة متاحة في البطاقة العربية</p>`;
      else if (tab === 'font') {
        const tCur = S.tfont || t.g, ph = cardLang() === 'ar' ? (PHRASES[S.ph] || PHRASES[0]).g : (WORDS[cardLang()] || WORDS.ar).g, title = ftarget === 'title';
        p.innerHTML = `<div class="rc-ftg">${[['title', 'خط العنوان'], ['name', 'خط الاسم']].map(([v, l]) => `<button type="button" data-ft="${v}" class="${ftarget === v ? 'on' : ''}">${l}</button>`).join('')}</div>
          <div class="rc-fonts">${FONTS.filter(([f]) => !title || f !== 'App').map(([f, l]) => `<button type="button" data-font="${f}" class="${(title ? tCur : cur) === f ? 'on' : ''}"><span style="font-family:${esc(stack(f))}" translate="no">${title ? esc(ph) : nm}</span><small>${l}</small></button>`).join('')}</div>`;
      }
      else if (tab === 'color') p.innerHTML = `<div class="rc-sw">${COLORS.map(c => `<button type="button" data-color="${c}" class="${S.color === c ? 'on' : ''}${c ? '' : ' auto'}" style="--c:${c || t.acc}" aria-label="${c ? c : T('لون القالب')}"></button>`).join('')}<label class="rc-pick" aria-label="لون آخر"><input type="color" id="rcPick" value="${/^#[0-9a-f]{6}$/i.test(S.color) ? S.color : t.acc}"></label></div>
        <div class="rc-fx">${EFFECTS.map(([v, l]) => `<button type="button" data-fx="${v}" class="${S.fx === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      else if (tab === 'size') p.innerHTML = `<div class="rc-size"><span>صغير</span><input type="range" id="rcSize" min="0.6" max="1.6" step="0.05" value="${S.size}" aria-label="حجم الاسم"><span>كبير</span></div>`;
      else p.innerHTML = `<div class="rc-place"><p>اسحب الاسم على البطاقة إلى المكان الذي تحبه</p><button type="button" id="rcReset">${I('repeat')}<span>إعادة الاسم لمكانه</span></button></div>`;
      p.querySelectorAll('button[data-lay]').forEach(b => b.onclick = () => { S.lay = b.dataset.lay; save(); panel(); paint(); paintThumbs(app, '.rc-mini canvas', .1) });
      p.querySelectorAll('canvas[data-lay]').forEach(c => draw(c, t, S.fmt, Object.assign(opts(t.k, S.fmt), { lay: c.dataset.lay, pos: null }), .09));
      p.querySelectorAll('[data-font]').forEach(b => b.onclick = () => {
        if (ftarget === 'title') S.tfont = b.dataset.font === t.g ? '' : b.dataset.font; else S.font = b.dataset.font === t.nm ? '' : b.dataset.font;
        save(); panel(); paint(); if (ftarget === 'title') paintThumbs(app, '.rc-mini canvas', .1);
      });
      p.querySelectorAll('[data-ft]').forEach(b => b.onclick = () => { ftarget = b.dataset.ft; panel() });
      p.querySelectorAll('[data-ph]').forEach(b => b.onclick = () => { S.ph = +b.dataset.ph; save(); panel(); paint(); paintThumbs(app, '.rc-mini canvas', .1) });
      p.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { S.color = b.dataset.color; if (S.fx === 'gold') S.fx = 'none'; save(); panel(); paint() });
      p.querySelectorAll('[data-fx]').forEach(b => b.onclick = () => { S.fx = b.dataset.fx; save(); panel(); paint() });
      const pick = p.querySelector('#rcPick'); if (pick) pick.oninput = () => { S.color = pick.value; if (S.fx === 'gold') S.fx = 'none'; save(); paint() };
      const sz = p.querySelector('#rcSize'); if (sz) sz.oninput = () => { S.size = +sz.value; save(); paint() };
      const rs = p.querySelector('#rcReset'); if (rs) rs.onclick = () => { delete S.pos[S.k + '|' + S.fmt]; save(); paint() };
      safe(() => uiLocalize(p));
    };
    app.querySelectorAll('[data-fmt]').forEach(b => b.onclick = () => { if (S.fmt === b.dataset.fmt) return; S.fmt = b.dataset.fmt; save(); ramadanCardsEdit() });
    app.querySelectorAll('.rc-mini').forEach(b => b.onclick = () => { if (S.k === b.dataset.k) return; S.k = b.dataset.k; save(); app.querySelectorAll('.rc-mini').forEach(x => x.classList.toggle('on', x === b)); panel(); paint() });
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; app.querySelectorAll('[data-tab]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b) }); panel() });
    app.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { S.lang = b.dataset.lang; save(); app.querySelectorAll('[data-lang]').forEach(x => x.classList.toggle('on', x === b)); paint(); paintThumbs(app, '.rc-mini canvas', .1) });
    const nameIn = app.querySelector('#rcName');
    nameIn.oninput = () => { S.name = nameIn.value.slice(0, 24); save(); paint(); if (tab === 'font') panel() };
    nameIn.onchange = () => paintThumbs(app, '.rc-mini canvas', .1);
    const fromB = app.querySelector('#rcFrom');
    fromB.onclick = () => { S.from = !S.from; fromB.classList.toggle('on', S.from); fromB.setAttribute('aria-checked', S.from); save(); paint() };
    app.querySelector('#rcShare').onclick = () => deliver('share');
    app.querySelector('#rcSave').onclick = () => deliver('save');
    // drag the name
    let drag = null;
    cv.addEventListener('pointerdown', e => {
      if (!box) return; const r = cv.getBoundingClientRect(), [W, H] = SIZES[S.fmt], x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
      const pad = W * .03; if (x < box.x - pad || x > box.x + box.w + pad || y < box.y - pad || y > box.y + box.h + pad) return;
      drag = { dx: x - box.cx, dy: y - box.cy, r }; cv.setPointerCapture(e.pointerId); sel.classList.add('drag'); e.preventDefault();
    });
    cv.addEventListener('pointermove', e => {
      if (!drag) return; const [W, H] = SIZES[S.fmt], r = drag.r;
      const x = Math.min(.95, Math.max(.05, ((e.clientX - r.left) / r.width * W - drag.dx) / W)), y = Math.min(.96, Math.max(.04, ((e.clientY - r.top) / r.height * H - drag.dy) / H));
      S.pos[S.k + '|' + S.fmt] = [+x.toFixed(4), +y.toFixed(4)]; paint();
    });
    const end = () => { if (!drag) return; drag = null; sel.classList.remove('drag'); save(); safe(() => window.AndroidReader?.haptic?.(0)) };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    safe(() => uiLocalize(app)); safe(revealSection);
    panel(); paint(); paintThumbs(app, '.rc-mini canvas', .1);
    requestAnimationFrame(() => safe(() => app.querySelector('.rc-mini.on')?.scrollIntoView({ inline: 'center', block: 'nearest' })));
  };

  /* the tile in «المزيد» */
  window.ramadanCardsTile = function (i) {
    const art = safe(() => hxArt('hx-rcard', `<rect x="12" y="7.5" width="20" height="29" rx="3.2" fill="$G" transform="rotate(-8 22 22)"/><path d="M24.6 14.2a5.6 5.6 0 1 0 4 9.4 4.6 4.6 0 0 1-4-9.4z" fill="#fff" fill-opacity=".9" transform="rotate(-8 22 22)"/><path d="M16 29.6h11M17.6 32.6h7.6" stroke="#fff" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round" transform="rotate(-8 22 22)"/>`)) || `<span class="mo-tic">${I('share')}</span>`;
    return `<button class="mo-tile mo-glass rc-tile" type="button" style="--i:${i}" onclick="ramadanCardsHome()">${art}${isNew() ? '<span class="rc-new">جديد</span>' : ''}<span class="mo-tt"><b>بطاقات رمضان</b><small>هنّئ أحبابك باسمك</small></span></button>`;
  };
  window.ramadanCardsIsNew = isNew;
  window.__rcDraw = draw; window.__rcTemplates = TPL;
})();
