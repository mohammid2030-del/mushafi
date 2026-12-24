package com.mushafi.app;
import java.util.*;
public final class AppUpdateSignersTest {
 private static int n;
 private static void need(boolean b,String label){n++;if(!b)throw new AssertionError(label);}
 private static Set<String> s(String... v){return new HashSet<>(Arrays.asList(v));}
 public static void main(String[] a){
  String T=AppUpdateSigners.LEGACY_TEST,R=AppUpdateSigners.RELEASE,X="1111111111111111111111111111111111111111111111111111111111111111",Y="2222222222222222222222222222222222222222222222222222222222222222";
  need(T.matches("[0-9a-f]{64}")&&R.matches("[0-9a-f]{64}")&&!T.equals(R),"pinned hashes well formed");
  // Unchanged behaviour
  need(AppUpdateSigners.accepted(s(T),s(T),null),"same test key (3.1.72 -> 238)");
  need(AppUpdateSigners.accepted(s(R),s(R),Arrays.asList(T,R)),"same release key after the move (239 -> later)");
  need(!AppUpdateSigners.accepted(s(T),s(X),null),"unknown key refused");
  need(!AppUpdateSigners.accepted(s(T),s(T,X),null)&&!AppUpdateSigners.accepted(s(T,X),s(T),null),"signer sets must match");
  need(!AppUpdateSigners.accepted(s(),s(),null)&&!AppUpdateSigners.accepted(null,s(T),null)&&!AppUpdateSigners.accepted(s(T),null,null),"missing certificates refused");
  // The one planned move (238 -> 239)
  need(AppUpdateSigners.accepted(s(T),s(R),Arrays.asList(T,R)),"test key -> release key with rotation history");
  need(AppUpdateSigners.accepted(s(T),s(R),Arrays.asList(R,T)),"history order does not matter");
  // Attacks with the public test key
  need(!AppUpdateSigners.accepted(s(T),s(X),Arrays.asList(T,X)),"rotation from the test key to any other key refused");
  need(!AppUpdateSigners.accepted(s(T),s(R),null),"release key without rotation history refused");
  need(!AppUpdateSigners.accepted(s(T),s(R),Arrays.asList(R)),"history without the test key refused");
  need(!AppUpdateSigners.accepted(s(T),s(R),Arrays.asList(X,R)),"history from another key refused");
  need(!AppUpdateSigners.accepted(s(R),s(T),Arrays.asList(T)),"test-key APK over a release-key install refused");
  need(!AppUpdateSigners.accepted(s(X),s(R),Arrays.asList(X,R)),"only the website version's test key may move");
  need(!AppUpdateSigners.accepted(s(T),s(R,Y),Arrays.asList(T,R)),"several current signers refused for the move");
  System.out.println("PASS update signer rule ("+n+" checks): same key as before; test key -> release key only with rotation history; every other key or history refused.");
 }
}
