'use strict';
/* «رحلتك مع رمضان»: the journey map (five stages, one station a day), the daily station, preparations and goals,
   the podcast «ثلاثون ليلة من نور», stories, and the season's companions (khatma, giving, journal, duas, suhoor,
   iftar, the last ten nights, the harvest, the Eid card). Dates, locks and content come from season-engine.js.
   Progress, notes and goals stay on the phone; nothing needs an account. No sound plays unless the user starts it. */
(function () {
  const E = window.SeasonEngine; if (!E) return;
  const ID = 'ramadan';
  const T = t => (typeof uiTranslate === 'function' ? uiTranslate(t) : t);
  const A = n => (typeof ar === 'function' ? ar(n) : String(n));
  const H = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));
  const hap = k => { try { if (window.AndroidReader?.haptic) AndroidReader.haptic(k || 0); else navigator.vibrate?.(k ? 18 : 8) } catch (e) {} };
  const notice = t => { try { showSmallNotice(t) } catch (e) {} };
  const motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lite = () => localStorage.rjLite === '1' || (localStorage.rjLite !== '0' && ((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 3)));

  /* ---------- progress (local only) ---------- */
  let st = null;
  const key = k => `rj.${st?.hy || 0}.${k}`;
  const load = (k, d) => { try { const v = localStorage.getItem(key(k)); return v == null ? d : JSON.parse(v) } catch (e) { return d } };
  const save = (k, v) => { try { localStorage.setItem(key(k), JSON.stringify(v)) } catch (e) {} };
  const prog = () => load('days', {});
  function mark(n, step, on = true) { const p = prog(); p[n] = p[n] || {}; p[n][step] = on ? Date.now() : 0; save('days', p); }
  const done = (n, step) => !!prog()[n]?.[step];

  /* ---------- content: test content in preview, else the published day files ---------- */
  let dev = null;
  function devContent() {
    if (window.RJ_DEV_CONTENT) return Promise.resolve(window.RJ_DEV_CONTENT);
    if (dev) return dev;
    return dev = new Promise(res => { const s = document.createElement('script'); s.src = 'ramadan-dev-content.js'; s.onload = () => res(window.RJ_DEV_CONTENT || null); s.onerror = () => res(null); document.head.append(s) });
  }
  function cached(n) { return load('c' + n, null) }
  /* a day file may carry translations: { ..., i18n: { en: { title, message, deed, ... } } } */
  function localized(c) { try { const l = typeof uiLocale === 'function' ? uiLocale() : 'ar'; const t = c?.i18n?.[l]; return t ? Object.assign({}, c, t) : c } catch (e) { return c } }
  async function dayContent(n) { return localized(await rawDay(n)) }
  async function rawDay(n) {
    if (st.preview) return (await devContent())?.days[n - 1] || null;
    if (!E.dayOpen(st, n)) return null; // a day that is not open yet is never requested
    const c = cached(n); if (c) return c;
    if (!st.content) return null;
    const j = await E.fetchJson(`${st.content}day-${String(n).padStart(2, '0')}.json`);
    if (j && typeof j === 'object' && j.n === n) { save('c' + n, j); return j }
    return null;
  }
  async function episode(n) {
    if (st.preview) return (await devContent())?.episodes[n - 1] || null;
    const d = await dayContent(n); return d?.episodeData || null;
  }
  async function story(idOrObj) {
    if (idOrObj && typeof idOrObj === 'object') return idOrObj;
    if (st.preview) return (await devContent())?.stories[idOrObj] || null;
    return null;
  }
  const quickTitle = n => (st.preview ? window.RJ_DEV_CONTENT?.days[n - 1]?.title : cached(n)?.title) || '';

  /* ---------- time of day (from the prayer times when known) ---------- */
  function tod() {
    const now = Date.now();
    try {
      const d = readPrayerData()?.days?.find(x => x.fajr && Math.abs(x.fajr - now) < 86400000 && new Date(x.fajr).toDateString() === new Date().toDateString());
      if (d) {
        if (now < d.fajr - 15 * 60000 || now > d.isha) return 'night';
        if (now < (d.sunrise || d.fajr + 80 * 60000) + 30 * 60000) return 'dawn';
        if (now > d.maghrib - 45 * 60000) return now > d.maghrib + 25 * 60000 ? 'night' : 'sunset';
        return 'day';
      }
    } catch (e) {}
    const h = new Date().getHours();
    return h < 4 || h >= 20 ? 'night' : h < 7 ? 'dawn' : h >= 17 ? 'sunset' : 'day';
  }

  /* ---------- scenes: layered sky, sand, water, lanterns — drawn with CSS and SVG, no images ---------- */
  function stars(count, seed) {
    let s = seed, out = '';
    const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < count; i++) out += `<i style="left:${(r() * 100).toFixed(1)}%;top:${(r() * 62).toFixed(1)}%;--s:${(1 + r() * 1.8).toFixed(1)}px;--d:${(r() * 4).toFixed(1)}s"></i>`;
    return `<div class="rj-stars">${out}</div>`;
  }
  const LANTERN = '<svg viewBox="0 0 34 64" aria-hidden="true"><path d="M13 1h8l-1 3h-6z" fill="url(#rjG)"/><path d="M9 4h16c0 3-2 5-8 5S9 7 9 4z" fill="url(#rjG)"/><path d="M8 10h18l3 6c1 9 0 20-3 27H8C5 36 4 25 5 16z" fill="url(#rjLit)"/><path d="M17 14c3 4 5 9 5 14 0 6-2 9-5 9s-5-3-5-9c0-5 2-10 5-14z" fill="#fff6dc"/><path d="M7 43h20l-3 5H10z" fill="url(#rjG)"/><circle cx="17" cy="56" r="2.4" fill="url(#rjG)"/></svg>';
  const PALM = (x, s) => `<svg class="rj-palm" style="left:${x}%;--k:${s}" viewBox="0 0 60 90" aria-hidden="true"><path d="M30 88c1-20 0-40-3-56" stroke="var(--palm)" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M27 32c-8-6-18-6-25 0 8-1 15 0 25 2zM27 32c-3-9-11-15-20-15 7 3 12 8 20 15zM27 32c4-9 12-13 22-12-8 2-14 7-22 12zM27 32c9-4 19-2 26 5-9-3-17-4-26-5zM27 32c0-9 5-17 13-21-5 6-9 13-13 21z" fill="var(--palm)"/></svg>`;
  function scene(env, t, opts = {}) {
    const night = t === 'night', dawn = t === 'dawn';
    const sky = `<div class="rj-sky"></div>${night || dawn ? stars(night ? 46 : 18, env.length * 97 + 13) : ''}`;
    const orb = night ? '<div class="rj-moon"><svg viewBox="0 0 24 24"><path d="M14 3.5a8.5 8.5 0 1 0 6.5 13.6A7 7 0 0 1 14 3.5z" fill="url(#rjMoon)"/></svg></div>' : '<div class="rj-sun"></div>';
    const clouds = !night ? '<div class="rj-clouds"><b></b><b></b><b></b></div>' : '';
    const far = '<svg class="rj-far" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 90 C60 60 110 70 160 82 S270 55 330 70 S390 80 400 76 V120 H0z" fill="var(--far)"/></svg>';
    let mid = '';
    if (env === 'oasis') mid = `<div class="rj-water"><i></i></div>${PALM(12, 1)}${PALM(22, .7)}${PALM(78, .85)}`;
    else if (env === 'valley') mid = '<svg class="rj-mid" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100 L70 48 L120 86 L190 30 L260 92 L320 56 L400 98 V120H0z" fill="var(--mid)"/></svg><div class="rj-tents"><i></i><i></i></div>';
    else if (env === 'lanterns') mid = `<svg class="rj-mosque" viewBox="0 0 200 90" aria-hidden="true"><path d="M60 90V58h80v32zM70 58c0-22 13-34 30-38 17 4 30 16 30 38z" fill="var(--mid)"/><path d="M40 90V30l4-8 4 8v60zM152 90V30l4-8 4 8v60z" fill="var(--mid)"/><circle cx="100" cy="16" r="3" fill="var(--mid)"/></svg><div class="rj-hang">${[14, 30, 70, 86].map((x, i) => `<span style="left:${x}%;--l:${22 + (i % 2) * 22}px;--d:${i * .6}s">${LANTERN}</span>`).join('')}</div>`;
    else if (env === 'garden') mid = `<div class="rj-glows">${Array.from({ length: 9 }, (_, i) => `<i style="left:${8 + i * 10.5}%;--d:${(i * .4).toFixed(1)}s"></i>`).join('')}</div>${PALM(8, .8)}${PALM(90, .9)}`;
    else mid = '<svg class="rj-mid" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 96 C80 70 140 78 200 92 S320 72 400 88 V120H0z" fill="var(--mid)"/></svg>';
    const near = '<svg class="rj-near" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 44 C90 18 170 26 240 40 S350 30 400 22 V80H0z" fill="url(#rjSand)"/><path d="M0 60 C100 40 210 52 400 44 V80H0z" fill="var(--sand2)"/></svg>';
    return `<div class="rj-scene env-${env} tod-${t}${opts.cls ? ' ' + opts.cls : ''}" aria-hidden="true">${sky}${orb}${clouds}${far}${mid}${near}</div>`;
  }
  function defs() {
    if (document.getElementById('rj-defs')) return;
    document.body.insertAdjacentHTML('beforeend', '<svg id="rj-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="rjG" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#f6e2ad"/><stop offset="1" stop-color="#b98a3e"/></linearGradient><radialGradient id="rjLit" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#fff3c8"/><stop offset=".6" stop-color="#f6c86a"/><stop offset="1" stop-color="#d1913a"/></radialGradient><linearGradient id="rjMoon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8e2"/><stop offset="1" stop-color="#e9c77e"/></linearGradient><linearGradient id="rjSand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sand1a)"/><stop offset="1" stop-color="var(--sand1b)"/></linearGradient></defs></svg>');
  }

  /* ---------- stages ---------- */
  function stageList() {
    const days = st.days;
    const L = [
      { id: 'prep', env: 'dunes', title: 'الاستعداد لرمضان', sub: 'قبل الشهر', nodes: [{ k: 'prep', label: 'استعداداتي', icon: 'check' }, { k: 'goals', label: 'أهدافي', icon: 'target' }] },
      { id: 's1', env: 'oasis', title: 'بداية جديدة', sub: `الأيام ${A(1)}–${A(10)}`, from: 1, to: 10 },
      { id: 's2', env: 'valley', title: 'زاد القلوب', sub: `الأيام ${A(11)}–${A(20)}`, from: 11, to: 20 },
      { id: 's3', env: 'lanterns', title: 'ليالٍ من نور', sub: 'العشر الأواخر', from: 21, to: days },
      { id: 's4', env: 'garden', title: 'أثر لا ينتهي', sub: 'العيد وما بعده', nodes: [{ k: 'eid', label: 'العيد', icon: 'star' }, { k: 'harvest', label: 'حصاد رمضان', icon: 'leaf' }, { k: 'shawwal', label: 'ست من شوال', icon: 'moon' }, { k: 'legacy', label: 'أثرٌ يبقى', icon: 'heart' }] }
    ];
    for (const s of L) if (s.from) s.nodes = Array.from({ length: s.to - s.from + 1 }, (_, i) => ({ k: 'day', n: s.from + i }));
    return L;
  }
  const stageOf = () => st.phase === 'soon' || st.phase === 'prep' ? 0 : st.phase === 'live' ? (st.day <= 10 ? 1 : st.day <= 20 ? 2 : 3) : 4;
  function nodeOpen(nd) {
    if (nd.k === 'prep' || nd.k === 'goals') return st.phase !== 'soon';
    if (nd.k === 'day') return E.dayOpen(st, nd.n);
    if (nd.k === 'harvest') return st.phase === 'live' && st.day >= 1 || ['eid', 'after', 'closed'].includes(st.phase);
    return ['eid', 'after', 'closed'].includes(st.phase);
  }
  const STEPS = ['ayah', 'hadith', 'story', 'podcast', 'dua', 'deed', 'question', 'ward', 'note'];
  function dayRatio(n) { const p = prog()[n] || {}; const c = STEPS.filter(s => p[s]).length; return c / STEPS.length }

  /* ---------- icons ---------- */
  const I = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2.6"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l2.3 5.4 5.7.5-4.3 3.8 1.3 5.7L12 15.5l-5 2.9 1.3-5.7L4 8.9l5.7-.5z"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l8-8"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 3.5a8.5 8.5 0 1 0 6.5 13.6A7 7 0 0 1 14 3.5z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5.5C7 4.5 9.5 4.6 12 6.5c2.5-1.9 5-2 8-1v13c-3-1-5.5-.9-8 1-2.5-1.9-5-2-8-1z"/><path d="M12 6.5v13"/></svg>',
    quote: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 7H6.5A2.5 2.5 0 0 0 4 9.5V13h4l-2 4h2.5l2.5-5zM20 7h-3.5A2.5 2.5 0 0 0 14 9.5V13h4l-2 4h2.5l2.5-5z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    hands: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 20l-3-5V8.5a1.5 1.5 0 0 1 3 0V13M16 20l3-5V8.5a1.5 1.5 0 0 0-3 0V13M8 13l2.5-6a1.4 1.4 0 0 1 2.6 1L12 12M16 13l-2.5-6"/></svg>',
    gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="9" width="16" height="11" rx="2"/><path d="M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z"/></svg>',
    ask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.4"/><circle cx="12" cy="16.8" r=".6" fill="currentColor"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l4.5-1L19 8.5 15.5 5 5 15.5z"/><path d="M13.5 7l3.5 3.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.4"/><rect x="13.5" y="5" width="4" height="14" rx="1.4"/></svg>',
    r15: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4a8 8 0 1 1-7.4 5"/><path d="M4 4.5v4.6h4.6"/><text x="12" y="15.6" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-weight="700">15</text></svg>',
    f15: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4a8 8 0 1 0 7.4 5"/><path d="M20 4.5v4.6h-4.6"/><text x="12" y="15.6" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-weight="700">15</text></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
    sleep: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>'
  };
  const ic = (k, cls = '') => `<span class="rj-ic ${cls}">${I[k] || I.star}</span>`;

  /* ---------- page plumbing (system back follows navEntries like every page of the app) ---------- */
  let entryKey = null;
  function page(name, reopen, html, after) {
    const outside = !String(view).startsWith('ramadan'), key = name + '|' + String(reopen);
    if (outside && !intro.pending && introDue(reopen)) { intro.pending = true; mapPage(); return }
    if (outside) entryKey = key; else if (entryKey !== key) entryKey = null;
    if (view !== name) enterSection(name, 'n-home');
    try { const entry = () => reopen(); entry.navView = name; if (typeof navEntries !== 'undefined') navEntries[name] = entry } catch (e) {}
    defs();
    document.body.classList.toggle('rj-lite', lite());
    app.innerHTML = `<div class="rj-page rj-${name.replace('ramadan-', '') || 'map'}${st.preview ? ' is-preview' : ''}">${html}</div>`;
    try { uiLocalize?.(app) } catch (e) {}
    // a page opened straight from Home goes back to Home
    if (entryKey === key) app.firstElementChild.querySelectorAll('[data-back]').forEach(b => b.setAttribute('onclick', 'home()'));
    after?.(app.firstElementChild);
    fitHero();
    if (intro.pending && name === 'ramadan') { intro.pending = false; intro.show() }
    else if (intro.el && name !== 'ramadan') intro.close(true);
    mini.sync();
    try { revealSection() } catch (e) {}
    scrim();
  }
  /* The scene hero runs edge to edge and under the status bar. Measured, like Home's sky, because the
     page is centred, capped and zoomed on tablets, so 50vw and the app's padding alone miss the edges. */
  function fitHero() {
    const v = app.querySelector('.rj-page > .rj-v1'); if (!v || !v.parentElement.offsetWidth) return;
    const pg = v.parentElement;
    pg.style.setProperty('--rj-pt', '0px'); pg.style.setProperty('--rj-ml', '0px'); pg.style.setProperty('--rj-mr', '0px');
    const r = v.getBoundingClientRect(), k = r.width && v.offsetWidth ? r.width / v.offsetWidth : 1, z = k > .5 && k < 3 ? k : 1;
    const vw = document.documentElement.clientWidth;
    pg.style.setProperty('--rj-pt', Math.max(0, (r.top + scrollY) / z).toFixed(2) + 'px');
    pg.style.setProperty('--rj-ml', (-r.left / z).toFixed(2) + 'px');
    pg.style.setProperty('--rj-mr', (-(vw - r.right) / z).toFixed(2) + 'px');
  }
  /* ---------- first visit: three short screens, then the map with «ابدأ من هنا» on today's station ---------- */
  const INTRO_KEY = 'rj.intro.v1';
  function introDue(reopen) {
    try { if (localStorage.getItem(INTRO_KEY)) return false } catch (e) { return false }
    if (reopen === previewPanel || reopen === settingsPage) return false;
    refresh(); return !!st && E.isOpen(st);
  }
  const intro = {
    pending: false, el: null, i: 0,
    rtl() { return (document.documentElement.dir || document.body.dir || 'rtl') !== 'ltr' },
    screens() {
      const stepIc = [['book', 'آية'], ['quote', 'حديث'], ['leaf', 'قصة'], ['mic', 'حلقة الليلة'], ['hands', 'دعاء'], ['heart', 'عمل صالح'], ['ask', 'سؤال'], ['book', 'وِرد'], ['pen', 'تأمّل']];
      const comp = EXTRAS.slice(0, 9).map(([k, t]) => `<span>${art(k)}<b>${T(t)}</b></span>`).join('');
      return [
        { k: T('مرحبًا بك في'), h: T('رحلتك مع رمضان'), p: `${T('ثلاثون محطة، محطة لكل يوم،')}<br>${T('تمشيها خطوة خطوة حتى العيد')}`,
          b: `<ul class="rji-rows"><li>${ic('book')}<span><b>${T('محطة كل يوم')}</b><small>${T('تُفتح بعد الفجر: آية، حديث، قصة، وحلقة الليلة')}</small></span></li>
            <li>${ic('hands')}<span><b>${T('رفقاء طوال الشهر')}</b><small>${T('ختمتك، أدعيتك، السحور والإفطار، ليالي العشر')}</small></span></li>
            <li>${ic('moon')}<span><b>${T('لك وحدك')}</b><small>${T('تقدّمك محفوظ على جهازك، دون حساب أو مقارنة')}</small></span></li></ul>` },
        { k: T('كل يوم'), h: T('محطة اليوم'), p: `${T('تسع خطوات قصيرة تُنير يومك،')}<br>${T('أكمل ما تيسّر منها، لا شيء إلزامي')}`,
          b: `<div class="rji-grid">${stepIc.map(([i, t]) => `<span>${ic(i)}<b>${T(t)}</b></span>`).join('')}</div>` },
        { k: T('معك طوال الشهر'), h: T('رفقاء رحلتك'), p: `${T('تجدهم أسفل خريطة الرحلة،')}<br>${T('ويُفتح بعضها في وقته')}`,
          b: `<div class="rji-comp">${comp}</div>` }];
    },
    show() {
      this.close(true);
      const S = this.screens(), sky = tod() === 'night' ? 'night' : 'sunset';
      const el = this.el = document.createElement('div');
      el.className = 'rj-intro' + (this.rtl() ? '' : ' ltr'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', T('رحلتك مع رمضان'));
      el.innerHTML = `<div class="rji-sky">${caravan(sky, true)}<div class="rji-top"><span class="rji-n"></span><button class="rji-skip" type="button">${T('تخطَّ')}</button></div>
        <div class="rji-t"><span class="rji-k"></span><h2></h2><p></p></div></div>
        <div class="rji-body"><div class="rji-pane"></div><div class="rji-foot"><div class="rji-dots">${S.map(() => '<i></i>').join('')}</div>
        <button class="rji-go" type="button"><span class="rji-go-t"></span><span class="o">${I.back}</span></button></div><p class="rji-note">${T('تظهر هذه المقدّمة مرة واحدة فقط')}</p></div>`;
      document.body.appendChild(el);
      el.querySelector('.rji-skip').onclick = () => this.done();
      el.querySelector('.rji-go').onclick = () => this.next();
      // swipe: in Arabic the next screen comes from the left, so a drag to the right moves forward
      let x0 = null;
      el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX }, { passive: true });
      el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) < 50) return; const fwd = this.rtl() ? dx > 0 : dx < 0; fwd ? this.next() : this.prev() }, { passive: true });
      try { uiLocalize?.(el) } catch (e) {}
      this.i = 0; this.paint(0, S);
      if (motion()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
    },
    paint(dir, S = this.screens()) {
      const el = this.el; if (!el) return; const s = S[this.i], last = this.i === S.length - 1;
      const pane = el.querySelector('.rji-pane'), text = el.querySelector('.rji-t');
      const fill = () => {
        el.querySelector('.rji-n').textContent = `${A(this.i + 1)} ${T('من')} ${A(S.length)}`;
        el.querySelector('.rji-k').textContent = s.k; el.querySelector('h2').textContent = s.h; text.querySelector('p').innerHTML = s.p;
        pane.innerHTML = s.b; pane.scrollTop = 0;
        el.querySelectorAll('.rji-dots i').forEach((d, k) => d.classList.toggle('on', k === this.i));
        el.querySelector('.rji-go-t').textContent = last ? T('ابدأ الرحلة') : T('التالي');
        el.querySelector('.rji-skip').hidden = last; el.querySelector('.rji-note').hidden = !last;
        el.classList.toggle('last', last);
      };
      if (!dir || !motion()) { fill(); return }
      // Arabic reads right to left: going forward, the screen leaves to the right and the next one comes in
      // from the left; going back is the mirror. English is the other way round.
      const side = (this.rtl() ? 1 : -1) * dir, run = ++this.run;
      for (const a of this.anims || []) a.cancel();
      const out = [pane, text].map(n => n.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${side * 48}px)` }], { duration: 170, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }));
      this.anims = out;
      out[0].finished.then(() => {
        if (run !== this.run || !this.el) return;
        fill();
        this.anims = [pane, text].map(n => n.animate([{ opacity: 0, transform: `translateX(${-side * 48}px)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' }));
        out.forEach(a => a.cancel());
      }, () => {});
    },
    run: 0, anims: null,
    next() { hap(0); if (this.i >= 2) return this.done(); this.i++; this.paint(1) },
    prev() { if (this.i <= 0) return; this.i--; this.paint(-1) },
    done() {
      try { localStorage.setItem(INTRO_KEY, String(Date.now())) } catch (e) {}
      this.close(); setTimeout(tip, motion() ? 260 : 0);
    },
    close(now) {
      const el = this.el; this.el = null; if (!el) return;
      if (now || !motion()) { el.remove(); return }
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-in' }).finished.then(() => el.remove(), () => el.remove());
    }
  };
  // any other page opened meanwhile (a notification, a link) takes the intro away; it shows again next time
  try { const enterIntro = enterSection; enterSection = function (name) { if (intro.el && name !== 'ramadan') intro.close(true); return enterIntro.apply(this, arguments) } } catch (e) {}
  // system back inside the intro: previous screen, and from the first one it closes as if skipped
  const introBack = window.handleNativeBack;
  window.handleNativeBack = function () {
    if (intro.el) { if (intro.i > 0) intro.prev(); else intro.done(); return true }
    return introBack ? introBack.apply(this, arguments) : false;
  };
  function tip() {
    if (view !== 'ramadan') return;
    const node = app.querySelector('.rj-st.now') || [...app.querySelectorAll('.rj-st:not(.lock)')].pop(); if (!node) return;
    const road = app.querySelector('.rj-road');
    const lbl = st.phase === 'live' ? `${T('محطة اليوم')} ${A(st.day)} ${T('تنتظرك')}` : st.phase === 'prep' ? T('استعداداتك تنتظرك') : '';
    const box = app.querySelector('.rj-v1-body'); if (!box || !road) return;
    const t = document.createElement('div'); t.className = 'rj-tip'; t.setAttribute('role', 'status');
    t.innerHTML = `${T('ابدأ من هنا')}${lbl ? `<small>${lbl}</small>` : ''}`;
    const place = () => { const z = box.offsetWidth ? box.getBoundingClientRect().width / box.offsetWidth : 1, b = box.getBoundingClientRect(), r = node.querySelector('.o').getBoundingClientRect();
      t.style.left = ((r.left + r.width / 2 - b.left) / z).toFixed(1) + 'px'; t.style.top = ((r.top - b.top) / z - 10).toFixed(1) + 'px' };
    box.appendChild(t); place();
    road.scrollIntoView({ block: 'center', behavior: motion() ? 'smooth' : 'auto' });
    if (motion()) t.animate([{ opacity: 0, transform: 'translate(-50%,-90%)' }, { opacity: 1, transform: 'translate(-50%,-100%)' }], { duration: 420, delay: 250, fill: 'backwards', easing: 'cubic-bezier(.2,1.3,.3,1)' });
    const off = () => { t.remove(); removeEventListener('pointerdown', off, true); road.removeEventListener('scroll', off) };
    road.addEventListener('scroll', off, { passive: true });
    setTimeout(() => addEventListener('pointerdown', off, true), 400);
    setTimeout(off, 9000);
  }
  // a soft band behind the status bar once the page scrolls, so titles never run into the clock
  let scrimEl = null, scrimQ = 0;
  function scrim() {
    if (scrimQ) return;
    scrimQ = requestAnimationFrame(() => {
      scrimQ = 0;
      const pg = app.querySelector('.rj-page'), on = !!pg && String(view).startsWith('ramadan');
      if (!on) { if (scrimEl) scrimEl.style.opacity = '0'; return }
      if (!scrimEl || !scrimEl.isConnected) { scrimEl = document.createElement('div'); scrimEl.className = 'rj-scrim'; scrimEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(scrimEl) }
      const hero = pg.querySelector(':scope > .rj-v1'), from = hero ? hero.getBoundingClientRect().height * .45 : 0;
      scrimEl.style.opacity = Math.max(0, Math.min(1, (scrollY - from) / 60)).toFixed(3);
    });
  }
  addEventListener('scroll', scrim, { passive: true });
  let fitT = 0;
  const refit = () => { clearTimeout(fitT); fitT = setTimeout(() => { if (String(view).startsWith('ramadan')) { fitHero(); scrim() } }, 120) };
  addEventListener('resize', refit); addEventListener('orientationchange', refit);
  if (window.visualViewport) visualViewport.addEventListener('resize', refit);
  const head = (title, sub, back = 'home()', extra = '') => `<div class="screen-heading rj-head"><button class="round-action" data-back onclick="${back}" aria-label="رجوع">${I.back}</button><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${extra}</div>`;
  const previewBar = () => st.preview ? `<div class="rj-preview-bar" role="status"><b>وضع المعاينة</b><span>محتوى تجريبي للاختبار فقط</span><button onclick="RJ.previewPanel()">${I.eye}<span>اليوم</span></button></div>` : '';

  function refresh() { st = E.state(ID) }

  /* ---------- entry, lock ---------- */
  function openJourney() {
    refresh();
    if (!st) return;
    if (!E.isOpen(st)) { lockedSheet(); return }
    mapPage();
  }
  function countdown(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 86400), Math.floor(s % 86400 / 3600), Math.floor(s % 3600 / 60), s % 60] }
  function lockedSheet() {
    hap(0);
    const [d, h, m] = countdown(st.untilOpen);
    notice(`${T('تُفتح الرحلة قبل رمضان بثلاثة أيام')} · ${T('بعد')} ${A(d)} ${T('يومًا')} ${A(h)} ${T('ساعة')}${m ? '' : ''}`);
  }

  /* ---------- the map ---------- */
  /* the caravan scene at sunset (approved design «القافلة»); its layers move a little with scroll */
  const SKIES = { sunset: ['#3b3566', '#8b5a86', '#e48c62', '#f7bf7d', '#fbe0ac'], night: ['#060a1c', '#121836', '#272552', '#4b3b63', '#7a5a6a'], dawn: ['#273158', '#5a5d8e', '#c597a2', '#f0c6a0', '#fbe5c2'] };
  const caravan = (sky = 'sunset', top) => `<svg class="rj-v1-sc sky-${sky}" viewBox="0 0 390 800" preserveAspectRatio="xMidY${top ? 'Min' : 'Max'} slice" aria-hidden="true"><defs>
    <linearGradient id="rjS1" x1="0" y1="0" x2="0" y2="1">${SKIES[sky].map((c, i) => `<stop offset="${[0, .28, .5, .64, .75][i]}" stop-color="${c}"/>`).join('')}</linearGradient>
    <radialGradient id="rjSun1" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffaf0"/><stop offset=".12" stop-color="#fff0c8"/><stop offset=".4" stop-color="#ffcf8a" stop-opacity=".7"/><stop offset="1" stop-color="#ff9e5a" stop-opacity="0"/></radialGradient>
    <linearGradient id="rjDu1" x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stop-color="#b8694a"/><stop offset=".6" stop-color="#9a5240"/><stop offset="1" stop-color="#7a3c32"/></linearGradient>
    <linearGradient id="rjDu2" x1="1" y1="0" x2="0" y2=".6"><stop offset="0" stop-color="#e8a16a"/><stop offset=".55" stop-color="#cc8552"/><stop offset="1" stop-color="#a7633d"/></linearGradient>
    <linearGradient id="rjDu3" x1=".8" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#f6cb8c"/><stop offset=".5" stop-color="#e5ad6c"/><stop offset="1" stop-color="#c78a4d"/></linearGradient>
    <linearGradient id="rjHaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9a8" stop-opacity="0"/><stop offset=".5" stop-color="#ffd9a8" stop-opacity=".55"/><stop offset="1" stop-color="#ffd9a8" stop-opacity="0"/></linearGradient>
    <linearGradient id="rjFade1" x1="0" y1="0" x2="0" y2="1"><stop offset=".42" stop-color="#1c120a" stop-opacity="0"/><stop offset=".62" stop-color="#1c120a" stop-opacity=".55"/><stop offset=".74" stop-color="#1c120a" stop-opacity=".35"/><stop offset=".86" stop-color="#1c120a" stop-opacity="0"/></linearGradient>
    <linearGradient id="rjRay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4d6" stop-opacity="0"/><stop offset="1" stop-color="#fff4d6" stop-opacity=".28"/></linearGradient>
    <radialGradient id="rjGlowY"><stop offset="0" stop-color="#fff6d6"/><stop offset=".35" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="1" stop-color="#ff9a3a" stop-opacity="0"/></radialGradient>
    <filter id="rjSoft"><feGaussianBlur stdDeviation="6"/></filter>
    <symbol id="rjLan" viewBox="0 0 40 80"><path d="M15 1h10l-1.5 4h-7z" fill="url(#rjG)"/><path d="M10 5h20c0 4-3 7-10 7S10 9 10 5z" fill="url(#rjG)"/><path d="M9 13h22l4 8c1.5 12 0 25-4 34H9C5 46 3.5 33 5 21z" fill="#ffd885"/><path d="M20 18c4 5 6 11 6 18s-2.6 11-6 11-6-4-6-11 2-13 6-18z" fill="#fff7dc"/><path d="M9 13h22l4 8c1.5 12 0 25-4 34H9C5 46 3.5 33 5 21z" fill="none" stroke="url(#rjG)" stroke-width="1.8"/><path d="M7 55h26l-4 6H11z" fill="url(#rjG)"/><path d="M17 61h6l-1 7h-4z" fill="url(#rjG)"/><circle cx="20" cy="72" r="3" fill="url(#rjG)"/></symbol></defs>
    <rect width="390" height="800" fill="url(#rjS1)"/>
    <g class="rj-px" data-k=".35"><g fill="#fff" opacity=".8"><circle cx="40" cy="90" r="1.1"/><circle cx="110" cy="70" r=".9"/><circle cx="320" cy="96" r="1.3"/><circle cx="250" cy="60" r=".8"/><circle cx="190" cy="120" r=".9"/><circle cx="356" cy="150" r="1"/></g>
    <path d="M88 118a26 26 0 1 0 20 41 21 21 0 0 1-20-41z" fill="#fff4d8" style="filter:drop-shadow(0 0 14px rgba(255,240,200,.8))"/></g>
    <g class="rj-px" data-k=".25"><g opacity=".8"><path d="M230 330 L120 0 L170 0z" fill="url(#rjRay)" transform="rotate(180 230 330)"/><path d="M230 330 L260 0 L300 0z" fill="url(#rjRay)" transform="rotate(180 230 330)"/><path d="M230 330 L360 0 L390 0z" fill="url(#rjRay)" transform="rotate(180 230 330)"/></g>
    <circle cx="230" cy="330" r="150" fill="url(#rjSun1)"/><g filter="url(#rjSoft)" opacity=".7"><ellipse class="rj-cl" cx="80" cy="230" rx="70" ry="9" fill="#ffd2b0"/><ellipse class="rj-cl" cx="320" cy="250" rx="60" ry="7" fill="#ffd8b8"/><ellipse cx="200" cy="205" rx="40" ry="5" fill="#f7c0b0"/></g></g>
    <g class="rj-px" data-k=".15"><g fill="#7a3d44" opacity=".75"><path d="M40 352v-22h34v22z"/><path d="M45 330c0-11 6-17 12-19 6 2 12 8 12 19z"/><rect x="34" y="312" width="3.5" height="40"/><rect x="77" y="312" width="3.5" height="40"/></g>
    <path d="M0 358 C60 338 120 346 180 354 S300 336 390 346 V420H0z" fill="url(#rjDu1)"/><rect y="330" width="390" height="70" fill="url(#rjHaze)"/>
    <g class="rj-camels" fill="#5a2c22"><g transform="translate(236 346) scale(.42)"><path d="M0 20c6-10 14-12 20-6l4-8c4-4 9-2 10 2l2 10c6 0 10 3 12 9l-3 1v14h-3V30h-26v12h-3V30c-6-1-11-4-13-10z"/><path d="M58 20c6-10 14-12 20-6l4-8c4-4 9-2 10 2l2 10c6 0 10 3 12 9l-3 1v14h-3V30h-26v12h-3V30c-6-1-11-4-13-10z"/><path d="M116 20c6-10 14-12 20-6l4-8c4-4 9-2 10 2l2 10c6 0 10 3 12 9l-3 1v14h-3V30h-26v12h-3V30c-6-1-11-4-13-10z"/></g></g></g>
    <g class="rj-px" data-k=".07"><path d="M0 410 C90 380 170 392 240 404 S340 384 390 392 V500H0z" fill="url(#rjDu2)"/><path d="M240 404 C280 396 330 386 390 392" stroke="#ffd9a0" stroke-width="1.5" fill="none" opacity=".7"/>
    <ellipse cx="110" cy="420" rx="62" ry="9" fill="#e8a37f"/><ellipse cx="110" cy="420" rx="62" ry="9" fill="none" stroke="#fff0d8" stroke-opacity=".6"/><path d="M70 420h80" stroke="#fff6e2" stroke-width="1.2" stroke-dasharray="10 16" opacity=".8"/>
    <g fill="#4b2a1c"><path d="M74 418c2-22 0-36-5-48" stroke="#4b2a1c" stroke-width="3" fill="none"/><path d="M69 370c-11-7-22-6-29 2 10-2 19 0 29 2zM69 370c-2-11-11-18-22-18 9 4 15 10 22 18zM69 370c5-10 14-13 25-11-9 2-17 6-25 11zM69 370c10-3 20 0 27 9-9-4-18-7-27-9zM69 370c0-10 5-18 14-23-6 7-10 14-14 23z"/><path d="M150 420c1-16 0-26-3-36" stroke="#4b2a1c" stroke-width="2.4" fill="none"/><path d="M147 384c-8-5-16-4-21 2 7-2 14 0 21 2zM147 384c4-7 10-9 18-8-6 1-12 4-18 8zM147 384c7-2 14 0 19 7-6-3-13-5-19-7z"/></g>
    <g transform="translate(318 404) scale(.7)"><path d="M0 34l26-30 26 30z" fill="#8a4a2a"/><path d="M26 4l10 30h-10z" fill="#ffcf7a" opacity=".85"/><circle cx="30" cy="26" r="22" fill="url(#rjGlowY)" opacity=".55"/></g></g>
    <path d="M0 470 C120 436 250 452 390 428 V800H0z" fill="url(#rjDu3)"/>
    <g stroke="#fff0cf" stroke-width="1" fill="none" opacity=".45"><path d="M20 520 C90 500 160 506 230 496"/><path d="M60 560 C140 540 230 546 330 528"/><path d="M10 600 C120 582 230 590 380 570"/><path d="M40 650 C140 630 250 640 380 620"/></g>
    ${sky === 'night' ? '<rect y="300" width="390" height="500" fill="#0b0f2a" opacity=".5"/>' : ''}<rect width="390" height="800" fill="url(#rjFade1)"/>
    <g class="rj-px" data-k=".45"><g class="rj-sw"><path d="M120 -40v160" stroke="#e8c983" stroke-width="1"/><circle cx="120" cy="146" r="30" fill="url(#rjGlowY)" opacity=".7"/><use href="#rjLan" x="106" y="118" width="28" height="56"/></g>
    <g class="rj-sw b"><path d="M300 -40v126" stroke="#e8c983" stroke-width="1"/><circle cx="300" cy="112" r="26" fill="url(#rjGlowY)" opacity=".7"/><use href="#rjLan" x="287" y="84" width="26" height="52"/></g></g></svg>`;

  /* the same scene, shorter, at the top of every inner page of the journey */
  function sceneHead(o) {
    return `<section class="rj-v1 md${o.cls ? ' ' + o.cls : ''}">${caravan(o.sky || 'sunset', true)}
      <div class="rj-v1-nav"><button class="rj-rb" data-back onclick="${o.back || 'RJ.map()'}" aria-label="${T('رجوع')}">${I.back}</button>${o.extra || '<span></span>'}</div>
      <div class="rj-v1-t">${o.kick ? `<span class="rj-v1-kick">${o.kick}</span>` : ''}${o.big != null ? `<b class="rj-v1-big">${o.big}</b>` : ''}<h2${o.hcls ? ` class="${o.hcls}"` : ''}>${o.title}</h2>${o.sub ? `<p>${o.sub}</p>` : ''}${o.after || ''}</div></section>`;
  }
  const afterHead = root => root.style.setProperty('--rj-pt', (parseFloat(getComputedStyle(app).paddingTop) || 0) + 'px');

  /* drawn gold icons for the journey's companions (same drawing style as the Home tools) */
  const RJ_ART = {
    khatma: `<path d="M22 13c-3.4-2.3-7.6-2.8-11.4-1.9v16.4c3.8-.9 8-.4 11.4 1.9 3.4-2.3 7.6-2.8 11.4-1.9V11.1C29.6 10.2 25.4 10.7 22 13z" fill="$G"/><path d="M22 13v16.4" stroke="#fff" stroke-opacity=".7" stroke-width="1.3"/><path d="M14 16.4c2.2-.3 4.3 0 6 .9M14 19.8c2.2-.3 4.3 0 6 .9M30 16.4c-2.2-.3-4.3 0-6 .9M30 19.8c-2.2-.3-4.3 0-6 .9" stroke="#fff" stroke-opacity=".7" stroke-width="1.1" stroke-linecap="round" fill="none"/><path class="hx-ln" d="M12 35.5c6.5-2.4 13.5-2.4 20 0" fill="none" stroke-width="1.8" stroke-linecap="round"/><path class="hx-star" d="M35.5 5.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="$G"/>`,
    giving: `<rect x="9.5" y="18" width="25" height="17" rx="3" fill="$G"/><rect x="8" y="13.5" width="28" height="6.5" rx="2.2" fill="$G"/><path d="M22 13.5V35" stroke="#fff" stroke-opacity=".8" stroke-width="2"/><path d="M8.5 20.5h27" stroke="#fff" stroke-opacity=".45" stroke-width="1"/><path class="hx-ln" d="M22 13.2c-2.6-5.2-8.6-5.6-8.6-2.2 0 2.4 4.6 2.6 8.6 2.2zM22 13.2c2.6-5.2 8.6-5.6 8.6-2.2 0 2.4-4.6 2.6-8.6 2.2z" fill="none" stroke-width="1.8" stroke-linejoin="round"/>`,
    prep: `<path d="M13 8.5h16.5a3 3 0 0 1 3 3V33a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V11.5a3 3 0 0 1 3-3z" fill="$G"/><path d="M14.5 15.6l2 2 3.4-3.6M14.5 22.6l2 2 3.4-3.6M14.5 29.6l2 2 3.4-3.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M23 16.4h5.5M23 23.4h5.5M23 30.4h4" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/><path class="hx-star" d="M35.5 5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="$G"/>`,
    journal: `<rect x="10" y="7.5" width="20" height="28" rx="3" fill="$G"/><path d="M14 7.5v28" stroke="#fff" stroke-opacity=".55" stroke-width="1.3"/><path d="M17.5 14h8.5M17.5 18.5h6" stroke="#fff" stroke-opacity=".8" stroke-width="1.5" stroke-linecap="round"/><path class="hx-ln" d="M35.6 14.2l2.2 2.2-11.4 11.4-3.3 1.1 1.1-3.3z" fill="none" stroke-width="1.8" stroke-linejoin="round"/>`,
    duas: `<path d="M17.5 35.5l-5-6.6c-1-1.3-1.5-2.9-1.5-4.6V14.6a2 2 0 0 1 4 0v7.2l2.6-9.6a1.9 1.9 0 0 1 3.6 1l-1.6 9.3V35.5z" fill="$G"/><path d="M26.5 35.5l5-6.6c1-1.3 1.5-2.9 1.5-4.6V14.6a2 2 0 0 0-4 0v7.2l-2.6-9.6a1.9 1.9 0 0 0-3.6 1l1.6 9.3V35.5z" fill="$G"/><path class="hx-star" d="M22 4.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="$G"/><path class="hx-ln" d="M15 7.5l1.2 1.8M29 7.5l-1.2 1.8" stroke-width="1.5" stroke-linecap="round"/>`,
    challenge: `<circle cx="22" cy="19" r="11.5" fill="$G"/><path d="M22 11.8l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z" fill="#fff" fill-opacity=".92"/><path class="hx-ln" d="M15.5 28.5l-3 9 4.6-1.6 2.6 4 2.6-8.8M28.5 28.5l3 9-4.6-1.6-2.6 4-2.6-8.8" fill="none" stroke-width="1.7" stroke-linejoin="round"/>`,
    suhoor: `<path d="M24.5 6.5a10 10 0 1 0 8.2 15.6 8.2 8.2 0 0 1-8.2-15.6z" fill="$G"/><path class="hx-star" d="M34 7.5l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="$G"/><path d="M14 27.5h16l-1.6 7.4a2 2 0 0 1-2 1.6h-8.8a2 2 0 0 1-2-1.6z" fill="$G"/><path class="hx-ln" d="M30 29.2h2.2a2.3 2.3 0 0 1 0 4.6H29" fill="none" stroke-width="1.7"/><path d="M17.5 30.5h9" stroke="#fff" stroke-opacity=".7" stroke-width="1.3" stroke-linecap="round"/>`,
    iftar: `<path d="M10.5 26.5a11.5 11.5 0 0 1 23 0z" fill="$G"/><path class="hx-ln" d="M6 26.5h32M22 8.5v3.5M11 12.6l2.4 2.4M33 12.6l-2.4 2.4" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="17" cy="33" rx="3.6" ry="2.6" fill="$G"/><ellipse cx="25.5" cy="33.4" rx="3.6" ry="2.6" fill="$G"/><path d="M15.2 32.2c.9-.6 2.1-.7 3-.3M23.7 32.6c.9-.6 2.1-.7 3-.3" stroke="#fff" stroke-opacity=".7" stroke-width="1" stroke-linecap="round" fill="none"/>`,
    nights: `<path class="hx-ln" d="M22 3v4" stroke-width="1.6"/><path d="M18.5 7h7l-1 2.5h-5z" fill="$G"/><path d="M14.5 10h15l2.6 5c1 8 0 15-2.6 20h-15c-2.6-5-3.6-12-2.6-20z" fill="$G"/><path d="M22 14c2.6 3.2 4 7 4 11s-1.7 6.8-4 6.8-4-2.8-4-6.8 1.4-7.8 4-11z" fill="#fff6dc"/><path d="M13 35h18l-2.6 4h-12.8z" fill="$G"/><path class="hx-star" d="M36 9l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="$G"/>`,
    podcast: `<rect x="16" y="6" width="12" height="20" rx="6" fill="$G"/><path d="M19.5 12h5M19.5 16h5" stroke="#fff" stroke-opacity=".75" stroke-width="1.4" stroke-linecap="round"/><path class="hx-ln" d="M11.5 20.5a10.5 10.5 0 0 0 21 0M22 31v6M16.5 37.5h11" fill="none" stroke-width="1.9" stroke-linecap="round"/><path class="hx-ln" d="M6.5 15.5c-1.4 3-1.4 6 0 9M37.5 15.5c1.4 3 1.4 6 0 9" fill="none" stroke-width="1.5" stroke-linecap="round" opacity=".6"/>`,
    harvest: `<path class="hx-ln" d="M22 38V15" stroke-width="2" stroke-linecap="round"/><path d="M22 15c-1.8-3.4-1.8-6.6 0-9.5 1.8 2.9 1.8 6.1 0 9.5zM22 22c-3.8-.2-6.4-2.2-7.6-5.6 3.6-.1 6.2 1.8 7.6 5.6zM22 22c3.8-.2 6.4-2.2 7.6-5.6-3.6-.1-6.2 1.8-7.6 5.6zM22 29.5c-3.8-.2-6.4-2.2-7.6-5.6 3.6-.1 6.2 1.8 7.6 5.6zM22 29.5c3.8-.2 6.4-2.2 7.6-5.6-3.6-.1-6.2 1.8-7.6 5.6z" fill="$G"/><path class="hx-ln" d="M9 38.5h26" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>`,
    eid: `<path d="M20 7.5a12.5 12.5 0 1 0 12 17.2 10 10 0 0 1-12-17.2z" fill="$G"/><path d="M11 18.2a9 9 0 0 1 4.2-6" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="1.4" stroke-linecap="round"/><path class="hx-star" d="M30 8l1.1 2.5 2.6.4-1.9 1.8.5 2.6-2.3-1.3-2.3 1.3.5-2.6-1.9-1.8 2.6-.4z" fill="$G"/><path class="hx-star" d="M36 18l.7 1.5 1.5.7-1.5.7-.7 1.5-.7-1.5-1.5-.7 1.5-.7z" fill="$G"/><path class="hx-ln" d="M10 37l3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3" fill="none" stroke-width="1.6" stroke-linejoin="round" opacity=".75"/>`
  };
  function art(k, locked) {
    const body = RJ_ART[k] || RJ_ART.nights;
    const html = typeof hxArt === 'function' ? hxArt('rj-art' + (locked ? ' lk' : ''), body) : `<span class="rj-ic">${I.star}</span>`;
    return locked ? html.replace(/<\/svg>/, `</svg><i class="rj-lockb">${I.lock}</i>`) : html;
  }

  async function mapPage() {
    refresh();
    const cur = stageOf(), L = stageList(), today = st.phase === 'live' ? st.day : 0;
    const total = st.days;
    // hero text
    const kick = st.phase === 'prep' ? T('الاستعداد لرمضان') : today ? `${T('اليوم')} ${A(today)} ${T('من')} ${A(total)} · ${L[cur].title}` : st.phase === 'eid' ? T('عيدكم مبارك') : L[cur].title;
    const sub = st.phase === 'prep' ? `${T('يبدأ الشهر بعد')} ${A(countdown(st.untilStart)[0] + 1)} ${T('أيام')} ${T('بإذن الله')}`
      : today ? `${T('محطة اليوم')}: <b>${H(quickTitle(today) || `${T('اليوم')} ${A(today)}`)}</b> — ${T('آية، وحديث، وحلقة الليلة')}` : T('تقبّل الله منّا ومنكم');
    const cta = today ? [`RJ.day(${today})`, done(today, 'complete') ? T('محطة اليوم') : dayRatio(today) ? T('أكمل محطة اليوم') : T('ابدأ محطة اليوم')]
      : st.phase === 'prep' ? ['RJ.prep()', T('ابدأ استعداداتك')] : st.phase === 'eid' ? ["RJ.x('eid')", T('بطاقة العيد')] : ["RJ.x('harvest')", T('حصاد رمضان')];
    let dots = '';
    if (today) { const s = L[cur]; for (let n = s.from; n <= s.to; n++) dots += `<i class="${n === today ? 'now' : n < today ? 'on' : ''}"></i>` }
    const hero = `<section class="rj-v1">${caravan(tod() === 'night' ? 'night' : 'sunset')}
      <div class="rj-v1-nav"><button class="rj-rb" onclick="home()" aria-label="${T('رجوع')}">${I.back}</button><button class="rj-rb" onclick="RJ.settings()" aria-label="${T('إعدادات الرحلة')}">${I.sun}</button></div>
      <div class="rj-v1-t"><span class="rj-v1-kick">${kick}</span><h2>${T('رحلتك مع رمضان')}</h2><p>${sub}</p>
      <button class="rj-v1-cta" onclick="${cta[0]}"><span>${cta[1]}</span><span class="o">${I.back}</span></button>${dots ? `<div class="rj-v1-dots" aria-hidden="true">${dots}</div>` : ''}</div></section>`;
    // the road: preparation, the days, the Eid — one long trail you can swipe
    const stops = [{ k: 'prep', label: T('استعداداتي'), icon: 'check' }, { k: 'goals', label: T('أهدافي'), icon: 'target' }]
      .concat(Array.from({ length: total }, (_, i) => ({ k: 'day', n: i + 1 }))).concat([{ k: 'eid', label: T('العيد'), icon: 'star' }, { k: 'harvest', label: T('حصادي'), icon: 'leaf' }]);
    const GAP = 78, W = stops.length * GAP + 40, Y = i => 64 + 22 * Math.sin(i * .95);
    const X = i => W - 20 - GAP / 2 - i * GAP;
    let d = `M${W} ${Y(-.5)}`; stops.forEach((_, i) => { const x = X(i), y = Y(i), px = X(i - 1), py = Y(i - 1); d += i ? ` C${px - GAP / 2} ${py} ${x + GAP / 2} ${y} ${x} ${y}` : ` L${x} ${y}` }); d += ` L0 ${Y(stops.length)}`;
    const marks = { 1: L[1].title, 11: L[2].title, 21: L[3].title };
    let lastOpen = -1;
    const nodes = stops.map((nd, i) => {
      const open = nodeOpen(nd), isToday = nd.k === 'day' && nd.n === today, fin = nd.k === 'day' ? done(nd.n, 'complete') || dayRatio(nd.n) >= .99 : false;
      if (open) lastOpen = i;
      const lbl = nd.k !== 'day' ? nd.label : isToday ? T('اليوم') : fin ? `${T('تمّت')} ✓` : nd.n === today + 1 && today ? T('غدًا') : open ? `${T('اليوم')} ${A(nd.n)}` : '';
      const act = nd.k === 'day' ? `RJ.day(${nd.n})` : nd.k === 'harvest' ? "RJ.x('harvest')" : `RJ.node('${nd.k}')`;
      return `<button class="rj-st${open ? '' : ' lock'}${isToday ? ' now' : ''}${fin ? ' fin' : ''}" style="left:${X(i)}px;top:${Y(i)}px" onclick="${act}" aria-label="${H(nd.k === 'day' ? `${T('اليوم')} ${A(nd.n)}` : nd.label)}${open ? '' : ' — ' + T('مقفلة')}">
        ${nd.k === 'day' && marks[nd.n] ? `<em>${H(marks[nd.n])}</em>` : ''}<span class="o">${nd.k === 'day' ? A(nd.n) : I[open ? nd.icon : 'lock']}</span>${lbl ? `<small>${lbl}</small>` : ''}</button>`;
    }).join('');
    const litTo = lastOpen < 0 ? 0 : (W - X(lastOpen)) / W;
    const road = `<div class="rj-sec"><b>${T('طريقك')}</b><small>${T('المرحلة')} ${A(cur + 1)} ${T('من')} ${A(5)}</small></div>
      <div class="rj-road" dir="rtl"><div class="rj-road-in" style="width:${W}px"><svg viewBox="0 0 ${W} 150" width="${W}" height="150" aria-hidden="true"><path class="wide" d="${d}"/><path class="dash" d="${d}"/><path class="lit" d="${d}" pathLength="1" style="stroke-dasharray:${litTo.toFixed(3)} 1"/></svg>${nodes}</div></div>`;
    // tonight's episodes: covers only
    const eps = [];
    if (st.phase !== 'prep') {
      const last = today || total;
      for (let n = last; n >= Math.max(1, last - 6); n--) { const e = await episode(n).catch(() => null); eps.push(`<button class="rj-epc" onclick="RJ.ep(${n})"><span class="cv" style="--h:${(n * 23) % 60}"><span class="pl">${I.play}</span><b>${A(n)}</b></span><small>${H(e?.title || `${T('الليلة')} ${A(n)}`)}<span>${n === today ? T('الليلة') : savedPos(n) ? T('تابع الاستماع') : e?.duration ? dur(e.duration) : ''}</span></small></button>`) }
      if (today && today < total) eps.push(`<button class="rj-epc lk" onclick="RJ.ep(${today + 1})" aria-disabled="true"><span class="cv" style="--h:${((today + 1) * 23) % 60}"><b>${A(today + 1)}</b></span><small>${T('تُفتح غدًا')}</small></button>`);
    }
    const pod = eps.length ? `<div class="rj-sec"><b>${T('ثلاثون ليلة من نور')}</b><button onclick="RJ.podcast()">${T('الكل')} ›</button></div><div class="rj-eps-row" dir="rtl">${eps.join('')}</div>` : '';
    const comp = `<div class="rj-sec"><b>${T('رفقاء رحلتك')}</b></div><div class="rj-comp" role="navigation" aria-label="${T('أقسام الرحلة')}">${EXTRAS.map(([k, t, i]) => { const o = extraOpen(k); return `<button class="${o ? '' : 'locked'}" onclick="RJ.x('${k}')"${o ? '' : ' aria-disabled="true"'}>${art(k, !o)}<span>${T(t)}</span></button>` }).join('')}</div>`;
    const ayah = `<div class="rj-ayah-band"><p lang="ar" translate="no">﴿شَهۡرُ رَمَضَانَ ٱلَّذِيٓ أُنزِلَ فِيهِ ٱلۡقُرۡءَانُ﴾</p><small>${T('البقرة')} ${A(185)}</small></div>`;
    page('ramadan', mapPage, `${hero}<div class="rj-v1-body">${previewBar()}${road}${ayah}${pod}${comp}
      <p class="rj-foot">${T('تقدّمك وملاحظاتك محفوظة على جهازك فقط، دون حساب أو مقارنة بأحد.')}</p></div>`, root => {
      root.style.setProperty('--rj-pt', (parseFloat(getComputedStyle(app).paddingTop) || 0) + 'px');
      const sc = root.querySelector('.rj-road'), target = root.querySelector('.rj-st.now') || [...root.querySelectorAll('.rj-st:not(.lock)')].pop();
      if (sc && target) { const x = parseFloat(target.style.left); sc.scrollLeft = x - W + sc.clientWidth / 2 }
      bindParallax(root);
    });
  }
  function litPart(s, nodes) { if (!s.from) return st.phase === 'prep' ? .5 : 1; const k = nodes.filter(nd => nodeOpen(nd)).length; return Math.max(0, (k - 1) / Math.max(1, nodes.length - 1)) }
  function progressStrip() {
    const p = prog(), opened = st.phase === 'live' ? st.day : ['eid', 'after', 'closed'].includes(st.phase) ? st.days : 0;
    if (!opened) return '';
    let stations = 0, steps = 0;
    for (let n = 1; n <= opened; n++) { const c = STEPS.filter(s => p[n]?.[s]).length; steps += c; if (c) stations++ }
    const notes = Object.values(p).filter(x => x?.noteText).length;
    return `<div class="rj-strip" role="group" aria-label="تقدّمك"><div><b>${A(stations)}</b><small>محطة زرتها</small></div><div><b>${A(steps)}</b><small>خطوة خير</small></div><div><b>${A(notes)}</b><small>تأمّل كتبته</small></div></div>`;
  }
  function bindParallax(root) {
    if (!motion() || lite()) return;
    const hero = root.querySelector('.rj-v1'); if (!hero) return;
    const layers = [...hero.querySelectorAll('.rj-px')], text = hero.querySelector('.rj-v1-t');
    let raf = 0;
    const on = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; if (!hero.isConnected) { removeEventListener('scroll', on); return } const y = Math.min(500, scrollY); layers.forEach(l => { l.style.transform = `translate(0,${(y * +l.dataset.k).toFixed(1)}px)` }); if (text) text.style.opacity = Math.max(0, 1 - y / 380).toFixed(3) }) };
    addEventListener('scroll', on, { passive: true });
  }


  /* ---------- extras grid ---------- */
  const EXTRAS = [
    ['khatma', 'ختمتي', 'book'], ['giving', 'عطائي', 'gift'], ['prep', 'استعداداتي', 'check'], ['journal', 'يومياتي', 'pen'],
    ['duas', 'أدعيتي', 'hands'], ['challenge', 'تحدي الخير', 'star'], ['suhoor', 'رفيق السحور', 'moon'], ['iftar', 'قبل الإفطار', 'sun'],
    ['nights', 'ليالي العشر', 'star'], ['podcast', 'ثلاثون ليلة من نور', 'mic'], ['harvest', 'حصادي', 'leaf'], ['eid', 'بطاقة العيد', 'gift']
  ];
  function extraOpen(k) {
    if (k === 'nights') return st.phase === 'live' ? st.day >= 21 : ['eid', 'after', 'closed'].includes(st.phase);
    if (k === 'eid') return ['eid', 'after', 'closed'].includes(st.phase) || (st.phase === 'live' && st.day >= st.days - 1);
    if (['suhoor', 'iftar', 'challenge', 'harvest', 'podcast'].includes(k)) return st.phase !== 'prep' && st.phase !== 'soon';
    return true;
  }
  function extrasMarkup() {
    return `<div class="rj-extras" role="navigation" aria-label="أقسام الرحلة">${EXTRAS.map(([k, t, i]) => { const o = extraOpen(k); return `<button class="${o ? '' : 'locked'}" onclick="RJ.x('${k}')"${o ? '' : ' aria-disabled="true"'}>${ic(o ? i : 'lock')}<span>${t}</span></button>` }).join('')}</div>`;
  }

  /* ---------- the daily station ---------- */
  async function dayPage(n) {
    refresh();
    if (!E.dayOpen(st, n)) { hap(1); notice(st.phase === 'live' && n === st.day + 1 ? T('تُفتح هذه المحطة غدًا بإذن الله') : `${T('تُفتح في اليوم')} ${A(n)} ${T('من رمضان')}`); return }
    hap(0);
    const L = stageList(), si = n <= 10 ? 1 : n <= 20 ? 2 : 3, t = tod();
    page('ramadan-day', () => dayPage(n), `${sceneHead({ sky: t === 'night' ? 'night' : t === 'dawn' ? 'dawn' : 'sunset', kick: `${T('محطة اليوم')} ${A(n)} · ${L[si].title}`, title: '…', hcls: 'rj-skel rj-day-h' })}<div class="rj-v1-body in">${previewBar()}<div class="rj-flow" aria-busy="true"><p class="rj-wait">جارٍ تجهيز محطة اليوم…</p></div></div>`, afterHead);
    const c = await dayContent(n);
    if (view !== 'ramadan-day') return;
    const root = app.querySelector('.rj-flow'), h2 = app.querySelector('.rj-day-h');
    h2.classList.remove('rj-skel');
    if (!c) { h2.textContent = `${T('اليوم')} ${A(n)}`; root.removeAttribute('aria-busy'); root.innerHTML = `<div class="rj-empty">${ic('moon')}<b>محتوى هذه المحطة لم يُنشر بعد</b><p>سيصلك تنبيه حين يجهز، وتبقى المحطة مفتوحة لك بعدها.</p></div>`; return }
    h2.textContent = c.title || '';
    const p = prog()[n] || {};
    const step = (k, icon, title, body, actLabel) => `<section class="rj-step${p[k] ? ' did' : ''}" data-step="${k}"><div class="rj-sh">${ic(icon)}<h3>${title}</h3><button class="rj-tick" onclick="RJ.tick(${n},'${k}',this)" aria-pressed="${!!p[k]}" aria-label="${actLabel || 'تمّ'}">${I.check}</button></div>${body}</section>`;
    const sec = [];
    if (c.message) sec.push(`<p class="rj-msg">${H(c.message)}</p>`);
    if (c.ayah) { const [cc, vv] = String(c.ayah.key || '').split(':').map(Number); sec.push(step('ayah', 'book', 'آية اليوم', `<p class="rj-ayah" lang="ar" dir="rtl" translate="no">﴿${H(c.ayah.text)}﴾<small>${H(c.ayah.ref || '')}</small></p>${c.ayah.tafsir ? `<details class="rj-tafsir"><summary>التفسير</summary><p>${H(c.ayah.tafsir)}</p>${c.ayah.source ? `<small>${H(c.ayah.source)}</small>` : ''}</details>` : ''}${cc ? `<button class="rj-link" onclick="read(${cc},${vv})">اقرأها في المصحف</button>` : ''}`)) }
    if (c.hadith) sec.push(step('hadith', 'quote', 'حديث اليوم', `<blockquote class="rj-hadith" lang="ar">${H(c.hadith.text)}<cite>${H(c.hadith.source || '')}</cite></blockquote>`));
    if (c.story) { const s = await story(c.story); if (s) sec.push(step('story', 'leaf', 'قصة اليوم', `<button class="rj-wide" onclick="RJ.story('${H(typeof c.story === 'string' ? c.story : s.id)}',${n})">${ic('play')}<span><b>${H(s.title)}</b><small>${A(s.scenes?.length || 0)} ${T('مشاهد')}${storyPos(s.id) ? ' · ' + T('تابع من حيث توقفت') : ''}</small></span></button>`)) }
    if (c.episode || c.episodeData) { const e = await episode(n); if (e) sec.push(step('podcast', 'mic', 'حلقة الليلة', `<button class="rj-wide" onclick="RJ.ep(${n})">${cover(n, 'sm')}<span><b>${H(e.title)}</b><small>${H(e.sub || '')}</small></span></button>`)) }
    if (c.dua) sec.push(step('dua', 'hands', 'دعاء اليوم', `<p class="rj-dua" lang="ar" dir="rtl">${H(c.dua.text)}${c.dua.source ? `<small>${H(c.dua.source)}</small>` : ''}</p><div class="rj-row"><button onclick="RJ.copy(this)" data-t="${H(c.dua.text)}">${I.copy}<span>نسخ</span></button><button onclick="RJ.share(this)" data-t="${H(c.dua.text)}">${I.share}<span>مشاركة</span></button><button onclick="RJ.addDua(this)" data-t="${H(c.dua.text)}">${I.plus}<span>إلى أدعيتي</span></button></div>`));
    if (c.deed) sec.push(step('deed', 'heart', 'عمل اليوم الصالح', `<p class="rj-deed">${H(c.deed)}</p>`, 'أنجزته'));
    if (c.question) { const q = c.question, ans = p.answer; sec.push(step('question', 'ask', 'سؤال اليوم', `<p class="rj-q">${H(q.q)}</p><div class="rj-opts" role="radiogroup">${q.options.map((o, i) => `<button role="radio" aria-checked="${ans === i}" class="${ans == null ? '' : i === q.answer ? 'right' : ans === i ? 'wrong' : ''}" onclick="RJ.answer(${n},${i},this)"${ans == null ? '' : ' disabled'}>${H(o)}</button>`).join('')}</div><p class="rj-why"${ans == null ? ' hidden' : ''}>${H(q.note || '')}</p>`)) }
    if (c.ward) sec.push(step('ward', 'book', 'وِرد اليوم', `<p class="rj-ward">${H(c.ward.label || 'ورد اليوم')} · ${A(c.ward.pages || 20)} ${T('صفحة')}</p><button class="rj-link" onclick="RJ.ward(${n})">افتح الورد في المصحف</button>`, 'قرأته'));
    sec.push(step('note', 'pen', 'تأمّلي', `<textarea class="rj-note" rows="4" placeholder="${T('ماذا لمس قلبك اليوم؟ اكتب لنفسك…')}" aria-label="تأمّلي" oninput="RJ.note(${n},this)">${H(p.noteText || '')}</textarea><small class="rj-saved">تُحفظ على جهازك فقط</small>`, 'حفظت'));
    root.removeAttribute('aria-busy');
    root.innerHTML = sec.join('') + `<div class="rj-day-end">${ring(n)}<div class="rj-nav">${n > 1 ? `<button onclick="RJ.day(${n - 1})">${I.back}<span>اليوم ${A(n - 1)}</span></button>` : '<span></span>'}${n < st.days ? `<button class="${E.dayOpen(st, n + 1) ? '' : 'locked'}" onclick="RJ.day(${n + 1})"><span>اليوم ${A(n + 1)}</span>${E.dayOpen(st, n + 1) ? I.back : I.lock}</button>` : ''}</div></div>`;
    try { uiLocalize?.(root) } catch (e) {}
    if (motion() && !lite()) root.querySelectorAll('.rj-step').forEach((s, i) => s.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: i * 60, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
  }
  function ring(n) { const r = dayRatio(n), c = 2 * Math.PI * 26; return `<div class="rj-ring" role="img" aria-label="${A(Math.round(r * STEPS.length))} ${T('من')} ${A(STEPS.length)}"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" class="bg"/><circle cx="30" cy="30" r="26" class="fg" style="stroke-dasharray:${c};stroke-dashoffset:${c * (1 - r)}"/></svg><b>${A(Math.round(r * STEPS.length))}<small>/${A(STEPS.length)}</small></b></div><p class="rj-ring-t">${r >= .99 ? 'أتممت محطة اليوم، تقبّل الله منك' : 'خطوات اليوم — كل خطوة تُحسب لك'}</p>` }

  function tickStep(n, k, btn) {
    const on = !done(n, k); mark(n, k, on); hap(on ? 2 : 0);
    const s = btn.closest('.rj-step'); s?.classList.toggle('did', on); btn.setAttribute('aria-pressed', on);
    if (on && motion()) s?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.015)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    const e = app.querySelector('.rj-day-end'); if (e) { const tmp = document.createElement('div'); tmp.innerHTML = ring(n); e.querySelector('.rj-ring')?.replaceWith(tmp.children[0]); e.querySelector('.rj-ring-t')?.replaceWith(tmp.children[0]) }
  }
  function answer(n, i, btn) {
    const box = btn.closest('.rj-step'); const p = prog(); p[n] = p[n] || {}; p[n].answer = i; p[n].question = Date.now(); save('days', p);
    dayContent(n).then(c => {
      const q = c?.question; if (!q) return;
      box.querySelectorAll('.rj-opts button').forEach((b, k) => { b.disabled = true; b.classList.toggle('right', k === q.answer); b.classList.toggle('wrong', k === i && i !== q.answer); b.setAttribute('aria-checked', k === i) });
      hap(i === q.answer ? 2 : 1); box.querySelector('.rj-why').hidden = false; box.classList.add('did');
    });
  }
  let noteTimer = 0;
  function note(n, ta) { clearTimeout(noteTimer); noteTimer = setTimeout(() => { const p = prog(); p[n] = p[n] || {}; p[n].noteText = ta.value.slice(0, 4000); if (ta.value.trim()) p[n].note = p[n].note || Date.now(); else p[n].note = 0; save('days', p); ta.closest('.rj-step')?.classList.toggle('did', !!ta.value.trim()) }, 400) }
  function ward(n) {
    mark(n, 'ward');
    const g = load('goals', {}), k = Math.max(1, Math.min(3, +g.khatmas || 1)), per = Math.ceil(604 * k / st.days), start = Math.min(604, ((n - 1) * per) % 604 + 1);
    try { showPage(start) } catch (e) {}
  }

  /* ---------- covers and podcast ---------- */
  function cover(n, size = '') { const hue = (n * 11) % 40; return `<span class="rj-cover ${size}" style="--h:${hue};--m:${(n / 30).toFixed(2)}" aria-hidden="true"><i class="moonphase" style="--k:${Math.abs(15 - n) / 15}"></i><b>${A(n)}</b></span>` }
  function epOpen(n) { return st.preview || E.dayOpen(st, n) }
  async function podcastPage() {
    refresh();
    const t = tod();
    const rows = [];
    for (let n = 1; n <= st.days; n++) {
      const open = epOpen(n), e = open ? await episode(n) : null, dl = downloaded(n);
      rows.push(`<button class="rj-ep${open ? '' : ' locked'}${pod.state.id === 'ep' + n ? ' now' : ''}" onclick="RJ.ep(${n})"${open ? '' : ' aria-disabled="true"'}>${cover(n)}<span class="t"><b>${open && e ? H(e.title) : `${T('الليلة')} ${A(n)}`}</b><small>${open ? (e ? `${dur(e.duration)}${dl ? ' · ' + T('محفوظة') : ''}${savedPos(n) ? ' · ' + T('تابع') : ''}` : T('لم تُنشر بعد')) : `${T('تُفتح ليلة')} ${A(n)}`}</small></span>${open ? I.play : I.lock}</button>`);
    }
    page('ramadan-podcast', podcastPage, `${sceneHead({ sky: 'night', kick: T('بودكاست الرحلة'), title: T('ثلاثون ليلة من نور'), sub: T('تُفتح كل ليلة حلقتها، وتبقى الحلقات السابقة معك.') })}<div class="rj-v1-body in">${previewBar()}<div class="rj-eps">${rows.join('')}</div></div>`, afterHead);
  }
  const dur = s => { s = Math.round(+s || 0); if (!s) return ''; const m = Math.floor(s / 60); return `${A(m)} ${T('دقيقة')}` };
  const savedPos = n => +localStorage.getItem(key('pos.' + n)) || 0;
  const fname = (n, url) => `ep-${st.hy}-${n}.${(String(url).split('.').pop() || 'mp3').replace(/[^a-z0-9]/g, '').slice(0, 4) || 'mp3'}`;
  let dlList = null;
  function downloaded(n) {
    try { if (!dlList) dlList = JSON.parse(window.AndroidReader?.seasonDownloads?.() || '{}').files || [] } catch (e) { dlList = [] }
    return dlList.some(f => f.startsWith(`ep-${st.hy}-${n}.`));
  }

  /* the player: native (screen off, lock screen) on Android, the web audio element elsewhere; silent preview of the
     transcript when an episode has no audio yet (test content) */
  const pod = {
    state: { id: '', status: 'stopped', pos: 0, dur: 0, speed: +localStorage.rjSpeed || 1, sleepAt: 0 }, el: null, sim: 0, ep: null, n: 0, sleepT: 0,
    native() { return typeof window.AndroidReader?.podcastPlay === 'function' },
    play(n, e) {
      this.ep = e; this.n = n;
      const pos = savedPos(n) * 1000, sp = this.state.speed;
      clearInterval(this.sim); this.sim = 0;
      if (!e.audio) { // no audio published yet: the transcript runs on its own so the screen can be reviewed
        Object.assign(this.state, { id: 'ep' + n, status: 'playing', pos, dur: (e.duration || 240) * 1000, silent: true });
        this.sim = setInterval(() => { if (this.state.status !== 'playing') return; this.state.pos += 250 * this.state.speed; if (this.state.pos >= this.state.dur) { this.state.pos = this.state.dur; this.state.status = 'ended'; clearInterval(this.sim) } this.update() }, 250);
        this.update(); return;
      }
      this.state.silent = false;
      if (this.native()) { const f = downloaded(n) ? fname(n, e.audio) : ''; AndroidReader.podcastPlay('ep' + n, e.audio, f, e.title, T('رحلتك مع رمضان'), pos, sp); Object.assign(this.state, { id: 'ep' + n, status: 'loading', pos }); this.update(); return }
      this.el?.pause(); const a = this.el = new Audio(e.audio); a.preload = 'auto'; a.playbackRate = sp;
      a.addEventListener('loadedmetadata', () => { if (pos) a.currentTime = pos / 1000 });
      a.ontimeupdate = () => { this.state.pos = a.currentTime * 1000; this.state.dur = (a.duration || 0) * 1000; this.update() };
      a.onplaying = () => { this.state.status = 'playing'; this.update() }; a.onpause = () => { if (this.state.status !== 'ended') this.state.status = 'paused'; this.update() };
      a.onended = () => { this.state.status = 'ended'; this.update() }; a.onerror = () => { this.state.status = 'error'; this.update() };
      Object.assign(this.state, { id: 'ep' + n, status: 'loading', pos }); a.play().catch(() => { this.state.status = 'error'; this.update() }); this.update();
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: e.title, artist: T('رحلتك مع رمضان') }); navigator.mediaSession.setActionHandler('seekbackward', () => this.jump(-15)); navigator.mediaSession.setActionHandler('seekforward', () => this.jump(15)) } catch (x) {}
    },
    ctl(action, v) {
      if (this.state.silent) {
        if (action === 'pause') this.state.status = 'paused'; else if (action === 'resume') { if (this.state.status === 'ended') this.state.pos = 0; this.state.status = 'playing' }
        else if (action === 'seek') this.state.pos = Math.max(0, Math.min(this.state.dur, v)); else if (action === 'stop') { clearInterval(this.sim); this.state = Object.assign(this.state, { id: '', status: 'stopped' }) }
        this.update(); return;
      }
      if (this.native()) { AndroidReader.podcastControl(action, v || 0); return }
      const a = this.el; if (!a) return;
      if (action === 'pause') a.pause(); else if (action === 'resume') a.play().catch(() => {}); else if (action === 'seek') a.currentTime = v / 1000; else if (action === 'speed') a.playbackRate = v;
      else if (action === 'stop') { a.pause(); this.el = null; this.state.id = ''; this.state.status = 'stopped'; this.update() }
    },
    toggle() { const s = this.state.status; if (s === 'playing' || s === 'loading') this.ctl('pause'); else this.ctl('resume') },
    jump(sec) { this.ctl('seek', Math.max(0, this.state.pos + sec * 1000)); hap(0) },
    speed() { const L = [.75, 1, 1.25, 1.5, 2], i = (L.indexOf(this.state.speed) + 1) % L.length; this.state.speed = L[i]; localStorage.rjSpeed = L[i]; if (!this.state.silent) this.ctl('speed', L[i]); hap(0); this.update() },
    sleep(min) {
      clearTimeout(this.sleepT); this.state.sleepAt = 0;
      if (min === -1) this.state.sleepAt = -1; else if (min > 0) this.state.sleepAt = Date.now() + min * 60000;
      if (this.native() && !this.state.silent) AndroidReader.podcastControl('sleep', min === -1 ? 1 : min * 60000);
      else if (min > 0) this.sleepT = setTimeout(() => { this.state.sleepAt = 0; this.ctl('pause') }, min * 60000);
      this.update();
    },
    update() {
      const s = this.state;
      if (s.id && this.n && s.pos > 0) { const sec = s.status === 'ended' ? 0 : Math.floor(s.pos / 1000); try { localStorage.setItem(key('pos.' + this.n), String(sec)) } catch (e) {} if (s.status === 'ended') mark(this.n, 'podcast') }
      if (s.sleepAt === -1 && s.status === 'ended') s.sleepAt = 0;
      paintPlayer(); mini.sync();
    }
  };
  window.onNativePodcast = function (j) {
    if (!j) return;
    if (pod.state.silent && j.status === 'stopped') return;
    Object.assign(pod.state, { id: j.id || pod.state.id, status: j.status, pos: j.pos ?? pod.state.pos, dur: j.dur || pod.state.dur, sleepAt: j.sleepAt ?? pod.state.sleepAt });
    if (j.status === 'stopped' || j.status === 'error') { if (j.status === 'error') notice(T('تعذّر تشغيل الحلقة؛ تحقّق من الاتصال')); pod.state.id = j.status === 'error' ? pod.state.id : '' }
    pod.update();
  };
  window.onSeasonDownload = function (j) {
    if (!j) return;
    const b = app.querySelector('.rj-dl');
    if (j.state === 'progress' && b) { b.classList.add('busy'); b.style.setProperty('--p', j.size > 0 ? (j.got / j.size).toFixed(3) : .3); b.querySelector('span').textContent = j.size > 0 ? `${A(Math.round(j.got / j.size * 100))}%` : T('جارٍ الحفظ…') }
    if (j.state !== 'progress') { dlList = null; if (j.state === 'done') { hap(2); notice(T('حُفظت الحلقة للاستماع دون إنترنت')) } else if (j.state === 'error') notice(T('تعذّر حفظ الحلقة')); if (view === 'ramadan-episode') epPage(pod.viewN) }
  };

  async function epPage(n) {
    refresh();
    if (!epOpen(n)) { hap(1); notice(`${T('تُفتح هذه الحلقة ليلة')} ${A(n)}`); return }
    const e = await episode(n);
    if (!e) { notice(T('لم تُنشر هذه الحلقة بعد')); return }
    pod.viewN = n;
    const cues = e.transcript || [];
    const active = pod.state.id === 'ep' + n;
    page('ramadan-episode', () => epPage(n), `${head(`${T('الليلة')} ${A(n)}`, 'ثلاثون ليلة من نور', 'RJ.podcast()')}${previewBar()}
      <section class="rj-player" data-n="${n}">
        <div class="rj-art">${e.video && (!pod.native() || downloaded(n)) ? `<video class="rj-video" src="${pod.native() ? 'season-media/' + fname(n, e.video) : H(e.video)}" playsinline controls preload="metadata"${e.vtt ? '' : ''}>${e.vtt ? `<track kind="subtitles" src="${H(e.vtt)}" default>` : ''}</video>` : cover(n, 'xl')}</div>
        <h2>${H(e.title)}</h2><p class="sub">${H(e.sub || '')}</p>
        ${!e.audio ? '<p class="rj-silent">لا يوجد صوت لهذه الحلقة بعد — يعرض النص متزامنًا للمعاينة</p>' : ''}
        <div class="rj-seek"><input type="range" min="0" max="1000" value="0" aria-label="موضع التشغيل" oninput="RJ.seek(this.value)"><div><bdi class="cur">0:00</bdi><bdi class="tot">${e.duration ? clock(e.duration * 1000) : '--:--'}</bdi></div></div>
        <div class="rj-ctl"><button onclick="RJ.pod('speed')" class="spd" aria-label="سرعة التشغيل"><b>${A(pod.state.speed)}×</b></button><button onclick="RJ.pod('back')" aria-label="رجوع ١٥ ثانية">${I.r15}</button><button class="main" onclick="RJ.pod('toggle',${n})" aria-label="تشغيل">${I.play}</button><button onclick="RJ.pod('fwd')" aria-label="تقديم ١٥ ثانية">${I.f15}</button><button onclick="RJ.pod('sleepmenu')" class="slp" aria-label="مؤقت النوم">${I.sleep}</button></div>
        <div class="rj-sleep" hidden>${[[15, '١٥ د'], [30, '٣٠ د'], [45, '٤٥ د'], [-1, 'نهاية الحلقة'], [0, 'إيقاف المؤقت']].map(([m, l]) => `<button onclick="RJ.pod('sleep',${m})">${l}</button>`).join('')}</div>
        <div class="rj-row">${e.audio && pod.native() ? `<button class="rj-dl${downloaded(n) ? ' ok' : ''}" onclick="RJ.dl(${n})">${downloaded(n) ? I.check : I.down}<span>${downloaded(n) ? 'محفوظة · حذف' : 'حفظ للاستماع دون إنترنت'}</span></button>` : ''}</div>
      </section>
      ${cues.length ? `<section class="rj-trans" aria-label="نص الحلقة"><h3>نص الحلقة</h3><div class="rj-cues">${cues.map(([t, x], i) => `<button data-t="${t}" data-i="${i}" onclick="RJ.cue(${t})">${H(x)}</button>`).join('')}</div></section>` : ''}`, () => { if (!active && savedPos(n)) notice(T('ستتابع من حيث توقفت')); paintPlayer() });
    if (e.vttUrl && !cues.length) loadVtt(e.vttUrl);
  }
  const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}` };
  /* subtitles: WebVTT or SRT text → cues */
  function parseSubs(text) {
    const out = [], toS = t => { const m = /(?:(\d+):)?(\d+):(\d+)[.,](\d+)/.exec(t); return m ? (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000 : 0 };
    for (const block of String(text).replace(/\r/g, '').split(/\n\n+/)) { const lines = block.split('\n'), i = lines.findIndex(l => l.includes('-->')); if (i < 0) continue; out.push([toS(lines[i].split('-->')[0]), lines.slice(i + 1).join(' ').trim()]) }
    return out.filter(c => c[1]);
  }
  async function loadVtt(url) { const j = await E.fetchJson(url).catch(() => null); if (!j) return }
  let lastCue = -1;
  function paintPlayer() {
    const P = app.querySelector('.rj-player'); if (!P) return;
    const n = +P.dataset.n, s = pod.state, mine = s.id === 'ep' + n;
    const playing = mine && (s.status === 'playing' || s.status === 'loading');
    const main = P.querySelector('.rj-ctl .main'); if (main) { main.innerHTML = playing ? I.pause : I.play; main.classList.toggle('busy', mine && s.status === 'loading'); main.setAttribute('aria-label', playing ? 'إيقاف مؤقت' : 'تشغيل') }
    const pos = mine ? s.pos : savedPos(n) * 1000, total = mine && s.dur ? s.dur : (pod.ep?.duration || 0) * 1000;
    const r = P.querySelector('.rj-seek input'); if (r && total && document.activeElement !== r) r.value = Math.round(pos / total * 1000);
    const cur = P.querySelector('.rj-seek .cur'); if (cur) cur.textContent = clock(pos);
    if (total) { const tot = P.querySelector('.rj-seek .tot'); if (tot) tot.textContent = clock(total) }
    const spd = P.querySelector('.spd b'); if (spd) spd.textContent = `${A(s.speed)}×`;
    const slp = P.querySelector('.slp'); if (slp) slp.classList.toggle('on', !!s.sleepAt);
    const cues = [...app.querySelectorAll('.rj-cues button')];
    if (cues.length) {
      let k = -1; const sec = pos / 1000; for (let i = 0; i < cues.length; i++) if (+cues[i].dataset.t <= sec) k = i;
      if (k !== lastCue) { cues.forEach((c, i) => { c.classList.toggle('on', i === k); c.classList.toggle('past', i < k) }); if (k >= 0 && mine) { const box = app.querySelector('.rj-cues'); const c = cues[k]; box.scrollTo({ top: c.offsetTop - box.clientHeight / 2 + c.clientHeight / 2, behavior: motion() ? 'smooth' : 'auto' }) } lastCue = k }
    }
  }
  async function podAction(a, v) {
    if (a === 'toggle') { const n = v; if (pod.state.id === 'ep' + n) pod.toggle(); else { const e = await episode(n); if (e) { hap(0); pod.play(n, e) } } return }
    if (a === 'back') return pod.jump(-15); if (a === 'fwd') return pod.jump(15); if (a === 'speed') return pod.speed();
    if (a === 'sleepmenu') { const m = app.querySelector('.rj-sleep'); if (m) m.hidden = !m.hidden; return }
    if (a === 'sleep') { pod.sleep(v); const m = app.querySelector('.rj-sleep'); if (m) m.hidden = true; notice(v === 0 ? T('أُوقف مؤقت النوم') : v === -1 ? T('يتوقف التشغيل عند نهاية الحلقة') : `${T('يتوقف التشغيل بعد')} ${A(v)} ${T('دقيقة')}`) }
  }
  function seek(v) { const P = app.querySelector('.rj-player'); const n = +P?.dataset.n; if (pod.state.id !== 'ep' + n) return; const total = pod.state.dur || (pod.ep?.duration || 0) * 1000; pod.ctl('seek', total * v / 1000) }
  async function cue(t) { const n = pod.viewN; if (pod.state.id !== 'ep' + n) { const e = await episode(n); if (!e) return; localStorage.setItem(key('pos.' + n), String(t)); pod.play(n, e) } else pod.ctl('seek', t * 1000); hap(0) }
  async function dl(n) {
    const e = await episode(n); if (!e?.audio) return;
    const f = fname(n, e.audio);
    if (downloaded(n)) { AndroidReader.seasonDelete(f); dlList = null; epPage(n); return }
    AndroidReader.seasonDownload(f, e.audio);
  }

  /* the mini player: on every page of the journey while an episode is open */
  const mini = {
    el: null,
    sync() {
      const s = pod.state, show = !!s.id && s.status !== 'stopped' && typeof view === 'string' && view.startsWith('ramadan') && view !== 'ramadan-episode';
      if (!show) { this.el?.remove(); this.el = null; document.body.classList.remove('rj-has-mini'); return }
      if (!this.el) { this.el = document.createElement('div'); this.el.className = 'rj-mini'; this.el.setAttribute('role', 'region'); this.el.setAttribute('aria-label', T('المشغّل')); document.body.append(this.el) }
      document.body.classList.add('rj-has-mini');
      const n = +s.id.slice(2), playing = s.status === 'playing' || s.status === 'loading', r = s.dur ? s.pos / s.dur : 0;
      this.el.style.setProperty('--p', r.toFixed(3));
      this.el.innerHTML = `<button class="open" onclick="RJ.ep(${n})">${cover(n, 'sm')}<span><b>${H(pod.ep?.title || '')}</b><small>${clock(s.pos)}</small></span></button><button onclick="RJ.pod('back')" aria-label="رجوع ١٥ ثانية">${I.r15}</button><button class="pp" onclick="RJ.pod('toggle',${n})" aria-label="${playing ? 'إيقاف مؤقت' : 'تشغيل'}">${playing ? I.pause : I.play}</button><button onclick="RJ.stopPod()" aria-label="إغلاق">${I.close}</button>`;
    }
  };
  const prevEnter = enterSection;
  enterSection = function (...a) { const r = prevEnter.apply(this, a); setTimeout(() => mini.sync(), 0); return r };

  /* ---------- stories ---------- */
  const storyPos = id => +localStorage.getItem(key('story.' + id)) || 0;
  async function storyPage(id, n, at) {
    refresh();
    const s = await story(id); if (!s) { notice(T('لم تُنشر هذه القصة بعد')); return }
    const total = s.scenes.length, i = Math.max(0, Math.min(at ?? storyPos(id), total));
    const finished = i >= total;
    const sc = finished ? null : s.scenes[i];
    const env = { night: 'lanterns', dawn: 'dunes', day: 'oasis', sunset: 'valley' };
    const body = finished ? storyEnd(s, n) : `<div class="rj-st-text" aria-live="polite"><p>${H(sc.text)}</p></div>
      ${sc.object ? `<button class="rj-obj k-${H(sc.object.kind)}" onclick="RJ.touch(this)" aria-label="${H(sc.object.prompt || '')}">${objectSvg(sc.object.kind)}<small>${H(sc.object.prompt || '')}</small></button>` : ''}`;
    page('ramadan-story', () => storyPage(id, n), `${head(H(s.title), `${T('المشهد')} ${A(Math.min(i + 1, total))} ${T('من')} ${A(total)}`, n ? `RJ.day(${n})` : 'RJ.map()')}${previewBar()}
      <section class="rj-story${finished ? ' end' : ''}">${scene(env[sc?.bg] || 'dunes', sc?.bg || 'sunset', { cls: 'full' })}
        <div class="rj-st-dots">${s.scenes.map((_, k) => `<i class="${k < i ? 'past' : k === i ? 'on' : ''}"></i>`).join('')}</div>
        ${body}
        ${finished ? '' : `<div class="rj-st-nav"><button onclick="RJ.story('${H(id)}',${n || 0},${i - 1})"${i ? '' : ' disabled'} aria-label="السابق">${I.back}</button>${sc.audio ? `<button class="aud" onclick="RJ.narrate('${H(id)}',${i})">${I.mic}<span>استمع</span></button>` : ''}<button class="next" onclick="RJ.story('${H(id)}',${n || 0},${i + 1})"><span>${i + 1 < total ? 'التالي' : 'الختام'}</span>${I.back}</button></div>`}
      </section>`, root => {
      try { localStorage.setItem(key('story.' + id), String(i)) } catch (e) {}
      if (finished && n) mark(n, 'story');
      if (motion() && !lite()) root.querySelector('.rj-st-text,.rj-st-end')?.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
      bindStorySwipe(root, id, n, i, total);
    });
  }
  function storyEnd(s, n) {
    const q = (s.questions || []).map((x, qi) => `<div class="rj-st-q"><p>${H(x.q)}</p><div class="rj-opts">${x.options.map((o, k) => `<button onclick="RJ.sq(this,${k},${x.answer})">${H(o)}</button>`).join('')}</div><p class="rj-why" hidden>${H(x.why || '')}</p></div>`).join('');
    return `<div class="rj-st-end"><span class="rj-kick">تمّت القصة</span>${q ? `<h3>أسئلة بعد القصة</h3>${q}` : ''}${(s.sources || []).length ? `<h3>المصادر</h3><ul class="rj-src">${s.sources.map(x => `<li>${H(x)}</li>`).join('')}</ul>` : ''}<div class="rj-row"><button onclick="RJ.story('${H(s.id)}',${n || 0},0)">${I.r15}<span>من البداية</span></button>${n ? `<button class="go" onclick="RJ.day(${n})"><span>عودة إلى المحطة</span></button>` : ''}</div></div>`;
  }
  function bindStorySwipe(root, id, n, i, total) {
    const el = root.querySelector('.rj-story'); if (!el || i >= total) return;
    let x0 = null;
    el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX }, { passive: true });
    el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) { const rtl = document.dir !== 'ltr'; const next = (dx > 0) === rtl; if (next) storyPage(id, n, i + 1); else if (i) storyPage(id, n, i - 1) } }, { passive: true });
  }
  function objectSvg(k) {
    if (k === 'lantern') return `<span class="rj-o">${LANTERN}</span>`;
    if (k === 'star') return `<span class="rj-o">${I.star}</span>`;
    if (k === 'palm') return `<span class="rj-o">${PALM(0, 1)}</span>`;
    if (k === 'door') return '<span class="rj-o"><svg viewBox="0 0 40 60"><path d="M4 58V22C4 10 12 3 20 3s16 7 16 19v36z" fill="url(#rjG)"/><path class="glow" d="M9 58V23c0-8 5-14 11-14s11 6 11 14v35z" fill="#fff2cc"/></svg></span>';
    return `<span class="rj-o">${I.star}</span>`;
  }
  function touch(btn) { btn.classList.add('lit'); hap(2); if (motion()) btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'cubic-bezier(.3,1.6,.5,1)' }) }
  function sq(btn, k, right) { const box = btn.closest('.rj-st-q'); box.querySelectorAll('button').forEach((b, i) => { b.disabled = true; b.classList.toggle('right', i === right); b.classList.toggle('wrong', i === k && k !== right) }); box.querySelector('.rj-why').hidden = false; hap(k === right ? 2 : 1) }
  async function narrate(id, i) { const s = await story(id); const a = s?.scenes[i]?.audio; if (!a) return; if (pod.native()) AndroidReader.podcastPlay('st-' + id + '-' + i, a, '', s.title, T('قصة'), 0, 1); else new Audio(a).play().catch(() => {}) }

  /* ---------- preparations and goals ---------- */
  const PREP = ['نيّة صادقة لاستقبال الشهر', 'التوبة وتجديد العهد مع الله', 'قضاء ما فات من صيام', 'ترتيب وقتٍ يومي للقرآن', 'خطة للصدقة والعطاء', 'صلة رحمٍ مؤجلة', 'تخفيف الانشغال بالهاتف', 'تهيئة البيت والأسرة للشهر'];
  function prepPage() {
    refresh(); if (!E.isOpen(st)) { lockedSheet(); return }
    const done = load('prep', {}), custom = load('prepCustom', []), all = PREP.concat(custom);
    const c = all.filter(x => done[x]).length;
    page('ramadan-prep', prepPage, `${sceneHead({ sky: 'dawn', kick: T('استعداداتي'), big: `${A(c)}<small> / ${A(all.length)}</small>`, title: c >= all.length ? T('اكتملت استعداداتك، بلّغك الله رمضان') : T('أضئ فانوسًا مع كل خطوة'), sub: T('خطوات قبل الشهر، بالترتيب الذي يناسبك') })}<div class="rj-v1-body in">${previewBar()}
      <ul class="rj-lanterns">${all.map((x, i) => `<li><button class="${done[x] ? 'on' : ''}" onclick="RJ.prepTick(${i},this)" aria-pressed="${!!done[x]}"><span class="ln">${LANTERN}</span><span>${H(x)}</span></button></li>`).join('')}</ul>
      <form class="rj-add" onsubmit="RJ.prepAdd(event)"><input maxlength="80" placeholder="${T('أضف استعدادًا خاصًا بك…')}" aria-label="استعداد جديد"><button aria-label="إضافة">${I.plus}</button></form>
      <button class="rj-link big" onclick="RJ.node('goals')">أهدافي لرمضان ${I.back}</button></div>`, afterHead);
  }
  function prepTick(i, btn) {
    const done = load('prep', {}), all = PREP.concat(load('prepCustom', [])), x = all[i]; done[x] = !done[x]; save('prep', done); hap(done[x] ? 2 : 0);
    if (!btn) return prepPage();
    btn.classList.toggle('on', !!done[x]); btn.setAttribute('aria-pressed', !!done[x]);
    if (done[x] && motion()) btn.querySelector('.ln')?.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.25) rotate(-6deg)', filter: 'brightness(1.4)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 560, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    const c = all.filter(y => done[y]).length, big = app.querySelector('.rj-v1-big'); if (big) big.innerHTML = `${A(c)}<small> / ${A(all.length)}</small>`;
    const h = app.querySelector('.rj-v1-t h2'); if (h) h.textContent = c >= all.length ? T('اكتملت استعداداتك، بلّغك الله رمضان') : T('أضئ فانوسًا مع كل خطوة');
  }
  function prepAdd(ev) { ev.preventDefault(); const v = ev.target.querySelector('input').value.trim(); if (!v) return; const c = load('prepCustom', []); c.push(v.slice(0, 80)); save('prepCustom', c); prepPage() }
  function goalsPage() {
    refresh(); if (!E.isOpen(st)) { lockedSheet(); return }
    const g = load('goals', {}), k = +g.khatmas || 1, per = Math.ceil(604 * k / st.days);
    page('ramadan-goals', goalsPage, `${sceneHead({ sky: 'dawn', kick: T('أهدافي'), title: T('ماذا تريد من رمضان هذا العام؟'), sub: T('أهداف تخصّك وحدك، تعدّلها متى شئت') })}<div class="rj-v1-body in">${previewBar()}
      <section class="rj-goal"><h3>${ic('book')}ختمات القرآن</h3><div class="rj-seg">${[1, 2, 3].map(x => `<button class="${k === x ? 'on' : ''}" onclick="RJ.goal('khatmas',${x})">${A(x)}</button>`).join('')}</div><p>${T('وردك اليومي:')} <b>${A(per)}</b> ${T('صفحة')} · ${A(Math.round(per / 4))} ${T('صفحات بعد كل صلاة تقريبًا')}</p></section>
      <section class="rj-goal"><h3>${ic('gift')}العطاء</h3><textarea rows="2" maxlength="300" placeholder="${T('مثال: صدقة يومية ولو قليلة')}" oninput="RJ.goal('giving',this.value)">${H(g.giving || '')}</textarea></section>
      <section class="rj-goal"><h3>${ic('target')}أهداف شخصية</h3><textarea rows="4" maxlength="800" placeholder="${T('عادة أتركها، خُلق أكتسبه، دعاء أُلحّ به…')}" oninput="RJ.goal('personal',this.value)">${H(g.personal || '')}</textarea></section>
      <p class="rj-foot">لا تُرسل أهدافك إلى أي مكان.</p></div>`, afterHead);
  }
  let goalT = 0;
  function goal(k, v) { const g = load('goals', {}); g[k] = v; if (k === 'khatmas') { save('goals', g); hap(0); goalsPage(); return } clearTimeout(goalT); goalT = setTimeout(() => save('goals', g), 300) }

  /* ---------- companions ---------- */
  function xPage(k) {
    refresh();
    if (!E.isOpen(st) && k !== 'prep') { lockedSheet(); return }
    if (!extraOpen(k)) { hap(1); notice(k === 'nights' ? T('تُفتح مع العشر الأواخر') : k === 'eid' ? T('تُفتح مع العيد') : T('تُفتح مع أول أيام رمضان')); return }
    if (k === 'prep') return prepPage();
    if (k === 'podcast') return podcastPage();
    if (k === 'khatma') return khatmaPage();
    const R = { giving: givingPage, journal: journalPage, duas: duasPage, challenge: challengePage, suhoor: () => timePage('suhoor'), iftar: () => timePage('iftar'), nights: nightsPage, harvest: harvestPage, eid: eidPage };
    R[k]?.();
  }
  function khatmaPage() {
    const g = load('goals', {}), k = +g.khatmas || 1, per = Math.ceil(604 * k / st.days), p = prog();
    const opened = st.phase === 'live' ? st.day : ['eid', 'after', 'closed'].includes(st.phase) ? st.days : 0;
    const read = Object.entries(p).filter(([n, x]) => +n <= st.days && x?.ward).length;
    page('ramadan-x', () => xPage('khatma'), `${sceneHead({ sky: 'sunset', kick: T('ختمتي'), big: `${A(read)}<small> / ${A(st.days)}</small>`, title: T('ورد قرأته'), sub: `${A(k)} ${T('ختمة')} · ${A(per)} ${T('صفحة يوميًا')}` })}<div class="rj-v1-body in">${previewBar()}
      <div class="rj-days-grid">${Array.from({ length: st.days }, (_, i) => `<button class="${p[i + 1]?.ward ? 'on' : ''}${i + 1 > opened ? ' locked' : ''}" onclick="RJ.wardDay(${i + 1})" aria-label="${T('اليوم')} ${A(i + 1)}">${A(i + 1)}</button>`).join('')}</div>
      <div class="rj-row"><button onclick="RJ.ward(${Math.max(1, opened)})">${I.book}<span>ورد اليوم في المصحف</span></button><button onclick="khatmaHome()">${I.target}<span>خطة الختمة الكاملة</span></button></div></div>`, afterHead);
  }
  function wardDay(n) { if (n > (st.phase === 'live' ? st.day : st.days)) { hap(1); return } mark(n, 'ward', !done(n, 'ward')); hap(2); khatmaPage() }
  function bigRing(r) { const c = 2 * Math.PI * 52; return `<svg viewBox="0 0 120 120" class="rj-bring"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" style="stroke-dasharray:${c};stroke-dashoffset:${c * (1 - Math.min(1, r))}"/></svg>` }
  function givingPage() {
    const ehsan = typeof ehsanAvailable === 'function' && ehsanAvailable() && typeof hlEhsanCard === 'function';
    const DOORS = [['إفطار صائم', 'مَن فطَّر صائمًا كان له مثل أجره'], ['سقيا الماء', 'أفضل الصدقة سقي الماء'], ['كسوة وطعام', 'لمن لا يجد ما يسدّ حاجته'], ['صدقة السرّ', 'تطفئ غضب الرب']];
    page('ramadan-x', () => xPage('giving'), `${sceneHead({ sky: 'sunset', kick: T('عطائي'), title: `<span class="rj-ayah-h" lang="ar" translate="no">﴿لَن تَنَالُوا الْبِرَّ حَتَّىٰ تُنفِقُوا مِمَّا تُحِبُّونَ﴾</span>`, sub: T('سورة آل عمران: ٩٢') })}<div class="rj-v1-body in">${previewBar()}
      ${ehsan ? `<div class="rj-ehsan-wrap">${hlEhsanCard()}</div>` : ''}
      <div class="rj-sec"><b>${T('أبواب العطاء في رمضان')}</b></div>
      <ul class="rj-doors">${DOORS.map(([t, d], i) => `<li style="--i:${i}">${art(['giving', 'iftar', 'harvest', 'duas'][i])}<span><b>${T(t)}</b><small>${T(d)}</small></span></li>`).join('')}</ul>
      <p class="rj-foot">${T('كان رسول الله ﷺ أجود الناس، وكان أجود ما يكون في رمضان')}<br><small>${T('صحيح البخاري ٦')}</small></p></div>`, afterHead);
  }
  function journalPage() {
    const p = prog(), list = Object.entries(p).filter(([, x]) => x?.noteText).sort((a, b) => b[0] - a[0]);
    page('ramadan-x', () => xPage('journal'), `${sceneHead({ sky: 'night', kick: T('يومياتي'), big: list.length ? A(list.length) : null, title: list.length ? T('تأمّل كتبته') : T('صفحاتك تنتظر أول تأمّل'), sub: T('تأمّلاتك في محطات الرحلة، محفوظة على جهازك فقط') })}<div class="rj-v1-body in">${previewBar()}
      <ul class="rj-journal">${list.map(([n, x]) => `<li><button onclick="RJ.day(${n})"><span class="d">${A(n)}</span><span><b>${H(quickTitle(+n) || T('اليوم') + ' ' + A(n))}</b><small>${H(x.noteText.slice(0, 160))}</small></span></button></li>`).join('') || `<li class="empty">${art('journal')}<p>${T('اكتب تأمّلك في نهاية كل محطة، وستجده هنا.')}</p>${st.phase === 'live' ? `<button class="rj-v1-cta sm" onclick="RJ.day(${st.day})"><span>${T('محطة اليوم')}</span><span class="o">${I.back}</span></button>` : ''}</li>`}</ul></div>`, afterHead);
  }
  function duasPage() {
    const list = load('duas', []);
    page('ramadan-x', () => xPage('duas'), `${sceneHead({ sky: 'night', kick: T('أدعيتي'), title: T('وإذا سألك عبادي عني فإني قريب'), sub: T('دعوات تُلحّ بها عند الإفطار وفي الأسحار') })}<div class="rj-v1-body in">${previewBar()}
      <form class="rj-add" onsubmit="RJ.duaAdd(event)"><input maxlength="300" placeholder="${T('اكتب دعوة تريد أن تلحّ بها…')}" aria-label="دعاء جديد"><button aria-label="إضافة">${I.plus}</button></form>
      <ul class="rj-duas">${list.map((d, i) => `<li class="${d.ans ? 'ans' : ''}"><p>${H(d.t)}</p><div><button onclick="RJ.duaAns(${i})" aria-pressed="${!!d.ans}">${I.check}<span>${d.ans ? 'استُجيبت، الحمد لله' : 'استُجيبت؟'}</span></button><button onclick="RJ.duaDel(${i})" aria-label="حذف">${I.close}</button></div></li>`).join('') || `<li class="empty">${art('duas')}<p>${T('أضف دعواتك، وتذكّرها عند الإفطار وفي الأسحار')}</p></li>`}</ul></div>`, afterHead);
  }
  const duaChange = f => { const l = load('duas', []); f(l); save('duas', l); duasPage() };
  function challengePage() {
    const n = st.phase === 'live' ? st.day : st.days;
    const CH = ['صِل رحمك باتصال قصير', 'أطعم صائمًا ولو بتمرة', 'اقرأ صفحة بتدبّر', 'سامح شخصًا في قلبك', 'ساعد في إعداد الإفطار', 'تصدّق بما تيسّر', 'ابتسم لمن تلقاه', 'ادعُ لوالديك بالاسم', 'أهدِ كلمة طيبة', 'ذكّر صديقًا بالخير', 'اسقِ ماءً', 'زُر مريضًا أو اتصل به', 'أمسك لسانك عن الجدال اليوم', 'اقضِ حاجة لأحد أهلك', 'رتّب مكان صلاتك'];
    const c = cached(n)?.deed || (st.preview && window.RJ_DEV_CONTENT?.days[n - 1]?.deed) || CH[(n - 1) % CH.length];
    const p = prog(), streak = (() => { let s = 0; for (let d = n; d >= 1 && p[d]?.deed; d--) s++; return s })();
    const week = Array.from({ length: 7 }, (_, i) => n - 6 + i).filter(d => d >= 1);
    page('ramadan-x', () => xPage('challenge'), `${sceneHead({ sky: tod() === 'night' ? 'night' : 'sunset', cls: p[n]?.deed ? 'did' : '', kick: `${T('تحدي الخير')} · ${T('اليوم')} ${A(n)}`, title: H(c),
      after: `<button class="rj-hold${p[n]?.deed ? ' done' : ''}" data-n="${n}" aria-label="${p[n]?.deed ? T('أنجزته، تقبّل الله') : T('اضغط مطوّلًا حين تنجزه')}"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" class="bg"/><circle cx="32" cy="32" r="29" class="fg" pathLength="1"/></svg><span class="c">${p[n]?.deed ? I.check : I.star}</span></button><span class="rj-hold-t">${p[n]?.deed ? T('أنجزته، تقبّل الله') : T('اضغط مطوّلًا حين تنجزه')}</span>` })}<div class="rj-v1-body in">${previewBar()}
      <div class="rj-sec"><b>${T('أسبوعك في الخير')}</b><small>${streak > 1 ? `${A(streak)} ${T('أيام متتالية')}` : T('خطوة صغيرة كل يوم')}</small></div>
      <div class="rj-week">${week.map(d => `<span class="${p[d]?.deed ? 'on' : ''}${d === n ? ' now' : ''}"><i>${p[d]?.deed ? I.star : ''}</i><small>${A(d)}</small></span>`).join('')}</div></div>`, root => { afterHead(root); bindHold(root) });
  }
  // the challenge is marked by holding the button until its ring fills, so it is never ticked by accident
  function bindHold(root) {
    const b = root.querySelector('.rj-hold'); if (!b) return;
    const n = +b.dataset.n, fg = b.querySelector('.fg'); let t = 0, anim = null;
    const stop = () => { clearTimeout(t); anim?.cancel(); anim = null; b.classList.remove('holding') };
    const start = e => {
      e.preventDefault(); stop(); b.classList.add('holding'); hap(0);
      if (motion()) anim = fg.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: 'linear', fill: 'forwards' });
      t = setTimeout(() => { anim = null; const on = !done(n, 'deed'); mark(n, 'deed', on); hap(2); if (on) burst(b); setTimeout(challengePage, on ? 650 : 0) }, 900);
    };
    b.addEventListener('pointerdown', start); ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, () => { if (anim || b.classList.contains('holding')) stop() }));
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mark(n, 'deed', !done(n, 'deed')); challengePage() } });
  }
  function burst(el) {
    if (!motion()) return; const r = el.getBoundingClientRect();
    for (let i = 0; i < 12; i++) {
      const s = document.createElement('i'); s.className = 'rj-spark'; s.innerHTML = I.star; s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = (r.top + r.height / 2) + 'px'; document.body.appendChild(s);
      const a = i / 12 * Math.PI * 2, d = 60 + Math.random() * 40;
      s.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(1)`, opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => s.remove();
    }
  }
  function timePage(kind) {
    let target = 0, label = '';
    try { const now = Date.now(), days = readPrayerData()?.days || []; const k = kind === 'suhoor' ? 'fajr' : 'maghrib'; const t = days.map(d => d[k]).filter(x => x > now).sort((a, b) => a - b)[0]; if (t) { target = t; label = new Intl.DateTimeFormat(typeof uiLocale === 'function' ? uiLocale() : 'ar', { hour: 'numeric', minute: '2-digit' }).format(t) } } catch (e) {}
    const S = kind === 'suhoor'
      ? { t: 'رفيق السحور', sub: 'حتى أذان الفجر', env: 'dunes', tod: 'dawn', h: 'تسحّروا فإنّ في السَّحور بركة', src: 'صحيح البخاري ١٩٢٣ · صحيح مسلم ١٠٩٥', tips: ['اشرب الماء على دفعات', 'اجعل للاستغفار نصيبًا في السحر', 'ادعُ بما في قلبك قبل الفجر'] }
      : { t: 'قبل الإفطار', sub: 'حتى أذان المغرب', env: 'valley', tod: 'sunset', h: 'ذهب الظمأ، وابتلّت العروق، وثبت الأجر إن شاء الله', src: 'سنن أبي داود ٢٣٥٧', tips: ['للصائم عند فطره دعوة، فأكثر من الدعاء', 'فطّر صائمًا ولو بتمرة', 'عجّل الفطر عند سماع الأذان'] };
    page('ramadan-x', () => timePage(kind), `${sceneHead({ sky: kind === 'suhoor' ? 'night' : 'sunset', kick: `${T(S.t)} · ${label ? (kind === 'suhoor' ? T('الفجر') + ' ' : T('المغرب') + ' ') + label : T('فعّل مواقيت الصلاة لعرض الوقت')}`, big: `<bdi data-until="${target}">${target ? clock(target - Date.now()) : '—'}</bdi>`, title: '', sub: T(S.sub), cls: 'time' })}<div class="rj-v1-body in">${previewBar()}
      <blockquote class="rj-hadith">${S.h}<cite>${S.src}</cite></blockquote>
      <ul class="rj-tips">${S.tips.map((x, i) => `<li style="--i:${i}"><i>${A(i + 1)}</i><span>${x}</span></li>`).join('')}</ul></div>`, root => { afterHead(root);
      const h = root.querySelector('[data-until]'); const at = +h?.dataset.until; if (!at) return;
      const iv = setInterval(() => { if (!h.isConnected) { clearInterval(iv); return } h.textContent = clock(at - Date.now()) }, 1000);
    });
  }
  function nightsPage() {
    const first = 21, nights = load('nights', {}), cur = st.phase === 'live' ? st.day : st.days;
    page('ramadan-x', () => xPage('nights'), `${sceneHead({ sky: 'night', kick: T('ليالي العشر'), title: '<span class="rj-ayah-h">اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي</span>', sub: T('جامع الترمذي ٣٥١٣ · التمسوها في الوتر من العشر الأواخر') })}<div class="rj-v1-body in">${previewBar()}
      <div class="rj-nights">${Array.from({ length: st.days - 20 }, (_, i) => { const n = first + i, open = n <= cur, x = nights[n] || {}; return `<div class="rj-night${n % 2 ? ' odd' : ''}${open ? '' : ' locked'}"><b>${A(n)}</b>${['qiyam', 'dua', 'quran'].map(k => `<button class="${x[k] ? 'on' : ''}" onclick="RJ.night(${n},'${k}')"${open ? '' : ' disabled'}>${{ qiyam: 'قيام', dua: 'دعاء', quran: 'قرآن' }[k]}</button>`).join('')}</div>` }).join('')}</div></div>`, afterHead);
  }
  function harvestPage() {
    const p = prog(), opened = st.phase === 'live' ? st.day : st.days;
    let steps = 0, stations = 0, deeds = 0, wards = 0, notes = 0;
    for (let n = 1; n <= opened; n++) { const x = p[n] || {}; const c = STEPS.filter(s => x[s]).length; steps += c; if (c) stations++; if (x.deed) deeds++; if (x.ward) wards++; if (x.noteText) notes++ }
    const nights = Object.values(load('nights', {})).reduce((a, x) => a + Object.values(x).filter(Boolean).length, 0), giving = load('giving', []).length, duas = load('duas', []).length;
    const it = [['محطة زرتها', stations, 'moon'], ['خطوة خير', steps, 'star'], ['عمل صالح', deeds, 'heart'], ['وِرد قرأته', wards, 'book'], ['تأمّل كتبته', notes, 'pen'], ['ليلة أحييتها', nights, 'star'], ['عطاء سجّلته', giving, 'gift'], ['دعوة تلحّ بها', duas, 'hands']];
    const HA = { moon: 'nights', star: 'challenge', heart: 'giving', book: 'khatma', pen: 'journal', gift: 'giving', hands: 'duas' };
    page('ramadan-x', () => xPage('harvest'), `${sceneHead({ sky: 'sunset', kick: T('حصاد رمضان'), big: `<span data-count="${steps}">${A(0)}</span>`, title: T('خطوة خير حتى الآن'), sub: T('ما زرعته في رحلتك — لك وحدك') })}<div class="rj-v1-body in">${previewBar()}
      <ul class="rj-hlist">${it.filter(x => x[0] !== 'عطاء سجّلته').map(([t, v, i], k) => `<li style="--i:${k}">${art(HA[i] || 'harvest')}<span><b data-count="${v}">${A(0)}</b><small>${T(t)}</small></span></li>`).join('')}</ul>
      <p class="rj-foot">الأجر عند الله، وهذه الأرقام تذكرةٌ لك لا ميزان.</p></div>`, root => { afterHead(root); root.querySelectorAll('[data-count]').forEach(el => { const v = +el.dataset.count; if (!motion() || !v) { el.textContent = A(v); return } const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / 1100); el.textContent = A(Math.round(v * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(f) }; requestAnimationFrame(f) }) });
  }
  function eidPage() {
    const name = localStorage.rjEidName || '';
    page('ramadan-x', () => xPage('eid'), `${sceneHead({ sky: 'night', kick: T('بطاقة العيد'), title: T('عيدكم مبارك'), sub: T('هنّئ من تحب ببطاقة من رحلتك') })}<div class="rj-v1-body in">${previewBar()}
      <div class="rj-eid"><canvas width="1080" height="1350" aria-label="بطاقة العيد"></canvas></div>
      <input class="rj-eid-name" maxlength="40" value="${H(name)}" placeholder="${T('اسمك على البطاقة (اختياري)')}" aria-label="الاسم على البطاقة" oninput="RJ.eidName(this.value)">
      <div class="rj-row"><button class="go" onclick="RJ.eidShare('share')">${I.share}<span>مشاركة</span></button><button onclick="RJ.eidShare('save')">${I.down}<span>حفظ</span></button></div></div>`, root => { afterHead(root); paintEid() });
  }
  function paintEid() {
    const c = app.querySelector('.rj-eid canvas'); if (!c) return; const g = c.getContext('2d'), W = c.width, Hh = c.height;
    const sky = g.createLinearGradient(0, 0, 0, Hh); sky.addColorStop(0, '#0e1220'); sky.addColorStop(.55, '#3a2c3f'); sky.addColorStop(.8, '#c98a4b'); sky.addColorStop(1, '#e9c27d'); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
    let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 120; i++) { g.globalAlpha = .3 + r() * .7; g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(r() * W, r() * Hh * .55, 1 + r() * 2.4, 0, 7); g.fill() } g.globalAlpha = 1;
    g.fillStyle = '#f3dca0'; g.beginPath(); g.arc(435, 330, 96, 0, 7); g.fill(); g.fillStyle = '#1a1a2c'; g.beginPath(); g.arc(475, 306, 86, 0, 7); g.fill();
    for (let i = 0; i < 5; i++) { const x = 120 + i * 210, l = 120 + (i % 2) * 90; g.strokeStyle = 'rgba(243,220,160,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, l); g.stroke(); const lg = g.createRadialGradient(x, l + 40, 4, x, l + 40, 60); lg.addColorStop(0, 'rgba(255,230,160,.95)'); lg.addColorStop(1, 'rgba(255,200,100,0)'); g.fillStyle = lg; g.beginPath(); g.arc(x, l + 40, 60, 0, 7); g.fill(); g.fillStyle = '#d9a752'; g.fillRect(x - 18, l + 14, 36, 52) }
    g.fillStyle = '#b07b3c'; g.beginPath(); g.moveTo(0, Hh * .84); g.bezierCurveTo(W * .3, Hh * .76, W * .6, Hh * .8, W, Hh * .74); g.lineTo(W, Hh); g.lineTo(0, Hh); g.fill();
    g.fillStyle = '#8a5a2b'; g.beginPath(); g.moveTo(0, Hh * .92); g.bezierCurveTo(W * .4, Hh * .86, W * .7, Hh * .9, W, Hh * .88); g.lineTo(W, Hh); g.lineTo(0, Hh); g.fill();
    g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#fff4d6';
    g.font = '700 118px AppArabic, serif'; g.fillText(T('عيدكم مبارك'), W / 2, Hh * .5);
    g.font = '500 54px AppArabic, serif'; g.fillStyle = '#f3dca0'; g.fillText(T('تقبّل الله منّا ومنكم'), W / 2, Hh * .5 + 96);
    const nm = (localStorage.rjEidName || '').trim(); if (nm) { g.font = '500 44px AppArabic, serif'; g.fillStyle = '#fff'; g.fillText(nm, W / 2, Hh * .5 + 186) }
    g.font = '400 30px AppArabic, sans-serif'; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(T('من تطبيق مصحفي'), W / 2, Hh - 50);
  }

  /* ---------- settings: light mode, notices, preview code ---------- */
  function settingsPage() {
    const off = E.store.get('noticesOff', false), lt = lite();
    page('ramadan-x', settingsPage, `${head('إعدادات الرحلة', '', 'RJ.map()')}${previewBar()}
      <ul class="rj-set"><li><button onclick="RJ.setLite()" aria-pressed="${lt}"><span><b>الوضع الخفيف</b><small>مشاهد أبسط وحركة أقل للأجهزة الضعيفة والبطارية</small></span><i class="sw${lt ? ' on' : ''}"></i></button></li>
      <li><button onclick="RJ.setNotices()" aria-pressed="${!off}"><span><b>تنبيهات الرحلة</b><small>عند فتح الرحلة وكل محطة جديدة</small></span><i class="sw${off ? '' : ' on'}"></i></button></li>
      <li><button onclick="RJ.previewPanel()"><span><b>${st.preview ? 'وضع المعاينة مفعّل' : 'وضع المعاينة'}</b><small>للمطورين ومراجعي المتجر</small></span>${I.eye}</button></li></ul>
      <p class="rj-foot">${st.confirmed ? 'بداية الشهر معتمدة برؤية الهلال' : 'بداية الشهر تقديرية حسب تقويم أم القرى، وتُحدَّث عند إعلان الرؤية'} · ${st.lengthConfirmed ? `${A(st.days)} ${T('يومًا')}` : T('الشهر ٢٩ أو ٣٠ يومًا')}</p>`);
  }

  /* ---------- preview panel ---------- */
  /* the app's web view has no prompt() dialog: the review code is typed in a small sheet of our own */
  function codeSheet() {
    return new Promise(res => {
      document.querySelector('.rj-code')?.remove();
      const w = document.createElement('div'); w.className = 'rj-code'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', T('رمز المعاينة'));
      w.innerHTML = `<form><b>${T('رمز المعاينة')}</b><small>${T('للمطورين ومراجعي المتجر')}</small><input autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" aria-label="${T('رمز المعاينة')}"><div><button type="button" class="no">${T('إلغاء')}</button><button class="go">${T('دخول')}</button></div></form>`;
      document.body.append(w);
      const done = v => { w.remove(); res(v) };
      w.addEventListener('click', e => { if (e.target === w) done(null) });
      w.querySelector('.no').onclick = () => done(null);
      w.querySelector('form').onsubmit = e => { e.preventDefault(); done(w.querySelector('input').value) };
      setTimeout(() => w.querySelector('input').focus(), 60);
    });
  }
  async function previewPanel() {
    refresh();
    if (!st.preview) {
      const code = E.preview.dev ? 'dev' : await codeSheet();
      if (code == null) return;
      if (!(await E.preview.unlock(code))) { notice(T('رمز غير صحيح')); return }
      await devContent(); refresh();
    }
    const p = E.preview.state() || {};
    const PH = [['soon', 'قبل الفتح'], ['prep', 'الاستعداد'], ['live', 'أيام الشهر'], ['eid', 'العيد'], ['after', 'ما بعد العيد']];
    page('ramadan-x', previewPanel, `${head('وضع المعاينة', 'اختر المرحلة واليوم', 'RJ.map()')}
      <div class="rj-seg wrap">${PH.map(([k, t]) => `<button class="${(p.phase || st.phase) === k ? 'on' : ''}" onclick="RJ.pv({phase:'${k}'})">${t}</button>`).join('')}</div>
      <div class="rj-days-grid">${Array.from({ length: 30 }, (_, i) => `<button class="${p.day === i + 1 && (p.phase || 'live') === 'live' ? 'on' : ''}" onclick="RJ.pv({phase:'live',day:${i + 1}})">${A(i + 1)}</button>`).join('')}</div>
      <div class="rj-row"><button class="go" onclick="RJ.map()"><span>اعرض الخريطة</span></button><button onclick="RJ.pvHome()"><span>بطاقة الرئيسية</span></button><button onclick="RJ.pvEnd()">${I.close}<span>إنهاء المعاينة</span></button></div>
      <div class="rj-row"><button onclick="RJ.introReset()"><span>أعد مقدّمة أول دخول</span></button></div>`);
  }

  /* ---------- home: the caravan path, drawn on the page under the season countdown ---------- */
  const HP = [0.05, 0.28, 0.51, 0.74, 0.95];          // where each stage sits along the path
  const HD = 'M340 34C300 50 280 8 246 18S200 56 170 46 120 8 96 20 44 54 24 42L4 36';
  function homeProg() {
    if (st.phase === 'soon') return 0;
    if (st.phase === 'prep') return HP[0];
    if (st.phase !== 'live') return HP[4];
    const d = st.day, seg = d <= 10 ? 1 : d <= 20 ? 2 : 3, from = [0, 1, 11, 21][seg], len = seg < 3 ? 10 : Math.max(1, st.days - 20);
    return HP[seg] + (d - from) / len * (HP[seg + 1] - HP[seg]);
  }
  function homeCard() {
    refresh(); if (!st) return '';
    // from Eid (1 Shawwal) Home is back to how it was: no Ramadan banner
    if (st.phase === 'eid' || st.phase === 'after' || st.phase === 'closed') return '';
    const L = stageList(), soon = st.phase === 'soon', prog = homeProg();
    const names = [T('الاستعداد'), L[1].title, L[2].title, L[3].title, T('العيد')];
    const before = Math.round((st.start - st.openAt) / 864e5);
    let kick = T('رحلتك مع رمضان'), title = '', sub = '', act;
    if (soon) {
      sub = before > 0 ? `${T('خمس مراحل وثلاثون محطة تنتظرك')}<br><small>${before === 3 ? T('تُفتح قبل رمضان بثلاثة أيام') : `${T('تُفتح قبل رمضان بـ')} ${A(before)} ${T('أيام')}`}</small>` : T('خمس مراحل وثلاثون محطة تنتظرك');
      act = `<span class="rj-hl-lock">${I.lock}<span>${T('تُفتح بعد')} <bdi data-rj="d">${A(countdown(st.untilOpen)[0])}</bdi> ${T('يومًا')}</span></span>`;
    } else {
      if (st.phase === 'live') { kick += ` · ${T('الليلة')} ${A(st.day)}`; title = `${T('محطة اليوم')}: ${quickTitle(st.day) || L[stageOf()].title}` }
      else if (st.phase === 'prep') title = T('ابدأ استعداداتك وحدّد أهدافك');
      else title = L[stageOf()].title;
      act = `<span class="rj-hl-go"><span>${st.phase === 'prep' ? T('ابدأ الرحلة') : T('تابع رحلتك')}</span>${I.back}</span>`;
    }
    if (st.preview) kick = `${T('معاينة')} · ${kick}`;
    const nodes = names.map((n, i) => `<g class="n${prog && HP[i] <= prog + 1e-6 ? ' on' : ''}" data-f="${HP[i]}"><circle class="halo" r="15"/><circle class="dot" r="5.5"/><text text-anchor="middle">${H(n)}</text></g>`).join('');
    return `<section class="rj-hl${soon ? ' soon' : ''}" id="rj-home" role="button" tabindex="0" aria-label="${T('رحلتك مع رمضان')}" data-p="${prog}">
      <span class="rj-hl-kick">${kick}</span>${title ? `<b class="rj-hl-t">${H(title)}</b>` : ''}
      <svg class="rj-hl-path" viewBox="0 0 344 84" aria-hidden="true"><path class="bg" d="${HD}"/><path class="fill" d="${HD}" pathLength="100"/>${nodes}
        ${soon ? `<g class="lk" transform="translate(332 30)"><circle r="12.5"/><g transform="translate(-7 -7) scale(.58)">${I.lock.replace(/<\/?svg[^>]*>/g, '')}</g></g>` : '<circle class="me" r="7"/>'}</svg>
      ${sub ? `<p class="rj-hl-sub">${sub}</p>` : ''}${act}</section>`;
  }
  // puts the stages and the traveller on the path, then fills it up to today
  function homePath(node) {
    const svg = node.querySelector('.rj-hl-path'); if (!svg) return;
    const path = svg.querySelector('.bg'), len = path.getTotalLength(), prog = +node.dataset.p;
    svg.querySelectorAll('g.n').forEach(g => { const pt = path.getPointAtLength(+g.dataset.f * len); g.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`); g.querySelector('text').setAttribute('y', 25) });
    const fill = svg.querySelector('.fill'), me = svg.querySelector('.me');
    if (!prog) { fill.style.display = 'none'; return }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, ms = reduce ? 0 : 1400;
    fill.style.strokeDasharray = '100 100'; fill.style.strokeDashoffset = 100 - prog * 100;
    const place = f => { const pt = path.getPointAtLength(f * len); me.setAttribute('cx', pt.x); me.setAttribute('cy', pt.y) };
    place(prog);
    if (!ms || sessionStorage.rjHomeDrawn === String(prog)) { if (!reduce) me.animate([{ opacity: 1 }, { opacity: .55 }, { opacity: 1 }], { duration: 2200, iterations: Infinity }); return }
    sessionStorage.rjHomeDrawn = String(prog);
    fill.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 100 - prog * 100 }], { duration: ms, easing: 'cubic-bezier(.3,.7,.2,1)' });
    const t0 = performance.now(); const step = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); place(prog * e); if (k < 1 && me.isConnected) requestAnimationFrame(step); else me.animate([{ opacity: 1 }, { opacity: .55 }, { opacity: 1 }], { duration: 2200, iterations: Infinity }) }; requestAnimationFrame(step);
  }
  let press = 0;
  function renderHome() {
    if (view !== 'home') return;
    const old = document.getElementById('rj-home'), html = homeCard();
    if (!html) { old?.remove(); return }
    defs();
    const box = document.createElement('div'); box.innerHTML = html; const node = box.firstElementChild;
    if (old) old.replaceWith(node); else { const anchor = app.querySelector('#sh-season') || app.querySelector('.hl-sky-slot'); if (!anchor) return; anchor.after(node) }
    try { uiLocalize?.(node) } catch (e) {}
    homePath(node);
    // a long press opens the preview (developers and store reviewers)
    const b = node;
    b.addEventListener('click', () => RJ.open()); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); RJ.open() } });
    b.addEventListener('touchstart', () => { press = setTimeout(() => { press = -1; hap(1); previewPanel() }, 1500) }, { passive: true });
    b.addEventListener('touchcancel', () => { if (press > 0) clearTimeout(press) });
    b.addEventListener('contextmenu', e => e.preventDefault());
    const cancel = () => { if (press > 0) clearTimeout(press) }; b.addEventListener('touchend', e => { cancel(); if (press === -1) { e.preventDefault(); b.dataset.skip = '1'; press = 0 } });
    b.addEventListener('click', e => { if (b.dataset.skip) { e.stopImmediatePropagation(); e.preventDefault(); delete b.dataset.skip } }, true); b.addEventListener('touchmove', cancel, { passive: true });
  }
  const prevLayout = homeLayout;
  homeLayout = function (...args) { const r = prevLayout.apply(this, args); try { renderHome() } catch (e) { console.error(e) } return r };
  setInterval(() => {
    if (document.hidden || view !== 'home') return; const n = document.getElementById('rj-home'); if (!n?.classList.contains('soon')) return;
    refresh(); if (st.phase !== 'soon') { renderHome(); return } const [d, h, m] = countdown(st.untilOpen);
    for (const [k, v] of [['d', d], ['h', h], ['m', m]]) { const e = n.querySelector(`[data-rj="${k}"]`); if (e && e.textContent !== A(v)) e.textContent = A(v) }
  }, 15000);

  /* notices: rescheduled once a day and whenever the schedule changes */
  function notices() { refresh(); if (!st || st.preview) return; const k = `${new Date().toDateString()}|${st.start}|${st.days}`; if (E.store.get('noticeKey', '') === k) return; E.store.set('noticeKey', k); E.scheduleNotices(ID, n => (cached(n)?.title ? `${T('محطة اليوم')}: ${cached(n).title}` : '')) }
  E.on(() => { notices(); if (view === 'home') renderHome(); else if (view === 'ramadan') mapPage() });
  setTimeout(notices, 4000);
  window.openSeasonFromNotification = () => openJourney();
  setTimeout(() => { try { if (window.AndroidReader?.seasonOpenRequested?.()) openJourney() } catch (e) {} }, 1800);
  if (typeof view !== 'undefined' && view === 'home') setTimeout(renderHome, 0);

  window.RJ = {
    introReset() { try { localStorage.removeItem(INTRO_KEY) } catch (e) {} notice('ستظهر المقدّمة عند الدخول القادم للرحلة من الرئيسية') },
    open: openJourney, map: mapPage, day: dayPage, prep: prepPage, podcast: podcastPage, ep: epPage, story: (id, n, i) => storyPage(id, n || 0, i), settings: settingsPage, previewPanel,
    node(k) { refresh(); const nd = { k }; if (!nodeOpen(nd)) { hap(1); notice(k === 'prep' || k === 'goals' ? T('تُفتح قبل رمضان بثلاثة أيام') : T('تُفتح مع العيد بإذن الله')); return } if (k === 'prep') prepPage(); else if (k === 'goals') goalsPage(); else if (k === 'eid') eidPage(); else if (k === 'harvest') harvestPage(); else if (k === 'shawwal') shawwalPage(); else legacyPage() },
    x: xPage, tick: tickStep, answer, note, ward, wardDay, pod: podAction, seek, cue, dl, stopPod() { pod.ctl('stop'); if (pod.native() && !pod.state.silent) AndroidReader.podcastControl('stop', 0); pod.state.id = ''; pod.state.status = 'stopped'; mini.sync() },
    touch, sq, narrate, prepTick, prepAdd, goal,
    duaAdd(ev) { ev.preventDefault(); const v = ev.target.querySelector('input').value.trim(); if (!v) return; duaChange(l => l.push({ t: v.slice(0, 300), at: Date.now() })); hap(2) },
    duaAns(i) { duaChange(l => { l[i].ans = !l[i].ans }); hap(2) }, duaDel(i) { duaChange(l => l.splice(i, 1)) },
    addDua(b) { const l = load('duas', []); if (!l.some(x => x.t === b.dataset.t)) { l.push({ t: b.dataset.t, at: Date.now() }); save('duas', l) } hap(2); notice(T('أُضيف إلى أدعيتي')) },
    chal(n) { mark(n, 'deed', !done(n, 'deed')); hap(2); challengePage() },
    night(n, k) { const x = load('nights', {}); x[n] = x[n] || {}; x[n][k] = !x[n][k]; save('nights', x); hap(x[n][k] ? 2 : 0); nightsPage() },
    copy(b) { const t = b.dataset.t; try { if (window.AndroidReader?.copyText) AndroidReader.copyText(t); else navigator.clipboard.writeText(t); notice(T('تم النسخ')) } catch (e) {} },
    share(b) { const t = `${b.dataset.t}\n\n${T('من تطبيق مصحفي')}`; try { if (window.AndroidReader?.shareText) AndroidReader.shareText(t); else navigator.share?.({ text: t }) } catch (e) {} },
    eidName(v) { localStorage.rjEidName = v.slice(0, 40); paintEid() },
    eidShare(a) { const c = app.querySelector('.rj-eid canvas'); if (c && typeof scDeliver === 'function') scDeliver(c, 'eid-mushafi.png', a) },
    setLite() { localStorage.rjLite = lite() ? '0' : '1'; hap(0); settingsPage() },
    setNotices() { E.store.set('noticesOff', !E.store.get('noticesOff', false)); E.store.set('noticeKey', ''); if (E.store.get('noticesOff', false)) { try { AndroidReader?.seasonSchedule?.('[]') } catch (e) {} } else notices(); hap(0); settingsPage() },
    pv(p) { E.preview.set(p); hap(0); previewPanel() }, pvEnd() { E.preview.end(); pod.ctl('stop'); home() }, pvHome() { home() },
    get state() { refresh(); return st }, _parseSubs: parseSubs
  };
  function shawwalPage() {
    const x = load('shawwal', {});
    page('ramadan-x', shawwalPage, `${head('ست من شوال', 'من صام رمضان ثم أتبعه ستًّا من شوال كان كصيام الدهر', 'RJ.map()')}
      <p class="rj-foot">صحيح مسلم ١١٦٤</p><div class="rj-days-grid six">${[1, 2, 3, 4, 5, 6].map(i => `<button class="${x[i] ? 'on' : ''}" onclick="RJ.six(${i})">${A(i)}</button>`).join('')}</div>`);
  }
  RJ.six = i => { const x = load('shawwal', {}); x[i] = !x[i]; save('shawwal', x); hap(x[i] ? 2 : 0); shawwalPage() };
  function legacyPage() {
    const g = load('legacy', '');
    page('ramadan-x', legacyPage, `${head('أثرٌ يبقى', 'ما الذي تحمله معك بعد رمضان؟', 'RJ.map()')}
      <section class="rj-harvest">${scene('garden', 'day')}<div><span class="rj-kick">أحبّ الأعمال إلى الله أدومها وإن قلّ</span><p>صحيح البخاري ٦٤٦٤ · صحيح مسلم ٧٨٣</p></div></section>
      <textarea class="rj-note" rows="5" maxlength="800" placeholder="${T('عادة واحدة أستمر عليها بعد رمضان…')}" oninput="RJ.legacy(this.value)">${H(g)}</textarea>`);
  }
  RJ.legacy = v => save('legacy', v);
})();
