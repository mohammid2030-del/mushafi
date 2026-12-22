#!/bin/bash
# Runs the browser regression suite (Chromium + Playwright) and says plainly what passed, failed, or could not run.
#
#   android/qa/tools/run-browser-suite.sh [--base GIT_REF] [--out DIR]     (from the repository root)
#
# - Serves android/assets on 127.0.0.1:8765 (what the tests expect) and runs every qa/**/*.browser.cjs and
#   qa/accessibility/*.cjs, one at a time, each from android/ as the tests expect.
# - qa/archive/ is not run: its README says why (features no longer in the app).
# - The three comparison tools (perf/stylesheet-order, perf/text-size-css-identity, perf/text-size-equivalence)
#   compare two versions of the assets; they run against --base (the version before the change under review, e.g.
#   the commit a branch started from), exported from git into a temporary folder. There is no default: the right
#   base depends on the change. Without one they are reported as NOT RUN, never as passed.
# - The audio tests that play authentic recordings need them on disk (qa/audio/README.md); when they are missing the
#   test is reported as BLOCKED with the missing path, never as passed. So is qa/accessibility/audit.cjs without
#   axe-core (npm; set AXE_PATH to its axe.min.js).
# Exit status: 0 only if everything ran and passed; 1 if anything failed; 2 if nothing failed but something was
# blocked or not run.
set -u
ROOT=$(git rev-parse --show-toplevel) || exit 1
cd "$ROOT/android" || exit 1
BASE=""; OUT=$(mktemp -d -t mushafi-qa-XXXX)
while [ $# -gt 0 ]; do case "$1" in --base) BASE=$2; shift 2;; --out) OUT=$2; mkdir -p "$OUT"; shift 2;; *) echo "unknown option $1"; exit 64;; esac; done

if curl -s -o /dev/null http://127.0.0.1:8765/; then echo "port 8765 is already serving something: stop it first"; exit 64; fi
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$ROOT/android/assets" >/dev/null 2>&1 & SERVER=$!
trap 'kill $SERVER 2>/dev/null; [ -n "${BASEDIR:-}" ] && rm -rf "$BASEDIR"' EXIT
for i in 1 2 3 4 5 6 7 8 9 10; do curl -s -o /dev/null http://127.0.0.1:8765/index.html && break; sleep 0.5; done

BASEDIR=""
if [ -n "$BASE" ] && ! git rev-parse -q --verify "$BASE^{commit}" >/dev/null; then echo "--base $BASE is not a commit"; exit 64; fi
if [ -n "$BASE" ] && git rev-parse -q --verify "$BASE^{commit}" >/dev/null; then
  BASEDIR=$(mktemp -d -t mushafi-qa-base-XXXX); git -C "$ROOT" archive "$BASE" android/assets | tar -x -C "$BASEDIR"
fi

pass=0; fail=0; blocked=0; notrun=0; : > "$OUT/summary.txt"
note() { echo "$1 $2${3:+ ($3)}" | tee -a "$OUT/summary.txt"; }
missing_audio() {  # prints the first missing recording folder a test needs, if any
  for d in $(grep -o "/tmp/[A-Za-z0-9_./-]*/" "$1" | sort -u); do [ -d "$d" ] && [ -n "$(ls -A "$d" 2>/dev/null)" ] || { echo "$d"; return; }; done
}
run() {  # $1 test, rest = arguments
  local t=$1; shift; local log="$OUT/$(echo "${t#qa/}" | tr / _).log"
  if timeout 600 node "$t" "$@" > "$log" 2>&1; then pass=$((pass+1)); note PASS "$t"; else fail=$((fail+1)); note FAIL "$t" "log: $log"; fi
}

for t in $( (find qa -name '*.browser.cjs' -not -path 'qa/archive/*'; ls qa/accessibility/*.cjs) | sort -u); do
  case "$t" in
    qa/perf/stylesheet-order.browser.cjs|qa/perf/text-size-css-identity.browser.cjs|qa/perf/text-size-equivalence.browser.cjs)
      if [ -z "$BASEDIR" ]; then notrun=$((notrun+1)); note "NOT RUN" "$t" "comparison tool: give --base GIT_REF"; continue; fi
      if [ "$t" = qa/perf/stylesheet-order.browser.cjs ]; then run "$t" --a "$BASEDIR/android/assets" --b "$ROOT/android/assets"
      else run "$t" --before "$BASEDIR/android/assets" --after "$ROOT/android/assets"; fi;;
    qa/audio/*)
      m=$(missing_audio "$t"); if [ -n "$m" ]; then blocked=$((blocked+1)); note BLOCKED "$t" "authentic recordings missing: $m (qa/audio/README.md)"; continue; fi
      run "$t";;
    qa/accessibility/audit.cjs)
      if [ -z "${AXE_PATH:-}" ] && ! node -e "require.resolve('axe-core/axe.min.js')" 2>/dev/null && [ ! -f /tmp/mushafi-audit/node_modules/axe-core/axe.min.js ]; then
        blocked=$((blocked+1)); note BLOCKED "$t" "axe-core not found: npm install axe-core somewhere and set AXE_PATH to its axe.min.js"; continue; fi
      run "$t";;
    *) run "$t";;
  esac
done
echo "---"; echo "passed $pass · failed $fail · blocked $blocked · not run $notrun${BASE:+ · base $BASE} · logs $OUT" | tee -a "$OUT/summary.txt"
[ $fail -gt 0 ] && exit 1; [ $((blocked+notrun)) -gt 0 ] && exit 2; exit 0
