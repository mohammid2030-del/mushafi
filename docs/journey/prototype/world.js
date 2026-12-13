// Mushafi Journey — prototype environments: the memorization mosque and the village. Lighting follows a sun
// position (sunrise → day → sunset → night); trees sway, water ripples, the fountain sprays, dust drifts in light.
import * as THREE from 'three';

const SAND = 0xd9c29a, GOLD = 0xc9a35c, TITANIUM = 0x2b2a2c;
function shadow(o) { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } }); return o }
function canvasTex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) } return t }

/* ---------- the memorization mosque ---------- */
export function makeMosque() {
  const g = new THREE.Group();
  // carpet in rows of prayer arches: sand, gold and deep titanium lines
  const carpet = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#8c6a45'; x.fillRect(0, 0, w, h);
    for (let c = 0; c < 4; c++) { const x0 = c * 128; x.fillStyle = '#a5804f'; x.fillRect(x0 + 6, 6, 116, 500); x.strokeStyle = '#e0c27e'; x.lineWidth = 3; x.beginPath(); x.moveTo(x0 + 14, 500); x.lineTo(x0 + 14, 120); x.quadraticCurveTo(x0 + 64, 20, x0 + 114, 120); x.lineTo(x0 + 114, 500); x.stroke(); x.strokeStyle = 'rgba(40,30,22,.5)'; x.lineWidth = 2; x.strokeRect(x0 + 3, 3, 122, 506); for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(230,200,140,.35)'; x.beginPath(); x.arc(x0 + 64, 200 + i * 50, 6, 0, 7); x.fill() } }
  }, [5, 3]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), new THREE.MeshStandardMaterial({ map: carpet, roughness: .95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  // back wall with three arched windows and the mihrab
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd8c7a6, roughness: .85 });
  const shape = new THREE.Shape(); shape.moveTo(-10, 0); shape.lineTo(10, 0); shape.lineTo(10, 7); shape.lineTo(-10, 7); shape.lineTo(-10, 0);
  const arch = (cx, w, h, y0) => { const p = new THREE.Path(); p.moveTo(cx - w / 2, y0); p.lineTo(cx - w / 2, y0 + h - w / 2); p.absarc(cx, y0 + h - w / 2, w / 2, Math.PI, 0, true); p.lineTo(cx + w / 2, y0); p.lineTo(cx - w / 2, y0); return p };
  for (const cx of [-5, 5]) shape.holes.push(arch(cx, 2, 3.6, 1.4));
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .5, bevelEnabled: false }), wallMat); wall.position.set(0, 0, -4.5); g.add(wall);
  // window glow (its colour follows the time of day) and mashrabiya lattice
  const sky = new THREE.MeshBasicMaterial({ color: 0xfff0d0 }), lattice = canvasTex(256, 512, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = '#3a2c1c'; x.lineWidth = 7; for (let i = -10; i < 20; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 256, 512); x.stroke(); x.beginPath(); x.moveTo(i * 32 + 256, 0); x.lineTo(i * 32, 512); x.stroke() } });
  for (const cx of [-5, 5]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.8), sky); s.position.set(cx, 3.2, -4.6); g.add(s); const l = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.7), new THREE.MeshBasicMaterial({ map: lattice, transparent: true, opacity: .85 })); l.position.set(cx, 3.2, -4.3); g.add(l) }
  // mihrab: deep niche with a gold arch
  const mihrab = new THREE.Group(); mihrab.position.set(0, 0, -4.0); g.add(mihrab);
  const nicheMat = new THREE.MeshStandardMaterial({ color: 0xcdb48a, roughness: .7, side: THREE.BackSide });
  const niche = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3.2, 32, 1, true, -Math.PI / 2, Math.PI), nicheMat); niche.position.y = 1.6; mihrab.add(niche);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 16, -Math.PI / 2, Math.PI, 0, Math.PI / 2), nicheMat); cap.position.y = 3.2; mihrab.add(cap);
  const goldM = new THREE.MeshStandardMaterial({ color: 0xd9b46a, metalness: .9, roughness: .25, emissive: 0x6b4c18, emissiveIntensity: .25 });
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.2, .07, 12, 48, Math.PI), goldM); trim.position.set(0, 3.2, .45); mihrab.add(trim);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, 3.2, 16), goldM); c.position.set(s * 1.2, 1.6, .45); mihrab.add(c) }
  // columns with gold rings, and arches between them
  const colM = new THREE.MeshStandardMaterial({ color: 0xefe4cf, roughness: .6 });
  for (const x of [-7.5, -3.6, 3.6, 7.5]) for (const z of [-2.8, 6.5]) { const c = new THREE.Group(); c.position.set(x, 0, z); const sh = new THREE.Mesh(new THREE.CylinderGeometry(.28, .34, 6, 24), colM); sh.position.y = 3; c.add(sh); for (const y of [.25, 5.75]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .3, 24), goldM); r.position.y = y; c.add(r) } g.add(c) }
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), wallMat); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 10, 3.5, 2); w.receiveShadow = true; g.add(w) }
  { const w = new THREE.Mesh(new THREE.PlaneGeometry(20, 7), wallMat); w.rotation.y = Math.PI; w.position.set(0, 3.5, 9); g.add(w) }
  // ceiling and a chandelier ring
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), new THREE.MeshStandardMaterial({ color: 0x3a3330, roughness: .9 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 7; g.add(ceil);
  const chand = new THREE.Group(); chand.position.set(0, 5.2, .5); g.add(chand); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, .05, 10, 64), goldM); ring.rotation.x = Math.PI / 2; chand.add(ring);
  const bulbs = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffcf80, emissiveIntensity: 2 })); b.position.set(Math.cos(a) * 1.3, -.08, Math.sin(a) * 1.3); chand.add(b); bulbs.push(b) }
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.8, 6), goldM); chain.position.y = .9; chand.add(chain);
  const lamp = new THREE.PointLight(0xffc77a, 18, 14, 1.6); lamp.position.set(0, 4.9, .5); g.add(lamp);
  // reading stands (rahl) with open mushaf pages
  function rahl(x, z, s, ry) {
    const r = new THREE.Group(); r.position.set(x, 0, z); r.rotation.y = ry; r.scale.setScalar(s);
    const wood = new THREE.MeshPhysicalMaterial({ color: 0x5b3a22, roughness: .45, clearcoat: .6 });
    for (const sgn of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.5, .02, .42), wood); p.position.set(0, .2, 0); p.rotation.set(sgn * .7, 0, 0); p.position.z = sgn * .07; r.add(p) }
    const page = new THREE.MeshStandardMaterial({ color: 0xf8f0dc, roughness: .9 });
    for (const sgn of [-1, 1]) { const pg = new THREE.Mesh(new THREE.BoxGeometry(.21, .006, .3), page); pg.position.set(sgn * .11, .34, -.03); pg.rotation.set(-.75, 0, sgn * .12); r.add(pg) }
    const cov = new THREE.Mesh(new THREE.BoxGeometry(.46, .012, .32), new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: .5 })); cov.position.set(0, .328, -.04); cov.rotation.x = -.75; r.add(cov);
    return shadow(r);
  }
  g.add(rahl(0, -.45, .75, 0), rahl(-.95, 1.25, .8, Math.PI + .5), rahl(.95, 1.25, .8, Math.PI - .5));
  // cushions
  const cushM = new THREE.MeshPhysicalMaterial({ color: 0xb48a54, roughness: .8, sheen: .8, sheenColor: new THREE.Color(0xffe8b8) });
  for (const [x, z, s] of [[0, -1.1, 1], [-1.2, 1.9, .8], [1.2, 1.9, .8]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.42 * s, .45 * s, .1, 32), cushM); c.position.set(x, .05, z); c.receiveShadow = c.castShadow = true; g.add(c) }
  // light shafts and dust
  const shaftMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { op: { value: .25 }, col: { value: new THREE.Color(0xffe2a8) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float op;uniform vec3 col;void main(){float a=smoothstep(0.,.25,v.x)*smoothstep(1.,.75,v.x)*pow(v.y,1.3);gl_FragColor=vec4(col,a*op);}' });
  const shafts = []; for (const cx of [-5, 5]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2, 7.5), shaftMat); s.position.set(cx * .78, 2.6, -1.6); s.rotation.set(-.6, 0, cx > 0 ? -.12 : .12); g.add(s); shafts.push(s) }
  const N = 260, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 12; pos[i * 3 + 1] = Math.random() * 5; pos[i * 3 + 2] = -4 + Math.random() * 6 }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = canvasTex(32, 32, (x) => { const r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,240,210,1)'); r.addColorStop(1, 'rgba(255,240,210,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32) });
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: .05, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .6 })); g.add(dust);
  shadow(wall); shadow(mihrab); g.children.forEach(c => { if (c.isGroup && c !== mihrab && c !== chand) shadow(c) });
  return {
    group: g, lamp, sky, shafts, shaftMat, bulbs,
    update(t, dt, sun) {
      const a = dg.attributes.position; for (let i = 0; i < N; i++) { a.array[i * 3 + 1] += Math.sin(t * .3 + i) * .0015 + .0007; a.array[i * 3] += Math.cos(t * .2 + i * .7) * .001; if (a.array[i * 3 + 1] > 5) a.array[i * 3 + 1] = 0 } a.needsUpdate = true;
      // the time of day: windows, shafts and the chandelier
      sky.color.copy(sun.skyColor); shaftMat.uniforms.op.value = .28 * sun.day; shaftMat.uniforms.col.value.copy(sun.sunColor);
      lamp.intensity = 10 + 22 * (1 - sun.day); for (const b of bulbs) b.material.emissiveIntensity = 1 + 2.5 * (1 - sun.day);
    }
  };
}

/* ---------- the village: mosque, review garden, library, family house, fountain ---------- */
export function makeVillage() {
  const g = new THREE.Group();
  const groundTex = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#d8bf93'; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${150 + Math.random() * 80},${120 + Math.random() * 60},${80 + Math.random() * 40},.12)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2) } }, [6, 6]);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const stone = new THREE.MeshStandardMaterial({ color: 0xeadcc0, roughness: .8 }), stone2 = new THREE.MeshStandardMaterial({ color: 0xd9c6a0, roughness: .85 });
  const goldM = new THREE.MeshStandardMaterial({ color: 0xd9b46a, metalness: .9, roughness: .25 }), titan = new THREE.MeshStandardMaterial({ color: TITANIUM, metalness: .6, roughness: .35 });
  const winM = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: 0xffb860, emissiveIntensity: 0 });
  // paths radiating from the fountain
  const pathM = new THREE.MeshStandardMaterial({ color: 0xc9ad7f, roughness: .95 });
  const zones = { mosque: [0, -9], garden: [9, 2], library: [-9, 2], home: [0, 10] };
  for (const k in zones) { const [x, z] = zones[k], len = Math.hypot(x, z), p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, len).rotateX(-Math.PI / 2), pathM); p.rotation.y = Math.atan2(x, z); p.position.set(x / 2, .01, z / 2); p.receiveShadow = true; g.add(p) }
  const wins = [];
  const box = (w, h, d, m, x, y, z, parent = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o };
  // mosque with dome and minaret
  const mq = new THREE.Group(); mq.position.set(...[zones.mosque[0], 0, zones.mosque[1]]); g.add(mq);
  box(6, 3, 5, stone, 0, 1.5, 0, mq); const dome = new THREE.Mesh(new THREE.SphereGeometry(2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), goldM); dome.position.y = 3; mq.add(dome); box(3, .5, 3, stone2, 0, 3.1, 0, mq).scale.set(1.3, 1, 1.3);
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(.25, .05, 8, 24, Math.PI * 1.5), goldM); crescent.position.set(0, 5.4, 0); mq.add(crescent);
  const mn = new THREE.Mesh(new THREE.CylinderGeometry(.45, .55, 8, 16), stone); mn.position.set(3.6, 4, -1.6); mq.add(mn); const bal = new THREE.Mesh(new THREE.CylinderGeometry(.75, .6, .3, 16), stone2); bal.position.set(3.6, 6.5, -1.6); mq.add(bal); const tip = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.4, 16), goldM); tip.position.set(3.6, 8.7, -1.6); mq.add(tip);
  for (const x of [-1.8, 0, 1.8]) { const w = box(.8, 1.4, .05, winM.clone(), x, 1.6, 2.53, mq); wins.push(w) }
  // library: columns and a flat roof with a gold band
  const lb = new THREE.Group(); lb.position.set(zones.library[0], 0, zones.library[1]); lb.rotation.y = Math.PI / 2; g.add(lb);
  box(5, 2.8, 3.5, stone2, 0, 1.4, 0, lb); box(5.6, .35, 4.1, stone, 0, 2.95, 0, lb); box(5.6, .12, 4.1, goldM, 0, 3.18, 0, lb);
  for (const x of [-2, -.7, .7, 2]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.18, .2, 2.8, 14), stone); c.position.set(x, 1.4, 2.0); lb.add(c) }
  for (const x of [-1.35, 0, 1.35]) wins.push(box(.7, 1.2, .05, winM.clone(), x, 1.4, 1.78, lb));
  // family house: two volumes, a wooden door
  const hm = new THREE.Group(); hm.position.set(zones.home[0], 0, zones.home[1]); hm.rotation.y = Math.PI; g.add(hm);
  box(4.5, 2.6, 3.5, stone, 0, 1.3, 0, hm); box(2.4, 1.6, 2.4, stone2, 1.2, 3.4, -.3, hm); box(.9, 1.7, .06, new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: .6 }), 0, .85, 1.78, hm);
  for (const x of [-1.5, 1.5]) wins.push(box(.7, .8, .05, winM.clone(), x, 1.6, 1.78, hm)); wins.push(box(.6, .6, .05, winM.clone(), 1.2, 3.5, .92, hm));
  // review garden: palms and round trees that sway, low hedges
  const trees = [];
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: .9 }), leafM = new THREE.MeshStandardMaterial({ color: 0x7d8a4a, roughness: .8 }), palmM = new THREE.MeshStandardMaterial({ color: 0x6f7d3e, roughness: .8, side: THREE.DoubleSide });
  function palm(x, z, h) { const t = new THREE.Group(); t.position.set(x, 0, z); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, h, 8), trunkM); tr.position.y = h / 2; t.add(tr); const top = new THREE.Group(); top.position.y = h; t.add(top); for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(.5, 2.2), palmM); f.position.set(0, 0, 0); f.geometry.translate(0, 1.1, 0); f.rotation.set(1.1, i / 9 * Math.PI * 2, 0, 'YXZ'); top.add(f) } g.add(t); trees.push({ o: top, ph: Math.random() * 6, amp: .06 }); return t }
  function tree(x, z, s) { const t = new THREE.Group(); t.position.set(x, 0, z); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.1 * s, .16 * s, 1.4 * s, 8), trunkM); tr.position.y = .7 * s; t.add(tr); const c = new THREE.Group(); c.position.y = 1.4 * s; t.add(c); for (const [a, b, r] of [[0, .5, .9], [.5, .2, .6], [-.5, .3, .65], [0, .9, .55]]) { const sp = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), leafM); sp.position.set(a * s, b * s, 0); c.add(sp) } g.add(t); trees.push({ o: c, ph: Math.random() * 6, amp: .04 }) }
  for (const [x, z] of [[7, -1], [11, 5], [12, -1.5], [7.5, 5.5]]) palm(x, z, 4 + Math.random());
  for (const [x, z, s] of [[9.5, 1.5, 1.2], [10.5, -3, .9], [6, 3, .8], [-6, -6, 1], [5, -7, 1.1], [-5, 8, .9], [5, 8, 1]]) tree(x, z, s);
  for (const [x, z] of [[-12, -2], [-11, 6], [3, -12], [-3, -12.5], [12, 9]]) palm(x, z, 4.5);
  // fountain: basin, rippling water, spray particles
  const fo = new THREE.Group(); g.add(fo);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, .6, 48, 1, true), stone); basin.position.y = .3; fo.add(basin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.25, .14, 10, 64), stone2); rim.rotation.x = Math.PI / 2; rim.position.y = .6; fo.add(rim);
  const waterG = new THREE.CircleGeometry(2.2, 64, 0, Math.PI * 2); waterG.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4, 48, 48).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x7ea7b5, roughness: .08, metalness: .1, transmission: 0, clearcoat: 1, transparent: true, opacity: .92 }));
  water.position.y = .5; fo.add(water); const wbase = water.geometry.attributes.position.array.slice();
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(.25, .4, 1.4, 16), stone); ped.position.y = .7; fo.add(ped); const bowl = new THREE.Mesh(new THREE.SphereGeometry(.7, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), goldM); bowl.position.y = 1.55; fo.add(bowl);
  const NP = 220, pp = new Float32Array(NP * 3), pv = new Float32Array(NP * 3); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const sprayDot = canvasTex(32, 32, (x) => { const r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(230,245,255,1)'); r.addColorStop(1, 'rgba(230,245,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32) });
  const spray = new THREE.Points(sg, new THREE.PointsMaterial({ size: .12, map: sprayDot, transparent: true, depthWrite: false, opacity: .85 })); fo.add(spray);
  const reset = i => { pp[i * 3] = 0; pp[i * 3 + 1] = 1.7; pp[i * 3 + 2] = 0; const a = Math.random() * 7, s = .6 + Math.random() * .5; pv[i * 3] = Math.cos(a) * s; pv[i * 3 + 1] = 2.2 + Math.random() * .8; pv[i * 3 + 2] = Math.sin(a) * s };
  for (let i = 0; i < NP; i++) { reset(i); const k = Math.random() * 1.2; pp[i * 3] += pv[i * 3] * k; pp[i * 3 + 1] += pv[i * 3 + 1] * k - 4.9 * k * k; pp[i * 3 + 2] += pv[i * 3 + 2] * k }
  // lanterns along the paths that light at night
  const lanterns = [];
  for (const k in zones) { const [x, z] = zones[k]; for (const f of [.35, .65]) for (const s of [-1, 1]) { const nx = -z / Math.hypot(x, z), nz = x / Math.hypot(x, z); const L = new THREE.Group(); L.position.set(x * f + nx * s * 1.3, 0, z * f + nz * s * 1.3); const post = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, 1.5, 6), titan); post.position.y = .75; L.add(post); const b = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffb860, emissiveIntensity: 0 })); b.position.y = 1.6; L.add(b); g.add(L); lanterns.push(b) } }
  shadow(g); ground.castShadow = false; water.castShadow = false;
  return {
    group: g, zones,
    update(t, dt, sun) {
      for (const tr of trees) { tr.o.rotation.z = Math.sin(t * 1.1 + tr.ph) * tr.amp; tr.o.rotation.x = Math.cos(t * .8 + tr.ph) * tr.amp * .6 }
      const a = water.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const x = wbase[i], z = wbase[i + 2], r = Math.hypot(x, z); a[i + 1] = r > 2.2 ? -1 : Math.sin(r * 6 - t * 3) * .025 * Math.max(0, 1 - r / 2.3) } water.geometry.attributes.position.needsUpdate = true; water.geometry.computeVertexNormals();
      for (let i = 0; i < NP; i++) { pv[i * 3 + 1] -= 9.8 * dt; pp[i * 3] += pv[i * 3] * dt; pp[i * 3 + 1] += pv[i * 3 + 1] * dt; pp[i * 3 + 2] += pv[i * 3 + 2] * dt; if (pp[i * 3 + 1] < .5) reset(i) } sg.attributes.position.needsUpdate = true;
      const night = 1 - sun.day; for (const w of wins) w.material.emissiveIntensity = night * 2.2; for (const l of lanterns) l.material.emissiveIntensity = night * 3;
    }
  };
}

/* ---------- sky and sun: sunrise → day → sunset → night ---------- */
export function makeSky(scene) {
  const uni = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, stars: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: uni,
    vertexShader: 'varying vec3 vp;void main(){vp=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vp;uniform vec3 top,bot,sunDir,sunCol;uniform float stars;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
      void main(){float y=max(vp.y,0.);vec3 c=mix(bot,top,pow(y,.55));float s=max(dot(vp,normalize(sunDir)),0.);c+=sunCol*(pow(s,600.)*4.+pow(s,8.)*.35);
      vec3 q=floor(vp*220.);float st=step(.9965,h(q))*stars*smoothstep(.05,.3,vp.y);c+=vec3(st);gl_FragColor=vec4(c,1.);}` }));
  scene.add(sky);
  const sunLight = new THREE.DirectionalLight(0xffffff, 3); sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048); sunLight.shadow.bias = -.0004; sunLight.shadow.normalBias = .02;
  const sc = sunLight.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 120; scene.add(sunLight, sunLight.target);
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0x6b5a44, 1); scene.add(hemi);
  const state = { day: 1, skyColor: new THREE.Color(), sunColor: new THREE.Color() };
  const K = [ // hour: sky top, horizon, sun colour, sun intensity
    [0, 0x05070f, 0x141a2c, 0x8fa4d8, .15], [5, 0x0b1020, 0x3a2a36, 0xffb27a, .3], [6.2, 0x41567a, 0xf2a06b, 0xffa060, 1.4], [8, 0x7fa4c8, 0xf3dcb6, 0xffe2b8, 2.6],
    [12, 0x6f9cc8, 0xe8e2d2, 0xfff4e2, 3.2], [16.5, 0x7d93b4, 0xf2d2a2, 0xffd59a, 2.6], [18, 0x3a4468, 0xf08a52, 0xff8a4a, 1.3], [19, 0x101528, 0x4a2c38, 0xb07a90, .35], [24, 0x05070f, 0x141a2c, 0x8fa4d8, .15]];
  const ca = new THREE.Color(), cb = new THREE.Color();
  return {
    state, hemi,
    set(hour, center = new THREE.Vector3()) {
      let i = 0; while (i < K.length - 2 && hour >= K[i + 1][0]) i++; const [h0, t0, b0, s0, i0] = K[i], [h1, t1, b1, s1, i1] = K[i + 1], f = (hour - h0) / (h1 - h0);
      uni.top.value.copy(ca.set(t0)).lerp(cb.set(t1), f); uni.bot.value.copy(ca.set(b0)).lerp(cb.set(b1), f); uni.sunCol.value.copy(ca.set(s0)).lerp(cb.set(s1), f);
      const ang = (hour - 6) / 12 * Math.PI, dir = new THREE.Vector3(Math.cos(ang) * .9, Math.sin(ang), -.35).normalize();
      const light = dir.y > -.05 ? dir : new THREE.Vector3(-.4, .8, .3).normalize(); // moonlight from above at night
      uni.sunDir.value.copy(dir); sunLight.position.copy(center).addScaledVector(light, 60); sunLight.target.position.copy(center);
      sunLight.color.copy(uni.sunCol.value); sunLight.intensity = i0 + (i1 - i0) * f; hemi.intensity = .25 + .9 * Math.max(0, Math.min(1, dir.y * 2 + .3));
      hemi.color.copy(uni.top.value).lerp(new THREE.Color(0xffffff), .5);
      state.day = Math.max(0, Math.min(1, dir.y * 3 + .25)); uni.stars.value = 1 - Math.min(1, state.day * 2.5);
      state.skyColor.copy(uni.bot.value).lerp(new THREE.Color(0xfff0d0), state.day * .6); state.sunColor.copy(uni.sunCol.value);
    }
  };
}
