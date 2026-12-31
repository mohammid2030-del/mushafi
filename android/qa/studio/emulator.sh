#!/bin/bash
# Installs the test build, opens the studio through the page itself, makes a film and a picture, and pulls both.
set -e
cd "$(dirname "$0")"; mkdir -p out
APK=$(ls ../../gradle-build/outputs/apk/debug/*.apk | head -1); P=$("$ANDROID_SDK_ROOT/build-tools/36.0.0/aapt2" dump packagename "$APK")
adb install -g "$APK" | tail -1
adb logcat -c
{ node emulator.cjs "$P" | tee out/log.txt && grep -q "^PASSED" out/log.txt; } || { adb logcat -d | grep -E "MushafiStudio|AndroidRuntime|chromium|lowmemory|am_crash|has died|Force finishing" | tail -80; adb exec-out screencap -p > out/fail.png; exit 1; }
