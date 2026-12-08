/* رفيقك في السفر — مواقيت الصلاة على مسار الرحلة واتجاه القبلة داخل الطائرة.
   كل الحسابات على الجهاز وتعمل في وضع الطيران: مسار الدائرة العظمى بين المطارين، وارتفاع الشمس
   عند كل نقطة منه، وزاوية الكعبة من مقدمة الطائرة. البحث برقم الرحلة وحده يحتاج إنترنت قبل الإقلاع،
   وإن لم تُعرف الرحلة يختار المسافر المطارين بنفسه.
   البيانات في travel/: صور الأرض (NASA)، المطارات وشركات الطيران (OpenFlights، ODbL)، الحدود (Natural Earth). */
'use strict';
(() => {
  const R = Math.PI / 180, KAABA = [39.8262, 21.4225], TRIP_KEY = 'mushafiTravelTrip', DIP = 3.1;
  const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const p2 = n => String(n).padStart(2, '0');
  const clock = ms => { const t = Math.max(0, Math.round(ms / 1000)); return p2(Math.floor(t / 3600)) + ':' + p2(Math.floor(t % 3600 / 60)) + ':' + p2(t % 60) };
  const hm = ms => { const t = Math.max(0, Math.round(ms / 60000)); return Math.floor(t / 60) + ':' + p2(t % 60) };
  const tvEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function fmt(ms, tz) { try { return new Date(ms).toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }) } catch (e) { return new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) } }
  function fmtDay(ms, tz) { try { return new Intl.DateTimeFormat('ar', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(ms) } catch (e) { return '' } }

  /* ---------- الكرة والشمس ---------- */
  const V = (lo, la) => { lo *= R; la *= R; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)] };
  const LL = v => [Math.atan2(v[0], v[2]) / R, Math.asin(Math.max(-1, Math.min(1, v[1]))) / R];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const dist = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(V(...a), V(...b)))));
  function interp(a, b) {
    const va = V(...a), vb = V(...b), d = Math.acos(Math.max(-1, Math.min(1, dot(va, vb)))), s = Math.sin(d);
    return t => { if (s < 1e-9) return a; const k1 = Math.sin((1 - t) * d) / s, k2 = Math.sin(t * d) / s; return LL([va[0] * k1 + vb[0] * k2, va[1] * k1 + vb[1] * k2, va[2] * k1 + vb[2] * k2]) }
  }
  function bearing(a, b) { const f1 = a[1] * R, f2 = b[1] * R, dl = (b[0] - a[0]) * R; return (Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)) / R + 360) % 360 }
  function sun(ms) {
    const d = (ms - 946728000000) / 864e5, g = (357.529 + .98560028 * d) * R, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = (23.439 - 3.6e-7 * d) * R;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / R, dec = Math.asin(Math.sin(e) * Math.sin(L)) / R, gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
    return [((ra - gmst * 15) % 360 + 540) % 360 - 180, dec]
  }
  function sunAlt(p, ms) { const s = sun(ms), H = (p[0] - s[0]) * R; return Math.asin(Math.sin(p[1] * R) * Math.sin(s[1] * R) + Math.cos(p[1] * R) * Math.cos(s[1] * R) * Math.cos(H)) / R }

  /* ---------- البيانات ---------- */
  let DATA = null, dataPromise = null;
  function loadData() {
    if (DATA) return Promise.resolve(DATA);
    if (!dataPromise) dataPromise = Promise.all(['airports', 'airlines', 'countries'].map(n => fetch('travel/' + n + '.json').then(r => { if (!r.ok) throw Error(n); return r.json() })))
      .then(([airports, airlines, countries]) => {
        const byCode = new Map(), byIcao = new Map();
        for (const a of airports) { const o = { iata: a[0], lat: a[1], lon: a[2], tz: a[3], city: a[4], cc: a[5], name: a[6], icao: a[7] }; byCode.set(o.iata, o); if (o.icao) byIcao.set(o.icao, o) }
        const shapes = countries.map(([name, polys]) => { let x0 = 180, x1 = -180, y0 = 90, y1 = -90; for (const p of polys) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } return { name, polys, box: [x0, x1, y0, y1] } });
        DATA = { airports: [...byCode.values()], byCode, byIcao, airlines, shapes }; return DATA
      }).catch(e => { dataPromise = null; throw e });
    return dataPromise
  }
  function inRing(pt, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c } return c }
  const SEAS = [[32, 43.6, 12.4, 30, 'البحر الأحمر'], [47.6, 56.6, 23.4, 30.6, 'الخليج العربي'], [56.5, 60, 22, 26.6, 'خليج عُمان'], [43, 51.5, 10.5, 15.2, 'خليج عدن'], [-6, 36.5, 30, 46, 'البحر المتوسط'], [27, 42, 40.5, 47, 'البحر الأسود'], [46.5, 55, 36.5, 47.5, 'بحر قزوين'], [51, 77.5, 0, 25.5, 'بحر العرب'], [79.5, 95, 5, 23, 'خليج البنغال'], [92, 98.6, 5, 16.5, 'بحر أندامان'], [95, 104.5, -1, 7.5, 'مضيق ملقا'], [104, 121, 0, 23, 'بحر الصين الجنوبي'], [-10, 30, 51, 62, 'بحر الشمال'], [-80, -6, -60, 70, 'المحيط الأطلسي'], [20, 120, -60, 0, 'المحيط الهندي'], [-180, -80, -60, 66, 'المحيط الهادئ'], [120, 180, -60, 66, 'المحيط الهادئ']];
  function placeName(p) {
    if (DATA) for (const s of DATA.shapes) { const b = s.box; if (p[0] < b[0] || p[0] > b[1] || p[1] < b[2] || p[1] > b[3]) continue; for (const poly of s.polys) if (inRing(p, poly[0]) && !poly.slice(1).some(h => inRing(p, h))) return s.name }
    const sea = SEAS.find(s => p[0] >= s[0] && p[0] <= s[1] && p[1] >= s[2] && p[1] <= s[3]); return sea ? sea[4] : 'البحر'
  }
  function countryName(cc) { try { return cc ? new Intl.DisplayNames(['ar'], { type: 'region' }).of(cc) : '' } catch (e) { return '' } }

  /* ---------- طريقة الحساب من إعدادات المواقيت ---------- */
  function prayerParams() {
    let fajr = 18.5, isha = 0, ishaInterval = 90, factor = 1;
    try {
      const s = readPrayerData().settings || {}, methods = { UMM_AL_QURA: 'UmmAlQura', MUSLIM_WORLD_LEAGUE: 'MuslimWorldLeague', EGYPTIAN: 'Egyptian', KARACHI: 'Karachi', DUBAI: 'Dubai', KUWAIT: 'Kuwait', QATAR: 'Qatar', SINGAPORE: 'Singapore', NORTH_AMERICA: 'NorthAmerica' };
      const p = adhan.CalculationMethod[methods[prayerEffectiveMethod(s)] || 'UmmAlQura']();
      fajr = p.fajrAngle || fajr; isha = p.ishaAngle || 0; ishaInterval = p.ishaInterval || 0; if (!isha && !ishaInterval) ishaInterval = 90; factor = s.asr === 'HANAFI' ? 2 : 1
    } catch (e) { }
    return { fajr, isha, ishaInterval, factor }
  }
  const NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  const PRAYER_END = { fajr: 'sunrise' };

  /* ---------- الرحلة ---------- */
  function readTrip() { try { const t = JSON.parse(localStorage.getItem(TRIP_KEY) || 'null'); return t && t.from && t.to && t.dep && t.arr ? t : null } catch (e) { return null } }
  function saveTrip(t) { try { localStorage.setItem(TRIP_KEY, JSON.stringify(t)) } catch (e) { } }
  function flightModel(t) {
    const A = DATA.byCode.get(t.from), B = DATA.byCode.get(t.to); if (!A || !B) return null;
    const a = [A.lon, A.lat], b = [B.lon, B.lat], km = dist(a, b) * 6371, ip = interp(a, b), dur = Math.max(20 * 60000, t.arr - t.dep), seen = t.horizon !== 'ground';
    const pp = prayerParams(), events = [], n = Math.min(2400, Math.round(dur / 60000)), rise = -(0.833 + (seen ? DIP : 0));
    let prev = null, maghribAt = 0;
    for (let i = 0; i <= n; i++) {
      const f = i / n, tm = t.dep + f * dur, p = ip(f), al = sunAlt(p, tm), s = sun(tm), H = ((p[0] - s[0]) % 360 + 540) % 360 - 180;
      const asrAlt = Math.atan(1 / (pp.factor + Math.tan(Math.abs(p[1] - s[1]) * R))) / R, cur = { al, H, asrAlt };
      if (prev) {
        const add = k => events.push({ k, n: NAMES[k], f, t: tm });
        if (prev.al < -pp.fajr && al >= -pp.fajr) add('fajr');
        if (prev.al < rise && al >= rise) add('sunrise');
        if (prev.H < 0 && H >= 0 && al > 0) add('dhuhr');
        if (H > 0 && prev.al > prev.asrAlt && al <= asrAlt && al > 0) add('asr');
        if (prev.al > rise && al <= rise) { add('maghrib'); maghribAt = tm }
        if (pp.isha && prev.al > -pp.isha && al <= -pp.isha) add('isha');
      }
      prev = cur
    }
    if (!pp.isha && pp.ishaInterval) events.filter(e => e.k === 'maghrib').forEach(m => { const tm = m.t + pp.ishaInterval * 60000; if (tm < t.arr) events.push({ k: 'isha', n: NAMES.isha, f: (tm - t.dep) / dur, t: tm }) });
    events.sort((x, y) => x.t - y.t);
    return { t, A, B, a, b, km, ip, dur, events, seen }
  }
  function qiblaAt(m, f, gps) {
    if (gps && gps.lat != null) { const p = [gps.lon, gps.lat], h = gps.course != null && gps.speed > 40 ? gps.course : bearing(p, m.ip(Math.min(1, f + .002))), q = bearing(p, KAABA); return { h, q, rel: ((q - h) % 360 + 360) % 360, p } }
    const p = m.ip(f), h = bearing(p, m.ip(Math.min(1, f + .002))), q = bearing(p, KAABA); return { h, q, rel: ((q - h) % 360 + 360) % 360, p }
  }
  function side(rel) { const r = ((rel % 360) + 360) % 360; if (r < 20 || r > 340) return 'أمامك'; if (r < 70) return 'أمامك جهة اليمين'; if (r <= 110) return 'على يمينك'; if (r < 160) return 'خلفك جهة اليمين'; if (r <= 200) return 'خلفك'; if (r < 250) return 'خلفك جهة اليسار'; if (r <= 290) return 'على يسارك'; return 'أمامك جهة اليسار' }

  /* ---------- الأرض: WebGL مع رسم احتياطي ---------- */
  const TEX = {}; let texPromise = null;
  const loadImg = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s });
  function loadTextures() { if (!texPromise) texPromise = Promise.all(['earth-day.jpg', 'earth-night.jpg', 'earth-clouds.jpg', 'earth-water.png'].map(f => loadImg('travel/' + f))).then(([d, n, c, w]) => Object.assign(TEX, { d, n, c, w, ok: 1 })).catch(() => { texPromise = null }); return texPromise }
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;
uniform vec2 uC;uniform float uR;uniform vec3 uF,uE,uN,uSun;uniform float uT;
uniform sampler2D tDay,tNight,tCloud,tWater;
const float PI=3.14159265;
vec2 uvOf(vec3 e){return vec2(atan(e.x,e.z)/(2.*PI)+.5,.5-asin(clamp(e.y,-1.,1.))/PI);}
void main(){
 vec2 p=(gl_FragCoord.xy-uC)/uR;float r=length(p);
 vec3 sv=vec3(dot(uSun,uE),dot(uSun,uN),dot(uSun,uF));
 if(r>1.){float h=smoothstep(1.11,1.,r);vec2 d=p/r;float lit=dot(vec3(d,0.),sv);
  vec3 col=mix(vec3(.3,.58,1.),vec3(1.,.55,.28),smoothstep(.45,0.,abs(lit)));
  float a=h*h*(.18+.62*smoothstep(-.45,.35,lit));gl_FragColor=vec4(col*a,a);return;}
 float z=sqrt(1.-r*r);vec3 nv=vec3(p,z);vec3 e=normalize(p.x*uE+p.y*uN+z*uF);vec2 uv=uvOf(e);
 vec3 day=texture2D(tDay,uv).rgb;vec3 night=texture2D(tNight,uv).rgb;float w=texture2D(tWater,uv).r;
 float cl=texture2D(tCloud,uv+vec2(uT*.0015,0.)).r;
 float l=dot(e,uSun);float dk=smoothstep(-.08,.14,l);float tw=smoothstep(.2,0.,abs(l+.03));
 vec3 dc=day*(.28+.95*clamp(l+.05,0.,1.));dc=mix(dc,dc*vec3(1.3,.78,.5),tw*.55);
 vec3 nc=pow(night,vec3(1.15))*vec3(1.,.82,.55)*3.+day*.05;
 vec3 col=mix(nc,dc,dk);
 vec3 cc=vec3(1.)*(.06+clamp(l+.05,0.,1.))+vec3(1.,.5,.25)*tw*.35;col=mix(col,cc,cl*.72*(.25+.75*dk));
 vec3 hv=normalize(sv+vec3(0.,0.,1.));col+=vec3(1.,.93,.8)*pow(max(dot(nv,hv),0.),70.)*w*dk*(1.-cl)*.9;
 float fr=pow(1.-z,3.);col=mix(col,vec3(.4,.68,1.)*(.15+.85*clamp(l+.25,0.,1.)),fr*.75);
 float aa=clamp((1.-r)*uR*.5,0.,1.);gl_FragColor=vec4(col*aa,aa);}`;
  const DPR = () => Math.min(2, window.devicePixelRatio || 1);
  function basis(c) { const f = V(c[0], c[1]), e = [Math.cos(c[0] * R), 0, -Math.sin(c[0] * R)], n = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]]; return { f, e, n } }
  function glEarth(cv) {
    if (!TEX.ok) return null; const dpr = DPR(); cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    let gl; try { gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }) } catch (e) { } if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) return null;
    const pg = gl.createProgram(); gl.attachShader(pg, vs); gl.attachShader(pg, fs); gl.linkProgram(pg); if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) return null; gl.useProgram(pg);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const al = gl.getAttribLocation(pg, 'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
    [['tDay', TEX.d], ['tNight', TEX.n], ['tCloud', TEX.c], ['tWater', TEX.w]].forEach(([name, img], i) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      const pot = !(img.width & (img.width - 1)) && !(img.height & (img.height - 1));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, pot ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.uniform1i(gl.getUniformLocation(pg, name), i)
    });
    const U = {}; ['uC', 'uR', 'uF', 'uE', 'uN', 'uSun', 'uT'].forEach(n => U[n] = gl.getUniformLocation(pg, n));
    return st => {
      const b = basis(st.c), s = st.sun || sun(st.t); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uC, cv.width / 2, cv.height * (1 - st.cy)); gl.uniform1f(U.uR, st.r * dpr); gl.uniform3fv(U.uF, b.f); gl.uniform3fv(U.uE, b.e); gl.uniform3fv(U.uN, b.n); gl.uniform3fv(U.uSun, V(s[0], s[1])); gl.uniform1f(U.uT, performance.now() / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
  }
  const kaabaImg = new Image(); kaabaImg.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 44"><path d="M4 12 20 6l16 6v22l-16 6-16-6z" fill="#17130e" stroke="#5a5040"/><path d="M4 17.5l16 6 16-6" fill="none" stroke="#e9c776" stroke-width="3"/></svg>');
  function pill(ctx, x, y, text, dpr, bg, fg) { ctx.font = `800 ${11 * dpr}px AppArabic,sans-serif`; const w = ctx.measureText(text).width + 12 * dpr, h = 19 * dpr; ctx.fillStyle = bg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); else ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill(); ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + .5 * dpr) }
  function overlay(cv, opt) {
    const ctx = cv.getContext('2d'), dpr = DPR(); cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    return st => {
      const W = cv.width, H = cv.height, r = st.r * dpr, cx = W / 2, cy = H * st.cy, b = basis(st.c);
      const proj = p => { const v = V(p[0], p[1]), z = dot(v, b.f); return [cx + dot(v, b.e) * r, cy - dot(v, b.n) * r, z] };
      const curve = (fn, a0, a1, steps) => { ctx.beginPath(); let on = false; for (let i = 0; i <= steps; i++) { const q = proj(fn(a0 + (a1 - a0) * i / steps)); if (q[2] > 0) { on ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); on = true } else on = false } };
      ctx.clearRect(0, 0, W, H);
      if (!st.gl) { // رسم احتياطي حين لا يتوفر WebGL
        const g = ctx.createRadialGradient(cx - r * .3, cy - r * .35, r * .1, cx, cy, r); g.addColorStop(0, '#3d79b8'); g.addColorStop(1, '#0d2440'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill()
      }
      const m = st.m; if (!m) return;
      const f = st.f, pf = m.ip(f); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.setLineDash([2 * dpr, 6 * dpr]); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.8 * dpr; curve(m.ip, f, 1, 90); ctx.stroke();
      const qip = interp(st.gpsP || pf, KAABA); ctx.setLineDash([1 * dpr, 4 * dpr]); ctx.strokeStyle = 'rgba(150,240,185,.9)'; ctx.lineWidth = 1.6 * dpr; curve(qip, 0, 1, 80); ctx.stroke(); ctx.setLineDash([]);
      ctx.shadowColor = 'rgba(255,200,110,.95)'; ctx.shadowBlur = 12 * dpr; ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2.6 * dpr; curve(m.ip, 0, Math.max(0, f - .012), 90); ctx.stroke(); ctx.shadowBlur = 0;
      for (let i = 0; i < 14; i++) { const a0 = Math.max(0, f - .012 * (14 - i) / 14 - .0005), a1 = Math.max(0, f - .012 * (13 - i) / 14); ctx.strokeStyle = `rgba(255,255,255,${.12 + .6 * i / 14})`; ctx.lineWidth = (1.4 + 2.2 * i / 14) * dpr * (st.zoom ? 1.6 : 1); curve(m.ip, a0, a1, 2); ctx.stroke() }
      const spot = (p, label, below, color, bg, fg) => { const q = proj(p); if (q[2] <= .05) return; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(q[0], q[1], 3.6 * dpr, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.2 * dpr; ctx.stroke(); pill(ctx, q[0], q[1] + (below ? 17 : -15) * dpr, label, dpr, bg, fg) };
      spot(m.a, m.A.city, false, '#ffd98a', 'rgba(14,18,26,.62)', '#fff'); spot(m.b, m.B.city, true, '#ffd98a', 'rgba(14,18,26,.62)', '#fff');
      const kq = proj(KAABA); if (kq[2] > .05) { ctx.drawImage(kaabaImg, kq[0] - 9 * dpr, kq[1] - 10 * dpr, 18 * dpr, 20 * dpr); pill(ctx, kq[0], kq[1] + 19 * dpr, 'مكة', dpr, 'rgba(20,60,40,.7)', '#b9f2cc') }
      const pu = .5 + .5 * Math.sin(performance.now() / 380);
      m.events.forEach((ev, i) => { const q = proj(m.ip(ev.f)); if (q[2] <= .05) return; const c = ev.k === 'sunrise' ? '255,150,80' : '255,214,140'; ctx.strokeStyle = `rgba(${c},${.8 - .6 * pu})`; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(q[0], q[1], (6 + 9 * pu) * dpr, 0, 7); ctx.stroke(); ctx.fillStyle = `rgb(${c})`; ctx.beginPath(); ctx.arc(q[0], q[1], 3.6 * dpr, 0, 7); ctx.fill(); pill(ctx, q[0] + (i % 2 ? 22 : -12) * dpr, q[1] + (i % 2 ? 19 : -17) * dpr, ev.n, dpr, 'rgba(14,18,26,.62)', `rgb(${c})`) });
      const here = st.gpsP || pf, q = proj(here), q2 = proj(st.gpsP && st.gpsCourse != null ? [here[0] + Math.sin(st.gpsCourse * R) * .2, here[1] + Math.cos(st.gpsCourse * R) * .2] : m.ip(Math.min(1, f + .003)));
      if (opt.plane) { const show = q[2] > 0, a = Math.atan2(q2[1] - q[1], q2[0] - q[0]) / R + 90, s = st.zoom ? 1.7 : 1; opt.plane.style.opacity = opt.shadow.style.opacity = show ? 1 : 0; opt.plane.style.left = q[0] / dpr + 'px'; opt.plane.style.top = q[1] / dpr + 'px'; opt.plane.style.transform = `rotate(${a}deg) scale(${s})`; opt.shadow.style.left = q[0] / dpr + 7 * s + 'px'; opt.shadow.style.top = q[1] / dpr + 10 * s + 'px'; opt.shadow.style.transform = `rotate(${a}deg) scale(${s * .9})` }
    }
  }
  function globeView(box, opt) {
    const gl = glEarth(box.querySelector('.tv-gl')), ov = overlay(box.querySelector('.tv-ov'), opt), st = { dx: 0, dy: 0, zoom: 0, z: 0, last: 0, tap: 0, drag: null };
    if (opt.interactive) {
      const hit = box.querySelector('.tv-ov'); hit.style.touchAction = 'none';
      hit.onpointerdown = e => { const n = performance.now(); if (n - st.tap < 320) { st.zoom = st.zoom ? 0 : 1; st.tap = 0; box.classList.toggle('zoom', !!st.zoom) } else st.tap = n; st.drag = [e.clientX, e.clientY, st.dx, st.dy]; try { hit.setPointerCapture(e.pointerId) } catch (x) { } box.classList.add('hand') };
      hit.onpointermove = e => { if (!st.drag) return; const k = 57.3 / (opt.r * (1 + st.z * 1.25)); st.dx = st.drag[2] - (e.clientX - st.drag[0]) * k; st.dy = Math.max(-60, Math.min(60, st.drag[3] + (e.clientY - st.drag[1]) * k)); st.last = performance.now() };
      hit.onpointerup = hit.onpointercancel = () => { st.drag = null; box.classList.remove('hand') }
    }
    return s => {
      st.z += ((st.zoom ? 1 : 0) - st.z) * .08; if (!st.drag && performance.now() - st.last > 2200) { st.dx *= .94; st.dy *= .94 }
      let base = s.c; if (s.m) { const p = s.gpsP || s.m.ip(s.f), mid = s.m.ip(.5); base = [p[0] + ((mid[0] - p[0] + 540) % 360 - 180) * .45 * (1 - st.z), p[1] + (mid[1] - p[1]) * .55 * (1 - st.z)] }
      const q = { c: [base[0] + st.dx, Math.max(-80, Math.min(80, base[1] + st.dy))], t: s.t, f: s.f, m: s.m, r: opt.r * (1 + st.z * 1.25), cy: .5, zoom: st.z > .5, sun: s.sun, gl: !!gl, gpsP: s.gpsP, gpsCourse: s.gpsCourse };
      if (gl) gl(q); ov(q)
    }
  }

  /* ---------- الحالة والحلقة ---------- */
  const S = { raf: 0, live: true, f: 0, qMode: 'route', gps: null, gpsState: '', shown: new Set(), qShown: null, sheet: null, date: '', page: '', look: null };
  function today(addDays) { return new Intl.DateTimeFormat('en-CA').format(Date.now() + (addDays || 0) * 864e5) }
  const $ = id => document.getElementById(id);
  function loop(fn) { cancelAnimationFrame(S.raf); const step = () => { if (!document.querySelector('.tv') || view !== 'travel') { stopGps(); return } if (!document.hidden) fn(); S.raf = requestAnimationFrame(step) }; S.raf = requestAnimationFrame(step) }
  const PLANE = '<path d="M12 2.6c.95 0 1.5 1.6 1.5 3.4v4l7.2 4.4v1.9l-7.2-2.2v4.3l2.2 1.7v1.5L12 20.5l-3.7 1.1v-1.5l2.2-1.7v-4.3l-7.2 2.2v-1.9L10.5 10V6c0-1.8.55-3.4 1.5-3.4z"/>';
  if (typeof iconPaths === 'object' && !iconPaths.plane) iconPaths.plane = PLANE;
  const IC = { plane: PLANE, calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', kaaba: '<path d="M4 8.2 12 5l8 3.2v10.6L12 22l-8-3.2z"/><path d="M4 8.2 12 11.4l8-3.2M12 11.4V22"/><path d="M4 11.6l8 3.2 8-3.2"/>', off: '<path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0"/><path d="M3 3l18 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', fajr: '<path d="M3 18h18M6 18a6 6 0 0 1 12 0M12 5v3M5.6 9.6l1.6 1.6M18.4 9.6l-1.6 1.6"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>', route: '<path d="M3 17c4-8 14-8 18 0"/><circle cx="12" cy="17" r="1.5"/>', gps: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7.5"/>', chev: '<path d="M15 6l-6 6 6 6"/>', swap: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M21 16l-4 4-4-4"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>' };
  const I = k => `<svg class="tvi" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  const solidPlane = cls => `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">${PLANE}</svg>`;
  const evIcon = k => k === 'sunrise' ? I('sun') : I('fajr');
  function heading(title, sub, back) { return sectionHeading(title, sub, back) }

  /* ---------- GPS ---------- */
  function startGps() { S.gpsState = 'searching'; if (window.AndroidReader?.startTravelGps) AndroidReader.startTravelGps(); else S.gpsState = 'unsupported' }
  function stopGps() { if (window.AndroidReader?.stopTravelGps && S.gpsState && S.gpsState !== 'unsupported') AndroidReader.stopTravelGps(); S.gpsState = ''; S.gps = null }
  window.onTravelGps = o => { if (!o) return; if (o.error) { S.gpsState = o.error; S.gps = null } else if (o.state) S.gpsState = o.state; else if (Number.isFinite(o.lat)) { S.gps = o; S.gpsState = 'fix' } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'travel' && S.qMode === 'gps' && document.querySelector('.tv-qcard') && S.gpsState === 'paused') startGps() });

  /* ---------- الشاشة الأولى ---------- */
  window.travelHome = function () {
    enterSection('travel', 'n-more'); S.page = 'home'; S.sheet = null; stopGps();
    const trip = readTrip(), now = Date.now(), active = trip && now < trip.arr + 3 * 36e5;
    app.innerHTML = heading('رفيقك في السفر', 'صلاتك وقبلتك فوق السحاب', 'travelBack()') + `<div class="tv">
      ${active ? `<button class="tv-current" style="--i:0" onclick="travelFlight()"><span class="tv-tic">${solidPlane()}</span><span><b>رحلتك ${tvEsc(trip.flight || '')}</b><small>${tvEsc(trip.fromCity)} ← ${tvEsc(trip.toCity)} · ${now < trip.dep ? 'الإقلاع ' + fmt(trip.dep, trip.fromTz) : now < trip.arr ? 'في الجو الآن' : 'وصلت'}</small></span><span class="chev">${I('chev')}</span></button>` : ''}
      <section class="tv-hero" style="--i:1"><div class="tv-hglobe" id="tvG1"><canvas class="tv-gl"></canvas><canvas class="tv-ov"></canvas></div><span class="tv-kick">جديد في مصحفي</span><strong>أينما سافرت،<br>صلاتك معك</strong><p>اكتب رقم رحلتك، ونحسب لك مواقيت الصلاة على مسارها واتجاه القبلة داخل الطائرة، حتى في وضع الطيران</p></section>
      <section class="tv-form" style="--i:2"><label class="tv-lbl" for="tvFn">رقم الرحلة</label><div class="tv-fn" id="tvBox">${solidPlane('tv-fn-ic')}<input id="tvFn" placeholder="SV 000" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" dir="ltr"></div>
        <label class="tv-lbl" for="tvDay">تاريخ الرحلة</label>${dateField('tvDay', today(), 'tv-fn tv-dt')}
        <button class="tv-go" id="tvGo"><span class="sp"></span><span id="tvGoT">ابحث عن الرحلة</span></button><p class="tv-err" id="tvErr" role="alert"></p><button class="tv-or" onclick="travelManual()">لا تعرف رقم الرحلة؟ <b>اختر المطارين يدويًا</b></button></section>
      <p class="tv-verse" style="--i:3">﴿فَأَيْنَمَا تُوَلُّوا فَثَمَّ وَجْهُ اللَّهِ﴾<small>البقرة · ١١٥</small></p>
      <div class="tv-feats" style="--i:4"><div><span class="tv-tic">${I('clock')}</span>مواقيت الرحلة<small>على مسارها لحظة بلحظة</small></div><div><span class="tv-tic">${I('kaaba')}</span>القبلة في الطائرة<small>من مقدمة الطائرة</small></div><div><span class="tv-tic">${I('off')}</span>بلا إنترنت<small>في وضع الطيران</small></div></div>
      <p class="tv-credit">صور الأرض: NASA · المطارات: OpenFlights · الحدود: Natural Earth · المسارات: Virtual Radar Server وadsb.lol · الأوقات: OpenSky Network</p></div>${sheetShell()}`;
    S.date = today(); bindDate('tvDay', v => { S.date = v });
    const inp = $('tvFn'); inp.onfocus = () => $('tvBox').classList.add('focus'); inp.onblur = () => $('tvBox').classList.remove('focus');
    inp.oninput = () => { const v = inp.value.toUpperCase().replace(/[^A-Z0-9 ]/g, ''); if (v !== inp.value) inp.value = v; $('tvErr').textContent = '' };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); travelSearch() } };
    $('tvGo').onclick = travelSearch;
    let hero = 0, draw = null;
    Promise.all([loadData(), loadTextures()]).then(() => { if (!$('tvG1')) return; draw = globeView($('tvG1'), { r: 96 }); $('tvG1').classList.add('on') }).catch(() => { });
    loop(() => { if (!draw) return; hero += .12; draw({ c: [hero + 20, 14], t: Date.now(), sun: [hero - 25, 8] }) });
    loadData().catch(() => { const e = $('tvErr'); if (e) e.textContent = 'تعذّر تحميل بيانات المطارات' })
  };
  // Back steps through the section: sheet → qibla → flight → home → More. The app's general back record
  // only knows the section as a whole, so the arrow and the system back are taken here before it sees them.
  window.travelBack = function () { if (S.sheet) { closeSheet(); return } if (S.page === 'qibla') { travelFlight(); return } if (S.page === 'flight') { travelHome(); return } moreHome() };
  window.addEventListener('click', e => {
    if (view !== 'travel' || !e.target.closest?.('#app .screen-heading button[data-back], #app .screen-heading > button.round-action:first-child')) return;
    e.preventDefault(); e.stopImmediatePropagation(); travelBack()
  }, true);
  window.addEventListener('load', () => {
    const previous = window.handleNativeBack;
    window.handleNativeBack = function (...args) { if (view === 'travel' && document.querySelector('#app .tv')) { travelBack(); return true } return typeof previous === 'function' ? previous.apply(this, args) : false }
  });
  function sheetShell() { return `<div class="tv-veil" id="tvVeil" onclick="travelCloseSheet()"></div><div class="tv-sheet" id="tvSheet"><div class="tv-pass" id="tvPass"></div></div>` }
  // The dialog role is set only while the sheet is open: accessibility.js makes everything else inert while a modal dialog is visible.
  function openSheet(html, kind) { const p = $('tvPass'), sh = $('tvSheet'); if (!p || !sh) return; S.sheet = kind; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); $('tvVeil').classList.add('on'); sh.classList.add('on'); p.innerHTML = html }
  function closeSheet() { S.sheet = null; $('tvVeil')?.classList.remove('on'); const sh = $('tvSheet'); if (!sh) return; sh.classList.remove('on'); sh.removeAttribute('role'); sh.removeAttribute('aria-modal'); const c = document.createComment(''); sh.appendChild(c); c.remove() }
  window.travelCloseSheet = closeSheet;

  /* ---------- البحث برقم الرحلة ---------- */
  // Routes come from the free Virtual Radar Server standing data (CC0), one small file per airline, with adsb.lol as a second source.
  // An IATA code can belong to several airlines (old and current), so up to three candidates are tried, the busiest first.
  const ROUTES = 'https://raw.githubusercontent.com/vradarserver/standing-data/main/routes/schema-01/';
  function parseFlight(raw) {
    const v = String(raw || '').toUpperCase().replace(/[\s-]+/g, ''), A = DATA.airlines || {}, icao = new Set(A.icao || []), split = new Set(A.split || []);
    const cand = (code, num, suf) => { const n = String(+num); return { callsign: code + n + suf, file: code[0] + '/' + code + '-' + (split.has(code) ? n[0] : 'all') + '.csv' } };
    let m = v.match(/^([A-Z]{3})(\d{1,4})([A-Z]{0,2})$/);
    if (m && icao.has(m[1])) return { label: m[1] + ' ' + (+m[2]) + m[3], cands: [cand(m[1], m[2], m[3])] };
    const t = v.match(/^([A-Z0-9]{2})(\d{1,4})([A-Z]?)$/);
    if (t && /[A-Z]/.test(t[1])) return { label: t[1] + ' ' + (+t[2]) + t[3], cands: ((A.iata || {})[t[1]] || []).map(c => cand(c, t[2], t[3])) };
    if (m) return { label: m[1] + ' ' + (+m[2]) + m[3], cands: [{ callsign: m[1] + (+m[2]) + m[3], file: '' }] };
    return null
  }
  let routeWaiter = null;
  window.onTravelRoute = r => { if (routeWaiter) { const w = routeWaiter; routeWaiter = null; w(r) } };
  const timed = (ms) => { const c = typeof AbortController === 'function' ? new AbortController() : null; if (c) setTimeout(() => c.abort(), ms); return c?.signal };
  async function fetchRoute(cands) {
    if (!cands.length) return [];
    if (window.AndroidReader?.travelRoute) return new Promise(ok => { routeWaiter = ok; AndroidReader.travelRoute(JSON.stringify(cands)); setTimeout(() => { if (routeWaiter === ok) { routeWaiter = null; ok({ error: true }) } }, 25000) });
    let reached = false;
    for (const c of cands) {
      if (!c.file) continue;
      try {
        const r = await fetch(ROUTES + c.file, { signal: timed(12000) }); reached = true; if (!r.ok) continue;
        const line = (await r.text()).split(/\r?\n/).find(l => l.startsWith(c.callsign + ','));
        if (line) return [{ callsign: c.callsign, icao: line.split(',')[4] }]
      } catch (e) { }
    }
    try {
      const r = await fetch('https://api.adsb.lol/api/0/routeset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planes: [{ callsign: cands[0].callsign, lat: 0, lng: 0 }] }), signal: timed(12000) });
      reached = true; const list = r.ok ? await r.json() : [];
      return Array.isArray(list) ? list.map(x => ({ callsign: x.callsign, iata: x._airport_codes_iata, icao: x.airport_codes })) : []
    } catch (e) { return reached ? [] : { error: true } }
  }
  function routeAirports(list) {
    if (!Array.isArray(list)) return null;
    for (const x of list) {
      const codes = String(x.iata || '').split('-').filter(c => /^[A-Z]{3}$/.test(c)), icao = String(x.icao || '').split('-').filter(c => /^[A-Z]{4}$/.test(c));
      const legs = (codes.length >= 2 ? codes.map(c => DATA.byCode.get(c)) : icao.map(c => DATA.byIcao.get(c))).filter(Boolean);
      if (legs.length >= 2) { legs.callsign = String(x.callsign || '').trim(); return legs }
    }
    return null
  }
  async function travelSearch() {
    const err = $('tvErr'), go = $('tvGo'), inp = $('tvFn'); if (!go || go.classList.contains('busy')) return; err.textContent = '';
    try { await loadData() } catch (e) { err.textContent = 'تعذّر تحميل بيانات المطارات'; return }
    const fl = parseFlight(inp.value); if (!fl) { err.textContent = 'اكتب رقم الرحلة كما في تذكرتك، مثل SV 836'; inp.focus(); return }
    inp.blur(); go.classList.add('busy'); $('tvGoT').textContent = 'نبحث عن رحلتك…';
    let legs = null;
    let failed = false; if (navigator.onLine !== false) { const r = await fetchRoute(fl.cands); failed = !!(r && r.error); legs = routeAirports(r) }
    if (!$('tvGo')) return; go.classList.remove('busy'); $('tvGoT').textContent = 'ابحث عن الرحلة';
    if (!legs) { travelManual(fl.label, navigator.onLine === false || failed ? 'تعذّر الاتصال الآن، اختر المطارين وأكمل دون إنترنت' : 'لم نجد مسار هذه الرحلة، اختر المطارين وأكمل'); return }
    S.look = { flight: fl.label, legs: [...legs], callsign: legs.callsign || fl.cands[0]?.callsign || '', leg: 0 }; tripSheet()
  }

  /* ---------- اختيار المطارين يدويًا ---------- */
  window.travelManual = async function (label, note) {
    try { await loadData() } catch (e) { return }
    S.look = { flight: typeof label === 'string' ? label : '', legs: [null, null], leg: 0, manual: true, note: typeof note === 'string' ? note : '' }; tripSheet()
  };
  function airportSearch(q) {
    q = q.trim().toUpperCase(); if (!q) return []; const ql = q.toLowerCase(), out = [];
    const exact = DATA.byCode.get(q); if (exact) out.push(exact);
    for (const a of DATA.airports) { if (out.length >= 6) break; if (a === exact) continue; if (a.city.startsWith(q) || a.city.toLowerCase().startsWith(ql) || a.name.toLowerCase().startsWith(ql) || (a.icao && a.icao === q)) out.push(a) }
    return out
  }
  function apLabel(a) { return a ? `${tvEsc(a.city)} <span dir="ltr">${a.iata}</span>` : '' }

  /* ---------- ورقة الرحلة: المسار والوقت ---------- */
  // A date input shows the device's own format (and reorders in right-to-left text), so the field shows the date in Arabic
  // and keeps the native input on top, invisible, to open the system date picker on tap.
  function dateLabel(v) { const [y, m, d] = String(v).split('-').map(Number); if (!y) return 'اختر التاريخ'; return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-arab', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(y, m - 1, d)) }
  function dateField(id, value, cls) { return `<div class="${cls}" id="${id}Box">${I('calendar')}<span class="tv-dtv" id="${id}V">${dateLabel(value)}</span><input type="date" id="${id}" value="${value}" min="${today(-3)}" max="${today(366)}" aria-label="التاريخ"></div>` }
  function bindDate(id, done) {
    const inp = $(id), box = $(id + 'Box'), label = $(id + 'V'); if (!inp) return;
    const sync = () => { if (!inp.value) inp.value = today(); label.textContent = dateLabel(inp.value); done(inp.value) };
    inp.onchange = inp.oninput = sync; inp.onfocus = () => box.classList.add('focus'); inp.onblur = () => box.classList.remove('focus')
  }

  /* ---------- وقت الإقلاع المعتاد ----------
     The free route data has no timetable, so the time is estimated from the same flight's most recent days
     in the OpenSky Network's public flight history (anonymous use, a few days back at most). The user can correct it. */
  let scheduleWaiter = null;
  window.onTravelSchedule = r => { if (scheduleWaiter) { const w = scheduleWaiter; scheduleWaiter = null; w(r) } };
  async function scheduleLookup(airport, callsign) {
    if (window.AndroidReader?.travelSchedule) return new Promise(ok => { scheduleWaiter = ok; AndroidReader.travelSchedule(airport, callsign); setTimeout(() => { if (scheduleWaiter === ok) { scheduleWaiter = null; ok({ error: 'timeout' }) } }, 200000) });
    const day = 864e5, start = Math.floor(Date.now() / day) * day;
    for (let k = 1; k <= 4; k++) {
      const b = (start - k * day) / 1000;
      try {
        const r = await fetch(`https://opensky-network.org/api/flights/departure?airport=${airport}&begin=${b}&end=${b + 86399}`, { signal: timed(45000) });
        if (r.status === 404) continue; if (!r.ok) return { error: r.status };
        const f = (await r.json()).find(x => String(x.callsign || '').trim() === callsign);
        if (f) return { dep: f.firstSeen, arr: f.lastSeen, to: f.estArrivalAirport || '' }
      } catch (e) { return { error: e && e.name === 'AbortError' ? 'timeout' : 'network' } }
    }
    return {}
  }
  async function findSchedule(L, from, to) {
    const note = $('tvEst'); if (!note || navigator.onLine === false) return;
    note.className = 'tv-est busy'; note.textContent = 'نبحث عن وقت إقلاع هذه الرحلة في سجل الأيام الماضية، قد يأخذ دقيقة…';
    const r = await scheduleLookup(from.icao, L.callsign); if (S.look !== L || !$('tvEst')) return;
    if (!r || !r.dep) { note.className = 'tv-est'; note.textContent = r && r.error ? `تعذّر الوصول إلى سجل الرحلات الآن (${r.error === 'timeout' ? 'لم يردّ في الوقت' : 'رمز ' + tvEsc(String(r.error))})، اكتب وقت الإقلاع من بطاقة صعودك` : 'هذه الرحلة غير موجودة في سجل الأسبوع الماضي، اكتب وقت الإقلاع من بطاقة صعودك'; return }
    L.schedule = { dep: r.dep * 1000, dur: r.arr > r.dep && r.to === to.icao && r.arr - r.dep < 20 * 3600 ? (r.arr - r.dep) * 1000 : 0, from, to };
    applySchedule()
  }
  function applySchedule() {
    const L = S.look, sc = L.schedule, dep = $('tvDep'), arr = $('tvArr'), note = $('tvEst'); if (!sc || !dep) return;
    const hhmm = fmt(sc.dep, sc.from.tz);
    if (!dep.dataset.user) dep.value = hhmm;
    if (sc.dur && !arr.dataset.user) { const t0 = zoned($('tvDate').value, dep.value, sc.from.tz); if (Number.isFinite(t0)) { arr.value = fmt(t0 + sc.dur, sc.to.tz); delete arr.dataset.est } }
    const day = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-arab', { weekday: 'long', timeZone: sc.from.tz }).format(sc.dep);
    note.className = 'tv-est ok'; note.textContent = `وقت تقريبي من آخر رحلة لها يوم ${day}، أقلعت ${hhmm} بتوقيت ${sc.from.city}. إن اختلف في بطاقتك فعدّله`;
    preview()
  }
  function tripSheet() {
    const L = S.look, legs = L.legs, from = legs[0], to = legs[legs.length - 1], via = legs.slice(1, -1);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(S.date || '') ? S.date : today();
    const apField = (id, a, ph) => `<div class="tv-apf"><span>${ph}</span><input id="${id}" placeholder="المدينة أو رمز المطار" value="${a ? tvEsc(a.city) + ' ' + a.iata : ''}" data-code="${a ? a.iata : ''}" autocomplete="off"><div class="tv-sug" id="${id}S"></div></div>`;
    openSheet(`
      <div class="tv-ph"><b>${tvEsc(L.flight || 'رحلتي')}</b>${L.manual ? `<span class="tv-note">${tvEsc(L.note || 'اختر المطارين ووقت الإقلاع')}</span>` : `<span class="tv-ok">${I('check')}وجدنا رحلتك</span>`}</div>
      ${L.manual ? `<div class="tv-aps">${apField('tvFrom', from, 'من')}<button class="tv-swap" id="tvSwap" aria-label="تبديل">${I('swap')}</button>${apField('tvTo', to, 'إلى')}</div>` : `
      <div class="tv-route"><div class="tv-ap"><b>${to.iata}</b><span>${tvEsc(to.city)}</span></div><div class="tv-arc"><svg viewBox="0 0 160 54"><path d="M4 46 Q 80 -6 156 46"/></svg><i>${solidPlane()}</i></div><div class="tv-ap"><b>${from.iata}</b><span>${tvEsc(from.city)}</span></div></div>
      ${via.length ? `<div class="tv-dur">عبر ${via.map(a => tvEsc(a.city)).join('، ')}</div>` : ''}`}
      <div class="tv-times"><label><span>تاريخ الإقلاع</span>${dateField('tvDate', date, 'tv-dt2')}</label><label><span>وقت الإقلاع${from ? ' · بتوقيت ' + tvEsc(from.city) : ''}</span><input type="time" id="tvDep"></label><label><span>وقت الوصول${to ? ' · بتوقيت ' + tvEsc(to.city) : ''}</span><input type="time" id="tvArr"></label></div>
      <p class="tv-est" id="tvEst"></p><div class="tv-cut"></div><div id="tvPrev" class="tv-prev"><p class="tv-pt">اكتب وقت الإقلاع من بطاقة صعودك، ونحسب لك الصلوات التي تدخل وأنت في الجو</p></div>
      <button class="tv-go" id="tvStart" disabled>ابدأ مرافقة الرحلة</button><div class="tv-off">${I('check')}تُحفظ الرحلة وتعمل في وضع الطيران</div>`, 'trip');
    if (L.manual) ['tvFrom', 'tvTo'].forEach((id, i) => {
      const inp = $(id), sug = $(id + 'S');
      inp.oninput = () => { inp.dataset.code = ''; sug.innerHTML = airportSearch(inp.value).map(a => `<button data-c="${a.iata}">${apLabel(a)}<small>${tvEsc(a.name)} · ${tvEsc(countryName(a.cc))}</small></button>`).join(''); preview() };
      sug.onclick = e => { const b = e.target.closest('button'); if (!b) return; const a = DATA.byCode.get(b.dataset.c); inp.value = a.city + ' ' + a.iata; inp.dataset.code = a.iata; sug.innerHTML = ''; L.legs[i ? L.legs.length - 1 : 0] = a; preview() }
    });
    if ($('tvSwap')) $('tvSwap').onclick = () => { const a = $('tvFrom'), b = $('tvTo');[a.value, b.value] = [b.value, a.value];[a.dataset.code, b.dataset.code] = [b.dataset.code, a.dataset.code]; L.legs.reverse(); preview() };
    bindDate('tvDate', () => { preview(); if (S.look.schedule) applySchedule() }); ['tvDep', 'tvArr'].forEach(id => $(id).oninput = () => { $(id).dataset.user = '1'; delete $(id).dataset.est; preview() });
    if (!L.manual && L.callsign && from.icao) findSchedule(L, from, to);
    $('tvStart').onclick = () => { const t = draftTrip(); if (!t) return; saveTrip(t); S.shown = new Set(); S.live = true; S.radar = null; S.radarAt = 0; S.radarShift = 0; closeSheet(); setTimeout(travelFlight, 320) };
    preview()
  }
  // وقت محلي في منطقة زمنية → لحظة عالمية
  function zoned(dateStr, timeStr, tz) {
    const [y, mo, d] = dateStr.split('-').map(Number), [h, mi] = timeStr.split(':').map(Number); if (!y || !Number.isFinite(h)) return NaN;
    let t = Date.UTC(y, mo - 1, d, h, mi);
    for (let k = 0; k < 2; k++) { const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(t).map(p => [p.type, p.value])); const shown = Date.UTC(+parts.year, parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute); t += Date.UTC(y, mo - 1, d, h, mi) - shown }
    return t
  }
  function draftTrip() {
    const L = S.look, from = L.legs[0], to = L.legs[L.legs.length - 1]; if (!from || !to || from === to) return null;
    const date = $('tvDate').value, dep = $('tvDep').value, arr = $('tvArr').dataset.est ? '' : $('tvArr').value; if (!date || !dep) return null;
    const t0 = zoned(date, dep, from.tz); if (!Number.isFinite(t0)) return null;
    const km = dist([from.lon, from.lat], [to.lon, to.lat]) * 6371; let t1 = t0 + (km / 830 + .5) * 36e5, estimated = true;
    if (arr) { let a = zoned(date, arr, to.tz); while (a <= t0 + 15 * 60000) a += 864e5; if (a - t0 < 22 * 36e5) { t1 = a; estimated = false } }
    return { flight: L.flight, callsign: L.callsign || '', from: from.iata, to: to.iata, fromCity: from.city, toCity: to.city, fromTz: from.tz, toTz: to.tz, dep: t0, arr: t1, estimated, horizon: readTrip()?.horizon || 'seen', saved: Date.now() }
  }
  function preview() {
    const box = $('tvPrev'), btn = $('tvStart'); if (!box) return; const t = draftTrip(); btn.disabled = !t;
    if (!t && $('tvArr')?.dataset.est) { $('tvArr').value = ''; delete $('tvArr').dataset.est }
    if (!t) { box.innerHTML = `<p class="tv-pt">${S.look.manual && !(S.look.legs[0] && S.look.legs[S.look.legs.length - 1]) ? 'اختر مطار الإقلاع والوصول' : 'اكتب وقت الإقلاع من بطاقة صعودك، ونحسب لك الصلوات التي تدخل وأنت في الجو'}</p>`; return }
    const m = flightModel(t), prayers = m.events, arrIn = $('tvArr');
    // With no time from the flight's history, the arrival field shows the time worked out from the distance, marked as approximate
    if (arrIn && !arrIn.dataset.user && (t.estimated || arrIn.dataset.est)) { arrIn.value = fmt(t.arr, t.toTz); arrIn.dataset.est = '1' }
    box.innerHTML = `<div class="tv-dur">${AR(Math.floor((t.arr - t.dep) / 36e5))} س ${AR(Math.round((t.arr - t.dep) % 36e5 / 6e4))} د${t.estimated ? ' تقريبًا' : ''} · ${AR(Math.round(m.km))} كم · الوصول ${fmt(t.arr, t.toTz)} بتوقيت ${tvEsc(t.toCity)}</div>
      <p class="tv-pt">${prayers.length ? 'صلوات تدخل عليك وأنت في الجو' : 'لا يدخل وقت صلاة وأنت في الجو في هذه الرحلة'}</p>
      ${prayers.length ? `<div class="tv-pp">${prayers.map(e => `<span>${evIcon(e.k)}${e.n} <b>${fmt(e.t, t.fromTz)}</b> فوق ${tvEsc(placeName(m.ip(e.f)))}</span>`).join('')}</div><p class="tv-tz">الأوقات بتوقيت ${tvEsc(t.fromCity)}</p>` : ''}`
  }

  /* ---------- شاشة الرحلة ---------- */
  /* ---------- الرادار الحي ----------
     While the flight is around its time and the phone is online, its live position comes from the free community
     ADS-B networks (adsb.lol, then airplanes.live). The plane, the place below it, the qibla and the time left follow it,
     and a late or early departure moves the whole trip (and the prayers on it) to the real times. */
  let radarWaiter = null;
  window.onTravelLive = r => { if (radarWaiter) { const w = radarWaiter; radarWaiter = null; w(r) } };
  async function radarLookup(callsign) {
    if (window.AndroidReader?.travelLive) return new Promise(ok => { radarWaiter = ok; AndroidReader.travelLive(callsign); setTimeout(() => { if (radarWaiter === ok) { radarWaiter = null; ok({ error: true }) } }, 25000) });
    for (const host of ['https://api.adsb.lol/v2/callsign/', 'https://api.airplanes.live/v2/callsign/']) {
      try { const r = await fetch(host + encodeURIComponent(callsign), { signal: timed(10000) }); if (!r.ok) continue; const j = await r.json(), a = (j.ac || []).find(x => Number.isFinite(x.lat) && Number.isFinite(x.lon)); return a ? { lat: a.lat, lon: a.lon, track: a.track, gs: a.gs, alt: a.alt_baro, ground: a.alt_baro === 'ground', age: a.seen_pos || 0 } : {} } catch (e) { }
    }
    return { error: true }
  }
  // Fraction of the route nearest to a live position
  function routeFraction(m, p) { let best = 0, bd = 9; for (let i = 0; i <= 400; i++) { const d = dist(p, m.ip(i / 400)); if (d < bd) { bd = d; best = i / 400 } } return { f: best, off: bd * 6371 } }
  function radarPoll(trip, m, rerender) {
    if (!trip.callsign || S.radarBusy) return; const n = Date.now();
    if (n < trip.dep - 3 * 36e5 || n > trip.arr + 2 * 36e5 || navigator.onLine === false) return;
    if (S.radarAt && n - S.radarAt < 45000) return; S.radarAt = n; S.radarBusy = true;
    radarLookup(trip.callsign).then(r => {
      S.radarBusy = false; if (readTrip()?.saved !== trip.saved) return;
      if (!r || !Number.isFinite(r.lat)) { if (S.radar && Date.now() - S.radar.at > 10 * 60000) S.radar = null; return }
      const p = [r.lon, r.lat], rf = routeFraction(m, p), at = Date.now() - (r.age || 0) * 1000;
      S.radar = { p, track: r.track, gs: r.gs, alt: r.alt, ground: r.ground, at, f: rf.f, off: rf.off };
      // Airborne between the two airports: the real position fixes the real departure time
      if (!r.ground && rf.off < 400 && rf.f > .02 && rf.f < .98) {
        const dep = Math.round(at - rf.f * m.dur), shift = dep - trip.dep;
        if (Math.abs(shift) > 8 * 60000 && (!S.radarShift || Date.now() - S.radarShift > 10 * 60000)) {
          S.radarShift = Date.now(); const t = readTrip(); t.dep += shift; t.arr += shift; t.radar = true; saveTrip(t); rerender()
        }
      }
    })
  }
  function radarFresh() { return S.radar && Date.now() - S.radar.at < 5 * 60000 && !S.radar.ground && S.radar.off < 400 }

  window.travelFlight = async function () {
    try { await loadData() } catch (e) { return }
    const trip = readTrip(); if (!trip) { travelHome(); return }
    const m = flightModel(trip); if (!m) { travelHome(); return }
    enterSection('travel', 'n-more'); S.page = 'flight'; stopGps(); S.sheet = null;
    const now = Date.now(), nowF = () => Math.min(1, Math.max(0, (Date.now() - trip.dep) / m.dur)); if (S.live) S.f = nowF();
    app.innerHTML = heading(`رحلة ${tvEsc(trip.flight || '')}`, `${tvEsc(trip.fromCity)} ← ${tvEsc(trip.toCity)}`, 'travelBack()') + `<div class="tv">
      <div class="tv-state"><span class="tv-live" id="tvLive"><i></i><span id="tvLiveT">مباشر</span></span><span id="tvStateT">محفوظة · تعمل دون إنترنت</span></div>
      <section class="tv-gcard" style="--i:1"><div class="tv-globe" id="tvG2"><canvas class="tv-gl"></canvas><canvas class="tv-ov"></canvas><div class="tv-pshadow" id="tvPs">${solidPlane()}</div><div class="tv-plane" id="tvPl">${solidPlane()}</div>
        <div class="tv-hint" id="tvHint">اسحب لتدوير الأرض · انقر مرتين للاقتراب</div>
        <div class="tv-chip tv-where">أنت الآن فوق<b id="tvWh"></b></div><div class="tv-chip tv-clock">بتوقيت ${tvEsc(trip.fromCity)}<b id="tvCk"></b></div></div>
        <div class="tv-scrub" id="tvScrub" role="slider" aria-label="موضع الطائرة على مسار الرحلة" tabindex="0"><div class="tv-line" id="tvLine"></div><div class="tv-done" id="tvDone"></div>${m.events.map(e => `<span class="tv-pin${e.k === 'sunrise' ? ' sr' : ''}" style="right:calc(12px + (100% - 24px) * ${e.f.toFixed(4)})">${e.n}<i></i></span>`).join('')}<div class="tv-knob" id="tvKnob">${solidPlane()}</div><div class="tv-ends"><span>${tvEsc(trip.fromCity)} ${fmt(trip.dep, trip.fromTz)}</span><span>${tvEsc(trip.toCity)} ${fmt(trip.arr, trip.toTz)}</span></div></div>
        <button class="tv-now" id="tvNow">العودة إلى الآن</button></section>
      <section class="tv-next" id="tvNext" style="--i:2"><span class="tv-nk" id="tvNk"></span><div class="tv-nn"><b id="tvNn"></b><span id="tvNc"></span></div><div class="tv-ns" id="tvNs"></div><div class="tv-nr" id="tvNr"></div></section>
      <button class="tv-qrow" id="tvQ" style="--i:3"><svg class="mini" id="tvQm" viewBox="0 0 64 64" aria-hidden="true"></svg><span><b>القبلة الآن</b><small id="tvQt"></small></span><span class="chev">${I('chev')}</span></button>
      <div class="tv-stats" style="--i:4"><div>المتبقي<b id="tvR"></b></div><div>المسافة المتبقية<b id="tvD"></b></div><div>طول الرحلة<b>${Math.round(m.km).toLocaleString('en')} km</b></div></div>
      <div class="tv-opts" style="--i:5"><span>الشروق والغروب</span><div class="tv-seg mini" id="tvHz"><i></i><button data-h="seen" class="${m.seen ? 'on' : ''}">كما يُرى من الطائرة</button><button data-h="ground" class="${m.seen ? '' : 'on'}">كما على الأرض</button></div></div>
      <p class="tv-fine" style="--i:6">${I('info')}المسار تقديري على أقصر خط بين المطارين${trip.estimated ? '، ووقت الوصول تقديري' : ''}، وقد تنحرف الطائرة عنه قليلًا. القبلة الأدق من صفحة القبلة مع GPS.</p>
      <button class="tv-del" style="--i:7" onclick="travelForget()">حذف هذه الرحلة</button></div>
      <div class="tv-ban" id="tvBan" role="status"><span class="tv-tic">${I('fajr')}</span><div><b id="tvBanH"></b><span id="tvBanT"></span></div></div>`;
    $('tvHz').classList.toggle('alt', !m.seen);
    $('tvHz').onclick = e => { const b = e.target.closest('button'); if (!b) return; const t = readTrip(); t.horizon = b.dataset.h; saveTrip(t); travelFlight() };
    const sc = $('tvScrub'), past = '#5a4426', cols = { night: '#2b2a3a', dawn: '#c98a52', day: document.body.classList.contains('dark') ? '#e9d29c' : '#d6b56f' };
    // شريط الرحلة يلوَّن بارتفاع الشمس على المسار: ليل، فجر، نهار
    const stops = []; for (let i = 0; i <= 40; i++) { const f = i / 40, al = sunAlt(m.ip(f), trip.dep + f * m.dur); stops.push(`${al < -12 ? cols.night : al < 0 ? cols.dawn : cols.day} ${(f * 100).toFixed(1)}%`) } $('tvLine').style.background = `linear-gradient(270deg,${stops.join(',')})`;
    let draw = null; loadTextures().then(() => { if ($('tvG2')) draw = globeView($('tvG2'), { plane: $('tvPl'), shadow: $('tvPs'), interactive: 1, r: 140 }) }).finally(() => { if (!draw && $('tvG2')) draw = globeView($('tvG2'), { plane: $('tvPl'), shadow: $('tvPs'), interactive: 1, r: 140 }) });
    setTimeout(() => $('tvHint')?.classList.add('off'), 4500);
    const setPreview = on => { S.live = !on; $('tvLive').classList.toggle('pv', on); $('tvLiveT').textContent = on ? 'معاينة' : 'مباشر'; $('tvNow').classList.toggle('on', on) };
    let drag = false; const setF = x => { const r = sc.getBoundingClientRect(); S.f = Math.min(1, Math.max(0, (r.right - 12 - x) / (r.width - 24))) };
    sc.onpointerdown = e => { drag = true; setPreview(true); try { sc.setPointerCapture(e.pointerId) } catch (x) { } setF(e.clientX) };
    sc.onpointermove = e => { if (drag) setF(e.clientX) }; sc.onpointerup = sc.onpointercancel = () => drag = false;
    sc.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { setPreview(true); S.f = Math.min(1, Math.max(0, S.f + (e.key === 'ArrowLeft' ? .02 : -.02))) } };
    $('tvNow').onclick = () => setPreview(false); if (!S.live) setPreview(true);
    $('tvQ').onclick = travelQibla;
    let last = 0;
    loop(() => {
      radarPoll(trip, m, travelFlight); const live = S.live && radarFresh();
      if (S.live) S.f = live ? Math.min(1, S.radar.f + (S.radar.gs > 50 ? (Date.now() - S.radar.at) * S.radar.gs * 1.852 / 36e5 / m.km : 0)) : nowF();
      const f = S.f, t = live ? Date.now() : trip.dep + f * m.dur, p = live ? S.radar.p : m.ip(f), n = Date.now();
      if (draw) draw({ t, f, m });
      if (n - last < 200 && !drag) return; last = n;
      const W = sc.clientWidth - 24; $('tvKnob').style.right = (12 + W * f) + 'px'; $('tvDone').style.width = (W * f) + 'px';
      const before = S.live && n < trip.dep, after = S.live && n > trip.arr;
      $('tvWh').textContent = live ? placeName(p) : before ? trip.fromCity : after ? trip.toCity : placeName(p); $('tvCk').textContent = fmt(t, trip.fromTz);
      $('tvStateT').textContent = live ? `من الرادار الآن${Number.isFinite(S.radar.alt) ? ' · ' + Math.round(S.radar.alt * .3048).toLocaleString('en') + ' م' : ''}${S.radar.gs ? ' · ' + Math.round(S.radar.gs * 1.852) + ' كم/س' : ''}` : before ? 'الإقلاع بعد ' + hm(trip.dep - n) : after ? 'وصلت بحمد الله' : trip.callsign && navigator.onLine !== false && n > trip.dep - 3 * 36e5 && n < trip.arr + 2 * 36e5 ? 'نبحث عن الطائرة في الرادار · ومحفوظة دون إنترنت' : 'محفوظة · تعمل دون إنترنت';
      $('tvLive').classList.toggle('radar', !!live);
      nextCard(m, t, f, before); const q = qiblaAt(m, f, live ? { lat: S.radar.p[1], lon: S.radar.p[0], course: S.radar.track, speed: (S.radar.gs || 0) * .514 } : null);
      $('tvQt').textContent = `${side(q.rel)} · ${AR(Math.round(q.rel))}°`; $('tvQm').innerHTML = miniQibla(q.rel);
      const left = live && S.radar.gs > 80 ? m.km * (1 - f) / (S.radar.gs * 1.852) * 36e5 : Math.max(0, trip.arr - t); $('tvR').textContent = hm(left); $('tvD').textContent = Math.round(m.km * (1 - f)).toLocaleString('en') + ' km';
      const crossed = m.events.filter(e => e.k !== 'sunrise' && e.t <= t && t - e.t < 20 * 60000).pop();
      if (crossed && !S.shown.has(crossed.k + crossed.t)) { S.shown.add(crossed.k + crossed.t); banner(`دخل وقت ${crossed.n}`, `أنت فوق ${placeName(m.ip(crossed.f))} · القبلة ${side(qiblaAt(m, crossed.f).rel)}`) }
    })
  };
  function banner(h, t) { const b = $('tvBan'); if (!b) return; $('tvBanH').textContent = h; $('tvBanT').textContent = t; b.classList.add('on'); try { navigator.vibrate?.(60) } catch (e) { } setTimeout(() => $('tvBan')?.classList.remove('on'), 4200) }
  function nextCard(m, t, f, before) {
    const trip = m.t, card = $('tvNext'), nx = m.events.find(e => e.t > t), prev = [...m.events].reverse().find(e => e.t <= t);
    const row = (a, b, c) => `<div>${a}</div><div>${b}</div><div>${c}</div>`, cell = (k, v) => `${k}<b>${v}</b>`;
    if (prev && prev.k !== 'sunrise' && nx && (PRAYER_END[prev.k] ? nx.k === PRAYER_END[prev.k] : true)) {
      card.classList.add('now'); $('tvNk').textContent = S.live ? `وقت ${prev.n} الآن` : `معاينة · وقت ${prev.n}`; $('tvNn').textContent = 'صلِّ ' + prev.n; $('tvNc').textContent = clock(nx.t - t);
      $('tvNs').innerHTML = `يبقى على ${nx.k === 'sunrise' ? 'الشروق' : 'دخول ' + nx.n}${m.seen && (nx.k === 'sunrise' || nx.k === 'maghrib') ? ' كما يُرى من الطائرة' : ''} · القبلة <b>${side(qiblaAt(m, f).rel)}</b>`;
      $('tvNr').innerHTML = row(cell('دخل', fmt(prev.t, trip.fromTz)), cell(nx.k === 'sunrise' ? 'ينتهي بالشروق' : 'حتى', fmt(nx.t, trip.fromTz)), cell('فوق', tvEsc(placeName(m.ip(prev.f))))); return
    }
    card.classList.remove('now');
    const nextPrayer = m.events.find(e => e.t > t && e.k !== 'sunrise');
    if (nextPrayer) {
      $('tvNk').textContent = before ? 'أول صلاة تدخل في الجو' : S.live ? 'الصلاة القادمة في الطائرة' : 'معاينة · الصلاة القادمة'; $('tvNn').textContent = nextPrayer.n; $('tvNc').textContent = clock(nextPrayer.t - t);
      $('tvNs').innerHTML = `تدخل وأنت فوق <b>${tvEsc(placeName(m.ip(nextPrayer.f)))}</b> · والقبلة وقتها <b>${side(qiblaAt(m, nextPrayer.f).rel)}</b>`;
      $('tvNr').innerHTML = row(cell('بتوقيت ' + tvEsc(trip.fromCity), fmt(nextPrayer.t, trip.fromTz)), cell('بتوقيت ' + tvEsc(trip.toCity), fmt(nextPrayer.t, trip.toTz)), cell('حين تدخل', AR(Math.round(nextPrayer.f * 100)) + '٪ من الرحلة'))
    } else {
      $('tvNk').textContent = 'بقية رحلتك'; $('tvNn').textContent = 'لا صلاة أخرى في الجو'; $('tvNc').innerHTML = '';
      $('tvNs').innerHTML = `تصل <b>${tvEsc(trip.toCity)}</b> الساعة ${fmt(trip.arr, trip.toTz)} بتوقيتها، فصلِّ ما يدخل بعدها على مواقيتها`; $('tvNr').innerHTML = ''
    }
  }
  function miniQibla(rel) { return `<circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="1 4"/><g transform="translate(32 32)" style="color:var(--ink2)"><g transform="translate(-11 -11) scale(.92)" fill="currentColor">${PLANE}</g><g transform="rotate(${rel.toFixed(1)})"><path d="M0 -12V-21" stroke="var(--qib)" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 3"/><g transform="rotate(${(-rel).toFixed(1)} 0 -27)"><rect x="-6" y="-33" width="12" height="12" rx="2" fill="#17130e"/><path d="M-6 -29h12" stroke="#e9c776" stroke-width="2"/></g></g></g>` }
  window.travelForget = function () { if (!confirm('حذف هذه الرحلة من جهازك؟')) return; try { localStorage.removeItem(TRIP_KEY) } catch (e) { } travelHome() };

  /* ---------- القبلة داخل الطائرة ---------- */
  window.travelQibla = async function () {
    try { await loadData() } catch (e) { return }
    const trip = readTrip(), m = trip && flightModel(trip); if (!m) { travelHome(); return }
    enterSection('travel', 'n-more'); S.page = 'qibla'; S.qShown = null; S.sheet = null;
    app.innerHTML = heading('القبلة في الطائرة', '<span id="tvQsub">حسب مسار الرحلة</span>', 'travelBack()') + `<div class="tv"><section class="tv-qcard" style="--i:1">
      <div class="tv-qdial"><svg id="tvQd" viewBox="-150 -150 300 300" role="img" aria-label="اتجاه القبلة من مقدمة الطائرة"></svg><div class="tv-qplane">${solidPlane()}</div></div>
      <h2 id="tvQh"></h2><p>القبلة <b id="tvQa"></b> من مقدمة الطائرة · الدقة <b id="tvQc"></b></p>
      <div class="tv-seg" id="tvSeg"><i></i><button class="on" id="tvE">${I('route')}تقديري من المسار</button><button id="tvG">${I('gps')}دقيق بالـGPS</button></div>
      <div class="tv-sat" id="tvSat"><i></i><span id="tvSatT"></span></div>
      <div class="tv-note" id="tvNote"></div></section></div>`;
    const setMode = mode => { S.qMode = mode; $('tvSeg').classList.toggle('gps', mode === 'gps'); $('tvG').classList.toggle('on', mode === 'gps'); $('tvE').classList.toggle('on', mode !== 'gps'); if (mode === 'gps') startGps(); else stopGps() };
    $('tvE').onclick = () => setMode('route'); $('tvG').onclick = () => setMode('gps'); setMode(S.qMode);
    const nowF = () => Math.min(1, Math.max(0, (Date.now() - trip.dep) / m.dur));
    let last = 0;
    loop(() => {
      radarPoll(trip, m, travelQibla);
      if (S.live) S.f = radarFresh() ? S.radar.f : nowF();
      const gpsOk = S.qMode === 'gps' && S.gps && Date.now() - (S.gps.at || (S.gps.at = Date.now())) < 15000, rd = !gpsOk && S.live && radarFresh(), q = qiblaAt(m, S.f, gpsOk ? S.gps : rd ? { lat: S.radar.p[1], lon: S.radar.p[0], course: S.radar.track, speed: (S.radar.gs || 0) * .514 } : null);
      const acc = gpsOk ? (S.gps.course != null && S.gps.speed > 40 ? 3 : 8) : rd ? 5 : 12; S.qShown = S.qShown == null ? q.rel : S.qShown + ((q.rel - S.qShown + 540) % 360 - 180) * .08; const r = S.qShown;
      $('tvQd').innerHTML = qDial(r, acc);
      if (performance.now() - last < 250) return; last = performance.now();
      $('tvQh').textContent = 'القبلة ' + side(r); $('tvQa').textContent = AR(Math.round(((r % 360) + 360) % 360)) + '°'; $('tvQc').textContent = '±' + AR(acc) + '°';
      const g = S.gpsState, sat = $('tvSat');
      $('tvQsub').textContent = gpsOk ? 'موقعك الحقيقي من GPS' : rd ? 'من موقع الطائرة في الرادار الآن' : 'حسب مسار الرحلة';
      sat.classList.toggle('on', S.qMode === 'gps'); sat.classList.toggle('warn', S.qMode === 'gps' && !gpsOk);
      $('tvSatT').textContent = gpsOk ? `GPS يعمل · اتجاه الطائرة ${AR(Math.round(q.h))}°${S.gps.acc > 0 ? ' · دقة الموقع ' + AR(Math.round(S.gps.acc)) + ' م' : ''}` : g === 'unsupported' ? 'GPS غير متاح في هذه النسخة، نستخدم المسار' : g === 'denied' ? 'لم يُسمح بالموقع الدقيق، نستخدم المسار' : g === 'off' ? 'فعّل الموقع (GPS) من إعدادات الجهاز' : 'يبحث عن الأقمار… قرّب الهاتف من النافذة';
      $('tvNote').innerHTML = gpsOk ? 'يعمل GPS في وضع الطيران دون شبكة، فنأخذ <b>موقعك واتجاه الطائرة الفعلي</b>،<br>فتكون القبلة أدق.' : 'نحسب القبلة من موقع الطائرة التقديري واتجاه سيرها، فيكفي أن تعرف <b>أين مقدمة الطائرة</b>.<br>للدقة الأعلى فعّل GPS وضع الهاتف قرب النافذة.'
    })
  };
  function qDial(r, acc) {
    let t = ''; for (let a = 0; a < 360; a += 10) t += `<line y1="${a % 90 ? -131 : -136}" y2="-124" transform="rotate(${a})" stroke="var(--gold)" stroke-opacity="${a % 90 ? .25 : .6}" stroke-width="${a % 90 ? 1 : 2}"/>`;
    const w = acc * R, x = Math.sin(w) * 118, y = -Math.cos(w) * 118, rr = r.toFixed(2), pulse = (19 + 3 * Math.sin(performance.now() / 320)).toFixed(2);
    return `<circle r="140" fill="none" stroke="var(--gold)" stroke-opacity=".25"/><circle r="118" fill="none" stroke="var(--gold)" stroke-opacity=".35" stroke-dasharray="3 5"/>${t}
      <text y="-100" text-anchor="middle" class="tv-dl">المقدمة</text><text y="108" text-anchor="middle" class="tv-dl">الذيل</text><text x="96" y="4" text-anchor="middle" class="tv-dl">يمين</text><text x="-96" y="4" text-anchor="middle" class="tv-dl">يسار</text>
      <g transform="rotate(${rr})"><path d="M0 0L${(-x).toFixed(2)} ${y.toFixed(2)}A118 118 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}Z" fill="var(--gold)" fill-opacity=".14"/><path d="M0 -46V-104" stroke="var(--gold)" stroke-width="4" stroke-linecap="round"/><path d="M-9 -100L0 -117L9 -100Z" fill="var(--gold)"/>
      <circle cy="-140" r="${pulse}" fill="none" stroke="var(--gold)" stroke-opacity=".35"/><circle cy="-140" r="16" fill="var(--paper)" stroke="var(--gold)" stroke-width="1.5"/><g transform="rotate(${-rr} 0 -140)"><path d="M-7 -146 0 -149l7 3v10l-7 3-7-3z" fill="#17130e"/><path d="M-7 -143l7 3 7-3" fill="none" stroke="#e9c776" stroke-width="1.8"/></g></g>`
  }
  // للاختبار والفحص
  window.travelDebug = { flightModel: t => (DATA ? flightModel(t) : null), loadData, parseFlight: v => DATA && parseFlight(v), zoned, sunAlt, placeName: p => placeName(p) };
})();
