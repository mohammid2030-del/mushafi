'use strict';
/* Welcome v2: on first run a loading prelude, then language, the intro pages and one setup page
   (theme, location, adhan). Settings are saved through the existing onboarding commit. */
(function () {
  const ICON = 'images/mushafi-official-icon.png';
  let st = null, timers = [], rafs = [], busyLang = false;
  const $ = s => document.querySelector('#wv2 ' + s), $$ = s => [...document.querySelectorAll('#wv2 ' + s)];
  const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t; };
  const every = (f, ms) => { const t = setInterval(f, ms); timers.push(t); return t; };
  function stopAll() { try { cancelAnimationFrame(autoRaf); } catch (e) { } timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = []; rafs.forEach(cancelAnimationFrame); rafs = []; }
  const active = () => typeof view !== 'undefined' && view === 'onboarding' && onboardingState && onboardingState.step < 7;
  const save = () => { if (!onboardingState) return; onboardingState.wv2 = { stage: st.stage === 'load' ? 'lang' : st.stage, page: st.page }; onboardingPersist(); };

  /* ---------- markup ---------- */
  const star = (R, r, n, rot) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r : R; d += (i ? 'L' : 'M') + (132 + Math.cos(a) * rr).toFixed(1) + ' ' + (132 + Math.sin(a) * rr).toFixed(1); } return d + 'Z'; };
  const geo = () => [[108, 80, 8, 0], [108, 80, 8, Math.PI / 8], [74, 54, 8, Math.PI / 16]].map(([R, r, n, o], i) => `<path d="${star(R, r, n, o)}" style="--l:900;animation-delay:${i * .25}s"/>`).join('') + '<circle cx="132" cy="132" r="64" style="--l:403;animation-delay:.8s"/><circle cx="132" cy="132" r="96" style="--l:604;animation-delay:.5s;opacity:.5"/>';
  const arrow = '<svg class="wv-flip" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1a1309" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  const HELLO = [['ar', 'مرحبًا بك'], ['en', 'Welcome'], ['fr', 'Bienvenue'], ['tr', 'Hoş geldiniz'], ['ru', 'Добро пожаловать'], ['ur', 'خوش آمدید'], ['bn', 'স্বাগতম'], ['am', 'እንኳን ደህና መጡ']];
  const LATIN = { ar: 'Arabic', en: 'English', ur: 'Urdu', bn: 'Bengali', tr: 'Turkish', fr: 'French', am: 'Amharic', ru: 'Russian' };
  const FLAG = { ar: '🇸🇦', en: '🇺🇸', fr: '🇫🇷', tr: '🇹🇷', ru: '🇷🇺', ur: '🇵🇰', bn: '🇧🇩', am: '🇪🇹' };
  const AY = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ ۝ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
  const COPY = [
    ['يومك مع الصلاة', 'رفيقٌ ليومك… وقلبك', 'مواقيت دقيقة من موقعك، وأذان في وقته، ووردك وأذكارك تمشي مع يومك.'],
    ['في مكان واحد', 'كل ما يقرّبك إلى الله', 'أذكار موثّقة بمصادرها، وقبلة من موقعك، ومسبحة بعد الصلاة، كلها دون إنترنت.'],
    ['التلاوة', 'بصوت من تحب', 'نخبة من القرّاء، والآية تُضاء مع التلاوة، والتفسير الميسّر معك أثناء الاستماع.'],
    ['ختمتك ووردك', 'لكل رحلة، موضعها', 'خطة ختمة تناسب وقتك، والقراءة والحفظ مستقلة؛ تعود لكل واحدة من حيث توقفت.'],
    ['تخصيص أكثر', 'عدّل الرئيسية مثل ما تحب', 'تقدر تنقل الأيقونات وتكبّرها، وتضيف ما تحتاجه وتحذف الباقي، متى شئت من «تخصيص الرئيسية».']];
  // The small Home of that page; the first one starts wide.
  const HM = ['ward', 'mushaf', 'times', 'sebha', 'hajj', 'khatma', 'travel'];
  // Last page only where the Ehsan donation card is offered (Saudi Arabia, same rule as Home).
  const EH_COPY = ['بابٌ للعطاء', 'امتدادًا للخير.. إحسان في مصحفي', 'بين وردك وأذكارك، بابٌ للعطاء عبر إحسان؛ تبرّعك من داخل التطبيق بخطوات بسيطة.'];
  const EH_AYAH = 'وَمَا تُقَدِّمُوا۟ لِأَنفُسِكُم مِّنْ خَيْرٍ تَجِدُوهُ عِندَ ٱللَّهِ';
  let N = 5;
  const ehsanPage = () => { try { return typeof ehsanAvailable === 'function' && ehsanAvailable(); } catch (e) { return false; } };
  const DK_ICON = {
    morning: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 6v3M5.6 10.6l1.6 1.6M18.4 10.6l-1.6 1.6"/></svg>',
    evening: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 13V9M10 11l2 2 2-2"/></svg>',
    night: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/></svg>',
    dua: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M8 20c-2-2-3-5-3-8V7l3 2v5M16 20c2-2 3-5 3-8V7l-3 2v5M12 4v3"/></svg>',
    white: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none" opacity=".35"/></svg>'
  };
  let silentPick = null;
  const VOICE_ORDER = ['afasy', 'nafees', 'mansour', 'mustafa', 'announce', 'silent'];
  function voiceCards() {
    const now = onboardingState?.settings?.voice, order = VOICE_ORDER.includes(now) ? VOICE_ORDER : [now, ...VOICE_ORDER];
    return order.filter(v => prayerVoices[v]).map(v => {
      const name = prayerVoices[v], ico = v === 'silent' ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M11 5L6 9H3v6h3l5 4zM16 9l5 6M21 9l-5 6"/></svg>'
        : v === 'announce' ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>'
        : MUEZZIN_PHOTOS[v] ? `<img src="images/${MUEZZIN_PHOTOS[v]}" alt="">` : MUEZZIN_BLANK;
      return `<div class="wv-vc" data-voice="${v}"><button type="button" class="pick" role="radio" aria-checked="false" data-act="voice" data-v="${v}"><span class="av">${ico}</span><b>${esc(name)}</b></button>${v === 'silent' ? '' : `<button type="button" class="play" data-act="play" data-v="${v}" aria-label="معاينة الصوت"><span class="pl"></span><span class="bars"><i></i><i></i><i></i><i></i></span></button>`}</div>`;
    }).join('');
  }
  function markup() {
    const code = uiLocale(), mode = wvMode(), copy = ehsanPage() ? [...COPY, EH_COPY] : COPY; N = copy.length;
    return `<div id="wv2" role="dialog" aria-modal="true" aria-label="مرحبًا بك في مصحفي">
<section class="wv-scr wv-load" data-s="load" aria-label="جارٍ تجهيز مصحفك">
  <div class="wv-emb"><svg viewBox="0 0 264 264" aria-hidden="true"><g class="wv-geo">${geo()}</g><circle cx="132" cy="132" r="122" fill="none" stroke="rgba(214,176,106,.12)" stroke-width="1"/>
    <g class="wv-prog"><circle class="wv-arcp" cx="132" cy="132" r="122" fill="none" stroke="#f0d9a2" stroke-width="2" stroke-linecap="round" stroke-dasharray="766.5" stroke-dashoffset="766.5" style="filter:drop-shadow(0 0 5px rgba(240,217,162,.9))"/></g>
    <circle class="wv-head" r="3.5" cx="132" cy="10" fill="#fff6dc" style="filter:drop-shadow(0 0 8px #f0d9a2)"/></svg><img src="${ICON}" alt=""></div>
  <div class="wv-wm wv-gtxt" data-no-translate>مصحفي</div><div class="wv-lmsg" role="status" aria-live="polite">نهيّئ لك البداية</div>
  <div class="wv-dots" aria-hidden="true"><i></i><i></i><i></i></div><div class="wv-foot">القرآن والتفسير ومكتبة الأذكار متاحة دون إنترنت</div>
</section>
<section class="wv-scr wv-lang" data-s="lang">
  <div class="wv-hd rv"><img src="${ICON}" alt=""><span>الخطوة الأولى · اللغة</span></div>
  <div class="wv-hello" aria-hidden="true" data-no-translate>${HELLO.map(([k, w], i) => `<span class="wv-gtxt${k === 'ar' ? ' ar' : ''}${i ? '' : ' on'}" lang="${k}" dir="${k === 'ar' || k === 'ur' ? 'rtl' : 'ltr'}"${k === 'ru' || k === 'am' ? ' style="font-size:34px"' : ''}>${w}</span>`).join('')}</div>
  <div class="wv-sub rv">بأي لغة تحب أن نرافقك؟</div>
  <div class="wv-list rv" role="radiogroup" aria-label="لغة التطبيق" data-no-translate>${UI_LANGUAGES.map(([k, name]) => `<button type="button" class="wv-row${k === code ? ' on' : ''}" role="radio" aria-checked="${k === code}" data-lang="${k}"><span class="wv-rd"></span><b lang="${k}" dir="${k === 'ar' || k === 'ur' ? 'rtl' : 'ltr'}">${esc(name)}</b><small>${LATIN[k]}</small><span class="wv-flag" aria-hidden="true">${FLAG[k] || ''}</span></button>`).join('')}</div>
  <div class="wv-err" role="status"></div>
  <button type="button" class="wv-btn rv" data-act="lang-next">متابعة</button>
</section>
<section class="wv-scr wv-intro" data-s="intro">
  <div class="wv-stage"><div class="wv-bgk"></div>
    <div class="wv-layer" aria-hidden="true">
      <svg class="wv-arc" viewBox="0 0 390 270" preserveAspectRatio="none"><defs><radialGradient id="wvSg"><stop offset="0" stop-color="#fff6da"/><stop offset=".45" stop-color="#f6dfa6" stop-opacity=".7"/><stop offset="1" stop-color="#f6dfa6" stop-opacity="0"/></radialGradient></defs>
        <path class="wv-arcpath" d="M370 250 Q195 -70 20 250" fill="none" stroke="rgba(255,240,210,.35)" stroke-width="1" stroke-dasharray="2 6"/><g class="wv-pdots"></g><circle class="wv-sunG" r="36" fill="url(#wvSg)"/><circle class="wv-sun" r="11" fill="#fff4d6"/></svg>
      <svg class="wv-dunes" viewBox="0 0 390 120" preserveAspectRatio="none"><path d="M0 70 Q70 36 150 60 T300 52 T390 58 V120 H0Z" fill="rgba(8,7,5,.45)"/><path d="M0 92 Q100 62 200 86 T390 80 V120 H0Z" fill="rgba(8,7,5,.8)"/></svg>
      <div class="wv-glass wv-next wv-float"><div class="rg"><svg width="52" height="52"><circle cx="26" cy="26" r="22" fill="none" stroke="rgba(214,176,106,.2)" stroke-width="3"/><circle cx="26" cy="26" r="22" fill="none" stroke="#f0d9a2" stroke-width="3" stroke-linecap="round" stroke-dasharray="138.2" stroke-dashoffset="40"/></svg><b>العصر</b></div>
        <div style="flex:1"><small>الصلاة القادمة</small><strong class="wv-np">العصر</strong></div><div class="wv-cd" data-no-translate>1:24:10</div></div>
    </div>
    <div class="wv-layer" aria-hidden="true">
      <div class="wv-glass wv-ca wv-float"><b>أذكار الصباح</b><small>حصن المسلم</small><div class="wv-mini-ay" data-no-translate>أَصْبَحْنَا وَأَصْبَحَ ٱلْمُلْكُ لِلَّهِ</div></div>
      <div class="wv-glass wv-cb wv-float b"><b>القبلة</b><div class="wv-cmp"><i></i></div><small dir="ltr" data-no-translate>244°</small></div>
      <div class="wv-glass wv-cc wv-float c"><div class="wv-cnt" data-no-translate>33</div><div><b style="font-size:14px" data-no-translate>سبحان الله</b><br><small>المسبحة</small></div></div>
    </div>
    <div class="wv-layer" aria-hidden="true">
      <div class="wv-glass wv-rec wv-float"><div class="wv-av"><img src="images/mishary-alafasy.png" alt=""></div><div class="nm">مشاري العفاسي</div><div class="sr">سورة الفاتحة</div>
        <div class="wv-ay" data-no-translate>${AY.split(' ').map(w => `<span>${w}</span>`).join(' ')}</div><div class="wv-wave">${Array.from({ length: 34 }, (_, i) => `<i style="--h:${6 + Math.round(Math.abs(Math.sin(i * 1.3) * Math.cos(i * .4)) * 26)}px;animation-delay:${(i % 6) * .08}s"></i>`).join('')}</div><div class="wv-tline"><i></i></div></div>
    </div>
    <div class="wv-layer" aria-hidden="true">
      <div class="wv-glass wv-kh wv-float"><div class="wv-big"><svg width="150" height="150"><defs><linearGradient id="wvKg"><stop offset="0" stop-color="#a88246"/><stop offset="1" stop-color="#f6e2b0"/></linearGradient></defs><circle cx="75" cy="75" r="64" fill="none" stroke="rgba(214,176,106,.16)" stroke-width="8"/><circle class="wv-kharc" cx="75" cy="75" r="64" fill="none" stroke="url(#wvKg)" stroke-width="8" stroke-linecap="round" stroke-dasharray="402" stroke-dashoffset="402" style="transition:stroke-dashoffset 1.6s cubic-bezier(.2,.8,.2,1)"/></svg><b><span class="wv-khp" dir="ltr" data-no-translate>0%</span><small>من ختمتك</small></b></div>
        <div class="ln">ورد اليوم 20 صفحة</div><div class="wv-mrow"><div class="wv-mk"><b>القراءة</b><small>سورة الملك</small><div class="pb"><i style="width:93%"></i></div></div><div class="wv-mk"><b>الحفظ</b><small>جزء عمّ</small><div class="pb"><i style="width:55%"></i></div></div></div></div>
    </div>
    <div class="wv-layer" aria-hidden="true">
      <div class="wv-glass wv-hm wv-float">${HM.map((k, i) => `<span class="${i ? '' : 'big'}">${homeCustom.art(k)}<b>${homeCustom.TOOLS[k][0]}</b></span>`).join('')}</div>
    </div>
    ${N > 5 ? `<div class="wv-layer wv-ehl">
      <div class="wv-eh wv-float"><button type="button" class="hx-ehsan" data-act="eh-try"><img class="hx-ehsan-logo" src="images/ehsan-logo.png" alt="إحسان"><span class="hx-ehsan-t"><b>تبرّع عبر إحسان</b><small>عطاؤك يصل في ثوانٍ</small></span><span class="hx-ehsan-go">تبرّع <svg class="hx-ehsan-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg></span></button><span class="wv-eh-hearts" aria-hidden="true"></span></div>
      <div class="wv-eh-thanks" aria-live="polite"></div>
      <div class="wv-eh-ay" aria-hidden="true"><b data-no-translate>﴿${EH_AYAH}﴾</b><small>البقرة ١١٠</small></div>
    </div>` : ''}
    <div class="wv-top"><div class="wv-brand" data-no-translate><img src="${ICON}" alt="">مصحفي</div></div>
  </div>
  <div class="wv-copy">${copy.map(([k, h, p]) => `<div class="wv-txt"><div class="wv-k">${k}</div><h1 tabindex="-1">${h}</h1><p>${p}</p></div>`).join('')}</div>
  <div class="wv-ctrl"><div class="wv-pills" aria-hidden="true">${'<i></i>'.repeat(N)}</div>
    <button type="button" class="wv-fab" data-act="next" aria-label="التالي"><span class="lbl">ابدأ التهيئة</span><svg class="r" width="68" height="68" aria-hidden="true"><circle cx="34" cy="34" r="32" fill="none" stroke="rgba(214,176,106,.18)" stroke-width="2"/><circle class="wv-fabarc" cx="34" cy="34" r="32" fill="none" stroke="#d6b06a" stroke-width="2" stroke-linecap="round" stroke-dasharray="201" stroke-dashoffset="150" style="transition:stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)"/></svg><span class="in">${arrow}</span></button></div>
</section>
<section class="wv-scr wv-setup" data-s="setup">
  <div class="wv-k rv">الخطوة الأخيرة</div><h1 class="rv" tabindex="-1">اجعلها تجربتك</h1><div class="wv-sub rv">اختيارات بسيطة، تقدر تغيّرها متى شئت.</div>
  <div class="wv-sec rv">المظهر</div>
  <div class="wv-themes rv" role="radiogroup" aria-label="المظهر">
    <button type="button" class="wv-th${mode === 'light' ? ' on' : ''}" role="radio" aria-checked="${mode === 'light'}" data-theme="light"><div class="wv-pv" style="background:#f7f2e7"><i class="big" style="background:#211d15"></i><i style="background:#e4d9c2;width:70%"></i><i style="background:#e4d9c2;width:45%"></i></div>فاتح</button>
    <button type="button" class="wv-th${mode === 'dark' ? ' on' : ''}" role="radio" aria-checked="${mode === 'dark'}" data-theme="dark"><div class="wv-pv" style="background:#0b0a08;box-shadow:inset 0 0 0 1px #2a261d"><i class="big" style="background:linear-gradient(#f2dca6,#c9a052)"></i><i style="background:#2a261d;width:70%"></i><i style="background:#2a261d;width:45%"></i></div>داكن</button>
    <button type="button" class="wv-th${mode === 'system' ? ' on' : ''}" role="radio" aria-checked="${mode === 'system'}" data-theme="system"><div class="wv-pv wv-pvauto"><span class="sun"></span><span class="moon"></span></div>تلقائي</button>
  </div>
  <div class="wv-auto" aria-live="polite"><div class="wv-auto-in">
    <div class="wv-mini"><i class="big"></i><i></i><i class="s"></i><span class="ico"></span></div>
    <div class="wv-auto-tx"><b>تلقائي مع الشمس</b><small>فاتح من الشروق حتى المغرب، وداكن بعده.</small>
      <div class="wv-tl"><div class="bar"></div><span class="knob"></span><span class="mk a"></span><span class="mk b"></span></div>
      <div class="wv-tl-lb"><span><em>الشروق</em> <bdi class="wv-tsr" data-no-translate></bdi></span><span class="now"></span><span><em>المغرب</em> <bdi class="wv-tmg" data-no-translate></bdi></span></div></div>
  </div></div>
  <div class="rv" style="margin-top:12px">
    <div class="wv-opt"><div class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg></div><div style="flex:1"><b>المواقيت والقبلة من موقعك</b><small class="wv-locmsg">يبقى موقعك على جهازك فقط</small><button type="button" class="wv-city" data-act="city">اختر مدينتك بدلًا من ذلك</button></div><button type="button" class="wv-sw" role="switch" aria-checked="false" data-act="loc" aria-label="المواقيت والقبلة من موقعك"></button></div>
    <div class="wv-opt"><div class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg></div><div style="flex:1"><b>تنبيه الأذان</b><small class="wv-alertmsg">بصوت المؤذن الذي تختاره</small></div><button type="button" class="wv-sw" role="switch" aria-checked="false" data-act="alerts" aria-label="تنبيه الأذان"></button></div>
    <div class="wv-adhan"><div class="wv-adhan-in">
      <div class="wv-sec">المؤذن</div>
      <div class="wv-voices" role="radiogroup" aria-label="صوت الأذان">${voiceCards()}</div>
      <div class="wv-sec" style="margin-top:14px">الإقامة</div>
      <div class="wv-iq">
        <button type="button" class="wv-chip" data-act="iq-before" aria-pressed="false"><span class="dot"></span><span>تذكير قبل الإقامة</span></button>
        <div class="wv-step" aria-label="قبل الإقامة بـ"><button type="button" data-act="lead-" aria-label="أقل">−</button><b data-no-translate class="wv-lead">10</b><small>دقائق</small><button type="button" data-act="lead+" aria-label="أكثر">+</button></div>
        <button type="button" class="wv-chip" data-act="iq-at" aria-pressed="false"><span class="dot"></span><span>تنبيه عند الإقامة</span></button>
      </div>
      ${window.AndroidReader?.setAdhanOnSilent ? '<div class="wv-opt wv-opt-sm"><div style="flex:1"><b>الأذان أثناء الصامت</b><small>بصوت المنبّه، مع احترام عدم الإزعاج</small></div><button type="button" class="wv-sw" role="switch" aria-checked="false" data-act="silent" aria-label="الأذان أثناء الصامت"></button></div>' : ''}
    </div></div>
  </div>
  <div class="wv-sec rv" style="margin-top:18px">تذكيرات اختيارية</div>
  <div class="wv-daily rv">${DAILY_KINDS.map(([k, label, hint]) => `<button type="button" class="wv-dk" data-dk="${k}" aria-pressed="false"><span class="ic">${DK_ICON[k] || ''}</span><b>${label}</b><small data-hint="${esc(hint)}"></small><i class="ck" aria-hidden="true"></i></button>`).join('')}</div>
  <div class="wv-free rv"><span>مجاني بالكامل</span> · <b>بلا إعلانات</b> · <span>بلا حساب</span></div>
  <div class="wv-err" role="status"></div>
  <button type="button" class="wv-btn rv" data-act="start">ابدأ مع مصحفي</button>
</section>
<div class="wv-burst"></div></div>`;
  }

  /* the whole welcome follows the app's theme; a first run with no choice yet follows «تلقائي» (light from sunrise to maghrib) */
  const wvMode = () => localStorage.themeMode || 'system';
  const wvDark = () => { const m = wvMode(); return m === 'dark' || (m === 'system' && (typeof autoThemeIsDark === 'function' ? autoThemeIsDark() : (h => h < 6 || h >= 18)(new Date().getHours()))); };
  function wvTheme() { const r = document.getElementById('wv2'), lt = !wvDark(); r?.classList.toggle('wv-lt', lt); document.documentElement.classList.toggle('wv-light', lt); document.body.classList.toggle('wv-light', lt); }

  /* ---------- stages ---------- */
  function mount() {
    stopAll(); document.getElementById('wv2')?.remove();
    const host = document.createElement('div'); host.innerHTML = markup(); const root = host.firstElementChild; document.body.append(root);
    document.body.classList.add('wv2-on'); wvTheme();
    root.addEventListener('click', onClick);
    const stage = root.querySelector('.wv-stage'); let sx = null, sy = 0;
    stage.addEventListener('touchstart', e => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
    stage.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return; const fwd = document.documentElement.dir === 'rtl' ? dx > 0 : dx < 0; fwd ? next() : back(); }, { passive: true });
    uiLocalize(root);
    show(st.stage, true);
  }
  function show(stage, first) {
    stopAll(); stopVoice(); st.stage = stage; save();
    $$('.wv-scr').forEach(s => { const on = s.dataset.s === stage; if (!on && s.classList.contains('on')) { s.classList.add('out'); later(() => s.classList.remove('out'), 800); } s.classList.toggle('on', on); });
    if (stage === 'load') runLoad();
    if (stage === 'lang') helloLoop();
    if (stage === 'intro') later(() => page(st.page || 0), first ? 0 : 150);
    if (stage === 'setup') { onboardingState.step = 1; syncSetup(); later(() => $('.wv-setup h1')?.focus({ preventScroll: true }), 400); }
    else if (onboardingState) onboardingState.step = 0;
    try { window.AndroidReader?.haptic?.(0); } catch (e) { }
  }
  const MSG = ['نتحقق من صفحات المصحف وتفسيره', 'مكتبة الأذكار والتعلّم جاهزة', 'اختياراتك محفوظة، ولكل رحلة موضعها', 'مصحفك جاهز… أهلًا بك'];
  function runLoad(total = 4300) {
    const arc = $('.wv-arcp'), head = $('.wv-head'), msg = $('.wv-lmsg'), dots = $$('.wv-dots i'), t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / total), e = 1 - Math.pow(1 - k, 2.2);
      arc.style.strokeDashoffset = 766.5 * (1 - e); const a = -Math.PI / 2 + e * Math.PI * 2; head.setAttribute('cx', 132 + Math.cos(a) * 122); head.setAttribute('cy', 132 + Math.sin(a) * 122);
      const i = Math.min(3, Math.floor(k * 3.4)); if (msg.dataset.i != i) { msg.dataset.i = i; msg.style.opacity = 0; later(() => { msg.textContent = uiTranslate(MSG[i]); msg.style.opacity = 1; }, 300); }
      dots.forEach((d, j) => d.classList.toggle('on', j < Math.min(3, i + 1)));
      if (k < 1) rafs.push(requestAnimationFrame(step)); else { $('.wv-load').classList.add('done'); later(() => show('lang'), 900); } };
    rafs.push(requestAnimationFrame(step));
  }
  function helloLoop() { const sp = $$('.wv-hello span'); let i = Math.max(0, HELLO.findIndex(([k]) => k === uiLocale())); sp.forEach((s, j) => s.classList.toggle('on', j === i)); every(() => { sp[i].classList.remove('on'); i = (i + 1) % sp.length; sp[i].classList.add('on'); }, 1400); }
  async function chooseLang(btn) {
    if (busyLang) return; const code = btn.dataset.lang; if (code === uiLocale()) return;
    busyLang = true; btn.setAttribute('aria-busy', 'true'); $('.wv-lang .wv-err').textContent = '';
    try { await uiSetLanguage(code); st.stage = 'lang'; save(); mount(); }
    catch (e) { btn.removeAttribute('aria-busy'); $('.wv-lang .wv-err').textContent = uiTranslate('تعذر تغيير اللغة الآن'); }
    busyLang = false;
  }

  /* intro heroes */
  const SKY = [['#0f1a33', '#3c3c62', '#8a5e5e'], ['#2a5d93', '#79a7cc', '#e2cfa3'], ['#3f6697', '#b9a37a', '#e2ab6a'], ['#232a55', '#8d4a55', '#e8894c'], ['#060a17', '#111a36', '#232547']];
  const BG = [null, 'radial-gradient(90% 70% at 70% 30%,#2a2416,#0b0a08 75%)', 'radial-gradient(80% 60% at 50% 35%,#2b2214,#0b0a08 75%)', 'radial-gradient(90% 70% at 40% 30%,#231d12,#0b0a08 75%)', 'radial-gradient(90% 70% at 60% 28%,#1c2720,#0b0a08 76%)', 'radial-gradient(90% 70% at 50% 34%,#2a2114,#0b0a08 77%)', 'radial-gradient(90% 70% at 50% 34%,#13241f,#0b0a08 77%)'];
  const BGL = [null, 'radial-gradient(90% 70% at 70% 30%,#fffaf0,#efe4cd 78%)', 'radial-gradient(80% 60% at 50% 35%,#fff8ea,#ece0c6 78%)', 'radial-gradient(90% 70% at 40% 30%,#fffbf2,#efe5d0 78%)', 'radial-gradient(90% 70% at 60% 28%,#fdfbf3,#ebe3cd 78%)', 'radial-gradient(90% 70% at 50% 34%,#fffaf0,#eee2ca 78%)', 'radial-gradient(90% 70% at 50% 34%,#fbfcf7,#e6e6d4 78%)'];
  function heroDay() {
    const sun = $('.wv-sun'), sg = $('.wv-sunG'), p = $('.wv-arcpath'), L = p.getTotalLength(), names = ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'];
    $('.wv-pdots').innerHTML = names.map((n, i) => { const pt = p.getPointAtLength(L * (.06 + i * .22)); return `<circle cx="${pt.x}" cy="${pt.y}" r="3" fill="#f0d9a2" opacity=".85"/><text x="${pt.x}" y="${pt.y + 20}" fill="rgba(255,244,220,.8)" font-size="11" text-anchor="middle">${esc(uiTranslate(n))}</text>`; }).join('');
    // the card shows the user's real next prayer when one is known
    try { const d = readPrayerData(); const nx = d?.next || null; if (nx?.key && typeof prayerLabels !== 'undefined') $('.wv-np').textContent = uiTranslate(prayerLabels[nx.key] || 'العصر'); } catch (e) { }
    let k = .05, last = performance.now();
    const f = now => { k = (k + (now - last) / 9000) % 1; last = now; const pt = p.getPointAtLength(L * k); [sun, sg].forEach(c => { c.setAttribute('cx', pt.x); c.setAttribute('cy', pt.y); });
      const x = k * 4, i = Math.min(3, Math.floor(x)), t = x - i, mix = (a, b) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), c = s => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t); return `rgb(${c(16)},${c(8)},${c(0)})`; };
      $('.wv-bgk').style.background = `linear-gradient(180deg,${mix(SKY[i][0], SKY[i + 1][0])},${mix(SKY[i][1], SKY[i + 1][1])} 60%,${mix(SKY[i][2], SKY[i + 1][2])})`;
      sun.setAttribute('fill', k > .8 ? '#eef2fb' : '#fff4d6'); rafs.push(requestAnimationFrame(f)); };
    rafs.push(requestAnimationFrame(f));
    let s = 5050; every(() => { s = s > 0 ? s - 1 : 5050; $('.wv-cd').textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 1000);
  }
  function page(i) {
    st.page = Math.max(0, Math.min(N - 1, i)); save(); stopAll();
    $$('.wv-layer').forEach((l, j) => { l.classList.toggle('cur', j === st.page); l.classList.toggle('past', j < st.page); });
    $$('.wv-txt').forEach((t, j) => { t.classList.toggle('cur', j === st.page); t.setAttribute('aria-hidden', j !== st.page); });
    $$('.wv-pills i').forEach((p, j) => p.classList.toggle('on', j === st.page));
    $('.wv-fabarc').style.strokeDashoffset = 201 * (1 - (st.page + 1) / N);
    const fab = $('.wv-fab'); fab.classList.toggle('final', st.page === N - 1); fab.setAttribute('aria-label', uiTranslate(st.page === N - 1 ? (welcomePreview ? 'إنهاء الجولة' : 'ابدأ التهيئة') : 'التالي'));
    $('.wv-fab .lbl').textContent = uiTranslate(welcomePreview ? 'إنهاء الجولة' : 'ابدأ التهيئة');
    if (st.page) $('.wv-bgk').style.background = (wvDark() ? BG : BGL)[st.page]; document.getElementById('wv2')?.classList.toggle('wv-p0', st.page === 0);
    if (st.page === 0) heroDay();
    if (st.page === 1) { let n = 33; every(() => { n = n >= 66 ? 33 : n + 1; $('.wv-cnt').textContent = n; }, 700); }
    if (st.page === 2) { const s = $$('.wv-ay span'); let w = 0; every(() => { s.forEach((x, j) => x.classList.toggle('h', j === w)); w = (w + 1) % s.length; }, 560); }
    if (st.page === 3) { const a = $('.wv-kharc'), pc = $('.wv-khp'); a.style.transition = 'none'; a.style.strokeDashoffset = 402; rafs.push(requestAnimationFrame(() => rafs.push(requestAnimationFrame(() => { a.style.transition = ''; a.style.strokeDashoffset = 402 * .68; })))); let v = 0; every(() => { if (v < 32) pc.textContent = (++v) + '%'; }, 45); }
    if (st.page === 4 && !matchMedia('(prefers-reduced-motion: reduce)').matches) { let n = 0; every(() => hmMove(++n), 2300); }
    if (st.page === 5) { $('.wv-eh-thanks').textContent = ''; every(() => ehHearts(3), 2600); later(() => ehHearts(4), 500); }
    $$('.wv-txt')[st.page]?.querySelector('h1')?.focus({ preventScroll: true });
  }
  // Arranging Home: two tiles trade places, and now and then another one becomes the wide one.
  function hmMove(n) {
    const box = $('.wv-hm'), all = [...box.children], was = new Map(all.map(e => [e, [e.offsetLeft, e.offsetTop]])), one = all[n * 3 % all.length], two = all[(n * 3 + 4) % all.length];
    if (n % 3 === 0) { all.forEach(e => e.classList.toggle('big', e === one)); }
    else { const mark = document.createComment(''); one.replaceWith(mark); two.replaceWith(one); mark.replaceWith(two); }
    for (const [e, [x, y]] of was) { const dx = x - e.offsetLeft, dy = y - e.offsetTop; if (dx || dy) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, ...(e === one ? [{ transform: `translate(${dx * .5}px,${dy * .5}px) scale(1.16)`, offset: .45 }] : []), { transform: 'none' }], { duration: e === one ? 900 : 620, easing: 'cubic-bezier(.3,.7,.2,1)' }); }
  }
  // Ehsan page: small hearts rise from the banner; tapping «تبرّع» here only shows where the real card lives.
  function ehHearts(n) { const box = $('.wv-eh-hearts'); if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return; for (let i = 0; i < n; i++) { const h = document.createElement('i'); h.textContent = i % 2 ? '✦' : '♥'; h.style.setProperty('--x', (Math.random() * 60 - 30).toFixed(0) + 'px'); h.style.animationDelay = (i * .18) + 's'; box.append(h); later(() => h.remove(), 2400); } }
  function ehTry() { ehHearts(7); const b = $('.hx-ehsan-go'); b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap'); try { tactile?.(); } catch (e) { } $('.wv-eh-thanks').textContent = uiTranslate('ستجد بطاقة إحسان في الرئيسية، تحت «تابع القراءة».'); }
  function next() { if (st.stage !== 'intro') return; if (st.page < N - 1) page(st.page + 1); else if (welcomePreview) closeWelcomePreview(); else show('setup'); }
  function back() { if (st.stage === 'intro') { if (st.page > 0) page(st.page - 1); else if (welcomePreview) closeWelcomePreview(); else show('lang'); } else if (st.stage === 'setup') { st.page = N - 1; show('intro'); } }

  /* setup */
  function syncSetup() {
    if (!document.getElementById('wv2') || !onboardingState) return;
    const s = onboardingState.settings, loc = $('[data-act=loc]'), al = $('[data-act=alerts]'), lm = $('.wv-locmsg'), am = $('.wv-alertmsg');
    const mode = wvMode();
    $$('.wv-th').forEach(b => { const on = b.dataset.theme === mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    wvTheme();
    autoPanel(mode === 'system');
    loc.classList.toggle('busy', !!onboardingGps); loc.setAttribute('aria-checked', !!(s.confirmed || onboardingGps));
    lm.className = 'wv-locmsg'; if (onboardingGps) lm.textContent = uiTranslate('جارٍ تحديد موقعك…');
    else if (s.confirmed) { lm.textContent = uiTranslate(automaticLocationState().manual ? 'مدينتك المختارة' : 'تم تحديد موقعك') + ' · ' + uiTranslate(s.city || ''); lm.classList.add('ok'); }
    else if (onboardingLocationError) { lm.textContent = uiTranslate(onboardingLocationError); lm.classList.add('warn'); }
    else lm.textContent = uiTranslate('يبقى موقعك على جهازك فقط');
    const want = onboardingState.alertsWanted === true; al.setAttribute('aria-checked', want); am.className = 'wv-alertmsg';
    const exactNeed = want && exactMissing(); am.onclick = exactNeed ? () => window.AndroidReader.openPrayerSystemSettings('exact') : null;
    if (want && !s.confirmed) { am.textContent = uiTranslate('يعمل الأذان بعد تحديد موقعك'); am.classList.add('warn'); }
    else if (exactNeed) { am.textContent = uiTranslate('اضغط هنا واسمح بالتنبيه الدقيق ليصل الأذان في وقته'); am.classList.add('warn', 'tap'); }
    else am.textContent = uiTranslate('بصوت المؤذن الذي تختاره');
    $('.wv-adhan').classList.toggle('open', want);
    $$('.wv-vc').forEach(c => { const on = c.dataset.voice === (s.voice || 'afasy'); c.classList.toggle('on', on); c.querySelector('.pick').setAttribute('aria-checked', on); c.classList.toggle('playing', playingVoice === c.dataset.voice); });
    const before = prayerKeys.some(k => s.prayers?.[k]?.reminder), at = prayerKeys.some(k => s.prayers?.[k]?.atIqama);
    const bb = $('[data-act=iq-before]'), ab = $('[data-act=iq-at]'); bb.classList.toggle('on', before); bb.setAttribute('aria-pressed', before); ab.classList.toggle('on', at); ab.setAttribute('aria-pressed', at);
    $('.wv-step').classList.toggle('off', !before); $('.wv-lead').textContent = s.reminderMinutes || 10;
    const sil = $('[data-act=silent]'); if (sil) { let v = silentPick; if (v === null) try { v = !!readPrayerData().status?.adhanOnSilent; } catch (e) { v = false; } sil.setAttribute('aria-checked', !!v); }
    const dk = onboardingState.dailyKinds || {};
    $$('.wv-dk').forEach(b => { const on = !!dk[b.dataset.dk]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); const sm = b.querySelector('small'); if (!sm.textContent) sm.textContent = westernDigits(uiTranslate(sm.dataset.hint)); });
  }
  const clock = ms => { try { return new Intl.DateTimeFormat(uiLocale() + '-u-nu-latn', { hour: 'numeric', minute: '2-digit' }).format(new Date(ms)); } catch (e) { const d = new Date(ms); return (d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0'); } };
  let autoRaf = 0;
  function autoPanel(on) {
    const box = $('.wv-auto'); box.classList.toggle('open', on); cancelAnimationFrame(autoRaf); if (!on) return;
    const w = autoThemeWindow(); $('.wv-auto .wv-tsr').textContent = clock(w.sunrise); $('.wv-auto .wv-tmg').textContent = clock(w.maghrib);
    const A = .2, B = .8; $('.wv-tl .mk.a').style.insetInlineStart = (A * 100) + '%'; $('.wv-tl .mk.b').style.insetInlineStart = (B * 100) + '%';
    const knob = $('.wv-tl .knob'), mini = $('.wv-mini'), now = $('.wv-tl-lb .now'), dayTxt = uiTranslate('نهارًا: فاتح'), nightTxt = uiTranslate('ليلًا: داكن'), t0 = performance.now();
    const f = t => { if (!box.isConnected) return; const k = ((t - t0) / 7000) % 1, day = k >= A && k < B; knob.style.insetInlineStart = (k * 100) + '%'; knob.classList.toggle('night', !day); mini.classList.toggle('night', !day); now.textContent = day ? dayTxt : nightTxt; autoRaf = requestAnimationFrame(f); };
    autoRaf = requestAnimationFrame(f);
  }
  const westernDigits = t => String(t).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  let playingVoice = '', playTimer = 0;
  function stopVoice() { clearTimeout(playTimer); if (playingVoice) { playingVoice = ''; try { onboardingStopPreview(); window.AndroidReader?.stopPrayerVoice?.(); } catch (e) { } } }
  function playVoice(v) {
    if (playingVoice === v) { stopVoice(); syncSetup(); return; }
    stopVoice(); if (!window.AndroidReader?.previewPrayerVoice) { $('.wv-setup .wv-err').textContent = uiTranslate('المعاينة غير متاحة على هذا الجهاز'); return; }
    playingVoice = v; try { AndroidReader.previewPrayerVoice(v); } catch (e) { } playTimer = setTimeout(() => { playingVoice = ''; syncSetup(); }, 14000); syncSetup();
  }
  function pickVoice(v) { const s = onboardingState.settings; s.voice = v; onboardingState.touched.voice = true; onboardingPersist(); if (v !== 'silent' && playingVoice !== v) playVoice(v); else syncSetup(); }
  function setIqama(flag, on) { const s = onboardingState.settings; for (const k of prayerKeys) if (s.prayers?.[k]) s.prayers[k][flag] = on; onboardingState.touched[flag] = true; onboardingPersist(); syncSetup(); }
  function lead(d) { const s = onboardingState.settings; s.reminderMinutes = Math.max(1, Math.min(15, (s.reminderMinutes || 10) + d)); onboardingState.touched.reminderMinutes = true; onboardingPersist(); syncSetup(); }
  function toggleDaily(k) { onboardingState.dailyKinds = { ...(onboardingState.dailyKinds || {}), [k]: !onboardingState.dailyKinds?.[k] }; onboardingPersist(); syncSetup();
    try { if (onboardingState.dailyKinds[k] && !readPrayerData().status?.notifications) window.AndroidReader?.requestPrayerNotifications?.(); } catch (e) { } }
  function toggleLoc() {
    const s = onboardingState.settings;
    if (onboardingGps) return;
    if (s.confirmed) { clearManualCity(); s.confirmed = false; onboardingPersist(); syncSetup(); return; }
    onboardingState.step = 1; onboardingRequestLocation(); syncSetup();
  }
  function toggleAlerts() {
    const on = onboardingState.alertsWanted !== true; onboardingState.alertsWanted = on; onboardingPersist(); syncSetup();
    try { if (on && !readPrayerData(true).status?.notifications) window.AndroidReader?.requestPrayerNotifications?.(); else if (on) askExact(); } catch (e) { }
  }
  // Prayer alerts need exact alarms to ring on time (Android 12+). Once notifications are allowed, open the system's allow screen once.
  function exactMissing() { try { const x = readPrayerData().status || {}; return !!(x.notifications && x.exact === false && window.AndroidReader?.openPrayerSystemSettings); } catch (e) { return false; } }
  function askExact() {
    if (onboardingState?.alertsWanted !== true || onboardingState.exactAsked || welcomePreview) return;
    try { readPrayerData(true); } catch (e) { return; }
    if (!exactMissing()) return;
    onboardingState.exactAsked = true; onboardingPersist(); window.AndroidReader.openPrayerSystemSettings('exact');
  }
  function finish() {
    if (onboardingSaving) return; const err = $('.wv-setup .wv-err'); err.textContent = '';
    if (onboardingGps) { err.textContent = uiTranslate('انتظر تحديد الموقع'); return; }
    if (onboardingState.alertsWanted !== true) onboardingState.alertsWanted = false;
    onboardingState.khatmaWanted = false;
    if (!localStorage.themeMode && !welcomePreview) try { setAppTheme('system'); } catch (e) { } // the app keeps what the welcome showed
    onboardingSaving = true;
    try {
      if (chapters.length !== 114 || !mushafPages[604]?.keys?.length || !devotions.length) throw Error('library');
      onboardingCommit();
      const dk = onboardingState.dailyKinds || {}, anyDaily = DAILY_KINDS.some(([k]) => dk[k]);
      if (anyDaily && onboardingState.alertsWanted !== true) { commitDailyReminderConsent(true); for (const [k] of DAILY_KINDS) setDailyKind(k, !!dk[k]); }
    } catch (e) { onboardingSaving = false; err.textContent = uiTranslate('تعذر حفظ البداية؛ راجع الاختيارات وأعد المحاولة'); return; }
    stopVoice(); const root = document.getElementById('wv2'); root.classList.add('go'); stopAll();
    try { window.AndroidReader?.haptic?.(1); } catch (e) { }
    setTimeout(() => {
      onboardingLeave();
      try { localStorage.mushafiDevIntroSeen = '1'; if (typeof devIntroSyncLaunch === 'function') devIntroSyncLaunch(); } catch (e) { }
      root.classList.add('leaving'); setTimeout(() => { root.remove(); document.body.classList.remove('wv2-on', 'wv-light'), document.documentElement.classList.remove('wv-light'); }, 650);
    }, 700);
  }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lang) return chooseLang(b);
    if (b.dataset.theme) { setAppTheme(b.dataset.theme); syncSetup(); return; }
    if (b.dataset.dk) { toggleDaily(b.dataset.dk); return; }
    switch (b.dataset.act) {
      case 'lang-next': show('intro'); break;
      case 'eh-try': ehTry(); break;
      case 'next': next(); break;
      case 'skip': welcomePreview ? closeWelcomePreview() : show('setup'); break;
      case 'loc': toggleLoc(); break;
      case 'city': if (!onboardingGps) openCityPicker(); break;
      case 'alerts': toggleAlerts(); break;
      case 'start': finish(); break;
      case 'voice': pickVoice(b.dataset.v); break;
      case 'play': playVoice(b.dataset.v); break;
      case 'iq-before': setIqama('reminder', !b.classList.contains('on')); break;
      case 'iq-at': setIqama('atIqama', !b.classList.contains('on')); break;
      case 'lead-': lead(-1); break;
      case 'lead+': lead(1); break;
      case 'silent': { const on = b.getAttribute('aria-checked') !== 'true'; let ok = false; try { ok = typeof setPrayerSilentPreference === 'function' ? setPrayerSilentPreference(on) : window.AndroidReader?.setAdhanOnSilent?.(on) !== false; } catch (e) { } if (ok) silentPick = on; b.setAttribute('aria-checked', ok ? on : !on); } break;
    }
  }

  /* ---------- hook into the existing onboarding ---------- */
  function begin() {
    const saved = onboardingState?.wv2;
    const fresh = !saved && !(+onboardingState?.introPage) && !welcomePreview;
    // in the apps the gold launch opening has just played, so the welcome goes straight to the language
    st = { stage: welcomePreview ? 'intro' : saved?.stage || (fresh && !window.AndroidReader ? 'load' : 'lang'), page: welcomePreview ? 0 : saved?.page || 0 };
    mount();
  }
  if (typeof devIntroShow === 'function') devIntroShow = function () { };   // the letter is replaced by the new opening
  const prevRender = renderWelcome;
  renderWelcome = function (...a) {
    if (!active()) { document.getElementById('wv2')?.remove(); document.body.classList.remove('wv2-on', 'wv-light'), document.documentElement.classList.remove('wv-light'); return prevRender.apply(this, a); }
    if (!document.getElementById('wv2') || !st) begin(); else if (st.stage === 'setup') syncSetup();
  };
  const prevPreviewClose = closeWelcomePreview;
  closeWelcomePreview = function (...a) { stopAll(); document.getElementById('wv2')?.remove(); document.body.classList.remove('wv2-on', 'wv-light'), document.documentElement.classList.remove('wv-light'); st = null; return prevPreviewClose.apply(this, a); };
  const prevPreview = previewMushafiWelcome;
  previewMushafiWelcome = function (...a) { st = null; return prevPreview.apply(this, a); };
  const prevEnter = enterSection;
  enterSection = function (name, ...rest) { if (name !== 'onboarding' && document.getElementById('wv2') && !document.getElementById('wv2').classList.contains('go')) { stopAll(); document.getElementById('wv2').remove(); document.body.classList.remove('wv2-on', 'wv-light'), document.documentElement.classList.remove('wv-light'); st = null; } return prevEnter.call(this, name, ...rest); };
  const prevLoc = window.onPrayerLocation;
  window.onPrayerLocation = function (r) { const out = prevLoc?.apply(this, arguments); if (active() && st?.stage === 'setup') syncSetup(); return out; };
  const prevPrayerChange = window.onPrayerNativeChanged;
  window.onPrayerNativeChanged = function (...a) { const out = prevPrayerChange?.apply(this, a); if (active() && st?.stage === 'setup') { syncSetup(); askExact(); } return out; };
  const prevNative = window.handleNativeBack;
  window.handleNativeBack = function () {
    if (active() && document.getElementById('wv2') && st && !document.getElementById('wv2').classList.contains('go')) {
      if (typeof activeSheet !== 'undefined' && activeSheet) return prevNative ? prevNative() : false;
      if (st.stage === 'intro' || st.stage === 'setup') back();
      return true;
    }
    return prevNative ? prevNative() : false;
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden && st?.stage === 'load') { /* keep going when back */ } });
  window.wv2State = () => st;
  // The app may already have opened the old welcome before this file loaded: take over now.
  if (active()) { document.querySelector('.dev-intro')?.remove(); if (!document.getElementById('wv2')) begin(); }
})();
