'use strict';
/* تقييم مصحفي: بطاقة بخمس نجوم واضحة يفتح زرّها صفحة مصحفي في المتجر.
   - Google Play: the card itself may appear every three days until the store is opened (app-cards.js gives it its turn).
     It goes straight to the store page; it never asks for an opinion or a number of stars first.
   - App Store: Apple shows its own rating sheet (guideline 5.6.1), so nothing of ours opens by itself there;
     our card opens only when the person taps «قيّم مصحفي». */
const RATE_KEY = 'mushafi.rate.v1', RATE_EVERY_DAYS = 3, RATE_APPLE_DAYS = 30;
const rateIOS = () => window.MushafiPlatform === 'ios';
/** Copies from outside Google Play cannot be rated there. */
const ratePlay = () => { try { return !rateIOS() && typeof window.AndroidReader?.openAppReview === 'function' && window.AndroidReader.isPlayStoreBuild?.() === true } catch (e) { return false } };
const rateCan = () => rateIOS() || ratePlay();
function rateState() { try { return JSON.parse(localStorage.getItem(RATE_KEY) || '{}') } catch (e) { return {} } }
function rateSave(s) { try { localStorage.setItem(RATE_KEY, JSON.stringify(s)) } catch (e) {} }
const rateDay = (t = Date.now()) => { const d = new Date(t); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000) };
function rateOpenStore() {
  const s = rateState(); s.done = Date.now(); rateSave(s);
  if (typeof window.AndroidReader?.openAppReview === 'function') window.AndroidReader.openAppReview();
  else window.open('https://apps.apple.com/app/id6832528924?action=write-review', '_blank', 'noopener');
}
function rateDue() {
  if (!rateCan()) return false;
  const s = rateState(); if (s.done) return false;
  // never on the first day the app is used: the welcome and the first tour come first
  if (s.first == null) { s.first = rateDay(); rateSave(s); }
  if (rateDay() - s.first < 1) return false;
  return s.last == null || rateDay() - s.last >= (rateIOS() ? RATE_APPLE_DAYS : RATE_EVERY_DAYS);
}
/** Its turn among the home cards. */
function rateAsk() {
  const s = rateState(); s.last = rateDay(); s.count = (s.count || 0) + 1; rateSave(s);
  if (rateIOS()) window.AndroidReader?.requestAppReview?.(); else rateOpenCard();
}
function rateOpenCard() {
  if (document.querySelector('.rate-overlay')) return;
  const o = document.createElement('div');
  o.className = 'rate-overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'قيّم مصحفي');
  const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.4 2.95 5.98 6.6.96-4.78 4.65 1.13 6.57L12 17.45l-5.9 3.11 1.13-6.57L2.45 9.34l6.6-.96z"/></svg>';
  o.innerHTML = `<div class="rate-card" tabindex="-1">
    <div class="rate-icon">${typeof mushafiBrandIcon === 'function' ? mushafiBrandIcon() : ''}</div>
    <h2>قيّم مصحفي</h2>
    <p>تقييمك يعين غيرك على الوصول إليه.</p>
    <button type="button" class="rate-stars" data-store aria-label="قيّم مصحفي">${star.repeat(5)}</button>
    <small class="rate-hint">التقييم من نجمة إلى خمس نجوم</small>
    <button type="button" class="rate-store" data-store>${rateIOS() ? 'قيّم في App Store' : 'قيّم في Google Play'}</button>
    <button type="button" class="rate-later" data-later>لاحقًا</button>
  </div>`;
  o.addEventListener('click', e => {
    if (e.target.closest('[data-store]')) { rateClose(); try { window.AndroidReader?.haptic?.(1) } catch (x) {} rateOpenStore() }
    else if (e.target === o || e.target.closest('[data-later]')) rateClose();
  });
  document.body.append(o); try { uiLocalize(o) } catch (e) {}
  o.firstElementChild.focus({preventScroll: true});
}
function rateClose() {
  const o = document.querySelector('.rate-overlay:not(.out)'); if (!o) return false;
  o.classList.add('out'); setTimeout(() => o.remove(), 220); return true;
}
const rateBack = window.handleNativeBack;
window.handleNativeBack = function (...args) { return rateClose() || (rateBack ? rateBack.apply(this, args) : false) };
