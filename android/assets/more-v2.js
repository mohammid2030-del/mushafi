'use strict';
/* «المزيد» — your day at a glance (ward, khatma, tasbih rings) on the account card, tools that show
   their own live number, a visual theme picker, and tidy groups for settings, sharing and the developer.
   Every action is the old page's own function. */
(function () {
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const I = n => safe(() => uiIcon(n)) || '';
  const W = t => String(t).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

  function day() {
    const w = safe(() => wardStats()) || { today: 0, goal: 5 };
    const k = safe(() => { const p = khatmaLoad(); return p ? khatmaStats(p) : null; });
    const sb = safe(() => { const s = readJSON('sebha', {}); return s.day === localDay() ? +s.todayTotal || 0 : 0; }) || 0;
    return { w, k, sb };
  }
  function ring(f, done) {
    const r = 17, c = 2 * Math.PI * r;
    return `<svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="${r}" class="bg"/><circle cx="21" cy="21" r="${r}" class="fg${done ? ' done' : ''}" style="stroke-dasharray:${c.toFixed(1)};stroke-dashoffset:${c.toFixed(1)}" data-to="${(c * (1 - Math.min(1, f))).toFixed(1)}"/></svg>`;
  }

  /* The look changes in place, under a veil (see below), and no icon is drawn again. A View Transition
     cross-fade was used before, but its snapshot leaves out the glass tiles (backdrop-filter) on iOS and some
     Android web views, so the tools vanished and came back. */
  let themeTimer = 0;
  /* Each card and tool comes in once. When its entrance is over the animation is taken off, so a change of
     look or text size (which makes WebKit rebuild the styles) can never replay it from invisible. */
  safe(() => app.addEventListener('animationend', e => { if (e.animationName === 'moIn' && !e.pseudoElement) e.target.classList.add('mo-in-done'); }));
  function themeFade(v) {
    if (!['light', 'dark', 'system'].includes(v)) return;
    const swap = () => { try { localStorage.themeMode = v; } catch (e) {} safe(() => applyAppTheme()); };
    // perf-lab (internal builds only) records which way the change actually ran; absent everywhere else.
    const ran = m => safe(() => typeof window.perfLabThemeRan === 'function' && window.perfLabThemeRan(m));
    const still = safe(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (still) { ran('instant'); return swap(); }
    // Android: the old look cross-fades into the new one (View Transitions, drawn by the compositor; no blank screen, the
    // glass shown throughout), chosen after the S25 Ultra trials; where the web view lacks it, the veil below.
    // iPhone and iPad keep the veil until their own trials. Internal test builds (More › «اختبار سلاسة الواجهة»,
    // perf-lab.js) may pick either of the two to compare on the device.
    const h = document.documentElement;
    const ios = window.MushafiPlatform === 'ios' || h.classList.contains('platform-ios');
    const mode = safe(() => typeof window.perfLabThemeMode === 'function' && window.perfLabThemeMode()) || (ios ? 'veil' : 'vt');
    if (mode === 'vt' && typeof document.startViewTransition === 'function') {
      h.classList.add('theme-fading');
      const t = safe(() => document.startViewTransition(() => { h.classList.add('theme-swap'); swap(); }));
      const done = () => h.classList.remove('theme-fading', 'theme-swap');
      if (!t) { done(); ran('instant'); return swap(); }
      ran('vt');
      t.ready.catch(() => {}).then(() => requestAnimationFrame(() => h.classList.remove('theme-swap')));
      t.finished.catch(() => {}).then(done);
      return;
    }
    // A veil in the new look's own background covers the screen (opacity only: the compositor draws it), the look is
    // swapped under it in one style pass, then the veil lifts. Nothing is ever seen half in one look and half in the
    // other, no text passes through its background's colour, and the style pass happens while the screen is still.
    // (Easing every element's colours instead cost one long style pass plus a restyle of the whole page each frame.)
    const dark = v === 'dark' || (v === 'system' && !!safe(() => autoThemeIsDark()));
    safe(() => document.querySelector('.theme-veil')?.remove());
    const veil = document.createElement('div');
    if (typeof veil.animate !== 'function') { ran('instant'); return swap(); }
    ran('veil');
    veil.className = 'theme-veil' + (dark ? ' to-dark' : ''); veil.setAttribute('aria-hidden', 'true');
    document.body.appendChild(veil);
    let under = false;
    const lift = () => { const a = veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }); a.onfinish = () => veil.remove(); setTimeout(() => veil.remove(), 1200); };
    // While the look swaps, the elements' own colour transitions (the tab bar's labels, for one) are held, so
    // nothing is still fading across when the veil lifts.
    const change = () => { if (under) return; under = true; h.classList.add('theme-swap'); swap(); requestAnimationFrame(() => requestAnimationFrame(() => { h.classList.remove('theme-swap'); lift(); })); };
    const cover = veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    cover.onfinish = change; setTimeout(change, 450);
  }

  const prev = window.moreHome;
  // Internal test builds only (MushafiInternalBuild): switch the star and rays drawing between the original and the
  // composited one; the page reloads, since the choice is read once at start.
  window.moInternalSvgToggle = function () {
    if (window.MushafiInternalBuild !== true) return;
    try { if (localStorage.hxFxIOS === '1') localStorage.removeItem('hxFxIOS'); else localStorage.hxFxIOS = '1'; } catch (e) { return; }
    location.reload();
  };
  // Internal test builds only: the launch screen's minimum, 1.5 / 2 / 2.5 / 3 / 5 s (5 s is the production value). Saved by the
  // app (Android: StartupTrace, iOS: LaunchCurtain) and applied from the next start; ready is still required either way.
  const moInternal = () => window.MushafiInternalBuild === true || safe(() => window.AndroidReader?.internalBuild?.() === true) === true;
  const moLaunchChoices = [1500, 2000, 2500, 3000, 5000];
  let moLaunchChosen = 0;
  const moLaunchMs = () => moLaunchChosen || Number(safe(() => window.AndroidReader?.launchMinimum?.())) || 5000;
  const moLaunchLabel = ms => `<span class="mo-val"><bdi dir="ltr">${ms / 1000}</bdi> ث</span>`;
  window.moInternalLaunchMinimum = function () {
    const R = window.AndroidReader; if (!moInternal() || typeof R?.setLaunchMinimum !== 'function') return;
    const now = moLaunchMs(), next = moLaunchChoices[(moLaunchChoices.indexOf(now) + 1) % moLaunchChoices.length];
    R.setLaunchMinimum(next); moLaunchChosen = next;
    safe(() => showSmallNotice('مدة المقدمة ' + next / 1000 + ' ث · تُطبّق عند التشغيل التالي'));
    moreHome();
  };
  window.moreHome = moreHome = function () {
    enterSection('more', 'n-more');
    const mode = localStorage.themeMode || (localStorage.dark === '1' ? 'dark' : 'light');
    const signed = typeof cloudState !== 'undefined' && cloudState.uid;
    const status = safe(() => cloudStatusMarkup()) || '';
    const city = safe(() => mpCity()) || '', lang = safe(() => mpLanguage()) || '';
    const hasWidgets = typeof window.AndroidReader?.openWidgets === 'function';
    const canRate = typeof rateCan === 'function' && rateCan();
    const fajr = typeof fajrHome === 'function', challenge = typeof challengeHome === 'function';
    const social = typeof SOCIAL === 'object';
    const { w, k, sb } = day();
    const kp = k ? Math.floor(k.total / 604 * 100) : 0;
    const RA = {'الجديد في مصحفي': 'news', 'الصلاة والأذان': 'mosque', 'اللغة': 'globe', 'راحة القراءة': 'eye', 'تخصيص الرئيسية': 'house', 'ويدجت الشاشة الرئيسية': 'grid', 'تعرّف على مصحفي': 'info', 'جولة في الرئيسية': 'star', 'الخصوصية': 'lock', 'مصدر الطقس': 'cloudSun', 'رسالة من المطوّر': 'letter', 'تواصل مع المطوّر': 'feedback'};
    const row = (ic, t, action, tail = '', cls = '') => `<button class="mo-row ${cls}" type="button" onclick="${action}"><span class="mo-ic">${safe(() => hxSvg(RA[t] || ic)) || I(ic)}</span><b>${t}</b>${tail}<span class="mo-chev">${I('chevron')}</span></button>`;
    const A = fn => safe(fn) || '';
    const ART = {book: () => A(() => hxKhatmaArt()), chart: () => A(() => hxWardArt(w.goal ? Math.min(1, w.today / w.goal) : 0)), beads: () => A(() => hxSebhaArt(sb)), trophy: () => A(() => hxCupArt()), sunrise: () => A(() => hxFajrArt()), plane: () => A(() => hxPlaneArt()), moonStar: () => A(() => hxCrescentArt()), mic: () => A(() => hxDrawn('mic'))};
    const tile = (ic, t, sub, action, i, hot) => { const art = ART[ic] ? ART[ic]() : ''; return `<button class="mo-tile${hot ? ' hot' : ''}${art ? ' mo-glass' : ''}" type="button" style="--i:${i}" onclick="${action}">${art || `<span class="mo-tic">${I(ic)}</span>`}<span class="mo-tt"><b>${t}</b><small>${sub}</small></span></button>`; };
    const tiles = [
      tile('book', 'ختمتي', k ? (k.done ? 'أتممت ختمتك 🤍' : kp + '% · باقي ' + k.remaining + ' صفحة') : 'ابدأ خطة تناسبك', 'khatmaHome()', 0, k && k.todayCount < k.target),
      tile('chart', 'وردي اليومي', w.today + ' من ' + w.goal + ' صفحات اليوم', 'wardHome()', 1, w.today < w.goal),
      tile('beads', 'المسبحة', sb ? sb + ' تسبيحة اليوم' : 'سبّح بلمسة', 'sebhaHome()', 2),
      challenge ? tile('trophy', 'تحدّي مصحفي', 'نافس وتعلّم', 'challengeHome()', 3) : '',
      fajr ? tile('sunrise', 'صحبة الفجر', 'رفقة على صلاة الفجر', "fajrHome('more')", 4) : '',
      typeof travelHome === 'function' ? tile('plane', 'رفيقك في السفر', 'صلاتك وقبلتك في الطائرة', 'travelHome()', 5) : '',
      typeof occasionsHome === 'function' ? tile('moonStar', 'المناسبات الإسلامية', 'عامك الهجري في سماء واحدة', 'occasionsHome()', 6) : '',
      safe(() => window.ayahFinderAvailable()) ? tile('mic', 'اكتشف الآية', 'أسمِعه تلاوة ويعرّفك بالآية', 'ayahFinderOpen()', 7) : '',
      typeof ramadanCardsTile === 'function' ? A(() => ramadanCardsTile(8)) : '',
      ...(typeof homeCustom === 'object' ? safe(() => homeCustom.away()) || [] : []).map((x, i) => `<button class="mo-tile mo-glass" type="button" style="--i:${9 + i}" onclick="${x.go}">${x.art}<span class="mo-tt"><b>${x.name}</b><small>${x.sub}</small></span></button>`)
    ].join('');
    const themes = [['light', 'فاتح'], ['dark', 'داكن'], ['system', 'تلقائي']].map(([v, t]) => `<button type="button" class="mo-th ${v}${mode === v ? ' on' : ''}" aria-pressed="${mode === v}" data-theme="${v}"><span class="mo-prev"><i></i><i></i><i></i></span><b>${t}</b><em>${I('check')}</em></button>`).join('');
    const ts = safe(() => uiTextSize.get());
    const sizes = ts ? `<div class="mo-ts" role="radiogroup" aria-label="حجم الخط"><span class="mo-ts-t">حجم الخط</span><div class="mo-ts-seg">${[['s', 'صغير'], ['m', 'متوسط'], ['l', 'كبير']].map(([v, t]) => `<button type="button" role="radio" class="mo-tsb ${v}${ts === v ? ' on' : ''}" aria-checked="${ts === v}" data-ts="${v}"><span class="mo-tsa" aria-hidden="true">أ</span><b>${t}</b></button>`).join('')}</div></div>` : '';
    app.innerHTML = `<div class="mo">
      <div class="mo-head"><h1>المزيد</h1><p>أدواتك وإعداداتك، في مكان واحد</p></div>
      <section class="mo-card">
        <button class="mo-acc cloud-account-entry" type="button" onclick="accountHome()"><span class="mo-logo">${safe(() => mushafiBrandIcon()) || ''}</span><span class="mo-who"><strong>${signed ? 'حسابي والمزامنة' : 'حسابك، على أجهزتك'}</strong><small data-cloud-status>${status}</small></span><span class="mo-chev">${I('chevron')}</span></button>
        <div class="mo-day"><span class="mo-day-t">يومك مع القرآن</span>
          <button onclick="wardHome()"><span class="mo-r">${ring(w.goal ? w.today / w.goal : 0, w.today >= w.goal)}<b>${w.today}</b></span><small>وردي<br>من ${w.goal}</small></button>
          <button onclick="khatmaHome()"><span class="mo-r">${ring(kp / 100, k && k.done)}<b>${kp}<i>%</i></b></span><small>ختمتي<br>${k ? (k.done ? 'تمّت' : 'باقي ' + k.remaining) : 'لم تبدأ'}</small></button>
          <button onclick="sebhaHome()"><span class="mo-r">${ring(Math.min(1, sb / 100), sb >= 100)}<b>${sb > 999 ? Math.round(sb / 100) / 10 + 'k' : sb}</b></span><small>تسبيح<br>اليوم</small></button>
        </div>
      </section>
      <h2 class="mo-h">${I('grid')}أدواتك</h2>
      <div class="mo-tiles">${tiles}</div>
      <h2 class="mo-h">${I('moon')}المظهر</h2>
      <div class="mo-themes" role="group" aria-label="مظهر التطبيق">${themes}</div>
      ${sizes}
      <h2 class="mo-h">${I('settings')}الإعدادات</h2>
      <div class="mo-group">
        ${row('mosque', 'الصلاة والأذان', 'openPrayerSettings()', city ? `<span class="mo-val">${safe(() => mpEsc(city)) || city}</span>` : '')}
        ${row('chat', 'اللغة', 'languageHome()', lang ? `<span class="mo-val">${lang}</span>` : '')}
        ${typeof openHomeCustomize === 'function' ? row('home', 'تخصيص الرئيسية', 'openHomeCustomize()') : ''}
        ${row('eye', 'راحة القراءة', 'showReadingSettings()')}
        ${hasWidgets ? row('grid', 'ويدجت الشاشة الرئيسية', 'window.AndroidReader.openWidgets()') : ''}
      </div>
      ${social ? `<section class="mo-share"><div class="mo-share-t"><b>شارك مصحفي</b><small>ساهم في نشر الخير بين من تحب</small></div>
        <button class="mo-share-go" type="button" onclick="socialShareApp()">${I('share')} شارك التطبيق</button>
        <div class="mo-soc"><button type="button" onclick="socialOpen('tiktok')">${I('tiktok')}<bdi>${SOCIAL.tiktok.handle}</bdi></button><button type="button" onclick="socialOpen('x')">${I('xlogo')}<bdi>${SOCIAL.x.handle}</bdi></button>${canRate ? `<button type="button" onclick="rateOpenCard()">${I('star')}قيّم مصحفي</button>` : ''}</div></section>` : ''}
      <h2 class="mo-h">${I('info')}عن مصحفي</h2>
      <div class="mo-group">${typeof openWhatsNew === 'function' ? row('star', 'الجديد في مصحفي', 'openWhatsNew()') : ''}${row('info', 'تعرّف على مصحفي', 'previewMushafiWelcome()')}${row('star', 'جولة في الرئيسية', 'replayHomeTour()')}${row('eye', 'الخصوصية', 'about()')}${row('sun', 'مصدر الطقس', 'openWeatherCredits()')}</div>
      <h2 class="mo-h">${I('letter')}المطوّر</h2>
      <div class="mo-group">${typeof devNoteOpen === 'function' ? row('letter', 'رسالة من المطوّر', 'devNoteOpen()') : ''}${row('scroll', 'تواصل مع المطوّر', 'openFeedback()')}</div>
      ${moInternal() ? `<h2 class="mo-h">${I('star')}تجربة داخلية</h2>
      <div class="mo-group">${window.MushafiPlatform === 'ios' ? row('star', 'رسم النجوم والأشعة', 'moInternalSvgToggle()', `<span class="mo-val">${safe(() => localStorage.hxFxIOS === '1') ? 'المحسّن' : 'الأصلي'}</span>`) : ''}${typeof window.AndroidReader?.setLaunchMinimum === 'function' ? row('moon', 'مدة المقدمة', 'moInternalLaunchMinimum()', moLaunchLabel(moLaunchMs())) : ''}${typeof window.perfLab?.open === 'function' ? row('eye', 'اختبار سلاسة الواجهة', 'perfLab.open()') : ''}</div>
      ` : ''}<div class="mo-ver"><span class="mo-vlogo">${safe(() => mushafiBrandIcon()) || ''}</span>مصحفي · الإصدار <bdi>${W(typeof APP_VERSION !== 'undefined' ? APP_VERSION : '')}</bdi></div>
    </div>`;
    app.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => {
      const v = b.dataset.theme; if (b.classList.contains('on')) return;
      app.querySelectorAll('[data-theme]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      safe(() => window.AndroidReader?.haptic?.(0));
      // let the check settle, then the whole app fades into the new look; the page is not drawn again
      clearTimeout(themeTimer);
      themeTimer = setTimeout(() => themeFade(v), 160);
    });
    app.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => {
      if (b.classList.contains('on')) return;
      app.querySelectorAll('[data-ts]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
      safe(() => window.AndroidReader?.haptic?.(0));
      safe(() => uiTextSize.set(b.dataset.ts, b));   // the whole app, at once; the chosen button stays under the finger
    });
    safe(() => uiLocalize(app)); safe(revealSection);
    requestAnimationFrame(() => requestAnimationFrame(() => app.querySelectorAll('.mo-r .fg[data-to]').forEach(c => c.style.strokeDashoffset = c.dataset.to)));
  };
})();
