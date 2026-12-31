// The times of each country: one table in three languages, checked against printed timetables.
// Run: node android/qa/unit/prayer-regions.cjs
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '../../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8'); let bad = 0; const need = (ok, m) => { if (!ok) { bad++; console.log('FAIL', m) } };
const js = read('android/assets/prayer-times.js'), java = read('android/src/com/mushafi/app/PrayerRegion.java'), swift = read('ios/Shared/PrayerEngine.swift');
const rows = js.match(/prayerRegions=`([^`]+)`/)[1].split('\n');
need(JSON.stringify([...java.match(/ROWS=\{([\s\S]*?)\n \};/)[1].matchAll(/"([^"]+)"/g)].map(m => m[1])) === JSON.stringify(rows), 'PrayerRegion.java has another table');
need(JSON.stringify(swift.match(/rows = """\n([\s\S]*?)\n    """/)[1].split('\n').map(s => s.trim())) === JSON.stringify(rows), 'PrayerEngine.swift has another table');
const adhan = require(path.join(root, 'android/assets/adhan.min.js')), box = { adhan, Intl, Date, uiLocale: () => 'ar', console };
vm.createContext(box); vm.runInContext(js.slice(js.indexOf('const prayerRegions'), js.indexOf('const prayerKeys=')) + ';this.R={prayerRegion,prayerRegions,prayerCalculation,prayerMethodLabel:s=>{prayerMethods={};return prayerMethodLabel(s)}};var prayerMethods', box);
const R = box.R, K = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const seen = new Set(); for (const r of R.prayerRegions) { need(r.id !== 0, 'Jafari method'); for (const z of r.zones) { need(!seen.has(z), 'twice ' + z); seen.add(z); if (!z.endsWith('*')) try { new Intl.DateTimeFormat('en', { timeZone: z }) } catch (e) { need(false, 'no such zone ' + z) } } }
for (const [z, id] of Object.entries({ 'Asia/Baghdad': 3, 'Europe/Berlin': 3, 'Europe/Vienna': 3, 'Europe/Paris': 3, 'Europe/Istanbul': 13, 'Asia/Muscat': 1, 'Asia/Riyadh': 4, 'Australia/Sydney': 3, 'Africa/Lagos': 3, 'America/Toronto': 2, 'Asia/Dubai': 16, 'Europe/Moscow': 14 })) need(R.prayerRegion(z).id === id, z + ' asks for ' + R.prayerRegion(z).id);
const minutes = (la, lo, zone, date) => { const [y, m, d] = date.split('-').map(Number), t = new adhan.PrayerTimes(new adhan.Coordinates(la, lo), new Date(y, m - 1, d), R.prayerCalculation({ method: 'AUTO', timezone: zone, asr: 'SHAFI' })); return K.map(k => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(t[k]).map(x => [x.type, +x.value])); return p.hour * 60 + p.minute }) };
const at = s => s.split(' ').map(x => { const [h, m] = x.split(':').map(Number); return h * 60 + m });
// Printed for 31 December 2026: a site that states it follows the Iraqi Sunni Endowment; the Omani ministry; Diyanet; Al-Anba (Kuwait).
// '-' is not compared: Diyanet moves sunrise, and in the evening uses its own rule in Europe.
const PRINTED = [
  ['بغداد', 33.3152, 44.3661, 'Asia/Baghdad', '05:37 07:06 12:10 14:51 17:08 18:28'],
  ['الموصل', 36.34, 43.13, 'Asia/Baghdad', '05:47 - 12:15 14:48 17:05 18:29'],
  ['أربيل', 36.1911, 44.0092, 'Asia/Baghdad', '05:43 - 12:12 14:45 17:02 18:26'],
  ['البصرة', 30.5085, 47.7804, 'Asia/Baghdad', '05:20 - 11:57 14:44 17:01 18:19'],
  ['مسقط', 23.588, 58.3829, 'Asia/Muscat', '05:28 06:49 12:15 15:16 17:36 18:51'],
  ['صلالة', 17.02, 54.09, 'Asia/Muscat', '05:36 06:53 12:32 15:43 18:06 19:18'],
  ['الكويت', 29.3759, 47.9774, 'Asia/Kuwait', '05:17 06:42 11:51 14:41 17:00 18:22'],
  ['إسطنبول', 41.0082, 28.9784, 'Europe/Istanbul', '06:50 08:22 13:12 15:31 17:52 19:19'],
  ['برلين', 52.52, 13.405, 'Europe/Berlin', '06:10 - 12:14 - - -'],
  ['باريس', 48.8566, 2.3522, 'Europe/Paris', '06:48 - 12:59 - 17:06 18:47'],
];
for (const [name, la, lo, z, text] of PRINTED) {
  const want = text.split(' ').map(x => x === '-' ? null : at(x)[0]), got = minutes(la, lo, z, '2026-12-31'), off = want.map((w, i) => w === null ? '-' : got[i] - w);
  const slack = name === 'باريس' ? 6 : name === 'إسطنبول' ? 2 : 1; console.log(name.padEnd(9), off.join(' ')); need(off.every(o => o === '-' || Math.abs(o) <= slack), name + ' ' + off);
}
// Every zone gives six times in order on the longest and shortest day.
for (const [la, lo, z] of [[59.33, 18.07, 'Europe/Stockholm'], [52.52, 13.4, 'Europe/Berlin'], [51.5, -.13, 'Europe/London'], [38.72, -9.14, 'Europe/Lisbon'], [35.69, 51.39, 'Asia/Tehran'], [-33.87, 151.2, 'Australia/Sydney'], [55.75, 37.6, 'Europe/Moscow']]) for (const [y, m, d] of [[2027, 5, 21], [2026, 11, 21]]) { const t = new adhan.PrayerTimes(new adhan.Coordinates(la, lo), new Date(y, m, d), R.prayerCalculation({ method: 'AUTO', timezone: z })); need(K.every((k, i) => isFinite(t[k]) && (!i || t[k] > t[K[i - 1]])), 'order ' + z) }
need(R.prayerMethodLabel({ method: 'AUTO', timezone: 'Asia/Baghdad' }) === 'العراق', 'label ' + R.prayerMethodLabel({ method: 'AUTO', timezone: 'Asia/Baghdad' }));
need(R.prayerCalculation({ method: 'KARACHI', autoMethod: false, timezone: 'Asia/Baghdad' }).ishaAngle === 18, 'a method picked by hand changed');
console.log(bad ? 'FAIL ' + bad : 'PASS prayer regions: one table in 3 languages, ' + seen.size + ' zones, ' + PRINTED.length + ' printed timetables'); process.exit(bad ? 1 : 0);
