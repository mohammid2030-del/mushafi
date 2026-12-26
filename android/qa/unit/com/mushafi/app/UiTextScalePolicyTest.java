package com.mushafi.app;
public final class UiTextScalePolicyTest {
 public static void main(String[] args){
  check(100,UiTextScalePolicy.WEB_TEXT_ZOOM);
  check(1f,UiTextScalePolicy.pageScale(1));check(1.3f,UiTextScalePolicy.pageScale(1.3f));check(2f,UiTextScalePolicy.pageScale(2));
  check(2f,UiTextScalePolicy.pageScale(8));check(0.85f,UiTextScalePolicy.pageScale(0.5f));
  check(1f,UiTextScalePolicy.pageScale(Float.NaN));check(1f,UiTextScalePolicy.pageScale(0));check(1f,UiTextScalePolicy.pageScale(Float.POSITIVE_INFINITY));
  System.out.println("PASS WebView text zoom stays 100; the page gets the phone's font scale (0.85-2)");
 }
 private static void check(float expected,float actual){if(Math.abs(expected-actual)>1e-6)throw new AssertionError(expected+" != "+actual);}
}
