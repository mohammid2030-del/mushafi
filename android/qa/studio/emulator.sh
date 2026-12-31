#!/bin/bash
# Installs the test build, opens the studio through the page itself, makes a film and a picture, and pulls both.
set -e
cd "$(dirname "$0")"; mkdir -p out
APK=$(ls ../../gradle-build/outputs/apk/debug/*.apk | head -1); P=$("$ANDROID_SDK_ROOT/build-tools/36.0.0/aapt2" dump packagename "$APK")
adb install -g "$APK" | tail -1
adb logcat -c; adb shell am start -W -n "$P/com.mushafi.app.MainActivity" | tail -1
sleep 25
PID=$(adb shell pidof "$P" | tr -d '\r'); adb forward tcp:9222 "localabstract:webview_devtools_remote_$PID"
node emulator.cjs "$P" || { adb logcat -d | grep -E "MushafiStudio|AndroidRuntime|chromium" | tail -60; adb exec-out screencap -p > out/fail.png; exit 1; }
