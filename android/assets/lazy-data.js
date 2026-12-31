'use strict';
/* Big data files that no start-up screen needs are loaded when a screen asks for them, not at start-up.
   - Same files, same place: a <script> from the app's own assets, exactly as index.html loaded them before
     (works offline, passes the page's script-src 'self', served by the Android asset loader and the iOS scheme handler).
   - Loaded once: concurrent requests share one load; a loaded file is never loaded again.
   - Checked: a load counts only if the data is really there (the start-up library check used to do this).
   - On failure: one quiet retry; if that fails too, the next request tries again from the start.
   Screens read the data through the small accessors below, which never throw before the file is loaded. */
const MushafiData = (() => {
  const files = {
    // التفسير الميسر (مجمع الملك فهد), 6236 entries keyed "surah:ayah"
    tafsir: { src: 'tafsir.js', ok: () => typeof tafsirMuyassar !== 'undefined' && !!tafsirMuyassar['1:1'] && !!tafsirMuyassar['114:6'] },
    // المدن (GeoNames), for «اختيار المدينة»
    cities: { src: 'cities.js', ok: () => typeof cityData !== 'undefined' && !!cityData.rows && cityData.zones.length > 100 },
    // «الجديد في مصحفي», opened once after an update and from «المزيد»
    whatsNew: { src: 'whats-new.js', ok: () => typeof window.whatsNew?.open === 'function' },
    // «تخصيص الرئيسية», the editor of Home's arrangement (home-custom.js draws the saved one)
    homeEdit: { src: 'home-edit.js', ok: () => typeof window.homeEdit?.open === 'function' },
    // «استديو مصحفي»: its scenes, its painter, its screens
    studioScenes: { src: 'studio/scenes.js', ok: () => Array.isArray(window.STUDIO_SCENES) },
    studioEngine: { src: 'studio/engine.js', ok: () => typeof window.StudioEngine?.build === 'function' },
    studioMix: { src: 'studio/mix.js', ok: () => typeof window.StudioMix?.passage === 'function' },
    studio: { src: 'studio/studio.js', ok: () => typeof window.studio?.open === 'function' }
  };
  const pending = {};
  const ready = name => { try { return !!files[name] && files[name].ok(); } catch (e) { return false; } };
  function inject(name) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = files[name].src; s.async = true; s.dataset.lazy = name;
      s.onload = () => ready(name) ? resolve() : reject(Error('data incomplete: ' + name));
      s.onerror = () => { s.remove(); reject(Error('data not loaded: ' + name)); };
      document.head.append(s);
    });
  }
  function load(name) {
    if (!files[name]) return Promise.reject(Error('unknown data: ' + name));
    if (ready(name)) return Promise.resolve();
    if (!pending[name]) {
      pending[name] = inject(name)
        .catch(() => new Promise(r => setTimeout(r, 400)).then(() => ready(name) ? undefined : inject(name)))
        .catch(e => { delete pending[name]; throw e; })
        .then(() => { delete pending[name]; });
    }
    return pending[name];
  }
  // Start loading where it will soon be needed (opening the mushaf); never throws, never waits.
  const prefetch = name => { if (!ready(name)) load(name).catch(() => {}); };
  return Object.freeze({ load, ready, prefetch });
})();

// Tafsir of one verse ("2:255"), or undefined while tafsir.js is not loaded.
function tafsirOf(key) { return typeof tafsirMuyassar === 'undefined' ? undefined : tafsirMuyassar[key]; }
