#!/usr/bin/env bash
# Restores a D1 export (SQL) into an isolated local database that is not production (wrangler --local, a temporary folder)
# and checks it: SQLite quick_check, every table present, and the row count of each table equal to the rows the file holds.
# Usage: verify-backup.sh <export.sql> <manifest.json>. Writes only inside a temporary folder; prints counts, never rows.
set -euo pipefail
SQL=$(cd "$(dirname "$1")" && pwd)/$(basename "$1"); OUT=$2
[ -s "$SQL" ] || { echo "::error::empty or missing export"; exit 1; }
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
cat > "$W/wrangler.toml" <<TOML
name = "challenge-restore-check"
compatibility_date = "2025-01-01"
[[d1_databases]]
binding = "DB"
database_name = "restore-check"
database_id = "00000000-0000-4000-8000-000000000000"
TOML
cd "$W"
q() { npx --yes wrangler@4 d1 execute restore-check --local --json --command "$1" 2>/dev/null; }
npx --yes wrangler@4 d1 execute restore-check --local --file "$SQL" >/dev/null 2>"$W/import.err" || { tail -5 "$W/import.err"; echo "::error::the export does not restore"; exit 1; }
# D1 allows quick_check (integrity_check is not authorized in D1).
INTEGRITY=$(q "PRAGMA quick_check" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const r=JSON.parse(s)[0].results[0];process.stdout.write(String(Object.values(r)[0]))}catch{process.stdout.write('unreadable: '+s.slice(0,200))}})")
[ "$INTEGRITY" = ok ] || { echo "::error::quick_check: $INTEGRITY"; exit 1; }
TABLES=$(q "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>process.stdout.write(JSON.parse(s)[0].results.map(r=>r.name).join(' ')))")
[ -n "$TABLES" ] || { echo "::error::no tables restored"; exit 1; }
node - "$SQL" "$OUT" "$INTEGRITY" $TABLES <<'JS'
const fs = require('fs'), {execFileSync} = require('child_process'), crypto = require('crypto');
const [sqlFile, out, integrity, ...tables] = process.argv.slice(2), sql = fs.readFileSync(sqlFile, 'utf8');
const inFile = t => (sql.match(new RegExp('^INSERT INTO "?' + t + '"?[ (]', 'gm')) || []).length;
const counts = {}, bad = [];
for (const t of tables) {
  const r = JSON.parse(execFileSync('npx', ['--yes', 'wrangler@4', 'd1', 'execute', 'restore-check', '--local', '--json', '--command', `SELECT COUNT(*) AS n FROM "${t}"`], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}));
  const n = r[0].results[0].n, f = inFile(t); counts[t] = n; if (n !== f) bad.push(`${t}: restored ${n}, file ${f}`);
}
const manifest = {sha256: crypto.createHash('sha256').update(fs.readFileSync(sqlFile)).digest('hex'), bytes: fs.statSync(sqlFile).size, integrity, tables: counts};
fs.writeFileSync(out, JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));
if (bad.length) { console.log('::error::row counts differ: ' + bad.join('; ')); process.exit(1); }
console.log('restore check passed: ' + tables.length + ' tables');
JS
