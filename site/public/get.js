/* مصحفي — /get, the one link for social posts, ads and QR codes.
   Android tries Google Play and iPhone/iPad the App Store, once; the page itself is the fallback: it stays on screen
   with the store buttons when the store does not open (in-app browsers, no Google Play, a dismissed prompt).
   Computers go to the website's download section, which shows the buttons and a QR code.
   Knowing the system does not mean the store is there, so nothing here assumes it: the attempt never replaces the page. */
(function () {
  'use strict';
  var PKG = 'com.mohammedasif.mushafi', APPLE_ID = '6832528924';
  var ua = navigator.userAgent || '';
  var q; try { q = new URL(location.href).searchParams; } catch (e) { q = { get: function () { return null; } }; }

  // iPadOS Safari presents itself as a Mac; a Mac has no touch screen.
  var touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  var ios = /iPhone|iPad|iPod/.test(ua) || touchMac;
  var android = !ios && /Android/i.test(ua);
  // Systems with no Google Play and no App Store at all (HarmonyOS NEXT, KaiOS…).
  var otherMobile = !ios && !android && /Mobi|KAIOS|OpenHarmony|ArkWeb|HarmonyOS|Tizen/i.test(ua);
  // Browsers inside other apps: they may refuse to hand a link to a store, and an unknown address there can replace the
  // page with an error, so no automatic attempt; the buttons do the work. (WhatsApp, Telegram and X on iOS, and WhatsApp
  // on Android, open links in the system browser or its in-app sheet, which behaves like the browser.)
  var inApp = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Snapchat|TikTok|musical_ly|BytedanceWebview|trill_|Line\/|MicroMessenger|Telegram-Android|TwitterAndroid|Twitter for i|; wv\)/i.test(ua);
  // A Huawei/Honor browser on Android often has no Google Play; the attempt still runs (it falls back to this page).
  var maybeNoPlay = android && /HuaweiBrowser|HMSCore|HarmonyOS/i.test(ua);

  var $ = function (id) { return document.getElementById(id); };
  var tr = function (s) { return window.mushafiI18n ? window.mushafiI18n.t(s) : s; };
  var status = $('gStatus');
  function say(ar) { status.setAttribute('data-ar', ar); status.textContent = tr(ar); }
  // Google's badge comes in each of the site's languages; Apple's official badge here is the English one.
  function onLang() {
    var ar = status.getAttribute('data-ar'); if (ar) status.textContent = tr(ar);
    var l = window.mushafiI18n ? window.mushafiI18n.lang() : 'ar', img = $('gPlayImg'), want = '/badges/google-play-' + l + '.png';
    if (img.getAttribute('src') !== want) img.src = want;
  }
  document.addEventListener('mushafi:lang', onLang);
  onLang(); // i18n.js (loaded first) has already applied the visitor's language

  // Own store first; the other stays for someone sending the link on.
  if (ios) $('gStores').insertBefore($('gApple'), $('gPlay'));
  if (inApp && (android || ios)) $('gInApp').hidden = false;
  if (otherMobile || q.get('r') === 'noplay' || maybeNoPlay) $('gNoPlay').hidden = false;
  document.documentElement.classList.add(ios ? 'is-ios' : android ? 'is-android' : otherMobile ? 'is-mobile' : 'is-desktop');

  // One count per visit that ends up showing this page as the fallback (nothing about the visitor is sent).
  var counted = false;
  function fallbackShown() {
    if (counted) return; counted = true;
    try { navigator.sendBeacon('/api/hit', 'f'); } catch (e) {}
  }

  // Computers: the website, with the download buttons and the QR code (no way back here, so no loop).
  if (!android && !ios && !otherMobile) {
    if (q.get('s') !== '0') { location.replace('/#download'); return; }
    return;
  }

  // At most one automatic attempt per tab every 10 minutes, and none when the store sent us back (?s=0):
  // going back from the store, reloading or a store that bounces the visitor can never start a loop.
  var KEY = 'mushafi-get-tried', now = Date.now(), last = 0;
  try { last = Number(sessionStorage.getItem(KEY)) || 0; } catch (e) {}
  var allowed = q.get('s') !== '0' && !inApp && !otherMobile && now - last > 600000;
  if (!allowed) { say('اختر المتجر من الأزرار بالأسفل.'); fallbackShown(); return; }
  try { sessionStorage.setItem(KEY, String(now)); } catch (e) {}

  var target;
  if (android) {
    // Chrome, Samsung Internet, Edge, Firefox and Opera hand this to Google Play; with no Google Play they open the
    // fallback address instead: this page, told not to try again.
    var back = location.origin + '/get?s=0&r=noplay' + (q.get('lang') ? '&lang=' + encodeURIComponent(q.get('lang')) : '');
    target = 'intent://details?id=' + PKG + '#Intent;scheme=market;package=com.android.vending;S.browser_fallback_url=' + encodeURIComponent(back) + ';end';
    say('جارٍ فتح Google Play…');
  } else {
    // The App Store app; Safari may ask first. If that is refused, this page stays.
    target = 'itms-apps://apps.apple.com/app/id' + APPLE_ID;
    say('جارٍ فتح App Store…');
  }
  var left = false;
  document.addEventListener('visibilitychange', function () { if (document.hidden) left = true; });
  window.addEventListener('pagehide', function () { left = true; });
  setTimeout(function () { try { location.href = target; } catch (e) {} }, 60);
  // Still here after a moment: the store did not open (or opened and the visitor came back). The buttons are ready.
  setTimeout(function () {
    say('إن لم يفتح المتجر، اضغط على الزر بالأسفل.');
    if (!left) fallbackShown();
  }, 2500);
})();
