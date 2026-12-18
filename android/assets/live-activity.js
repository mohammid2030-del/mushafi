/* Dynamic Island / Live Activities switches on the prayer page (iOS only; hidden elsewhere). */
(function () {
  if (typeof renderPrayerPage !== 'function') return;
  const A = () => (window.AndroidReader && typeof window.AndroidReader.liveActivityStatus === 'function') ? window.AndroidReader : null;
  if (!A()) return;
  const read = (fn, ...a) => { try { const v = A()[fn](...a); return typeof v === 'string' ? JSON.parse(v) : v } catch (e) { return null } };
  const tr = s => typeof uiTranslate === 'function' ? uiTranslate(s) : s;
  const sw = (label, id, on, hint) => typeof prayerSwitch === 'function' ? prayerSwitch(label, id, on, hint)
    : `<label class="prayer-toggle"><span><strong>${label}</strong>${hint ? '<small>' + hint + '</small>' : ''}</span><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span class="prayer-switch" aria-hidden="true"></span></label>`;

  function card(st) {
    const note = st.enabled ? '' : `<p class="la-note">${tr('الأنشطة الحية متوقفة لمصحفي. فعّلها من الإعدادات ← مصحفي ← الأنشطة الحية.')}</p>`;
    return `<section class="prayer-settings-card la-card pg-glass" data-la-card>
      <h3>${tr('شريط الكاميرا (Dynamic Island)')}</h3>
      ${sw(tr('الصلاة القادمة في الشريط'), 'la-prayer', !!st.prayer, tr('عدّاد تنازلي للأذان ثم الإقامة على الشريط وشاشة القفل'))}
      ${sw(tr('عدّاد الإفطار في رمضان'), 'la-iftar', !!st.iftar, tr('يظهر في أيام رمضان فقط'))}
      ${note}
    </section>`;
  }

  function mount() {
    if (typeof view !== 'undefined' && view !== 'prayer') return;
    const page = document.querySelector('.prayer-page');
    if (!page || page.querySelector('[data-la-card]')) return;
    const st = read('liveActivityStatus');
    if (!st || !st.supported) return;
    const anchor = page.querySelector('.prayer-method-note');
    anchor ? anchor.insertAdjacentHTML('beforebegin', card(st)) : page.insertAdjacentHTML('beforeend', card(st));
    const bind = (id, fn) => {
      const el = page.querySelector('#' + id);
      if (el) el.addEventListener('change', () => { const r = read(fn, el.checked); if (r && el.checked && !r.enabled && typeof showSmallNotice === 'function') showSmallNotice(tr('فعّل «الأنشطة الحية» لمصحفي من إعدادات الآيفون')) });
    };
    bind('la-prayer', 'liveSetPrayer');
    bind('la-iftar', 'liveSetIftar');
  }

  const prev = renderPrayerPage;
  renderPrayerPage = function (...args) { const r = prev.apply(this, args); try { mount() } catch (e) {} return r };
  try { mount() } catch (e) {}
})();
