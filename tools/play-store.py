#!/usr/bin/env python3
"""Google Play through its Developer API. MODE=inspect only reads: it opens an edit, lists what is there and deletes the
edit without committing, so nothing changes on Google Play. MODE=internal-draft puts the bundle (AAB, checked against
AAB_SHA256) with its notes in the internal testing track as a DRAFT; it never touches another track. The key comes from the PLAY_SERVICE_ACCOUNT_JSON secret."""
import hashlib, json, os, sys

import requests
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

PKG = 'com.mohammedasif.mushafi'
API = f'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PKG}/edits'
KINDS = ['phoneScreenshots', 'sevenInchScreenshots', 'tenInchScreenshots', 'wearScreenshots', 'featureGraphic', 'icon']


def fail(step, r):
    try:
        e = r.json()['error']; text = f"{e.get('status')}: {e.get('message')}"
    except Exception:
        text = r.reason
    sys.exit(f'{step} failed: HTTP {r.status_code} {text}')


def session():
    raw = os.environ.get('PLAY_SERVICE_ACCOUNT_JSON', '').strip()
    if not raw:
        sys.exit('the secret PLAY_SERVICE_ACCOUNT_JSON is empty or missing')
    try:
        # a phone's text viewer may break long lines when copying: line breaks inside the values are accepted
        info = json.loads(raw[raw.find('{'):raw.rfind('}') + 1], strict=False)
    except ValueError as e:   # say what is wrong with its shape, never what it holds
        has = [k for k in ('"type"', '"private_key"', 'BEGIN PRIVATE KEY', 'END PRIVATE KEY', '"client_email"', '"token_uri"') if k in raw]
        sys.exit(f"the secret PLAY_SERVICE_ACCOUNT_JSON is not whole JSON: {len(raw)} characters, starts with a brace: {raw[0] == '{'}, "
                 f"ends with a brace: {raw[-1] == '}'}, parts found: {has}, breaks at character {getattr(e, 'pos', '?')}")
    missing = [k for k in ('type', 'client_email', 'private_key', 'token_uri') if not info.get(k)]
    if missing:
        sys.exit('the key lacks: ' + ', '.join(missing))
    # line breaks a viewer put inside the values; the token address is always Google's own
    info = {k: ''.join(v.split()) if k != 'private_key' and isinstance(v, str) else v for k, v in info.items()}
    info['token_uri'] = 'https://oauth2.googleapis.com/token'
    try:
        cred = service_account.Credentials.from_service_account_info(info, scopes=['https://www.googleapis.com/auth/androidpublisher'])
    except Exception as e:
        sys.exit(f'the key cannot be read: {type(e).__name__}')
    print('key read ok')
    return AuthorizedSession(cred)


def inspect(s):
    try:
        r = s.post(API, json={}, timeout=60)
    except Exception as e:
        sys.exit(f'sign-in failed: {type(e).__name__}: {str(e)[:200]}')
    if not r.ok:
        fail('open edit', r)
    edit = f"{API}/{r.json()['id']}"
    print('access ok')
    try:
        r = s.get(edit + '/tracks', timeout=60)
        if not r.ok:
            fail('tracks', r)
        for t in r.json().get('tracks', []):
            for rel in t.get('releases', []) or [{}]:
                print(f"track {t['track']}: {rel.get('name')} {rel.get('versionCodes')} {rel.get('status')} {rel.get('userFraction', '')} notes={[n['language'] for n in rel.get('releaseNotes', [])]}")
        r = s.get(edit + '/details', timeout=60)
        print('default language:', r.json().get('defaultLanguage') if r.ok else r.status_code)
        r = s.get(edit + '/listings', timeout=60)
        if not r.ok:
            fail('listings', r)
        for l in r.json().get('listings', []):
            n = {}
            for k in KINDS:
                q = s.get(f"{edit}/listings/{l['language']}/{k}", timeout=60)
                n[k] = len(q.json().get('images', [])) if q.ok else f'HTTP {q.status_code}'
            print(f"listing {l['language']}: {n}")
            print(json.dumps({k: l.get(k) for k in ('language', 'title', 'shortDescription', 'fullDescription')}, ensure_ascii=False))   # public text
    finally:
        print('edit dropped:', s.delete(edit, timeout=60).status_code)


NOTE_LANG = {'ar': 'ar', 'en': 'en-US', 'fr': 'fr-FR', 'tr': 'tr-TR', 'ur': 'ur', 'bn': 'bn-BD', 'ru': 'ru-RU', 'am': 'am'}


def internal_draft(s):
    aab, name, code = os.environ['AAB'], os.environ['VERSION_NAME'], os.environ['VERSION_CODE']
    with open(aab, 'rb') as f:
        data = f.read()
    if hashlib.sha256(data).hexdigest() != os.environ['AAB_SHA256']:
        sys.exit('this is not the bundle that was checked')
    notes = []
    for lg, play in NOTE_LANG.items():
        text = open(f'docs/release-notes/{name}/{lg}.txt', encoding='utf-8').read().strip()
        if len(text) > 500:
            sys.exit(f'the {lg} notes are over 500 characters')
        notes.append({'language': play, 'text': text})
    r = s.post(API, json={}, timeout=60)
    if not r.ok:
        fail('open edit', r)
    eid = r.json()['id']; edit = f'{API}/{eid}'; done = False
    try:
        r = s.get(edit + '/bundles', timeout=60)
        if not r.ok:
            fail('bundles', r)
        if code not in [str(b['versionCode']) for b in r.json().get('bundles', [])]:
            r = s.post(f"{API.replace('.com/', '.com/upload/', 1)}/{eid}/bundles?uploadType=media", data=data,
                       headers={'Content-Type': 'application/octet-stream'}, timeout=900)
            if not r.ok:
                fail('bundle upload', r)
            if str(r.json()['versionCode']) != code or r.json().get('sha256') != os.environ['AAB_SHA256']:
                sys.exit(f"Google Play read another bundle: {r.json().get('versionCode')}")
            print('bundle uploaded:', code)
        r = s.get(edit + '/tracks/internal', timeout=60)
        if not r.ok:
            fail('internal track', r)
        keep = [x for x in r.json().get('releases', []) if x.get('status') != 'draft']   # what testers have stays
        drafts = [x for x in r.json().get('releases', []) if x.get('status') == 'draft' and x.get('versionCodes') and x['versionCodes'] != [code]]
        if drafts:
            sys.exit(f'another draft with a build is in internal testing: {[d["versionCodes"] for d in drafts]}; left as it is')
        new = {'name': f'{name} ({code})', 'versionCodes': [code], 'status': 'draft', 'releaseNotes': notes}
        r = s.put(edit + '/tracks/internal', json={'track': 'internal', 'releases': keep + [new]}, timeout=60)
        if not r.ok:
            fail('internal draft', r)
        r = s.post(f'{edit}:validate', timeout=120)
        if not r.ok:
            fail('validate', r)
        r = s.post(f'{edit}:commit?changesNotSentForReview=true', timeout=120)
        if r.status_code == 400 and 'changesNotSentForReview' in r.text:   # not accepted where nothing would go to review
            r = s.post(f'{edit}:commit', timeout=120)
        if not r.ok:
            fail('commit', r)
        done = True; print('saved as a draft in internal testing')
    finally:
        if not done:
            s.delete(edit, timeout=60); print('edit dropped, nothing changed')
    inspect(s)


def production(s):
    """The bundle in internal testing goes to production for ROLLOUT of the users; the live one stays for the rest."""
    code, share = os.environ['VERSION_CODE'], float(os.environ['ROLLOUT'])
    if not 0 < share < 1:
        sys.exit('ROLLOUT must be between 0 and 1')
    r = s.post(API, json={}, timeout=60)
    if not r.ok:
        fail('open edit', r)
    edit = f"{API}/{r.json()['id']}"; done = False
    try:
        rel = {}
        for t in ('internal', 'production'):
            r = s.get(f'{edit}/tracks/{t}', timeout=60)
            if not r.ok:
                fail(f'{t} track', r)
            rel[t] = r.json().get('releases', [])
        tested = [x for x in rel['internal'] if x.get('versionCodes') == [code] and x['status'] in ('completed', 'draft')]
        live = [x for x in rel['production'] if x['status'] == 'completed']
        # a rollout that was sent and not published yet (REPLACES) gives way to this version; any other one stops here
        old = [x for x in rel['production'] if x['status'] == 'inProgress' and x.get('versionCodes') == [os.environ.get('REPLACES')]]
        if old:
            print('replaces:', old[0]['name'], f"{old[0].get('userFraction', 0):.0%}")
        if len(tested) != 1 or len(live) != 1 or len(rel['production']) != 1 + len(old):
            sys.exit(f"not as expected: internal {len(tested)}, production {[(x.get('versionCodes'), x['status']) for x in rel['production']]}")
        if max(map(int, live[0]['versionCodes'])) >= int(code):
            sys.exit('production already has this version or a later one')
        new = {'name': tested[0]['name'], 'versionCodes': [code], 'status': 'inProgress', 'userFraction': share, 'releaseNotes': tested[0]['releaseNotes']}
        r = s.put(f'{edit}/tracks/production', json={'track': 'production', 'releases': [new, live[0]]}, timeout=60)
        if not r.ok:
            fail('production', r)
        r = s.post(f'{edit}:validate', timeout=120)
        if not r.ok:
            fail('validate', r)
        r = s.post(f'{edit}:commit', timeout=120)
        if not r.ok:
            fail('commit', r)
        done = True; print(f'sent to production: {code} for {share:.0%}')
    finally:
        if not done:
            s.delete(edit, timeout=60); print('edit dropped, nothing changed')
    inspect(s)


def listing(s):
    """The store page: texts, screenshots and feature graphic of each language from LISTING_DIR, in one edit."""
    root, backup = os.environ['LISTING_DIR'], os.environ['BACKUP_DIR']
    texts = json.load(open(f'{root}/listing.json', encoding='utf-8'))
    limits = {'title': 30, 'shortDescription': 80, 'fullDescription': 4000}
    kinds = {'phoneScreenshots': 8, 'sevenInchScreenshots': 8, 'tenInchScreenshots': 8, 'featureGraphic': 1}
    pics = {}
    for lang, t in texts.items():
        for k, m in limits.items():
            if not 0 < len(t[k]) <= m:
                sys.exit(f'{lang} {k}: {len(t[k])} characters')
        for k, n in kinds.items():
            pics[lang, k] = [open(f'{root}/{lang}/{k}/{i}.jpg', 'rb').read() for i in range(1, n + 1)]
    r = s.post(API, json={}, timeout=60)
    if not r.ok:
        fail('open edit', r)
    eid = r.json()['id']; edit = f'{API}/{eid}'; up = f"{API.replace('.com/', '.com/upload/', 1)}/{eid}"; done = False
    try:
        r = s.get(edit + '/listings', timeout=60)
        if not r.ok:
            fail('listings', r)
        old = {l['language']: l for l in r.json().get('listings', [])}
        os.makedirs(backup, exist_ok=True)
        json.dump(old, open(f'{backup}/listing.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        for lang in old:                                    # what is there now, kept before it is replaced
            for k in kinds:
                r = s.get(f'{edit}/listings/{lang}/{k}', timeout=60)
                if not r.ok:
                    fail(f'{lang} {k}', r)
                for i, im in enumerate(r.json().get('images', []), 1):
                    q = requests.get(im['url'] + '=s0', timeout=60)
                    if not q.ok:
                        sys.exit(f'could not keep a copy of {lang} {k} {i}: HTTP {q.status_code}')
                    open(f'{backup}/{lang}-{k}-{i}.png', 'wb').write(q.content)
        print('kept a copy of', len(os.listdir(backup)) - 1, 'pictures')
        for lang, t in texts.items():
            body = {'language': lang, **{k: t[k] for k in limits}}
            if old.get(lang, {}).get('video'):
                body['video'] = old[lang]['video']
            r = s.put(f'{edit}/listings/{lang}', json=body, timeout=60)
            if not r.ok:
                fail(f'{lang} text', r)
            for k in kinds:
                r = s.delete(f'{edit}/listings/{lang}/{k}', timeout=60)
                if not r.ok:
                    fail(f'{lang} {k} clear', r)
                for i, data in enumerate(pics[lang, k], 1):
                    r = s.post(f'{up}/listings/{lang}/{k}?uploadType=media', data=data, headers={'Content-Type': 'image/jpeg'}, timeout=120)
                    if not r.ok:
                        fail(f'{lang} {k} {i}', r)
                    if r.json()['image'].get('sha256') != hashlib.sha256(data).hexdigest():
                        sys.exit(f'{lang} {k} {i} arrived different')
            print('ready:', lang)
        r = s.post(f'{edit}:validate', timeout=120)
        if not r.ok:
            fail('validate', r)
        r = s.post(f'{edit}:commit?changesNotSentForReview=true', timeout=120)
        how = 'saved, not sent for review'
        if r.status_code == 400 and 'changesNotSentForReview' in r.text:
            print('commit note:', r.text[:300].replace(chr(10), ' '))
            r = s.post(f'{edit}:commit', timeout=120); how = 'saved, Google Play reviews it by itself'
        if not r.ok:
            fail('commit', r)
        done = True; print('listing', how)
    finally:
        if not done:
            s.delete(edit, timeout=60); print('edit dropped, nothing changed')
    inspect(s)


if __name__ == '__main__':
    mode = os.environ.get('MODE') or 'inspect'
    run = {'inspect': inspect, 'internal-draft': internal_draft, 'listing': listing, 'production': production}.get(mode) or sys.exit('unknown mode')
    run(session())
