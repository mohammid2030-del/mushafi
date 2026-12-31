#!/bin/bash
# Is it the device or the app? Starts the version without the studio, then the test build, and sees whether the device still answers.
cd "$(dirname "$0")"; mkdir -p out; T="$ANDROID_SDK_ROOT/build-tools/36.0.0/aapt2"
alive() { local s=$(date +%s%N); if timeout 20 adb shell echo yes | grep -q yes; then echo "$1: answers in $(( ($(date +%s%N) - s) / 1000000 )) ms, load $(timeout 20 adb shell cat /proc/loadavg)"; else echo "$1: THE DEVICE DOES NOT ANSWER"; fi; }
{ alive "before any app"
for a in "$1" "$2"; do
  P=$("$T" dump packagename "$a"); timeout 120 adb install -g "$a" | tail -1; timeout 60 adb shell am start -W -n "$P/com.mushafi.app.MainActivity" | grep -E "TotalTime|Status"
  for s in 20 40 60; do sleep 20; alive "$P after $s s"; done
  timeout 20 adb exec-out screencap -p > "out/control-$P.png"; timeout 20 adb shell am force-stop "$P"; sleep 5; alive "$P stopped"
done; } 2>&1 | tee out/control.txt
