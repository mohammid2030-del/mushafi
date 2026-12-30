'use strict';
/* صفحات «المزيد» الجديدة: اللغة، إعدادات الصلاة والإقامة، الخصوصية، مصدر الطقس، التواصل، رسالة المطوّر.
   كل صفحة تُرسم من الصفر هنا، فلا يظهر التصميم القديم ولا يتداخل معه. */
(() => {
  const P = {
    back: '<path d="m9 6 6 6-6 6"/>', bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>', moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    vol: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 9a4 4 0 0 1 0 6"/>', mute: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="m17 10 4 4M21 10l-4 4"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20"/>', sync: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-14 5.3L4 15"/><path d="M4 20v-5h5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>', steps: '<path d="M8 14c-2 0-3-2-3-4.5S6 4 8 4s2.5 3 2.5 5.5S10 14 8 14zM16 20c-2 0-2.5-3-2.5-5.5S14 9 16 9s3 3 3 5.5-1 5.5-3 5.5z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    down: '<path d="m6 9 6 6 6-6"/>', ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>', bug: '<rect x="7" y="8" width="10" height="12" rx="5"/><path d="M9 8a3 3 0 0 1 6 0M4 13h3M17 13h3M5 8l2.5 2M19 8l-2.5 2M5 19l2.5-2M19 19l-2.5-2"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.5 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>', chat: '<path d="M5 18.5 4 21l3.5-1.4A8.5 8.5 0 1 0 5 18.5z"/>', send: '<path d="m4 12 16-8-6 16-2.5-6.5z"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7 7.5 6 7.5-6"/>', lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>', cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>', shield: '<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    battery: '<rect x="3" y="7.5" width="16" height="9" rx="2"/><path d="M21 11v2M6.5 10.5v3"/>', play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>',
    tz: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/>', key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l2 2M15 8l2 2"/>'
  };
  const dic = (n, s) => (typeof hxSvg === 'function' && safe(() => hxSvg(n))) || ic(n, s);
  const ic = (n, s = 18) => `<svg class="ms2-i" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const W = s => String(s ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632);   // western digits outside the Mushaf
  const safe = f => { try { return f(); } catch (e) { return undefined; } };
  const haptic = () => safe(() => window.AndroidReader?.haptic?.(0));
  const hdr = (t, s, back) => `<div class="ms2-top"><button type="button" class="ms2-bk" data-back onclick="${back}" aria-label="رجوع">${ic('back', 20)}</button><div><h1>${t}</h1>${s ? `<p>${s}</p>` : ''}</div></div>`;
  const sw = (id, on, label) => `<button type="button" class="ms2-sw" id="${id}" role="switch" aria-checked="${!!on}" aria-label="${E(label)}"></button>`;
  const stepper = (id, v, unit = 'د') => `<div class="ms2-stp" data-stp="${id}"><button type="button" data-d="-1" aria-label="إنقاص">−</button><b><bdi class="ms2-n">${v}</bdi> <small>${unit}</small></b><button type="button" data-d="1" aria-label="زيادة">+</button></div>`;
  const finish = (root = app) => { safe(() => uiLocalize(root)); safe(() => revealSection()); };
  const prevView = () => (typeof view !== 'undefined' ? view : 'more');
  const backFor = v => ({ home: 'home()', 'dev-note': 'devNoteOpen()', about: 'about()' }[v] || 'moreHome()');

  /* ───── لغة التطبيق ───── */
  const FLAGS = { ar: '🇸🇦', en: '🇬🇧', fr: '🇫🇷', tr: '🇹🇷', ru: '🇷🇺', ur: '🇵🇰', bn: '🇧🇩', am: '🇪🇹' };
  const HELLO = { ar: 'السلام عليكم', en: 'Peace be upon you', fr: 'Que la paix soit sur vous', tr: 'Selamün aleyküm', ru: 'Мир вам', ur: 'السلام علیکم', bn: 'আসসালামু আলাইকুম', am: 'ሰላም ለእናንተ ይሁን' };
  window.languageHome = languageHome = function () {
    enterSection('language', 'n-more');
    const pref = uiLanguagePreference(), cur = safe(() => uiLocale()) || 'ar', all = typeof UI_LANGUAGES !== 'undefined' ? UI_LANGUAGES : [];
    const curName = (all.find(l => l[0] === cur) || [])[1] || 'العربية';
    const tile = (code, flag, name, sub, wide) => `<button type="button" class="ms2-lt${wide ? ' wide' : ''}${pref === code ? ' on' : ''}" role="radio" aria-checked="${pref === code}" data-language="${code}">
      <span class="ms2-flag" aria-hidden="true">${flag}</span><span class="ms2-f1"><b ${code !== 'system' ? `translate="no" lang="${code}" dir="auto"` : ''}>${name}</b><small>${sub}</small></span><i class="ms2-tick">${ic('check', 12)}</i></button>`;
    app.innerHTML = `<div class="ms2">${hdr('لغة التطبيق', 'اختر لغة الواجهة، والمصحف يبقى بالعربية', 'moreHome()')}
      <section class="ms2-hero ms2-lghero"><div class="ms2-orb" aria-hidden="true"><span class="o1">${FLAGS[cur] || '🇸🇦'}</span><i>ع</i><i>A</i><i>Ç</i><i>অ</i><i>ሀ</i></div>
        <div class="ms2-f1"><span class="ms2-chip">${ic('check', 12)}مفعّلة الآن</span><div class="ms2-hello" data-no-translate translate="no" dir="auto">${HELLO[cur] || HELLO.ar}</div><p><bdi translate="no">${E(curName)}</bdi>${pref === 'system' ? ` · <span>تتبع لغة جهازك</span>` : ''}</p></div></section>
      <div class="ms2-sec">اللغة <span><bdi class="ms2-n">${all.length}</bdi> <span>لغات</span></span></div>
      <div class="ms2-lgrid" role="radiogroup" aria-label="لغة التطبيق">${tile('system', `<span class="ms2-dev">${ic('phone', 18)}</span>`, 'لغة الجهاز', `<span>تلقائياً</span> · <bdi translate="no">${E(curName)}</bdi>`, true)}
        ${all.map(([c, n, l]) => tile(c, `<span class="ms2-emoji">${FLAGS[c] || ''}</span>`, n, l)).join('')}</div>
      <p class="ms2-note">${ic('book', 16)}<span>نص القرآن والأذكار والتفسير يبقى بالعربية في كل اللغات.</span></p></div>`;
    app.querySelectorAll('[data-language]').forEach(b => b.onclick = async () => {
      if (b.classList.contains('on')) return; haptic();
      app.querySelectorAll('[data-language]').forEach(x => { x.disabled = true; x.classList.toggle('on', x === b); });
      b.classList.add('busy');
      try { await uiSetLanguage(b.dataset.language); languageHome(); }
      catch (e) { showSmallNotice(uiTranslate('تعذر التحميل؛ أعد المحاولة')); languageHome(); }
    });
    finish();
  };

  /* ───── إعدادات الصلاة والإقامة ───── */
  const TABS = [['alerts', 'التنبيهات', 'bell'], ['iqama', 'الإقامة', 'clock'], ['location', 'حساب المواقيت', 'globe']];
  const VOICE_IMG = { afasy: 'mishary-alafasy', nafees: 'ahmad-alnafees' };
  const todayTimes = data => { const d = data?.days?.[1] || data?.days?.[0]; const z = data?.settings?.timezone; return k => (d && Number.isFinite(d[k])) ? W(prayerClock(d[k], z)) : ''; };
  let stpTimer = 0;
  function bindSteppers(root, specs) {
    root.querySelectorAll('[data-stp]').forEach(box => {
      const spec = specs[box.dataset.stp]; if (!spec) return; const out = box.querySelector('bdi');
      box.querySelectorAll('button').forEach(b => b.onclick = () => {
        const v = Math.max(spec.min, Math.min(spec.max, (parseInt(out.textContent, 10) || 0) + +b.dataset.d));
        out.textContent = spec.sign && v > 0 ? '+' + v : v; haptic(); spec.live?.(v);
        clearTimeout(stpTimer); stpTimer = setTimeout(() => { if (savePrayerConfig(spec.apply(v))) showSmallNotice(uiTranslate('حُفظ التعديل')); }, 650);
      });
    });
  }
  function bindSwitch(id, fn) { const el = document.getElementById(id); if (el) el.onclick = () => { const v = el.getAttribute('aria-checked') !== 'true'; el.setAttribute('aria-checked', v); haptic(); fn(v, el); }; }

  function alertsTab(box, data) {
    const s = data.settings, st = data.status || {}, t = todayTimes(data), canSilent = !!window.AndroidReader?.setAdhanOnSilent;
    const kinds = typeof dailyKindsHere === 'function' ? dailyKindsHere() : [], kv = safe(() => dailyKinds()) || {};
    const voices = Object.entries(typeof prayerVoices !== 'undefined' ? prayerVoices : {});
    const av = k => VOICE_IMG[k] ? `<img src="images/${VOICE_IMG[k]}.png" alt="" decoding="async">` : `<span class="ms2-av">${k === 'silent' ? ic('mute', 22) : k === 'announce' ? ic('bell', 22) : E((prayerVoices[k] || '؟').trim()[0])}</span>`;
    const chip = (k, f, label) => `<button type="button" class="${s.prayers[k][f] ? 'on' : ''}" data-pf="${k}:${f}" aria-pressed="${!!s.prayers[k][f]}">${label}</button>`;
    const warn = [];
    if (!s.confirmed) warn.push('اسمح بالموقع ليتحدد مكانك تلقائياً قبل تفعيل التنبيهات.');
    if (st.adhanChannel === false || st.iqamaChannel === false) warn.push('إحدى قنوات الصلاة أو الإقامة معطّلة في النظام؛ افتح إعدادات الإشعارات لتفعيلها.');
    if (s.voice !== 'silent' && st.adhanSound === false) warn.push(st.adhanOnSilent ? 'صوت المنبّه مكتوم؛ ارفعه من إعدادات صوت الجهاز.' : 'قناة هذا المؤذن بلا صوت في النظام؛ افتح إعداداتها لمراجعته.');
    if (st.error) warn.push(st.error);
    const next = st.next ? `${st.next.kind === 'refresh' ? 'تحديث مواقيت اليوم' : (st.next.kind === 'adhan' ? 'أذان' : st.next.kind === 'reminder' ? 'تذكير إقامة' : 'إقامة') + ' ' + (prayerNames[st.next.key] || '')} · <bdi class="ms2-n">${W(prayerClock(st.next.at, s.timezone, true))}</bdi>` : '';
    box.innerHTML = `
      <section class="ms2-hero ms2-row0"><span class="ms2-bell${s.enabled ? ' on' : ''}">${ic('bell', 26)}</span><div class="ms2-f1"><h2>تنبيهات الصلاة والإقامة</h2><p>تعمل حتى والتطبيق في الخلفية</p></div>${sw('ms2-enabled', s.enabled, 'تنبيهات الصلاة والإقامة')}</section>
      ${warn.length ? `<div class="ms2-warns">${warn.map(w => `<p>${ic('info', 16)}<span>${E(w)}</span></p>`).join('')}</div>` : ''}
      ${canSilent ? `<div class="ms2-card"><div class="ms2-row"><span class="ms2-ic">${dic('moon')}</span><div class="ms2-f1"><b>تشغيل الأذان أثناء الصامت</b><small>يستخدم مستوى صوت المنبّه، ويحترم عدم الإزعاج. خاص بهذا الجهاز.</small></div>${sw('ms2-silent', !!st.adhanOnSilent, 'تشغيل الأذان أثناء الصامت')}</div></div>` : ''}
      <div class="ms2-sec">صوت الأذان <span>مقتطف قصير · دون إنترنت</span></div>
      <div class="ms2-voices" role="radiogroup" aria-label="صوت الأذان">${voices.map(([k, n]) => `<button type="button" class="ms2-vc${s.voice === k ? ' on' : ''}" data-voice="${k}" role="radio" aria-checked="${s.voice === k}">${av(k)}<b>${E(n)}</b><span class="ms2-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button>`).join('')}</div>
      <div class="ms2-pair"><button type="button" class="ms2-btn ghost" id="ms2-preview">${ic('play', 16)}معاينة الصوت</button><button type="button" class="ms2-btn ghost" id="ms2-stop">${ic('stop', 14)}إيقاف</button></div>
      <div class="ms2-sec">لكل صلاة <span>أذان · قبل الإقامة · الإقامة</span></div>
      <div class="ms2-card">${prayerKeys.map(k => `<div class="ms2-pr"><span class="ms2-pn"><b>${prayerNames[k]}</b><small class="ms2-n">${t(k)}</small></span><div class="ms2-tg">${chip(k, 'adhan', 'أذان')}${chip(k, 'reminder', 'قبل الإقامة')}${chip(k, 'atIqama', 'الإقامة')}</div></div>`).join('')}</div>
      ${kinds.length ? `<div class="ms2-sec">تذكيرات الأذكار والدعاء <span>اختيارية</span></div><div class="ms2-card">${kinds.map(([k, l, h]) => `<div class="ms2-row"><span class="ms2-ic">${dic(k === 'night' || k === 'evening' ? 'moon' : k === 'white' ? 'sun' : k === 'dua' || k === 'charity' ? 'heart' : 'sun')}</span><div class="ms2-f1"><b>${l}</b><small class="ms2-n">${W(h)}</small></div>${sw('ms2-daily-' + k, !!kv[k], l)}</div>`).join('')}</div>` : ''}
      <div class="ms2-sec">جاهزية التنبيهات</div>
      <div class="ms2-card">
        <div class="ms2-row"><span class="ms2-ic">${dic('bell')}</span><div class="ms2-f1"><b>إشعارات التطبيق</b><small>${st.notifications ? 'مسموح بها' : 'يلزم السماح لإظهار التنبيه والصوت'}</small></div><button type="button" class="ms2-pill ${st.notifications ? 'ok' : 'warn'}" id="ms2-notif">${st.notifications ? ic('check', 12) + 'مسموحة' : 'السماح'}</button></div>
        <div class="ms2-row"><span class="ms2-ic">${dic('clock')}</span><div class="ms2-f1"><b>المنبّهات الدقيقة</b><small>${st.exact ? 'مسموح بها' : 'مطلوبة للتنبيه في الوقت المحدد'}</small></div><button type="button" class="ms2-pill ${st.exact ? 'ok' : 'warn'}" id="ms2-exact">${st.exact ? ic('check', 12) + 'مسموحة' : 'التفعيل'}</button></div>
        ${st.batteryRestricted ? `<div class="ms2-row"><span class="ms2-ic">${dic('battery')}</span><div class="ms2-f1"><b>قيود البطارية</b><small>التطبيق مقيّد في الخلفية من النظام.</small></div><button type="button" class="ms2-pill warn" id="ms2-battery">مراجعة</button></div>` : ''}
        <div class="ms2-row ms2-link" id="ms2-channel"><span class="ms2-ic">${dic('gear')}</span><div class="ms2-f1"><b>${st.adhanOnSilent ? 'مستوى صوت المنبّه' : 'صوت الأذان في النظام'}</b><small>إعدادات الإشعارات والصوت</small></div>${ic('ext', 16)}</div>
      </div>
      ${next ? `<p class="ms2-note">${ic('clock', 16)}<span>التنبيه المجدول التالي: ${next}</span></p>` : ''}
      <button type="button" class="ms2-btn" id="ms2-test">${ic('bell', 18)}تجربة تنبيه بالصوت المختار</button>`;
    bindSwitch('ms2-enabled', (v, el) => { const x = copyPrayerSettings(); if (!x.confirmed && v) { el.setAttribute('aria-checked', 'false'); showSmallNotice(uiTranslate('أكد موقعك أولًا')); renderPrayerSettings('location'); return; } x.enabled = v; if (savePrayerConfig(x)) prayerQuietRender('alerts'); });
    bindSwitch('ms2-silent', (v, el) => { if (safe(() => setPrayerSilentPreference(v, null))) prayerQuietRender('alerts', true); else el.setAttribute('aria-checked', String(!v)); });
    box.querySelectorAll('[data-voice]').forEach(b => b.onclick = () => {
      window.AndroidReader?.stopPrayerVoice?.(); const x = copyPrayerSettings(); x.voice = b.dataset.voice; haptic();
      if (!savePrayerConfig(x)) return; box.querySelectorAll('[data-voice]').forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-checked', c === b); });
      if (x.voice !== 'silent') safe(() => window.AndroidReader?.previewPrayerVoice?.(x.voice));
    });
    box.querySelector('#ms2-preview').onclick = () => { if (window.AndroidReader?.previewPrayerVoice) AndroidReader.previewPrayerVoice(readPrayerData().settings.voice); else showSmallNotice(uiTranslate('المعاينة غير متاحة على هذا الجهاز')); };
    box.querySelector('#ms2-stop').onclick = () => window.AndroidReader?.stopPrayerVoice?.();
    box.querySelectorAll('[data-pf]').forEach(b => b.onclick = () => { const [k, f] = b.dataset.pf.split(':'), x = copyPrayerSettings(); x.prayers[k][f] = !x.prayers[k][f]; haptic(); if (savePrayerConfig(x)) { b.classList.toggle('on', x.prayers[k][f]); b.setAttribute('aria-pressed', x.prayers[k][f]); } });
    kinds.forEach(([k]) => bindSwitch('ms2-daily-' + k, (v, el) => { if (!setDailyKind(k, v)) { el.setAttribute('aria-checked', String(!v)); showSmallNotice(uiTranslate('تعذر حفظ التذكير')); return; } if (v) safe(() => dailyNeedPermission()); }));
    box.querySelector('#ms2-notif').onclick = () => { if (!window.AndroidReader?.requestPrayerNotifications || !window.AndroidReader?.openPrayerSystemSettings) { showSmallNotice(uiTranslate('هذه الصلاحية غير متاحة على هذا الجهاز')); return; } if (st.notifications) AndroidReader.openPrayerSystemSettings('notifications'); else AndroidReader.requestPrayerNotifications(); };
    box.querySelector('#ms2-exact').onclick = () => window.AndroidReader?.openPrayerSystemSettings?.('exact');
    box.querySelector('#ms2-battery')?.addEventListener('click', () => window.AndroidReader?.openPrayerSystemSettings?.('battery'));
    box.querySelector('#ms2-channel').onclick = () => window.AndroidReader?.openPrayerSystemSettings?.(st.adhanOnSilent ? 'sound' : 'channel');
    box.querySelector('#ms2-test').onclick = () => { if (window.AndroidReader?.testPrayerNotification) AndroidReader.testPrayerNotification(); else showSmallNotice(uiTranslate('هذه الصلاحية غير متاحة على هذا الجهاز')); };
  }

  function iqamaTab(box, data) {
    const s = data.settings, t = todayTimes(data), pct = m => Math.min(100, m / 40 * 100);
    box.innerHTML = `<section class="ms2-hero"><h2>موعد الإقامة حسب مسجدك</h2><p>المدد تبدأ من دخول وقت الصلاة. لا يوجد وقت إقامة موحّد لكل المساجد.</p></section>
      <div class="ms2-card ms2-mt">${prayerKeys.map(k => { const m = s.prayers[k].iqama; return `<div class="ms2-iq"><div class="ms2-iqh"><b>${prayerNames[k]}${t(k) ? `<small><span>الأذان</span> <bdi class="ms2-n">${t(k)}</bdi></small>` : ''}</b>${stepper('iq-' + k, m)}</div><div class="ms2-tl" data-tl="iq-${k}"><i style="width:${pct(m)}%"></i><em style="inset-inline-start:${pct(m)}%"></em></div></div>`; }).join('')}</div>
      <div class="ms2-card ms2-mt"><div class="ms2-row"><span class="ms2-ic">${dic('bell')}</span><div class="ms2-f1"><b>التذكير قبل الإقامة</b><small>من 1 إلى 15 دقيقة</small></div>${stepper('rem', s.reminderMinutes)}</div></div>
      <p class="ms2-note">${ic('info', 16)}<span>إذا كانت مدة الإقامة أقل من مدة التذكير أو مساوية لها لا يُنشأ تنبيه «قبل الإقامة». الصفر يلغي عدّاد الإقامة وتنبيهها.</span></p>
      <button type="button" class="ms2-btn ghost" id="ms2-iqdef">${ic('sync', 16)}استعادة المدد الافتراضية</button>
      <div class="ms2-sec">تقدير وقت الضحى</div>
      <div class="ms2-card"><div class="ms2-row"><span class="ms2-ic">${dic('sun')}</span><div class="ms2-f1"><b>بعد الشروق</b><small>بداية الضحى</small></div>${stepper('duha', s.duhaOffset)}</div>
        <div class="ms2-row"><span class="ms2-ic">${dic('clock')}</span><div class="ms2-f1"><b>التوقف قبل الظهر</b><small>نهاية الضحى</small></div>${stepper('zawal', s.zawalOffset)}</div></div>`;
    const specs = { rem: { min: 1, max: 15, apply: v => ({ ...copyPrayerSettings(), reminderMinutes: v }) }, duha: { min: 10, max: 30, apply: v => ({ ...copyPrayerSettings(), duhaOffset: v }) }, zawal: { min: 5, max: 20, apply: v => ({ ...copyPrayerSettings(), zawalOffset: v }) } };
    prayerKeys.forEach(k => specs['iq-' + k] = { min: 0, max: 120, live: v => { const tl = box.querySelector(`[data-tl="iq-${k}"]`); tl.querySelector('i').style.width = pct(v) + '%'; tl.querySelector('em').style.insetInlineStart = pct(v) + '%'; }, apply: v => { const x = copyPrayerSettings(); x.prayers[k].iqama = v; if (k === 'fajr') x.fajrIqamaAuto = false; return x; } });
    bindSteppers(box, specs);
    box.querySelector('#ms2-iqdef').onclick = () => { const x = copyPrayerSettings(); prayerKeys.forEach((k, i) => x.prayers[k].iqama = prayerIqamaDefaults(x.timezone)[i]); x.fajrIqamaAuto = true; x.reminderMinutes = 5; if (savePrayerConfig(x)) { showSmallNotice(uiTranslate('حُفظ التعديل')); window.acIqamaAnswered?.(); prayerQuietRender('iqama'); } };
  }

  const shadowArt = n => `<svg viewBox="0 0 120 64" class="ms2-shd" aria-hidden="true"><circle cx="${n === 1 ? 30 : 16}" cy="${n === 1 ? 14 : 22}" r="7" class="sun"/><line x1="10" y1="56" x2="112" y2="56" class="gr"/><line x1="${n === 1 ? 64 : 44}" y1="56" x2="${n === 1 ? 64 : 44}" y2="30" class="st"/><rect x="${n === 1 ? 64 : 44}" y="54" width="${n === 1 ? 30 : 60}" height="4" rx="2" class="sh"/><text x="${n === 1 ? 79 : 74}" y="50" class="lb">${n === 1 ? '×1' : '×2'}</text></svg>`;
  function locationTab(box, data) {
    const s = data.settings, loc = safe(() => automaticLocationState()) || {}, label = safe(() => automaticLocationLabel()) || '', methods = typeof prayerMethods !== 'undefined' ? prayerMethods : {};
    const cur = s.autoMethod ? 'AUTO' : s.method, eff = safe(() => prayerEffectiveMethod(s)) || s.method, needs = !loc.permission || !loc.providers;
    const dayRemote = data.days?.[1]?.source === 'aladhan';
    box.innerHTML = `<section class="ms2-loc"><span class="ms2-pin" aria-hidden="true"></span><div class="ms2-loctx"><span class="ms2-chip">${ic('pin', 12)}${E(label || 'تلقائي')}</span><div><b>${E(s.city || '')}</b><small><bdi class="ms2-n">${E(s.timezone || '')}</bdi></small></div></div></section>
      <div class="ms2-card ms2-mt"><div class="ms2-row"><span class="ms2-ic">${dic('globe')}</span><div class="ms2-f1"><b>${loc.manual ? 'المدينة المختارة' : 'اختيار المدينة يدويًا'}</b><small>${loc.manual ? 'لا يستخدم التطبيق موقعك للمواقيت والقبلة والطقس.' : 'لمن لا يريد تشغيل الموقع. خاص بهذا الجهاز.'}</small></div><button type="button" class="ms2-pill" id="ms2-city">${loc.manual ? 'تغيير' : 'اختيار'}</button></div>${loc.manual ? `<div class="ms2-row"><span class="ms2-ic">${dic('pin')}</span><div class="ms2-f1"><b>العودة إلى موقعي التلقائي</b><small>تتجدّد المواقيت والقبلة والطقس تلقائياً مع موقعك.</small></div><button type="button" class="ms2-pill" id="ms2-auto">تفعيل</button></div>` : ''}</div>
      ${needs ? `<div class="ms2-card ms2-mt"><div class="ms2-row"><span class="ms2-ic">${dic('pin')}</span><div class="ms2-f1"><b>${!loc.permission ? 'السماح بالموقع' : 'تفعيل خدمة الموقع'}</b><small>تتجدّد المواقيت والقبلة والطقس تلقائياً مع موقعك.</small></div><button type="button" class="ms2-pill warn" onclick="requestAutomaticLocationPermission()">تفعيل</button></div></div>` : ''}
      ${loc.error ? `<p class="ms2-note">${ic('info', 16)}<span>${E(loc.error)}</span></p>` : ''}
      <div class="ms2-sec">طريقة الحساب</div>
      <details class="ms2-card ms2-dd" id="ms2-methods"><summary class="ms2-row"><span class="ms2-ic">${dic('globe')}</span><div class="ms2-f1"><b>${E(methods[cur] || '')}</b>${cur === 'AUTO' ? `<small>${E(methods[eff] || '')}</small>` : ''}</div><span class="ms2-chev">${ic('down', 18)}</span></summary>
        <div class="ms2-opts" role="radiogroup">${Object.entries(methods).map(([k, n]) => `<button type="button" role="radio" aria-checked="${k === cur}" class="${k === cur ? 'on' : ''}" data-method="${k}"><i></i>${E(n)}</button>`).join('')}</div></details>
      <div class="ms2-card ms2-mt"><div class="ms2-row"><span class="ms2-ic">${dic('cloud')}</span><div class="ms2-f1"><b>جلب المواقيت من AlAdhan</b><small>تُرسل إحداثيات الموقع دون بيانات حسابك، ويُحفظ الجدول للعمل دون اتصال.</small></div>${sw('ms2-online', s.onlineSource !== false, 'جلب المواقيت من AlAdhan')}</div>
        <div class="ms2-row"><span class="ms2-ic">${dic(dayRemote ? 'check' : 'sun')}</span><div class="ms2-f1"><b>${dayRemote ? 'المصدر الحالي: AlAdhan' : 'المصدر الحالي: حساب فلكي محلي'}</b><small>${dayRemote ? 'جدول محفوظ لموقعك وطريقة الحساب، وتستخدمه التنبيهات والويدجت أيضًا.' : s.onlineSource !== false ? 'نستخدم الحساب المحلي حتى يتوفر جدول متصل صالح لموقعك.' : 'يعمل دون إرسال الموقع إلى خدمة مواقيت.'}</small></div></div></div>
      <div class="ms2-sec">حساب العصر</div>
      <div class="ms2-asr" role="radiogroup" aria-label="حساب العصر">
        <button type="button" role="radio" data-asr="SHAFI" aria-checked="${s.asr !== 'HANAFI'}" class="${s.asr !== 'HANAFI' ? 'on' : ''}">${shadowArt(1)}<b>ظل واحد</b><small>الجمهور</small><p>يدخل العصر حين يصير ظل الشيء مثل طوله، بعد ظل الزوال.</p></button>
        <button type="button" role="radio" data-asr="HANAFI" aria-checked="${s.asr === 'HANAFI'}" class="${s.asr === 'HANAFI' ? 'on' : ''}">${shadowArt(2)}<b>ظلان</b><small>الحنفية</small><p>يدخل العصر حين يصير ظل الشيء مثلَي طوله، فيتأخر قليلاً.</p></button></div>
      <p class="ms2-src">${ic('book', 14)}<span>الجمهور: المالكية والشافعية والحنابلة، ودليلهم حديث إمامة جبريل في المواقيت · رواه أبو داود (393) والترمذي (149).</span></p>
      <div class="ms2-sec">زيادة العشاء في رمضان <span>أم القرى</span></div>
      <div class="ms2-card ms2-seg" role="radiogroup">${[['auto', 'تلقائي'], ['on', '+30 دقيقة'], ['off', 'بدون']].map(([k, n]) => `<button type="button" role="radio" data-ram="${k}" aria-checked="${s.ramadan === k}" class="${s.ramadan === k ? 'on' : ''}">${k === 'on' ? '<bdi dir="ltr">+30</bdi> <span>دقيقة</span>' : n}</button>`).join('')}</div>
      <p class="ms2-note">${ic('info', 16)}<span>أم القرى: العشاء بعد المغرب بـ 90 دقيقة، و120 دقيقة في رمضان عند تفعيل الزيادة.</span></p>
      <div class="ms2-sec">ضبط الدقائق <span><bdi dir="ltr">±30</bdi> <span>دقيقة</span></span></div>
      <div class="ms2-card ms2-offs">${['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => { const v = s.offsets[k] || 0; return `<div class="ms2-of${v ? ' moved' : ''}" data-stp="of-${k}"><small>${prayerNames[k]}</small><div><button type="button" data-d="1" aria-label="زيادة">+</button><bdi class="ms2-n" dir="ltr">${v > 0 ? '+' + v : v}</bdi><button type="button" data-d="-1" aria-label="إنقاص">−</button></div></div>`; }).join('')}</div>
      <p class="ms2-note">${ic('info', 16)}<span>في المناطق القطبية التي لا يحدث فيها شروق أو غروب طبيعي قد يتعذر الحساب؛ يعرض التطبيق ذلك بدل اختلاق مواقيت.</span></p>
      <button type="button" class="ms2-btn ghost" onclick="showPrayerSources()">${ic('book', 16)}مصادر مواقيت الصلاة</button>`;
    box.querySelector('#ms2-city').onclick = () => openCityPicker();
    box.querySelector('#ms2-auto')?.addEventListener('click', () => { requestAutomaticLocationPermission(); prayerQuietRender('location', true); });
    box.querySelectorAll('[data-method]').forEach(b => b.onclick = () => { const x = copyPrayerSettings(); x.autoMethod = b.dataset.method === 'AUTO'; x.method = x.autoMethod ? prayerEffectiveMethod({ ...x, method: 'AUTO' }) : b.dataset.method; haptic(); if (savePrayerConfig(x)) { showSmallNotice(uiTranslate('حُفظت طريقة الحساب')); prayerQuietRender('location'); } });
    bindSwitch('ms2-online', v => { const x = copyPrayerSettings(); x.onlineSource = v; if (savePrayerConfig(x)) { showSmallNotice(uiTranslate('حُفظ مصدر المواقيت')); prayerQuietRender('location'); } });
    box.querySelectorAll('[data-asr]').forEach(b => b.onclick = () => { if (b.classList.contains('on')) return; const x = copyPrayerSettings(); x.asr = b.dataset.asr; haptic(); if (savePrayerConfig(x)) { box.querySelectorAll('[data-asr]').forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-checked', c === b); }); showSmallNotice(uiTranslate('حُفظت طريقة الحساب')); } });
    box.querySelectorAll('[data-ram]').forEach(b => b.onclick = () => { const x = copyPrayerSettings(); x.ramadan = b.dataset.ram; haptic(); if (savePrayerConfig(x)) box.querySelectorAll('[data-ram]').forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-checked', c === b); }); });
    const specs = {}; ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach(k => specs['of-' + k] = { min: -30, max: 30, sign: true, live: v => box.querySelector(`[data-stp="of-${k}"]`).classList.toggle('moved', !!v), apply: v => { const x = copyPrayerSettings(); x.offsets[k] = v; return x; } });
    bindSteppers(box, specs);
  }

  window.renderPrayerSettings = renderPrayerSettings = function (tab = 'alerts', force = false) {
    if (!TABS.some(x => x[0] === tab)) tab = 'alerts';
    const data = readPrayerData(force), i = TABS.findIndex(x => x[0] === tab);
    app.innerHTML = `<div class="ms2 ms2-prayer">${hdr('إعدادات الصلاة والإقامة', safe(() => automaticLocationState().manual) ? 'تنبيهاتك وإقامتك، والمواقيت حسب مدينتك المختارة' : 'تنبيهاتك وإقامتك، والموقع يتحدّث تلقائياً', 'moreHome()')}
      <nav class="ms2-tabs prayer-settings-tabs" style="--i:${i}" role="tablist"><i aria-hidden="true"></i>${TABS.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on selected' : ''}" data-tab="${k}">${l}</button>`).join('')}</nav>
      <div id="prayer-settings-content" class="ms2-tab ms2-${tab}"></div><div id="automatic-location-status" hidden></div></div>`;
    const box = document.getElementById('prayer-settings-content');
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { if (b.dataset.tab !== tab) { haptic(); window.AndroidReader?.stopPrayerVoice?.(); renderPrayerSettings(b.dataset.tab); } });
    try { (tab === 'alerts' ? alertsTab : tab === 'iqama' ? iqamaTab : locationTab)(box, data); } catch (e) { box.innerHTML = `<p class="ms2-note">${ic('info', 16)}<span>تعذر حساب المواقيت؛ راجع الموقع والمنطقة الزمنية</span></p>`; }
    safe(() => uiLocalize(app));
    if (!window.prayerQuietRendering) safe(() => revealSection());
  };
  // the old location status box is not part of the new design; the location card above shows the same state
  const oldLocStatus = typeof renderAutomaticLocationStatus === 'function' ? renderAutomaticLocationStatus : null;
  if (oldLocStatus) window.renderAutomaticLocationStatus = renderAutomaticLocationStatus = function () { if (document.querySelector('.ms2-prayer')) { if (view === 'prayer-settings' && document.querySelector('.ms2-location') && !window.ms2LocBusy) { window.ms2LocBusy = true; try { prayerQuietRender('location'); } finally { window.ms2LocBusy = false; } } return; } return oldLocStatus.apply(this, arguments); };

  /* ───── الخصوصية ───── */
  const PRIV = [
    ['book', 'بياناتك على جهازك', 'تُحفظ قراءتك وختمتك ووردك وملاحظاتك وإعداداتك على جهازك، والقراءة لا تحتاج حساباً.'],
    ['sync', 'المزامنة باختيارك', 'عند الدخول بـ Apple أو قوقل تُحفظ نسخة من بياناتك وإعدادات الصلاة في حسابك عبر اتصال مشفّر، لتستعيدها على أجهزتك.'],
    ['pin', 'الموقع عند حاجتك', 'اختياري للمواقيت والقبلة والطقس. لعرض الطقس تُرسل إحداثيات تقريبية إلى MET Norway، وعند تفعيل جلب المواقيت تُرسل إحداثيات الموقع إلى AlAdhan، وكلاهما دون بيانات حسابك. ويمكنك تعطيل جلب المواقيت من إعدادات الصلاة.'],
    ['mic', 'الميكروفون لـ«اكتشف الآية» فقط', 'لا يعمل إلا حين تضغط زر الاستماع، ويُحلَّل الصوت على جهازك دون إرساله إلى أي خادم. يُنزَّل نموذج التعرّف مرة واحدة ثم يعمل دون إنترنت.'],
    ['steps', 'الحركة لرحلة الحج والعمرة', 'تُحسب خطواتك أثناء الطواف والسعي فقط عندما تبدأ الرحلة، وتبقى على جهازك.'],
    ['bell', 'التنبيهات بعد موافقتك', 'تنبيهات الصلاة والأذكار تُجدول على جهازك. وإشعار التحديثات يصل عبر قناة عامة لا تعرّف بك.'],
    ['trophy', 'تحدّي مصحفي', 'يُحفظ تقدمك محلياً ويُضمّن في مزامنتك الاختيارية. المنافسات تتطلب تسجيل الدخول؛ نرسل معرّف الحساب والإجابات وتوقيتها لحساب النتائج، ويظهر للآخرين اسم مستعار دون بريدك أو موقعك. تنتهي الغرف بعد أربع ساعات، ويمكن حذف النتائج من صفحة تقدمك.'],
    ['shield', 'أنت تتحكم ببياناتك', 'يمكنك حذف حساب مصحفي وبياناته من «حسابي والمزامنة». لا إعلانات، ولا أدوات تتبّع، ولا نبيع بياناتك.']
  ];
  window.renderPrivacySummary = renderPrivacySummary = function () {
    enterSection('about', 'n-more');
    app.innerHTML = `<div class="ms2">${hdr('الخصوصية', 'بياناتك، بوضوح', 'moreHome()')}
      <section class="ms2-hero"><div class="ms2-row0"><div class="ms2-shield" aria-hidden="true"><svg viewBox="0 0 92 104"><defs><linearGradient id="ms2sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dfab"/><stop offset="1" stop-color="#b48a45"/></linearGradient></defs><path d="M46 6 12 20v26c0 24 15 42 34 52 19-10 34-28 34-52V20z" fill="url(#ms2sg)"/><path d="M46 16 21 26v20c0 18 11 32 25 40 14-8 25-22 25-40V26z" fill="rgba(255,255,255,.25)"/><path class="ck" d="m33 52 9 9 18-19" fill="none" stroke="#1a140c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
        <div class="ms2-f1"><h2>كل شيء على جهازك</h2><p>القراءة لا تحتاج حساباً، ولا نبيع بياناتك.</p></div></div>
        <div class="ms2-flow" aria-hidden="true"><div><span>${dic('phone')}</span>جهازك</div><i></i><div><span>${dic('lock')}</span>مشفّر</div><i></i><div><span>${dic('cloud')}</span>حسابك<small>اختياري</small></div></div>
        <div class="ms2-nos"><span>${ic('check', 12)}بلا إعلانات</span><span>${ic('check', 12)}بلا تتبّع</span><span>${ic('check', 12)}لا كاميرا ولا جهات اتصال</span></div></section>
      <div class="ms2-card ms2-mt">${PRIV.map(([i, t, d], n) => `<div class="ms2-acc${n === 0 ? ' open' : ''}"><button type="button" class="ms2-acch" aria-expanded="${n === 0}"><span class="ms2-ic">${dic(i)}</span><b class="ms2-f1">${t}</b><span class="ms2-chev">${ic('down', 16)}</span></button><div class="ms2-accb"><p>${d}</p></div></div>`).join('')}</div>
      <button type="button" class="ms2-btn ghost ms2-mt" onclick="accountHome()">${ic('user', 18)}إدارة حسابي وبياناتي</button></div>`;
    app.querySelectorAll('.ms2-acch').forEach(h => h.onclick = () => { const a = h.parentElement, o = !a.classList.contains('open'); a.classList.toggle('open', o); h.setAttribute('aria-expanded', o); haptic(); });
    finish();
  };
  window.about = about = function () { renderPrivacySummary(); };
  window.openPrivacySheet = openPrivacySheet = function () { renderPrivacySummary(); };

  /* ───── مصدر الطقس ───── */
  // window.* only: home-weather.js declares it as a global function, which follows the window property; without that file
  // (failed to load) a strict-mode assignment to the bare name would throw and take every page of this file with it.
  // the source and licence links still open (natively) when home-weather.js, which defines them, did not load
  if (typeof openWeatherReference !== 'function') window.openWeatherReference = kind => { if (kind === 'source' || kind === 'license') window.AndroidReader?.openWeatherReference?.(kind) };
  window.openWeatherCredits = function () {
    const back = backFor(prevView());
    safe(() => closeFeatureSheet());
    enterSection('weather-source', back === 'home()' ? 'n-home' : 'n-more');
    const loc = safe(() => homeWeatherLocation()), c = loc && safe(() => homeWeatherCache(loc.key));
    const night = document.body.classList.contains('dark');
    app.innerHTML = `<div class="ms2">${hdr('مصدر الطقس', 'من أين تأتي توقعات الطقس', back)}
      <section class="ms2-wx${night ? ' night' : ''}" aria-hidden="true"><span class="sun"></span><span class="cl c2"></span><span class="cl c1"></span>
        <div class="tmp">${c ? `<b class="ms2-n" dir="ltr">${Math.round(c.temperature)}°</b>` : `<b class="ic">${ic('cloud', 46)}</b>`}<small>${E(loc?.city || '')}${c && typeof homeWeatherDescription === 'function' ? ' · ' + E(safe(() => homeWeatherDescription(c.symbol)) || '') : ''}</small></div></section>
      <div class="ms2-sec">المصدر</div>
      <div class="ms2-card"><button type="button" class="ms2-row ms2-link" onclick="openWeatherReference('source')"><span class="ms2-met" translate="no">MET<br>Norway</span><div class="ms2-f1"><b translate="no">MET Norway</b><small>المعهد النرويجي للأرصاد الجوية</small></div>${ic('ext', 16)}</button>
        <button type="button" class="ms2-row ms2-link" onclick="openWeatherReference('license')"><span class="ms2-ic">${dic('info')}</span><div class="ms2-f1"><b>الترخيص</b><small translate="no">CC BY 4.0</small></div>${ic('ext', 16)}</button></div>
      <div class="ms2-sec">كيف نعرضه</div>
      <div class="ms2-card"><div class="ms2-row"><span class="ms2-ic">${dic('clock')}</span><div class="ms2-f1"><b>أقرب ساعة متاحة</b><small>قد تختلف قليلاً عن الحرارة الفعلية في موقعك.</small></div></div>
        <div class="ms2-row"><span class="ms2-ic">${dic('pin')}</span><div class="ms2-f1"><b>موقع تقريبي فقط</b><small>تُرسل إحداثيات تقريبية دون بيانات حسابك.</small></div></div></div></div>`;
    finish();
  };

  /* ───── تواصل مع المطوّر ───── */
  const TOPICS = [['idea', 'اقتراح', 'bulb'], ['bug', 'مشكلة', 'bug'], ['thanks', 'شكر', 'heart'], ['other', 'أخرى', 'chat']];
  window.openFeedback = openFeedback = function () {
    const back = backFor(prevView()), mail = typeof supportEmail !== 'undefined' ? supportEmail : 'support@mushafiapp.com';
    safe(() => closeFeatureSheet());
    enterSection('feedback', 'n-more');
    app.innerHTML = `<div class="ms2">${hdr('تواصل مع المطوّر', 'رسالتك تصل مباشرة إلى محمد', back)}
      <section class="ms2-hero ms2-row0"><div class="ms2-env" aria-hidden="true"><span class="b"></span><span class="p"><i></i><i></i><i></i></span><span class="f"></span></div><div class="ms2-f1"><h2>يسعدني سماعك</h2><p>اقتراح، مشكلة، أو كلمة طيبة… أقرأ كل رسالة.</p></div></section>
      <form id="app-feedback-form" novalidate>
      <div class="ms2-sec">نوع الرسالة</div>
      <div class="ms2-tps" role="radiogroup">${TOPICS.map(([k, l, i], n) => `<button type="button" role="radio" data-topic="${k}" aria-checked="${n === 0}" class="${n === 0 ? 'on' : ''}"><span>${dic(i)}</span>${l}</button>`).join('')}</div>
      <div class="ms2-card ms2-mt ms2-form"><label class="ms2-fld"><span>العنوان</span><input id="feedback-subject" name="subject" maxlength="160" required autocomplete="off" placeholder="${E(uiTranslate('عنوان قصير'))}"></label>
        <label class="ms2-fld"><span>رسالتك</span><textarea id="feedback-note" name="note" maxlength="4000" required rows="5" placeholder="${E(uiTranslate('اكتب ملاحظتك هنا…'))}"></textarea></label><div class="ms2-cnt ms2-n" dir="ltr">0 / 4000</div></div>
      <p class="ms2-note">${ic('lock', 16)}<span>يُفتح تطبيق البريد برسالتك جاهزة، ولا ترسل كلمات المرور أو رموز الدخول.<br><bdi dir="ltr" class="ms2-mail" translate="no">${E(mail)}</bdi></span></p>
      <button type="submit" class="ms2-btn" id="ms2-send" disabled>${ic('send', 18)}إرسال الرسالة</button><p id="feedback-result" class="ms2-res" role="status"></p></form></div>`;
    const f = app.querySelector('form'), cnt = f.querySelector('.ms2-cnt'), go = f.querySelector('#ms2-send');
    let topic = 'idea';
    const upd = () => { cnt.textContent = f.note.value.length + ' / 4000'; go.disabled = !(f.subject.value.trim() && f.note.value.trim()); };
    f.subject.oninput = f.note.oninput = upd;
    f.querySelectorAll('[data-topic]').forEach(b => b.onclick = () => { topic = b.dataset.topic; haptic(); f.querySelectorAll('[data-topic]').forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-checked', c === b); }); });
    f.onsubmit = e => {
      e.preventDefault(); const sub = f.subject.value.trim(), note = f.note.value.trim(); if (!sub || !note) return;
      const tag = uiTranslate((TOPICS.find(t => t[0] === topic) || TOPICS[3])[1]), subject = `[${tag}] ${sub}`;
      const body = note + '\n\n— مصحفي ' + (typeof APP_VERSION !== 'undefined' ? APP_VERSION : (document.querySelector('.app-version')?.textContent || '').trim());
      if (window.AndroidReader?.contactDeveloper) AndroidReader.contactDeveloper(subject, body); else location.href = 'mailto:' + mail + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      f.querySelector('#feedback-result').textContent = uiTranslate('افتح تطبيق البريد واضغط إرسال');
    };
    finish();
  };

  /* ───── رسالة من المطوّر ───── */
  window.devNoteOpen = devNoteOpen = function () {
    enterSection('dev-note', 'n-more');
    const icon = safe(() => mushafiBrandIcon()) || '';
    app.innerHTML = `<div class="ms2">${hdr('رسالة من المطوّر', 'مطوّر مصحفي', 'moreHome()')}
      <article class="ms2-letter"><span class="ms2-q" aria-hidden="true">”</span><span class="ms2-k">رسالة من المطوّر</span><h2>لماذا صنعتُ «مصحفي»؟</h2>
        <p>كنت أبحث عن تطبيق قرآن هادئ… بلا إعلانات تقطع التلاوة، وبلا تتبّع، وبلا اشتراكات.</p><p>فقررت أن أصنعه بنفسي، وأجعله مجانيًا للجميع، صدقةً جارية بإذن الله.</p>
        <div class="ms2-nos"><span>${ic('check', 12)}بلا إعلانات</span><span>${ic('check', 12)}بلا تتبّع</span><span>${ic('check', 12)}بلا اشتراكات</span></div>
        <footer class="ms2-sig"><span class="ms2-sav" aria-hidden="true" translate="no">م</span><span class="ms2-f1"><b>محمد المغربي</b><small>مطوّر مصحفي</small></span><span class="ms2-hand" aria-hidden="true" translate="no" data-no-translate>محمد</span></footer></article>
      <div class="ms2-card ms2-mt"><div class="ms2-row"><span class="ms2-logo">${icon}</span><div class="ms2-f1"><b>صُنع بإتقان في الرياض</b><small>إن نفعك التطبيق فلا تنسني من دعائك 🤍</small></div></div></div>
      <div class="ms2-card ms2-mt"><button type="button" class="ms2-row ms2-link" onclick="openFeedback()"><span class="ms2-ic">${dic('mail')}</span><div class="ms2-f1"><b>تواصل مع المطوّر</b><small>راسلني على بريد الدعم</small></div><span class="ms2-go">${ic('back', 16)}</span></button></div></div>`;
    finish();
  };
})();
