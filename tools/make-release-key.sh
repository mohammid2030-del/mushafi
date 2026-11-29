#!/usr/bin/env bash
# Creates the private Android release key and saves it straight into this repository's GitHub Secrets.
# Run it in a GitHub Codespace (works from a phone browser):  bash tools/make-release-key.sh
# Nothing is printed except the password, once, for you to write down. The key never goes into the code.
set -euo pipefail
# in a Codespace the backup sits in the file list so it can be downloaded; the folder is git-ignored
ROOT=$(git rev-parse --show-toplevel 2>/dev/null || echo "$HOME")
OUT="$ROOT/.mushafi-release-key"
mkdir -p "$OUT"; chmod 700 "$OUT"
if [ "$ROOT" != "$HOME" ] && ! git -C "$ROOT" check-ignore -q "$OUT/mushafi-release.jks"; then echo "المجلد غير مستثنى من git — توقفت حتى لا يُرفع المفتاح."; exit 1; fi
KS="$OUT/mushafi-release.jks"
if [ -e "$KS" ]; then echo "يوجد مفتاح سابق في $KS — لن أستبدله."; exit 1; fi
command -v keytool >/dev/null || { echo "keytool غير موجود (Java). افتح Codespace بالإعداد الافتراضي ثم أعد المحاولة."; exit 1; }

PASS=$(openssl rand -base64 30 | tr -dc 'A-Za-z0-9' | head -c 28)
keytool -genkeypair -keystore "$KS" -storetype PKCS12 -alias mushafi -keyalg RSA -keysize 4096 -validity 10000 \
  -storepass "$PASS" -keypass "$PASS" -dname "CN=Mushafi, O=Mushafi, C=SA" >/dev/null 2>&1
printf 'Mushafi Android release key\nalias: mushafi\npassword: %s\ncreated: %s\n' "$PASS" "$(date -u +%F)" > "$OUT/README-password.txt"
chmod 600 "$KS" "$OUT/README-password.txt"

# Codespaces give a token that cannot write secrets; sign in once as yourself (opens a short code to enter on github.com/login/device)
unset GITHUB_TOKEN GH_TOKEN || true
if ! gh auth status >/dev/null 2>&1; then
  echo; echo "سجّل دخولك في GitHub مرة واحدة: افتح الرابط المعروض وأدخل الرمز."
  gh auth login --hostname github.com --git-protocol https --web --scopes repo
fi
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)
base64 -w0 "$KS" | gh secret set MUSHAFI_RELEASE_KEYSTORE_BASE64 --repo "$REPO"
printf '%s' "$PASS" | gh secret set MUSHAFI_RELEASE_STORE_PASSWORD --repo "$REPO"
printf '%s' "$PASS" | gh secret set MUSHAFI_RELEASE_KEY_PASSWORD --repo "$REPO"
printf 'mushafi' | gh secret set MUSHAFI_RELEASE_KEY_ALIAS --repo "$REPO"

echo
echo "تم حفظ المفتاح في أسرار المستودع $REPO ✅"
echo
echo "كلمة السر (اكتبها واحفظها في مكان آمن، لن تظهر مرة ثانية):"
echo "    $PASS"
echo
echo "النسخة الاحتياطية في المجلد: $OUT"
echo "نزّل الملفين (mushafi-release.jks و README-password.txt) واحفظهما في Google Drive أو iCloud،"
echo "ثم احذف هذا الـ Codespace. ضياع المفتاح يعني أنك لن تستطيع تحديث التطبيق للمستخدمين."
echo
keytool -list -v -keystore "$KS" -storepass "$PASS" -alias mushafi 2>/dev/null | grep -E "SHA1:|SHA256:" | sed 's/^/بصمة لـ Firebase → /'
