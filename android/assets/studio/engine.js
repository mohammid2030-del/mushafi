'use strict';
/* استديو مصحفي — the picture maker. One description of a film ("spec") is drawn by three painters that share the same
   formulas: this one (WebGL: the preview and still pictures), StudioExport.java (Android) and StudioExport.swift (iPhone).
   A change to a formula here must be made in the other two. The verse is always the app's own text and font, each word
   drawn whole by the browser, so no painter ever shapes Arabic itself. Nothing leaves the phone. */
window.StudioEngine = (() => {
  const LEAD = .7, TAIL = 1.45, CROSS = 1.1, MAX = 150;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x);
  // One token per word; a waqf mark written on its own stays with the word before it.
  const words = t => { const o = []; for (const w of t.trim().split(/\s+/)) if (o.length && !/[\u0621-\u064A\u0671]/.test(w)) o[o.length - 1] += ' ' + w; else o.push(w); return o };
  const FORMATS = { tall: [1080, 1920], post: [1080, 1350], square: [1080, 1080], wide: [1920, 1080] };
  const COLORS = { white: '#ffffff', gold: '#f7dfa6', cream: '#fff3dc', sky: '#d9e9ff', rose: '#ffe1d6' };

  /* ---------- words → pages → lines ---------- */
  // A long verse is shown in turns, never cut: every word of it is shown, breaking after a waqf mark where there is one.
  function pages(list, max) {
    if (list.length <= max) return [[0, list.length]];
    const n = Math.ceil(list.length / Math.round(max * .8)), out = []; let from = 0;
    for (let i = 1; i <= n; i++) {
      let to = i === n ? list.length : Math.round(i * list.length / n);
      if (i < n) for (let d = 0; d < 5; d++) { const j = [to + d, to - d].find(x => x > from + 2 && x < list.length - 2 && /[ۖۗۚۛۘ]/.test(list[x - 1])); if (j) { to = j; break } }
      out.push([from, to]); from = to;
    }
    return out;
  }
  const mc = document.createElement('canvas').getContext('2d');
  function lines(ws, fs, max) {
    mc.font = fs + 'px Quran'; const sp = fs * .3, w = ws.map(x => mc.measureText(x).width);
    const wrap = m => { const o = [[]]; let x = 0; w.forEach((a, i) => { if (o[o.length - 1].length && x + sp + a > m) { o.push([]); x = 0 } x += (x ? sp : 0) + a; o[o.length - 1].push(i) }); return o };
    let l = wrap(max); if (Math.max(...w) > max) return null;
    if (l.length > 1) { let a = max * .4, b = max; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (Math.max(...w) <= m && wrap(m).length === l.length) b = m; else a = m } l = wrap(b) }   // even lines
    return l.map(ix => ({ ix, w: ix.reduce((s, i) => s + w[i], 0) + sp * (ix.length - 1), sp, ws: w }));
  }
  function wordPicture(text, fs, color, font) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = font || fs + 'px Quran';
    const m = g.measureText(text), pad = Math.ceil(fs * .32), up = Math.ceil(Math.max(m.actualBoundingBoxAscent, fs * .7)) + pad, down = Math.ceil(Math.max(m.actualBoundingBoxDescent, fs * .3)) + pad;
    const left = Math.ceil(Math.max(0, m.actualBoundingBoxLeft)), ink = Math.ceil(Math.max(m.width, m.actualBoundingBoxRight));
    c.width = left + ink + pad * 2; c.height = up + down; g.font = font || fs + 'px Quran'; g.direction = 'rtl'; g.textAlign = 'left'; g.fillStyle = color;
    for (const [b, a] of [[fs * .3, .4], [fs * .1, .62]]) { g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = b; g.shadowOffsetY = fs * .03; g.fillText(text, left + pad, up) }
    return { c, dx: -left - pad, dy: -up };
  }
  let mark = null;
  const markImage = () => mark || (mark = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'images/mushafi-mark-gold.png' }));

  const spoken = (v, n, t0) => i => v.starts && v.starts.length === n ? t0 + v.starts[i] : t0 + i / n * v.len;
  /** Which scene stands behind which words: every verse has what it speaks of (studio/mix.js). d.cast: what was chosen for each before. → [{t0, sees, key, id}] */
  function plan(d, verses) {
    if (!d.each || d.kind === 'image' || !window.StudioMix) return []; const wide = d.fmt === 'wide', beats = []; let t = LEAD;
    for (const v of verses) { const all = words(v.text), at = spoken(v, all.length, t), t1 = t + v.len, pg = pages(all, wide ? 24 : 20); pg.forEach(([a, b], i) => beats.push({ key: v.key, words: all.slice(a, b), from: a, all, t0: i ? at(a) : t, t1: i < pg.length - 1 ? at(b) : t1, at })); t = t1 }
    const list = StudioMix.cuts(beats), [c, a] = verses[0].key.split(':').map(Number), ids = StudioMix.cast(list, StudioMix.about(c, a), d.cast); return list.map((x, i) => ({ ...x, id: ids[i] }));
  }

  /** design → spec. verses: [{key, text, ref, len (seconds of its recording), starts (seconds of each word, or null)}] */
  async function build(d, verses, opt = {}) {
    await Promise.all([document.fonts.load('40px Quran'), document.fonts.load('500 40px AppArabic'), document.fonts.load('40px StudioAmiri', 'مصحفي')]);
    const [w0, h0] = FORMATS[d.fmt] || FORMATS.tall, k = opt.scale || 1, W = Math.round(w0 * k / 2) * 2, H = Math.round(h0 * k / 2) * 2, S = Math.min(W, H) / 1080;
    const still = d.kind === 'image', quads = [], audio = [], scenes = []; let t = LEAD, y0 = H, y1 = 0;
    const wide = W > H, maxW = W * (wide ? .74 : .84), maxH = H * (wide ? .56 : d.fmt === 'tall' ? .44 : .56), color = COLORS[d.color] || COLORS.white;
    const texts = still ? [{ ...verses[0], text: verses.map(v => v.text).join(' '), all: verses }] : verses;
    const list = still ? [] : plan(d, verses), many = list.length > 1, find = id => STUDIO_SCENES.find(z => z.id === id) || STUDIO_SCENES[0], ids = list.length ? list.map(x => x.id) : [d.scenes && d.scenes[0] || 'stars'];
    // where the verse stands by itself: over the quiet part of each scene, found beforehand for every shape (scenes.js, p)
    const calm = x => (x.p || {})[d.fmt] || (wide ? .42 : .44), here = () => find(scenes[scenes.length - 1].id);
    if (list.length) list.forEach((x, i) => scenes.push({ id: x.id, key: x.key, sees: x.sees, t0: x.t0, t1: list[i + 1]?.t0, y0: H, y1: 0 })); else scenes.push({ id: ids[0], t0: LEAD, y0: H, y1: 0 });
    const during = (a, b) => scenes.filter((x, i) => x.t0 < b - .01 && (i === scenes.length - 1 || scenes[i + 1].t0 > a + .01));
    texts.forEach((v, vi) => {
      const t0 = t, t1 = t + v.len, ws = [];
      if (still && v.all.length > 1) v.all.forEach(x => { ws.push(...words(x.text)); ws[ws.length - 1] += '\u00a0' + '﴿' + x.no + '﴾' }); else ws.push(...words(v.text));
      const pg = still ? [[0, ws.length]] : pages(ws, wide ? 24 : 20);
      pg.forEach(([a, b], pi) => {
        const on = spoken(v, ws.length, t0), showing = still ? scenes : during(pi ? on(a) : t0, pi < pg.length - 1 ? on(b) : t1);
        const part = ws.slice(a, b); let fs = (d.fmt === 'tall' ? 106 : 98) * S * (d.size || 1), ls;
        for (; fs > 20 * S; fs *= .95) { ls = lines(part, fs, maxW); if (ls && ls.length * fs * 1.9 <= maxH) break }
        // the verse stands where the person dragged it (0–1 of the height), always whole and clear of the edges and the logo
        const lh = fs * 1.9, box = ls.length * lh, room = (d.fmt === 'tall' ? .715 : .85) * H - box / 2 - (d.ref !== false ? 62 * S : 12 * S);
        const mid = Math.max(H * .06 + box / 2, Math.min(room, H * (d.pos === 'auto' ? showing.reduce((n, x) => n + calm(find(x.id)), 0) / showing.length : +d.pos || { top: wide ? .4 : .33, mid: .46, low: wide ? .56 : .6 }[d.pos] || .46)));
        for (const sc of showing) { sc.y0 = Math.min(sc.y0, mid - box / 2); sc.y1 = Math.max(sc.y1, mid + box / 2 + (d.ref !== false ? 60 * S : 0)); y0 = Math.min(y0, sc.y0); y1 = Math.max(y1, sc.y1) }
        const at = i => v.starts && v.starts.length === ws.length ? on(a + i) : on(a), page0 = pi ? on(a) : t0;
        const pageEnd = pi < pg.length - 1 ? on(b) - .06 : vi === texts.length - 1 ? t1 + .55 : t1 - .02;
        ls.forEach((l, li) => {
          let x = W / 2 + l.w / 2; const y = mid - box / 2 + lh * (li + .64);
          for (const i of l.ix) {
            x -= l.ws[i]; const p = wordPicture(part[i], fs, color), word = d.style === 'word';
            quads.push({ c: p.c, x: x + p.dx, y: y + p.dy, w: p.c.width, h: p.c.height, in: still ? -9 : word ? at(i) - .1 : page0 - .05, fi: word ? .5 : .9, out: still ? 999 : pageEnd - .42, fo: .42, rise: still || d.style === 'ayah' ? 0 : 16 * S * (word ? 1 : 1.8), blur: still || d.style === 'rise' ? 0 : 9 * S, a: 1 });
            x -= l.sp;
          }
        });
        if (d.ref !== false) { const p = wordPicture(still && v.all.length > 1 ? v.refAll : v.ref, 34 * S, '#f3dfb0', `500 ${34 * S}px AppArabic`); quads.push({ c: p.c, x: W / 2 - p.c.width / 2, y: mid + box / 2 + 14 * S, w: p.c.width, h: p.c.height, in: still ? -9 : page0 + (pi ? -.3 : .15), fi: pi ? .3 : .8, out: still ? 999 : pageEnd - .42, fo: .42, rise: 0, blur: 0, a: .95 }) }
      });
      audio.push({ url: v.url, at: t0, len: v.len }); t = t1;
    });
    const dur = still ? 1 : t + TAIL;
    // the logo, small and slightly see-through, with the app's name under it in Amiri, on a soft shade; lower or aside where a scene asks (l: height, or [height, side]), clear of the Kaaba and the domes
    { const im = await markImage(), c = document.createElement('canvas'), w = 84 * S, h = w * im.height / im.width, p = 70 * S, f = 34 * S, nw = 100 * S, own = (still ? [ids[0]] : scenes.map(x => x.id)).map(id => [].concat((find(id).l || {})[d.fmt] || [])), low = Math.max(d.fmt === 'tall' ? .735 : .845, ...own.map(o => o[0] || 0)), side = (own.find(o => o[1]) || [0, .5])[1]; c.width = Math.max(w, nw) + 2 * p; c.height = h + f * 1.25 + 2 * p; const g = c.getContext('2d'), R = c.width / 2, sh = g.createRadialGradient(0, 0, 0, 0, 0, R); sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(.45, 'rgba(0,0,0,.36)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(R, c.height / 2); g.scale(1, c.height / c.width); g.fillStyle = sh; g.fillRect(-R, -R, 2 * R, 2 * R); g.restore(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10 * S; g.shadowOffsetY = S; g.drawImage(im, (c.width - w) / 2, p, w, h); g.font = f + 'px StudioAmiri'; g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#f3dfb0'; g.fillText('مصحفي', c.width / 2, p + h + f * .82); quads.push({ c, x: W * side - c.width / 2, y: H * low - p, w: c.width, h: c.height, in: still ? -9 : .1, fi: .6, out: still ? 999 : dur - .8, fo: .8, rise: 0, blur: 0, a: .72, fix: 1 }) }
    scenes[scenes.length - 1].t1 = dur;
    const mid = s => (s.y0 + s.y1) / 2 / H, tall = s => clamp((s.y1 - s.y0) / H * .78 + .12, .26, .7);
    for (const s of scenes) { const x = find(s.id), film = !still && x.film; Object.assign(s, { src: 'studio/' + x.id + '.jpg', film: film ? 'studio/v/' + x.id + (wide ? '-w' : '') + '.mp4' : '', len: film || 0, x: film ? .5 : x.x, y: film ? .5 : x.y, m0: x.m ? x.m[0] : 0, m1: x.m ? x.m[1] : 1, flow: still || film || !x.m ? 0 : x.m[2], dim: x.d || 0, px: film ? 0 : x.px || 0, py: film ? 0 : x.py || 0, cy: mid(s), ch: tall(s) }); delete s.y0; delete s.y1 }
    const rate = Math.round(Math.min(4e7, W * H * 6) * (dur > 62 ? .65 : 1));
    return { v: 2, W, H, fps: 30, rate, dur, still, shade: .2 + .29 * clamp(d.shade ?? 1, 0, 2), cy: (y0 + y1) / 2 / H, ch: clamp((y1 - y0) / H * .78 + .12, .26, .7), dust: still ? 0 : 1, cross: CROSS, scenes, quads, audio };
  }

  /* ---------- WebGL painter ---------- */
  const VS = 'attribute vec2 p;varying vec2 v;uniform vec4 r;void main(){v=p;vec2 q=r.xy+p*r.zw;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}';
  const BG = `precision highp float;varying vec2 v;uniform sampler2D A,B;uniform vec4 ca,cb;uniform vec3 ma,mb;uniform float t,mx,fade,asp,shade,cy,ch,dust;
vec3 sky(sampler2D s,vec4 cr,vec3 m){vec2 u=cr.xy+(v-.5)*cr.zw;vec3 o=texture2D(s,u).rgb;if(m.z==0.)return o;float k=1.-smoothstep(m.x,m.y,u.y);float a=fract(t*.11),b=fract(t*.11+.5);vec2 f=vec2(m.z,m.z*.16);vec3 x=texture2D(s,u-f*k*(a-.5)).rgb,y=texture2D(s,u-f*k*(b-.5)).rgb;return mix(o,mix(x,y,abs(a-.5)*2.),smoothstep(0.,.25,k));}
float h(vec2 p){p=fract(p*vec2(.1031,.1030)+.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
void main(){vec3 c=mix(sky(A,ca,ma),sky(B,cb,mb),mx);vec2 q=vec2(v.x*asp,v.y);float d=0.;
for(int i=0;i<3;i++){float fi=float(i);vec2 g=q*(5.+fi*4.)+vec2(t*.10*(fi+1.),t*(.16+.05*fi))+40.;vec2 id=floor(g);vec2 o=vec2(h(id),h(id+7.))*.7+.15;float r=.02+.03*h(id+3.);d+=(1.-smoothstep(0.,r,length(fract(g)-o)))*step(.72,h(id+11.))*(.5+.5*sin(t*1.3+h(id)*6.3));}
c+=vec3(1.,.88,.62)*d*.34*dust;vec2 e=(v-vec2(.5,cy))/vec2(.75,ch);float s=exp(-dot(e,e)*1.6)*shade+(1.-smoothstep(0.,.24,v.y))*.3*(.5+shade)+smoothstep(.7,1.,v.y)*.42*(.5+shade);
c*=1.-min(.86,s);c*=mix(1.,.74,smoothstep(.35,1.05,length((v-.5)*vec2(1.,.9))));gl_FragColor=vec4(c*fade,1.);}`;
  const QD = `precision highp float;varying vec2 v;uniform sampler2D A;uniform vec2 b;uniform float a;
void main(){vec4 c=texture2D(A,v);if(b.x>0.){c*=.2;for(int i=0;i<8;i++){float g=float(i)*.7854;vec2 o=vec2(cos(g),sin(g))*b;c+=texture2D(A,v+o)*.06+texture2D(A,v+o*.5)*.04;}}gl_FragColor=c*a;}`;
  const blobs = new Map();
  /** A film of the library as one address the page can play from any second. */
  Painter.whole = f => { if (!blobs.has(f)) { blobs.set(f, fetch(f).then(r => { if (!r.ok) throw Error('film'); return r.blob() }).then(b => URL.createObjectURL(b)).catch(e => { blobs.delete(f); throw e })); if (blobs.size > 14) { const [k, u] = blobs.entries().next().value; blobs.delete(k); setTimeout(() => u.then(x => URL.revokeObjectURL(x)).catch(() => {}), 60000) } } return blobs.get(f) };
  function Painter(canvas) {
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false }); if (!gl) throw Error('webgl');
    const mk = (f) => { const p = gl.createProgram(); for (const [ty, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o) || 'shader'); gl.attachShader(p, o) } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); const u = {}; return { p, u: n => u[n] || (u[n] = gl.getUniformLocation(p, n)) } };
    const bg = mk(BG), qd = mk(QD), buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const pics = new Map(); let spec = null, qt = [], turn = 0;
    // a filmed scene: its still picture is drawn until the film itself can be, and whenever it cannot
    const films = new Map(), whole = Painter.whole, api = {};
    function film(f) { let m = films.get(f); if (m) return m; films.set(f, m = { v: document.createElement('video'), t: null, ok: false }); const v = m.v; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.oncanplay = () => { m.ok = true; api.wake?.() }; v.onseeked = () => api.wake?.(); whole(f).then(u => { if (films.get(f) === m) v.src = u }).catch(() => {}); return m }
    const drop = (f, m) => { m.v.pause(); m.v.removeAttribute('src'); m.v.load(); if (m.t) gl.deleteTexture(m.t); films.delete(f) };
    function filmed(c, t, run) {
      if (!c.film || spec.still) return null; const m = film(c.film), v = m.v; if (!m.ok || v.readyState < 2) return null; const want = Math.max(0, t - c.t0 + 1) % c.len;
      if (run && v.paused) { if (Math.abs(v.currentTime - want) > .4) v.currentTime = want; v.play().catch(() => {}) } else if (!run) { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - want) > .3 && !v.seeking) v.currentTime = want }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if (!m.t) { try { m.t = tex(v) } catch (e) { return null } } else { gl.bindTexture(gl.TEXTURE_2D, m.t); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v) } catch (e) { return null } } return { t: m.t, w: v.videoWidth, h: v.videoHeight };
    }
    const tex = src => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x };
    /** False: a newer set() was asked for meanwhile, and this one changed nothing. */
    async function set(s) {
      const my = ++turn;
      gl.activeTexture(gl.TEXTURE0);
      const open = f => { const i = new Image(); i.src = f; return i.decode().then(() => i) }, near = new Map(); for (const c of s.scenes) if (!pics.has(c.src) && !near.has(c.src)) { const g = open(c.src).catch(() => open(c.src.replace('studio/', 'studio/m/').replace('.jpg', '.webp'))); g.catch(() => {}); near.set(c.src, g) }
      for (const c of s.scenes) if (!pics.has(c.src)) { let i = await near.get(c.src); if (my !== turn) return false; const small = 1500 / Math.min(i.naturalWidth, i.naturalHeight); if (Math.min(s.W, s.H) < 800 && small < 1) { const k = document.createElement('canvas'); k.width = i.naturalWidth * small; k.height = i.naturalHeight * small; k.getContext('2d').drawImage(i, 0, 0, k.width, k.height); i = k } if (!pics.has(c.src)) { gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); pics.set(c.src, { t: tex(i), w: i.naturalWidth || i.width, h: i.naturalHeight || i.height }) } }
      const keep = new Set(s.scenes.map(c => c.src)), roll = new Set(s.scenes.map(c => c.film)); for (const [f, m] of films) if (!roll.has(f)) drop(f, m); for (const [k, p] of pics) if (!keep.has(k)) { gl.deleteTexture(p.t); pics.delete(k) }
      qt.forEach(x => gl.deleteTexture(x)); gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); qt = s.quads.map(q => tex(q.c));
      canvas.width = s.W; canvas.height = s.H; spec = s; return true;
    }
    function crop(c, p, pic) { if (c.film) p *= .3; const ia = pic.w / pic.h, oa = spec.W / spec.H; let w = 1, h = 1; if (ia > oa) w = oa / ia; else h = ia / oa; const z = 1.04 + .1 * p; w /= z; h /= z; return [clamp(c.x + c.px * (p - .5), w / 2, 1 - w / 2), clamp(c.y + c.py * (p - .5), h / 2, 1 - h / 2), w, h] }
    /** run: the film plays, so filmed scenes play too. live: {dy, z} moves and enlarges the verse under the finger (preview only), before the spec is built again. */
    function draw(t, live, run) {
      if (!spec) return; const dy = live?.dy || 0, z = live?.z || 1, my = spec.cy * spec.H; const s = spec, C = s.scenes, X = s.cross; let i = C.findIndex(c => t < c.t1); if (i < 0) i = C.length - 1;
      const A = C[i], n = C[i + 1], b = C[i - 1]; let B = A, mx = 0;
      if (n && t > A.t1 - X / 2) { B = n; mx = ease(clamp((t - A.t1 + X / 2) / X)) } else if (b && t < A.t0 + X / 2) { B = b; mx = 1 - ease(clamp((t - A.t0 + X / 2) / X)) }
      gl.viewport(0, 0, s.W, s.H); gl.disable(gl.BLEND); gl.useProgram(bg.p); const u = bg.u; gl.uniform4f(u('r'), 0, 0, 1, 1);
      if (run !== undefined) { for (const [f, m] of films) if (f !== A.film && f !== B.film && !m.v.paused) m.v.pause(); if (n && n.film && !s.still && t > A.t1 - 4) film(n.film) }   // the next film is opened a little before its turn
      const put = (c, k, un) => { gl.activeTexture(un); const pic = filmed(c, t, run) || pics.get(c.src); gl.bindTexture(gl.TEXTURE_2D, pic.t); gl.uniform4f(u('c' + k), ...crop(c, s.still ? .3 : clamp((t - c.t0 + 1.2) / (c.t1 - c.t0 + 2.6)), pic)); gl.uniform3f(u('m' + k), c.m0, c.m1, c.flow) };
      put(A, 'a', gl.TEXTURE0); put(B, 'b', gl.TEXTURE1); gl.uniform1i(u('A'), 0); gl.uniform1i(u('B'), 1);
      const fade = s.still ? 1 : ease(clamp(t / .6)) * ease(clamp((s.dur - t) / .8));
      for (const [k, v] of [['t', t], ['mx', mx], ['fade', fade], ['asp', s.W / s.H], ['shade', s.shade + A.dim * (1 - mx) + B.dim * mx], ['cy', A.cy * (1 - mx) + B.cy * mx + dy / s.H], ['ch', A.ch * (1 - mx) + B.ch * mx], ['dust', s.dust]]) gl.uniform1f(u(k), v);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(qd.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(qd.u('A'), 0);
      s.quads.forEach((q, j) => { const p = ease(clamp((t - q.in) / q.fi)), a = p * ease(clamp((q.out + q.fo - t) / q.fo)) * q.a; if (a <= .002) return; const r = q.blur * (1 - p); gl.bindTexture(gl.TEXTURE_2D, qt[j]); const k = q.fix ? 1 : z, x = q.fix ? q.x : s.W / 2 + (q.x - s.W / 2) * k, y = q.fix ? q.y : my + (q.y - my) * k + dy; gl.uniform4f(qd.u('r'), x / s.W, (y + q.rise * (1 - p)) / s.H, q.w * k / s.W, q.h * k / s.H); gl.uniform2f(qd.u('b'), r / q.w, r / q.h); gl.uniform1f(qd.u('a'), a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) });
    }
    return Object.assign(api, { set, draw, playing: () => [...films.values()].filter(m => m.ok && m.t && !m.v.paused).length, rest() { for (const m of films.values()) m.v.pause() }, free() { for (const [f, m] of [...films]) drop(f, m); try { gl.getExtension('WEBGL_lose_context')?.loseContext() } catch (e) {} } });
  }
  /** What the phone's own painter receives: the same spec, each word as a picture. */
  const portable = s => ({ ...s, shaders: { vs: VS, bg: BG, qd: QD }, quads: s.quads.map(({ c, ...q }) => ({ ...q, png: c.toDataURL('image/png').split(',')[1] })) });
  return { build, Painter, portable, words, FORMATS, MAX, LEAD, TAIL, plan };
})();
