/* «اختبار سلاسة الواجهة» — internal test builds only (app-shell.js loads this file only when the build says it is an
   internal test build: Android StartupTrace.internal, iOS -DMUSHAFI_INTERNAL from TestFlight; production builds never
   load it). It lets the tester compare, on the real device, the Home scroll and the change of look in several ways, and
   measure 30 s of frames there:
   - scroll fade: the original (home-scroll-fade.js), the CSS scroll-driven version (below), or none (diagnosis);
   - diagnosis toggles, each on its own: lanterns still, sun and rays still, every Home animation still (all stay
     visible, only their movement stops), the Ramadan countdown digits drawn plain (no gradient, no shadow);
   - change of look: the original easing (build 234), the veil (default), or a View Transition cross-fade.
   Everything is kept in localStorage.perfLab on this device only; nothing is sent anywhere. The measurement keeps its
   numbers in memory and, for the last report only, in localStorage.perfLabLast. */
(() => {
  'use strict';
  const R = window.AndroidReader;
  const internal = window.MushafiInternalBuild === true || (() => { try { return R && typeof R.internalBuild === 'function' && R.internalBuild() === true } catch (e) { return false } })();
  if (!internal || window.perfLab) return;
  const root = document.documentElement;
  const DEF = { scroll: 'js', stillLanterns: false, stillSky: false, stillAll: false, plainDigits: false, theme: 'veil' };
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

  function apply() {
    root.classList.toggle('hsf-off', st.scroll !== 'js');
    if (st.scroll === 'sda') sda.start(); else sda.stop();
    if (st.scroll === 'js' && typeof window.homeScrollFadeKick === 'function') window.homeScrollFadeKick();
    root.classList.toggle('pl-still-lanterns', !!st.stillLanterns);
    root.classList.toggle('pl-still-sky', !!st.stillSky);
    root.classList.toggle('pl-still-all', !!st.stillAll);
    root.classList.toggle('pl-plain-digits', !!st.plainDigits);
  }
  window.perfLabThemeMode = () => st.theme;          // read by more-v2.js themeFade
  const label = () => {
    const sc = { js: 'التلاشي الأصلي (234)', sda: 'التلاشي بـ CSS المرتبط بالتمرير', off: 'بلا تلاشي (تشخيص)' }[st.scroll];
    const extra = [st.stillLanterns && 'الفوانيس ثابتة', st.stillSky && 'الشمس والأشعة ثابتة', st.stillAll && 'كل الحركات ثابتة', st.plainDigits && 'أرقام رمضان بلا تدرج وظل'].filter(Boolean);
    const th = { veil: 'الإصلاح الجديد (طبقة التغطية)', ease: 'الأصلي (234)', vt: 'تلاشٍ متزامن (View Transitions)' }[st.theme];
    return { sc, extra, th };
  };

  // ---- the 30 s measurement: the page's own frames (requestAnimationFrame), long tasks and long animation frames where
  // the engine reports them, and the native frames of the window (Android FrameMetrics / iOS CADisplayLink). It exists
  // only while it runs; afterwards nothing is left listening.
  let run = null, last = null;
  try { last = JSON.parse(localStorage.perfLabLast || 'null') } catch (e) {}
  const pct = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;
  const r2 = v => Math.round(v * 100) / 100;
  function meterStart(seconds) {
    if (run) return false;
    const m = { t0: performance.now(), d: [], long: [], loaf: [], native: null, obs: [], mode: label(), seconds };
    let prev = 0;
    const tick = t => { if (!run) return; if (prev) m.d.push(t - prev); prev = t; if (t - m.t0 < seconds * 1000) m.raf = requestAnimationFrame(tick); else meterEnd() };
    const watch = (type, into) => { try { if (!(PerformanceObserver.supportedEntryTypes || []).includes(type)) return false; const o = new PerformanceObserver(l => l.getEntries().forEach(e => into.push([r2(e.startTime - m.t0), r2(e.duration), type === 'long-animation-frame' ? r2(e.blockingDuration || 0) : 0]))); o.observe({ type, buffered: false }); m.obs.push(o); return true } catch (e) { return false } };
    m.hasLong = watch('longtask', m.long); m.hasLoaf = watch('long-animation-frame', m.loaf);
    try { m.nativeAsked = !!(R && typeof R.perfMeterStart === 'function') && R.perfMeterStart(seconds) !== false } catch (e) { m.nativeAsked = false }
    run = m; m.raf = requestAnimationFrame(tick);
    return true;
  }
  window.onPerfMeter = json => { if (run) { run.native = json; return } if (last && last.pending) { last.native = json; delete last.pending; keep(last); if (typeof view !== 'undefined' && view === 'perf-lab') render() } };
  function meterEnd() {
    const m = run; if (!m) return; run = null; cancelAnimationFrame(m.raf); m.obs.forEach(o => { try { o.disconnect() } catch (e) {} });
    const d = m.d.slice().sort((a, b) => a - b), med = pct(d, .5) || 16.67;
    const hz = med > 0 ? 1000 / med : 60, budget = 1000 / Math.round(hz);  // the page's own cadence; the native report gives the screen's
    let slow = 0, missed = 0; for (const x of m.d) if (x > budget * 1.5) { slow++; missed += Math.max(0, Math.round(x / budget) - 1) }
    const res = {
      at: new Date().toISOString().slice(0, 19).replace('T', ' '), seconds: m.seconds, mode: m.mode,
      page: { frames: m.d.length + 1, fps: r2(m.d.length / (m.seconds || 1)), cadenceHz: r2(hz), p50: r2(pct(d, .5)), p95: r2(pct(d, .95)), p99: r2(pct(d, .99)), worst: r2(d[d.length - 1] || 0), slow, missed },
      longTasks: m.hasLong ? { n: m.long.length, totalMs: r2(m.long.reduce((s, x) => s + x[1], 0)), maxMs: r2(Math.max(0, ...m.long.map(x => x[1]))) } : null,
      loaf: m.hasLoaf ? { n: m.loaf.length, maxMs: r2(Math.max(0, ...m.loaf.map(x => x[1]))), blockingMs: r2(m.loaf.reduce((s, x) => s + x[2], 0)) } : null,
      native: m.native, nativeAsked: m.nativeAsked,
      device: (() => { try { const v = R && typeof R.perfDeviceInfo === 'function' ? R.perfDeviceInfo() : ''; return v ? JSON.parse(v) : null } catch (e) { return null } })(),
      ua: navigator.userAgent.replace(/\([^)]*\)/, '(…)'), dpr: devicePixelRatio, screen: innerWidth + '×' + innerHeight,
      theme: document.body.classList.contains('dark') ? 'dark' : 'light', textSize: (() => { try { return localStorage.uiTextSize || 'm' } catch (e) { return 'm' } })(),
    };
    if (m.nativeAsked && !m.native) res.pending = true;     // the native summary comes a moment later, through onPerfMeter
    keep(res); try { typeof showSmallNotice === 'function' && showSmallNotice('انتهى القياس · افتح «اختبار سلاسة الواجهة» لعرض النتائج') } catch (e) {}
    if (view === 'perf-lab') render();
  }
  function keep(res) { last = res; try { localStorage.perfLabLast = JSON.stringify(res) } catch (e) {} }

  function report(x) {
    if (!x) return 'لا توجد نتائج بعد.';
    const n = x.native, dv = (n && n.device) || x.device || {}, p = x.page;
    const L = [];
    L.push('تقرير سلاسة الواجهة · مصحفي (نسخة داخلية)');
    L.push(`الوقت: ${x.at} · المدة: ${x.seconds} ث`);
    L.push(`الجهاز: ${dv.model || '?'} · ${dv.os || ''}${dv.webview ? ' · WebView ' + dv.webview : ''}${dv.maxHz ? ' · أعلى معدل ' + dv.maxHz + 'Hz' : ''}${dv.refreshHz ? ' · المعدل الحالي ' + dv.refreshHz + 'Hz' : ''}${dv.modesHz ? ' · المعدلات ' + dv.modesHz.join('/') : ''}${dv.lowPower ? ' · وضع توفير الطاقة' : ''}`);
    L.push(`المتصفح: ${x.ua}`);
    L.push(`الشاشة: ${x.screen} @${x.dpr} · الثيم: ${x.theme} · حجم الخط: ${x.textSize}`);
    L.push(`الوضع: ${x.mode.sc}${x.mode.extra.length ? ' + ' + x.mode.extra.join(' + ') : ''} · تبديل الثيم: ${x.mode.th}`);
    if (n) {
      L.push(`— إطارات النظام (${n.source}${n.source === 'CADisplayLink' ? '، إطارات التطبيق لا محتوى الويب' : ''}):`);
      L.push(`  الإطارات ${n.frames} · ${n.fps} إطار/ث · معدل التحديث ${n.refreshHz}Hz (الميزانية ${n.budgetMs} ms)`);
      L.push(`  ${n.source === 'FrameMetrics' ? 'زمن الإطار' : 'الفاصل بين الإطارات'} P50 ${n.p50} · P95 ${n.p95} · P99 ${n.p99} · الأسوأ ${n.worst} ms`);
      L.push(`  إطارات بطيئة ${n.slow}${n.frozen != null ? ' · متجمدة (>700ms) ' + n.frozen : ''} · تحديثات فائتة ${n.missedVsyncs}${n.longestGapMs != null ? ' · أطول فجوة ' + n.longestGapMs + ' ms' : ''}`);
    } else L.push(x.nativeAsked ? '— إطارات النظام: لم تصل بعد' : '— إطارات النظام: غير متاحة على هذا الجهاز');
    L.push('— إطارات الصفحة (requestAnimationFrame):');
    L.push(`  ${p.frames} إطار · ${p.fps} إطار/ث · إيقاع الصفحة ${p.cadenceHz}Hz`);
    L.push(`  الفاصل P50 ${p.p50} · P95 ${p.p95} · P99 ${p.p99} · الأسوأ (أطول تجمد) ${p.worst} ms · بطيئة ${p.slow} · فائتة ${p.missed}`);
    L.push(x.longTasks ? `— المهام الطويلة (>50ms): ${x.longTasks.n} · المجموع ${x.longTasks.totalMs} ms · الأطول ${x.longTasks.maxMs} ms` : '— المهام الطويلة: لا يدعمها هذا المحرك');
    if (x.loaf) L.push(`— إطارات الحركة الطويلة: ${x.loaf.n} · الأطول ${x.loaf.maxMs} ms · زمن الحجب ${x.loaf.blockingMs} ms`);
    return L.join('\n');
  }

  // ---- the page
  const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const opt = (on, title, sub, action) => `<button type="button" class="menu-row pl-row${on ? ' on' : ''}" role="${action.startsWith('perfLab.set') ? 'radio' : 'switch'}" aria-checked="${!!on}" onclick="${action}"><span class="menu-label"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="pl-mark">${on ? '●' : '○'}</span></button>`;
  function render() {
    if (typeof enterSection !== 'function' || typeof app === 'undefined') return;
    enterSection('perf-lab', 'n-more');
    const heading = typeof sectionHeading === 'function' ? sectionHeading('اختبار سلاسة الواجهة', 'نسخة داخلية فقط · يبقى على هذا الجهاز', 'moreHome()') : '<h1>اختبار سلاسة الواجهة</h1>';
    app.innerHTML = `<div class="pl">${heading}
      <style>.pl{padding:0 16px 120px}.pl h3{margin:18px 4px 8px;font-size:15px}.pl .pl-row{width:100%;display:flex;align-items:center;gap:10px;text-align:start}.pl .pl-row small{display:block;opacity:.7;font-size:12px;margin-top:2px}.pl .pl-row.on{outline:2px solid #c99d52;outline-offset:-2px}.pl .pl-mark{margin-inline-start:auto;color:#c99d52}.pl-btns{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.pl-btns button{flex:1 1 30%;padding:12px 8px;border-radius:14px;border:1px solid rgba(201,157,82,.5);background:rgba(201,157,82,.12);color:inherit;font:inherit}.pl pre{font-family:inherit;white-space:pre-wrap;direction:rtl;font-size:12px;line-height:1.6;background:rgba(127,127,127,.1);border-radius:14px;padding:12px}</style>
      <h3>تمرير الرئيسية</h3>
      ${opt(st.scroll === 'js', '1 · الوضع الأصلي 234', 'التلاشي بجافاسكربت كما في النسخة الحالية', "perfLab.set('scroll','js')")}
      ${opt(st.scroll === 'sda', '2 · الوضع المحسّن (CSS مرتبط بالتمرير)', sda.ok ? 'نفس المنحنى، يعمل على المُركِّب' : 'غير مدعوم على هذا المحرك: يبقى الأصلي', "perfLab.set('scroll','sda')")}
      ${opt(st.scroll === 'off', '3 · تعطيل تلاشي التمرير (تشخيص)', 'الكتل تظهر كاملة دون تلاشٍ', "perfLab.set('scroll','off')")}
      ${opt(st.stillLanterns, '4 · إيقاف حركة الفوانيس', 'تبقى ظاهرة في مكانها', "perfLab.flip('stillLanterns')")}
      ${opt(st.stillSky, '5 · إيقاف حركة الشمس والأشعة', 'تبقى ظاهرة في مكانها', "perfLab.flip('stillSky')")}
      ${opt(st.stillAll, '6 · إيقاف جميع الحركات الزخرفية (تشخيص)', 'كل ما يتحرك في الرئيسية يثبت ويبقى ظاهرًا', "perfLab.flip('stillAll')")}
      ${opt(st.plainDigits, '7 · أرقام رمضان دون التدرج والظل (تشخيص)', 'لون ذهبي واحد بدل التدرج والظل', "perfLab.flip('plainDigits')")}
      <div class="pl-btns"><button type="button" onclick="perfLab.reset()">8 · إعادة كل الخيارات إلى الافتراضي</button></div>
      <h3>تبديل الوضع الداكن والفاتح</h3>
      ${opt(st.theme === 'ease', 'الأصلي (234)', 'تدرّج ألوان كل العناصر', "perfLab.set('theme','ease')")}
      ${opt(st.theme === 'veil', 'الإصلاح الجديد', 'طبقة بلون الثيم الجديد تغطي ثم تنكشف', "perfLab.set('theme','veil')")}
      ${opt(st.theme === 'vt', 'تلاشٍ متزامن دون شاشة فارغة', typeof document.startViewTransition === 'function' ? 'View Transitions: صورة الثيم القديم تتلاشى فوق الجديد' : 'غير مدعوم هنا: يُستخدم الإصلاح الجديد', "perfLab.set('theme','vt')")}
      <h3>قياس الأداء (30 ثانية)</h3>
      <p style="margin:0 4px;font-size:13px;opacity:.8">بعد البدء تنتقل إلى الرئيسية؛ مرّر للأعلى والأسفل أو بدّل الثيم من «المزيد» حتى ينتهي الوقت.</p>
      <div class="pl-btns"><button type="button" onclick="perfLab.measure()">${run ? 'القياس جارٍ…' : 'بدء القياس'}</button><button type="button" onclick="perfLab.show()">عرض النتائج</button><button type="button" onclick="perfLab.copy()">نسخ التقرير</button></div>
      <pre id="pl-out">${E(report(last))}</pre></div>`;
  }
  window.perfLab = {
    open: render,
    set(k, v) { st[k] = v; save(); apply(); render() },
    flip(k) { st[k] = !st[k]; save(); apply(); render() },
    reset() { st = Object.assign({}, DEF); save(); apply(); render() },
    measure() {
      if (run) return;
      try { typeof showSmallNotice === 'function' && showSmallNotice('يبدأ القياس بعد 3 ثوانٍ · 30 ثانية') } catch (e) {}
      try { typeof home === 'function' && home() } catch (e) {}
      setTimeout(() => meterStart(30), 3000);
    },
    show() { render(); const o = document.getElementById('pl-out'); if (o) o.scrollIntoView({ block: 'center' }) },
    copy() {
      const t = report(last);
      try { if (R && typeof R.copyText === 'function') { R.copyText(t); return } } catch (e) {}
      try { navigator.clipboard.writeText(t).then(() => { try { showSmallNotice('نُسخ التقرير') } catch (e) {} }) } catch (e) {}
    },
    state: () => Object.assign({}, st),
    report: () => report(last),
  };
  apply();
})();
