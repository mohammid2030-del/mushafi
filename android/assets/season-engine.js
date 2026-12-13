'use strict';
/* Seasons of good: one engine for every season journey (Ramadan now; Shawwal and Dhul Hijjah use the same rules).
   - The first day comes from Umm al-Qura with the user's Hijri adjustment, unless the schedule file (seasons.json, read
     natively from the project's release) names the confirmed day for a moon sighting, the month's length (29 or 30),
     or opens/closes the season by hand. The schedule is kept locally, so the app works offline with the last copy.
   - Time is the server's time (the Date header kept against the phone's uptime by SeasonNative). Without it, the
     last server time is used, and a changed phone date can never open more than one day past it.
   - Each day's content opens on its day only; earlier days stay open. Future day files are never requested.
   - A preview mode (developers and store reviewers) shows any day with clearly marked test content. */
(function () {
  const DAY = 86400000;
  const SEASONS = {
    ramadan: { month: 9, days: 30, openBefore: 3, after: 30, name: 'رمضان', journey: 'رحلتك مع رمضان' },
    shawwal: { month: 10, days: 6, openBefore: 0, after: 3, name: 'ست شوال', journey: 'رحلة شوال' },
    dhul: { month: 12, days: 13, openBefore: 2, after: 3, name: 'عشر ذي الحجة', journey: 'رحلة العشر' }
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('season.' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } },
    set(k, v) { try { localStorage.setItem('season.' + k, JSON.stringify(v)) } catch (e) {} }
  };

  /* Hijri dates: one formatter, and each day worked out once (finding a season's first day looks at hundreds of days,
     and Home asks for the season's state many times a minute). */
  let hijriFmt = null;
  const hijriMemo = new Map();
  function hijriOf(date) {
    try {
      const shift = +(localStorage.hijriOffset || 0) || 0;
      const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + shift, 12);
      const key = d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate();
      const hit = hijriMemo.get(key); if (hit) return hit;
      hijriFmt = hijriFmt || new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
      const parts = hijriFmt.formatToParts(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12)));
      const get = t => +(parts.find(p => p.type === t)?.value || '').replace(/\D/g, '');
      const h = { d: get('day'), m: get('month'), y: get('year') };
      if (hijriMemo.size > 3000) hijriMemo.clear();
      hijriMemo.set(key, h);
      return h;
    } catch (e) { return null }
  }
  const midnight = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() };
  const addDays = (t, n) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime() };
  const dayDiff = (a, b) => Math.round((midnight(a) - midnight(b)) / DAY);
  const isoLocal = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? new Date(+m[1], m[2] - 1, +m[3]).getTime() : null };

  /* ---------- trusted time ---------- */
  function trustedNow() {
    const preview = previewState();
    if (preview?.at) return preview.at + (Date.now() - preview.set);
    try { const n = window.AndroidReader?.seasonNow?.(); if (n > 0) { store.set('server', { t: n, at: Date.now() }); return n } } catch (e) {}
    const s = store.get('server', null), dev = Date.now();
    if (!s) return dev;
    // Offline: the phone's clock, but never earlier than the last server time and never more than a day and a half past it.
    return Math.max(s.t, Math.min(dev, s.t + 36 * 3600000));
  }
  function trusted() { try { if (window.AndroidReader?.seasonNow?.() > 0) return true } catch (e) {} const s = store.get('server', null); return !!s && Date.now() - s.at < 3 * DAY }

  /* ---------- schedule (remote config) ---------- */
  let config = store.get('config', null), syncing = false;
  const listeners = new Set();
  function emit() { for (const f of listeners) try { f() } catch (e) { console.error(e) } }
  function sync(force) {
    const r = window.AndroidReader;
    if (syncing || typeof r?.seasonFetch !== 'function') return;
    const last = store.get('syncAt', 0);
    if (!force && Date.now() - last < 6 * 3600000 && Date.now() >= last) return;
    syncing = true;
    r.seasonFetch('cfg', '');
  }
  const pendingFetch = new Map();
  /* one day's content (or any file of the release) once it is open; resolves with the parsed JSON or null */
  function fetchJson(url) {
    const r = window.AndroidReader;
    if (typeof r?.seasonFetch !== 'function') return fetch(url).then(x => x.ok ? x.json() : null).catch(() => null);
    return new Promise(res => { const id = 'f' + Math.random().toString(36).slice(2, 10); pendingFetch.set(id, res); r.seasonFetch(id, url); setTimeout(() => { if (pendingFetch.has(id)) { pendingFetch.delete(id); res(null) } }, 30000) });
  }
  const prevFetch = window.onSeasonFetch;
  window.onSeasonFetch = function (res) {
    prevFetch?.(res);
    if (!res) return;
    if (res.serverTime > 0) store.set('server', { t: res.serverTime, at: Date.now() });
    if (res.id === 'cfg') {
      syncing = false; store.set('syncAt', Date.now());
      if (res.ok && res.body) { try { const c = JSON.parse(res.body); if (c && typeof c === 'object' && c.v === 1) { config = c; store.set('config', c) } } catch (e) {} }
      emit(); return;
    }
    const done = pendingFetch.get(res.id); if (!done) return; pendingFetch.delete(res.id);
    try { done(res.ok && res.body ? JSON.parse(res.body) : null) } catch (e) { done(null) }
  };

  /* ---------- preview (developers and store reviewers) ---------- */
  function previewState() { return store.get('preview', null) }
  const DEV = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  // The review code is not a secret that protects content: it only lets a reviewer see the season out of its time.
  const REVIEW_HASH = '82f4ee0eca5fb43827e1e013e41390f2b7dec8b6f5ca002f8af3598590a71c59';
  async function sha(text) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') }
  async function unlockPreview(code) {
    const want = [REVIEW_HASH, config?.previewHash].filter(Boolean);
    const got = await sha(String(code || '').trim().toUpperCase());
    if (!DEV && !want.includes(got)) return false;
    store.set('preview', { on: true, set: Date.now(), at: 0, season: 'ramadan' }); emit(); return true;
  }
  function setPreview(p) { if (!previewState()) return; store.set('preview', Object.assign(previewState(), p, { set: Date.now() })); emit() }
  function endPreview() { try { localStorage.removeItem('season.preview') } catch (e) {} emit() }

  /* ---------- the season's calendar ---------- */
  function computedStart(id, from) {
    const S = SEASONS[id];
    for (let i = -40; i <= 400; i++) {
      const t = addDays(from, i), h = hijriOf(new Date(t));
      if (h && h.m === S.month && h.d === 1) return { at: t, hy: h.y };
    }
    return null;
  }
  /* The season instance that matters now: the running one, or else the next one. */
  // the instance only changes with the day, the Hijri adjustment or the schedule: worked out once for each
  const instMemo = new Map();
  function instance(id = 'ramadan') {
    const S = SEASONS[id]; if (!S) return null;
    const now = trustedNow(), today = midnight(now);
    const memoKey = id + '|' + today + '|' + (localStorage.hijriOffset || 0);
    const memo = instMemo.get(memoKey); if (memo && memo.config === config) return Object.assign({}, memo.value);
    const value = instanceAt(id, S, today);
    if (instMemo.size > 20) instMemo.clear();
    instMemo.set(memoKey, { config, value });
    return value ? Object.assign({}, value) : null;
  }
  function instanceAt(id, S, today) {
    const c = config?.seasons?.[id] || {};
    let base = computedStart(id, addDays(today, -(S.days + S.after + 2)));
    if (!base) return null;
    // The computed season already ended (start + days + after < today): look for the next one.
    if (addDays(base.at, S.days + S.after) < today) base = computedStart(id, addDays(today, 1)) || base;
    const remote = c[base.hy] || {};
    const start = isoLocal(remote.start) ?? base.at;
    const days = remote.days === 29 || remote.days === 30 ? remote.days : (S.month === 9 ? (estimatedLength(base.at) || 30) : S.days);
    return { id, hy: base.hy, start, days, confirmed: !!remote.start, lengthConfirmed: !!remote.days, manual: remote.manual || null, openAt: addDays(start, -(remote.openBefore ?? S.openBefore)), content: remote.content || null, notices: remote.notices !== false, name: S.name, journey: S.journey };
  }
  function estimatedLength(start) { const h = hijriOf(new Date(addDays(start, 29))); return h ? (h.d === 1 ? 29 : 30) : 30 }

  /* phase: soon (locked, countdown) · prep (open days before the 1st: preparations and goals) · live (day n) ·
     eid (the day after the last) · after (the weeks after: «أثر لا ينتهي») · closed */
  function state(id = 'ramadan') {
    const I = instance(id); if (!I) return null;
    const p = previewState();
    let now = trustedNow();
    if (p?.on && p.day != null) now = addDays(I.start, p.day - 1) + 12 * 3600000;
    const n = dayDiff(now, I.start) + 1;
    let phase = n < 1 ? (midnight(now) >= I.openAt ? 'prep' : 'soon') : n <= I.days ? 'live' : n === I.days + 1 ? 'eid' : n <= I.days + SEASONS[id].after ? 'after' : 'closed';
    if (I.manual === 'open' && phase === 'soon') phase = 'prep';
    if (I.manual === 'closed' && !p?.on) phase = 'soon';
    if (p?.on && p.phase) phase = p.phase;
    const day = phase === 'live' ? n : phase === 'eid' || phase === 'after' || phase === 'closed' ? I.days : 0;
    return Object.assign({}, I, { now, phase, day, n, preview: !!p?.on, trusted: trusted() || !!p?.on, untilOpen: Math.max(0, I.openAt - now), untilStart: Math.max(0, I.start - now) });
  }
  const isOpen = st => st && st.phase !== 'soon';
  function dayOpen(st, d) { return st && (st.phase === 'live' ? d <= st.day : st.phase === 'eid' || st.phase === 'after' || st.phase === 'closed') }

  /* ---------- notices ---------- */
  function scheduleNotices(id = 'ramadan', text) {
    const r = window.AndroidReader; if (typeof r?.seasonSchedule !== 'function') return;
    const st = state(id); if (!st || st.preview || !st.notices || store.get('noticesOff', false)) { r.seasonSchedule('[]'); return }
    const list = [], T = t => (typeof uiTranslate === 'function' ? uiTranslate(t) : t);
    const at9 = t => t + 9 * 3600000 + 13 * 60000;
    list.push({ at: at9(st.openAt), title: T(st.journey), body: T('فُتحت الرحلة: ابدأ استعداداتك وحدّد أهدافك لرمضان') });
    for (let d = 1; d <= st.days; d++) list.push({ at: addDays(st.start, d - 1) + 4 * 3600000 + 30 * 60000, title: T(st.journey), body: (text?.(d)) || T('محطة اليوم جاهزة: ') + (typeof ar === 'function' ? ar(d) : d) });
    list.push({ at: at9(addDays(st.start, st.days)), title: T('عيدكم مبارك'), body: T('حصاد رمضان وبطاقة العيد بانتظارك') });
    r.seasonSchedule(JSON.stringify(list.filter(x => x.at > Date.now()).slice(0, 60)));
  }

  window.SeasonEngine = {
    SEASONS, state, instance, isOpen, dayOpen, trustedNow, sync, fetchJson, store, hijriOf, addDays, midnight, dayDiff,
    preview: { state: previewState, unlock: unlockPreview, set: setPreview, end: endPreview, dev: DEV },
    on(f) { listeners.add(f); return () => listeners.delete(f) }, scheduleNotices,
    get config() { return config }
  };
  setTimeout(() => sync(false), 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(false) });
})();
