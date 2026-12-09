# «تبرّع عبر إحسان» (Donate via Ehsan)

Approved by Ehsan for Mushafi users. Ehsan asked for the subtitle «عطاؤك يصل في ثوانٍ».

- **Home card**: `hlEhsanCard()` in `assets/home-layout.js`, right under the «تابع القراءة» card. Its colours are the same in light and dark themes. Logo: `assets/images/ehsan-logo.png`, Ehsan's approved coloured partner logo (stacked mark). The card follows the design Ehsan approved: a navy-to-teal strip on top, a faint Ehsan logo behind it, and a «تبرّع ‹» pill.
- **Saudi Arabia only**: donations through Ehsan work only inside the Kingdom, so `ehsanAvailable()` shows the card only there.
  - The device time zone must be `Asia/Riyadh`; it changes by itself when the phone enters or leaves the Kingdom.
  - If the user also confirmed a prayer location, that point must be inside a simplified Saudi border (`EHSAN_SAUDI`).
  - This is the same rule as the earlier `ehsan-test` build.
  - Nothing is sent anywhere for this check.
- **Link**: Ehsan's FastDonation link for Mushafi (constant in `EhsanBrowserActivity.DONATION_URL` and `ExternalLinks.ehsanDonation`).
- **Android**: `EhsanBrowserActivity`, an isolated WebView with no app JavaScript bridge, restored from the former charity browser. The native bar shows the real host, with Back, reload, open-outside and close. Payment stays on ehsan.sa, and Mushafi reads no amount, card or page data.
- **iPhone**: opens in Safari (App Store 3.2.2: donations are completed outside the app).
- **Return after payment**: if Ehsan redirects to `mushafi-app://ehsan/done` (or `https://go.mushafiapp.com/ehsan/done` inside the Android browser), the app closes the Ehsan page and shows «تقبّل الله منك», with «متابعة إلى مصحفي» in Mushafi gold.
  - The thank-you is never shown on a plain close, because the payment result is unknown.
  - Ehsan must configure this redirect on their side. Until they do, the user returns with ✕ or Back.
  - On iPhone the https form would also need the go.mushafiapp.com association file, so only the `mushafi-app://` form works there.
- **Test**: `qa/ehsan/home-card.browser.cjs`. It covers Saudi-only visibility (time zone and confirmed location, inside and outside), placement under «تابع القراءة», identical colours in both themes, the new text, the logo, the native call, the one-shot return sheet, Arabic and English, and light and dark themes.
