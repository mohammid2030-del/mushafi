#!/usr/bin/env bash
# Website version, on an emulator (google_apis image, adb root), through the app's own updater:
#   3.1.72 -> 238 (test key) -> 239 (release key, rotated from the test key), refused attacker APKs,
#   data kept, the Google Play notice, end screen, extend / cancel from the manifest, and every alert held back.
# A local HTTPS server stands in for mushafiapp.com: the app's HTTPS traffic is redirected to it and a test CA is
# trusted for this boot only. Nothing here talks to the real site, GitHub releases or Google Play.
# Usage: website-final-device-test.sh TMPDIR API     (files listed in .github/workflows/website-final.yml)
set -uo pipefail
T="$1"; API="$2"; Q="$(cd "$(dirname "$0")" && pwd)"; P=/data/data/com.mushafi.app; PKG=com.mushafi.app
TAG="$API${SUNSET_ONLY:+-short}"; FAILS=0; RESULTS="$T/results-$TAG.txt"; : > "$RESULTS"
ok(){ echo "PASS $*" | tee -a "$RESULTS"; }
bad(){ echo "FAIL $*" | tee -a "$RESULTS"; echo "::error::API $API: $*"; FAILS=$((FAILS+1)); }
note(){ echo "NOTE $*" | tee -a "$RESULTS"; }
die(){ bad "$*"; echo "stopping"; exit 1; }
sh_(){ adb shell "$@" | tr -d '\r'; }
code(){ sh_ dumpsys package $PKG | grep -m1 -o 'versionCode=[0-9]*' | cut -d= -f2; }
now_ms(){ echo $(( $(sh_ date +%s) * 1000 )); }
iso(){ date -u -d "@$(( $1 / 1000 ))" +%Y-%m-%dT%H:%M:%SZ; }
shot(){ adb exec-out screencap -p > "$T/api$TAG-$1.png" 2>/dev/null || true; }

serve(){ # serve APK CODE NAME [SUNSET_JSON]
  local apk="$1" c="$2" n="$3" sunset="${4:-}"
  cp "$apk" "$T/srv/Mushafi-$n.apk"
  python3 - "$T/srv" "$T/srv/Mushafi-$n.apk" "$c" "$n" "$sunset" <<'PY'
import hashlib, json, os, sys
d, apk, c, n, sunset = sys.argv[1:6]
data = open(apk, 'rb').read()
m = {'packageName': 'com.mushafi.app', 'available': True, 'versionCode': int(c), 'versionName': n, 'minSdk': 23,
     'url': f'https://mushafiapp.com/download/Mushafi-{n}.apk', 'size': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
     'notesAr': ['اختبار'], 'notesEn': ['Test']}
if sunset: m['sunset'] = json.loads(sunset)
json.dump(m, open(os.path.join(d, 'manifest.json'), 'w'))
PY
}

RESTARTS=0
prepare(){ # root, test CA, HTTPS redirect: lost when the emulator restarts
  adb root > /dev/null 2>&1; sleep 4; adb wait-for-device
  sh_ id | grep -q 'uid=0' || die "no root on this image"
  sh_ sh /data/local/tmp/ca-install.sh "$(cat "$T/ca.name")" > /dev/null || die "test CA not installed"
  sh_ pm list packages | grep -q "^package:$PKG$" && redirect
}
alive(){ # the API 34 emulator sometimes restarts on its own: wait for it, set the test up again and go on
  [ "$(adb get-state 2>/dev/null)" = device ] && [ "$(sh_ getprop sys.boot_completed 2>/dev/null)" = 1 ] && return 0
  RESTARTS=$((RESTARTS+1)); [ $RESTARTS -le 3 ] || die "emulator keeps restarting"
  echo "  emulator went away: waiting for it (restart $RESTARTS)"
  timeout 300 adb wait-for-device || die "emulator did not come back"
  for i in $(seq 1 100); do [ "$(sh_ getprop sys.boot_completed 2>/dev/null)" = 1 ] && break; sleep 3; done
  sleep 10; prepare; note "API $API: the emulator restarted by itself during the test (restart $RESTARTS); the test went on after it"
}
app_start(){ alive sh_ am start -W -n $PKG/.MainActivity > /dev/null; sleep "${1:-12}"
  sh_ dumpsys activity activities | grep -q -E "(mResumedActivity|topResumedActivity).*$PKG" || { sh_ input keyevent KEYCODE_HOME; sh_ am start -W -n $PKG/.MainActivity > /dev/null; sleep 8; }; }
redirect(){ # all HTTPS of the app -> the local server (10.0.2.2 is the host)
  local uid; uid=$(sh_ stat -c %u $P); [ -n "$uid" ] || die "no app uid"
  sh_ iptables -t nat -D OUTPUT -p tcp --dport 443 -m owner --uid-owner "$uid" -j DNAT --to-destination 10.0.2.2:8443 2>/dev/null
  sh_ iptables -t nat -A OUTPUT -p tcp --dport 443 -m owner --uid-owner "$uid" -j DNAT --to-destination 10.0.2.2:8443
}
devtools(){ # forward the app's WebView DevTools socket
  local pids sock p; alive
  for i in $(seq 1 30); do
    pids=$(sh_ pidof $PKG); sock=""
    for p in $pids; do sock=$(sh_ cat /proc/net/unix | grep -o "@webview_devtools_remote_$p\$\|@webview_devtools_remote_$p " | head -1 | tr -d '@ '); [ -n "$sock" ] && break; done
    [ -n "$sock" ] && break; sleep 2
  done
  if [ -z "$sock" ]; then
    echo "  devtools: pids '$pids', sockets: $(sh_ cat /proc/net/unix | grep -o 'webview_devtools_remote_[0-9]*' | sort -u | tr '\n' ' ')"
    echo "  devtools: top activity: $(sh_ dumpsys activity activities | grep -m1 -E 'mResumedActivity|topResumedActivity')"
    shot "devtools-missing"; return 1
  fi
  adb forward --remove tcp:9222 > /dev/null 2>&1; adb forward tcp:9222 "localabstract:$sock" > /dev/null
}
js(){ node "$Q/cdp.mjs" "$1"; }
status(){ js 'JSON.parse(AndroidReader.appUpdateSnapshot()||"{}").status||""'; }
wait_status(){ # wait_status "ready|permission" SECONDS
  local s=""; for i in $(seq 1 "$2"); do s=$(status 2>/dev/null); [[ "$s" =~ ^($1)$ ]] && { echo "$s"; return 0; }; [[ "$s" == error* ]] && { echo "$s"; return 1; }; sleep 1; done; echo "$s"; return 1
}
installer_taps(){ # press the system installer's buttons until the version changes
  local want="$1"
  for i in $(seq 1 40); do
    alive; [ "$(code)" = "$want" ] && return 0
    sh_ uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; adb pull /sdcard/ui.xml "$T/ui.xml" > /dev/null 2>&1
    if xy=$(python3 "$Q/tap.py" "$T/ui.xml" update install "install anyway" next "don't send" "got it" ok 2>/dev/null); then
      echo "  installer: tap '${xy#* * }'"; sh_ input tap ${xy% *}
    fi
    sleep 3
  done
  [ "$(code)" = "$want" ]
}
inapp_update(){ # inapp_update APK CODE NAME LABEL -> 0 when installed through the app's updater
  local apk="$1" c="$2" n="$3" label="$4" s
  serve "$apk" "$c" "$n"
  js 'AndroidReader.checkAppUpdate(true),"ok"' > /dev/null
  s=$(wait_status 'available' 60) || { bad "$label: update not offered (status '$s')"; return 1; }
  js 'AndroidReader.downloadAppUpdate(),"ok"' > /dev/null
  s=$(wait_status 'ready|permission' 240) || { bad "$label: download/verify did not finish (status '$s', reason: $(js 'JSON.parse(AndroidReader.appUpdateSnapshot()).error||""' 2>/dev/null))"; return 1; }
  js 'AndroidReader.installAppUpdate(),"ok"' > /dev/null
  installer_taps "$c" || { shot "installer-$c"; bad "$label: not installed through the system installer (version $(code))"; return 1; }
  ok "$label: installed by the app's own updater (versionCode $(code))"
  # Android 10+ leaves the installer's "App installed" screen on top: close it the way a person would.
  sh_ uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; adb pull /sdcard/ui.xml "$T/ui.xml" > /dev/null 2>&1
  if xy=$(python3 "$Q/tap.py" "$T/ui.xml" done 2>/dev/null); then sh_ input tap ${xy% *}; sleep 2; fi
  sh_ am force-stop com.google.android.packageinstaller; sh_ am force-stop com.android.packageinstaller
}
refused(){ # refused APK CODE NAME LABEL -> the updater must not reach "ready"
  local apk="$1" c="$2" n="$3" label="$4" s before; alive; before=$(code); [ -n "$before" ] || die "$label: no installed version to compare"
  serve "$apk" "$c" "$n"
  js 'AndroidReader.checkAppUpdate(true),"ok"' > /dev/null
  s=$(wait_status 'available' 60) || { bad "$label: not offered, cannot test (status '$s')"; return 1; }
  js 'AndroidReader.downloadAppUpdate(),"ok"' > /dev/null
  s=$(wait_status 'ready|permission' 240)
  local reason; reason=$(js 'JSON.parse(AndroidReader.appUpdateSnapshot()).error||""' 2>/dev/null)
  js 'AndroidReader.cancelAppUpdate(),"ok"' > /dev/null 2>&1
  alive
  if [[ "$s" =~ ^(ready|permission)$ ]]; then echo "accepted"; elif [[ "$s" == error* ]]; then echo "refused ($s $reason)"; else echo "unclear (status '$s')"; fi
  [ "$(code)" = "$before" ] || bad "$label: installed version changed"
}
verdict(){ # verdict RESULT "what passed" "what failed": only "accepted" counts as accepted; no answer proves nothing
  case "$1" in refused*) ok "$2: $1";; accepted) bad "$3";; *) bad "$2: NOT PROVEN, the phone gave no answer ($1)";; esac
}
files(){ alive; sh_ "cd $P && find . -type f | grep -E '^./(shared_prefs|databases|files)/' | grep -v '/website-sunset.xml$' | sort"; }
data_kept(){ # data_kept LABEL
  local missing; files > "$T/now.txt"
  [ -s "$T/now.txt" ] || { bad "$1: NOT PROVEN, the app's files could not be read (the phone gave no answer)"; return; }
  missing=$(comm -23 "$T/before.txt" "$T/now.txt")
  [ -z "$missing" ] && [ "$(sh_ cat $P/files/update-test-marker.txt)" = "keep-me" ] \
    && [ "$(js 'localStorage.getItem("updateTestMarker")')" = "keep-me" ] \
    && ok "$1: data kept ($(wc -l < "$T/before.txt") files, marker file and page storage)" || bad "$1: data lost: $missing"
}
sunset_state(){ js 'AndroidReader.websiteSunset()'; }
page_diag(){ echo "  page: $(js 'JSON.stringify({ua:(navigator.userAgent.match(/Chrome\/[0-9.]+/)||[])[0],html:document.documentElement.className,body:document.body.className,check:typeof window.websiteSunsetCheck,read:window.__websiteSunsetTest?JSON.stringify(window.__websiteSunsetTest.read()):"no script",err:window.__sunsetErr||""})' 2>&1)"; }
overlay(){ js 'var o=document.getElementById("website-sunset"),t=document.getElementById("ws-title");o?o.className+(t&&getComputedStyle(t).visibility==="visible"&&t.getBoundingClientRect().height>0?" visible":" HIDDEN"):"none"'; }
refresh_sunset(){ js 'AndroidReader.refreshWebsiteSunset(),"ok"' > /dev/null; sleep 6; js 'window.websiteSunsetCheck&&websiteSunsetCheck(),"ok"' > /dev/null; sleep 2; }
held_back(){ sh_ logcat -d -s MushafiSunset:I | grep -c "alert held back" ; }
fire_alarms(){ # send each alert receiver its alarm, as AlarmManager would
  sh_ am broadcast -a com.mushafi.app.PRAYER_EVENT -n $PKG/.PrayerAlarmReceiver > /dev/null
  sh_ am broadcast -a com.mushafi.app.FAJR_EVENT -n $PKG/.FajrAlarmReceiver > /dev/null
  sh_ am broadcast -a com.mushafi.app.DAILY_REMINDER -n $PKG/.DailyReminderReceiver > /dev/null
  sh_ am broadcast -a com.mushafi.app.KHATMA_EVENT -n $PKG/.KhatmaAlarmReceiver > /dev/null
  sh_ am broadcast -a com.mushafi.app.SEASON_NOTICE -n $PKG/.SeasonNotifyReceiver > /dev/null
  sleep 4
}

# ---------------------------------------------------------------- setup
adb root > /dev/null 2>&1; sleep 4; adb wait-for-device
adb push "$T/ca.pem" /data/local/tmp/ca.pem > /dev/null; adb push "$Q/ca-install.sh" /data/local/tmp/ca-install.sh > /dev/null
prepare
mkdir -p "$T/srv"

echo "=== 3.1.72 as people have it"
adb install "$T/current.apk" | tail -1
redirect; if [ "$API" -ge 26 ]; then sh_ appops set $PKG REQUEST_INSTALL_PACKAGES allow; else sh_ settings put secure install_non_market_apps 1; fi
[ "$API" -ge 33 ] && sh_ pm grant $PKG android.permission.POST_NOTIFICATIONS
app_start 15
devtools || die "WebView DevTools socket not found (needs a userdebug image)"
echo "  page: $(js 'location.href')"
js 'window.addEventListener("error",e=>{window.__sunsetErr=(window.__sunsetErr||"")+e.message+" @"+e.filename+":"+e.lineno+"; "}),"ok"' > /dev/null
js 'Object.assign(localStorage,{appLanguage:"ar",mushafiWelcomeCompleted:"1",mushafiFirstTourPending:"0",pageTurnChosen:"1",mushafZoomTip:"1",updateTestMarker:"keep-me"}),localStorage.getItem("updateTestMarker")'
sleep 8  # Chromium writes page storage to disk a few seconds later
sh_ am force-stop $PKG
sh_ "o=\$(stat -c %u:%g $P); mkdir -p $P/files && echo keep-me > $P/files/update-test-marker.txt && chown -R \$o $P/files"
files > "$T/before.txt"
app_start 12; devtools || die "DevTools after restart"
m=$(js 'localStorage.getItem("updateTestMarker")'); [ "$m" = "keep-me" ] || die "could not seed page storage (read back: '$m', page $(js 'location.href'))"

if [ "${SUNSET_ONLY:-}" = 1 ]; then
echo "=== short pass: 238 installed over 3.1.72 with adb, then the end-date checks only"
adb install -r "$T/final238.apk" | tail -1; [ "$(code)" = 238 ] || die "238 not installed"
app_start 12; devtools || die "DevTools after 238"; data_kept "after 238 (adb)"
else
echo "=== 3.1.72 -> 238 through the app's updater"
inapp_update "$T/final238.apk" 238 3.1.76 "3.1.72 -> 3.1.76 (238, test key)" || die "first in-app update failed"
app_start 12; devtools || die "DevTools after 238"
data_kept "after 238"; shot 1-after-238

echo "=== attacker APKs offered to 238"
r=$(refused "$T/attack-random239.apk" 239 3.1.77 "unknown key"); verdict "$r" "unknown key refused by the updater" "unknown key ACCEPTED by the updater"
r=$(refused "$T/attack-rot239.apk" 239 3.1.77 "test key rotated to another key")
if [ "$API" -ge 28 ]; then verdict "$r" "rotation test key -> other key refused" "rotation to another key ACCEPTED on Android 9+"
else note "rotation test key -> other key on API $API: $r (expected: Android 7-8 see only the test key, key rotation needs Android 9)"; fi

if [ -s "$T/final239.apk" ]; then
  echo "=== 238 -> 239 (release key, rotated) through the app's updater"
  inapp_update "$T/final239.apk" 239 3.1.77 "3.1.76 -> 3.1.77 (239, release key)" && {
    app_start 12; devtools || die "DevTools after 239"
    data_kept "after 239"
    sh_ dumpsys package $PKG | grep -m3 -i -E "signatures|past" | sed 's/^/  /'
    r=$(refused "$T/attack-test240.apk" 240 3.1.78 "test key over 239")
    if [ "$API" -ge 28 ]; then
      verdict "$r" "test-key APK over 239 refused by the updater" "test-key APK over 239 ACCEPTED by the updater"
      adb install -r "$T/attack-test240.apk" > "$T/adb240.txt" 2>&1; alive
      if grep -q "INSTALL_FAILED" "$T/adb240.txt" && [ "$(code)" = 239 ]; then ok "test-key APK over 239 refused by Android: $(grep -o 'INSTALL_FAILED[A-Z_]*' "$T/adb240.txt" | head -1)"; else bad "test-key APK over 239 not refused by Android: $(tail -1 "$T/adb240.txt" | tr -d '\r') (version $(code))"; fi
    else note "test-key APK over 239 on API $API: $r (expected: no key rotation before Android 9)"; fi
  }
else
  note "239 not built: no release key in this run's secrets, so 238 -> 239 was not tested"
fi

fi # SUNSET_ONLY
echo "=== end date from the manifest (Play Store stand-in installed so the phone counts as able to move)"
sh_ pm list packages | grep -q '^package:com.android.vending$' || adb install "$T/stub-vending.apk" | tail -1
CUR=$(code); CURN=$([ "$CUR" = 239 ] && echo 3.1.77 || echo 3.1.76); CURAPK=$([ "$CUR" = 239 ] && echo "$T/final239.apk" || echo "$T/final238.apk")
app_start 10; devtools || die "DevTools before the end-date tests"
# Before the end date is switched on (the manifest as published today: no "sunset" entry) nothing may show.
serve "$CURAPK" "$CUR" "$CURN" ""
refresh_sunset; st=$(sunset_state); ov=$(overlay); txt=$(js 'document.body?document.body.innerText:""')
[[ "$st" == *'"phase":"none"'* && "$ov" == none && "$txt" != *"ستتوقف هذه النسخة"* && "$txt" != *"الأيام المتبقية"* ]] \
  && ok "no end date in the manifest: no notice, no date, no countdown" || bad "shown before the end date was switched on: $st / $ov"
sh_ logcat -c 2>/dev/null; base=$(held_back)

N=$(now_ms); serve "$CURAPK" "$CUR" "$CURN" "{\"v\":1,\"enabled\":true,\"endsAt\":\"$(iso $((N + 30*86400000 - 3600000)))\"}"
refresh_sunset; st=$(sunset_state); ov=$(overlay)
[[ "$ov" == none ]] && { sh_ am force-stop $PKG; app_start 26; devtools > /dev/null; ov=$(overlay); }
shot 2-countdown
[[ "$st" == *'"phase":"countdown"'* && "$st" == *'"daysLeft":30'* && "$st" == *'"canMove":true'* ]] && ok "countdown read from the manifest: $st" || bad "countdown state: $st"
[[ "$ov" == *ws-notice*visible ]] && ok "Google Play notice shown on the device ($ov)" || { bad "notice not shown: $ov"; page_diag; js 'try{websiteSunsetCheck();"ran"}catch(e){"threw: "+e.message+" "+(e.stack||"").slice(0,300)}'; }
txt=$(js '(document.getElementById("website-sunset")||{}).innerText||""')
[[ "$txt" == *"Google Play"* && "$txt" == *"لا تنتقل بياناتك المحلية تلقائيًا"* ]] && ok "notice text: Google Play + data warning" || bad "notice text: $txt"
fire_alarms; [ "$(held_back)" = "$base" ] && ok "during the countdown no alert is held back" || bad "alerts held back during the countdown"
js 'document.querySelector("#website-sunset [data-act=later]").click(),"ok"' > /dev/null

N=$(now_ms); serve "$CURAPK" "$CUR" "$CURN" "{\"v\":1,\"enabled\":true,\"endsAt\":\"$(iso $((N - 60000)))\"}"
refresh_sunset; st=$(sunset_state); ov=$(overlay); shot 3-ended
[[ "$st" == *'"phase":"ended"'* && "$st" == *'"block":true'* ]] && ok "end read from the manifest: $st" || bad "ended state: $st"
[[ "$ov" == *ws-end*visible ]] && ok "end screen shown on the device ($ov)" || { bad "end screen not shown: $ov"; page_diag; js 'try{websiteSunsetCheck();"ran, overlay now: "+((document.getElementById("website-sunset")||{}).className||"none")}catch(e){"threw: "+e.message+" "+(e.stack||"").slice(0,300)}'; }
sh_ logcat -c 2>/dev/null
# Keep a browser from starting (Android 10+ only: on 7-9 Chrome is the WebView itself)
[ "$API" -ge 30 ] && sh_ pm disable-user --user 0 com.android.chrome > /dev/null 2>&1
js 'document.querySelector("#website-sunset [data-act=play]").click(),"ok"' > /dev/null; sleep 4
# Android 13+ shortens intent data in the log (market://details/...): then the package that opened must be Google Play's.
start=$(sh_ logcat -d | grep -E "START .*(market://details\?id=com\.mohammedasif\.mushafi|play\.google\.com/store/apps/details\?id=com\.mohammedasif\.mushafi|market://details/\.\.\..*(cmp|pkg)=com\.android\.vending)" | head -1)
if [[ "$start" == *pkg=com.android.vending* || "$start" == *play.google.com* ]]; then ok "Google Play button asks Google Play for Mushafi's page: $(echo "$start" | grep -o -E '(market|https)://[^ ]*|pkg=[^ }]*' | tr '\n' ' ')"
else bad "Play button: request seen '${start:0:200}'"; fi
sh_ input keyevent KEYCODE_BACK; sh_ am force-stop com.android.vending; { [ "$API" -ge 30 ] && sh_ pm enable com.android.chrome > /dev/null 2>&1; }
app_start 8; devtools > /dev/null
sh_ am force-stop $PKG; app_start 12; devtools || die "DevTools after restart in the ended state"
[[ "$(overlay)" == *ws-end*visible ]] && ok "end screen still shown after a restart (offline value kept)" || bad "end screen gone after restart"
base=$(held_back); fire_alarms; n=$(( $(held_back) - base ))
for k in prayer fajr adhkar khatma season; do
  seen=""; for i in $(seq 1 15); do sh_ logcat -d -s MushafiSunset:I | grep -q "held back after the end date: $k" && { seen=1; break; }; sleep 1; done
  [ -n "$seen" ] && ok "after the end: $k alert held back" || bad "after the end: $k alert NOT held back"
done
data_kept "after the end date"

N=$(now_ms); serve "$CURAPK" "$CUR" "$CURN" "{\"v\":1,\"enabled\":true,\"endsAt\":\"$(iso $((N + 10*86400000 - 3600000)))\"}"
# Extended while the app is closed: the hourly background job reads it and schedules the alerts again by itself.
sh_ input keyevent KEYCODE_HOME; sleep 2; sh_ am kill $PKG; sh_ logcat -c 2>/dev/null
sh_ cmd jobscheduler run -f $PKG 8032 > "$T/job-$API.txt" 2>&1
# Android 7-8 refuse this to root (adbd runs as root on these images): ask again as the shell user.
grep -q "not permitted" "$T/job-$API.txt" && sh_ su 2000 cmd jobscheduler run -f $PKG 8032 > "$T/job-$API.txt" 2>&1
seen=""; for i in $(seq 1 30); do sh_ logcat -d -s MushafiSunset:I | grep -q "alerts scheduled again" && { seen=1; break; }; sleep 1; done
if [ -n "$seen" ]; then ok "extended with the app closed: background job scheduled the alerts again"
elif grep -qi "unknown\|error\|usage\|exception\|not permitted" "$T/job-$API.txt"; then note "could not start the background job on API $API ($(head -c 120 "$T/job-$API.txt")), checked through the app instead"
else bad "extended with the app closed: alerts not scheduled again ($(head -c 120 "$T/job-$API.txt"))"; fi
app_start 12; devtools > /dev/null
js 'var b=document.querySelector("#website-sunset [data-act=retry]");b&&b.click(),"ok"' > /dev/null; sleep 8
st=$(sunset_state); ov=$(overlay); shot 4-extended
[[ "$st" == *'"phase":"countdown"'* && "$st" == *'"daysLeft":10'* && "$ov" != *ws-end* ]] && ok "extended from the manifest: end screen removed, 10 days left" || bad "extend: $st / $ov"
base=$(held_back); fire_alarms; [ "$(held_back)" = "$base" ] && ok "after extending, alerts run again" || bad "alerts still held back after extending"

serve "$CURAPK" "$CUR" "$CURN" '{"v":1,"enabled":false}'
refresh_sunset; st=$(sunset_state); ov=$(overlay); shot 5-cancelled
[[ "$st" == *'"phase":"none"'* && "$ov" == none ]] && ok "cancelled from the manifest: nothing shown" || bad "cancel: $st / $ov"
data_kept "end of test"

if sh_ logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime: Process: com.mushafi.app" > "$T/crash-$API.txt"; then bad "crash: $(head -3 "$T/crash-$API.txt")"; fi
echo "=== API $TAG: $(grep -c ^PASS "$RESULTS") passed, $FAILS failed, $(grep -c ^NOTE "$RESULTS") notes"
[ "$FAILS" = 0 ]
