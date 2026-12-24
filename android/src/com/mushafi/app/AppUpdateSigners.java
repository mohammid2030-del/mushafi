package com.mushafi.app;
import java.util.Collection;
import java.util.Set;
/** Which signing identity a website-version update may carry (SHA-256 of the certificates, lower-case hex).
 *  The same current signer as the installed app, as before. Plus one planned move, and only that one: from the
 *  public test key every website version up to 3.1.76 was signed with, to Mushafi's release key, when the new APK
 *  proves it with its own key-rotation history (APK Signature Scheme v3, verified by Android before this runs).
 *  Anyone can sign with the public test key, but not with the release key, so a rotation to any other key, a test-key
 *  APK over a release-key install, or an APK without the history are all refused. Pure: unit-tested in qa/unit. */
final class AppUpdateSigners {
 static final String LEGACY_TEST="feab6fcacfe61cfae6c68e6a955af57db658fb201eeae0023fa11402d455af56";
 static final String RELEASE="6d53b5c792899c69566a35432408b28bf6b60c5697f66587e9fd31546465092e";
 private AppUpdateSigners(){}
 /** installed / archive: current signers; history: the archive's signing-certificate history (null when none). */
 static boolean accepted(Set<String> installed,Set<String> archive,Collection<String> history){
  if(installed==null||archive==null||installed.isEmpty()||archive.isEmpty())return false;
  if(installed.equals(archive))return true;
  return installed.size()==1&&installed.contains(LEGACY_TEST)&&archive.size()==1&&archive.contains(RELEASE)
   &&history!=null&&history.contains(LEGACY_TEST)&&history.contains(RELEASE);
 }
}
