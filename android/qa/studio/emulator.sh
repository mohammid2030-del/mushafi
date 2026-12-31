#!/bin/bash
# Installs the test build, opens the studio through the page itself, makes a film and a picture, and pulls both.
set -e
cd "$(dirname "$0")"; mkdir -p out
APK=$1; P=$("$ANDROID_SDK_ROOT/build-tools/36.0.0/aapt2" dump packagename "$APK")
adb install -g "$APK" | tail -1
adb logcat -c
{ timeout 1500 node emulator.cjs "$P" 2>&1 | tee out/log.txt && grep -q "^PASSED" out/log.txt && { timeout 30 adb logcat -d -s MushafiStudio | tail -20 | tee out/studio.txt; true; }; } || { timeout 30 adb logcat -d > out/logcat.txt; grep -E "MushafiStudio|AndroidRuntime|chromium|lowmemory|am_crash|has died|Force finishing" out/logcat.txt | tail -40 || true; timeout 30 adb exec-out screencap -p > out/fail.png || true; exit 1; }
