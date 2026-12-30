'use strict';
/* First-run tour of Home: a gold spotlight glides between parts of the page while a short card explains
   each one. Tapping the lit part, «التالي», or swiping the card moves on. «ابدأ مع مصحفي» folds the card
   into a gold light that rises with the page back to the top of Home. Replaces the older tour in
   welcome-tour.js; the same start/finish hooks are kept (onboarding, daily tasks, notifications). */
(function () {
  const STEPS = [
    {intro: true},
    {sel: '.hl-sky-body', icon: 'sun', t: 'وقتك الآن', d: 'الصلاة الحالية، وكم باقي على اللي بعدها.', pad: 10},
    {sel: '#hl-qibla-slot', icon: 'compass', t: 'سهم القبلة', d: 'يتحرك مع جوالك ويضيء إذا اتجهت للقبلة.', tryIt: 'جرّب تلمسه', pad: 8, round: true},
    {sel: '.hl-quick', icon: 'grid', t: 'وصول سريع', d: 'المصحف والمواقيت والقبلة بلمسة، واختصار يتغيّر مع وقتك.', pad: 8},
    {sel: '.tk-cap', icon: 'trophy', t: 'مهام اليوم', d: 'أذكارك وتسبيحك ووردك في مكان واحد، وتنحسب لك أول بأول.', pad: 8, tag: 'جديد'},
    {sel: '#hl-reading', icon: 'mushafOpen', t: 'من حيث وصلت', d: 'تابع قراءتك من آخر صفحة. ضغطة مطوّلة على الآية تفتح التفسير والاستماع.', pad: 8},
    {sel: '.hx-ehsan', icon: 'heart', t: 'امتدادًا للخير.. إحسان في مصحفي', d: 'بين وردك وأذكارك، بابٌ للعطاء عبر إحسان. اضغط «تبرّع» وتبرّعك يتم من داخل التطبيق.', pad: 8, tag: 'جديد'},
    {sel: '#hl-features', icon: 'beads', t: 'المميزات', chips: ['الحج والعمرة', 'صحبة الفجر', 'وردي اليومي', 'المسبحة', 'تحدّي مصحفي'], pad: 8},
    {sel: '.glass-nav', icon: 'arrow', t: 'تنقّل بين الأقسام', nav: [['n-dua', 'الأذكار', 'أذكار اليوم والأدعية بمصادرها'], ['n-player', 'المشغل', 'القرّاء والبث المباشر والإذاعات'], ['n-more', 'المزيد', 'التنبيهات وحسابك وإعداداتك']], pad: 6, fixed: true},
    {outro: true},
  ];
  const ic = n => { try { return uiIcon(n); } catch (e) { return ''; } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const safeArea = () => window.mushafiSafeArea?.() || {top: 0, bottom: 0};
  const tap = () => { try { window.AndroidReader?.haptic?.(0); } catch (e) {} };
  let root = null, hole = null, card = null, steps = [], idx = 0, navTimer = 0, holeRect = null, moving = 0, finishing = false;

  function visibleSteps() { return STEPS.filter(s => s.intro || s.outro || document.querySelector(s.sel)); }
  const count = () => steps.length - 2;

  function build() {
    root = document.createElement('section'); root.className = 't2'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'جولة في مصحفي');
    root.innerHTML = '<div class="t2-hole"><i class="t2-pulse"></i></div><div class="t2-card" aria-live="polite"></div><div class="t2-finger"><i></i></div>';
    document.body.appendChild(root); hole = root.querySelector('.t2-hole'); card = root.querySelector('.t2-card');
    root.addEventListener('touchmove', e => { if (!e.target.closest('.t2-card')) e.preventDefault(); }, {passive: false});
    root.addEventListener('wheel', e => e.preventDefault(), {passive: false});
    root.addEventListener('click', e => {
      if (finishing) return;
      const b = e.target.closest('button');
      if (b?.classList.contains('t2-next')) { tap(); if (steps[idx].outro) finish(true); else { if (steps[idx].intro) steps = visibleSteps(); go(idx + 1); } return; }
      if (b?.classList.contains('t2-back')) { tap(); if (idx > 1) go(idx - 1); return; }
      if (b?.classList.contains('t2-skip')) { finish(false); return; }
      // tapping the lit part counts as «التالي»
      if (holeRect && !e.target.closest('.t2-card') && !steps[idx].intro && !steps[idx].outro) {
        const {left, top, width, height} = holeRect;
        if (e.clientX >= left && e.clientX <= left + width && e.clientY >= top && e.clientY <= top + height) { tap(); hole.classList.remove('hit'); void hole.offsetWidth; hole.classList.add('hit'); setTimeout(() => go(idx + 1), 260); }
      }
    });
    // swipe the card: towards the left = next, towards the right = back (right-to-left reading)
    let sx = null;
    card.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, {passive: true});
    card.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) < 50 || steps[idx].intro || steps[idx].outro) return; if (dx < 0) go(idx + 1); else if (idx > 1) go(idx - 1); }, {passive: true});
  }
  function targetRect(s) {
    const el = document.querySelector(s.sel); if (!el) return null;
    const r = el.getBoundingClientRect(), p = s.pad || 8;
    return {left: r.left - p, top: r.top - p, width: r.width + 2 * p, height: r.height + 2 * p};
  }
  function setHole(r, round) {
    holeRect = r;
    Object.assign(hole.style, {left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: round ? '50%' : '24px'});
  }
  // glide the page and the spotlight together so the part sits where the card has room
  function glideTo(s) {
    const el = document.querySelector(s.sel), se = document.scrollingElement, sa = safeArea();
    const from = holeRect || {left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0};
    let y0 = se.scrollTop, y1 = y0;
    if (el && !s.fixed) {
      const r = el.getBoundingClientRect(), room = innerHeight - sa.top - sa.bottom, want = sa.top + Math.max(16, Math.min(room * .32, (room - r.height) / 2 - 60));
      y1 = Math.max(0, Math.min(se.scrollHeight - innerHeight, y0 + r.top - (r.height > room * .55 ? sa.top + 70 : want)));
    }
    const t0 = performance.now(), D = Math.abs(y1 - y0) > 4 ? 620 : 480, my = ++moving;
    return new Promise(res => {
      const f = t => {
        if (my !== moving || !root) return res();
        const k = Math.min(1, (t - t0) / D), e = ease(k);
        se.scrollTop = y0 + (y1 - y0) * e;
        const to = targetRect(s) || from;
        setHole({left: from.left + (to.left - from.left) * e, top: from.top + (to.top - from.top) * e, width: from.width + (to.width - from.width) * e, height: from.height + (to.height - from.height) * e}, s.round && k > .5);
        if (k < 1) requestAnimationFrame(f); else res();
      };
      requestAnimationFrame(f);
    });
  }
  function progress(i) { const n = count(); return '<div class="t2-prog">' + Array.from({length: n}, (_, k) => '<i class="' + (k < i - 1 ? 'f' : k === i - 1 ? 'on' : '') + '"></i>').join('') + '</div>'; }
  function placeCard() {
    const s = steps[idx], sa = safeArea();
    if (s.intro || s.outro || !holeRect) { card.style.top = ''; card.style.bottom = ''; return; }
    const ch = card.offsetHeight || 240, r = holeRect, spaceBelow = innerHeight - sa.bottom - (r.top + r.height), spaceAbove = r.top - sa.top;
    const below = spaceBelow >= ch + 24 || spaceBelow > spaceAbove;
    root.classList.toggle('above', !below);
    if (below) { card.style.top = Math.min(innerHeight - sa.bottom - ch - 12, r.top + r.height + 14) + 'px'; card.style.bottom = 'auto'; }
    else { card.style.bottom = Math.min(innerHeight - sa.top - ch - 12, innerHeight - r.top + 14) + 'px'; card.style.top = 'auto'; }
  }
  async function go(i) {
    if (!root || i < 0 || i >= steps.length) return;
    idx = i; const s = steps[i], n = count(); clearInterval(navTimer);
    // let the card finish fading out with its own text before it shows the next step's text
    if (card.classList.contains('in')) { card.classList.remove('in'); await sleep(170); if (idx !== i || !root) return; }
    root.querySelectorAll('.t2-navglow').forEach(e => e.remove());
    root.classList.toggle('center', !!(s.intro || s.outro));
    root.querySelector('.t2-finger').classList.remove('on');
    card.classList.remove('in');
    if (s.intro) {
      card.innerHTML = '<div class="t2-logo">' + ic('moonStar') + '</div><h2>أهلًا بك في مصحفي</h2><p>جولة قصيرة تعرّفك على أهم ما في الرئيسية</p><div class="t2-meta"><span>⏱ 30 ثانية</span><span>✦ ' + n + ' خطوات</span></div><div class="t2-act"><button class="t2-skip">لاحقًا</button><button class="t2-next">ابدأ الجولة ←</button></div>';
      holeRect = null; Object.assign(hole.style, {left: '50%', top: '45%', width: '0px', height: '0px', borderRadius: '50%'});
    } else if (s.outro) {
      card.innerHTML = '<div class="t2-done"><span>✓</span>' + Array.from({length: 8}, (_, k) => '<i style="--a:' + k * 45 + 'deg"></i>').join('') + '</div><h2>كل شي جاهز ✨</h2><p>تقدر ترجع لهذي الجولة من «المزيد» في أي وقت</p><div class="t2-act"><button class="t2-next wide">ابدأ مع مصحفي ✨</button></div>';
      const r = holeRect || {left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0}; holeRect = null;
      Object.assign(hole.style, {left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px', width: '0px', height: '0px', borderRadius: '50%'});
    } else {
      let extra = '';
      if (s.chips) extra = '<div class="t2-chips">' + s.chips.map((c, k) => '<span style="--k:' + k + '">' + c + '</span>').join('') + '</div>';
      if (s.nav) extra = '<div class="t2-nav">' + s.nav.map((v, k) => '<div data-k="' + k + '"><b>' + v[1] + '</b><span>' + v[2] + '</span></div>').join('') + '</div>';
      card.innerHTML = '<div class="t2-top"><span class="t2-ic">' + ic(s.icon) + '</span><span class="t2-step">' + i + ' من ' + n + '</span>' + (s.tag ? '<span class="t2-tag">' + s.tag + '</span>' : '') + '</div><h2 tabindex="-1">' + s.t + '</h2>' + (s.d ? '<p>' + s.d + '</p>' : '') + extra +
        (s.tryIt ? '<div class="t2-try">👆 ' + s.tryIt + '</div>' : '') + progress(i) + '<div class="t2-act"><button class="t2-back" aria-label="السابق"' + (i === 1 ? ' disabled' : '') + '>→</button><button class="t2-skip">تخطّي</button><button class="t2-next">' + (i === n ? 'إنهاء' : 'التالي ←') + '</button></div>';
      await glideTo(s); if (idx !== i || !root) return;
      if (s.tryIt) { const f = root.querySelector('.t2-finger'); f.style.left = holeRect.left + holeRect.width / 2 + 'px'; f.style.top = holeRect.top + holeRect.height / 2 + 'px'; setTimeout(() => idx === i && f.classList.add('on'), 250); }
      if (s.nav) {
        let k = 0;
        const hi = () => {
          if (!root) return clearInterval(navTimer);
          card.querySelectorAll('.t2-nav>div').forEach((d, j) => d.classList.toggle('on', j === k));
          root.querySelectorAll('.t2-navglow').forEach(e => e.remove());
          const t = document.getElementById(s.nav[k][0]);
          if (t) { const b = t.getBoundingClientRect(), g = document.createElement('i'); g.className = 't2-navglow'; Object.assign(g.style, {left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px'}); root.appendChild(g); }
          k = (k + 1) % s.nav.length;
        };
        hi(); navTimer = setInterval(hi, 1100);
      }
    }
    placeCard();
    requestAnimationFrame(() => { card.classList.add('in'); card.querySelector('.t2-next')?.focus({preventScroll: true}); });
  }

  // «ابدأ مع مصحفي»: the card folds into a gold light that rises with the page to the top of Home,
  // the sky catches the light and the sections settle in one after another
  async function finish(celebrate) {
    if (!root || finishing) return; finishing = true; clearInterval(navTimer); moving++;
    const r = root;
    if (celebrate) {
      card.querySelector('.t2-next')?.classList.add('press'); await sleep(150);
      const cr = card.getBoundingClientRect(), orb = document.createElement('i'); orb.className = 't2-orb';
      Object.assign(orb.style, {left: cr.left + cr.width / 2 + 'px', top: cr.top + cr.height / 2 + 'px'});
      r.appendChild(orb); card.classList.add('fold'); r.classList.add('leaving');
      requestAnimationFrame(() => orb.classList.add('on'));
      const se = document.scrollingElement, y0 = se.scrollTop, t0 = performance.now(), D = y0 > 4 ? 1100 : 700, startY = cr.top + cr.height / 2;
      await new Promise(res => { const f = t => { const k = Math.min(1, (t - t0) / D), e = ease(k); se.scrollTop = y0 * (1 - e); const sky = document.querySelector('.hl-sky-body')?.getBoundingClientRect(); orb.style.top = startY + (((sky ? sky.top + 60 : 120)) - startY) * e + 'px'; k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
      orb.classList.add('burst');
      /* the light sweeps across the full-width sky inside its own clipped layer: clipping the sky's slot instead cut the edge-to-edge sky down to the content width and left empty strips on both sides */
      const sky = document.querySelector('.hl-sky') || document.querySelector('.hl-sky-slot'); if (sky) { const sw = document.createElement('i'); sw.className = 't2-sweep-layer'; sky.appendChild(sw); setTimeout(() => sw.remove(), 1600); }
      document.querySelectorAll('#app .hl-quick, #app .tk-cap, #app .hx-read, #app .hl-head, #app .hx-bento, #app .hx-tri, #app .hx-tools, #app .hx-play').forEach((e, k) => { e.style.setProperty('--t2k', k); e.classList.remove('t2-settle'); void e.offsetWidth; e.classList.add('t2-settle'); setTimeout(() => e.classList.remove('t2-settle'), 1700 + k * 70); });
      const hi = document.createElement('div'); hi.className = 't2-hello'; hi.textContent = 'حيّاك الله في مصحفي 🤍'; document.body.appendChild(hi);
      requestAnimationFrame(() => hi.classList.add('on')); setTimeout(() => { hi.classList.remove('on'); setTimeout(() => hi.remove(), 500); }, 2200);
      try { window.AndroidReader?.haptic?.(1); } catch (e) {}
      setTimeout(() => r.remove(), 700);
    } else {
      r.classList.add('fade'); setTimeout(() => r.remove(), 320);
    }
    root = null; holeRect = null; finishing = false;
    window.finishFirstTour(); // the outermost hook, so everything waiting for the tour's end runs
  }

  // ---- hooks kept from the older tour --------------------------------------------------------
  const previousFinish = window.finishFirstTour;
  window.startFirstTour = function () {
    if (view !== 'home' || localStorage.mushafiFirstTourPending !== '1' || window.activeSheet) return;
    document.querySelectorAll('.rate-overlay,.ac-wrap').forEach(o => o.remove()); window.whatsNew?.leave(); window.homeEdit?.leave();   // the rating prompt never sits behind the tour
    if (root || document.querySelector('.first-tour, .t2')) return;
    // the welcome screen is still fading out after «ابدأ مع مصحفي»: start once it is gone, so the two never overlap
    if (document.getElementById('wv2')) { setTimeout(() => window.startFirstTour(), 120); return; }
    steps = STEPS.slice(); build(); // the parts present are checked when the tour starts
    requestAnimationFrame(() => go(0));
  };
  window.finishFirstTour = function () { if (root) return finish(false); return previousFinish(); };
  window.replayHomeTour = function () {
    home(); localStorage.mushafiFirstTourPending = '1';
    setTimeout(() => window.startFirstTour(), 350);
  };
  const prevBack = window.handleNativeBack;
  window.handleNativeBack = function (...args) {
    if (root) { if (idx > 1 && !steps[idx].outro) go(idx - 1); else finish(false); return true; }
    return prevBack ? prevBack.apply(this, args) : false;
  };
  addEventListener('resize', () => { if (root && !steps[idx].intro && !steps[idx].outro) { const r = targetRect(steps[idx]); if (r) { setHole(r, steps[idx].round); placeCard(); } } });
})();
