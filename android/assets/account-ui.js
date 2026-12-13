'use strict';
// «حسابي والمزامنة» in the Mushafi look: glass cards, drawn gold icons, light and dark.
// Design layer only: cloud-sync.js still renders the page and owns sign-in, sync and deletion.
// This file only rearranges what it rendered and keeps every id, data-* hook and onclick in place.
(function () {
  if (typeof cloudRenderAccountBody !== 'function') return;
  const safe = f => { try { return f() } catch (e) { return '' } };
  const draw = k => safe(() => hxSvg(k)) || safe(() => uiIcon(k));
  const esc2 = s => String(s || '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const T = s => safe(() => uiTranslate(s)) || s;
  const SYNCS = [['book', 'موضع القراءة'], ['khatma', 'ختمتك'], ['bookmark', 'علاماتك'], ['scroll', 'ملاحظاتك'], ['beads', 'أذكارك'], ['sliders', 'إعداداتك']];
  const khatmaIcon = () => safe(() => hxKhatmaArt().match(/<svg[\s\S]*<\/svg>/)[0].replace('<svg ', '<svg class="hx-dsvg" '));
  const tile = ([k, l], i) => `<div class="acx-tile" style="--i:${i}"><span class="acx-ti">${k === 'khatma' ? khatmaIcon() || draw('book') : draw(k)}</span><b>${T(l)}</b></div>`;
  const initial = name => { const m = String(name || '').trim().match(/[\p{L}\p{N}]/u); return m ? m[0] : '' };
  const devices = () => `<div class="acx-dev" aria-hidden="true">
      <span class="acx-phone"><i></i></span>
      <svg class="acx-flow" viewBox="0 0 120 40"><path d="M6 14C40-2 80-2 114 14" /><path d="M114 26C80 42 40 42 6 26" /><circle r="3"><animateMotion dur="2.4s" repeatCount="indefinite" path="M6 14C40-2 80-2 114 14"/></circle><circle r="3"><animateMotion dur="2.4s" begin="1.2s" repeatCount="indefinite" path="M114 26C80 42 40 42 6 26"/></circle></svg>
      <span class="acx-tab"><i></i></span>
    </div>`;

  const prev = cloudRenderAccountBody;
  cloudRenderAccountBody = function () {
    prev.apply(this, arguments);
    const root = document.getElementById('cloud-account-body'); if (!root) return;
    root.classList.add('acx');
    const hero = root.querySelector('.cloud-profile'); if (!hero) return;
    hero.classList.add('acx-hero');
    if (cloudState.uid) {
      // avatar: the name's first letter in a gold ring that turns while syncing
      const av = hero.querySelector('.cloud-avatar');
      if (av) { const ch = initial(cloudState.name); av.className = 'cloud-avatar acx-av'; av.innerHTML = `<span class="acx-ring"></span><b>${ch ? esc2(ch) : draw('people')}</b><i class="acx-ok">${safe(() => uiIcon('check'))}</i>`; }
      const btn = hero.querySelector('.cloud-full-button'); if (btn) { const ic = btn.querySelector('.ui-icon'); if (ic) ic.classList.add('acx-spin'); }
      const t = hero.querySelector('small'); if (t) t.classList.add('acx-time');
      // what syncs: a grid of drawn tiles, then the two notes
      const info = root.querySelector('.cloud-info:not(.account-delete-card)');
      if (info && !info.querySelector('.acx-grid')) {
        info.classList.add('acx-card');
        const ps = info.querySelectorAll('p');
        const notes = [...ps].slice(1).map((p, i) => `<p class="acx-note"><span class="acx-ni">${draw(i ? 'phone' : 'cloud')}</span><span>${p.innerHTML}</span></p>`).join('');
        ps.forEach(p => p.remove());
        info.insertAdjacentHTML('beforeend', `<div class="acx-grid">${SYNCS.map(tile).join('')}</div>${notes}`);
      }
      const del = root.querySelector('.account-delete-card'); if (del) del.classList.add('acx-card', 'acx-danger');
      const out = root.querySelector('.cloud-sign-out'); if (out && !out.querySelector('.ui-icon')) out.insertAdjacentHTML('afterbegin', '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/></svg>');
    } else {
      const logo = hero.querySelector('.cloud-account-logo');
      if (logo && !hero.querySelector('.acx-dev')) { logo.classList.add('acx-logo'); logo.insertAdjacentHTML('afterend', devices()); }
      const ps = hero.querySelectorAll(':scope>p:not(.cloud-error)');
      if (ps[0]) ps[0].classList.add('acx-lead');
      if (ps[1] && !hero.querySelector('.acx-perks')) {
        ps[1].insertAdjacentHTML('beforebegin', `<div class="acx-perks">${SYNCS.slice(0, 4).map(tile).join('')}</div>`);
        ps[1].classList.add('acx-fine');
      }
      const small = hero.querySelector(':scope>small'); if (small) small.classList.add('acx-fine');
    }
    root.dataset.state = cloudState.status || '';
  };
  // keep the state on the page so the ring and the sync icon can move while syncing
  if (typeof cloudUpdateUI === 'function') {
    const up = cloudUpdateUI;
    cloudUpdateUI = function () { up.apply(this, arguments); const r = document.getElementById('cloud-account-body'); if (r) r.dataset.state = cloudState.status || ''; };
  }
})();
