#!/usr/bin/env bash
# Gate for the website APK (publish-apk.yml). Refuses an APK that phones on the website version could not take as an
# update, or that is signed by anyone else. Prints VERSION_CODE=… and VERSION_NAME=… read from the APK itself.
#   website-apk-gate.sh CURRENT.apk NEW.apk [CURRENT_VERSION_CODE]
# Needs APKSIGNER and AAPT2 (paths, or on PATH).
# The one signer change allowed is the planned move of 3.1.77 (239): from the old test key to the release key, with a
# v3 proof of rotation for Android 9+ (API 28+). Older Android keeps the old key in the same file (see AppUpdateSigners).
set -euo pipefail
CUR=$1 NEW=$2 CUR_CODE=${3:-0}
APKSIGNER=${APKSIGNER:-apksigner} AAPT2=${AAPT2:-aapt2}
LEGACY_TEST=feab6fcacfe61cfae6c68e6a955af57db658fb201eeae0023fa11402d455af56
RELEASE=${WEBSITE_RELEASE_SHA256:-6d53b5c792899c69566a35432408b28bf6b60c5697f66587e9fd31546465092e}
fail() { echo "::error::$*. Nothing was published."; exit 1; }

all=$("$AAPT2" dump badging "$NEW") || fail "aapt2 could not read the APK"
badging=${all%%$'\n'*}  # first line (no pipe into head: with pipefail an early close would end the script)
pkg=$(sed -n "s/.*package: name='\([^']*\)'.*/\1/p" <<<"$badging")
code=$(sed -n "s/.*versionCode='\([0-9]*\)'.*/\1/p" <<<"$badging")
name=$(sed -n "s/.*versionName='\([^']*\)'.*/\1/p" <<<"$badging")
[ "$pkg" = com.mushafi.app ] || fail "the APK is for '$pkg', not the website app com.mushafi.app"
[ -n "$code" ] && [ "$code" -gt "$CUR_CODE" ] || fail "the APK's versionCode ($code) is not above today's ($CUR_CODE)"
grep -q "application-debuggable" <<<"$all" && echo "::warning::The APK is debuggable (as every website version so far)."

certs() { "$APKSIGNER" verify --print-certs --min-sdk-version "$2" --max-sdk-version "$2" "$1" 2>/dev/null | sed -n 's/.*certificate SHA-256 digest: //p' | sort -u | tr '\n' ' '; }
lineage=$("$APKSIGNER" lineage --in "$NEW" --print-certs 2>/dev/null | sed -n 's/.*certificate SHA-256 digest: //p' | tr '\n' ' ' || true)
rotated=0
for sdk in 23 24 26 28 30 33 34 35 36; do
  a=$(certs "$CUR" $sdk) b=$(certs "$NEW" $sdk)
  [ -n "$b" ] || fail "Android API $sdk: the new APK does not verify"
  [ "$a" = "$b" ] && continue
  # Signer differs: only the planned test key → release key move, only where Android honours a proof of rotation.
  [ "$sdk" -ge 28 ] && [ "$a" = "$LEGACY_TEST " ] && [ "$b" = "$RELEASE " ] && [ "$lineage" = "$LEGACY_TEST $RELEASE " ] \
    || fail "Android API $sdk: the new APK is signed by ${b:-nobody}, not by today's signer ${a:-?} (or the one planned move to the release key with a proof of rotation)"
  rotated=1
done
[ $rotated = 1 ] && echo "Signer: test key → release key with a proof of rotation on Android 9+; the test key on Android 6–8, as planned" \
                 || echo "Signer matches today's APK on Android API 23–36"
# A rotated APK is offered to Android 9+ only (the updater skips an update whose minSdk is above the phone's): on
# Android 6-8 it would still carry the public test key, so those phones stay on the previous version and are sent
# to Google Play instead.
cur_lineage=$("$APKSIGNER" lineage --in "$CUR" --print-certs 2>/dev/null | sed -n 's/.*certificate SHA-256 digest: //p' | tr '\n' ' ' || true)
# …and so is every later version once the move has happened (today's APK already carries the proof of rotation).
[ $rotated = 1 ] || [ -n "$cur_lineage" ] && echo "OFFER_MIN_SDK=28" || echo "OFFER_MIN_SDK=23"
echo "VERSION_CODE=$code"
echo "VERSION_NAME=$name"
