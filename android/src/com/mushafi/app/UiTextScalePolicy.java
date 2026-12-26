package com.mushafi.app;
/** The phone's font size and the app's WebView.
 *  The page is never enlarged with WebView textZoom: that grew every font but no line height, box or breakpoint,
 *  so text ran into its neighbours at large sizes. The scale is handed to the page instead (text-size.js), which
 *  applies it to text, line heights and breakpoints together. Readers with fixed pages keep their own sizes. */
final class UiTextScalePolicy {
 static final int WEB_TEXT_ZOOM = 100;
 static final float MIN = 0.85f, MAX = 2f;
 /** The scale the page applies (Configuration.fontScale, held to 0.85–2; 1 when unknown). */
 static float pageScale(float fontScale) {
  if(Float.isNaN(fontScale) || Float.isInfinite(fontScale) || fontScale<=0) return 1f;
  return Math.max(MIN, Math.min(MAX, fontScale));
 }
}
