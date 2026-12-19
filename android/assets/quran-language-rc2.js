'use strict';
/* Mushaf text language (Arabic ↔ translation of the meanings) in the reader's new panel (rc2).
   The old tap controls, where the switch used to live (readerLanguageTools in quran-translation.js), are always hidden
   since the new panel replaced them (reader-ui.css), so the switch is offered here too. It only calls the existing
   path, setQuranTextLanguage (quran-translation-guide.js): Arabic applies at once, a translation opens the guide
   first. It reads no translation data itself and changes no Quran text. Shown only where a translation exists: the
   app in en, ur, bn, tr, fr, am or ru. The choice is kept in localStorage.quranTextLanguage, as before.
   Layout: beside the page count when the row has room (no wird / khatma button there), else on its own line above it.
   The quick actions move up by exactly what the bottom card grew, so their gap above it never changes.
   Accessibility: a radio group (one of two), roving focus with the arrow keys; Enter / Space choose. */
(function () {
  const LOCALES = ['en', 'ur', 'bn', 'tr', 'fr', 'am', 'ru'];
  // The same labels as the old switch in readerLanguageTools.
  const ARABIC = { ur: 'عربی', bn: 'আরবি', tr: 'Arapça', fr: 'Arabe', am: 'ዐረብኛ', ru: 'Арабский', en: 'Arabic' };
  const MEANING = { ur: 'اردو ترجمہ', bn: 'বাংলা অনুবাদ', tr: 'Türkçe meal', fr: 'Traduction française', am: 'የአማርኛ ትርጉም', ru: 'Русский перевод', en: 'English' };
  function place(el, bot, group) {
    const bl = bot.querySelector('.rc2-bl'), qa = el.querySelector('.rc2-qa'), h0 = bot.offsetHeight;
    if (bl && !bl.querySelector('button')) {
      group.classList.add('inline'); bl.classList.add('has-ql'); bl.append(group);
      if (bl.scrollWidth > bl.clientWidth + 1) { group.classList.remove('inline'); bl.classList.remove('has-ql'); bot.prepend(group) } // no room: own line
    } else bot.prepend(group);
    const grew = bot.offsetHeight - h0;
    if (qa && grew > 0) qa.style.marginBottom = grew + 'px';
  }
  function qlDecorate(el) {
    const bot = el.querySelector('.rc2-bot');
    el.querySelectorAll('.rc2-ql').forEach(g => g.remove()); el.classList.remove('has-ql');
    let ui; try { ui = uiLocale() } catch (e) { return }
    if (!bot || view !== 'reader' || !LOCALES.includes(ui)) return;
    const meaning = quranMeaningLocale(), shown = englishQuranActive() ? meaning : 'ar';
    const group = document.createElement('div');
    group.className = 'rc2-ql'; group.setAttribute('role', 'radiogroup'); group.setAttribute('data-no-translate', '');
    group.setAttribute('aria-label', uiTranslate('لغة قراءة القرآن')); group.dir = ui === 'ur' ? 'rtl' : 'ltr';
    const buttons = [];
    for (const [code, label] of [['ar', ARABIC[ui] || ARABIC.en], [meaning, MEANING[ui] || MEANING.en]]) {
      const b = document.createElement('button'), on = shown === code;
      b.type = 'button'; b.lang = ui; b.dataset.quranLanguage = code;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
      b.innerHTML = '<span class="rc2-ql-tick" aria-hidden="true"></span><span class="rc2-ql-name"></span>';
      b.lastChild.textContent = label;
      b.onclick = e => { e.stopPropagation(); if (shown !== code) setQuranTextLanguage(code) };
      buttons.push(b); group.append(b);
    }
    group.addEventListener('keydown', e => {
      const i = buttons.indexOf(document.activeElement); if (i < 0) return;
      const rtl = getComputedStyle(group).direction === 'rtl';
      const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault(); e.stopPropagation();
      const next = buttons[(i + step + buttons.length) % buttons.length];
      buttons.forEach(b => b.tabIndex = b === next ? 0 : -1); next.focus();
    });
    el.classList.add('has-ql');
    place(el, bot, group);
  }
  const prev = window.rc2Decorate; // khatma-ui.js decorates the panel in khatma mode: keep it
  window.rc2Decorate = function (el) {
    let r; try { r = prev?.apply(this, arguments) } catch (e) {}
    try { qlDecorate(el) } catch (e) {}
    return r;
  };
})();
