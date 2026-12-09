# «تبرّع عبر إحسان» (Donate via Ehsan)

Approved by Ehsan for Mushafi users. Ehsan asked for the subtitle «عطاؤك يصل في ثوانٍ».

- **Home card**: `hlEhsanCard()` in `assets/home-layout.js`, right under the «تابع القراءة» card. Its colours are the same in light and dark themes. Logo: `assets/images/ehsan-logo.png`, Ehsan's approved coloured partner logo (stacked mark). The card follows the design Ehsan approved: a navy-to-teal strip on top, a faint Ehsan logo behind it, and a «تبرّع ‹» pill.
- **Saudi Arabia only**: donations through Ehsan work only inside the Kingdom, so `ehsanAvailable()` shows the card only there.
  - The device time zone must be `Asia/Riyadh`; it changes by itself when the phone enters or leaves the Kingdom.
  - If the user also confirmed a prayer location, that point must be inside a simplified Saudi border (`EHSAN_SAUDI`).
  - This is the same rule as the earlier `ehsan-test` build.
  - Nothing is sent anywhere for this check.
- **Link**: Ehsan's FastDonation link for Mushafi (constant in `EhsanBrowserActivity.DONATION_URL` and `ExternalLinks.ehsanDonation`).
- **Android**: `EhsanBrowserActivity`, an isolated in-app WebView with no app JavaScript bridge. The native bar shows the real host, with Back, reload and close. **There is no open-in-browser button, and nothing leaves Mushafi for a browser.**
  - A payment step that hands off to a bank or wallet app (`intent:` link with its own scheme) may open that app. On Android 11+ the system refuses browsers for it (`FLAG_ACTIVITY_REQUIRE_NON_BROWSER`).
  - Otherwise the link's https fallback loads in the same screen, or the screen says «هذه الخطوة غير متاحة داخل مصحفي.»
  - Payment stays on ehsan.sa, and Mushafi never reads card data.
- **iPhone**: Ehsan opens in Safari's in-app sheet (`SFSafariViewController`, full screen, gold controls), so the user stays inside Mushafi.
  - The page runs in Safari's own process, with Apple Pay and Safari's cookies, and Mushafi cannot read it.
  - The sheet's Safari button is Apple's and cannot be removed; using it is the user's choice.
  - App Review: guideline 3.2.2 asks that charity donations be collected outside the app, via Safari or SMS. The Safari sheet is Safari, but review may still question it; keep this note ready for App Review.
- **Return after payment** (works without anything from Ehsan):
  - **Android, success**: after the payment step (`eps.ehsan.sa` or `ehsan.sa/Payment`), `EhsanBrowserActivity` checks Ehsan's pages for a success route (success, thank, receipt or completed in the URL) or a success message in the visible text (for example «تمت عملية الدفع بنجاح» or «شكرًا لتبرعك»), with no failure words.
    - The check runs every 2 s, on the device only. Nothing is stored or sent, and form fields are never read.
    - On success, a native panel says «تمّ تبرعك بنجاح، تقبّل الله منك» with a gold «متابعة إلى مصحفي» button. It returns to Mushafi by itself after 5 s, unless the user taps «البقاء في صفحة إحسان».
    - Mushafi then shows «تقبّل الله منك» (`done`).
  - **Android, left early**: closing or going Back after reaching the payment step, without a success page, returns `RESULT_FIRST_USER`. Mushafi then shows the neutral «أهلًا بعودتك إلى مصحفي» (`back`), never a thank-you.
  - **iPhone**: closing the Safari sheet after at least 15 s reports `back` («أهلًا بعودتك إلى مصحفي»). The return link closes the sheet and reports `done`.
    - Mushafi cannot see the payment page inside the Safari sheet, so there is no success detection on iPhone without Ehsan's return link.
    - For older builds that still open the Safari app, the page keeps a fallback: `sessionStorage.ehsanAwayAt`, checked on `visibilitychange` and `appBecameActive`.
  - **Return link**: `mushafi-app://ehsan/done` (or `https://go.mushafiapp.com/ehsan/done` inside the Android browser) still works if Ehsan adds it. It always means `done`.
    - On iPhone the https form would also need the go.mushafiapp.com association file, so only the `mushafi-app://` form works there.
  - **Finding Ehsan's real success page**: `eps.ehsan.sa` answers only from inside Saudi Arabia, so it cannot be probed from CI.
    - In test builds only, a long press on the «تبرّع عبر إحسان» title in the Ehsan screen copies the pages the payment went through: host, path, title and the start of the visible text, with no query strings.
    - Use it after a real test donation to tighten the success patterns.
- **Test**: `qa/ehsan/home-card.browser.cjs`. It covers the return sheets (`done`, `back`, iPhone foreground, one-shot), Saudi-only visibility (time zone and confirmed location, inside and outside), placement under «تابع القراءة», identical colours in both themes, the new text, the logo, the native call, the one-shot return sheet, Arabic and English, and light and dark themes.
