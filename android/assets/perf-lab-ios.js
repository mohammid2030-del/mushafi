'use strict';
/* «تشخيص iOS»: iPhone and iPad, internal test builds only. perf-lab.js loads this file, and perf-lab.js itself is
   loaded only in internal builds (app-shell.js), so App Store builds and Android never run it. It adds to the lab:
   - what the two frame meters really count, and their limits (requestAnimationFrame in the page, CADisplayLink in the app);
   - the device's heat, Low Power Mode, the screen's top rate, and the app process's memory (WebKit's own processes
     are separate and not included);
   - counters for the work being studied, and the trials of Diagnostics.swift, each off until switched on.
   Everything stays on this device. */
(function () {
  const R = window.AndroidReader;
  const IOS = window.MushafiPlatform === 'ios' || document.documentElement.classList.contains('platform-ios');
  if (!IOS || !window.perfLab || window.perfLabIOS) return;
  const has = m => !!(R && typeof R[m] === 'function');
  const J = (m, ...a) => { try { const v = has(m) ? R[m](...a) : ''; return v ? JSON.parse(v) : null } catch (e) { return null } };
  const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const r1 = v => Math.round(v * 10) / 10;
  const yes = v => v ? 'نعم' : 'لا';
  const TSI = ['طبيعية', 'معتدلة', 'مرتفعة', 'حرجة'];          // ProcessInfo.thermalState 0…3
  const th = v => (v != null && v >= 0 && TSI[v]) || '—';
  const CN = {
    'compass.update': 'تحديثات البوصلة من النظام',
    'player.fg.tick': 'حالة المشغّل للصفحة (المقدمة، دورية)', 'player.fg.other': 'حالة المشغّل للصفحة (المقدمة، تغيّر)',
    'player.bg.tick': 'حالة المشغّل للصفحة (الخلفية، دورية)', 'player.bg.other': 'حالة المشغّل للصفحة (الخلفية، تغيّر)',
    'player.bg.held': 'حالات مؤجلة في الخلفية (التجربة)', 'player.resumeDelivery': 'تسليم آخر حالة عند العودة',
    'splash.released': 'تحرير WebView المقدمة', 'splash.rebuilt': 'إعادة إنشائه',
  };
  // compass updates that reach the page (the native counter counts those the system sends)
  let qiblaCalls = 0;
  const prevQibla = window.onNativeQibla;
  window.onNativeQibla = function () { qiblaCalls++; return typeof prevQibla === 'function' ? prevQibla.apply(this, arguments) : undefined };

  const diag = () => J('diagState');
  const memLine = m => m ? `${m.appFootprintMB != null ? m.appFootprintMB + ' MB' : '—'} (المتاح للتطبيق ${m.availableMB} MB من ${m.deviceMB} MB)` : '—';
  const MEM_NOTE = '  ⓘ هذه ذاكرة عملية التطبيق وحدها. صفحات WKWebView تعمل في عمليات WebKit منفصلة (محتوى الويب، الشبكة، الرسوميات) لا تظهر ذاكرتها هنا ولا تُقرأ من داخل التطبيق؛ الاستهلاك الكامل من Xcode › Memory أو Instruments.';
  const RATE_NOTE = d => d && d.idiom === 'phone' && !d.plistHighRate
    ? '  ⓘ iPhone دون مفتاح CADisableMinimumFrameDurationOnPhone: يعطي النظام التطبيق 60Hz كحد أقصى، فقراءة 60 هنا هي السقف ولا تعني أن الشاشة نفسها كانت على 60.'
    : '  ⓘ الإيقاع هنا ما أعطاه النظام للتطبيق؛ قد يخفضه توفير الطاقة أو الحرارة.';

  // ---- the report lines (perf-lab.js asks for them on iOS)
  function nativeLines(n, x) {
    const d = n.display || {}, L = [];
    L.push('— إيقاع CADisplayLink في التطبيق (استدعاءات أعطاها النظام لخيط التطبيق الرئيسي؛ ليست إطارات عرضتها الشاشة ولا إطارات محتوى الويب):');
    L.push(`  الاستدعاءات ${n.frames} · ${n.fps}/ث · الإيقاع المقيس ${n.linkCadenceHz != null ? n.linkCadenceHz + 'Hz' : '—'} · الفترة المجدولة ${n.budgetMs} ms (${n.refreshHz}Hz)`);
    L.push(`  الفاصل P50 ${n.p50} · P95 ${n.p95} · P99 ${n.p99} · الأسوأ ${n.worst} ms · متأخرة ${n.slow} · فائتة ${n.missedVsyncs}`);
    if (x.scroll && x.scroll.seconds > 0) L.push(`  متأخرة لكل ثانية تمرير: ${Math.round(n.slow / x.scroll.seconds * 100) / 100}`);
    L.push(`  الطلب: ${n.linkRequested ? `طُلب ${n.linkRequested.min}–${n.linkRequested.max}Hz (المفضل ${n.linkRequested.preferred}) · تجربة` : 'لم يُطلب معدل (افتراضي النظام)'}`);
    L.push(`  الشاشة: أعلى معدل ${d.maxHz || (n.device && n.device.maxHz) || '?'}Hz · ${d.idiom === 'pad' ? 'iPad' : d.idiom === 'phone' ? 'iPhone' : '?'} · مفتاح المعدل العالي في Info.plist: ${d.plistHighRate == null ? '?' : d.plistHighRate ? 'موجود' : 'غير موجود'}`);
    L.push(RATE_NOTE(d));
    if (n.thermalStateStart != null) L.push(`  حرارة الجهاز (thermalState): عند البدء ${th(n.thermalStateStart)} · عند الانتهاء ${th(n.thermalStateEnd)}${n.thermalChanges ? ' · تغيّرت ' + n.thermalChanges + ' مرة' : ''}`);
    if (n.lowPowerStart != null) L.push(`  توفير الطاقة: عند البدء ${yes(n.lowPowerStart)} · عند الانتهاء ${yes(n.lowPowerEnd)}${n.lowPowerStart || n.lowPowerEnd ? ' ⚠️ يثبّت الشاشة على 60Hz' : ''}`);
    if (n.memoryStart || n.memoryEnd) { L.push(`  ذاكرة عملية التطبيق: عند البدء ${memLine(n.memoryStart)} · عند الانتهاء ${memLine(n.memoryEnd)}`); L.push(MEM_NOTE) }
    return L;
  }
  const pageHeading = () => '— إيقاع requestAnimationFrame في الصفحة (استدعاءات تعطيها WebKit للصفحة؛ في WKWebView سقفها قرابة 60 افتراضيًا حتى على شاشات ProMotion، وهي ليست عدد الإطارات المعروضة):';
  function reportLines(x) {
    const o = x.ios, L = [];
    if (!o) return L;
    L.push(`— تحديثات البوصلة التي وصلت للصفحة أثناء القياس: ${o.qibla} (${r1(o.qibla / (x.seconds || 30))}/ث)`);
    const c = o.counters ? Object.entries(o.counters).filter(([, v]) => v) : [];
    if (c.length) L.push('— عدادات النظام أثناء القياس: ' + c.map(([k, v]) => `${CN[k] || k} ${v}`).join(' · '));
    if (o.trials) { const on = Object.entries(o.trials).filter(([, v]) => v).map(([k]) => TN[k] || k); L.push('— تجارب iOS المفعّلة: ' + (on.length ? on.join(' · ') : 'لا شيء (الوضع الافتراضي)')) }
    return L;
  }
  // a measurement's own share of the counters: the difference between its start and its end
  function runStart(m) { const d = diag(); m.iosStart = { qibla: qiblaCalls, counters: d ? d.counters : null } }
  function runEnd(m) {
    const d = diag(), s = m.iosStart || { qibla: qiblaCalls, counters: null }, out = { qibla: qiblaCalls - s.qibla, trials: Object.assign({}, d ? d.trials : null, webTrials()) };
    if (d && s.counters) { out.counters = {}; for (const k of Object.keys(d.counters)) out.counters[k] = d.counters[k] - (s.counters[k] || 0) }
    return out;
  }

  // ---- opening the Mushaf, turning its pages, and the response to a touch
  // «النص النهائي»: the page's words are in place (no «جارٍ تجهيز الصفحة…»), the page's own font has loaded, and one more
  // frame has been asked for. That is when WebKit has the page ready, not the instant the screen shows it.
  const RD = { on: false, mode: '', list: [], taps: [], timer: 0, started: 0 };
  let lastInput = null;
  const hr = (ts, now) => ts > 0 && ts <= now + 5 && now - ts < 10000;   // a high-resolution event time on the page's clock
  const frame = () => new Promise(r => requestAnimationFrame(() => r(performance.now())));
  function onInput(e) {
    const now = performance.now(), ok = hr(e.timeStamp, now);
    lastInput = { at: now, ts: ok ? e.timeStamp : now };
    if (!RD.on || e.type !== 'pointerdown') return;
    requestAnimationFrame(() => RD.taps.push({ delay: ok ? r1(now - e.timeStamp) : null, frame: r1(performance.now() - (ok ? e.timeStamp : now)) }));
  }
  addEventListener('pointerdown', onInput, { capture: true, passive: true });
  addEventListener('click', onInput, { capture: true, passive: true });
  function pageFontReady(n) {
    let face = null; try { for (const f of document.fonts) if (f.family.replace(/["']/g, '') === 'Page' + n) { face = f; break } } catch (e) {}
    return face ? face.status === 'loaded' : document.fonts.status === 'loaded';
  }
  async function finalText(asked) {
    const until = performance.now() + 6000;
    while (performance.now() < until) {
      await frame();
      const n = typeof pageNumber === 'number' ? pageNumber : asked;
      if (!document.querySelector('.reader-loading') && document.querySelector('.mushaf-reader .qword') && pageFontReady(n)) return { t: await frame(), page: n };
    }
    return null;
  }
  const origShow = window.showPage;
  if (typeof origShow === 'function') {
    window.showPage = function (...args) {
      if (!RD.on) return origShow.apply(this, args);
      const t = performance.now(), touch = !!lastInput && t - lastInput.at < 800, t0 = touch ? lastInput.ts : t;
      const kind = typeof view !== 'undefined' && view === 'reader' ? 'turn' : 'open', asked = +args[0] || 0;
      const res = origShow.apply(this, args);
      Promise.resolve(res).then(async () => {
        const t1 = performance.now(), f = await finalText(asked);
        RD.list.push({ kind, page: asked, touch, callMs: r1(t1 - t), finalMs: f ? r1(f.t - t0) : null, other: !!f && f.page !== asked });
      }).catch(() => {});
      return res;
    };
  }
  const stat = a => { const v = a.filter(x => x != null).sort((p, q) => p - q); if (!v.length) return '—'; const q = k => v[Math.min(v.length - 1, Math.floor(v.length * k))]; return `الوسيط ${q(.5)} · P95 ${q(.95)} · الأسوأ ${v[v.length - 1]} ms` };
  function readerText(o) {
    if (!o) return 'لا يوجد قياس للمصحف بعد.';
    const L = [`قياس المصحف واللمس · ${o.mode === 'auto' ? 'آلي (دون لمس)' : 'يدوي (باللمس)'} · ${o.at}`];
    for (const [k, name] of [['open', 'فتح المصحف'], ['turn', 'تقليب الصفحات']]) {
      const a = o.list.filter(x => x.kind === k); if (!a.length) continue;
      L.push(`${name} (${a.length}${o.mode === 'auto' ? '' : ' · منها من لمسة ' + a.filter(x => x.touch).length}): حتى النص النهائي ${stat(a.map(x => x.finalMs))}`);
      L.push(`  تنفيذ showPage وحده: ${stat(a.map(x => x.callMs))}${a.some(x => x.finalMs == null) ? ' · ⚠️ ' + a.filter(x => x.finalMs == null).length + ' لم يكتمل نصها خلال 6 ث' : ''}`);
    }
    if (o.taps.length) L.push(`الاستجابة للمس (${o.taps.length} لمسة): تأخر بدء المعالجة ${stat(o.taps.map(x => x.delay))} · حتى الإطار التالي ${stat(o.taps.map(x => x.frame))}`);
    L.push('  ⓘ «النص النهائي» = كلمات الصفحة في مكانها وخطها محمّل ثم إطار: وقت تجهيز WebKit للصفحة لا لحظة ظهورها على الشاشة (قد يتأخر العرض إطارًا). «الإطار التالي» = استدعاء requestAnimationFrame بعد اللمس، لا لحظة العرض. القياس الآلي لا يمر باللمس فيقيس كلفة الصفحة وحدها.');
    return L.join('\n');
  }
  let readerLast = (() => { try { return JSON.parse(localStorage.perfLabIOSReader || 'null') } catch (e) { return null } })();
  function readerDone() {
    RD.on = false; clearTimeout(RD.timer);
    readerLast = { mode: RD.mode, at: new Date().toLocaleString('ar-SA-u-nu-latn'), list: RD.list.slice(), taps: RD.taps.slice() };
    try { localStorage.perfLabIOSReader = JSON.stringify(readerLast) } catch (e) {}
    try { typeof showSmallNotice === 'function' && showSmallNotice('انتهى قياس المصحف · افتح «اختبار سلاسة الواجهة» لعرض النتائج') } catch (e) {}
    if (typeof view !== 'undefined' && view === 'perf-lab') window.perfLab.open();
  }
  function readerStart(mode) { RD.on = true; RD.mode = mode; RD.list = []; RD.taps = []; RD.started = performance.now() }
  async function readerAuto() {
    if (RD.on || typeof home !== 'function') return;
    readerStart('auto');
    const wait = ms => new Promise(r => setTimeout(r, ms)), p0 = 50;
    try {
      for (let i = 0; i < 3; i++) { home(); await wait(1200); await window.showPage(p0 + i * 100); await wait(1200) }
      for (let i = 1; i <= 10; i++) { await window.showPage(p0 + 200 + i); await wait(700) }
    } catch (e) {}
    await wait(500); readerDone(); try { home() } catch (e) {}
  }
  function readerManual() {
    if (RD.on) return;
    readerStart('manual');
    try { typeof showSmallNotice === 'function' && showSmallNotice('60 ثانية: افتح المصحف وقلّب الصفحات بإصبعك والمس الأزرار كالمعتاد') } catch (e) {}
    try { home() } catch (e) {}
    RD.timer = setTimeout(readerDone, 60000);
  }

  // ---- trials: native ones live in Diagnostics.swift (UserDefaults), page ones here (localStorage.perfLabIOS);
  // all off unless switched on in this lab
  const TN = { linkHighRate: 'طلب أعلى معدل لـ CADisplayLink', compassOffscreen: 'إيقاف البوصلة خارج الشاشة', playerBackground: 'تخفيف حالة المشغّل في الخلفية', releaseSplash: 'تحرير WebView المقدمة' };
  const WT = (() => { try { const v = JSON.parse(localStorage.perfLabIOS || '{}'); return { compassOffscreen: v.compassOffscreen === true } } catch (e) { return { compassOffscreen: false } } })();
  const webTrials = () => Object.assign({}, WT);
  const wc = {};                                   // the page's own counters, this run of the app
  const wcount = k => { wc[k] = (wc[k] || 0) + 1 };
  // Trial: Home's qibla compass (qibla-home.js) runs while Home is shown, also when its button has been scrolled out of
  // sight. Here it stops when the button leaves the screen and starts again when it comes back. qibla-home.js itself is
  // not changed: its hqStart/hqStop are used as they are.
  // It stops only once the button has stayed out of sight for 400 ms (no stop and start while Home settles or a fling
  // passes the edge), and starts again as soon as it is back.
  let qio = null, qEl = null, qOut = false, qWait = 0;
  function compassWatch() {
    if (!WT.compassOffscreen || typeof IntersectionObserver !== 'function') return;
    const el = document.getElementById('hl-qibla'); if (!el || el === qEl) return;
    if (qio) qio.disconnect();
    clearTimeout(qWait); qEl = el; qOut = false;
    qio = new IntersectionObserver(list => {
      const e = list[list.length - 1]; if (!e || !WT.compassOffscreen || !e.target.isConnected || e.target !== qEl) return;
      clearTimeout(qWait);
      if (!e.isIntersecting && !qOut) qWait = setTimeout(() => {
        if (qOut || !WT.compassOffscreen || !qEl || !qEl.isConnected) return;
        qOut = true; wcount('compass.offscreenStop'); try { hqStop() } catch (x) {}
      }, 400);
      else if (e.isIntersecting && qOut) { qOut = false; wcount('compass.onscreenStart'); try { if (typeof view !== 'undefined' && view === 'home') hqStart() } catch (x) {} }
    });
    qio.observe(el);
  }
  function compassUnwatch() { clearTimeout(qWait); if (qio) qio.disconnect(); qio = null; qEl = null; if (qOut) { qOut = false; try { if (typeof view !== 'undefined' && view === 'home') hqStart() } catch (x) {} } }
  if (typeof window.hqStart === 'function') {
    const origHq = window.hqStart;
    window.hqStart = function () {
      const r = origHq.apply(this, arguments);
      if (WT.compassOffscreen) { compassWatch(); if (qOut) { try { hqStop() } catch (x) {} } }
      return r;
    };
    if (WT.compassOffscreen && typeof view !== 'undefined' && view === 'home') compassWatch();
  }
  function flipWeb(k) {
    WT[k] = !WT[k];
    try { localStorage.perfLabIOS = JSON.stringify(WT) } catch (e) {}
    if (k === 'compassOffscreen') { if (WT[k]) compassWatch(); else compassUnwatch() }
  }
  const row = (on, title, sub, action, avail) => `<button type="button" class="menu-row pl-row${on ? ' on' : ''}" role="switch" aria-checked="${!!on}" ${avail === false ? 'disabled style="opacity:.5"' : ''} onclick="${action}"><span class="menu-label"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="pl-mark">${on ? '●' : '○'}</span></button>`;
  function diagText() {
    const d = diag(), L = [];
    L.push('تشخيص iOS · مصحفي (نسخة داخلية) · ' + new Date().toLocaleString('ar-SA-u-nu-latn'));
    if (!d) { L.push('هذه النسخة لا تحتوي أدوات التشخيص الأصلية (تحتاج نسخة داخلية أحدث).'); return L.join('\n') }
    const s = d.display || {};
    L.push(`الشاشة: أعلى معدل ${s.maxHz}Hz · ${s.idiom === 'pad' ? 'iPad' : 'iPhone'} · مفتاح المعدل العالي في Info.plist: ${s.plistHighRate ? 'موجود' : 'غير موجود'} · توفير الطاقة: ${yes(s.lowPower)} · الحرارة: ${th(s.thermal)}`);
    L.push(`ذاكرة عملية التطبيق: ${memLine(d.memory)}`);
    L.push(MEM_NOTE);
    const c = Object.entries(d.counters || {});
    L.push(`العدادات منذ آخر تصفير (${d.counterSeconds} ث): ` + (c.length ? c.map(([k, v]) => `${CN[k] || k} ${v}`).join(' · ') : 'لا شيء بعد'));
    if (d.splashRebuildMs != null) L.push(`آخر إعادة إنشاء للمقدمة: ${d.splashRebuildMs} ms حتى جاهزية رسمها`);
    L.push(`تحديثات البوصلة التي وصلت للصفحة منذ فتح التطبيق: ${qiblaCalls}${wc['compass.offscreenStop'] ? ` · أُوقفت خارج الشاشة ${wc['compass.offscreenStop']} مرة وعادت ${wc['compass.onscreenStart'] || 0}` : ''}`);
    const on = Object.entries(Object.assign({}, d.trials, webTrials())).filter(([, v]) => v).map(([k]) => TN[k] || k);
    L.push('التجارب المفعّلة الآن: ' + (on.length ? on.join(' · ') : 'لا شيء (الوضع الافتراضي)'));
    return L.join('\n');
  }
  function section() {
    const d = diag(), t = (d && d.trials) || {}, nat = !!d;
    return `<h3>تشخيص iOS (تجارب، كلها معطلة افتراضيًا)</h3>
      <p style="margin:0 4px;font-size:12px;opacity:.75">كل تجربة تُشغَّل وحدها ثم تُقاس مقابل الوضع الافتراضي. لا تغيّر الصوت أو الإشعارات أو شاشة القفل أو Live Activities أو المزامنة.${nat ? '' : ' هذه النسخة لا تحتوي الجزء الأصلي من التشخيص.'}</p>
      ${row(WT.compassOffscreen, 'إيقاف بوصلة القبلة عند خروج زرها من الشاشة', 'تعود عند ظهور الزر؛ الشكل والسلوك داخل الشاشة كما هما', "perfLabIOS.flipWeb('compassOffscreen')")}
      ${row(t.playerBackground, 'تخفيف تحديثات حالة المشغّل للصفحة أثناء الخلفية', 'موضع التشغيل كل 5 ث بدل 4 مرات في الثانية؛ تغيّر الآية أو الحالة يصل فورًا، والصوت وشاشة القفل كما هما', "perfLabIOS.flip('playerBackground')", nat)}
      ${row(t.releaseSplash, 'تحرير WebView المقدمة بعد انتهائها وإعادة إنشائه عند الحاجة', 'يوفّر ذاكرة عملية WebKit الثانية؛ عند العودة بعد 10 دقائق تُنشأ المقدمة من جديد (قد يظهر لونها قبل رسمها بلحظة)', "perfLabIOS.flip('releaseSplash')", nat)}
      ${row(t.linkHighRate, 'طلب أعلى معدل لـ CADisplayLink أثناء القياس (ProMotion)', 'واجهة Apple الموثقة preferredFrameRateRange؛ على iPhone يبقى 60 دون مفتاح Info.plist', "perfLabIOS.flip('linkHighRate')", nat)}
      <div class="pl-btns"><button type="button" onclick="perfLabIOS.refresh()">قراءة الذاكرة والشاشة الآن</button><button type="button" onclick="perfLabIOS.reset()">تصفير العدادات</button><button type="button" onclick="perfLabIOS.copy()">نسخ تقرير التشخيص</button></div>
      <pre id="pli-out">${E(diagText())}</pre>
      <h3>قياس فتح المصحف والتقليب واللمس</h3>
      <p style="margin:0 4px;font-size:12px;opacity:.75">الآلي: يفتح المصحف 3 مرات من الرئيسية ثم يقلّب 10 صفحات، دون لمس. اليدوي: 60 ثانية تستخدم فيها المصحف بإصبعك. النتائج على هذا الجهاز فقط.</p>
      <div class="pl-btns"><button type="button" onclick="perfLabIOS.readerAuto()">${RD.on ? 'القياس جارٍ…' : 'قياس آلي'}</button><button type="button" onclick="perfLabIOS.readerManual()">تسجيل يدوي (60 ث)</button><button type="button" onclick="perfLabIOS.copyReader()">نسخ نتائج المصحف</button></div>
      <pre id="pli-reader">${E(readerText(readerLast))}</pre>`;
  }
  const copy = t => { try { if (has('copyText')) { R.copyText(t); return } } catch (e) {} try { navigator.clipboard.writeText(t) } catch (e) {} };
  window.perfLabIOS = {
    section, nativeLines, pageHeading, reportLines, runStart, runEnd, diagText,
    flip(name) { const d = diag(); if (!d || !has('diagSet')) return; try { R.diagSet(name, !(d.trials || {})[name]) } catch (e) {} window.perfLab.open() },
    reset() { try { has('diagReset') && R.diagReset() } catch (e) {} qiblaCalls = 0; for (const k in wc) delete wc[k]; window.perfLab.open() },
    flipWeb(k) { if (!(k in WT)) return; flipWeb(k); window.perfLab.open() },
    compass: () => ({ on: WT.compassOffscreen, out: qOut, watching: !!qio, counters: Object.assign({}, wc) }),
    refresh() { const o = document.getElementById('pli-out'); if (o) o.textContent = diagText() },
    copy() { copy(diagText()) },
    readerAuto, readerManual,
    copyReader() { copy(readerText(readerLast)) },
    readerResult: () => readerLast,
  };
  if (typeof view !== 'undefined' && view === 'perf-lab') window.perfLab.open();
})();
