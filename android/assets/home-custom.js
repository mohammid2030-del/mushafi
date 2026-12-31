'use strict';
/* «تخصيص الرئيسية»: the person's own arrangement of Home. The sky with the prayer times and the season card (Ramadan) stay
   at the top as they are, and Ehsan's card can move but is never removed. Everything below is one list the person orders,
   resizes, replaces, removes and adds to. No saved list: Home is drawn exactly as home-layout.js draws it for everyone.
   Kept on this phone only (HC_KEY), outside the account, sync and backups. The editor itself is home-edit.js, loaded when opened. */
const homeCustom = (() => {
  const KEY = 'mushafi.homeLayout.v1', FIXED = ['ehsan'], SIZES = ['s', 'p', 't', 'm', 'l', 'w'], WIDE = 'c';   // WIDE: the studio's own picture card
  const HEADS = ['المميزات', 'علم وأدوات'];
  const sub = html => (html().match(/<small[^>]*>([\s\S]*?)<\/small>/) || [])[1] || '';
  const smart = () => smartChoice();
  // [name, line under it, what it opens, drawing]
  const TOOLS = {
    smart: [() => { try { return smart().title } catch (e) { return 'أذكار الصباح' } }, () => 'يتغيّر مع وقتك', '', () => { let i = 'sun'; try { i = smart().icon } catch (e) {} return hxDrawn(i) || hxDrawn('sun') }],
    mushaf: ['المصحف', 'اقرأ من حيث وصلت', 'hlOpenMushaf()', () => hxMushafArt()],
    times: ['المواقيت', 'أوقات صلاتك', 'prayerHome()', () => hxDrawn('clock')],
    qibla: ['القبلة', 'اتجاهك أينما كنت', 'openQibla()', () => hxDrawn('compass')],
    morning: ['أذكار الصباح', 'ابدأ يومك بالذكر', "duaHome('morning')", () => hxDrawn('sun')],
    evening: ['أذكار المساء', 'اختم نهارك بالذكر', "duaHome('evening')", () => hxDrawn('moon')],
    sleep: ['أذكار النوم', 'قبل أن تنام', "duaHome('sleep')", () => hxDrawn('bed')],
    dua: ['الأدعية', 'من القرآن والسنة', 'duaHome()', () => hxDrawn('heart')],
    sebha: ['المسبحة', 'تسبيحاتك', 'sebhaHome()', () => { let n = 0; try { n = +readJSON('sebha', { count: 0 }).count || 0 } catch (e) {} return hxSebhaArt(n) }],
    ward: ['وردي اليومي', () => sub(hxWard), 'wardHome()', () => { let f = 0; try { const w = wardStats(); f = Math.min(1, w.today / Math.max(1, w.goal)) } catch (e) {} return hxWardArt(f) }],
    khatma: ['ختمتي', 'خطتك وتقدمك', 'khatmaHome()', () => hxKhatmaArt()],
    challenge: ['تحدّي مصحفي', 'نافس وتعلّم', 'challengeHome()', () => hxCupArt()],
    fajr: ['صحبة الفجر', 'مع أصحابك', "fajrHome('home')", () => hxFajrArt()],
    hajj: ['الحج والعمرة', 'خطوة بخطوة', "hajjHome('home')", () => hxKaabaArt()],
    books: ['الكتب', 'مكتبة علمية', "booksHome('home')", () => hxBooksArt()],
    library: ['مكتبتي', 'علاماتك ومفضلتك', 'libraryHome()', () => hxBookmarkArt()],
    settings: ['إعدادات الصلاة', 'الأذان والتنبيهات', 'openPrayerSettings()', () => hxMosqueArt()],
    travel: ['رفيقك في السفر', 'صلاتك وقبلتك في الطائرة', 'travelHome()', () => hxPlaneArt()],
    events: ['المناسبات الإسلامية', 'عامك الهجري في سماء واحدة', 'occasionsHome()', () => hxCrescentArt()],
    cards: ['بطاقات رمضان', 'صمّم تهنئتك وشاركها', 'ramadanCardsHome()', () => hxCardArt()],
    studio: ['استديو مصحفي', 'آية بصوت قارئك فوق أجمل المناظر', 'openStudio()', () => hxStudioArt()],
    finder: ['اكتشف الآية', 'أسمِعه تلاوة ويعرّفك بالآية', 'ayahFinderOpen()', () => hxDrawn('mic')]
  };
  const CARDS = { tasks: ['مهام اليوم', 'ما بقي من مهامك'], read: ['متابعة القراءة', 'آخر صفحة وصلت إليها'], ehsan: ['تبرّع عبر إحسان', 'عطاؤك يصل في ثوانٍ'], prayer: ['دعاء اليوم', 'دعاء من السنة كل يوم'] };
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), val = v => typeof v === 'function' ? v() : v;
  // what everyone's Home holds, for the editor to start from
  const start = () => [...['mushaf', 'times', 'qibla', 'smart'].map(k => ({ k, z: 's' })), { k: 'tasks', z: 'c' }, { k: 'studio', z: WIDE }, { k: 'read', z: 'c' }, { k: 'prayer', z: 'c' }, { k: 'ehsan', z: 'c' },
    { k: 'h1', z: 'h', x: HEADS[0] }, { k: 'challenge', z: 'l' }, { k: 'fajr', z: 'm' }, { k: 'khatma', z: 'm' }, { k: 'ward', z: 't' }, { k: 'sebha', z: 't' }, { k: 'hajj', z: 't' },
    { k: 'h2', z: 'h', x: HEADS[1] }, { k: 'books', z: 'p' }, { k: 'library', z: 'p' }, { k: 'settings', z: 'p' }];
  /** What a saved list may hold: known items once each, a known size, short titles; Ehsan is always there. Null: not usable. */
  function clean(list) {
    if (!Array.isArray(list)) return null;
    const seen = new Set(), out = [];
    for (const i of list.slice(0, 80)) {
      if (!i || typeof i.k !== 'string' || seen.has(i.k)) continue;
      if (own(TOOLS, i.k)) out.push({ k: i.k, z: SIZES.includes(i.z) || (i.k === 'studio' && i.z === WIDE) ? i.z : i.z === WIDE ? 'w' : 's' });
      else if (own(CARDS, i.k)) out.push({ k: i.k, z: 'c' });
      else if (/^h[a-z0-9]{1,12}$/.test(i.k) && i.z === 'h' && typeof i.x === 'string' && i.x.trim()) out.push({ k: i.k, z: 'h', x: i.x.trim().slice(0, 40) });
      else continue;
      seen.add(i.k);
    }
    // the dua has no heading of its own any more: a list saved with it drops it
    const old = out.findIndex(i => i.k === 'h3' && i.x === 'أدعية من السنة النبوية'); if (old >= 0) out.splice(old, 1);
    for (const k of FIXED) if (!seen.has(k)) out.push({ k, z: 'c' });
    return out;
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function load() { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v?.v === 1 ? clean(v.items) : null } catch (e) { return null } }
  function save(items) { try { if (same(items, start())) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify({ v: 1, items })); return true } catch (e) { return false } }

  const S = { items: null, editing: false, nodes: {} };
  const name = i => i.z === 'h' ? i.x : val((TOOLS[i.k] || CARDS[i.k])[0]);
  const art = k => { try { return TOOLS[k][3]() || '' } catch (e) { return '' } };
  const draw = k => (art(k).match(/<svg[\s\S]*<\/svg>/) || [''])[0];
  function tool(k, z) {
    const t = TOOLS[k], b = val(t[0]), go = k === 'smart' ? 'homeCustom.smart()' : t[2], small = () => `<small>${val(t[1])}</small>`;
    if (z === WIDE) return k === 'studio' ? hxStudioCard() : tool(k, 'w');
    if (z === 's') return `<button class="hx-ci hx-ci-d" onclick="${go}"><i>${draw(k).replace('<svg ', '<svg class="hx-dsvg" ')}</i><span>${b}</span></button>`;
    if (z === 'p') return `<button class="hx-tool" onclick="${go}">${art(k)}<span>${b}</span></button>`;
    if (z === 't') return `<button class="hx-t" onclick="${go}">${art(k)}<b>${b}</b>${small()}</button>`;
    if (z === 'l') return k === 'challenge' ? hxChallengeCard() : `<button class="hx-big" onclick="${go}"><span class="hx-glow"></span><span class="hx-ti xl hx-gl hx-xl-art">${art(k)}</span><b>${b}</b>${small()}</button>`;
    return `<button class="hx-sm" onclick="${go}">${art(k)}<span><b>${b}</b>${small()}</span></button>`;   // m, w
  }
  function box(i) {
    const e = document.createElement('div'); e.className = 'hc-i hc-' + i.z; e.dataset.k = i.k;
    if (i.z === 'h') { e.innerHTML = '<div class="hl-head"><h2></h2></div>'; const h = e.querySelector('h2'); h.textContent = i.x; if (!HEADS.includes(i.x)) { h.dataset.noTranslate = ''; h.dir = 'auto' } }
    else if (TOOLS[i.k]) e.innerHTML = tool(i.k, i.z);
    else { const n = S.nodes[i.k]; if (n) e.append(n) }   // tasks may still be on their way (daily-tasks.js fills the empty place)
    return e;
  }
  /** The grid of the list: the cards already made for this Home keep their own nodes, so their updates go on working. */
  function fill(grid) {
    for (const e of grid.children) if (CARDS[e.dataset.k] && e.firstElementChild) S.nodes[e.dataset.k] = [...e.children].find(n => !n.matches('.hc-x,.hc-pin')) || null;
    grid.replaceChildren(...S.items.filter(i => i.k === 'ehsan' ? S.nodes.ehsan : i.k !== 'finder' || !window.ayahFinderAvailable || ayahFinderAvailable()).map(box));
    grid.querySelectorAll('.hx-count').forEach(c => { if (S.editing) c.textContent = (+c.dataset.n || 0).toLocaleString('en-US') });
    try { uiLocalize(grid) } catch (e) {}
    return grid;
  }
  /** Called by homeLayout with its finished parts: puts the person's own list in their place, if there is one. */
  function arrange(frag) {
    const list = S.editing ? S.items : load(); if (!list) { S.items = null; return }
    S.items = list; const at = s => frag.querySelector(s);
    S.nodes = { tasks: at('.tk-cap'), read: at('#hl-reading'), ehsan: at('#hl-ehsan'), prayer: at('.daily-dua-card') };
    at('.hx-studio')?.remove();
    const grid = document.createElement('div'); grid.className = 'hc-grid' + (S.editing ? ' hc-on' : '');
    (at('.hl-rest') || at('.hl-sky-slot')).after(grid);
    for (const e of frag.querySelectorAll(':scope>:is(.hl-quick,.hl-head,.hx-bento,.hx-tri,.hx-tools)')) e.remove();
    for (const n of Object.values(S.nodes)) n?.remove();   // whatever the list leaves out must not stay in its old place
    fill(grid);
    if (S.editing) window.homeEdit?.dress();
  }
  /** What had its only door on Home and was removed from it: More shows these, so nothing is ever out of reach. */
  function away() {
    const list = load(); if (!list) return [];
    return ['tasks', 'studio', 'hajj', 'books', 'library'].filter(k => !list.some(i => i.k === k)).map(k => k === 'tasks' ? { name: CARDS.tasks[0], sub: CARDS.tasks[1], go: 'tkOpen()', art: hxTasksArt() } : { name: TOOLS[k][0], sub: TOOLS[k][1], go: TOOLS[k][2], art: art(k) });
  }
  function openSmart() { const c = smart(); if (smartSurahs[c.id]) openSmartSurah(c.id, c.cycle); else { smartSleepCycle = c.id === 'sleep' ? c.cycle : null; duaHome(c.id) } }
  window.openHomeCustomize = () => MushafiData.load('homeEdit').then(() => window.homeEdit.open()).catch(() => showSmallNotice('تعذر فتح الشاشة الآن'));
  return { TOOLS, CARDS, FIXED, HEADS, state: S, start, clean, load, save, same, fill, arrange, away, name: i => name(i), art, smart: openSmart };
})();
