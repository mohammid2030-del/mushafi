/* «تخصيص الرئيسية»: the editor, on Home itself. Hold and drag anything to move it; touch it to replace, resize or remove it.
   Loaded only when opened (MushafiData 'homeEdit'). Every change is saved at once, so nothing is lost if the app closes;
   «تراجع» goes back step by step and «الأصلي» returns everyone's Home. Drawing is home-custom.js's. */
(function () {
'use strict';
const C = homeCustom, S = C.state, T = (s, ...a) => a.reduce((t, x, i) => t.replace('{' + i + '}', x), uiTranslate(s));
const safe = fn => { try { return fn() } catch (e) { return undefined } }, haptic = n => safe(() => window.AndroidReader?.haptic?.(n));
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('reduce-motion');
const SIZES = [['s', 'أيقونة صغيرة', '9px', '9px'], ['p', 'أيقونة كبيرة', '13px', '13px'], ['t', 'بطاقة صغيرة', '12px', '16px'], ['m', 'بطاقة عريضة', '18px', '10px'], ['l', 'بطاقة كبيرة', '18px', '22px'], ['w', 'صف كامل', '100%', '9px']];
const X = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
let past = [], D = null, quiet = 0, veil = null, back = null, top = null, bar = null;
const grid = () => app.querySelector('.hc-grid'), at = k => S.items.findIndex(i => i.k === k), has = k => at(k) >= 0, spot = k => grid()?.querySelector(`[data-k="${k}"]`);
// the shortcut that changes with the time: by its own name here, not by the adhkar it happens to show
const title = i => i.k === 'smart' ? 'أذكار حسب الوقت' : C.name(i);
const label = i => i.z === 'h' && !C.HEADS.includes(i.x) ? i.x : uiTranslate(title(i));
const usable = k => k !== 'finder' || !!safe(() => window.ayahFinderAvailable());

/* ---------- open and leave ---------- */
function open() {
  if (S.editing) return;
  S.items = C.load() || C.start(); S.editing = true; past = [];
  home();   // Home again, this time as the grid being edited
  if (!grid()) { S.editing = false; home(); return }
  document.body.classList.add('hc-edit');
  top = document.createElement('div'); top.className = 'hc-ui hc-top';
  top.innerHTML = `<div><h2>رتّب رئيسيتك</h2><button type="button" data-undo aria-label="تراجع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button><button type="button" data-reset>الأصلي</button></div><p>اضغط مطوّلًا واسحب للنقل، والمس للتعديل.</p>`;
  bar = document.createElement('div'); bar.className = 'hc-ui hc-bar'; bar.innerHTML = '<div><button type="button" class="hc-alt" data-add>إضافة</button><button type="button" class="hc-go" data-done>تم</button></div>';
  document.body.append(top, bar); uiLocalize(top); uiLocalize(bar);
  top.onclick = e => { if (e.target.closest('[data-undo]')) undo(); else if (e.target.closest('[data-reset]')) { change(() => { S.items = C.start() }); toGrid() } };
  bar.onclick = e => { if (e.target.closest('[data-add]')) library(); else if (e.target.closest('[data-done]')) done() };
  state(); requestAnimationFrame(() => { toGrid(false); setTimeout(() => S.editing && toGrid(false), 350) });
}
const toGrid = (soft = true) => { const g = grid(); if (g && top) scrollTo({ top: Math.max(0, g.getBoundingClientRect().top + scrollY - top.offsetHeight - 26), behavior: soft && !calm() ? 'smooth' : 'auto' }) };
/** Ends the editing where Home stands (another screen may be about to open over it). */
function leave() {
  if (!S.editing) return;
  drop(); close(false); S.editing = false; past = []; top?.remove(); bar?.remove(); top = bar = null; document.body.classList.remove('hc-edit');
  const g = grid(); if (g) { g.classList.remove('hc-on'); g.querySelectorAll('.hc-x,.hc-pin').forEach(e => e.remove()); for (const e of g.children) for (const a of ['tabindex', 'role', 'aria-label']) e.removeAttribute(a) }
}
function done() { leave(); haptic(3); home(); scrollTo(0, 0) }

/* ---------- the grid while editing ---------- */
/** Marks for a freshly drawn grid; home-custom.js calls it whenever Home is drawn again during the editing. */
function dress() {
  // Home is still being put together: the grid is not in the page yet
  queueMicrotask(() => { const g = grid(); if (g && S.editing) mark(g) });
}
function mark(g) {
  g.onpointerdown = press; g.onclick = tap; g.onkeydown = key; g.oncontextmenu = e => e.preventDefault();
  for (const e of g.children) {
    if (!e.firstElementChild) continue;
    const i = S.items[at(e.dataset.k)]; if (!i) continue;
    for (const b of e.querySelectorAll('button,a,[tabindex]')) b.tabIndex = -1;
    e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-label', label(i));
    e.insertAdjacentHTML('beforeend', C.FIXED.includes(i.k) ? `<span class="hc-pin">${esc(T('ظاهرة دائمًا'))}</span>` : `<button type="button" class="hc-x" tabindex="-1" aria-label="${esc(T('إزالة {0}', label(i)))}"><i>${X}</i></button>`);
  }
}
const spots = () => new Map([...grid().children].map(e => [e.dataset.k, [e.offsetLeft, e.offsetTop]]));
/* whatever moved glides to its new place */
function glide(was, skip) {
  if (calm()) return;
  for (const e of grid().children) {
    if (e.dataset.k === skip) continue; const w = was.get(e.dataset.k);
    if (!w) e.animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease' });
    else { const x = w[0] - e.offsetLeft, y = w[1] - e.offsetTop; if (x || y) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.3,1)' }) }
  }
}
function draw() { const g = grid(); if (!g) return; const was = spots(); C.fill(g); mark(g); glide(was); state() }
function state() { if (!top) return; top.querySelector('[data-undo]').disabled = !past.length; top.querySelector('[data-reset]').disabled = C.same(S.items, C.start()); if (!C.save(S.items)) safe(() => showSmallNotice('تعذر الحفظ على هذا الجهاز')) }
const copy = () => S.items.map(i => ({ ...i }));
function change(fn) { past.push(copy()); if (past.length > 50) past.shift(); fn(); draw() }
function undo() { if (past.length) { S.items = past.pop(); draw() } }
function remove(k) { if (C.FIXED.includes(k)) return; haptic(1); change(() => S.items.splice(at(k), 1)) }
const show = k => requestAnimationFrame(() => { const r = spot(k)?.getBoundingClientRect(); if (r && top && (r.top < top.offsetHeight + 16 || r.bottom > innerHeight - 110)) scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: calm() ? 'auto' : 'smooth' }) });

/* ---------- sheets ---------- */
function sheet(html, on) {
  close(false); veil = document.createElement('div'); veil.className = 'hc-ui hc-veil';
  veil.innerHTML = `<div class="hc-sheet" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`; document.body.append(veil); uiLocalize(veil);
  const v = veil; v.onclick = e => { if (e.target === v || e.target.closest('[data-close]')) return close(); const b = e.target.closest('button'); if (b) on(b) };
  v.onkeydown = e => {
    if (e.key === 'Escape') { e.stopPropagation(); close() }
    if (e.key === 'Tab') { const f = [...v.querySelectorAll('button:not(:disabled),input')], a = document.activeElement; if (e.shiftKey ? a === f[0] || a === v.firstChild : a === f.at(-1)) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0]).focus() } }
  };
  v.firstChild.focus({ preventScroll: true });
}
function close(focus = true) { if (!veil) return false; const f = veil.querySelector('input'); f?.blur(); veil?.remove(); veil = null; if (focus && back) spot(back)?.focus({ preventScroll: true }); return true }
const pool = (keys, me) => `<div class="hc-pool">${keys.map(k => `<button type="button" data-to="${k}" class="${k === me ? 'on' : ''}">${C.art(k)}<span>${title({ k })}</span>${me && k !== me && has(k) ? '<small>تبادل</small>' : ''}</button>`).join('')}</div>`;
function options(k) {
  const i = S.items[at(k)]; if (!i) return; const n = at(k), tool = !!C.TOOLS[k], head = i.z === 'h'; back = k;
  const mine = head && !C.HEADS.includes(i.x);
  sheet(`<div class="hc-hd">${tool ? C.art(k) : ''}<h2 ${mine ? 'data-no-translate dir="auto"' : ''}>${esc(title(i))}</h2><button type="button" data-close>إغلاق</button></div>
    ${head ? `<input maxlength="40" autocomplete="off" aria-label="نص العنوان" dir="auto" value="${esc(label(i))}">` : ''}
    ${tool ? `<h3>الحجم</h3><div class="hc-sizes">${(k === 'studio' ? [['c', 'بطاقة مصوّرة', '100%', '22px'], ...SIZES] : SIZES).map(z => `<button type="button" data-z="${z[0]}" aria-pressed="${z[0] === i.z}"><i style="--a:${z[2]};--h:${z[3]}${z[0] < 'q' && z[0] === 'p' || z[0] === 's' ? ';--r:50%' : ''}"></i><span>${z[1]}</span></button>`).join('')}</div>` : ''}
    <div class="hc-act"><button type="button" data-by="-1" ${n ? '' : 'disabled'}>تقديم</button><button type="button" data-by="1" ${n < S.items.length - 1 ? '' : 'disabled'}>تأخير</button>${C.FIXED.includes(k) ? '' : '<button type="button" class="hc-del" data-del>إزالة من الرئيسية</button>'}</div>
    ${tool ? `<h3>ضع مكانها</h3>${pool(Object.keys(C.TOOLS).filter(usable), k)}` : ''}`, b => {
    if (b.dataset.z) { const z = b.dataset.z; close(false); change(() => { S.items[at(k)].z = z }); show(k) }
    else if (b.dataset.by) { const by = +b.dataset.by; change(() => { const [me] = S.items.splice(n, 1); S.items.splice(n + by, 0, me) }); show(k); options(k) }
    else if ('del' in b.dataset) { close(false); remove(k) }
    else if (b.dataset.to) { const to = b.dataset.to; close(false); if (to !== k) { change(() => { const a = at(k), c = at(to); if (c >= 0) S.items[c].k = k; S.items[a].k = to; S.items = C.clean(S.items) }); haptic(1); show(to) } }
  });
  const f = veil.querySelector('input'), first = f?.value;
  if (f) { f.onchange = () => { const x = f.value.trim().slice(0, 40); if (x && x !== first && has(k)) change(() => { S.items[at(k)].x = x }) }; f.onkeydown = e => { if (e.key === 'Enter') close() } }
}
function library() {
  back = null; const tools = Object.keys(C.TOOLS).filter(k => !has(k) && usable(k)), cards = Object.keys(C.CARDS).filter(k => !has(k) && S.nodes[k]);
  sheet(`<div class="hc-hd"><h2>أضف إلى رئيسيتك</h2><button type="button" data-close>إغلاق</button></div>
    ${tools.length ? `<h3>أدوات للإضافة</h3>${pool(tools)}` : '<p>كل الأدوات موجودة في رئيسيتك.</p>'}
    ${cards.length ? `<h3>بطاقات للإضافة</h3><div class="hc-more">${cards.map(k => `<button type="button" data-card="${k}"><span>${C.CARDS[k][0]}</span><small>${C.CARDS[k][1]}</small></button>`).join('')}</div>` : ''}
    <h3>العناوين</h3><div class="hc-more"><button type="button" data-head><span>عنوان جديد</span><small>اكتب فيه ما تريد، مثل «عبادتي اليومية»</small></button></div>`, b => {
    const d = b.dataset; let n = null;
    if (d.to) n = { k: d.to, z: d.to === 'studio' ? 'c' : 's' }; else if (d.card) n = { k: d.card, z: 'c' }; else if ('head' in d) n = { k: 'h' + Date.now().toString(36), z: 'h', x: T('عنوان جديد') };
    if (!n) return;
    const mid = innerHeight / 2, near = [...grid().children].find(e => e.getBoundingClientRect().bottom > mid), to = near ? at(near.dataset.k) : S.items.length;   // where the person is looking
    close(false); change(() => S.items.splice(to, 0, n)); haptic(1); show(n.k); if (n.z === 'h') options(n.k);
  });
}

/* ---------- hold and drag ---------- */
// Under the tablet zoom a touch is in screen px and the grid's own px differ; older WebViews also give unzoomed rects.
function local() {
  const g = grid(), r = g.getBoundingClientRect(); let f = g.offsetWidth ? r.width / g.offsetWidth : 1, z = 1;
  if (Math.abs(f - 1) < .01) for (let a = g; a && a !== document.documentElement; a = a.parentElement) z *= parseFloat(getComputedStyle(a).zoom) || 1;
  return (x, y) => [(x / z - r.left) / f, (y / z - r.top) / f];
}
function press(e) {
  const el = e.target.closest('.hc-i'); if (!S.editing || !el || e.button || !e.isPrimary || D || e.target.closest('.hc-x')) return;
  D = { k: el.dataset.k, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mouse: e.pointerType === 'mouse', on: false, last: '', when: 0 };
  if (!D.mouse) D.timer = setTimeout(lift, 200);
}
function lift() {
  const el = D && spot(D.k); if (!el) { D = null; return }
  const [x, y] = local()(D.x0, D.y0); Object.assign(D, { on: true, el, gx: x - el.offsetLeft, gy: y - el.offsetTop, from: copy() });
  el.classList.add('hc-drag'); haptic(1); D.raf = requestAnimationFrame(roll); place();
}
function place() {
  const g = grid(), el = D.el; if (!g || !g.contains(el)) return drop();
  const [px, py] = local()(D.x, D.y);
  if (performance.now() - D.when > 170) {
    const over = [...g.children].find(e => e !== el && px >= e.offsetLeft && px <= e.offsetLeft + e.offsetWidth && py >= e.offsetTop && py <= e.offsetTop + e.offsetHeight);
    if (!over) D.last = '';
    else if (over.dataset.k !== D.last) {
      // a big card gives way only once the finger passes its middle, so nothing flickers
      const a = at(D.k), b = at(over.dataset.k), big = over.offsetHeight > 140 && over.offsetWidth > g.offsetWidth * .4, half = (py - over.offsetTop) / over.offsetHeight;
      if (!big || (b > a ? half > .5 : half < .5)) {
        D.last = over.dataset.k; D.when = performance.now(); const was = spots(), [me] = S.items.splice(a, 1); S.items.splice(b, 0, me);
        if (b > a) over.after(el); else over.before(el); glide(was, D.k); haptic(0);
      }
    }
  }
  el.style.transform = `translate(${px - D.gx - el.offsetLeft}px,${py - D.gy - el.offsetTop}px) scale(1.05)`;
}
function roll() {
  if (!D?.on) return; const lo = (top?.offsetHeight || 60) + 60, hi = innerHeight - 120, d = D.y < lo ? -9 : D.y > hi ? 9 : 0;
  if (d < 0 && grid().getBoundingClientRect().top > lo) { /* the grid's first row is in view: what is above it does not move */ } else if (d) scrollBy(0, d);
  place(); if (D) D.raf = requestAnimationFrame(roll);
}
function drop() {
  if (!D) return; clearTimeout(D.timer); cancelAnimationFrame(D.raf); const d = D; D = null; if (!d.on) return;
  quiet = performance.now(); d.el.classList.remove('hc-drag'); const t = d.el.style.transform; d.el.style.transform = '';
  if (!calm() && d.el.isConnected) d.el.animate([{ transform: t }, { transform: 'none' }], { duration: 200, easing: 'ease' });
  if (!C.same(S.items, d.from)) { past.push(d.from); if (past.length > 50) past.shift() } state();
}
addEventListener('pointermove', e => { if (!D || e.pointerId !== D.id) return; D.x = e.clientX; D.y = e.clientY; if (!D.on && Math.hypot(D.x - D.x0, D.y - D.y0) > 9) { if (D.mouse) lift(); else { clearTimeout(D.timer); D = null } } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (D && e.pointerId === D.id) drop() });
addEventListener('blur', drop); document.addEventListener('visibilitychange', () => { if (document.hidden) drop() });
addEventListener('touchmove', e => { if (D?.on || (veil && !e.target.closest?.('.hc-sheet'))) e.preventDefault() }, { passive: false });
function tap(e) {
  const el = e.target.closest('.hc-i'); if (!S.editing || !el) return; e.preventDefault(); e.stopPropagation();
  if (performance.now() - quiet < 300) return;
  if (e.target.closest('.hc-x')) remove(el.dataset.k); else options(el.dataset.k);
}
function key(e) { const el = e.target.closest('.hc-i'); if (S.editing && el === e.target && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); options(el.dataset.k) } }

const before = window.handleNativeBack;
window.handleNativeBack = function (...args) { if (S.editing) { if (!close()) done(); return true } return before ? before.apply(this, args) : false };
window.homeEdit = { open, leave, dress };
})();
