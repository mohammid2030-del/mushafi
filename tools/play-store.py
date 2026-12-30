#!/usr/bin/env python3
"""Google Play through its Developer API. MODE=inspect only reads: it opens an edit, lists what is there and deletes the
edit without committing, so nothing changes on Google Play. The key comes from the PLAY_SERVICE_ACCOUNT_JSON secret."""
import json, os, sys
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
                print(f"track {t['track']}: {rel.get('name')} {rel.get('versionCodes')} {rel.get('status')} notes={[n['language'] for n in rel.get('releaseNotes', [])]}")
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
    finally:
        print('edit dropped:', s.delete(edit, timeout=60).status_code)


if __name__ == '__main__':
    mode = os.environ.get('MODE') or 'inspect'
    if mode != 'inspect':
        sys.exit('only inspect exists')
    inspect(session())
