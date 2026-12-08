// Mushafi Journey — prototype characters. A bone hierarchy (hips → spine → chest → neck → head, shoulders →
// upper arm → forearm → hand), a face rig (eyes with gaze, lids that blink, brows, a mouth driven by visemes,
// a smile), and an animation state machine that cross-fades between poses with natural idle motion layered on.
import * as THREE from 'three';

const M = (color, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color, roughness: .78, metalness: 0, sheen: .4, sheenRoughness: .8, sheenColor: new THREE.Color(0xffffff) }, o));
const SKIN = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .55, clearcoat: .15, clearcoatRoughness: .6, sheen: .2, sheenColor: new THREE.Color(0xffd6c0) });
function mesh(g, m, parent, pos, rot, scale) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); if (scale) o.scale.set(...scale); parent.add(o); return o }
function bone(parent, pos) { const b = new THREE.Group(); if (pos) b.position.set(...pos); parent.add(b); return b }
function capsule(r, len, m, parent, pos) { const o = mesh(new THREE.CapsuleGeometry(r, len, 8, 16), m, parent, pos); return o }

// Arabic letters → mouth openness for a text-driven viseme track (production: recorded voice + offline viseme timing)
const OPEN = { 'ا': 1, 'آ': 1, 'أ': .9, 'إ': .7, 'ى': .8, 'ع': .9, 'ه': .7, 'ح': .8, 'و': .45, 'ي': .5, 'م': 0, 'ب': 0, 'ف': .15, 'ل': .55, 'ن': .5, 'ر': .55, 'س': .3, 'ص': .4, 'ت': .4, 'د': .45, 'ك': .6, 'ق': .7, 'ج': .5, 'ش': .35, 'ز': .3, 'ظ': .5, 'ط': .5, 'ث': .3, 'ذ': .4, 'خ': .7, 'غ': .7, 'ض': .5, 'ة': .6, 'ء': .6, 'ؤ': .5, 'ئ': .5 };
export function visemes(text, dur) {
  const ch = [...text.replace(/[ً-ٰٟۖ-ۭ]/g, '')]; const keys = []; const step = dur / Math.max(1, ch.length);
  ch.forEach((c, i) => keys.push([i * step, c === ' ' || c === '،' || c === '.' ? 0 : (OPEN[c] ?? .4)])); keys.push([dur, 0]); return keys;
}
function sampleKeys(keys, t) { if (!keys || !keys.length) return 0; if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [a, va] = keys[i - 1], [b, vb] = keys[i], f = (t - a) / (b - a); return va + (vb - va) * (f * f * (3 - 2 * f)) } return 0 }

export function makeCharacter(o) {
  const S = o.scale || 1, root = new THREE.Group(); root.name = o.name;
  const cloth = M(o.thobe), skin = SKIN(o.skin), dark = new THREE.MeshStandardMaterial({ color: 0x1b1612, roughness: .4 });
  // seated legs under the thobe
  const hips = bone(root, [0, .16 * S, 0]);
  mesh(new THREE.CylinderGeometry(.2 * S, .3 * S, .2 * S, 32, 1, false), cloth, hips, [0, -.07 * S, .02 * S], null, [1, 1, .9]);
  const lap = mesh(new THREE.SphereGeometry(.26 * S, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), cloth, hips, [0, -.16 * S, .1 * S], [0, 0, 0], [1.25, .45, 1.1]);
  for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.055 * S, 16, 12), skin, hips, [s * .2 * S, -.15 * S, .3 * S], null, [1.2, .6, 1.5]) } // feet
  const spine = bone(hips, [0, .05 * S, 0]);
  const chest = bone(spine, [0, .2 * S, 0]);
  mesh(new THREE.CapsuleGeometry(.155 * S, .22 * S, 8, 24), cloth, spine, [0, .14 * S, 0], null, [1.12, 1, .78]);
  mesh(new THREE.SphereGeometry(.16 * S, 24, 16), cloth, chest, [0, .06 * S, 0], null, [1.2, .75, .82]);
  if (o.bisht) { // open cloak with gold edges
    const g = new THREE.CylinderGeometry(.2 * S, .33 * S, .52 * S, 40, 1, true, Math.PI * .18, Math.PI * 1.64);
    const b = mesh(g, M(o.bisht, { side: THREE.DoubleSide, sheen: .7 }), chest, [0, -.12 * S, -.01 * S], [0, Math.PI, 0], [1, 1, .85]);
    const trim = new THREE.MeshStandardMaterial({ color: 0xd9b46a, metalness: .85, roughness: .3 });
    for (const s of [-1, 1]) { const e = mesh(new THREE.BoxGeometry(.018 * S, .5 * S, .012 * S), trim, chest, [s * .095 * S, -.12 * S, .19 * S], [-.25, 0, s * -.16]) }
  }
  const neck = bone(chest, [0, .14 * S, 0]); mesh(new THREE.CylinderGeometry(.045 * S, .05 * S, .07 * S, 16), skin, neck, [0, .02 * S, 0]);
  const head = bone(neck, [0, .07 * S, 0]);
  const hr = (o.headR || .11) * S;
  mesh(new THREE.SphereGeometry(hr, 40, 32), skin, head, [0, hr * .95, 0], null, [.92, 1.05, .98]);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(hr * .2, 12, 10), skin, head, [s * hr * .9, hr * .95, 0], null, [.5, 1, .8]); // ears
  mesh(new THREE.SphereGeometry(hr * .13, 12, 10), skin, head, [0, hr * .85, hr * .98], null, [.9, 1.1, 1]); // nose
  // eyes: white, iris that follows a target, lids that blink
  const eyes = [], lids = [];
  for (const s of [-1, 1]) {
    const e = bone(head, [s * hr * .36, hr * 1.02, hr * .82]);
    mesh(new THREE.SphereGeometry(hr * .17, 20, 16), new THREE.MeshStandardMaterial({ color: 0xfbf7ef, roughness: .2 }), e, null, null, [1, 1.1, .7]);
    const iris = bone(e); mesh(new THREE.SphereGeometry(hr * .1, 16, 12), new THREE.MeshPhysicalMaterial({ color: o.iris || 0x3b2618, roughness: .1, clearcoat: 1 }), iris, [0, 0, hr * .1], null, [1, 1.1, .5]);
    mesh(new THREE.SphereGeometry(hr * .03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), iris, [hr * .03, hr * .04, hr * .15]);
    const lid = mesh(new THREE.SphereGeometry(hr * .185, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), skin, e, [0, 0, 0], [-.35, 0, 0], [1.05, 1.1, .78]);
    eyes.push(iris); lids.push(lid);
    const br = mesh(new THREE.CapsuleGeometry(hr * .035, hr * .22, 4, 8), new THREE.MeshStandardMaterial({ color: o.brow || 0x2a1d14, roughness: .9 }), head, [s * hr * .37, hr * 1.27, hr * .86], [0, 0, Math.PI / 2 + s * .12]);
    br.userData.side = s; (head.userData.brows ||= []).push(br);
  }
  // mouth: an inner shape that opens with visemes and a lip line that curves into a smile
  const mouth = bone(head, [0, hr * .58, hr * .9]);
  const inner = mesh(new THREE.SphereGeometry(hr * .16, 20, 12), new THREE.MeshStandardMaterial({ color: 0x5a1f1c, roughness: .6 }), mouth, null, null, [1, .08, .4]);
  const smile = mesh(new THREE.TorusGeometry(hr * .17, hr * .025, 8, 24, Math.PI * .9), new THREE.MeshStandardMaterial({ color: 0xa4564a, roughness: .5 }), mouth, [0, hr * .1, 0], [0, 0, Math.PI + Math.PI * .05]);
  if (o.beard) mesh(new THREE.SphereGeometry(hr * .78, 32, 20, 0, Math.PI * 2, Math.PI * .45, Math.PI * .55), new THREE.MeshStandardMaterial({ color: o.beard, roughness: 1 }), head, [0, hr * .78, hr * .2], [-.25, 0, 0], [1.05, 1.05, 1]);
  // head wear
  // hood-shaped head cloths leave the face open (phi π/2 is the front)
  const hood = (col, theta) => { const g = new THREE.SphereGeometry(hr * 1.12, 40, 24, Math.PI / 2 + Math.PI / 3.2, Math.PI * 2 - Math.PI / 1.6, 0, theta); return mesh(g, M(col, { side: THREE.DoubleSide }), head, [0, hr * .98, -hr * .04], null, [1, 1.06, 1.06]) };
  const band = (col) => mesh(new THREE.SphereGeometry(hr * 1.1, 40, 12, 0, Math.PI * 2, 0, Math.PI * .3), M(col, { side: THREE.DoubleSide }), head, [0, hr * 1.0, -hr * .02], [-.15, 0, 0], [1, 1.04, 1.06]);
  if (o.ghutra) {
    hood(0xf7f4ec, Math.PI * .7); band(0xf7f4ec);
    mesh(new THREE.CylinderGeometry(hr * 1.05, hr * 1.5, hr * 1.7, 32, 1, true, Math.PI * .65, Math.PI * .7), M(0xf7f4ec, { side: THREE.DoubleSide }), head, [0, hr * .3, -hr * .12]);
    mesh(new THREE.TorusGeometry(hr * .95, hr * .065, 10, 32), new THREE.MeshStandardMaterial({ color: 0x151313, roughness: .6 }), head, [0, hr * 1.62, -hr * .08], [Math.PI / 2 - .2, 0, 0]);
  }
  if (o.kufi) mesh(new THREE.SphereGeometry(hr * 1.02, 32, 16, 0, Math.PI * 2, 0, Math.PI * .42), M(o.kufi), head, [0, hr * 1.05, -hr * .04], [-.1, 0, 0], [1, 1, 1]);
  if (o.hijab) {
    hood(o.hijab, Math.PI * .78); band(o.hijab);
    mesh(new THREE.CylinderGeometry(hr * 1.1, hr * 2.0, hr * 1.9, 36, 1, true, Math.PI * .32, Math.PI * 1.36), M(o.hijab, { side: THREE.DoubleSide }), head, [0, hr * .0, -hr * .05]);
  }
  // arms
  const arms = {};
  for (const s of [-1, 1]) {
    const sh = bone(chest, [s * .17 * S, .07 * S, 0]);
    const up = bone(sh); capsule(.048 * S, .17 * S, o.bisht && s ? M(o.bisht, { sheen: .7 }) : cloth, up, [0, -.11 * S, 0]);
    const fore = bone(up, [0, -.22 * S, 0]); capsule(.042 * S, .16 * S, cloth, fore, [0, -.1 * S, 0]);
    const hand = bone(fore, [0, -.21 * S, 0]); mesh(new THREE.SphereGeometry(.042 * S, 16, 12), skin, hand, [0, -.02 * S, 0], null, [.9, 1.2, .6]);
    mesh(new THREE.CapsuleGeometry(.014 * S, .03 * S, 4, 8), skin, hand, [s * -.035 * S, -.01 * S, .01 * S], [0, 0, s * .6]);
    arms[s < 0 ? 'r' : 'l'] = { sh, up, fore, hand };
  }
  root.userData.hr = hr;

  /* ---------- state machine ---------- */
  const bones = { hips, spine, chest, neck, head, ...Object.fromEntries(['r', 'l'].flatMap(k => ['up', 'fore', 'hand'].map(p => [k + p, arms[k][p]]))) };
  const rest = { lup: [.15, 0, .28], rup: [.15, 0, -.28], lfore: [-1.25, 0, .25], rfore: [-1.25, 0, -.25] };
  // Each pose returns target euler angles per bone at time t; idle motion is layered on every pose
  const POSES = {
    idle: t => ({}),
    talk: t => ({ head: [Math.sin(t * 2.2) * .06, Math.sin(t * 1.3) * .08, 0], rup: [-.25 + Math.sin(t * 2.4) * .12, 0, -.35], rfore: [-1.4 + Math.sin(t * 3.1) * .2, .3, -.2], rhand: [0, 0, Math.sin(t * 3) * .3] }),
    listen: t => ({ head: [.1, -.05, .12], neck: [.05, 0, .04] }),
    nod: t => ({ head: [.12 + Math.max(0, Math.sin(t * 6)) * .22, 0, 0] }),
    point: t => ({ rup: [-1.35, .2, -.25], rfore: [-.25, 0, 0], rhand: [-.2, 0, 0], head: [0, -.15, 0] }),
    wave: t => ({ rup: [-.2, 0, -1.55], rfore: [0, 0, -1.2 + Math.sin(t * 9) * .35], head: [0, 0, -.05] }),
    clap: t => { const c = Math.abs(Math.sin(t * 7)); return { rup: [-.7, 0, -.1], lup: [-.7, 0, .1], rfore: [-1.1, 0, -.6 - c * .5], lfore: [-1.1, 0, .6 + c * .5], head: [-.08, 0, 0] } },
    think: t => ({ rup: [-.6, 0, -.3], rfore: [-2.1, 0, -.2], rhand: [.4, 0, 0], head: [-.08, .12, .1] }),
    read: t => ({ head: [.32, 0, 0], lup: [-.35, 0, .25], rup: [-.35, 0, -.25], lfore: [-1.15, 0, .5], rfore: [-1.15, 0, -.5] })
  };
  const cur = {}; for (const k in bones) cur[k] = bones[k].rotation.toArray().slice(0, 3);
  const st = { name: 'idle', prev: 'idle', blend: 1, t0: 0, speech: null, blink: 2, blinkT: -1, smile: .3, smileTo: .3, gaze: new THREE.Vector3(0, 1, 3), brow: 0, react: 0, phase: Math.random() * 10 };
  function set(name) { if (name === st.name) return; st.prev = st.name; st.name = name; st.blend = 0 }
  function say(text, dur, t) { st.speech = { keys: visemes(text, dur), t0: t, dur } }
  function update(t, dt) {
    st.blend = Math.min(1, st.blend + dt * 2.6); const b = st.blend * st.blend * (3 - 2 * st.blend);
    const A = POSES[st.prev](t), B = POSES[st.name](t), ph = t + st.phase;
    const breath = Math.sin(ph * 1.6) * .5 + .5;
    for (const k in bones) {
      const r = rest[k] || [0, 0, 0], a = A[k] || r, c = B[k] || r;
      const target = [a[0] + (c[0] - a[0]) * b, a[1] + (c[1] - a[1]) * b, a[2] + (c[2] - a[2]) * b];
      for (let i = 0; i < 3; i++) cur[k][i] += (target[i] - cur[k][i]) * Math.min(1, dt * 10);
      bones[k].rotation.set(...cur[k]);
    }
    // breathing and small natural sway
    chest.scale.set(1 + breath * .012, 1 + breath * .02, 1 + breath * .015); spine.rotation.x += Math.sin(ph * .7) * .015; spine.rotation.z += Math.sin(ph * .5) * .012;
    head.rotation.y += Math.sin(ph * .43) * .04; head.rotation.x += Math.sin(ph * .61) * .02;
    // blink every few seconds, sometimes twice
    st.blink -= dt; if (st.blink <= 0) { st.blinkT = 0; st.blink = 2 + Math.random() * 3.5 }
    let lid = 0; if (st.blinkT >= 0) { st.blinkT += dt; lid = Math.sin(Math.min(1, st.blinkT / .16) * Math.PI); if (st.blinkT > .16) st.blinkT = -1 }
    for (const l of lids) l.rotation.x = -.35 + lid * 1.8;
    // gaze: irises turn towards the target
    const p = new THREE.Vector3(); head.getWorldPosition(p); const local = st.gaze.clone().sub(p).normalize();
    const inv = new THREE.Quaternion(); head.getWorldQuaternion(inv); local.applyQuaternion(inv.invert());
    for (const e of eyes) { e.rotation.y += (Math.atan2(local.x, local.z) * .7 - e.rotation.y) * .2; e.rotation.x += (-Math.asin(Math.max(-1, Math.min(1, local.y))) * .6 - e.rotation.x) * .2 }
    // mouth from the speech's viseme track; smile when not speaking
    let open = 0; if (st.speech) { const s = t - st.speech.t0; if (s > st.speech.dur) st.speech = null; else open = sampleKeys(st.speech.keys, s) }
    st.smile += (st.smileTo - st.smile) * Math.min(1, dt * 4);
    inner.scale.set(1 - open * .25, .08 + open * .55, .4); smile.visible = open < .15; smile.scale.set(1 + st.smile * .3, .4 + st.smile * .9, 1);
    for (const br of head.userData.brows || []) { br.position.y = hr * 1.27 + st.brow * hr * .08; br.rotation.z = Math.PI / 2 + br.userData.side * (.12 - st.brow * .1) }
    // touch reaction: a quick hop
    if (st.react > 0) { st.react = Math.max(0, st.react - dt * 2.2); hips.position.y = .16 * S + Math.sin(st.react * Math.PI) * .04 * S } else hips.position.y = .16 * S;
  }
  return { root, bones, st, set, say, update, poke() { st.react = 1; st.smileTo = 1; set('wave'); setTimeout(() => set('idle'), 1400) } };
}

// «هدهد مصحفي» — the hoopoe guide: crest that fans, head bob, hops
export function makeHoopoe() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const tan = new THREE.MeshPhysicalMaterial({ color: 0xd99a5b, roughness: .8, sheen: .6, sheenColor: new THREE.Color(0xffe0b0) });
  const blk = new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: .7 }), wht = new THREE.MeshStandardMaterial({ color: 0xf3eadb, roughness: .8 });
  mesh(new THREE.SphereGeometry(.07, 24, 16), tan, body, [0, .07, 0], null, [.9, .85, 1.35]);
  for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * .055, .08, -.01); body.add(w); for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(.01, .03, .11), i % 2 ? wht : blk, w, [0, .02 - i * .012, -.02], [0, 0, 0], [1, .5, 1]); }
  mesh(new THREE.BoxGeometry(.03, .012, .1), blk, body, [0, .06, -.12], [.3, 0, 0]);
  const head = new THREE.Group(); head.position.set(0, .14, .07); body.add(head);
  mesh(new THREE.SphereGeometry(.045, 20, 14), tan, head);
  mesh(new THREE.ConeGeometry(.008, .1, 8), blk, head, [0, -.01, .07], [Math.PI / 2 + .25, 0, 0]);
  for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.009, 8, 6), blk, head, [s * .03, .01, .03]); }
  const crest = new THREE.Group(); crest.position.set(0, .03, -.01); head.add(crest); const feathers = [];
  for (let i = 0; i < 7; i++) { const f = new THREE.Group(); crest.add(f); f.rotation.x = -1.2 + i * .28; mesh(new THREE.CapsuleGeometry(.009, .06, 4, 8), tan, f, [0, .045, 0]); mesh(new THREE.SphereGeometry(.009, 8, 6), blk, f, [0, .085, 0]); feathers.push(f) }
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.004, .004, .05, 6), blk, root, [s * .025, .02, 0]);
  root.traverse(o => { if (o.isMesh) o.castShadow = true });
  const st = { fan: 0, fanTo: 0, hop: 0 };
  return { root, st, update(t, dt) { st.fan += (st.fanTo - st.fan) * Math.min(1, dt * 6); feathers.forEach((f, i) => f.rotation.x = -1.2 + i * (.12 + st.fan * .22) - st.fan * .3); head.rotation.x = Math.sin(t * 3) * .08 + (Math.sin(t * .9) > .8 ? .4 : 0); head.rotation.y = Math.sin(t * .7) * .4; if (st.hop > 0) { st.hop = Math.max(0, st.hop - dt * 2.5); body.position.y = Math.sin(st.hop * Math.PI) * .08 } } };
}
