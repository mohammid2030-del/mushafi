'use strict';
/* Mushaf text language (Arabic ↔ translation of the meanings) in the reader's new panel (rc2).
   The old tap controls, where the switch used to live (readerLanguageTools in quran-translation.js), are always hidden
   since the new panel replaced them (reader-ui.css), so the switch is offered here too. It only calls the existing
   path, setQuranTextLanguage (quran-translation-guide.js): Arabic applies at once, a translation opens the guide
   first. It reads no translation data itself and changes no Quran text. Shown only where a translation exists: the
   app in en, ur, bn, tr, fr, am or ru. The choice is kept in localStorage.quranTextLanguage, as before. */
(function () {
  const LOCALES = ['en', 'ur', 'bn', 'tr', 'fr', 'am', 'ru'];
  // The same labels as the old switch in readerLanguageTools.
  const ARABIC = { ur: 'عربی', bn: 'আরবি', tr: 'Arapça', fr: 'Arabe', am: 'ዐረብኛ', ru: 'Арабский', en: 'Arabic' };
  const MEANING = { ur: 'اردو ترجمہ', bn: 'বাংলা অনুবাদ', tr: 'Türkçe meal', fr: 'Traduction française', am: 'የአማርኛ ትርጉም', ru: 'Русский перевод', en: 'English' };
  function qlDecorate(el) {
    const bot = el.querySelector('.rc2-bot');
    el.querySelector('.rc2-ql')?.remove(); el.classList.remove('has-ql');
    let ui; try { ui = uiLocale() } catch (e) { return }
    if (!bot || view !== 'reader' || !LOCALES.includes(ui)) return;
    const meaning = quranMeaningLocale(), shown = englishQuranActive() ? meaning : 'ar';
    const group = document.createElement('div');
    group.className = 'rc2-ql'; group.setAttribute('role', 'group'); group.setAttribute('data-no-translate', '');
    group.setAttribute('aria-label', uiTranslate('لغة قراءة القرآن')); group.dir = ui === 'ur' ? 'rtl' : 'ltr';
    for (const [code, label] of [['ar', ARABIC[ui] || ARABIC.en], [meaning, MEANING[ui] || MEANING.en]]) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.lang = ui; b.dataset.quranLanguage = code;
      b.setAttribute('aria-pressed', String(shown === code));
      b.onclick = e => { e.stopPropagation(); if (shown !== code) setQuranTextLanguage(code) };
      group.append(b);
    }
    bot.prepend(group); el.classList.add('has-ql');
  }
  const prev = window.rc2Decorate; // khatma-ui.js decorates the panel in khatma mode: keep it
  window.rc2Decorate = function (el) {
    let r; try { r = prev?.apply(this, arguments) } catch (e) {}
    try { qlDecorate(el) } catch (e) {}
    return r;
  };
})();
