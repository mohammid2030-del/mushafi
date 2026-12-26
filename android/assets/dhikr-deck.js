'use strict';
/* Adhkar as a deck of glass cards: every dhikr of a section is one card, stacked one behind the other to the end.
   Swipe (or the arrows) to move between cards, tap the card to count, save and share from the card itself. */
const dkMemory = Object.create(null);
let dk = { group: null, items: [], index: 0, busy: false };
const dkSkip = ['all', 'variants', 'me', 'tasbih'];
var dkEligible;
function dkKind(d) { return d.kind === 'quran' ? 'من القرآن الكريم' : d.kind === 'athar' ? 'من الآثار' : 'من السنة' }
function dkTarget(d) { return d.count || 1 }
function dkCount(d) { return devotionCount(d, dk.group) }
function dkDone(d) { return dkCount(d) >= dkTarget(d) }
function dkTimes(n) { return ar(n) + ' ' + (n === 1 || n > 10 ? 'مرة' : 'مرات') }
function dkSize(d) { const n = String(d.text || '').length, q = d.kind === 'quran' ? 2 : 0; return (n <= 90 ? 30 : n <= 220 ? 27 : n <= 420 ? 24 : 22) - q }
function dkLtr() { return document.documentElement.dir === 'ltr' }
function dkLocalize(root) { try { uiLocalize(root) } catch (e) {} }

/* التهليل: one card where the reader chooses ten times (morning and evening, Ahmad) or a hundred (in the day, al-Bukhari and Muslim). */
const DK_TAHLIL = ['routine-tahlil10', 'routine-tahlil100'];
function dkTahlilChoice() { try { return localStorage.tahlilCount === '100' ? 1 : 0 } catch (e) { return 0 } }
function dkTahlil(index) { return devotions.find(d => d.id === DK_TAHLIL[index]) }
function dkItems(group) {
  const items = devotionItemsForGroup(group), out = [];
  let placed = false;
  for (const d of items) {
    if (!DK_TAHLIL.includes(d.id)) { out.push(d); continue }
    if (placed) continue;
    placed = true;
    out.push(dkTahlil(dkTahlilChoice()) || d);
  }
  return out;
}
var dhikrDeck;

var dkCardMarkup;
var dkEndMarkup;
function dkFill(card, d) {
  const target = card.querySelector('[data-dk-text]'); if (!target) return;
  try { target.id = 'devotion-text'; renderDhikrReadingText(d) } catch (e) { target.textContent = d.text } finally { target.removeAttribute('id') }
}
function dkRender(enter = 0) {
  const stack = document.getElementById('dk-stack'); if (!stack) return;
  const n = dk.items.length; dk.index = Math.max(0, Math.min(n, dk.index)); dkMemory[dk.group] = dk.index;
  const parts = [];
  for (let k = 2; k >= 0; k--) { const i = dk.index + k; if (i < n) parts.push(dkCardMarkup(dk.items[i], i, k)); else if (i === n) parts.push(dkEndMarkup(k)) }
  stack.innerHTML = parts.join('');
  stack.querySelectorAll('.dk-card').forEach(card => { const i = dk.index + +card.dataset.depth; if (i < n) dkFill(card, dk.items[i]) });
  const front = stack.querySelector('.dk-card[data-depth="0"]');
  if (front && enter) { front.classList.add(enter > 0 ? 'dk-enter-next' : dkLtr() ? 'dk-enter-prev-ltr' : 'dk-enter-prev'); setTimeout(() => front.classList.remove('dk-enter-next', 'dk-enter-prev', 'dk-enter-prev-ltr'), 420) }
  const done = dk.items.filter(dkDone).length;
  document.getElementById('dk-pos').textContent = dk.index < n ? ar(dk.index + 1) + ' / ' + ar(n) : ar(n) + ' / ' + ar(n);
  document.getElementById('dk-bar').style.width = (n ? done / n * 100 : 0) + '%';
  document.getElementById('dk-prev').disabled = dk.index === 0;
  document.getElementById('dk-next').disabled = dk.index >= n;
  if (front) dkBind(front);
  dkLocalize(stack);
  dkLayout();
}
// the deck takes exactly the room between the top bar and the navigation bar, and each text shrinks until it shows in full
function dkLayout() {
  const stack = document.getElementById('dk-stack'); if (!stack) return;
  const nav = document.querySelector('body>nav') || document.querySelector('nav'), r = nav ? nav.getBoundingClientRect() : null, navTop = r && r.height > 0 && getComputedStyle(nav).display !== 'none' ? r.top : innerHeight;
  const top = stack.getBoundingClientRect().top + scrollY - scrollY;
  const room = Math.max(330, Math.min(navTop, innerHeight) - top - 10);
  const zoom = stack.offsetHeight ? stack.getBoundingClientRect().height / stack.offsetHeight || 1 : 1;
  stack.style.height = Math.max(330, room / zoom) + 'px';
  stack.querySelectorAll('.dk-card').forEach(card => {
    const body = card.querySelector('.dk-body'), text = card.querySelector('.dk-text'); if (!body || !text) return;
    const base = +text.dataset.base || (text.dataset.base = parseFloat(text.style.fontSize) || 24), k = Math.min(1.8, Math.max(1, card.clientWidth / 370));
    let size = Math.round((window.uiTextSize ? uiTextSize.pxValue(base) : base) * k); text.style.fontSize = size + 'px'; const min = 16;
    while (size > min && text.scrollHeight > body.clientHeight) { size -= 1; text.style.fontSize = size + 'px' }
    body.classList.toggle('is-scroll', text.scrollHeight > body.clientHeight + 2);
  });
}
addEventListener('resize', () => { if (view === 'dua-category' && document.getElementById('dk-stack')) dkLayout() });
function dkGo(step) {
  const n = dk.items.length, next = dk.index + step;
  if (dk.busy || next < 0 || next > n) return;
  const front = document.querySelector('#dk-stack .dk-card[data-depth="0"]');
  dk.busy = true;
  if (front) front.classList.add((step > 0) !== dkLtr() ? 'dk-leave-next' : 'dk-leave-prev');
  setTimeout(() => { dk.busy = false; dk.index = next; dkRender(step) }, front ? 260 : 0);
}
var dkCountTap;
function dkBind(card) {
  if (card.classList.contains('dk-end')) {
    card.querySelector('[data-dk-restart]').onclick = () => {
      // start over for real: today's counts for every dhikr of this section go back to zero
      const all = readJSON('devotionProgress', {});
      for (const d of [...dk.items, ...DK_TAHLIL.map(dkTahlil).filter(Boolean)]) delete all[devotionProgressKey(d, dk.group)];
      saveJSON('devotionProgress', all);
      dk.index = 0; dkMemory[dk.group] = 0; dkRender(-1);
    };
    card.querySelector('[data-dk-back]').onclick = () => duaHome();
  } else {
    const d = dk.items[dk.index];
    card.querySelectorAll('[data-dk-choice]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      const k = +b.dataset.dkChoice, next = dkTahlil(k); if (!next || next.id === d.id) return;
      try { localStorage.tahlilCount = k ? '100' : '10' } catch (err) {}
      dk.items[dk.index] = next; dkRender(0);
    });
    card.querySelector('[data-dk-source]').onclick = e => { e.stopPropagation(); showDevotionSource(d.id) };
    card.querySelector('[data-dk-share]').onclick = e => { e.stopPropagation(); shareDevotion(d.id) };
    card.querySelector('[data-dk-fav]').onclick = e => {
      e.stopPropagation(); toggleDuaFavorite(d.id); const b = e.currentTarget, saved = duaFavorites().includes(d.id);
      b.classList.toggle('is-saved', saved); b.setAttribute('aria-label', saved ? 'إزالة من المفضلة' : 'حفظ في المفضلة');
    };
    card.querySelector('[data-dk-count]').onclick = e => { e.stopPropagation(); dkCountTap(card) };
  }
  // drag sideways to move through the deck; a vertical drag scrolls the card's text
  let sx = 0, sy = 0, dx = 0, axis = null, moved = false, id = null;
  card.addEventListener('pointerdown', e => { if (e.button > 0 || e.target.closest('button')) return; sx = e.clientX; sy = e.clientY; dx = 0; axis = null; moved = false; id = e.pointerId });
  card.addEventListener('pointermove', e => {
    if (id !== e.pointerId) return;
    const x = e.clientX - sx, y = e.clientY - sy;
    if (!axis && Math.hypot(x, y) > 9) { axis = Math.abs(x) > Math.abs(y) * 1.2 ? 'x' : 'y'; if (axis === 'x') { try { card.setPointerCapture(id) } catch (err) {} card.classList.add('dk-dragging') } }
    if (axis !== 'x') return;
    moved = true; dx = x;
    const fwd = dkLtr() ? -dx : dx, atEdge = (fwd > 0 && dk.index >= dk.items.length) || (fwd < 0 && dk.index === 0);
    const shown = atEdge ? dx * 0.25 : dx;
    card.style.transform = `translateX(${shown}px) rotate(${shown / 28}deg)`;
    card.parentElement.style.setProperty('--pull', Math.min(1, Math.abs(shown) / 160).toFixed(3));
  });
  const end = e => {
    if (id !== e.pointerId) return; id = null;
    card.classList.remove('dk-dragging'); card.parentElement?.style.removeProperty('--pull');
    if (axis === 'x' && Math.abs(dx) > 80) {
      // drag toward the reading direction's end for the next card (right in Arabic, like turning a mushaf page)
      const step = (dkLtr() ? -dx : dx) > 0 ? 1 : -1;
      if ((step > 0 && dk.index < dk.items.length) || (step < 0 && dk.index > 0)) { card.style.transform = ''; dkGo(step); return }
    }
    card.style.transform = '';
  };
  card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
  card.addEventListener('click', e => { if (moved) { moved = false; return } if (e.target.closest('button,a,.dhikr-ayah-marker')) return; if (!card.classList.contains('dk-end')) dkCountTap(card) });
}
const dkPrevDuaHome = duaHome;
duaHome = function (group) { return dkEligible(group) ? dhikrDeck(group) : dkPrevDuaHome.apply(this, arguments) };
// section progress counts the tahlil card once, at the count the reader chose
groupProgress = function (group) { const items = dkItems(group); return { total: items.length, done: items.filter(d => devotionCount(d, group) >= (d.count || 1)).length } };
