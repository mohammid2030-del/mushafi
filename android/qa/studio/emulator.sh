#!/bin/bash
# Installs the test build, opens the studio through the page itself, makes a film and a picture, and pulls both.
set -e
cd "$(dirname "$0")"; mkdir -p out
APK=$1; P=$("$ANDROID_SDK_ROOT/build-tools/36.0.0/aapt2" dump packagename "$APK")
adb install -g "$APK" | tail -1
adb logcat -c
# SKIP=friday: not a Friday, when a sheet of its own opens over Home
case "$SKIP" in *friday*) adb root; sleep 3; adb wait-for-device; adb shell settings put global auto_time 0; adb shell date "$(date -u -d "${DAY:-sunday 10:00}" +%m%d%H%M%Y.%S)";; esac
{ timeout 1500 node emulator.cjs "$P" 2>&1 | tee out/log.txt && grep -q "^PASSED" out/log.txt && { timeout 30 adb logcat -d -s MushafiStudio | tail -20 | tee out/studio.txt; true; }; } || { timeout 30 adb logcat -d > out/logcat.txt; grep -E "MushafiStudio|AndroidRuntime|chromium|lowmemory|am_crash|has died|Force finishing" out/logcat.txt | tail -40 || true; timeout 30 adb exec-out screencap -p > out/fail.png || true; exit 1; }
