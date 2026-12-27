#!/usr/bin/env python3
"""Sets, extends or cancels the end of the Mushafi website version (com.mushafi.app), remotely.

The website version reads "sunset" from its update manifest (app-update.json in the public android-latest release,
served by mushafiapp.com/api/app-update). This tool edits only that entry; every other field stays as it is.

  python3 android/tools/website-sunset.py show
  python3 android/tools/website-sunset.py enable  --date 2027-02-15            # stops at 00:00 Riyadh time that day
  python3 android/tools/website-sunset.py extend  --date 2027-03-01
  python3 android/tools/website-sunset.py cancel                               # no notice, no end
  python3 android/tools/website-sunset.py end-now                              # the chosen plan: immediate stop

Nothing is uploaded without --upload (the default prints the new manifest only). --manifest FILE works on a local copy
(tests). Before enable/extend/end-now it checks that Mushafi is public on Google Play; enable/extend also need the
final website version (versionCode >= 238) in the manifest, so a countdown never starts before the owner's go-ahead.

The owner chose an immediate stop (2026-12-27): run end-now --upload just BEFORE Publish APK of the final version.
Older versions ignore the entry and Publish APK keeps it, so every phone that updates to 238 sees the stop screen
on its first launch. Phones that cannot run the Google Play version (Android < 7 or no Play Store) are told, not
blocked. "cancel" undoes it at any time without a new version.
"""
import argparse, datetime as dt, json, subprocess, sys, tempfile, urllib.request, os
from zoneinfo import ZoneInfo

PLAY_URL = 'https://play.google.com/store/apps/details?id=com.mohammedasif.mushafi&hl=en'
FINAL_CODE = 238
MIN_DAYS = 30
REPO = os.environ.get('GITHUB_REPOSITORY', 'mohammid2030-del/mushafi')


def ends_at(date: str, zone: str = 'Asia/Riyadh') -> str:
    d = dt.date.fromisoformat(date)
    local = dt.datetime(d.year, d.month, d.day, 0, 0, tzinfo=ZoneInfo(zone))
    return local.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def parse_utc(s: str) -> dt.datetime:
    return dt.datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=dt.timezone.utc)


def apply(manifest: dict, action: str, date: str | None, now: dt.datetime, allow_short: bool = False) -> dict:
    """Returns a new manifest. Raises ValueError with a plain reason when the change is not allowed."""
    if manifest.get('packageName') != 'com.mushafi.app':
        raise ValueError('not the website version manifest')
    m = dict(manifest)
    current = m.get('sunset') if isinstance(m.get('sunset'), dict) else None
    on = bool(current and current.get('enabled'))
    if action == 'cancel':
        m['sunset'] = {'v': 1, 'enabled': False}
        return m
    if action == 'end-now':
        # The owner's choice (2026-12-27): an immediate stop, no countdown. Set before publishing the final version, it
        # waits in the manifest (versions before 238 have no sunset code and ignore it; Publish APK keeps the entry),
        # so 238 shows the stop screen the first time it opens instead of up to 3 hours later.
        m['sunset'] = {'v': 1, 'enabled': True, 'endsAt': now.strftime('%Y-%m-%dT%H:%M:%SZ')}
        return m
    if int(m.get('versionCode', 0)) < FINAL_CODE:
        raise ValueError(f'the manifest offers versionCode {m.get("versionCode")}: publish the final website version ({FINAL_CODE}) first')
    if not date:
        raise ValueError('--date is required')
    target = ends_at(date)
    days = (parse_utc(target) - now).total_seconds() / 86400
    if days <= 0:
        raise ValueError('the date is in the past')
    if days > 400:
        raise ValueError('more than 400 days ahead: the app would ignore it')
    if action == 'enable':
        if on:
            raise ValueError('already enabled: use extend or cancel')
        if days < MIN_DAYS and not allow_short:
            raise ValueError(f'only {days:.1f} days away: at least {MIN_DAYS} days are required (or --allow-short)')
    elif action == 'extend':
        if not on:
            raise ValueError('not enabled: use enable')
        if parse_utc(target) <= parse_utc(current['endsAt']):
            raise ValueError('extend needs a later date than ' + current['endsAt'])
    else:
        raise ValueError('unknown action ' + action)
    m['sunset'] = {'v': 1, 'enabled': True, 'endsAt': target}
    return m


def is_official_listing(status: int, html: str) -> bool:
    """The public Google Play page of Mushafi itself: the package the app opens, and Mushafi's name on the page."""
    return status == 200 and 'id=com.mohammedasif.mushafi' in html and ('Mushafi' in html or 'مصحفي' in html)


def play_is_public() -> bool:
    req = urllib.request.Request(PLAY_URL, headers={'User-Agent': 'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return is_official_listing(r.status, r.read().decode('utf-8', 'replace'))
    except Exception:
        return False


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('action', choices=['show', 'enable', 'extend', 'cancel', 'end-now'])
    ap.add_argument('--date')
    ap.add_argument('--manifest', help='local app-update.json instead of the published one')
    ap.add_argument('--upload', action='store_true', help='replace app-update.json in the android-latest release')
    ap.add_argument('--allow-short', action='store_true')
    ap.add_argument('--skip-play-check', action='store_true', help='tests only')
    a = ap.parse_args()
    work = tempfile.mkdtemp()
    path = a.manifest
    if not path:
        subprocess.run(['gh', 'release', 'download', 'android-latest', '--repo', REPO, '-p', 'app-update.json', '-D', work, '--clobber'], check=True)
        path = os.path.join(work, 'app-update.json')
    manifest = json.load(open(path, encoding='utf-8'))
    if a.action == 'show':
        print(json.dumps({k: manifest.get(k) for k in ('versionCode', 'versionName', 'sunset')}, ensure_ascii=False, indent=1))
        return 0
    if a.action != 'cancel' and not a.skip_play_check and not play_is_public():
        print('Mushafi is not public on Google Play yet: nothing changed.', file=sys.stderr)
        return 2
    try:
        new = apply(manifest, a.action, a.date, dt.datetime.now(dt.timezone.utc), a.allow_short)
    except ValueError as e:
        print('Refused: ' + str(e), file=sys.stderr)
        return 2
    print('sunset: ' + json.dumps(manifest.get('sunset')) + '  ->  ' + json.dumps(new['sunset']))
    out = os.path.join(work, 'app-update.json')
    json.dump(new, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
    if not a.upload:
        print('Not uploaded (add --upload). New manifest: ' + out)
        return 0
    subprocess.run(['gh', 'release', 'upload', 'android-latest', out, '--repo', REPO, '--clobber'], check=True)
    print('Uploaded. Phones read it within hours (at most every 3 hours while the app is open).')
    return 0


if __name__ == '__main__':
    sys.exit(main())
