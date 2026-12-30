'use strict';
/* Home: countdown to the next season of good (Ramadan, then the ten days of Dhul Hijjah), drawn straight on the page
   under the next-prayer bar, with hanging lanterns. Tapping a lantern (or «فضل …») lights it and shows one virtue
   with its source in place. The open state is never kept: it folds back when the section leaves the screen,
   when Home is left, and on every new start. Dates are Umm al-Qura with the user's Hijri adjustment. */
(function () {
  if (typeof homeLayout !== 'function') return;
  const SEASONS = {
    ramadan: {
      m: 9, kick: 'رمضان يقترب', unit: 'على رمضان', btn: 'فضل رمضان', name: 'رمضان',
      ayah: 'شَهْرُ رَمَضَانَ الَّذِي أُنزِلَ فِيهِ الْقُرْآنُ', ref: 'سورة البقرة: ١٨٥',
      items: [
        ['المغفرة', 'مغفرة الذنوب', 'من صام رمضان إيمانًا واحتسابًا غُفر له ما تقدّم من ذنبه', 'صحيح البخاري ٣٨ · صحيح مسلم ٧٦٠'],
        ['الجنة', 'أبواب الجنة', 'إذا جاء رمضان فُتّحت أبواب الجنة، وغُلّقت أبواب النار، وصُفّدت الشياطين', 'صحيح البخاري ١٨٩٩ · صحيح مسلم ١٠٧٩'],
        ['الريّان', 'باب الريّان', 'إن في الجنة بابًا يقال له الريّان، يدخل منه الصائمون يوم القيامة، لا يدخل منه أحد غيرهم', 'صحيح البخاري ١٨٩٦ · صحيح مسلم ١١٥٢'],
        ['القيام', 'قيام رمضان', 'من قام رمضان إيمانًا واحتسابًا غُفر له ما تقدّم من ذنبه', 'صحيح البخاري ٣٧ · صحيح مسلم ٧٥٩']
      ]
    },
    dhul: {
      m: 12, kick: 'موسم خير يقترب', unit: 'على عشر ذي الحجة', btn: 'فضل العشر', name: 'عشر ذي الحجة',
      ayah: 'وَالْفَجْرِ ۝ وَلَيَالٍ عَشْرٍ', ref: 'سورة الفجر: الآيتان ١ و٢',
      items: [
        ['العشر', 'أفضل الأيام', 'ما من أيام العمل الصالح فيهن أحب إلى الله من هذه الأيام العشر', 'جامع الترمذي ٧٥٧، وأصله في صحيح البخاري ٩٦٩'],
        ['عرفة', 'صيام عرفة', 'صيام يوم عرفة أحتسب على الله أن يكفّر السنة التي قبله والسنة التي بعده', 'صحيح مسلم ١١٦٢'],
        ['العتق', 'يوم العتق', 'ما من يوم أكثر من أن يُعتق الله فيه عبدًا من النار من يوم عرفة', 'صحيح مسلم ١٣٤٨'],
        ['الأضحية', 'الأضحية', 'ضحّى النبي ﷺ بكبشين أملحين أقرنين، ذبحهما بيده، وسمّى وكبّر', 'صحيح البخاري ٥٥٦٥ · صحيح مسلم ١٩٦٦']
      ]
    }
  };
  const SPOTS = [[9, 62], [25, 38], [75, 40], [91, 64]];
  let open = -1, cache = null;

  function hijri(date) {
    try {
      if (typeof ppHijri === 'function') return ppHijri(date);
      const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }).formatToParts(new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12)));
      const get = t => +(parts.find(p => p.type === t)?.value || '').replace(/\D/g, '');
      return { d: get('day'), m: get('month'), y: get('year') };
    } catch (e) { return null }
  }
  /* the next first day of Ramadan or Dhul Hijjah; nothing while one of them is running */
  function nextSeason() {
    const now = new Date(), key = now.toDateString() + '|' + (localStorage.hijriOffset || '0');
    if (cache && cache.key === key) return cache.v;
    let v = null;
    const h0 = hijri(now);
    if (h0 && !(h0.m === 9) && !(h0.m === 12 && h0.d <= 10)) {
      for (let i = 1; i <= 400; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), h = hijri(d);
        if (!h) break;
        if (h.d === 1 && (h.m === 9 || h.m === 12)) { v = { id: h.m === 9 ? 'ramadan' : 'dhul', at: d.getTime(), h }; break }
      }
    }
    cache = { key, v };
    return v;
  }
  const pad = n => String(n).padStart(2, '0');
  function parts(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 86400), Math.floor(s % 86400 / 3600), Math.floor(s % 3600 / 60), s % 60] }
  const T = t => (typeof uiTranslate === 'function' ? uiTranslate(t) : t);

  function lantern(i, lit) {
    return `<svg class="sh-lsvg" width="34" height="64" viewBox="0 0 34 64" aria-hidden="true">
      <path d="M13 1h8l-1 3h-6z" fill="url(#shG)"/><path d="M9 4h16c0 3-2 5-8 5S9 7 9 4z" fill="url(#shG)"/>
      <path d="M8 10h18l3 6c1 9 0 20-3 27H8C5 36 4 25 5 16z" fill="${lit ? 'url(#shLit)' : 'url(#shG)'}"${lit ? '' : ' opacity=".9"'}/>
      <path d="M8 10h18l3 6c1 9 0 20-3 27H8C5 36 4 25 5 16z" fill="none" stroke="url(#shG)" stroke-width="1.4"/>
      <path d="M17 13c3 4 5 9 5 15 0 6-2 10-5 10s-5-4-5-10c0-6 2-11 5-15z" fill="#fff4d6" opacity="${lit ? 1 : .55}"/>
      <path d="M10.5 16v22M23.5 16v22" stroke="${lit ? 'rgba(160,110,40,.55)' : 'rgba(255,255,255,.5)'}" stroke-width="1"/>
      <path d="M7 43h20l-3 5H10z" fill="url(#shG)"/><path d="M15 48h4l-.6 6h-2.8z" fill="url(#shG)"/><circle cx="17" cy="57" r="2.2" fill="url(#shG)"/></svg>`;
  }
  const MOON = '<svg width="64" height="64" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3.5a8.5 8.5 0 1 0 6.5 13.6A7 7 0 0 1 14 3.5z" fill="url(#shG)"/><path d="M18.5 4.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" fill="url(#shG)"/></svg>';
  const CHEV_R = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
  const CHEV_L = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
  const SHARE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/></svg>';
  const COPY = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
  const FOLD = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>';

  function markup() {
    const nx = nextSeason(); if (!nx) return '';
    const S = SEASONS[nx.id], [d, h, m, s] = parts(nx.at - Date.now());
    const lit = open;
    const lns = SPOTS.map(([x, len], i) => `<button class="sh-ln${lit === i ? ' lit' : ''}" style="left:${x}%;--d:${(i * 0.7).toFixed(1)}s" onclick="seasonOpen(${i})" aria-label="${S.items[i][1]}"><span class="sh-str" style="height:${len}px"></span>${lantern(i, lit === i)}<span class="sh-lab">${S.items[i][0]}</span></button>`).join('');
    const head = `<div class="sh-lns" aria-hidden="false"><span class="sh-moon">${MOON}</span>${lns}</div>`;
    if (lit < 0) return `<section class="sh-season" id="sh-season" data-id="${nx.id}" data-at="${nx.at}">${head}
      <span class="sh-kick">${S.kick}</span>
      <div class="sh-days"><b data-sh="d">${d}</b><span><span>يومًا</span><small>${S.unit}</small></span></div>
      <div class="sh-hms"><div><b data-sh="h">${pad(h)}</b><small>ساعة</small></div><div><b data-sh="m">${pad(m)}</b><small>دقيقة</small></div><div class="s"><b data-sh="s">${pad(s)}</b><small>ثانية</small></div></div>
      <p class="sh-ayah" lang="ar" dir="rtl" translate="no"><span class="br">﴿</span>${S.ayah}<span class="br">﴾</span><small><span>${S.ref}</span> · <bdi>${T('{0} {1} {2} هـ (تقديري)').replace('{0}', ar(1)).replace('{1}', T(S.name === 'رمضان' ? 'رمضان' : 'ذو الحجة')).replace('{2}', ar(nx.h.y))}</bdi></small></p>
      <button class="sh-cta" onclick="seasonOpen(0)"><span class="sp">✦</span><span>${S.btn}</span></button>
      <span class="sh-hint">أو المس أي فانوس ليضيء لك فضلًا</span>
    </section>`;
    const it = S.items[lit];
    return `<section class="sh-season open" id="sh-season" data-id="${nx.id}" data-at="${nx.at}">${head}
      <div class="sh-mini"><b data-sh="d">${d}</b> <span>يومًا</span> <span>${S.unit}</span> · <bdi dir="ltr" data-sh="hms">${pad(h)}:${pad(m)}:${pad(s)}</bdi></div>
      <div class="sh-vt" dir="rtl">
        <span class="sh-t">${it[1]}</span>
        <q class="ui-hadith">${it[2]}</q>
        <span class="sh-src">${it[3]}</span>
        <div class="sh-nav"><button onclick="seasonOpen(${(lit + 3) % 4})" aria-label="السابق">${CHEV_R}</button><span class="sh-dots">${S.items.map((_, k) => `<button class="${k === lit ? 'on' : ''}" onclick="seasonOpen(${k})" aria-label="${S.items[k][1]}"></button>`).join('')}</span><button onclick="seasonOpen(${(lit + 1) % 4})" aria-label="التالي">${CHEV_L}</button></div>
        <div class="sh-acts"><button onclick="seasonShare()">${SHARE}<span>مشاركة</span></button><button onclick="seasonCopy()">${COPY}<span>نسخ</span></button><button onclick="seasonOpen(-1)">${FOLD}<span>طيّ</span></button></div>
      </div>
    </section>`;
  }
  function defs() {
    if (document.getElementById('sh-defs')) return;
    document.body.insertAdjacentHTML('beforeend', '<svg id="sh-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="shG" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#f6e2ad"/><stop offset="1" stop-color="#b98a3e"/></linearGradient><radialGradient id="shLit" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#fff3c8"/><stop offset=".6" stop-color="#f6c86a"/><stop offset="1" stop-color="#d1913a"/></radialGradient></defs></svg>');
  }
  let observer = null;
  function render() {
    const old = document.getElementById('sh-season');
    const html = markup();
    if (!html) { old?.remove(); return }
    const box = document.createElement('div'); box.innerHTML = html; const node = box.firstElementChild;
    if (old) old.replaceWith(node);
    else { const slot = app.querySelector('.hl-sky-slot'); if (!slot) return; slot.after(node) }
    try { uiLocalize?.(node) } catch (e) {}
    bindSwipe(node); watch(node);
  }
  function watch(node) {
    if (!('IntersectionObserver' in window)) return;
    observer?.disconnect();
    // While the card is out of view its lanterns and glow pause (home-layout.css .hx-off) and resume from the same frame.
    observer = new IntersectionObserver(es => { for (const e of es) { e.target.classList.toggle('hx-off', !e.isIntersecting); if (!e.isIntersecting && open >= 0) { open = -1; render() } } }, { threshold: 0 });
    observer.observe(node);
  }
  function bindSwipe(node) {
    const vt = node.querySelector('.sh-vt'); if (!vt) return;
    let x0 = null, y0 = 0;
    vt.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY }, { passive: true });
    vt.addEventListener('touchend', e => {
      if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) seasonOpen((open + (dx > 0 ? 1 : 3)) % 4);
    }, { passive: true });
  }
  window.seasonOpen = function (i) {
    open = i;
    try { window.AndroidReader?.haptic?.(0) } catch (e) {}
    render();
  };
  function current() { const nx = nextSeason(); return nx && open >= 0 ? SEASONS[nx.id].items[open] : null }
  function shareText() { const it = current(); return it ? `${it[1]}\n«${it[2]}»\n${it[3]}\n\n${T('من تطبيق مصحفي')}` : '' }
  window.seasonShare = async function () {
    const text = shareText(); if (!text) return;
    try { if (window.AndroidReader?.shareText) { AndroidReader.shareText(text); return } if (navigator.share) { await navigator.share({ text }); return } } catch (e) { return }
    window.seasonCopy();
  };
  window.seasonCopy = async function () {
    const text = shareText(); if (!text) return;
    try { if (window.AndroidReader?.copyText) AndroidReader.copyText(text); else await navigator.clipboard.writeText(text); showSmallNotice?.('تم النسخ') } catch (e) {}
  };
  function tick() {
    if (document.hidden || view !== 'home') return;
    const node = document.getElementById('sh-season'); if (!node) return;
    const at = +node.dataset.at; if (at <= Date.now()) { cache = null; render(); return }
    const [d, h, m, s] = parts(at - Date.now());
    const set = (k, v) => { const e = node.querySelector(`[data-sh="${k}"]`); if (e && e.textContent !== v) e.textContent = v };
    set('d', String(d)); set('h', pad(h)); set('m', pad(m)); set('s', pad(s)); set('hms', `${pad(h)}:${pad(m)}:${pad(s)}`);
  }
  const prevLayout = homeLayout;
  homeLayout = function (...args) {
    const fresh = !app.querySelector('.hl-sky');
    const r = prevLayout.apply(this, args);
    if (view === 'home') { if (fresh) open = -1; defs(); try { render() } catch (e) { console.error(e) } }
    return r;
  };
  setInterval(tick, 1000);
  if (typeof view !== 'undefined' && view === 'home' && app.querySelector('.hl-sky-slot')) { defs(); render() }
})();
