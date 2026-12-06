'use strict';
/* The listening screen in «المشغل»'s identity: ivory (light) or black-and-gold (dark) room, the reciter's portrait
   in a turning gold ring, the verse on a calm card, a gold transport, Western digits outside the Quran text.
   Everything that plays, seeks, follows verses or shows tafsir is the existing player's own (surah-player.js,
   recitation-player.js, listening-tafsir.js); this file only dresses it and keeps the numbers Western. */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const W = t => String(t).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const westernize = root => {
    if (!root) return;
    root.querySelectorAll('[data-full-position],[data-full-duration],.full-surah-verse-number,[data-recitation-reference],[data-full-status],.full-surah-buttons [data-full-back],.full-surah-buttons [data-full-forward],[data-recitation-mode-label]').forEach(el => {
      if (el.querySelector('svg')) { el.childNodes.forEach(n => { if (n.nodeType === 3 && /[٠-٩]/.test(n.nodeValue)) n.nodeValue = W(n.nodeValue); }); return; }
      if (/[٠-٩]/.test(el.textContent)) el.textContent = W(el.textContent);
    });
  };
  function dress() {
    const root = document.querySelector('.full-surah-player'); if (!root || root.classList.contains('lv2')) return root;
    root.classList.add('lv2');
    const back = root.querySelector('#listen-back'); if (back) { back.innerHTML = safe(() => uiIcon('back')) || back.innerHTML; back.setAttribute('aria-label', 'رجوع'); }
    const small = root.querySelector('.listen-heading small'); if (small) small.innerHTML = '<i class="lv2-live"></i><span data-lv2-state>الاستماع</span>';
    // ±10 seconds as clear icons with the number
    const b = root.querySelector('[data-full-back]'), f = root.querySelector('[data-full-forward]');
    if (b) b.innerHTML = '<svg viewBox="0 0 24 24" class="lv2-skip"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg><b>10</b>';
    if (f) f.innerHTML = '<svg viewBox="0 0 24 24" class="lv2-skip"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4h-4"/></svg><b>10</b>';
    root.insertAdjacentHTML('afterbegin', '<div class="lv2-bg" aria-hidden="true"><i></i><i></i></div>');
    return root;
  }
  function paint() {
    const root = document.querySelector('.full-surah-player.lv2'); if (!root) return;
    const playing = surahState.status === 'playing', loading = surahState.status === 'loading';
    root.classList.toggle('lv2-on', playing);
    const st = root.querySelector('[data-lv2-state]'); if (st) st.textContent = playing ? 'يُتلى الآن' : loading ? 'جارٍ التجهيز' : surahState.status === 'paused' ? 'متوقف مؤقتًا' : 'الاستماع';
    westernize(root);
  }
  const prevHome = window.fullSurahPlayerHome;
  window.fullSurahPlayerHome = fullSurahPlayerHome = function (...a) { const r = prevHome.apply(this, a); dress(); paint(); return r; };
  const prevUpd = window.updateFullSurahUI;
  window.updateFullSurahUI = updateFullSurahUI = function (...a) { const r = prevUpd.apply(this, a); if (view === 'surah-listen') { dress(); paint(); } return r; };
})();
