import { startGame, THREE } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { makeChibi } from '../../shared/toys.js';
import { startMusic } from '../../shared/music.js';

// ---------- little helpers ----------
const TAU = Math.PI * 2;
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lerpA = (a, b, t) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * t; };
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
let music = null; // one music instance at a time (module level, stopped on rebuild)

// shared geometries + material cache (kept small: fewer shader programs, reused everywhere)
const geo = {
  sph: new THREE.SphereGeometry(1, 16, 12),
  sphHi: new THREE.SphereGeometry(1, 24, 16),
  hemi: new THREE.SphereGeometry(1, 20, 12, 0, TAU, 0, Math.PI / 2),
  cap: new THREE.CapsuleGeometry(1, 1, 4, 10),
  cone: new THREE.ConeGeometry(1, 1, 10),
  disc: new THREE.CircleGeometry(1, 14),
};
const MATS = new Map();
function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!MATS.has(key)) MATS.set(key, new THREE.MeshStandardMaterial({ color, roughness: .45, ...extra }));
  return MATS.get(key);
}
function basic(color, extra = {}) {
  const key = 'b' + color + JSON.stringify(extra);
  if (!MATS.has(key)) MATS.set(key, new THREE.MeshBasicMaterial({ color, ...extra }));
  return MATS.get(key);
}
const light = (c, k = .6) => new THREE.Color(c).lerp(new THREE.Color(0xffffff), k).getHex();
const dark = (c, k = .25) => new THREE.Color(c).lerp(new THREE.Color(0x223), k).getHex();

// ---------- cute fish (baby & parent share this builder) ----------
function makeFish(color, s = 1) {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const add = (ge, m, p, sc = [1, 1, 1]) => { const me = new THREE.Mesh(ge, m); me.position.set(...p); me.scale.set(...sc); g.add(me); return me; };
  const body = mat(color), belly = mat(light(color, .65), { roughness: .5 }), fin = mat(dark(color, .12));
  add(geo.sph, body, [0, 0, 0], [.3, .27, .42]);
  add(geo.sph, belly, [0, -.09, .05], [.22, .15, .32]);
  const tail = add(geo.cone, fin, [0, .02, -.52], [.2, .4, .2]); tail.rotation.x = -Math.PI / 2 + .35;
  const dors = add(geo.cone, fin, [0, .3, -.06], [.12, .24, .26]); dors.rotation.x = .5;
  [-1, 1].forEach(s2 => { const f = add(geo.sph, fin, [s2 * .27, -.05, .08], [.05, .09, .15]); f.rotation.z = s2 * .5; });
  [-1, 1].forEach(s2 => {
    add(geo.sph, mat(0x1b1b2a, { roughness: .2 }), [s2 * .16, .1, .32], [.11, .125, .06]); // big sparkly eyes
    add(geo.sph, basic(0xffffff), [s2 * .13, .16, .375], [.04, .04, .015]);
    add(geo.sph, basic(0xdff6ff), [s2 * .2, .06, .365], [.02, .02, .012]);
    const ch = add(geo.disc, basic(0xff8fa8, { transparent: true, opacity: .55, depthWrite: false }), [s2 * .21, -.03, .29], [.05, .035, 1]);
    ch.rotation.y = s2 * .55;
  });
  const smile = add(new THREE.TorusGeometry(.045, .013, 6, 10, Math.PI), mat(0x1b1b2a), [0, -.07, .37]);
  smile.rotation.z = Math.PI;
  root.scale.setScalar(s);
  return { root, g, tail, color, s, phase: Math.random() * TAU };
}

// ---------- the submarine ----------
function makeSub() {
  const sub = new THREE.Group(), hull = new THREE.Group(); sub.add(hull);
  const Y = mat(0xffd23f), O = mat(0xff8a3d), metal = mat(0x9fb2bd, { roughness: .35 });
  const add = (ge, m, p, sc = [1, 1, 1], rot) => { const me = new THREE.Mesh(ge, m); me.position.set(...p); me.scale.set(...sc); if (rot) me.rotation.set(...rot); me.castShadow = true; hull.add(me); return me; };
  add(geo.sphHi, Y, [0, 0, 0], [1.15, .9, 1.45]);                          // fat round hull
  add(geo.sphHi, Y, [0, -.06, -1.2], [.72, .58, .62]);                     // nose bump
  add(new RoundedBoxGeometry(.16, .75, 1.1, 2, .07), O, [0, .95, .45]);    // top fin
  [-1, 1].forEach(s => add(geo.sph, O, [s * 1.05, -.12, .45], [.45, .15, .38], [0, 0, -s * .3])); // side fins
  add(geo.cap, metal, [0, 1.15, -.55], [.08, .16, .08]);                   // periscope post
  add(geo.sph, metal, [0, 1.38, -.62], [.11, .11, .16]);                   // periscope head (looks forward)
  const prop = new THREE.Group(); prop.position.set(0, .05, 1.6); hull.add(prop);
  const hub = new THREE.Mesh(geo.sph, metal); hub.scale.setScalar(.13); prop.add(hub);
  [0, Math.PI / 2].forEach(r => { const b = new THREE.Mesh(new RoundedBoxGeometry(.1, .9, .14, 2, .045), metal); b.rotation.z = r; prop.add(b); });
  const glass = new THREE.MeshStandardMaterial({ color: 0xaee6ff, transparent: true, opacity: .42, roughness: .15 });
  add(new THREE.TorusGeometry(.66, .1, 10, 24), O, [0, .74, -.35], [1, 1, 1], [Math.PI / 2, 0, 0]);   // porthole rim
  const dome = new THREE.Mesh(geo.hemi, glass);
  dome.position.set(0, .72, -.35); dome.scale.setScalar(.68); hull.add(dome);
  [-1, 1].forEach(s => { // side portholes on BOTH sides: the pilot stays visible whichever way the sub moves
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.26, .07, 8, 18), O);
    rim.position.set(s * .96, .08, -.1); rim.rotation.y = Math.PI / 2; rim.castShadow = true; hull.add(rim);
    const gl = new THREE.Mesh(geo.hemi, glass);
    gl.scale.setScalar(.3); gl.position.set(s * .93, .08, -.1); gl.rotation.z = -s * Math.PI / 2; hull.add(gl);
  });
  const pilot = makeChibi({ shirt: 0x3d8bff, hat: 0xff5a5f });
  pilot.object.scale.setScalar(.4); pilot.object.position.set(0, .74, -.35); pilot.object.rotation.y = Math.PI;
  pilot.object.traverse(o => o.castShadow = false); // inside the sub: no shadow pass needed
  hull.add(pilot.object);
  return { sub, hull, prop, pilot };
}

// ---------- instanced helper: lots of identical decor for very few draw calls ----------
function instances(scene, ge, material, list, colors) {
  const m = new THREE.InstancedMesh(ge, material, Math.max(1, list.length));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  list.forEach((t, i) => {
    P.set(t.p[0], t.p[1], t.p[2]); E.set(...(t.r || [0, 0, 0])); Q.setFromEuler(E);
    S.set(...(t.s || [1, 1, 1])); M4.compose(P, Q, S); m.setMatrixAt(i, M4);
    if (colors) m.setColorAt(i, colors[i]);
  });
  m.count = list.length; m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  scene.add(m); return m;
}

// ---------- lush reef: dunes, coral clusters, seaweed ribbons, rocks, starfish, shells ----------
function buildReef(scene, rng, level, avoid) {
  // warm sunny sand floor with gentle dunes
  const sandY = (x, z) => Math.sin(x * .25) * Math.cos(z * .22) * .5 + Math.sin((x + z) * .11) * .4;
  const fg = new THREE.PlaneGeometry(110, 110, 44, 44); fg.rotateX(-Math.PI / 2);
  const pos = fg.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, sandY(pos.getX(i), pos.getZ(i)));
  fg.computeVertexNormals();
  const floor = new THREE.Mesh(fg, mat(0xf4e3b5, { roughness: .9 }));
  floor.receiveShadow = true; scene.add(floor);

  // gentle darker ripple stripes on the sand
  const ripples = [];
  for (let i = 0; i < 18; i++) {
    const a = rng() * TAU, r = 3 + rng() * 26, x = Math.cos(a) * r, z = Math.sin(a) * r;
    ripples.push({ p: [x, sandY(x, z) + .05, z], r: [-Math.PI / 2, 0, rng() * TAU], s: [1.6 + rng() * 2.6, .35 + rng() * .3, 1] });
  }
  instances(scene, geo.disc, mat(0xe8d39c, { roughness: .9 }), ripples);

  const free = (x, z) => avoid.every(a => Math.hypot(a[0] - x, a[1] - z) > 3.5) && Math.hypot(x, z) < 30;
  const spot = () => { for (let k = 0; k < 20; k++) { const a = rng() * TAU, r = 4 + rng() * 25; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (free(x, z)) return [x, z]; } return null; };

  // water surface seen from below + twinkling sparkles
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), basic(0x9ff0ff, { transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }));
  surf.rotation.x = Math.PI / 2; surf.position.y = 16; scene.add(surf);
  const sparkle = new THREE.InstancedMesh(geo.sph, basic(0xeaffff, { transparent: true, opacity: .85, depthWrite: false }), 30);
  const sparks = Array.from({ length: 30 }, () => ({ x: (rng() - .5) * 90, z: (rng() - .5) * 90, ph: rng() * TAU }));
  scene.add(sparkle);

  // caustics: ~30 bright additive light patches drifting and wobbling on the sand
  const caustics = new THREE.InstancedMesh(geo.disc,
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false }), 30);
  caustics.renderOrder = 2; scene.add(caustics);
  const caus = Array.from({ length: 30 }, () => ({ x: (rng() - .5) * 66, z: (rng() - .5) * 66, s: 1.2 + rng() * 2.2, ph: rng() * TAU, rot: rng() * TAU }));

  // dense saturated coral clusters: every ~7 units along the level edge + hugging each parent home
  const CORALS = [0xff5fa2, 0xff7f50, 0xa35cff, 0xffd84a, 0x2ed1c5];
  const clusters = [];
  const edgeN = Math.round(TAU * 26 / 7);
  for (let i = 0; i < edgeN; i++) {
    const a = i / edgeN * TAU + (rng() - .5) * .35, r = 26 + (rng() - .5) * 5;
    clusters.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  (level.homes || []).forEach(h => { // 3 extra clusters around each parent home
    for (let k = 0; k < 3; k++) {
      const a = rng() * TAU, d = 3.7 + rng() * .9;
      clusters.push([h[1] + Math.cos(a) * d, h[2] + Math.sin(a) * d]);
    }
  });
  const branch = [], branchC = [], bump = [], bumpC = [], fans = [], fanC = [], tubes = [], tubeC = [];
  clusters.forEach((c, ci) => {
    const n = 5 + Math.floor(rng() * 8); // 5–12 mixed pieces per cluster
    for (let b = 0; b < n; b++) {
      const a = rng() * TAU, d = rng() * 1.1;
      const x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d, y0 = sandY(x, z);
      const col = CORALS[(ci + b) % CORALS.length];
      const kind = Math.floor(rng() * 4);
      if (kind === 0) { // tilted branching capsule
        const lean = .25 + rng() * .5, h = .9 + rng() * 1.3;
        branch.push({ p: [x, y0 + h * .45, z], r: [Math.sin(a) * lean, 0, Math.cos(a) * -lean], s: [.16 + rng() * .1, h * .5, .16 + rng() * .1] });
        branchC.push(new THREE.Color(rng() < .3 ? light(col, .3) : col));
      } else if (kind === 1) { // brain coral with a lighter knob
        const br = .35 + rng() * .4;
        bump.push({ p: [x, y0 + br * .5, z], s: [br, br * .8, br] }); bumpC.push(new THREE.Color(col));
        bump.push({ p: [x + (rng() - .5) * .3, y0 + br * .95, z + (rng() - .5) * .3], s: [br * .45, br * .45, br * .45] }); bumpC.push(new THREE.Color(light(col, .35)));
      } else if (kind === 2) { // upright sea fan
        const h = .9 + rng() * .9, ry = rng() * TAU;
        fans.push({ p: [x, y0 + h * .55, z], r: [(rng() - .5) * .3, ry, (rng() - .5) * .25], s: [h * .7, h, .09] });
        fanC.push(new THREE.Color(rng() < .3 ? light(col, .3) : col));
      } else { // open tube coral
        const h = .7 + rng() * 1.1;
        tubes.push({ p: [x, y0 + h * .5, z], r: [(rng() - .5) * .25, 0, (rng() - .5) * .25], s: [.5 + rng() * .3, h, .5 + rng() * .3] });
        tubeC.push(new THREE.Color(rng() < .25 ? light(col, .35) : col));
      }
    }
  });
  const tubeGe = new THREE.CylinderGeometry(.16, .22, 1, 10, 1, true);
  instances(scene, geo.cap, mat(0xffffff, { roughness: .55 }), branch, branchC);
  instances(scene, geo.sph, mat(0xffffff, { roughness: .6 }), bump, bumpC);
  instances(scene, geo.sph, mat(0xffffff, { roughness: .55 }), fans, fanC);
  instances(scene, tubeGe, mat(0xffffff, { roughness: .5, side: THREE.DoubleSide }), tubes, tubeC);

  // sea anemones: purple base + many short swaying pink tentacles (animated below)
  const anemBase = [], anemTent = [];
  for (let i = 0; i < 10; i++) {
    const s = spot(); if (!s) continue;
    anemBase.push({ p: [s[0], .28, s[1]], s: [.55, .4, .55] });
    for (let b = 0; b < 9; b++) {
      const a = b / 9 * TAU;
      anemTent.push({ x: s[0] + Math.cos(a) * .28, z: s[1] + Math.sin(a) * .28, a, ph: rng() * TAU });
    }
  }
  instances(scene, geo.sph, mat(0xa35cff, { roughness: .5 }), anemBase);
  const tentMesh = instances(scene, geo.cap, mat(0xff5fa2, { roughness: .45 }), anemTent.map(() => ({ p: [0, -10, 0] })));

  // fewer but thicker seaweed: bent ribbon strips, swaying (2 greens)
  const ribbon = new THREE.PlaneGeometry(.62, 1, 1, 6);
  { const rp = ribbon.attributes.position;
    for (let i = 0; i < rp.count; i++) { const y = rp.getY(i) + .5; rp.setX(i, rp.getX(i) + Math.sin(y * 2.6) * .22); rp.setY(i, y); }
    ribbon.computeVertexNormals(); }
  const weeds = [];
  for (let i = 0; i < 12; i++) {
    const s = spot(); if (!s) continue;
    weeds.push({ x: s[0], z: s[1], h: 1.8 + rng() * 2.4, w: 1 + rng() * .6, ph: rng() * TAU, ry: rng() * TAU, c: new THREE.Color(i % 2 ? 0x5ecb72 : 0xa9d94f) });
  }
  const weedMesh = instances(scene, ribbon, mat(0xffffff, { roughness: .5, side: THREE.DoubleSide }),
    weeds.map(w => ({ p: [w.x, 0, w.z], r: [0, w.ry, 0], s: [w.w, w.h, 1] })), weeds.map(w => w.c));

  // rocks
  const rocks = [];
  for (let i = 0; i < 12; i++) { const s = spot(); if (!s) continue; const r = .4 + rng() * .8; rocks.push({ p: [s[0], r * .3, s[1]], s: [r, r * .6, r], r: [0, rng() * TAU, 0] }); }
  instances(scene, geo.sph, mat(0x6e8296, { roughness: .8 }), rocks);

  // starfish (body + 5 arm bumps) + shells
  const star = [], starB = [], shell = [];
  for (let i = 0; i < 12; i++) {
    const s = spot(); if (!s) continue;
    const ry = rng() * TAU;
    star.push({ p: [s[0], .1, s[1]], s: [.26, .08, .26], r: [0, ry, 0] });
    for (let k = 0; k < 5; k++) { const a = ry + k / 5 * TAU;
      starB.push({ p: [s[0] + Math.cos(a) * .24, .1, s[1] + Math.sin(a) * .24], s: [.13, .06, .13] }); }
  }
  for (let i = 0; i < 12; i++) { const s = spot(); if (!s) continue; shell.push({ p: [s[0], .1, s[1]], s: [.2, .09, .24], r: [0, rng() * TAU, 0] }); }
  instances(scene, geo.sph, mat(0xff7043, { roughness: .6 }), star);
  instances(scene, geo.sph, mat(0xff8c5a, { roughness: .6 }), starB);
  instances(scene, geo.sph, mat(0xffe3ef, { roughness: .4 }), shell);

  // light rays from the surface: tall pale cones, slowly swaying
  const rays = [];
  for (let i = 0; i < 4; i++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(2.6 + rng() * 2, 34, 10, 1, true),
      basic(0xd8fbff, { transparent: true, opacity: .06, depthWrite: false, side: THREE.DoubleSide }));
    ray.position.set(-20 + i * 13 + rng() * 5, 16, -10 + rng() * 20);
    scene.add(ray); rays.push(ray);
  }

  // schools of tiny bright background fish swimming in slow loops in the distance
  const mkSchool = (cols, R, y, spd) => ({
    N: 15, R, y, spd, t: 0,
    mesh: instances(scene, geo.sph, mat(0xffffff, { roughness: .4 }),
      Array.from({ length: 15 }, () => ({ p: [0, -30, 0], s: [.1, .08, .17] })),
      Array.from({ length: 15 }, (_, i) => new THREE.Color(cols[i % cols.length]))),
  });
  const schools = [mkSchool([0xffd23f, 0xff8a3d, 0xffd84a], 24, 6.5, .12), mkSchool([0xff5fa2, 0x6fd6ff, 0xffffff], 28, 9, -.09)];

  const UP = new THREE.Vector3(0, 1, 0);
  return {
    update(t) {
      const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3();
      weeds.forEach((w, i) => {
        E.set(Math.sin(t * .8 + w.ph) * .13, w.ry, Math.cos(t * .7 + w.ph) * .13); Q.setFromEuler(E);
        P.set(w.x, 0, w.z); S.set(w.w, w.h, 1); M4.compose(P, Q, S); weedMesh.setMatrixAt(i, M4);
      });
      weedMesh.instanceMatrix.needsUpdate = true;
      anemTent.forEach((tn, i) => {
        const L = .5 + Math.sin(t * 2 + tn.ph) * .2;
        D.set(Math.cos(tn.a) * Math.sin(L), Math.cos(L), Math.sin(tn.a) * Math.sin(L));
        Q.setFromUnitVectors(UP, D);
        P.set(tn.x + D.x * .22, .5 + D.y * .22, tn.z + D.z * .22); S.set(.09, .28, .09);
        M4.compose(P, Q, S); tentMesh.setMatrixAt(i, M4);
      });
      tentMesh.instanceMatrix.needsUpdate = true;
      caus.forEach((c, i) => {
        const s = c.s * (1 + Math.sin(t * .9 + c.ph) * .25);
        const cx2 = c.x + Math.sin(t * .1 + c.ph) * 1.5, cz2 = c.z + Math.cos(t * .08 + c.ph) * 1.5;
        P.set(cx2, sandY(cx2, cz2) + .18, cz2);
        E.set(-Math.PI / 2, 0, c.rot + t * .05); Q.setFromEuler(E); S.set(s, s * .6, 1);
        M4.compose(P, Q, S); caustics.setMatrixAt(i, M4);
      });
      caustics.instanceMatrix.needsUpdate = true;
      sparks.forEach((sp, i) => {
        const tw = Math.max(0, Math.sin(t * 1.6 + sp.ph));
        P.set(sp.x, 15.8, sp.z); S.setScalar(.05 + tw * .13);
        M4.compose(P, Q.identity(), S); sparkle.setMatrixAt(i, M4);
      });
      sparkle.instanceMatrix.needsUpdate = true;
      rays.forEach((r, i) => { r.rotation.z = Math.sin(t * .15 + i * 2) * .06; r.rotation.x = Math.cos(t * .12 + i) * .05; });
      schools.forEach((sc, si) => {
        for (let i = 0; i < sc.N; i++) {
          const a = t * sc.spd + si * 2.4 + i / sc.N * .9; // arc spread behind the leader
          const r = sc.R + Math.sin(i * 2.7) * 1.4;
          P.set(Math.cos(a) * r, sc.y + Math.sin(i * 1.9) * .9 + Math.sin(t * 1.5 + i) * .25, Math.sin(a) * r);
          E.set(0, sc.spd > 0 ? -a : Math.PI - a, Math.sin(t * 3 + i) * .12); Q.setFromEuler(E);
          S.set(.1, .08, .17); M4.compose(P, Q, S); sc.mesh.setMatrixAt(i, M4);
        }
        sc.mesh.instanceMatrix.needsUpdate = true;
      });
    },
  };
}

// ---------- rising bubbles (one InstancedMesh, recycled) ----------
function buildBubbles(scene, count) {
  const mesh = new THREE.InstancedMesh(geo.sph, basic(0xdffbff, { transparent: true, opacity: .5 }), count);
  const b = Array.from({ length: count }, () => ({ x: 0, y: Math.random() * 12, z: 0, s: .04 + Math.random() * .09, v: .8 + Math.random() * 1.4 }));
  const respawn = (o, cx, cz) => { o.x = cx + (Math.random() - .5) * 40; o.z = cz + (Math.random() - .5) * 40; o.y = Math.random() * 1.5; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  return {
    mesh,
    update(dt, t, cx, cz) {
      b.forEach((o, i) => {
        o.y += o.v * dt; o.x += Math.sin(t * 2 + i) * dt * .3;
        if (o.y > 13) respawn(o, cx, cz);
        P.set(o.x, o.y, o.z); S.setScalar(o.s); M4.compose(P, Q.identity(), S); mesh.setMatrixAt(i, M4);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    respawnNear(o, cx, cz) { respawn(o, cx, cz); },
  };
}

// ---------- hazards & friends ----------
function makeJelly(color = 0xff9ad5) {
  const root = new THREE.Group();
  const bellM = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: .55, roughness: .3, side: THREE.DoubleSide });
  const bell = new THREE.Mesh(geo.hemi, bellM); bell.scale.set(.8, .65, .8); root.add(bell);
  const tents = [];
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(geo.cap, basic(light(color, .3), { transparent: true, opacity: .6 }));
    t.position.set(Math.cos(i * 1.57) * .35, -.55, Math.sin(i * 1.57) * .35);
    t.scale.set(.06, .3, .06); root.add(t); tents.push(t);
  }
  return { root, bell, tents, phase: Math.random() * TAU };
}

function makeTurtle() {
  const root = new THREE.Group();
  const G = mat(0x59c26e), D = mat(0x3f9e56);
  const add = (ge, m, p, sc, rot) => { const me = new THREE.Mesh(ge, m); me.position.set(...p); me.scale.set(...sc); if (rot) me.rotation.set(...rot); root.add(me); return me; };
  add(geo.sphHi, G, [0, 0, 0], [.9, .45, 1.1]);                            // shell
  add(geo.sph, D, [0, -.12, 0], [.85, .3, 1]);                             // belly
  const head = add(geo.sph, G, [0, .1, -1.15], [.32, .3, .32]);            // head (faces -Z)
  [-1, 1].forEach(s => {
    add(geo.sph, mat(0x1b1b2a), [s * .13, .18, -1.4], [.06, .07, .03]);    // eyes
    add(geo.sph, basic(0xffffff), [s * .11, .22, -1.44], [.02, .02, .01]);
    add(geo.sph, D, [s * .8, -.05, -.5], [.45, .1, .22], [0, 0, -s * .4]); // front flippers
    add(geo.sph, D, [s * .55, -.05, .85], [.3, .09, .2], [0, 0, -s * .3]); // back flippers
  });
  add(geo.sph, mat(0x1b1b2a), [0, .12, -1.44], [.03, .02, .02]);           // tiny nose
  return { root, head };
}

function makeChest(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, .3, z); g.rotation.y = .7;
  const wood = mat(0x9a6a3f, { roughness: .7 }), gold = mat(0xffd23f, { roughness: .3, metalness: .3 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(1.7, .8, 1.1, 2, .12), wood); g.add(base);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(1.7, .45, 1.1, 2, .18), wood);
  lid.position.set(0, .55, -.55); lid.rotation.x = -1.1; g.add(lid);
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(geo.sph, gold); c.scale.setScalar(.13); c.position.set((Math.random() - .5) * 1.2, .45 + Math.random() * .15, (Math.random() - .5) * .6); g.add(c); }
  scene.add(g); return g;
}

// ---------- glowing coral home for a fish family ----------
function makeHome(scene, color, x, z, rng) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, .16, 8, 28), basic(color, { transparent: true, opacity: .85 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, .25, z); scene.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.4, 7, 14, 1, true),
    basic(light(color, .5), { transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(x, 3.5, z); scene.add(beam);
  // coral arch around the home (instanced, family colored), gap facing +Z
  const list = [], cols = [];
  for (let i = 0; i < 9; i++) {
    const a = .6 + i / 8 * (TAU - 1.2), h = 1 + rng() * 1.2;
    list.push({ p: [x + Math.sin(a) * 2.6, h * .4, z + Math.cos(a) * 2.6], r: [Math.cos(a) * .25, 0, -Math.sin(a) * .25], s: [.15, h * .5, .15] });
    cols.push(new THREE.Color(i % 2 ? color : light(color, .3)));
  }
  instances(scene, geo.cap, mat(0xffffff, { roughness: .5 }), list, cols);
  return { x, z, color, ring, beam, pos: new THREE.Vector3(x, 2.3, z) };
}

// ---------- levels (data; each adds one idea) ----------
// baby: [color, hideX, hideZ, homeIndex]; home: [color, x, z]
const levels = [
  { par: 30, start: [0, 8],
    babies: [[0xff7aa2, -7, -2, 0], [0xff7aa2, 6, 3, 0]],
    homes: [[0xff7aa2, 0, -16]], jellies: [], urchins: [], currents: [], turtle: false },
  { par: 45, start: [0, 8],
    babies: [[0xff7aa2, -19, -2, 0], [0xff7aa2, -8, -5, 0], [0x59a7ff, 8, 3, 1], [0x59a7ff, 19, -3, 1]],
    homes: [[0xff7aa2, -14, -13], [0x59a7ff, 14, -12]], jellies: [], urchins: [], currents: [], turtle: false },
  { par: 55, start: [0, 12],
    babies: [[0xff7aa2, -13, 5, 0], [0xff7aa2, 11, 7, 0], [0x59a7ff, -4, 11, 1], [0x59a7ff, -16, 9, 1]],
    homes: [[0xff7aa2, -1, -17], [0x59a7ff, 15, -13]],
    jellies: [[[0, 4], [0, -6]], [[-10, 8], [-4, 2]], [[9, 9], [13, 3]]],
    urchins: [[-6, -8], [7, -6], [2, 3]], currents: [], turtle: false },
  { par: 60, start: [0, 14],
    babies: [[0xff7aa2, -14, 8, 0], [0xff7aa2, 0, 10, 0], [0xff7aa2, 13, 8, 0], [0xffa53f, -8, 16, 1], [0xffa53f, 9, 15, 1]],
    homes: [[0xff7aa2, -10, -16], [0xffa53f, 12, -15]], jellies: [],
    urchins: [[-5, 3], [6, 4], [0, -9]],
    currents: [{ at: -2, w: 7, dx: 1, dz: 0 }], turtle: false },
  { par: 70, start: [-6, 10],
    babies: [[0xff7aa2, -14, 6, 0], [0xff7aa2, -18, -4, 0], [0xffa53f, -10, 14, 1], [0xffa53f, -20, 10, 1], [0xb98cff, -12, -12, 2], [0xb98cff, -22, -10, 2]],
    homes: [[0xff7aa2, 16, -16], [0xffa53f, 20, 2], [0xb98cff, 14, 16]],
    jellies: [[[8, 6], [8, -4]], [[12, 10], [18, 8]]],
    urchins: [[-8, 0], [10, -10]],
    currents: [], tunnel: { x: 6, gap: [-2.5, 2.5] }, turtle: true },
];

const FISH_SPACING = 1.2, PICK_R = 2.4, HOME_R = 4.2, CRUISE_Y = 2.3, SPEED = 8.5;

startGame({
  id: 'bubble-sub', title: 'Bubble Sub', icon: '🐠', action: null, levels,
  build(api, level, index) {
    if (music) { music.stop(); music = null; }
    const { scene } = api, rng = mulberry(index * 991 + 7);
    scene.background = new THREE.Color(0x5fd3e0);
    scene.fog = new THREE.Fog(0x5fd3e0, 25, 70); // nearby keeps full color, only far distance fades to turquoise
    // bright sunny lagoon: white sky bounce, white sun — never tint the materials
    scene.traverse(o => {
      if (o.isHemisphereLight) { o.color.set(0xffffff); o.groundColor.set(0x9fd8d0); o.intensity = 1.1; }
      if (o.isDirectionalLight) { o.color.set(0xffffff); o.intensity = 1.6; o.position.set(0, 40, 5); }
    });

    // ----- actors -----
    const { sub, hull, prop, pilot } = makeSub();
    sub.position.set(level.start[0], CRUISE_Y, level.start[1]);
    scene.add(sub);

    const babies = level.babies.map(([c, x, z, h]) => {
      const f = makeFish(c, 1.05); // 1.3× bigger babies with big sparkly eyes
      f.root.position.set(x, 1.1, z); f.root.rotation.y = rng() * TAU;
      f.home = h; f.state = 'hiding'; f.hide = new THREE.Vector3(x, 1.1, z);
      scene.add(f.root); return f;
    });
    const homes = level.homes.map(([c, x, z]) => {
      const home = makeHome(scene, c, x, z, rng);
      const parent = makeFish(c, 2.1); // parents are 2× the size of the babies
      parent.root.position.copy(home.pos); parent.root.rotation.y = Math.PI;
      scene.add(parent.root); home.parent = parent; home.acceptT = 0;
      return home;
    });
    // little bubbles rising from the glowing home rings (one instanced mesh for all homes)
    const homeBub = new THREE.InstancedMesh(geo.sph, basic(0xdffbff, { transparent: true, opacity: .6 }), homes.length * 5);
    scene.add(homeBub);
    const hbParts = homes.flatMap(h => Array.from({ length: 5 }, () => ({ h, y: .3 + Math.random() * 4, a: Math.random() * TAU, r: 1.3 + Math.random() * 1, v: .6 + Math.random() * .8, s: .05 + Math.random() * .07 })));
    const jellies = (level.jellies || []).map(([a, b]) => {
      const j = makeJelly();
      j.a = new THREE.Vector3(a[0], 2.2, a[1]); j.b = new THREE.Vector3(b[0], 2.2, b[1]); j.t = rng(); j.dir = 1;
      scene.add(j.root); return j;
    });
    // spiky sea urchins: body + instanced spikes
    const urchinPos = (level.urchins || []).map(u => new THREE.Vector3(u[0], .5, u[1]));
    if (urchinPos.length) {
      const spikes = [], cols = [];
      urchinPos.forEach(u => {
        for (let i = 0; i < 14; i++) {
          const a = rng() * TAU, e = rng() * 1.2, d = .55;
          const dir = new THREE.Vector3(Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a));
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          const M4 = new THREE.Matrix4().compose(new THREE.Vector3(u.x + dir.x * d, u.y + dir.y * d, u.z + dir.z * d), q, new THREE.Vector3(.07, .5, .07));
          spikes.push(M4);
        }
      });
      const sm = new THREE.InstancedMesh(geo.cone, mat(0x5b3a8e, { roughness: .4 }), spikes.length);
      spikes.forEach((m, i) => sm.setMatrixAt(i, m)); scene.add(sm);
      const bm = new THREE.InstancedMesh(geo.sph, mat(0x472a73, { roughness: .5 }), urchinPos.length);
      urchinPos.forEach((u, i) => { const M4 = new THREE.Matrix4().compose(u, new THREE.Quaternion(), new THREE.Vector3(.6, .55, .6)); bm.setMatrixAt(i, M4); });
      scene.add(bm);
    }

    // ----- decor -----
    const avoid = [level.start, ...babies.map(b => [b.hide.x, b.hide.z]), ...homes.map(h => [h.x, h.z])];
    const reef = buildReef(scene, rng, level, avoid);
    makeChest(scene, (rng() - .5) * 30, (rng() - .5) * 30);
    const bubbles = buildBubbles(scene, 90);
    scene.add(bubbles.mesh);

    // narrow coral tunnel (level 5): dense wall with a gap
    if (level.tunnel) {
      const list = [], cols = [], { x, gap } = level.tunnel;
      for (let z = -28; z <= 28; z += 1.6) {
        if (z > gap[0] && z < gap[1]) continue;
        for (let k = 0; k < 3; k++) {
          const h = 1.4 + rng() * 1.4;
          list.push({ p: [x + (rng() - .5) * 1.6, h * .45, z + (rng() - .5) * 1.2], r: [(rng() - .5) * .4, 0, (rng() - .5) * .4], s: [.22, h * .5, .22] });
          cols.push(new THREE.Color([0xff5fa2, 0xa35cff, 0xff7f50][Math.floor(rng() * 3)]));
        }
      }
      instances(scene, geo.cap, mat(0xffffff, { roughness: .5 }), list, cols);
    }

    // currents: bubble streams + flat floor arrows showing which way they push
    let curBub = null; const curParts = [];
    if (level.currents?.length) {
      curBub = new THREE.InstancedMesh(geo.sph, basic(0xe8fcff, { transparent: true, opacity: .7 }), 50);
      scene.add(curBub);
      for (let i = 0; i < 50; i++) curParts.push({ t: Math.random(), lane: Math.random() * 2 - 1 });
      const arrows = [];
      level.currents.forEach(c => {
        const rot = c.dx ? (c.dx > 0 ? -Math.PI / 2 : Math.PI / 2) : (c.dz > 0 ? Math.PI : 0);
        for (let i = -26; i <= 26; i += 6) for (let k = -1; k <= 1; k += 2) {
          if (c.dx) arrows.push({ p: [i, .15, c.at + k * c.w * .3], r: [-Math.PI / 2, 0, rot] });
          else arrows.push({ p: [c.at + k * c.w * .3, .15, i], r: [-Math.PI / 2, 0, rot] });
        }
      });
      instances(scene, geo.cone, basic(0xffffff, { transparent: true, opacity: .35, depthWrite: false }), arrows.map(a => ({ ...a, s: [.5, 1.2, .5] })));
    }
    const pushCurrent = (c, p) => {
      const along = c.dx ? p.x : p.z, across = c.dx ? p.z - c.at : p.x - c.at;
      if (Math.abs(across) < c.w / 2 && Math.abs(along) < 32) return true;
      return false;
    };

    // ----- friendly turtle (easter egg: follow it for a ride) -----
    let turtle = null;
    if (level.turtle) {
      turtle = makeTurtle(); turtle.ang = 0; turtle.follow = 0; turtle.ride = 0; turtle.spd = .3;
      scene.add(turtle.root);
    }

    // ----- state -----
    const line = [];               // fish following the sub, head first
    let heading = 0, t = 0, deliverT = 0, won = false, hudLeft = -1, perfect = true, prevLineLen = 0, waveT = 2;
    const effects = [];            // golden rings etc.
    const trail = Array.from({ length: 22 }, () => ({ life: 0, p: new THREE.Vector3() }));
    let trailI = 0, trailT = 0;
    const trailMesh = new THREE.InstancedMesh(geo.sph, basic(0xdffbff, { transparent: true, opacity: .65 }), trail.length);
    scene.add(trailMesh);

    const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
    const homeOf = f => homes[f.home];
    const scare = () => { // bump: if we got hurt, the LAST fish in line panics and swims home to hide
      if (!api.hit()) return;
      perfect = false;
      if (line.length) { const last = line.pop(); last.state = 'flee'; api.sfx('whoosh'); }
    };

    function deliver(home, fish) {
      const i = line.indexOf(fish); if (i >= 0) line.splice(i, 1);
      fish.state = 'delivering'; fish.from = fish.root.position.clone(); fish.to = home; fish.k = 0;
      fish.orbit = babies.filter(b => b.state === 'home').length * 1.1;
      api.sfx('pick');
    }

    // ---------- per-frame ----------
    function update(dt, input) {
      t += dt;
      reef.update(t);
      pilot.update(dt, 0);
      if (!music && api.playing && api.audio) music = startMusic(api.audio, { mood: 'dreamy' });
      // the pilot waves at any fish swimming close by
      waveT -= dt;
      if (waveT <= 0) {
        if (line.some(f => f.root.position.distanceToSquared(sub.position) < 49)) { pilot.wave(); waveT = 3.5; }
        else waveT = 1;
      }

      // --- sub movement (joystick X/Z, gentle auto-height + bobbing) ---
      let riding = false;
      if (turtle && turtle.ride > 0) { riding = true; }
      if (!riding) {
        sub.position.x += input.x * SPEED * dt;
        sub.position.z -= input.y * SPEED * dt;
        if (level.currents) level.currents.forEach(c => { if (pushCurrent(c, sub.position)) { sub.position.x += c.dx * 6 * dt; sub.position.z += c.dz * 6 * dt; } });
        const r = Math.hypot(sub.position.x, sub.position.z);
        if (r > 30) { sub.position.x *= 30 / r; sub.position.z *= 30 / r; }
      }
      sub.position.y = CRUISE_Y + Math.sin(t * 1.7) * .18;
      const mv = Math.hypot(input.x, input.y);
      if (mv > .15) heading = lerpA(heading, Math.atan2(-input.x, input.y), Math.min(1, dt * 6));
      hull.rotation.y = lerpA(hull.rotation.y, heading, Math.min(1, dt * 5)); // model nose points to -Z
      hull.rotation.z += (-input.x * .22 - hull.rotation.z) * Math.min(1, dt * 5);
      hull.rotation.x += (input.y * .1 - hull.rotation.x) * Math.min(1, dt * 5);
      prop.rotation.z += dt * (10 + mv * 20);

      // --- turtle: swims by in a slow circle; follow it to earn a ride ---
      if (turtle) {
        const T = turtle;
        T.spd += ((T.ride > 0 ? .6 : .3) - T.spd) * dt;
        T.ang += T.spd * dt;
        T.root.position.set(Math.sin(T.ang) * 12, 2.4 + Math.sin(t * 1.3) * .2, Math.cos(T.ang) * 12 + 2);
        T.root.rotation.y = T.ang - Math.PI / 2; T.head.rotation.y = Math.sin(t) * .3; // nose along the path
        const d = dist2(T.root.position, sub.position);
        if (T.ride > 0) {
          T.ride -= dt;
          sub.position.x += (T.root.position.x - Math.cos(T.ang) * 1.8 - sub.position.x) * dt * 4;
          sub.position.z += (T.root.position.z + Math.sin(T.ang) * 1.8 - sub.position.z) * dt * 4;
          sub.position.y += (3.2 - sub.position.y) * dt * 4;
          if (T.ride <= 0) { api.burst(sub.position, 0x7fe3a0, 14); api.melody([392, 523]); }
        } else if (d < 5) {
          T.follow += dt;
          if (T.follow >= 5) { T.ride = 4.5; T.follow = 0; api.burst(sub.position, [0x7fe3a0, 0xffd23f], 20); api.melody([523, 659, 784]); api.sfx('boing'); }
        } else T.follow = Math.max(0, T.follow - dt * 2);
      }

      // --- hazards ---
      jellies.forEach(j => {
        j.t += dt * .12 * j.dir; if (j.t > 1 || j.t < 0) { j.dir *= -1; j.t = THREE.MathUtils.clamp(j.t, 0, 1); }
        j.root.position.lerpVectors(j.a, j.b, j.t);
        j.root.position.y = 2.2 + Math.sin(t * 1.5 + j.phase) * .4;
        const pulse = 1 + Math.sin(t * 2.2 + j.phase) * .12;
        j.bell.scale.set(.8 * pulse, .65 / pulse, .8 * pulse);
        j.tents.forEach((tn, i) => tn.rotation.x = Math.sin(t * 2 + i) * .25);
        if (dist2(j.root.position, sub.position) < 1.7) scare();
      });
      urchinPos.forEach(u => { if (dist2(u, sub.position) < 1.4) scare(); });

      // --- the line follows the sub, each behind the one ahead ---
      const tailPt = tmp.set(sub.position.x, sub.position.y - .2, sub.position.z);
      line.forEach((f, i) => {
        const ahead = i ? line[i - 1].root.position : tailPt;
        const p = f.root.position;
        const dx = ahead.x - p.x, dz = ahead.z - p.z, d = Math.hypot(dx, dz);
        if (d > FISH_SPACING) {
          const step = Math.min(d - FISH_SPACING, SPEED * 1.25 * dt);
          p.x += dx / d * step; p.z += dz / d * step;
          f.dir = Math.atan2(dx, dz);
        }
        p.y = ahead.y - .15 + Math.sin(t * 3 + f.phase) * .1;
        f.root.rotation.y = lerpA(f.root.rotation.y, f.dir ?? f.root.rotation.y, Math.min(1, dt * 6));
        f.tail.rotation.y = Math.sin(t * 9 + f.phase) * .55;
        f.g.rotation.z = Math.sin(t * 4 + f.phase) * .08;
      });

      // --- pickups ---
      babies.forEach(f => {
        if (f.state !== 'hiding') return;
        f.root.position.y = f.hide.y + Math.max(0, Math.sin(t * 1.2 + f.phase)) * .25; // peeking out
        f.root.rotation.y += Math.sin(t * .7 + f.phase) * dt * .4;
        if (dist2(f.root.position, sub.position) < PICK_R) {
          if (!line.length) perfect = true; // a fresh line can still be PERFECT
          f.state = 'following'; line.push(f);
          api.burst(f.root.position, [f.color, 0xffffff], 12); api.sfx('pop'); music?.note();
        }
      });

      // --- deliveries at a parent's home ---
      homes.forEach(h => {
        const near = dist2(h.pos, sub.position) < HOME_R;
        h.ring.scale.setScalar(1 + Math.sin(t * 3) * .06);
        h.parent.root.position.y = h.pos.y + Math.sin(t * 2 + h.x) * .15;
        if (!(h.parent.cheerT > 0)) h.parent.root.lookAt(sub.position.x, h.parent.root.position.y, sub.position.z);
        h.parent.tail.rotation.y = Math.sin(t * 5) * .3;
        if (!near) { h.acceptT = 0; return; }
        // parents prefer their own color; after a few seconds of waiting they accept any
        const mine = line.find(f => f.color === h.color);
        const any = line.find(f => f.state === 'following');
        h.acceptT += dt;
        const target = mine || (h.acceptT > 4 ? any : null);
        deliverT -= dt;
        if (target && deliverT <= 0) { deliver(h, target); deliverT = .55; h.acceptT = 0; }
      });

      // bubbles rising out of the glowing home rings
      {
        const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
        hbParts.forEach((b, i) => {
          b.y += b.v * dt; if (b.y > 4.5) b.y = .3;
          P.set(b.h.x + Math.cos(b.a + t) * b.r, b.y, b.h.z + Math.sin(b.a + t) * b.r);
          S.setScalar(b.s); M4.compose(P, Q.identity(), S); homeBub.setMatrixAt(i, M4);
        });
        homeBub.instanceMatrix.needsUpdate = true;
      }

      // --- fish in flight to home / orbiting the reef as happy family ---
      babies.forEach(f => {
        if (f.state === 'delivering') {
          f.k = Math.min(1, f.k + dt * 1.8);
          const h = f.to;
          f.root.position.lerpVectors(f.from, h.pos, f.k);
          f.root.position.y += Math.sin(f.k * Math.PI) * 1.2;
          if (f.k >= 1) {
            f.state = 'home'; api.burst(h.pos, [f.color, 0xff8fa8, 0xffffff], 14);
            api.melody([523 + babies.filter(b => b.state === 'home').length * 90]);
            h.parent.cheerT = 1;
          }
        } else if (f.state === 'home') {
          const h = f.to;
          f.orbit += dt * .9;
          f.root.position.set(h.x + Math.sin(f.orbit) * (2 + f.orbit % 3 * .01), h.pos.y + Math.sin(t * 2 + f.orbit) * .3, h.z + Math.cos(f.orbit) * 2);
          f.root.rotation.y = f.orbit + Math.PI / 2;
          f.tail.rotation.y = Math.sin(t * 8) * .5;
        } else if (f.state === 'flee') {
          const p = f.root.position, dx = f.hide.x - p.x, dz = f.hide.z - p.z, d = Math.hypot(dx, dz);
          if (d > .3) { p.x += dx / d * 7 * dt; p.z += dz / d * 7 * dt; f.dir = Math.atan2(dx, dz); f.root.rotation.y = lerpA(f.root.rotation.y, f.dir, dt * 8); }
          else { f.state = 'hiding'; f.root.position.y = f.hide.y; }
          p.y = 1.6 + Math.sin(t * 6) * .1;
          f.tail.rotation.y = Math.sin(t * 16) * .7;
        }
      });
      homes.forEach(h => {
        if (h.parent.cheerT > 0) { h.parent.cheerT -= dt; h.parent.root.rotation.y += dt * 10; if (h.parent.cheerT <= 0) api.sfx('star'); }
      });

      // --- a whole line that arrived without losing a fish = PERFECT: golden rings + sparkle ---
      if (prevLineLen && !line.length && !perfect) {
        homes.forEach(h => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, .12, 8, 24), basic(0xffd23f, { transparent: true, opacity: 1 }));
          ring.rotation.x = -Math.PI / 2; ring.position.set(h.x, .6, h.z); scene.add(ring);
          effects.push({ mesh: ring, life: 1.5 });
          api.burst(tmp.set(h.x, 2, h.z), [0xffd23f, 0xfff6c0], 16);
        });
        api.melody([784, 988, 1319]);
      }
      prevLineLen = line.length;

      // --- win: every baby home ---
      const left = babies.filter(b => b.state !== 'home').length;
      if (left !== hudLeft) { hudLeft = left; api.setHud('🐟'.repeat(left)); }
      if (!won && left === 0) {
        won = true; api.burst(sub.position, [0xffd23f, 0xff7aa2, 0x59a7ff, 0x6fd66f], 30);
        setTimeout(() => api.win(), 700);
      }

      // --- bubbles: ambient + sub trail + current streams ---
      bubbles.update(dt, t, sub.position.x, sub.position.z);
      trailT -= dt;
      if (trailT <= 0) {
        trailT = .12;
        const b = trail[trailI = (trailI + 1) % trail.length];
        b.life = 1; b.p.set(sub.position.x + (Math.random() - .5) * .4, sub.position.y + .6, sub.position.z + 1.6);
      }
      const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
      trail.forEach((b, i) => {
        b.life -= dt * .8; b.p.y += dt * 1.6; b.p.z += dt * .5;
        S.setScalar(Math.max(0, b.life) * .12); M4.compose(b.p, Q, S); trailMesh.setMatrixAt(i, M4);
      });
      trailMesh.instanceMatrix.needsUpdate = true;
      if (curBub) {
        const c = level.currents[0];
        curParts.forEach((p, i) => {
          p.t += dt * .25; if (p.t > 1) { p.t = 0; p.lane = Math.random() * 2 - 1; }
          if (c.dx) { p.p = [-30 + p.t * 60, 1 + Math.sin(t * 3 + i) * .2, c.at + p.lane * c.w * .4]; }
          else { p.p = [c.at + p.lane * c.w * .4, 1 + Math.sin(t * 3 + i) * .2, -30 + p.t * 60]; }
          S.setScalar(.09 + (i % 3) * .03); M4.compose(tmp2.set(...p.p), Q, S); curBub.setMatrixAt(i, M4);
        });
        curBub.instanceMatrix.needsUpdate = true;
      }

      // --- golden PERFECT ring when a whole line got home without losing a fish ---
      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i]; e.life -= dt;
        e.mesh.scale.setScalar(1 + (1 - e.life) * 2); e.mesh.material.opacity = Math.max(0, e.life);
        if (e.life <= 0) { scene.remove(e.mesh); effects.splice(i, 1); }
      }

      api.follow(sub, new THREE.Vector3(0, 7, 10), .07); // higher and a bit further: see the whole reef
    }

    // ---------- autoplay: grab the nearest baby, deliver when the line is worth it ----------
    function autoplay() {
      let tx = sub.position.x, tz = sub.position.z;
      const hiding = babies.filter(b => b.state === 'hiding');
      const deliverNow = line.length >= 2 || (line.length && hiding.length === 0);
      if (line.length && (deliverNow || hiding.length === 0)) {
        // nearest parent that has one of our colors in the line, else the nearest parent
        let best = null, bestScore = 1e9;
        homes.forEach(h => {
          const has = line.some(f => f.color === h.color);
          const d = dist2(h.pos, sub.position) + (has ? 0 : 1000);
          if (d < bestScore) { bestScore = d; best = h; }
        });
        if (best) { tx = best.x; tz = best.z; }
      } else if (hiding.length) {
        let best = null, bd = 1e9;
        hiding.forEach(f => { const d = dist2(f.root.position, sub.position); if (d < bd) { bd = d; best = f; } });
        if (best) { tx = best.root.position.x; tz = best.root.position.z; }
      }
      // slide-around hazard avoidance: deflect sideways past hazards instead of stopping
      let ax = 0, az = 0;
      const tdx = tx - sub.position.x, tdz = tz - sub.position.z, tl = Math.hypot(tdx, tdz) || 1;
      const ndx = tdx / tl, ndz = tdz / tl;
      const avoid = (hx, hz, R, w) => {
        const rx = hx - sub.position.x, rz = hz - sub.position.z;
        const proj = THREE.MathUtils.clamp(rx * ndx + rz * ndz, 0, tl);
        const cx = sub.position.x + ndx * proj - hx, cz = sub.position.z + ndz * proj - hz;
        let sx = -ndz, sz = ndx;
        if (sx * cx + sz * cz < 0) { sx = -sx; sz = -sz; } // deflect to the side away from the hazard
        const dp = Math.hypot(cx, cz);
        if (dp < R) { const k = (R - dp) / R * w; ax += sx * k; az += sz * k; }
        const d = Math.hypot(rx, rz) || 1;
        if (d < 3) { const k = (3 - d) / 3 * 2; ax -= rx / d * k; az -= rz / d * k; } // very close: push straight away
      };
      jellies.forEach(j => avoid(j.root.position.x, j.root.position.z, 5, 2.5));
      urchinPos.forEach(u => avoid(u.x, u.z, 3.5, 2));
      const dx = tx - sub.position.x + ax, dz = tz - sub.position.z + az, l = Math.hypot(dx, dz) || 1;
      if (l < .5) return { x: 0, y: 0, action: false };
      return { x: dx / l, y: -dz / l, action: false };
    }

    return { update, autoplay };
  },
});
if (typeof window !== 'undefined') window.__bubble = true;
