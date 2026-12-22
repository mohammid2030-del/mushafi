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

  // ---- trials: native ones live in Diagnostics.swift (UserDefaults); all off unless switched on here
  const TN = { linkHighRate: 'طلب أعلى معدل لـ CADisplayLink' };
  const webTrials = () => ({});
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
    L.push(`تحديثات البوصلة التي وصلت للصفحة منذ فتح التطبيق: ${qiblaCalls}`);
    return L.join('\n');
  }
  function section() {
    const d = diag(), t = (d && d.trials) || {}, nat = !!d;
    return `<h3>تشخيص iOS (تجارب، كلها معطلة افتراضيًا)</h3>
      <p style="margin:0 4px;font-size:12px;opacity:.75">كل تجربة تُشغَّل وحدها ثم تُقاس مقابل الوضع الافتراضي. لا تغيّر الصوت أو الإشعارات أو شاشة القفل أو Live Activities أو المزامنة.${nat ? '' : ' هذه النسخة لا تحتوي الجزء الأصلي من التشخيص.'}</p>
      ${row(t.linkHighRate, 'طلب أعلى معدل لـ CADisplayLink أثناء القياس (ProMotion)', 'واجهة Apple الموثقة preferredFrameRateRange؛ على iPhone يبقى 60 دون مفتاح Info.plist', "perfLabIOS.flip('linkHighRate')", nat)}
      <div class="pl-btns"><button type="button" onclick="perfLabIOS.refresh()">قراءة الذاكرة والشاشة الآن</button><button type="button" onclick="perfLabIOS.reset()">تصفير العدادات</button><button type="button" onclick="perfLabIOS.copy()">نسخ تقرير التشخيص</button></div>
      <pre id="pli-out">${E(diagText())}</pre>`;
  }
  const copy = t => { try { if (has('copyText')) { R.copyText(t); return } } catch (e) {} try { navigator.clipboard.writeText(t) } catch (e) {} };
  window.perfLabIOS = {
    section, nativeLines, pageHeading, reportLines, runStart, runEnd, diagText,
    flip(name) { const d = diag(); if (!d || !has('diagSet')) return; try { R.diagSet(name, !(d.trials || {})[name]) } catch (e) {} window.perfLab.open() },
    reset() { try { has('diagReset') && R.diagReset() } catch (e) {} qiblaCalls = 0; window.perfLab.open() },
    refresh() { const o = document.getElementById('pli-out'); if (o) o.textContent = diagText() },
    copy() { copy(diagText()) },
  };
  if (typeof view !== 'undefined' && view === 'perf-lab') window.perfLab.open();
})();
