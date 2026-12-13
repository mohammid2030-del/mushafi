'use strict';
/* «مصحفي» identity for the Mushaf index (surahs · juz · hizb), the khatma setup and «ختمتي»:
   glass cards, drawn gold icons, juz rings and hizb quarters. It only redraws what the pages
   already show: every id, onclick and data-* the pages rely on is kept, and no data is written. */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const JUZ = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
  const juzOfPage = p => { let j = 1; for (let i = 0; i < 30; i++) if (p >= JUZ[i]) j = i + 1; return j; };
  const loc = el => safe(() => uiLocalize(el));

  // one gold gradient for every drawing on these pages
  function defs() {
    if (document.getElementById('mgz-defs')) return;
    document.body.insertAdjacentHTML('beforeend', '<svg id="mgz-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="mgzG" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#f6e2ad"/><stop offset="1" stop-color="#b98a3e"/></linearGradient></defs></svg>');
  }
  const D = (body, s = 22, vb = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 ${vb} ${vb}" aria-hidden="true">${body}</svg>`;
  const G = 'url(#mgzG)';
  const ART = {
    star: `<svg class="mgz-star" viewBox="0 0 44 44" aria-hidden="true"><g transform="translate(22 22)"><rect x="-13.5" y="-13.5" width="27" height="27" rx="4" class="s"/><rect x="-13.5" y="-13.5" width="27" height="27" rx="4" class="s" transform="rotate(45)"/><circle r="11" class="c"/></g></svg>`,
    kaaba: D('<rect x="4" y="6" width="16" height="15" rx="2" fill="currentColor"/><path d="M4 10.5h16" stroke="#fff" stroke-opacity=".7" stroke-width="1.6"/>', 11),
    dome: D('<path d="M4 21v-7a8 8 0 0 1 16 0v7z" fill="currentColor"/><path d="M12 2.5v4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>', 11),
    book: D(`<path d="M22 12c-4-3-10-3.5-15-2v22c5-1.5 11-1 15 2z" fill="${G}"/><path d="M22 12c4-3 10-3.5 15-2v22c-5-1.5-11-1-15 2z" fill="${G}" opacity=".8"/><path d="M11 16h7M11 20h7M11 24h6M26 16h7M26 20h7M26 24h6" stroke="#fff" stroke-opacity=".75" stroke-width="1.3" stroke-linecap="round"/><path d="M12 38l20-6M32 38l-20-6" stroke="${G}" stroke-width="2.4" stroke-linecap="round"/>`, 40, 44),
    bolt: D(`<path d="M13 2L5 14h6l-1 8 8-12h-6z" fill="${G}"/>`),
    moon: D(`<path d="M15 3a9 9 0 1 0 6 14.5A7.5 7.5 0 0 1 15 3z" fill="${G}"/>`),
    cal: D(`<rect x="3" y="5" width="18" height="16" rx="3" fill="${G}"/><path d="M3 10h18" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/><path d="M8 3v4M16 3v4" stroke="${G}" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="15.5" r="2" fill="#fff" fill-opacity=".8"/>`),
    heart: D(`<path d="M12 21c-5-3-8-6.5-8-10.5a4.5 4.5 0 0 1 8-2.8 4.5 4.5 0 0 1 8 2.8C20 14.5 17 18 12 21z" fill="${G}"/>`),
    clock: D(`<circle cx="12" cy="12" r="8.5" fill="none" stroke="${G}" stroke-width="2"/><path d="M12 7.5V12l3 2" stroke="${G}" stroke-width="2" stroke-linecap="round"/>`),
    off: D(`<path d="M15 3a9 9 0 1 0 6 14.5A7.5 7.5 0 0 1 15 3z" fill="${G}"/><path d="M17.5 6.5h3l-3 3.5h3" stroke="${G}" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
    sun: D(`<circle cx="12" cy="12" r="4.6" fill="${G}"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" stroke="${G}" stroke-width="1.8" stroke-linecap="round"/>`),
    adhan: D(`<path d="M4 21v-8a8 6 0 0 1 16 0v8z" fill="${G}"/><path d="M12 3.5v3.2" stroke="${G}" stroke-width="1.8" stroke-linecap="round"/><path d="M9.5 21v-4a2.5 2.5 0 0 1 5 0v4" fill="#fff" fill-opacity=".75"/>`),
    iqama: D(`<rect x="3.5" y="11" width="17" height="10" rx="2" fill="${G}"/><path d="M6 11V8a6 6 0 0 1 12 0v3" fill="none" stroke="${G}" stroke-width="1.8"/><path d="M8 16h8" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>`),
    flame: D(`<path d="M12 22c-4 0-7-2.8-7-6.6 0-3.6 2.6-5.6 3.8-8.4.5 1.8 1.6 2.9 2.7 3.4-.3-3 .8-5.8 3.5-7.9-.2 3 1.2 4.6 2.6 6.4C19 10.7 19 12.5 19 15.4 19 19.2 16 22 12 22z" fill="${G}"/><path d="M12 21c-1.8 0-3-1.2-3-2.9 0-1.8 1.4-2.6 2.2-4 .7 1.3 1.4 1.8 2.3 2.1.6.5 1.5 1.1 1.5 1.9 0 1.7-1.2 2.9-3 2.9z" fill="#fff" fill-opacity=".6"/>`, 26),
    pages: D(`<rect x="5" y="3" width="14" height="18" rx="2.5" fill="${G}"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4.5" stroke="#fff" stroke-opacity=".8" stroke-width="1.5" stroke-linecap="round"/>`, 26),
    days: D(`<rect x="3" y="5" width="18" height="16" rx="3" fill="${G}"/><path d="M3 10h18" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/><path d="M8 3v4M16 3v4" stroke="${G}" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="15.5" r="2" fill="#fff" fill-opacity=".8"/>`, 26),
    flag: D(`<path d="M6 21V4" stroke="${G}" stroke-width="2" stroke-linecap="round"/><path d="M6 4h11l-2.5 4L17 12H6z" fill="${G}"/>`, 18),
    goal: D(`<path d="M12 2.5l2.6 5.6 6.1.7-4.5 4.1 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.1 6.1-.7z" fill="${G}"/>`, 18),
    plan: D(`<circle cx="12" cy="12" r="8.5" fill="none" stroke="${G}" stroke-width="2"/><path d="M12 7.5V12l3 2" stroke="${G}" stroke-width="2" stroke-linecap="round"/>`, 18),
    bell: D(`<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" fill="${G}"/><path d="M10 20.5a2 2 0 0 0 4 0" stroke="${G}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`, 18),
    check: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    arrow: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'
  };
  const star = n => `${ART.star}<b>${n}</b>`;
  const plan = () => safe(() => { const p = khatmaLoad(); return p ? (safe(() => khatmaSyncCursor(p)) || p) : null; });
  const readPages = p => new Set(Object.keys(p?.read || {}).map(Number));
  const mark = () => { defs(); app.classList.add('mgz'); };
  // any other page drops the look
  const prevEnter = window.enterSection;
  if (typeof prevEnter === 'function') {
    window.enterSection = enterSection = function (...args) { app.classList.remove('mgz'); return prevEnter.apply(this, args); };
  }

  /* -------------------------------------------------------- Mushaf index */
  const prevRender = window.renderQuranResults;
  if (typeof prevRender === 'function') {
    window.renderQuranResults = renderQuranResults = function (query, ...rest) {
      const r = prevRender.call(this, query, ...rest);
      safe(() => indexLook(String(query || '').trim()));
      return r;
    };
  }
  function indexLook(q) {
    const el = document.getElementById('quran-results'); if (!el) return;
    mark();
    const tab = typeof quranTab !== 'undefined' ? quranTab : 'surahs';
    el.querySelectorAll('.index-number.mq-oct').forEach(n => { if (n.querySelector('.mgz-star')) return; const v = n.textContent.trim(); n.classList.add('mgz-num'); n.innerHTML = star(v); });
    el.querySelectorAll('.mq-rv').forEach(t => { if (!t.querySelector('svg')) t.insertAdjacentHTML('afterbegin', t.classList.contains('mk') ? ART.kaaba : ART.dome); });
    const count = el.querySelector('.list-count');
    if (tab === 'surahs') {
      if (count && !count.querySelector('span')) { count.innerHTML = `<b>${count.textContent}</b><span>مرتبة حسب المصحف</span>`; }
      const lr = safe(() => lastReading());
      if (!q && lr && lr.page && !el.querySelector('.mgz-cont')) {
        const c = chapters[(lr.c || 1) - 1], v = (lr.key || '1:1').split(':')[1];
        el.insertAdjacentHTML('afterbegin', `<button type="button" class="mgz-cont mgz-glass"><span class="mgz-cont-art">${ART.book}</span><span class="t"><small>تابع القراءة</small><b>${c ? c.name_arabic : ''} · الآية ${v}</b><span>صفحة ${lr.page} · الجزء ${lr.juz || juzOfPage(lr.page)}</span></span><span class="mgz-go">${ART.arrow}</span></button>`);
        el.querySelector('.mgz-cont').onclick = () => safe(() => showPage(lr.page));
      }
    } else if (tab === 'juz') {
      const p = plan(), sec = el.querySelector('.mq-sec span');
      if (sec && p) sec.textContent = 'الدائرة تُظهر تقدّم ختمتك';
      const C = 2 * Math.PI * 25;
      el.querySelectorAll('.mq-j').forEach(b => {
        if (b.querySelector('.mgz-ring')) return;
        const f = Math.max(0, Math.min(1, (parseFloat(b.style.getPropertyValue('--f')) || 0) / 100)), n = b.querySelector('b')?.textContent || '';
        const [c, v] = (b.dataset.key || '1:1').split(':').map(Number), ch = chapters[c - 1];
        b.innerHTML = `<span class="mgz-ring"><svg viewBox="0 0 58 58" aria-hidden="true"><circle cx="29" cy="29" r="25" class="bg"/><circle cx="29" cy="29" r="25" class="fg" style="stroke-dasharray:${(C * f).toFixed(1)} ${C.toFixed(1)}"/></svg><b>${n}</b></span><strong>${ch ? ch.name_arabic : ''}</strong><small>${v > 1 ? 'من الآية ' + v : 'من البداية'}</small>`;
      });
    } else if (tab === 'hizb') {
      if (count && !count.querySelector('span')) count.innerHTML = `<b>${count.textContent}</b><span>كل جزء حزبان · كل حزب أربعة أرباع</span>`;
      const p = plan(), read = readPages(p), here = p ? p.position : safe(() => lastReading()?.page) || 0;
      const rows = [...el.querySelectorAll('.index-row')], pages = rows.map(r => +(r.querySelector('.mq-pg b')?.textContent || 0));
      rows.forEach((row, i) => {
        const a = pages[i];
        const end = (!q && pages[i + 1]) ? pages[i + 1] - 1 : Math.min(604, a + 9);
        if (a && here >= a && here <= end) row.classList.add('cur');
        const t = row.querySelector('.index-title'); if (!t || t.querySelector('.mgz-qs') || !a) return;
        const span = end - a + 1, qs = [0, 1, 2, 3].map(k => { const s = a + Math.floor(span * k / 4), e = a + Math.floor(span * (k + 1) / 4) - 1; let all = e >= s; for (let x = s; x <= e; x++) if (!read.has(x)) { all = false; break; } return `<i class="${all ? 'f' : ''}"></i>`; }).join('');
        t.insertAdjacentHTML('beforeend', `<span class="mgz-qs" aria-hidden="true">${qs}</span>`);
      });
      if (!q) {
        const list = el.querySelector('.content-card.index-list');
        if (list && !el.querySelector('.mgz-hz')) {
          const wrap = document.createElement('div'); wrap.className = 'mgz-hzs';
          for (let i = 0; i < rows.length; i += 2) {
            const card = document.createElement('div'); card.className = 'mgz-hz mgz-glass';
            const from = rows[i].querySelector('.index-title small')?.textContent || '';
            card.innerHTML = `<div class="mgz-hz-h"><b>الجزء ${i / 2 + 1}</b><span>${from}</span></div>`;
            card.append(rows[i]); if (rows[i + 1]) card.append(rows[i + 1]);
            wrap.append(card);
          }
          list.replaceWith(wrap);
        }
      }
    }
    loc(el);
  }

  /* -------------------------------------------------------- khatma setup */
  const DUR_ICON = {7: 'bolt', 15: 'cal', 30: 'moon', 40: 'cal', 60: 'heart', 0: 'clock'};
  const REM_ICON = {off: 'off', daily: 'sun', before: 'adhan', after: 'iqama'};
  const prevSetup = window.khatmaSetup;
  if (typeof prevSetup === 'function') {
    const w = function (step = 0, editing = false) {
      const r = prevSetup.apply(this, arguments);
      safe(() => setupLook(step, editing));
      return r;
    };
    if (prevSetup.navWrapped) w.navWrapped = true;
    window.khatmaSetup = w; safe(() => { khatmaSetup = w; });
  }
  function setupLook(step, editing) {
    const root = document.getElementById('khatma-setup-content'); if (!root) return;
    mark();
    if (step === 0) {
      const em = root.querySelector('.khatma-welcome .khatma-emblem');
      if (em) em.outerHTML = `<div class="mgz-hero" aria-hidden="true"><span class="halo"></span><span class="disc mgz-glass"></span>${ART.book.replace('width="40" height="40"', 'width="76" height="76"')}<i class="orb" style="top:6px;left:16px"></i><i class="orb" style="bottom:14px;right:2px;width:4px;height:4px"></i><i class="orb" style="top:30px;right:-6px;width:5px;height:5px"></i></div>`;
      const bq = root.querySelector('.khatma-welcome blockquote');
      if (bq && !bq.querySelector('.qm')) { bq.classList.add('mgz-glass'); bq.insertAdjacentHTML('afterbegin', '<span class="qm" aria-hidden="true">”</span>'); }
    } else if (step === 1) {
      root.querySelectorAll('.mq-dur [data-d]').forEach(b => {
        if (!b.querySelector('.mgz-ic')) b.insertAdjacentHTML('afterbegin', `<span class="mgz-ic">${ART[DUR_ICON[b.dataset.d] || 'cal']}</span>`);
        if (!b.querySelector('.mgz-ck')) b.insertAdjacentHTML('beforeend', `<span class="mgz-ck">${ART.check}</span>`);
        b.classList.add('mgz-glass');
      });
      planLook();
    } else {
      root.querySelectorAll('.khatma-choice').forEach(l => {
        l.classList.add('mgz-glass');
        const v = l.querySelector('input')?.value;
        if (!l.querySelector('.mgz-ic')) l.querySelector('span')?.insertAdjacentHTML('beforebegin', `<span class="mgz-ic">${ART[REM_ICON[v] || 'bell']}</span>`);
        if (!l.querySelector('.mgz-rd')) l.insertAdjacentHTML('beforeend', `<span class="mgz-rd">${ART.check}</span>`);
      });
      const note = root.querySelector(':scope > .small-note');
      if (note && !note.classList.contains('mgz-note')) { note.classList.add('mgz-note', 'mgz-glass'); note.insertAdjacentHTML('afterbegin', ART.bell); }
    }
  }
  const prevPreview = window.khatmaPlanPreview;
  if (typeof prevPreview === 'function') {
    window.khatmaPlanPreview = khatmaPlanPreview = function (...args) { const ok = prevPreview.apply(this, args); safe(planLook); return ok; };
  }
  function planLook() {
    const box = app.querySelector('.mq-plan'); if (!box || !box.firstChild) return;
    box.classList.add('mgz-glass');
    const h = box.querySelector('.h'); if (h && !h.querySelector('svg')) h.insertAdjacentHTML('afterbegin', ART.book.replace('width="40" height="40"', 'width="18" height="18"'));
    const cal = box.querySelector('.mq-cal'); if (!cal) return;
    const days = +(cal.lastElementChild?.textContent || 0) || (khatmaDraft?.days || 30);
    const marks = [0, .25, .5, .75, 1].map((x, i) => `<i style="right:calc(${x * 100}% - ${x * 12}px)"></i><span style="right:calc(${x * 100}% - ${x * 12}px + 6px)">${i === 0 ? 'اليوم' : i === 4 ? 'الختم' : Math.max(1, Math.round(days * x))}</span>`).join('');
    cal.outerHTML = `<div class="mgz-tl" aria-hidden="true">${marks}</div>`;
    loc(box);
  }

  /* ------------------------------------------------------------ ختمتي */
  const prevHome = window.khatmaHome;
  if (typeof prevHome === 'function') {
    const w = function (...args) { const r = prevHome.apply(this, args); safe(homeLook); return r; };
    if (prevHome.navWrapped) w.navWrapped = true;
    window.khatmaHome = w; safe(() => { khatmaHome = w; });
  }
  function homeLook() {
    if (view !== 'khatma') return;
    mark();
    app.querySelectorAll('.mq-kh,.mq-today').forEach(e => e.classList.add('mgz-glass'));
    const mini = app.querySelectorAll('.mq-mini > div');
    ['flame', 'pages', 'days'].forEach((k, i) => {
      const d = mini[i]; if (!d || d.querySelector('.mgz-ic')) return;
      d.classList.add('mgz-glass');
      const b = d.querySelector('b'); if (b) b.textContent = b.textContent.replace('🔥', '').trim();
      d.insertAdjacentHTML('afterbegin', `<span class="mgz-ic">${ART[k]}</span>`);
    });
    const dates = app.querySelector('.khatma-dates');
    if (dates) { dates.classList.add('mgz-glass'); [...dates.children].filter(r => r.querySelector('strong')).forEach((r, i) => { if (!r.querySelector('.mgz-ic')) r.insertAdjacentHTML('afterbegin', `<span class="mgz-ic">${ART[['flag', 'goal', 'plan'][i] || 'plan']}</span>`); }); }
    const rem = app.querySelector('.khatma-reminder');
    if (rem) { rem.classList.add('mgz-glass'); const sv = rem.querySelector(':scope > div > svg'); if (sv) sv.outerHTML = `<span class="mgz-ic">${ART.bell}</span>`; }
    app.querySelectorAll('.khatma-bottom-actions .action').forEach(b => b.classList.add('mgz-glass'));
    loc(app);
  }
})();
