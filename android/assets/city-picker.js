'use strict';
/* «اختيار المدينة»: prayer times, qibla and weather for a city the person chooses, for those who keep location off.
   The list (cities.js) is inside the app, so searching sends nothing anywhere. The chosen city belongs to this device:
   the phone keeps it over the automatic location, the account and backups until it is changed or turned off here. */
(function () {
  const LANGS = ['ar', 'ur', 'bn', 'tr', 'fr', 'am', 'ru'];
  let rows = null, keys = null, regions = null, regionsFor = '';
  // One spelling for what people type: no accents or harakat, one alif, ة = ه, Persian and Arabic ك/ي alike, no «ال».
  const fold = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '').toLowerCase()
    .replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/[ئىیے]/g, 'ي').replace(/[ةہۀۂھ]/g, 'ه').replace(/ک/g, 'ك').replace(/ı/g, 'i').replace(/ß/g, 'ss')
    .replace(/[’‘'`ʿʾ.]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').replace(/(^| )ال(?=\S{2})/g, '$1').trim();
  function load() {
    if (rows) return;
    rows = cityData.rows.split('\n').map(line => line.split('|'));
    keys = rows.map(r => r.slice(6, 13).concat(r[0], (r[13] || '').split('~')).filter(Boolean).map(fold));
  }
  const lang = () => uiLocale().split('-')[0];
  const nameOf = r => { const i = LANGS.indexOf(lang()); return (i >= 0 && r[6 + i]) || r[0] };
  function regionNames() {
    if (regions && regionsFor === lang()) return regions;
    let names = null; try { names = new Intl.DisplayNames([lang()], { type: 'region' }) } catch (e) { }
    regionsFor = lang();
    return regions = cityData.countries.map(code => { if (code === 'IL' || !names) return ''; try { return names.of(code) } catch (e) { return '' } });
  }
  const regionOf = r => [r[5], regionNames()[+r[4]]].filter(Boolean).join(lang() === 'ar' || lang() === 'ur' ? '، ' : ', ');
  function search(text, limit = 40) {
    load(); const q = fold(text); if (!q) return nearby(limit);
    const countries = new Set(); let exact = -1; if (q.length > 2) regionNames().forEach((n, i) => { if (n && fold(n) === q) exact = i; if (n && (' ' + fold(n)).includes(' ' + q)) countries.add(i) });
    const found = [[], [], [], [], []];
    for (let i = 0; i < keys.length; i++) {
      let best = 9;
      for (const k of keys[i]) {
        const rank = k === q ? 0 : k.startsWith(q) ? 1 : k.includes(' ' + q) ? 2 : q.length > 2 && k.includes(q) ? 4 : 9;
        if (rank < best) best = rank;
      }
      if (best > 0 && exact === +rows[i][4]) best = 1;
      if (best > 3 && countries.has(+rows[i][4])) best = 3;
      if (best < 9 && found[best].length < limit) found[best].push(rows[i]);
    }
    return found.flat().slice(0, limit);
  }
  // Before typing: the larger cities on this phone's clock.
  function nearby(limit) {
    load(); let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone } catch (e) { }
    const i = cityData.zones.indexOf(zone), same = i < 0 ? [] : rows.filter(r => +r[3] === i);
    return (same.length ? same : rows).slice(0, limit);
  }
  function save(place) {
    const native = window.AndroidReader?.setManualPlace;
    if (native) {
      let result; try { result = JSON.parse(AndroidReader.setManualPlace(place ? JSON.stringify(place) : '')) } catch (e) { result = { error: true } }
      if (result.error && !result.days) return false;
      prayerData = result; prayerReadAt = Date.now(); if (result.settings) saveJSON('prayerSettings', result.settings); return true;
    }
    return !place || savePrayerConfig({ ...copyPrayerSettings(), ...place, confirmed: true });
  }
  function refresh() {
    automaticLocationSignature = '';
    if (view === 'onboarding' && onboardingState) {
      const s = readPrayerData().settings; Object.assign(onboardingState.settings, { latitude: s.latitude, longitude: s.longitude, timezone: s.timezone, city: s.city, confirmed: s.confirmed });
      onboardingLocationError = ''; onboardingPersist(); renderWelcome(); return;
    }
    if (view === 'home') { home(); return }
    if (view === 'prayer-settings') { prayerQuietRender('location'); return }
    onAutomaticLocationChanged();
  }
  const placeOf = row => ({ city: nameOf(row).slice(0, 80), latitude: +row[1], longitude: +row[2], timezone: cityData.zones[+row[3]] });
  function choose(row) {
    const place = placeOf(row);
    if (!save(place)) { showSmallNotice('تعذر حفظ هذه المدينة على جهازك؛ جرّب أقرب مدينة أخرى'); return false }
    closeFeatureSheet(); refresh(); showSmallNotice('المواقيت والقبلة الآن حسب المدينة التي اخترتها'); return true;
  }
  // Back to the phone's own location. Returns whether there was a chosen city to turn off.
  window.clearManualCity = function () { if (!automaticLocationState().manual) return false; save(null); return true };
  window.openCityPicker = function () {
    const box = featureSheet('اختر مدينتك', 'city-picker'); box.closest('.feature-sheet').classList.add('city-sheet');
    box.innerHTML = `<label class="city-search">${uiIcon('search')}<input type="search" id="city-search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="60" placeholder="ابحث باسم المدينة أو الدولة" aria-label="ابحث باسم المدينة أو الدولة"></label><p class="city-note" id="city-note" role="status">جارٍ فتح قائمة المدن…</p><div class="city-list" id="city-list"></div><p class="city-note city-privacy">البحث داخل جهازك. إن لم تجد مدينتك فاختر أقرب مدينة إليها.</p>`;
    const input = box.querySelector('input'), list = box.querySelector('#city-list'), note = box.querySelector('#city-note'); let timer = 0;
    const show = () => {
      const found = search(input.value), typed = !!input.value.trim();
      note.textContent = found.length ? typed ? '' : 'مدن بتوقيت جهازك' : 'لا توجد مدينة بهذا الاسم. جرّب كتابة أخرى أو أقرب مدينة كبيرة.'; note.hidden = !note.textContent;
      list.textContent = ''; list.scrollTop = 0;
      for (const row of found) {
        const button = document.createElement('button'), name = document.createElement('b'), region = document.createElement('small');
        button.type = 'button'; button.className = 'city-row'; name.textContent = nameOf(row); region.textContent = regionOf(row);
        name.dir = region.dir = 'auto'; name.translate = region.translate = false; name.dataset.noTranslate = region.dataset.noTranslate = '';
        button.append(name, region); button.onclick = () => choose(row); list.append(button);
      }
    };
    MushafiData.load('cities').then(() => { if (!box.isConnected) return; show(); input.oninput = () => { clearTimeout(timer); timer = setTimeout(show, 120) } })
      .catch(() => { if (box.isConnected) note.textContent = 'تعذر فتح قائمة المدن. أغلق النافذة ثم افتحها مرة أخرى.' });
  };
  window.citySearch = search;
  window.cityPlaces = { search, name: nameOf, region: regionOf, place: placeOf, choose };   // whats-new.js
})();
