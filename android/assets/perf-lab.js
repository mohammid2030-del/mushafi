/* «اختبار سلاسة الواجهة» — internal test builds only (app-shell.js loads this file only when the build says it is an
   internal test build: Android StartupTrace.internal, iOS -DMUSHAFI_INTERNAL from TestFlight; production builds never
   load it). It lets the tester compare, on the real device, the Home scroll and the change of look in several ways, and
   measure 30 s of frames there:
   - scroll fade: none (the app's default since the S25 Ultra measurements), build 234's (home-scroll-fade.js, which the
     app no longer loads: loaded here on demand), or the CSS scroll-driven version (below);
   - diagnosis toggles, each on its own: lanterns still, sun and rays still, every Home animation still (all stay
     visible, only their movement stops), the Ramadan countdown digits drawn plain (no gradient, no shadow), the night
     sky's stars still; and one trial: the stars still only while the page scrolls;
   - change of look: the original easing (build 234), the veil (default on iPhone and iPad, and Android's fallback), or a
     View Transition cross-fade (default on Android).
   Everything is kept in localStorage.perfLab on this device only; nothing is sent anywhere. The measurement keeps its
   numbers in memory and, for the last report only, in localStorage.perfLabLast. */
(() => {
  'use strict';
  const R = window.AndroidReader;
  const internal = window.MushafiInternalBuild === true || (() => { try { return R && typeof R.internalBuild === 'function' && R.internalBuild() === true } catch (e) { return false } })();
  if (!internal || window.perfLab) return;
  const root = document.documentElement;
  // defaults = what the app does without the lab: no scroll fade; the change of look by View Transition on Android
  // (the veil where unsupported), the veil on iPhone and iPad (more-v2.js themeFade)
  const IOS = window.MushafiPlatform === 'ios' || document.documentElement.classList.contains('platform-ios');
  const DEF = { scroll: 'off', stillLanterns: false, stillSky: false, stillAll: false, plainDigits: false, stillStars: false, starsScrollPause: false, theme: IOS ? 'veil' : 'vt' };
  const load = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.perfLab || '{}')) } catch (e) { return Object.assign({}, DEF) } };
  let st = load();
  const save = () => { try { localStorage.perfLab = JSON.stringify(st) } catch (e) {} };

  // ---- the diagnosis rules: only movement stops (animation-play-state), nothing is hidden or redrawn differently,
  // except the plain digits option, which is the one meant to change a drawing
  const PAUSE = 'animation-play-state:paused!important';
  const css = document.createElement('style'); css.id = 'perf-lab-css';
  css.textContent = [
    // option «الأصلي» of the change of look: build 234's easing of every element (more-v2.js themeFade, mode 'ease')
    'html.theme-easing body,html.theme-easing body *{transition:background-color .45s ease,color .45s ease,border-color .45s ease,fill .45s ease,stroke .45s ease,box-shadow .45s ease!important}',
    `html.pl-still-lanterns :is(.sh-ln,.rh-ln,.sh-cta .sp),html.pl-still-lanterns :is(.sh-ln,.rh-ln) *,html.pl-still-lanterns :is(.sh-ln,.rh-ln) ::before,html.pl-still-lanterns :is(.sh-ln,.rh-ln) ::after{${PAUSE}}`,
    `html.pl-still-sky :is(.ps-sun,.ps-rays),html.pl-still-sky .ps-rays::before,html.pl-still-sky .ps-rays::after{${PAUSE}}`,
    // the night sky's 60 twinkling stars (home-layout.js): still, or still only while the page scrolls
    `html.pl-still-stars .ps-star,html.pl-scrolling .ps-star{${PAUSE}}`,
    `html.pl-still-all #app *,html.pl-still-all #app ::before,html.pl-still-all #app ::after{${PAUSE}}`,
    'html.pl-plain-digits .sh-days b{background:none!important;-webkit-background-clip:border-box!important;background-clip:border-box!important;color:#c99d52!important;-webkit-text-fill-color:#c99d52!important;filter:none!important}',
  ].join('\n');
  (document.head || root).appendChild(css);

  // ---- the CSS scroll-driven fade. One animation per block: two on one element are refused by Chromium's compositor
  // ("incompatible animations") and then run on the main thread. Its keyframes come from the block's height, so the curve
  // is the JS one (opacity within 0.03 in the lab); rebuilt only when a block's size changes, never on scroll.
  const SEL = '.hl-sky-slot>*,.sh-season>*,.hl-quick,.tk-cap,.hx-read,.hl-head,.hx-bento>*,.hx-tri>*,.hx-tools>*,.hx-ehsan,.hx-cap,.daily-dua-card,.home-footer';
  const sda = (() => {
    const ok = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()'));
    const SM = 'cubic-bezier(.3333,0,.6667,1)';        // exactly smoothstep, the JS fade's curve
    const S = x => x * x * (3 - 2 * x), cl = x => Math.max(0, Math.min(1, x));
    const pt = (p, e, up) => `${(p * 100).toFixed(3)}%{opacity:${e.toFixed(3)};translate:0 ${(up ? -(1 - e) * 10 : (1 - e) * 26).toFixed(2)}px;scale:${(.96 + .04 * e).toFixed(4)}}`;
    const frames = L => {
      const a = 26 / L, b = 170 / L, c = (L - 170) / L, d = (L - 10) / L, P = v => (v * 100).toFixed(3) + '%';
      const IN = 'opacity:0;translate:0 26px;scale:.96', MID = 'opacity:1;translate:0 0;scale:1', OUT = 'opacity:0;translate:0 -10px;scale:.96';
      if (b <= c) return `0%{${IN}}${P(a)}{${IN};animation-timing-function:${SM}}${P(b)}{${MID}}${P(c)}{${MID};animation-timing-function:${SM}}${P(d)}{${OUT}}100%{${OUT}}`;
      let k = ''; for (let i = 0; i <= 24; i++) { const p = i / 24, inn = cl((p * L - 26) / 144), out = cl((L - p * L - 10) / 160); k += pt(p, S(Math.min(inn, out)), out < inn) } return k;
    };
    const style = document.createElement('style'); style.id = 'perf-lab-sda';
    const base = `@media (prefers-reduced-motion:no-preference){html.hsf-sda #app :is(${SEL}){animation-duration:auto;animation-timing-function:linear;animation-fill-mode:both;animation-timeline:view(block 0px var(--hsf-end,110px));animation-range:cover 0% cover 100%}}`;
    let on = false, made = new Set(), rules = '', q = 0, ro = null, mo = null;
    function build() {
      if (!on) return;
      const nav = document.querySelector('nav.glass-nav'), r = nav && nav.getBoundingClientRect(), bot = r && r.height ? r.top : innerHeight - 80;
      const end = Math.max(0, Math.round(innerHeight - Math.min(innerHeight, bot + 30))); root.style.setProperty('--hsf-end', end + 'px');
      const port = innerHeight - end; let add = '';
      document.querySelectorAll('#app :is(' + SEL + ')').forEach(el => {
        if (!el.__pl) { el.__pl = 1; ro && ro.observe(el) }
        const h = Math.round(el.offsetHeight); if (!h) return;
        const n = 'plsda' + (port + h); if (!made.has(n)) { made.add(n); add += `@keyframes ${n}{${frames(port + h)}}` }
        if (el.style.animationName !== n) el.style.animationName = n;
      });
      if (add) { rules += add; style.textContent = base + rules }
    }
    const later = () => { if (on && !q) q = requestAnimationFrame(() => { q = 0; build() }) };
    return {
      ok,
      start() {
        if (!ok || on) return; on = true;
        style.textContent = base + rules; (document.head || root).appendChild(style);
        root.classList.add('hsf-sda');
        ro = new ResizeObserver(later);
        const app = document.getElementById('app'); if (app) { mo = new MutationObserver(later); mo.observe(app, { childList: true }) }
        addEventListener('resize', later); later();
      },
      stop() {
        if (!on) return; on = false; root.classList.remove('hsf-sda');
        if (ro) ro.disconnect(); if (mo) mo.disconnect(); ro = mo = null; removeEventListener('resize', later);
        document.querySelectorAll('#app :is(' + SEL + ')').forEach(el => { el.__pl = 0; el.style.animationName = '' });
        style.remove();
      },
    };
  })();

  // What actually runs: a choice this engine cannot do falls back (CSS scroll fade → the original; cross-fade → the veil),
  // and the report says both what was chosen and what ran.
  const vtOK = typeof document.startViewTransition === 'function';
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return false } };
  const eff = () => ({ scroll: st.scroll === 'sda' && !sda.ok ? 'off' : st.scroll, theme: reduced() ? 'instant' : st.theme === 'vt' && !vtOK ? 'veil' : st.theme });
  // option 1, build 234's fade (home-scroll-fade.js): the app no longer loads it; loaded here on demand, once
  function fadeJS() {
    if (typeof window.homeScrollFadeKick === 'function') return window.homeScrollFadeKick();
    if (document.getElementById('pl-hsf')) return;
    const s = document.createElement('script'); s.id = 'pl-hsf'; s.src = 'home-scroll-fade.js'; document.head.appendChild(s);
  }
  function apply() {
    const e = eff();
    root.classList.toggle('hsf-off', e.scroll !== 'js');
    if (e.scroll === 'sda') sda.start(); else sda.stop();
    if (e.scroll === 'js') fadeJS();
    root.classList.toggle('pl-still-lanterns', !!st.stillLanterns);
    root.classList.toggle('pl-still-sky', !!st.stillSky);
    root.classList.toggle('pl-still-all', !!st.stillAll);
    root.classList.toggle('pl-plain-digits', !!st.plainDigits);
    root.classList.toggle('pl-still-stars', !!st.stillStars);
    starsWhileScrolling(!!st.starsScrollPause);
  }
  // option 9: the stars hold still while the page scrolls and twinkle again a quarter of a second after it stops
  let starT = 0, starOn = false;
  const starScroll = () => { if (!root.classList.contains('pl-scrolling')) root.classList.add('pl-scrolling'); clearTimeout(starT); starT = setTimeout(() => root.classList.remove('pl-scrolling'), 250) };
  function starsWhileScrolling(on) {
    if (on === starOn) return; starOn = on;
    if (on) addEventListener('scroll', starScroll, { passive: true });
    else { removeEventListener('scroll', starScroll); clearTimeout(starT); root.classList.remove('pl-scrolling') }
  }
  window.perfLabThemeMode = () => st.theme;          // read by more-v2.js themeFade
  // more-v2.js themeFade reports the way it actually changed the look: 'ease' | 'veil' | 'vt' | 'instant'
  let themeLast = '';
  window.perfLabThemeRan = used => { themeLast = used; if (run) run.themeRuns.push(used) };
  const SC = { js: 'التلاشي الأصلي (234)', sda: 'التلاشي بـ CSS المرتبط بالتمرير', off: 'بلا تلاشي (الافتراضي)' };
  const ST = { delay: 'قبل البدء', ui: 'خيط الواجهة (يشمل تجهيز WebView)', sync: 'المزامنة', command: 'أوامر الرسم', swap: 'تبديل الإطار', gpu: 'المعالج الرسومي' };
  const TS = ['طبيعية', 'خفيفة', 'متوسطة', 'شديدة', 'حرجة', 'طارئة', 'إيقاف'];
  const TH = { veil: 'B الإصلاح الجديد (طبقة التغطية)', ease: 'A الأصلي (234)', vt: 'C تلاشٍ متزامن (View Transitions)', instant: 'فوري (تقليل الحركة مفعّل في النظام)' };
  const label = () => {
    const e = eff();
    const sc = SC[st.scroll] + (e.scroll !== st.scroll ? ` ← نُفّذ: ${SC[e.scroll]} (غير مدعوم هنا)` : '');
    const extra = [st.stillLanterns && 'الفوانيس ثابتة', st.stillSky && 'الشمس والأشعة ثابتة', st.stillAll && 'كل الحركات ثابتة', st.stillStars && 'النجوم ثابتة', st.starsScrollPause && 'النجوم تثبت أثناء التمرير', st.plainDigits && 'أرقام رمضان بلا تدرج وظل'].filter(Boolean);
    const th = TH[st.theme] + (e.theme !== st.theme ? ` ← نُفّذ: ${TH[e.theme]}${e.theme === 'veil' ? ' (View Transitions غير مدعوم هنا)' : ''}` : '');
    return { sc, extra, th, chosen: { scroll: st.scroll, theme: st.theme }, ran: e, vt: vtOK, sdaOK: sda.ok };
  };

  // ---- the 30 s measurement: the page's own frames (requestAnimationFrame), long tasks and long animation frames where
  // the engine reports them, and the native frames of the window (Android FrameMetrics / iOS CADisplayLink). It exists
  // only while it runs; afterwards nothing is left listening.
  const HIST = 30;
  let run = null, last = null, hist = [];
  try { hist = JSON.parse(localStorage.perfLabHistory || '[]'); if (!Array.isArray(hist)) hist = []; hist = hist.slice(0, HIST) } catch (e) { hist = [] }
  try { last = JSON.parse(localStorage.perfLabLast || 'null') } catch (e) {}
  const local = d => { const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}` };
  // the device and system: from the native shell when it answers, else what the browser's own string says
  const uaInfo = () => {
    const u = navigator.userAgent || '', a = u.match(/Android ([\d.]+)(?:;[^;)]*)*?; ([^;)]+?)(?: Build|\))/), i = u.match(/(iPhone|iPad|iPod).*? OS ([\d_]+)/);
    if (a) return { os: 'Android ' + a[1], model: a[2].trim() };
    if (i) return { os: (i[1] === 'iPad' ? 'iPadOS ' : 'iOS ') + i[2].replace(/_/g, '.'), model: i[1] };
    if (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) return { os: 'iPadOS', model: 'iPad' };
    return { os: (navigator.platform || '') + '', model: '' };
  };
  const devInfo = () => { let n = null; try { const v = R && typeof R.perfDeviceInfo === 'function' ? R.perfDeviceInfo() : ''; n = v ? JSON.parse(v) : null } catch (e) {} return Object.assign(uaInfo(), n || {}) };
  const pct = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;
  const r2 = v => Math.round(v * 100) / 100;
  function meterStart(seconds, auto) {
    if (run) return false;
    const m = { id: Date.now(), at: local(new Date()), t0: performance.now(), d: [], long: [], loaf: [], native: null, obs: [], mode: label(), seconds, themeRuns: [], hidden: false, auto: !!auto };
    m.onHide = () => { if (document.hidden) m.hidden = true };
    document.addEventListener('visibilitychange', m.onHide);
    // how much was scrolled, and for how long, so runs scrolled by hand differently can be read side by side
    m.sc = { px: 0, ms: 0, y: scrollY, t: 0, min: scrollY, max: scrollY, legs: 0 };
    m.onScroll = () => { const t = performance.now(), y = scrollY; m.sc.px += Math.abs(y - m.sc.y); m.sc.y = y; if (y < m.sc.min) m.sc.min = y; if (y > m.sc.max) m.sc.max = y; if (m.sc.t && t - m.sc.t < 120) m.sc.ms += t - m.sc.t; m.sc.t = t };
    // where the parts that matter sit on the page (read once now, not while scrolling): prayer times, lanterns and Ramadan card
    m.parts = [['المواقيت', '#app .hl-sky'], ['الفوانيس وبطاقة رمضان', '#sh-season']].map(([name, sel]) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { name, top: r.top + scrollY, bottom: r.bottom + scrollY } }).filter(Boolean);
    addEventListener('scroll', m.onScroll, { passive: true });
    // the same scrolling every run: smooth scrolls (drawn by the compositor) to the end of Home and back until the time is up
    if (m.auto) {
      let lastY = -1, legs = 0;
      const step = () => {
        if (run !== m) return;
        if (Math.abs(scrollY - lastY) < 1) { const end = document.documentElement.scrollHeight - innerHeight; scrollTo({ top: legs % 2 ? 0 : end, behavior: 'smooth' }); legs++; m.sc.legs = legs }
        lastY = scrollY; m.autoT = setTimeout(step, 250);
      };
      scrollTo(0, 0); m.autoT = setTimeout(step, 300);
    }
    m.guard = setTimeout(meterEnd, seconds * 1000 + 1500);   // ends even if no frame comes (the app in the background)
    let prev = 0;
    const tick = t => { if (!run) return; if (prev) m.d.push(t - prev); prev = t; if (t - m.t0 < seconds * 1000) m.raf = requestAnimationFrame(tick); else meterEnd() };
    const watch = (type, into) => { try { if (!(PerformanceObserver.supportedEntryTypes || []).includes(type)) return false; const o = new PerformanceObserver(l => l.getEntries().forEach(e => into.push([r2(e.startTime - m.t0), r2(e.duration), type === 'long-animation-frame' ? r2(e.blockingDuration || 0) : 0]))); o.observe({ type, buffered: false }); m.obs.push(o); return true } catch (e) { return false } };
    m.hasLong = watch('longtask', m.long); m.hasLoaf = watch('long-animation-frame', m.loaf);
    try { m.nativeAsked = !!(R && typeof R.perfMeterStart === 'function') && R.perfMeterStart(seconds) !== false } catch (e) { m.nativeAsked = false }
    run = m; m.raf = requestAnimationFrame(tick);
    return true;
  }
  window.onPerfMeter = json => { if (run) { run.native = json; return } if (last && last.pending) { last.native = json; delete last.pending; if (last.rejected) { try { localStorage.perfLabLast = JSON.stringify(last) } catch (e) {} } else keep(last); if (typeof view !== 'undefined' && view === 'perf-lab') render() } };
  function meterEnd() {
    const m = run; if (!m) return; run = null; cancelAnimationFrame(m.raf); clearTimeout(m.guard); clearTimeout(m.autoT); document.removeEventListener('visibilitychange', m.onHide);
    removeEventListener('scroll', m.onScroll);
    m.obs.forEach(o => { try { o.disconnect() } catch (e) {} });     // from here nothing of the measurement is left running
    const d = m.d.slice().sort((a, b) => a - b), med = pct(d, .5) || 16.67;
    const hz = med > 0 ? 1000 / med : 60, budget = 1000 / Math.round(hz);  // the page's own cadence; the native report gives the screen's
    let slow = 0, missed = 0; for (const x of m.d) if (x > budget * 1.5) { slow++; missed += Math.max(0, Math.round(x / budget) - 1) }
    const res = {
      id: m.id, at: m.at, seconds: m.seconds, mode: m.mode, themeRuns: m.themeRuns, hidden: m.hidden, auto: m.auto,
      scroll: { px: Math.round(m.sc.px), seconds: r2(m.sc.ms / 1000), from: Math.round(m.sc.min), to: Math.round(m.sc.max), legs: m.sc.legs,
        passed: m.parts.map(q => ({ name: q.name, seen: q.bottom > m.sc.min && q.top < m.sc.max + innerHeight && m.sc.px > 0, across: m.sc.max - m.sc.min >= Math.min(innerHeight, q.bottom - q.top) })) },
      page: { frames: m.d.length + 1, fps: r2(m.d.length / (m.seconds || 1)), cadenceHz: r2(hz), p50: r2(pct(d, .5)), p95: r2(pct(d, .95)), p99: r2(pct(d, .99)), worst: r2(d[d.length - 1] || 0), slow, missed },
      longTasks: m.hasLong ? { n: m.long.length, totalMs: r2(m.long.reduce((s, x) => s + x[1], 0)), maxMs: r2(Math.max(0, ...m.long.map(x => x[1]))) } : null,
      loaf: m.hasLoaf ? { n: m.loaf.length, maxMs: r2(Math.max(0, ...m.loaf.map(x => x[1]))), blockingMs: r2(m.loaf.reduce((s, x) => s + x[2], 0)) } : null,
      native: m.native, nativeAsked: m.nativeAsked,
      device: devInfo(),
      ua: navigator.userAgent.replace(/\([^)]*\)/, '(…)'), dpr: devicePixelRatio, screen: innerWidth + '×' + innerHeight,
      theme: document.body.classList.contains('dark') ? 'dark' : 'light', textSize: (() => { try { return localStorage.uiTextSize || 'm' } catch (e) { return 'm' } })(),
    };
    if (m.nativeAsked && !m.native) res.pending = true;     // the native summary comes a moment later, through onPerfMeter
    // a run that did not do what it was for is shown with its reason and is not kept in the history
    const sc = res.scroll, needs = [];
    if (m.hidden) needs.push('انتقل التطبيق إلى الخلفية أثناء القياس');
    if (m.auto) {
      if (sc.px < 2 * innerHeight) needs.push(`مسافة التمرير ${sc.px} بكسل أقل من المطلوب (${2 * innerHeight})`);
      if (sc.legs < 2) needs.push('لم يكتمل ذهاب وإياب واحد على الأقل');
      sc.passed.filter(q => !q.seen || !q.across).forEach(q => needs.push(`لم يمر التمرير عبر ${q.name}`));
    } else if (sc.px < innerHeight && !m.themeRuns.length) needs.push('لم يحدث تمرير كافٍ (أقل من شاشة واحدة) ولا تبديل للثيم');
    if (needs.length) res.rejected = needs;
    if (res.rejected) { last = res; try { localStorage.perfLabLast = JSON.stringify(res) } catch (e) {} } else keep(res); try { typeof showSmallNotice === 'function' && showSmallNotice('انتهى القياس · افتح «اختبار سلاسة الواجهة» لعرض النتائج') } catch (e) {}
    if (view === 'perf-lab') render();
  }
  // the last report, and the last 30 in a local history (this device only)
  function keep(res) {
    last = res; hist = [res].concat(hist.filter(h => h && h.id !== res.id)).slice(0, HIST);
    try { localStorage.perfLabLast = JSON.stringify(res); localStorage.perfLabHistory = JSON.stringify(hist) } catch (e) {}
  }

  function report(x) {
    if (!x) return 'لا توجد نتائج بعد.';
    const n = x.native, dv = Object.assign({}, x.device || {}, (n && n.device) || {}), p = x.page;
    const L = [];
    L.push('تقرير سلاسة الواجهة · مصحفي (نسخة داخلية)');
    L.push(`الوقت: ${x.at} · المدة: ${x.seconds} ث`);
    L.push(`الجهاز: ${dv.model || '?'} · ${dv.os || ''}${dv.webview ? ' · WebView ' + dv.webview : ''}${dv.maxHz ? ' · أعلى معدل ' + dv.maxHz + 'Hz' : ''}${dv.refreshHz ? ' · المعدل الحالي ' + dv.refreshHz + 'Hz' : ''}${dv.modesHz ? ' · المعدلات ' + dv.modesHz.join('/') : ''}${dv.lowPower ? ' · وضع توفير الطاقة' : ''}`);
    L.push(`المتصفح: ${x.ua}`);
    L.push(`الشاشة: ${x.screen} @${x.dpr} · الثيم: ${x.theme} · حجم الخط: ${x.textSize}`);
    L.push(`التمرير: ${x.mode.sc}${x.mode.extra.length ? ' + ' + x.mode.extra.join(' + ') : ''}`);
    L.push(`تبديل الثيم: ${x.mode.th}`);
    if (x.rejected) L.splice(1, 0, '⚠️ قياس مرفوض، لم يُحفظ في السجل: ' + x.rejected.join('، '));
    if (x.scroll) {
      L.push(`حركة التمرير: ${x.auto ? 'تلقائي موحّد' : 'يدوي (بالإصبع)'} · المسافة ${x.scroll.px} بكسل · وقت التمرير الفعلي ${x.scroll.seconds} ث${x.scroll.to != null ? ` · من ${x.scroll.from} إلى ${x.scroll.to}` : ''}${x.auto && x.scroll.legs ? ` · ${x.scroll.legs} مقاطع` : ''}`);
      if (x.scroll.passed && x.scroll.passed.length) L.push('  مرّ عبر: ' + x.scroll.passed.map(q => q.name + (q.seen && q.across ? ' ✓' : ' ✗')).join(' · '));
      if (x.auto) L.push('  ملاحظة: التمرير التلقائي سلس يرسمه المُركِّب ولا يمر بأحداث اللمس؛ يقيس كلفة الرسم نفسها بثبات، وأي تقطيع في الصفحة يظهر فيه، لكن احكم على الإحساس النهائي بقياس يدوي أيضًا.');
    }
    const runs = x.themeRuns || []; if (runs.length) { const c = {}; runs.forEach(u => c[u] = (c[u] || 0) + 1); L.push(`تبديلات الثيم أثناء القياس: ${runs.length} · نُفّذ فعليًا: ${Object.entries(c).map(([k, v]) => (TH[k] || k) + ' ×' + v).join('، ')}`) }
    if (x.hidden) L.push('تنبيه: انتقل التطبيق إلى الخلفية أثناء القياس، فالأرقام ناقصة.');
    if (n) {
      L.push(`— إطارات النظام (${n.source}${n.source === 'CADisplayLink' ? '، إطارات التطبيق لا محتوى الويب' : ''}):`);
      L.push(`  الإطارات ${n.frames} · ${n.fps} إطار/ث · معدل التحديث ${n.refreshHz}Hz (الميزانية ${n.budgetMs} ms)`);
      L.push(`  ${n.source === 'FrameMetrics' ? 'زمن الإطار' : 'الفاصل بين الإطارات'} P50 ${n.p50} · P95 ${n.p95} · P99 ${n.p99} · الأسوأ ${n.worst} ms`);
      L.push(`  إطارات بطيئة ${n.slow}${n.slowPct != null ? ' (' + n.slowPct + '%)' : ''}${n.frozen != null ? ' · متجمدة (>700ms) ' + n.frozen : ''} · تحديثات فائتة ${n.missedVsyncs}${n.longestGapMs != null ? ' · أطول فجوة ' + n.longestGapMs + ' ms' : ''}`);
      if (x.scroll && x.scroll.seconds > 0) L.push(`  بطيئة لكل ثانية تمرير: ${r2(n.slow / x.scroll.seconds)}`);
      if (n.stages) L.push('  المراحل (P95 · عدد الإطارات البطيئة التي كانت أطول مراحلها): ' + Object.entries(n.stages).map(([k, v]) => `${ST[k] || k} ${v.p95} ms · ${v.slowMost}`).join(' | '));
      if (n.thermalStart != null && n.thermalStart >= 0) L.push(`  حرارة الجهاز: عند البدء ${TS[n.thermalStart] || n.thermalStart} · عند الانتهاء ${TS[n.thermalEnd] || n.thermalEnd}`);
      if (n.refreshHzStart) L.push(`  معدل الشاشة: عند البدء ${n.refreshHzStart}Hz · عند الانتهاء ${n.refreshHz}Hz`);
      if (n.measuredHz) L.push(`  معدل التحديث الفعلي المقيس من الإطارات: ${n.measuredHz}Hz`);
      if (n.headroomStart != null || n.headroomEnd != null) L.push(`  هامش الحرارة (1.0 = بداية الخنق): عند البدء ${n.headroomStart ?? '—'} · عند الانتهاء ${n.headroomEnd ?? '—'}`);
      if (n.lostReports > 0) L.push(`  ⚠️ تقارير إطارات لم تصل للقياس: ${n.lostReports} (الأرقام أقل دقة)`);
    } else L.push(x.nativeAsked ? '— إطارات النظام: لم تصل بعد' : '— إطارات النظام: غير متاحة على هذا الجهاز');
    L.push('— إطارات الصفحة (requestAnimationFrame):');
    L.push(`  ${p.frames} إطار · ${p.fps} إطار/ث · إيقاع الصفحة ${p.cadenceHz}Hz`);
    L.push(`  الفاصل P50 ${p.p50} · P95 ${p.p95} · P99 ${p.p99} · الأسوأ (أطول تجمد) ${p.worst} ms · بطيئة ${p.slow} · فائتة ${p.missed}`);
    L.push(x.longTasks ? `— المهام الطويلة (>50ms): ${x.longTasks.n} · المجموع ${x.longTasks.totalMs} ms · الأطول ${x.longTasks.maxMs} ms` : '— المهام الطويلة: لا يدعمها هذا المحرك');
    if (x.loaf) L.push(`— إطارات الحركة الطويلة: ${x.loaf.n} · الأطول ${x.loaf.maxMs} ms · زمن الحجب ${x.loaf.blockingMs} ms`);
    return L.join('\n');
  }

  // one line per saved measurement: what ran, the device, the main numbers
  function histLine(x) {
    const n = x.native, p = x.page || {}, dv = Object.assign({}, x.device || {}, (n && n.device) || {});
    return `${dv.model || '?'} · ${dv.os || ''} · التمرير: ${x.mode ? x.mode.sc : '?'}${x.mode && x.mode.extra.length ? ' + ' + x.mode.extra.join(' + ') : ''} · الثيم: ${x.mode ? x.mode.th : '?'}`
      + (n ? ` · ${n.source} P95 ${n.p95} ms · بطيئة ${n.slow}` : '') + ` · الصفحة P95 ${p.p95} ms · فائتة ${p.missed}` + (x.scroll ? ` · ${x.auto ? 'تلقائي' : 'يدوي'} ${x.scroll.seconds} ث تمرير` : '') + (x.hidden ? ' · (انتقل للخلفية)' : '');
  }
  // ---- the page
  const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const opt = (on, title, sub, action) => `<button type="button" class="menu-row pl-row${on ? ' on' : ''}" role="${action.startsWith('perfLab.set') ? 'radio' : 'switch'}" aria-checked="${!!on}" onclick="${action}"><span class="menu-label"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="pl-mark">${on ? '●' : '○'}</span></button>`;
  function render() {
    if (typeof enterSection !== 'function' || typeof app === 'undefined') return;
    enterSection('perf-lab', 'n-more');
    const heading = typeof sectionHeading === 'function' ? sectionHeading('اختبار سلاسة الواجهة', 'نسخة داخلية فقط · يبقى على هذا الجهاز', 'moreHome()') : '<h1>اختبار سلاسة الواجهة</h1>';
    app.innerHTML = `<div class="pl">${heading}
      <style>.pl{padding:0 16px calc(170px + env(safe-area-inset-bottom,0px))}.pl .pl-hist{margin:6px 0;padding:10px 12px;border-radius:14px;background:rgba(127,127,127,.1);font-size:12px;line-height:1.6}.pl .pl-hist b{font-size:13px}.pl h3{margin:18px 4px 8px;font-size:15px}.pl .pl-row{width:100%;display:flex;align-items:center;gap:10px;text-align:start}.pl .pl-row small{display:block;opacity:.7;font-size:12px;margin-top:2px}.pl .pl-row.on{outline:2px solid #c99d52;outline-offset:-2px}.pl .pl-mark{margin-inline-start:auto;color:#c99d52}.pl-btns{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.pl-btns button{flex:1 1 30%;padding:12px 8px;border-radius:14px;border:1px solid rgba(201,157,82,.5);background:rgba(201,157,82,.12);color:inherit;font:inherit}.pl pre{font-family:inherit;white-space:pre-wrap;direction:rtl;font-size:12px;line-height:1.6;background:rgba(127,127,127,.1);border-radius:14px;padding:12px}</style>
      <div class="pl-btns"><button type="button" onclick="perfLab.reset()">إعادة كل الخيارات إلى الافتراضي</button></div>
      <p style="margin:0 4px;font-size:12px;opacity:.75">الافتراضي: بلا تلاشي التمرير (3)، وللثيم ${DEF.theme === 'vt' ? 'C (وB إن لم يُدعم)' : 'B'}. ${vtOK ? 'هذا الجهاز يدعم View Transitions.' : 'هذا الجهاز لا يدعم View Transitions: خيار التلاشي المتزامن يعمل بالإصلاح الجديد.'}</p>
      <h3>تمرير الرئيسية</h3>
      ${opt(st.scroll === 'js', '1 · التلاشي الأصلي (234)', 'التلاشي بجافاسكربت كما في 234، للمقارنة فقط', "perfLab.set('scroll','js')")}
      ${opt(st.scroll === 'sda', '2 · الوضع المحسّن (CSS مرتبط بالتمرير)', sda.ok ? 'نفس المنحنى، يعمل على المُركِّب' : 'غير مدعوم على هذا المحرك: يبقى بلا تلاشٍ', "perfLab.set('scroll','sda')")}
      ${opt(st.scroll === 'off', '3 · بلا تلاشي التمرير (الافتراضي)', 'الكتل تظهر كاملة، مع حركة دخولها الأولى فقط', "perfLab.set('scroll','off')")}
      ${opt(st.stillLanterns, '4 · إيقاف حركة الفوانيس', 'تبقى ظاهرة في مكانها', "perfLab.flip('stillLanterns')")}
      ${opt(st.stillSky, '5 · إيقاف حركة الشمس والأشعة', 'تبقى ظاهرة في مكانها', "perfLab.flip('stillSky')")}
      ${opt(st.stillAll, '6 · إيقاف جميع الحركات الزخرفية (تشخيص)', 'كل ما يتحرك في الرئيسية يثبت ويبقى ظاهرًا', "perfLab.flip('stillAll')")}
      ${opt(st.plainDigits, '7 · أرقام رمضان دون التدرج والظل (تشخيص)', 'لون ذهبي واحد بدل التدرج والظل', "perfLab.flip('plainDigits')")}
      ${opt(st.stillStars, '8 · إيقاف وميض النجوم (تشخيص)', 'نجوم سماء الليل الستون تبقى ظاهرة دون وميض', "perfLab.flip('stillStars')")}
      ${opt(st.starsScrollPause, '9 · النجوم تثبت أثناء التمرير فقط (تجربة)', 'تتوقف عن الوميض ما دامت الصفحة تتحرك، وتعود بعد ربع ثانية من توقفها', "perfLab.flip('starsScrollPause')")}
      <div class="pl-btns"><button type="button" onclick="perfLab.reset()">إعادة كل الخيارات إلى الافتراضي</button></div>
      <h3>تبديل الوضع الداكن والفاتح</h3>
      ${opt(st.theme === 'ease', 'A · الأصلي (234)', 'تدرّج ألوان كل العناصر', "perfLab.set('theme','ease')")}
      ${opt(st.theme === 'veil', `B · طبقة التغطية${DEF.theme === 'veil' ? ' (الافتراضي)' : ' (البديل عند عدم دعم C)'}`, 'طبقة بلون الثيم الجديد تغطي ثم تنكشف', "perfLab.set('theme','veil')")}
      ${opt(st.theme === 'vt', `C · تلاشٍ متزامن دون شاشة فارغة${DEF.theme === 'vt' ? ' (الافتراضي)' : ''}`, typeof document.startViewTransition === 'function' ? 'View Transitions: صورة الثيم القديم تتلاشى فوق الجديد' : 'غير مدعوم هنا: يُستخدم الإصلاح الجديد', "perfLab.set('theme','vt')")}
      <h3>قياس الأداء (30 ثانية)</h3>
      <p style="margin:0 4px;font-size:13px;opacity:.8">بعد البدء تنتقل إلى الرئيسية؛ مرّر للأعلى والأسفل أو بدّل الثيم من «المزيد» حتى ينتهي الوقت. في القياس التلقائي يمرّر التطبيق بنفسه بنفس الطريقة كل مرة، فلا تلمس الشاشة. للمقارنة: كرر كل خيار 3 مرات بالتناوب (1، 3، 1، 3…) والجهاز غير ساخن وغير موصول بالشاحن.</p>
      <div class="pl-btns"><button type="button" onclick="perfLab.measure()">${run ? 'القياس جارٍ…' : 'بدء القياس (تمرير يدوي)'}</button><button type="button" onclick="perfLab.measure(true)">قياس بتمرير تلقائي موحّد</button><button type="button" onclick="perfLab.show()">عرض النتائج</button><button type="button" onclick="perfLab.copy()">نسخ التقرير</button></div>
      <pre id="pl-out">${E(report(last))}</pre>
      <h3>سجل القياسات (${hist.length} من ${HIST} · على هذا الجهاز فقط)</h3>
      ${hist.length ? hist.map((h, i) => `<div class="pl-hist"><b>${i + 1} · ${E(h.at || '')}</b><br>${E(histLine(h))}</div>`).join('') : '<p style="margin:0 4px;font-size:13px;opacity:.7">لا توجد قياسات محفوظة بعد.</p>'}
      <div class="pl-btns"><button type="button" onclick="perfLab.copyAll()">نسخ كل القياسات (${hist.length})</button><button type="button" onclick="perfLab.clearHistory()">مسح السجل</button></div></div>`;
  }
  window.perfLab = {
    open: render,
    set(k, v) { st[k] = v; save(); apply(); render() },
    flip(k) { st[k] = !st[k]; save(); apply(); render() },
    reset() { st = Object.assign({}, DEF); save(); apply(); render() },
    measure(auto) {
      if (run) return;
      try { typeof showSmallNotice === 'function' && showSmallNotice(auto ? 'يبدأ القياس بعد 3 ثوانٍ · 30 ثانية من التمرير التلقائي، لا تلمس الشاشة' : 'يبدأ القياس بعد 3 ثوانٍ · 30 ثانية') } catch (e) {}
      try { typeof home === 'function' && home() } catch (e) {}
      setTimeout(() => meterStart(30, auto), 3000);
    },
    show() { render(); const o = document.getElementById('pl-out'); if (o) o.scrollIntoView({ block: 'center' }) },
    copy() {
      const t = report(last);
      try { if (R && typeof R.copyText === 'function') { R.copyText(t); return } } catch (e) {}
      try { navigator.clipboard.writeText(t).then(() => { try { showSmallNotice('نُسخ التقرير') } catch (e) {} }) } catch (e) {}
    },
    copyAll() {
      const t = hist.length ? hist.map((h, i) => `#${i + 1}\n` + report(h)).join('\n\n────────\n\n') : report(null);
      try { if (R && typeof R.copyText === 'function') { R.copyText(t); return } } catch (e) {}
      try { navigator.clipboard.writeText(t).then(() => { try { showSmallNotice('نُسخت ' + hist.length + ' قياسات') } catch (e) {} }) } catch (e) {}
    },
    clearHistory() {
      hist = []; last = null;
      try { localStorage.removeItem('perfLabHistory'); localStorage.removeItem('perfLabLast') } catch (e) {}
      render();
    },
    history: () => hist.slice(),
    state: () => Object.assign({}, st),
    report: () => report(last),
  };
  apply();
})();
