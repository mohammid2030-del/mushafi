// every scene has its pictures and, if filmed, both films: whole, readable to the end, of the right size and the length scenes.js says
const fs = require('fs'), os = require('os'), { execFile } = require('child_process'), A = __dirname + '/../../assets/studio/', L = __dirname + '/../../studio-library/';
const w = {}; new Function('window', fs.readFileSync(A + 'scenes.js', 'utf8') + ';window.L = typeof STUDIO_SCENES === "undefined" ? window.STUDIO_SCENES : STUDIO_SCENES')(w);
const bad = [], jobs = [], run = (c, a) => new Promise(ok => execFile(c, a, (e, o, r) => ok(((e && !r ? String(e) : r) || '').trim() ? { e: r || String(e) } : { o })));
for (const s of w.L) {
  { const f = A + 'm/' + s.id + '.webp', b = fs.existsSync(f) && fs.readFileSync(f); if (!b || b.length < 900 || b.toString('latin1', 0, 4) !== 'RIFF' || b.readUInt32LE(4) + 8 !== b.length) bad.push(f) }
  for (const f of [L + s.id + '.jpg']) { const b = fs.existsSync(f) && fs.readFileSync(f); if (!b || b.length < 900 || b[0] !== 255 || b[b.length - 2] !== 255 || b[b.length - 1] !== 217) bad.push(f) }
  if (s.film) for (const [n, W, H] of [['', 1080, 1920], ['-w', 1920, 1080]]) jobs.push(async () => {
    const f = L + 'v/' + s.id + n + '.mp4', p = await run('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=codec_name,pix_fmt,width,height,duration', '-of', 'csv=p=0', f]), d = await run('ffmpeg', ['-nostdin', '-v', 'error', '-threads', '1', '-i', f, '-f', 'null', '-']);
    const v = (p.o || '').trim().split(','); if (p.e || d.e || v[0] !== 'h264' || +v[1] !== W || +v[2] !== H || v[3] !== 'yuv420p' || Math.abs(v[4] - s.film) > .06) bad.push(`v/${s.id}${n}.mp4 ${p.e || d.e || v}`.slice(0, 160));
  });
}
const extra = fs.readdirSync(L + 'v').length - jobs.length; if (extra) bad.push('films without a scene: ' + extra);
(async () => { const n = jobs.length; await Promise.all(Array.from({ length: os.cpus().length }, async () => { while (jobs.length) await jobs.shift()() })); console.log(w.L.length, 'scenes,', n, 'films'); bad.forEach(b => console.log('BAD', b)); console.log(bad.length ? 'FAILED' : 'ALL PASS media'); process.exit(bad.length ? 1 : 0) })();
