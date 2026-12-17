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
     (full width) · sc: the photo shrunk to that share of the width with soft edges · xo: the photo's focus on the X card */
  const TPL = [
    { k: 'kaaba-sand', n: 'كعبة رملية', c: 'makkah', bg: '#f7ede1', pos: 'top', tone: 'd', acc: '#a8834a', g: 'Amiri', nm: 'Aref Ruqaa', xo: [.5, .75] },
    { k: 'lantern', n: 'قنديل ومصحف', c: 'lanterns', bg: '#020200', ty: 305, mask: 'top', pos: 'top', tone: 'l', acc: '#d9b26a', g: 'Reem Kufi', nm: 'Aref Ruqaa', xo: [.5, .85] },
    { k: 'madinah-sand', n: 'المدينة مائية', c: 'madinah', bg: '#f2ddc2', pos: 'top', tone: 'd', acc: '#7a4b22', g: 'Amiri', nm: 'Aref Ruqaa', xo: [.5, .55], grad: 1 },
    { k: 'desert', n: 'واحة الصحراء', c: 'mosques', bg: '#050e13', pos: 'top', tone: 'l', acc: '#f0c48a', g: 'Reem Kufi', nm: 'Aref Ruqaa', xo: [.5, .5], sy: [.5, .3] },
    { k: 'makkah-collage', n: 'مكة الحديثة', c: 'makkah', bg: '#f1eada', ty: 0, pos: 'bottom', tone: 'd', acc: '#9a6b2c', g: 'Rakkas', nm: 'Aref Ruqaa', xo: [.4, .25] },
    { k: 'window', n: 'نافذة البدر', c: 'mosques', bg: '#010204', sc: .74, ty: -40, pos: 'bottom', tone: 'l', acc: '#f2c88f', g: 'Amiri', nm: 'Aref Ruqaa', xo: [.5, .5] },
    { k: 'paper-sand', n: 'قصاصة رملية', c: 'simple', bg: '#dcc4a7', sc: .66, ty: 20, pos: 'bottom', tone: 'd', acc: '#7d5a32', g: 'Reem Kufi', nm: 'Aref Ruqaa', xo: [.5, .4] },
    { k: 'madinah-ink', n: 'المدينة بالحبر', c: 'madinah', bg: '#fafbfd', ty: -200, pos: 'bottom', tone: 'd', acc: '#1e6b52', g: 'Aref Ruqaa', nm: 'El Messiri', xo: [.6, .45] },
    { k: 'arch', n: 'محراب أبيض', c: 'simple', bg: '#e2e1df', pos: 'top', tone: 'd', acc: '#9c7a3c', g: 'El Messiri', nm: 'Amiri', xo: [.5, .8] },
    { k: 'aqsa', n: 'القدس', c: 'mosques', bg: '#e5e5e5', ty: -260, pos: 'bottom', tone: 'd', acc: '#a0673a', g: 'Amiri', nm: 'Reem Kufi', xo: [.5, .5] },
    { k: 'dates', n: 'إفطار القمر', c: 'simple', bg: '#000711', ty: 150, gs: .82, pos: 'top', tone: 'l', acc: '#e6d2bd', g: 'El Messiri', nm: 'Amiri', xo: [.5, .7] },
    { k: 'paper-navy', n: 'قصاصة كحلية', c: 'simple', bg: '#dcdcde', sc: .66, ty: 20, pos: 'bottom', tone: 'd', acc: '#1f3a4a', g: 'Kufam', nm: 'El Messiri', xo: [.5, .45] },
    { k: 'haramain', n: 'الحرمان', c: 'madinah', bg: '#ffffff', ty: -220, pos: 'bottom', tone: 'd', acc: '#4d7a5c', g: 'Aref Ruqaa', nm: 'Amiri', xo: [.5, .45] },
    { k: 'clock', n: 'برج الساعة', c: 'makkah', bg: '#ffffff', ty: 150, pos: 'top', tone: 'd', acc: '#8a6a2e', g: 'Lalezar', nm: 'Aref Ruqaa', xo: [.5, .7] },
    { k: 'madinah-sky', n: 'سماء المدينة', c: 'madinah', bg: '#fefefe', ty: -130, pos: 'bottom', tone: 'd', acc: '#2f6f78', g: 'El Messiri', nm: 'Aref Ruqaa', xo: [.5, .5] },
    { k: 'lanterns-dark', n: 'فوانيس معلّقة', c: 'lanterns', bg: '#3e4148', pos: 'bottom', tone: 'l', acc: '#dcc08a', g: 'Rakkas', nm: 'Aref Ruqaa', xo: [.5, .35], grad: 1 }
  ];
  const CATS = [['all', 'الكل'], ['makkah', 'مكة'], ['madinah', 'المدينة'], ['mosques', 'مساجد'], ['lanterns', 'فوانيس'], ['simple', 'بسيطة']];
  const FONTS = [['Aref Ruqaa', 'رقعة'], ['Reem Kufi', 'كوفي'], ['El Messiri', 'مسيري'], ['Amiri', 'أميري'], ['Rakkas', 'ركّاس'], ['Lalezar', 'لاله‌زار'], ['Kufam', 'كوفام'], ['App', 'حديث']];
  const COLORS = ['', '#2a2219', '#ffffff', '#e9c27a', '#c9a35c', '#1e6b52', '#7a4b22', '#1f3a4a', '#b0485a', '#7c5cc4'];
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
  function load() { const s = safe(() => JSON.parse(localStorage.getItem(KEY) || '{}')) || {}; return Object.assign({ name: '', from: true, fmt: 'snap', k: TPL[0].k, font: '', color: '', fx: 'none', size: 1, pos: {}, lang: '' }, s) }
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
    const words = WORDS[o.lang] || WORDS.ar, dk = t.tone === 'd';
    const nameFont = o.font || t.nm;
    const [im] = await Promise.all([photo(t.k), loadFonts([t.g, nameFont])]);
    g.fillStyle = t.bg; g.fillRect(0, 0, W, H);
    if (im) {
      if (L) {
        const iw = W * .5, c = document.createElement('canvas'); c.width = Math.round(iw * scale); c.height = Math.round(H * scale);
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
    // the words
    const S1 = L ? .72 : 1, G = L ? 1 : (t.gs || 1), ink = dk ? '#2a2219' : '#fbf3e6', sub = dk ? 'rgba(42,34,25,.72)' : 'rgba(251,243,230,.8)';
    const cx = L ? W - W * .26 : W / 2, maxW = L ? W * .46 : W * .86;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = words.rtl ? 'rtl' : 'ltr';
    const gFam = stack(t.g), gSize0 = (t.g === 'Lalezar' || t.g === 'Rakkas' ? 150 : 140) * S1 * G;
    const gSize = fitFont(g, words.g, gSize0, maxW, gFam);
    const labS = fitFont(g, words.label, 30 * S1, maxW * .62, uiStack, '600 '), subS = fitFont(g, words.sub, 30 * S1, maxW, uiStack, '500 ');
    const name = String(o.name || '').trim(), showName = !!name, showFrom = showName && o.from !== false;
    const nSize0 = 110 * S1 * G * (o.size || 1), nFam = stack(nameFont), nSize = showName ? fitFont(g, name, nSize0, L ? W * .9 : W * .92, nFam) : 0;
    const rows = [['label', labS * 1.5], ['g', gSize * 1.25, 10 * S1], ['sub', subS * 1.5, 8 * S1]];
    if (showFrom) rows.push(['from', 26 * S1 * 1.5, 50 * S1]);
    if (showName) rows.push(['name', nSize * 1.5, showFrom ? 0 : 46 * S1]);
    const total = rows.reduce((a, r) => a + r[1] + (r[2] || 0), 0);
    let y = L ? (H - total) / 2 : t.pos === 'top' ? H * (t.gs ? .045 : .075) : H - H * .085 - total;
    let box = null;
    for (const [kind, h, mt] of rows) {
      y += mt || 0; const cy = y + h / 2;
      if (kind === 'label') {
        g.font = `600 ${labS}px ${uiStack}`; g.fillStyle = t.acc; g.fillText(words.label, cx, cy);
        const tw = g.measureText(words.label).width, gap = labS * .6, len = labS * 2.6;
        for (const s of [-1, 1]) { const x0 = cx + s * (tw / 2 + gap), x1 = x0 + s * len, lg = g.createLinearGradient(x1, 0, x0, 0); lg.addColorStop(0, hexA(t.acc, 0)); lg.addColorStop(1, t.acc); g.fillStyle = lg; g.fillRect(Math.min(x0, x1), cy - .75, len, 1.5) }
      } else if (kind === 'g') { g.font = `${gSize}px ${gFam}`; g.fillStyle = ink; g.fillText(words.g, cx, cy) }
      else if (kind === 'sub') { g.font = `500 ${subS}px ${uiStack}`; g.fillStyle = sub; g.fillText(words.sub, cx, cy) }
      else if (kind === 'from') { if (!o.pos) { g.font = `600 ${26 * S1}px ${uiStack}`; g.fillStyle = t.acc; g.fillText(words.from, cx, cy) } }
      else if (kind === 'name') {
        g.font = `${nSize}px ${nFam}`;
        const w = g.measureText(name).width, px = o.pos ? o.pos[0] * W : cx, py = o.pos ? o.pos[1] * H : cy;
        box = { x: px - w / 2 - nSize * .25, y: py - h / 2, w: w + nSize * .5, h, cx: px, cy: py };
        nameText(g, name, px, py, nSize, o.color || t.acc, o.fx, w);
        // a moved name takes «تهنئة من» along, just above it
        if (o.pos && showFrom) { g.font = `600 ${26 * S1}px ${uiStack}`; g.fillStyle = o.color && o.fx !== 'gold' ? o.color : t.acc; g.fillText(words.from, px, py - h / 2 - 26 * S1 * .6) }
      }
      y += h;
    }
    // «مصحفي» under the card
    g.globalAlpha = .55; g.font = `600 ${22 * S1}px ${uiStack}`; g.fillStyle = ink; g.direction = words.rtl ? 'rtl' : 'ltr';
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
  const opts = (k, fmt) => ({ name: S.name, from: S.from, font: S.font, color: S.color, fx: S.fx, size: S.size, pos: S.pos[k + '|' + fmt] || null, lang: cardLang() });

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
  let tab = 'font', box = null, painting = 0, again = false;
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
      <div class="rc-tabs" role="tablist">${[['font', 'الخط'], ['color', 'اللون'], ['size', 'الحجم'], ['place', 'المكان']].map(([v, l]) => `<button type="button" role="tab" data-tab="${v}" aria-selected="${tab === v}" class="${tab === v ? 'on' : ''}">${l}</button>`).join('')}</div>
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
      if (tab === 'font') p.innerHTML = `<div class="rc-fonts">${FONTS.map(([f, l]) => `<button type="button" data-font="${f}" class="${cur === f ? 'on' : ''}"><span style="font-family:${esc(stack(f))}" translate="no">${nm}</span><small>${l}</small></button>`).join('')}</div>`;
      else if (tab === 'color') p.innerHTML = `<div class="rc-sw">${COLORS.map(c => `<button type="button" data-color="${c}" class="${S.color === c ? 'on' : ''}${c ? '' : ' auto'}" style="--c:${c || t.acc}" aria-label="${c ? c : T('لون القالب')}"></button>`).join('')}<label class="rc-pick" aria-label="لون آخر"><input type="color" id="rcPick" value="${/^#[0-9a-f]{6}$/i.test(S.color) ? S.color : t.acc}"></label></div>
        <div class="rc-fx">${EFFECTS.map(([v, l]) => `<button type="button" data-fx="${v}" class="${S.fx === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      else if (tab === 'size') p.innerHTML = `<div class="rc-size"><span>صغير</span><input type="range" id="rcSize" min="0.6" max="1.6" step="0.05" value="${S.size}" aria-label="حجم الاسم"><span>كبير</span></div>`;
      else p.innerHTML = `<div class="rc-place"><p>اسحب الاسم على البطاقة إلى المكان الذي تحبه</p><button type="button" id="rcReset">${I('repeat')}<span>إعادة الاسم لمكانه</span></button></div>`;
      p.querySelectorAll('[data-font]').forEach(b => b.onclick = () => { S.font = b.dataset.font === t.nm ? '' : b.dataset.font; save(); panel(); paint() });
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
