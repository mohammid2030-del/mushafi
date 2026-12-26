#!/usr/bin/env bash
# Sunset lab, emulator check (Android 11): the lab installs next to the published 3.1.72 and leaves it alone, its
# panel sets the end date, holds back the five alerts, and a background change brings them back with the app closed.
# Usage: lab-emulator-check.sh TMP   (TMP holds sunset-lab.apk; 3.1.72 comes from the public android-latest release)
set -uo pipefail
T="$1"; LAB=com.mushafi.app.sunsetlab; APP=com.mushafi.app; fails=0
ok(){ echo "PASS $*"; }; bad(){ echo "FAIL $*"; echo "::error::$*"; fails=$((fails+1)); }
sh_(){ adb shell "$@" | tr -d '\r'; }
tap(){ # tap the first on-screen element whose text contains $1, scrolling down up to 6 times
  for i in $(seq 1 15); do
    sh_ uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; adb pull -q /sdcard/ui.xml "$T/ui.xml" > /dev/null 2>&1
    xy=$(python3 - "$T/ui.xml" "$1" <<'EOF'
import re,sys,xml.etree.ElementTree as E
for n in E.parse(sys.argv[1]).iter('node'):
  if sys.argv[2] in (n.get('text') or ''):
    a,b,c,d=map(int,re.findall(r'\d+',n.get('bounds')));print((a+c)//2,(b+d)//2);break
EOF
)
    [ -n "$xy" ] && { sh_ input tap $xy; sleep 2; return 0; }
    read -r W H <<< "$(sh_ wm size | tail -1 | sed 's/.*: //; s/x/ /')"   # the AVD has no hardware profile: its screen is small
    sh_ input swipe $((W/8)) $((H*3/4)) $((W/8)) $((H/4)) 400; sleep 1
  done
  echo "  on screen when «$1» was not found: $(sh_ dumpsys activity activities | grep -m1 mResumedActivity)"
  python3 -c "import sys,xml.etree.ElementTree as E;print('  texts:',[n.get('text') for n in E.parse(sys.argv[1]).iter('node') if n.get('text')][:25])" "$T/ui.xml" 2>&1 | head -3
  return 1
}
labprefs(){ sh_ cat /data/data/$LAB/shared_prefs/$1.xml 2>/dev/null; }

adb root > /dev/null 2>&1; sleep 4; adb wait-for-device
gh release download android-latest --repo "$GITHUB_REPOSITORY" -p Mushafi.apk -O "$T/current.apk" --clobber
adb install -r "$T/current.apk" > /dev/null && ok "published 3.1.72 installed" || bad "3.1.72 did not install"
sh_ monkey -p $APP -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1; sleep 20; sh_ input keyevent HOME
sh_ "echo keep-me > /data/data/$APP/files/lab-marker.txt"   # 3.1.72 is a release build: run-as refuses it, adb root does not
sh_ "cd /data/data/$APP && find . -type f ! -path './cache/*' ! -path './app_webview/*' ! -path './code_cache/*' | sort" > "$T/app-before.txt"

adb install -r "$T/sunset-lab.apk" > /dev/null && ok "lab installed" || bad "lab did not install"
sh_ pm list packages | grep -q "^package:$APP$" && sh_ pm list packages | grep -q "^package:$LAB$" && ok "both apps installed side by side" || bad "apps not side by side"
[ "$(sh_ stat -c %u /data/data/$APP)" != "$(sh_ stat -c %u /data/data/$LAB)" ] && ok "separate data (different users)" || bad "same data owner"
sh_ pm grant $LAB android.permission.POST_NOTIFICATIONS > /dev/null 2>&1; true

sh_ logcat -c
sh_ input keyevent 82; sh_ am start -W -n $LAB/com.mushafi.app.SunsetLabActivity | grep -E 'Status|Activity|Error'; sleep 5
tap "انتهت المهلة" || bad "button «انتهت المهلة» not found"
labprefs website-sunset | grep -q '&quot;enabled&quot;:true' && ok "panel set an end date in the lab's own storage" || bad "end date not stored: $(labprefs website-sunset | head -c 300)"
tap "أطلق التنبيهات" || bad "button for the alerts not found"; sleep 8
j=$(labprefs sunset-lab)
for k in prayer fajr adhkar khatma season; do
  echo "$j" | grep "held back after 6 s" | tail -1 | grep -qw "$k" && ok "after the end: $k alert held back" || bad "after the end: $k not held back"
done
tap "بعد دقيقة والتطبيق مغلق: تمديد" || bad "button for the background extension not found"
sh_ input keyevent HOME; sleep 2; sh_ am kill $LAB; sleep 2
sh_ cmd jobscheduler run -f $LAB 77001 > "$T/job.txt" 2>&1; cat "$T/job.txt"
seen=""; for i in $(seq 1 30); do labprefs sunset-lab | grep -q "background job: extend.*alerts scheduled again" && { seen=1; break; }; sleep 1; done
[ -n "$seen" ] && ok "extended with the lab closed: alerts scheduled again" || bad "background extension: $(labprefs sunset-lab | tail -c 400)"

sh_ monkey -p $LAB -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1; sleep 25
pid=$(sh_ pidof $LAB); [ -n "$pid" ] && ok "lab app runs with Firebase off (pid $pid)" || bad "lab app not running"
crash=$(sh_ logcat -d -b crash | grep -A3 "Process: $LAB" | head -8)
[ -z "$crash" ] && ok "no crash in the lab" || bad "lab crashed: $crash"
sh_ logcat -d | grep -iE "firebase|FirebaseInstallations|identitytoolkit" | grep -i "$LAB\|error\|fail" | head -5 | sed 's/^/  firebase log: /'

sh_ "cd /data/data/$APP && find . -type f ! -path './cache/*' ! -path './app_webview/*' ! -path './code_cache/*' | sort" > "$T/app-after.txt"
[ "$(sh_ cat /data/data/$APP/files/lab-marker.txt)" = "keep-me" ] && [ -z "$(comm -23 "$T/app-before.txt" "$T/app-after.txt")" ] \
  && ok "3.1.72 untouched: marker and all $(wc -l < "$T/app-before.txt") files still there" || bad "3.1.72 data changed: $(comm -23 "$T/app-before.txt" "$T/app-after.txt")"
sh_ ls /data/data/$APP/shared_prefs/website-sunset.xml > /dev/null 2>&1 && bad "3.1.72 got an end date" || ok "3.1.72 has no end date stored"
[ "$(sh_ dumpsys package $APP | grep -m1 versionCode | grep -o 'versionCode=[0-9]*')" = "versionCode=222" ] && ok "3.1.72 still version 222" || bad "3.1.72 version changed"

echo "=== sunset lab on API 30: $fails failed"
[ "$fails" = 0 ]
