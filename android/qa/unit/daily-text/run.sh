#!/bin/sh
# usage: JSON_JAR=path/to/json.jar sh android/qa/unit/daily-text/run.sh [git-ref]   (a ref tests that version's scheduler)
set -e;H=$(cd "$(dirname "$0")" && pwd);R=$(cd "$H/../../../.." && pwd);W=$(mktemp -d);trap 'rm -rf "$W"' EXIT;S=$R/android/src/com/mushafi/app;O=$W/s/com/mushafi/app
python3 "$H/gen-stubs.py" "$W/s";cp "$S/DailyReminderPlan.java" "$S/UiLocale.java" "$S/PrayerSettings.java" "$S/PrayerRegion.java" "$H/DailyTextTest.java" "$O/"
if [ -n "$1" ];then git -C "$R" show "$1:android/src/com/mushafi/app/DailyReminderScheduler.java";else cat "$S/DailyReminderScheduler.java";fi|sed 's/System\.currentTimeMillis()/Clock.now/g' >"$O/DailyReminderScheduler.java"
javac -nowarn -encoding UTF-8 -cp "$JSON_JAR" -d "$W/c" $(find "$W/s" "$R/android/src/com/batoulapps" -name '*.java');java -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -Dassets="$R/android/assets" -cp "$JSON_JAR:$W/c" com.mushafi.app.DailyTextTest
