import { startGame, THREE } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { makeChibi } from '../../shared/toys.js';
import { startMusic } from '../../shared/music.js';

// Snow Buddies — clear the snowy paths with a little plow so the animal friends can hop home.
let music = null; // the ONE background-music instance (module-level, stopped in build)

const EMOJI = { bunny: '🐰', fox: '🦊', penguin: '🐧', deer: '🦌' };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// ---------- levels (data!) ----------
// paths: axis-aligned segments [x1,z1,x2,z2] on a 1×1 grid. Cells become snowy blocks to clear.
const levels = [
  { // 1 — one bunny, one straight path
    par: 25, bound: 12,
    paths: [[[0, 7], [0, 0]]],
    animals: [{ type: 'bunny', at: [0, 7], home: [0, 0], homeDir: [1, 0] }],
    plow: { start: [0, 10] },
    decor: {
      cottages: [[4.5, 4, -0.4], [-4.5, -1.5, 0.5]],
      trees: [[-5, 9, 1.2], [5, 9.5, 1], [6.5, 1.5, 1.3], [-6.5, 3, 1], [-3.5, -4.5, 1.1], [4, -4.5, 0.9], [-7.5, 0.5, 1.2], [7.5, 7, 1.1], [-3, 6, 0.8], [3.5, -2.5, 0.9]],
      lamps: [[2.6, 5], [-2.6, 2], [2.6, -1.5]],
      barn: [6, -7, -0.4],
      fences: [[-6.4, -0.4, -3, -0.4], [2.6, 6.4, 6, 6.4]],
    },
  },
  { // 2 — two animals, paths turn a corner
    par: 40, bound: 13,
    paths: [[[4, 7], [4, 3]], [[4, 3], [8, 3]], [[-4, 6], [-4, 1]], [[-4, 1], [-7, 1]]],
    animals: [
      { type: 'fox', at: [4, 7], home: [8, 3], homeDir: [1, 0] },
      { type: 'penguin', at: [-4, 6], home: [-7, 1], homeDir: [-1, 0] },
    ],
    plow: { start: [0, 9] },
    decor: {
      cottages: [[8, 8, 0.3], [-8, 7, -0.5], [-1, -4, 0.1]],
      trees: [[-8, -3, 1.2], [8, -3, 1], [1.5, 6, 0.9], [-1.5, 11, 1.1], [10, 0.5, 1.2], [-10, 4, 1], [2, -7, 1.1], [-6, -6, 0.9], [6, 11, 1], [-2, 3.5, 0.8]],
      lamps: [[2.6, 5.5], [6, 1.6], [-2.6, 4]],
      barn: [-2.5, -8, 0.2],
      fences: [[6, -0.6, 9.5, -0.6], [-7.8, -1.2, -4.8, -1.2]],
    },
  },
  { // 3 — rolling snowballs from the hill
    par: 50, bound: 14,
    paths: [[[0, 8], [0, 3]], [[0, 3], [5, 3]], [[-6, 5], [-6, 0]], [[-6, 0], [-1, 0]]],
    animals: [
      { type: 'bunny', at: [0, 8], home: [5, 3], homeDir: [1, 0] },
      { type: 'fox', at: [-6, 5], home: [-1, 0], homeDir: [0, -1] },
    ],
    snowballs: [
      { from: [10, 6], to: [-10, 6], speed: 2.6, r: 0.55, phase: 0 },
      { from: [-9, 0], to: [9, 0], speed: 3.1, r: 0.5, phase: 0.5 },
    ],
    snowmen: [[2, 3], [-6, 2]],
    hill: [11, 6],
    plow: { start: [0, 11] },
    decor: {
      cottages: [[6, 9, -0.3], [-9, 8, 0.4], [8, -4, 0.2]],
      trees: [[-10, -4, 1.2], [10, -6, 1.1], [-3, 11, 1], [3, -6, 1.2], [-9, -7, 0.9], [4, 12, 1], [-12, 3, 1.1], [12, -1, 0.9], [-2.5, -3.5, 0.8], [7, 8.5, 0.9]],
      lamps: [[2.6, 6], [-2.6, 4], [-4, -1.5]],
      barn: [-3, -8.5, 0],
      fences: [[1.5, -3.2, 5, -3.2], [-9.2, 3, -9.2, 6]],
    },
  },
  { // 4 — frozen pond: the plow slides on ice
    par: 60, bound: 14,
    paths: [
      [[-6, 7], [-6, 2]], [[-6, 2], [-2, 2]], [[-2, 2], [-2, -2]],   // bunny
      [[6, 6], [6, 3]], [[6, 3], [3, 3]],                              // penguin
      [[0, 9], [0, 4]], [[0, 4], [0, -4]],                             // fox, across the pond
    ],
    pond: { c: [0, 2.5], r: 3.0 },
    animals: [
      { type: 'bunny', at: [-6, 7], home: [-2, -2], homeDir: [-1, 0] },
      { type: 'penguin', at: [6, 6], home: [3, 3], homeDir: [0, 1] },
      { type: 'fox', at: [0, 9], home: [0, -4], homeDir: [1, 0] },
    ],
    plow: { start: [3, 10] },
    decor: {
      cottages: [[-9, 9, 0.4], [9, 9, -0.4], [-9, -4, 0.2], [9, -5, -0.2]],
      trees: [[-11, 5, 1.1], [11, 5, 1.2], [-4, 12, 1], [4, -8, 1.1], [-11, -8, 1], [11, -9, 0.9], [-8, -9, 1.2], [7.5, -1.5, 0.8], [-3, -6, 1], [6, 12, 0.9], [-12, 11, 1], [12, 0, 1.1]],
      lamps: [[-4.6, 5], [4.6, 6], [-4, -4]],
      barn: [2.5, -9.5, 0.3],
      fences: [[-9.8, 0.5, -9.8, 3.5], [4, -5.2, 8, -5.2]],
    },
  },
  { // 5 — village square with crossing paths + a secret heart
    par: 70, bound: 14,
    paths: [
      [[-3, -3], [3, -3]], [[-3, -2], [3, -2]], [[-3, -1], [3, -1]], [[-3, 0], [3, 0]],
      [[-3, 1], [3, 1]], [[-3, 2], [3, 2]], [[-3, 3], [3, 3]],          // the square (7×7 plaza)
      [[0, -4], [0, -8]], [[0, 4], [0, 8]], [[4, 0], [8, 0]], [[-4, 0], [-8, 0]], // arms
      [[10, 8], [10, 5]], [[10, 5], [7, 5]],                                        // bunny's own path
    ],
    heart: [[-2, -2], [-1, -2], [1, -2], [2, -2], [-3, -1], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [3, -1],
      [-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0],
      [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 2], [0, 2], [1, 2], [0, 3]],
    animals: [
      { type: 'deer', at: [0, -8], home: [8, 0], homeDir: [1, 0] },    // north arm, across the square, east arm
      { type: 'penguin', at: [-8, 0], home: [0, 8], homeDir: [0, 1] },  // west arm, across the square, south arm
      { type: 'bunny', at: [10, 8], home: [7, 5], homeDir: [0, -1] },   // a little winding path of its own
    ],
    plow: { start: [6, 6] },
    decor: {
      cottages: [[-7, -6, 0.7], [7, -6, -0.7], [-7, 6, 0.5], [9, -8, -0.4], [0, -12, 0]],
      trees: [[-11, 0, 1.1], [11, 2, 1.2], [-5, 11, 1], [5, -11, 1.1], [-11, 10, 1], [11, 11, 0.9], [-10, -11, 1.2], [10, -10, 1], [-4, -10, 0.9], [-6, 10, 1], [-12, 5, 1], [12, -5, 1.1], [6, -4.5, 0.8]],
      lamps: [[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]],
      barn: [-5.5, -10, 0.2],
      fences: [[-6.2, -3.5, -6.2, -1.2], [6.2, 1.2, 6.2, 3.5]],
    },
  },
];

// heart cells (level 5 easter egg), keyed
const heartSet = new Set((levels[4].heart || []).map(([x, z]) => x + ',' + z));

// ---------- grid helpers ----------
function makeCells(level) {
  const cells = new Map();
  for (const [[x1, z1], [x2, z2]] of level.paths) {
    const dx = Math.sign(x2 - x1), dz = Math.sign(z2 - z1);
    let x = x1, z = z1;
    for (;;) {
      if (!cells.has(x + ',' + z)) cells.set(x + ',' + z, { x, z, cleared: false, idx: -1 });
      if (x === x2 && z === z2) break;
      x += dx; z += dz;
    }
  }
  let i = 0; for (const c of cells.values()) c.idx = i++;
  return cells;
}
// BFS shortest path between two cells over the given cell set (ignores cleared state)
function bfsPath(cells, a, b, ok = () => true) {
  const key = (x, z) => x + ',' + z;
  const prev = new Map([[key(a[0], a[1]), null]]);
  const q = [a];
  while (q.length) {
    const [x, z] = q.shift();
    if (x === b[0] && z === b[1]) {
      const path = []; let k = key(x, z);
      while (k) { const [px, pz] = k.split(',').map(Number); path.unshift([px, pz]); k = prev.get(k); }
      return path;
    }
    for (const [dx, dz] of DIRS) {
      const nk = key(x + dx, z + dz);
      if (cells.has(nk) && !prev.has(nk) && ok(cells.get(nk))) { prev.set(nk, key(x, z)); q.push([x + dx, z + dz]); }
    }
  }
  return null;
}

// ---------- critters (bunny / fox / penguin / deer) ----------
function makeCritter(type) {
  const P = {
    bunny: { body: 0xfdfdfd, belly: 0xffffff, ear: 'long', nose: 0xff9fb0, foot: 0xf3e9ee },
    fox: { body: 0xff8a3d, belly: 0xfff3e0, ear: 'point', nose: 0x33272a, foot: 0x5a4038 },
    penguin: { body: 0x3a4664, belly: 0xf7fafc, ear: 'none', nose: 0xffa63d, foot: 0xffa63d },
    deer: { body: 0xc98d54, belly: 0xf5e3c8, ear: 'point', nose: 0x4a3a30, foot: 0x8a5a3a, antler: true },
  }[type];
  const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .5 });
  const mb = M(P.body), mbelly = M(P.belly), mfoot = M(P.foot);
  const mBlack = new THREE.MeshStandardMaterial({ color: 0x1b1b2a, roughness: .2 });
  const mWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mBlush = new THREE.MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: .5, depthWrite: false });
  const G = {
    sph: new THREE.SphereGeometry(1, 12, 10), cap: new THREE.CapsuleGeometry(1, 1, 3, 8),
    cone: new THREE.ConeGeometry(1, 1, 7), disc: new THREE.CircleGeometry(1, 12),
  };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const add = (geo, m, [x, y, z], [sx, sy, sz] = [1, 1, 1], parent = body) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); return o;
  };
  add(G.sph, mb, [0, .34, 0], [.3, .28, .28]);                       // round body
  add(G.sph, mbelly, [0, .3, .14], [.2, .19, .16]);                  // belly
  add(G.sph, mb, [0, .82, 0], [.27, .25, .25]);                      // big head
  if (type === 'penguin') add(G.sph, mbelly, [0, .78, .12], [.2, .19, .18]);
  add(G.sph, mBlack, [-.1, .86, .21], [.05, .065, .03]);             // eyes, low on the face
  add(G.sph, mBlack, [.1, .86, .21], [.05, .065, .03]);
  add(G.sph, mWhite, [-.115, .885, .235], [.018, .018, .01]);
  add(G.sph, mWhite, [.085, .845, .235], [.009, .009, .006]);
  const b1 = add(G.disc, mBlush, [-.19, .76, .17], [.05, .035, 1]); b1.rotation.y = -.5;
  const b2 = add(G.disc, mBlush, [.19, .76, .17], [.05, .035, 1]); b2.rotation.y = .5;
  add(G.sph, new THREE.MeshStandardMaterial({ color: P.nose, roughness: .4 }), [0, .78, .26], [.035, .028, .02]);
  if (P.ear === 'long') { add(G.cap, mb, [-.09, 1.16, 0], [.06, .16, .06]).rotation.z = .15; add(G.cap, mb, [.09, 1.16, 0], [.06, .16, .06]).rotation.z = -.15; }
  if (P.ear === 'point') { add(G.cone, mb, [-.15, 1.05, 0], [.09, .16, .07]).rotation.z = .3; add(G.cone, mb, [.15, 1.05, 0], [.09, .16, .07]).rotation.z = -.3; }
  if (P.antler) { add(G.cone, mfoot, [-.13, 1.12, 0], [.035, .16, .035]).rotation.z = .35; add(G.cone, mfoot, [.13, 1.12, 0], [.035, .16, .035]).rotation.z = -.35; }
  add(G.sph, mfoot, [-.12, .07, .05], [.08, .06, .1]);               // stubby feet
  add(G.sph, mfoot, [.12, .07, .05], [.08, .06, .1]);
  if (type === 'penguin') { // flippers
    const f1 = add(G.sph, mb, [-.28, .42, 0], [.05, .16, .09]); f1.rotation.z = .35;
    const f2 = add(G.sph, mb, [.28, .42, 0], [.05, .16, .09]); f2.rotation.z = -.35;
  } else {
    add(G.sph, type === 'fox' ? mbelly : mb, [0, .3, -.3], [.09, .09, .12]); // tail
  }
  let t = Math.random() * 9, blink = 2;
  return {
    object: root,
    /** dt + speed(0..1): idle breathing/blinks; hopY is added by the mover. */
    update(dt, speed = 0) {
      t += dt; blink -= dt;
      const closed = blink < .12;
      body.scale.y = 1 + Math.sin(t * 2.6) * .025 + (speed ? Math.sin(t * 10) * .04 * speed : 0);
      body.rotation.z = Math.sin(t * 1.4) * .03;
      root.traverse(o => { if (o.material === mBlack && o.geometry === G.sph && o.scale.y < .08) o.scale.y = closed ? .012 : .065; });
      if (blink < 0) blink = 2 + Math.random() * 2.5;
    },
    face(dx, dz) { root.rotation.y = Math.atan2(dx, dz); },
  };
}

// ---------- the snowplow ----------
function makePlow() {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const morange = new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: .35 });
  const mbody = new THREE.Mesh(  new RoundedBoxGeometry(1.25, .55, 1.7, 3, .16), morange);
  mbody.position.y = .5; mbody.castShadow = true; tilt.add(mbody);
  // open cab: low side panels + back + seat, driver clearly visible (no roof, no front)
  const mcab = new THREE.MeshStandardMaterial({ color: 0xffd9a8, roughness: .4 });
  const panelG = new RoundedBoxGeometry(.12, .5, .8, 2, .05);
  [-1, 1].forEach(s => { const p = new THREE.Mesh(panelG, mcab); p.position.set(s * .55, .95, .3); tilt.add(p); });
  const back = new THREE.Mesh(new RoundedBoxGeometry(1.2, .5, .14, 2, .05), mcab);
  back.position.set(0, .95, .78); tilt.add(back);
  const seat = new THREE.Mesh(new RoundedBoxGeometry(.6, .18, .4, 2, .06), new THREE.MeshStandardMaterial({ color: 0x3d5a80, roughness: .5 }));
  seat.position.set(0, .86, .5); tilt.add(seat);
  // curved yellow blade: a compact open-cylinder scoop facing forward, darker cutting edge
  const bladeG = new THREE.Group(); bladeG.position.set(0, .42, -1); tilt.add(bladeG);
  const mblade = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: .3, side: THREE.DoubleSide });
  const mEdge = new THREE.MeshStandardMaterial({ color: 0xc7941c, roughness: .35 });
  const bladeGeo = new THREE.CylinderGeometry(.62, .62, 1.5, 10, 1, true, Math.PI * .7, Math.PI * .6);
  bladeGeo.rotateZ(Math.PI / 2); bladeGeo.rotateX(.35);
  const blade = new THREE.Mesh(bladeGeo, mblade); blade.castShadow = true; bladeG.add(blade);
  const lip = new THREE.Mesh(new RoundedBoxGeometry(1.62, .13, .13, 2, .05), mEdge);
  lip.position.set(0, -.46, -.28); bladeG.add(lip);
  [-1, 1].forEach(s => { // side wings + darker end caps
    const w = new THREE.Mesh(new RoundedBoxGeometry(.14, .55, .6, 2, .05), mblade);
    w.position.set(s * .78, .02, .35); w.rotation.y = s * .4; bladeG.add(w);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(.12, .5, .12, 2, .04), mEdge);
    cap.position.set(s * .78, 0, .12); cap.rotation.y = s * .4; bladeG.add(cap);
  });
  // chunky round wheels (one instanced mesh) + tread bumps (another)
  const wheelG = new THREE.CylinderGeometry(.34, .34, .26, 10); wheelG.rotateZ(Math.PI / 2);
  const wheels = new THREE.InstancedMesh(wheelG, new THREE.MeshStandardMaterial({ color: 0x4a5568, roughness: .6 }), 4);
  const wm = new THREE.Object3D();
  const WHEELS = [[-.66, .34, -.5], [.66, .34, -.5], [-.66, .34, .55], [.66, .34, .55]];
  WHEELS.forEach((p, i) => { wm.position.set(...p); wm.updateMatrix(); wheels.setMatrixAt(i, wm.matrix); });
  wheels.castShadow = true; tilt.add(wheels);
  const TREADS = 6;
  const treads = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 6, 5), new THREE.MeshStandardMaterial({ color: 0x39424f, roughness: .7 }), 4 * TREADS);
  tilt.add(treads);
  // flashing amber light on a little pole behind the driver
  const beaconM = new THREE.MeshStandardMaterial({ color: 0xffb52e, emissive: 0xff9500, emissiveIntensity: 1, roughness: .3 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), beaconM);
  beacon.position.set(0, 2, .6); tilt.add(beacon);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .35, 5), mEdge);
  pole.position.set(0, 1.78, .6); tilt.add(pole);
  const kid = makeChibi({ skin: 0xffd9b8, shirt: 0xff8a3d, pants: 0x3d5a80, hat: 0x3d8bff });
  kid.object.scale.setScalar(.7); kid.object.position.set(0, .82, .38); kid.object.rotation.y = Math.PI;
  tilt.add(kid.object);
  return { root, tilt, bladeG, beaconM, kid, wheels, treads, WHEELS, TREADS };
}

// ---------- scenery pieces ----------
const SHUTTER_COLORS = [0x4f9dd8, 0x3fb8a5, 0xe878a8, 0x8f7fe8];
let shutterI = 0;
function addCottage(scene, x, z, rot, chimneys, icicles, fadeMats) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const mat = (c, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .65, transparent: true, ...o }); fadeMats.push(m); return m; };
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.7, 2.2, 3, .12), mat(0xb0713e, { roughness: .7 }));
  body.position.y = .85; body.castShadow = true; g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.3, 4), mat(0x8a4a2e, { roughness: .6 }));
  roof.position.y = 2.3; roof.rotation.y = Math.PI / 4; g.add(roof);
  const snowCap = new THREE.Mesh(new THREE.ConeGeometry(1.8, .9, 4), mat(0xf4f8ff, { roughness: .6 }));
  snowCap.position.y = 2.6; snowCap.rotation.y = Math.PI / 4; g.add(snowCap);
  // round windows with colored shutters
  const winM = mat(0xffc46b, { emissive: 0xffa030, emissiveIntensity: .8, roughness: .4 });
  const frameM = mat(0xf6f2e8);
  const shutM = mat(SHUTTER_COLORS[shutterI++ % SHUTTER_COLORS.length], { roughness: .55 });
  const winG = new THREE.CylinderGeometry(.24, .24, .1, 12); winG.rotateX(Math.PI / 2);
  const shutG = new RoundedBoxGeometry(.2, .62, .08, 2, .04);
  [-.65, .65].forEach(wx => {
    const w = new THREE.Mesh(winG, winM); w.position.set(wx, 1, 1.12); g.add(w);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.25, .045, 6, 14), frameM); rim.position.set(wx, 1, 1.12); g.add(rim);
    [-1, 1].forEach(s => { const sh = new THREE.Mesh(shutG, shutM); sh.position.set(wx + s * .36, 1, 1.12); sh.rotation.y = s * .25; g.add(sh); });
  });
  // wooden door with a wreath
  const door = new THREE.Mesh(new RoundedBoxGeometry(.6, 1, .1, 2, .05), mat(0x6b3e26, { roughness: .7 }));
  door.position.set(0, .5, 1.11); g.add(door);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(.17, .055, 6, 12), mat(0x2f8f5b, { roughness: .7 }));
  wreath.position.set(0, .62, 1.2); g.add(wreath);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(.055, 6, 5), mat(0xe45d5d));
  bow.position.set(0, .46, 1.22); g.add(bow);
  // chimney
  const chim = new THREE.Mesh(new RoundedBoxGeometry(.4, .8, .4, 2, .06), mat(0x9a5a3a, { roughness: .7 }));
  chim.position.set(.8, 2.7, -.4); g.add(chim);
  const tip = new THREE.Vector3(.8, 3.2, -.4).applyAxisAngle(V3(0, 1, 0), rot).add(V3(x, 0, z));
  chimneys.push(tip);
  // icicles hanging from the front eave (world space, one instanced mesh)
  for (let k = -1; k <= 1; k++) {
    const p = new THREE.Vector3(k * .8 + (k === 0 ? .15 : 0), 1.62 - Math.abs(k) * .06, 1.5).applyAxisAngle(V3(0, 1, 0), rot).add(V3(x, 0, z));
    icicles.push(p);
  }
}
function addBarn(scene, x, z, rot, icicles) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.7, 2, 3, .12), new THREE.MeshStandardMaterial({ color: 0xf0e0c8, roughness: .7 }));
  body.position.y = .85; body.castShadow = true; g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.1, 4), new THREE.MeshStandardMaterial({ color: 0xd94f4f, roughness: .55 }));
  roof.position.y = 2.2; roof.rotation.y = Math.PI / 4; g.add(roof);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.7, .6, 4), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 }));
  cap.position.y = 2.55; cap.rotation.y = Math.PI / 4; g.add(cap);
  const door = new THREE.Mesh(new RoundedBoxGeometry(1.1, 1.25, .1, 2, .05), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: .7 }));
  door.position.set(0, .63, 1.02); g.add(door);
  const trim = new THREE.Mesh(new RoundedBoxGeometry(1.3, .14, .08, 2, .04), new THREE.MeshStandardMaterial({ color: 0xfdf6e8 }));
  trim.position.set(0, 1.35, 1.05); g.add(trim);
  const win = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .1, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xffa030, emissiveIntensity: .7 }));
  win.position.set(0, 1.75, .8); g.add(win);
  // little silo
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, 1.9, 10), new THREE.MeshStandardMaterial({ color: 0xc8d4de, roughness: .5 }));
  silo.position.set(1.7, .95, -.2); g.add(silo);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd94f4f, roughness: .5 }));
  dome.position.set(1.7, 1.9, -.2); g.add(dome);
  for (let k = -1; k <= 1; k++) {
    const p = new THREE.Vector3(k * .9, 1.62, 1.45).applyAxisAngle(V3(0, 1, 0), rot).add(V3(x, 0, z));
    icicles.push(p);
  }
}
// snow-capped fence posts + rails along straight segments (posts on path cells are skipped)
function addFences(scene, segs, cells, m4) {
  const pts = [], posts = [];
  for (const [x1, z1, x2, z2] of segs) {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / 1.1));
    const line = [];
    for (let i = 0; i <= n; i++) {
      const x = x1 + dx * i / n, z = z1 + dz * i / n;
      if (cells.has(Math.round(x) + ',' + Math.round(z))) { line.push(null); continue; }
      line.push({ x, z }); posts.push({ x, z });
    }
    pts.push(line);
  }
  if (!posts.length) return;
  const postM = new THREE.InstancedMesh(new RoundedBoxGeometry(.12, .72, .12, 2, .05), new THREE.MeshStandardMaterial({ color: 0x9a7248, roughness: .75 }), posts.length);
  const capM = new THREE.InstancedMesh(new THREE.SphereGeometry(.1, 7, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55 }), posts.length);
  posts.forEach((p, i) => {
    m4.rotation.set(0, 0, 0); m4.position.set(p.x, .36, p.z); m4.scale.set(1, 1, 1); m4.updateMatrix(); postM.setMatrixAt(i, m4.matrix);
    m4.position.set(p.x, .74, p.z); m4.scale.set(1.2, .55, 1.2); m4.updateMatrix(); capM.setMatrixAt(i, m4.matrix);
  });
  scene.add(postM, capM);
  // rails between consecutive posts in each line
  let rn = 0; for (const line of pts) for (let i = 0; i < line.length - 1; i++) if (line[i] && line[i + 1]) rn += 2;
  const railM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .07, .07), new THREE.MeshStandardMaterial({ color: 0xa87e52, roughness: .75 }), rn);
  let ri = 0;
  for (const line of pts) for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1];
    if (!a || !b) continue;
    for (const y of [.28, .55]) {
      m4.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
      m4.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, 0);
      m4.scale.set(Math.hypot(b.x - a.x, b.z - a.z), 1, 1); m4.updateMatrix(); railM.setMatrixAt(ri++, m4.matrix);
    }
  }
  m4.rotation.set(0, 0, 0); m4.scale.set(1, 1, 1);
  scene.add(railM);
}
// floating speech bubble with a tiny 3D icon of the animal's home (no text!)
function makeBubble(kind) {
  const g = new THREE.Group();
  const mw = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .35, transparent: true, opacity: .96 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 10), mw);
  ball.scale.set(1.15, 1, .55); g.add(ball);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.09, .16, 6), mw);
  tail.position.set(0, -.34, 0); tail.rotation.x = Math.PI; g.add(tail);
  const mi = { carrot: 0xff7f3f, leaf: 0x4fae6a, den: 0x8a5a3a, dark: 0x241a14, igloo: 0xcfe2f6, barn: 0xd94f4f };
  if (kind === 'burrow') { // carrot
    const c = new THREE.Mesh(new THREE.ConeGeometry(.1, .3, 7), new THREE.MeshStandardMaterial({ color: mi.carrot }));
    c.position.set(0, -.05, .16); c.rotation.x = Math.PI; g.add(c);
    const l = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 5), new THREE.MeshStandardMaterial({ color: mi.leaf }));
    l.position.set(0, .13, .16); g.add(l);
  } else if (kind === 'den') { // little den
    const d = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: mi.den }));
    d.position.set(0, -.1, .16); g.add(d);
    const h = new THREE.Mesh(new THREE.CircleGeometry(.07, 8), new THREE.MeshBasicMaterial({ color: mi.dark }));
    h.position.set(0, -.04, .26); g.add(h);
  } else if (kind === 'igloo') { // igloo dome
    const d = new THREE.Mesh(new THREE.SphereGeometry(.17, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: mi.igloo }));
    d.position.set(0, -.11, .14); g.add(d);
    const h = new THREE.Mesh(new THREE.CircleGeometry(.07, 8), new THREE.MeshBasicMaterial({ color: 0x5a7aa8 }));
    h.position.set(0, -.05, .26); g.add(h);
  } else { // barn
    const b = new THREE.Mesh(new RoundedBoxGeometry(.24, .2, .1, 2, .03), new THREE.MeshStandardMaterial({ color: mi.barn }));
    b.position.set(0, -.04, .16); g.add(b);
    const r = new THREE.Mesh(new THREE.ConeGeometry(.18, .12, 4), new THREE.MeshStandardMaterial({ color: 0x8a2e2a }));
    r.position.set(0, .12, .16); r.rotation.y = Math.PI / 4; g.add(r);
  }
  return g;
}
function makeSnowman(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const wm = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: .55 });
  const add = (r, y) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), wm); m.position.y = y; g.add(m); return m; };
  add(.42, .38); add(.3, .85);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.06, .3, 6), new THREE.MeshStandardMaterial({ color: 0xff8a3d }));
  nose.position.set(0, .87, .32); nose.rotation.x = Math.PI / 2; g.add(nose);
  const mm = new THREE.MeshStandardMaterial({ color: 0x222233 });
  [-.09, .09].forEach(ex => { const e = new THREE.Mesh(new THREE.SphereGeometry(.035, 6, 5), mm); e.position.set(ex, .95, .26); g.add(e); });
  [-1, 1].forEach(s => { const arm = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .5, 5), new THREE.MeshStandardMaterial({ color: 0x6b4a2e })); arm.position.set(s * .35, .9, 0); arm.rotation.z = s * 1.1; g.add(arm); });
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(.24, .06, 6, 12), new THREE.MeshStandardMaterial({ color: 0xe45d5d, roughness: .6 }));
  scarf.position.y = .68; scarf.rotation.x = Math.PI / 2; g.add(scarf);
  return { g, hi: 0 };
}

// =================================================================
startGame({
  id: 'snow-buddies', title: 'Snow Buddies', icon: '⛄', action: null, levels,
  build(api, level, index) {
    if (music) { music.stop(); music = null; }
    const { scene } = api;
    scene.background = new THREE.Color(0xcfe8ff);
    const B = level.bound || 12;
    let seed = 987654 + index * 7919; // deterministic scenery per level
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    // ----- ground: blue-white snow, clearly darker than the path mounds -----
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: 0xe6eef8, roughness: .85 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    // ----- soft drifts on the ground, away from the path grid -----
    const cells0 = makeCells(level);
    const nearPath = (x, z, m) => { for (let dx = -m; dx <= m; dx++) for (let dz = -m; dz <= m; dz++) if (cells0.has((x + dx) + ',' + (z + dz))) return true; return false; };
    const DRIFTS = 18, driftPos = [];
    for (let tries = 0; tries < 120 && driftPos.length < DRIFTS; tries++) {
      const x = (rnd() - .5) * (B * 2 + 10), z = (rnd() - .5) * (B * 2 + 10);
      if (nearPath(Math.round(x), Math.round(z), 1)) continue;
      driftPos.push([x, z, 1.2 + rnd() * 1.6, .9 + rnd() * .9]);
    }
    const drifts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), new THREE.MeshStandardMaterial({ color: 0xf0f6fd, roughness: .8 }), driftPos.length);
    {
      const d4 = new THREE.Object3D();
      driftPos.forEach(([x, z, sx, sz], i) => {
        d4.position.set(x, -.1, z); d4.scale.set(sx, .5, sz); d4.rotation.set(0, rnd() * 3, 0); d4.updateMatrix();
        drifts.setMatrixAt(i, d4.matrix);
      });
    }
    drifts.receiveShadow = true; scene.add(drifts);

    // ----- grid: warm cobblestones under, fluffy white snow mounds on top -----
    const cells = cells0;
    const n = cells.size;
    const cobble = new THREE.InstancedMesh(new RoundedBoxGeometry(.96, .14, .96, 2, .06), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75 }), n);
    const snowT = new THREE.InstancedMesh(new RoundedBoxGeometry(1, .5, 1, 3, .26), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55 }), n);
    snowT.castShadow = true;
    const m4 = new THREE.Object3D(), col = new THREE.Color();
    for (const c of cells.values()) {
      m4.position.set(c.x, .06, c.z); m4.rotation.set(0, (c.x * 7 + c.z * 13) % 4 * .04, 0); m4.scale.set(1, 1, 1); m4.updateMatrix();
      cobble.setMatrixAt(c.idx, m4.matrix);
      col.setHex(((c.x + c.z) & 1) ? 0xc9a27a : 0xb38b63); col.offsetHSL(0, 0, ((c.x * 7 + c.z * 13) % 3) * .025 - .02);
      cobble.setColorAt(c.idx, col);
      m4.position.y = .24; m4.rotation.y = (rnd() - .5) * .22; const ss = .97 + rnd() * .07; m4.scale.set(ss, 1, ss); m4.updateMatrix(); snowT.setMatrixAt(c.idx, m4.matrix);
    }
    cobble.receiveShadow = true; scene.add(cobble, snowT);
    const hideTile = c => { m4.position.set(c.x, .24, c.z); m4.rotation.set(0, 0, 0); m4.scale.set(0, 0, 0); m4.updateMatrix(); snowT.setMatrixAt(c.idx, m4.matrix); snowT.instanceMatrix.needsUpdate = true; };

    // ----- tiny sparkles twinkling on the snow mounds -----
    const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.05), new THREE.MeshBasicMaterial({ color: 0xffffff }), n * 2);
    const sparkData = [];
    for (const c of cells.values()) for (let k = 0; k < 2; k++) {
      sparkData.push({ c, x: c.x + (rnd() - .5) * .55, z: c.z + (rnd() - .5) * .55, y: .46 + rnd() * .08, ph: rnd() * 9 });
    }
    scene.add(sparks);

    // ----- snow dusting left at the edges of cleared cells (shown when cleared) -----
    const dust = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ color: 0xfdfeff, roughness: .6 }), n * 3);
    const dustData = [];
    for (const c of cells.values()) for (let k = 0; k < 3; k++) {
      const edge = rnd() < .5 ? -1 : 1;
      dustData.push({ c, i: c.idx * 3 + k, x: c.x + edge * (.3 + rnd() * .22), z: c.z + (rnd() - .5) * .8, s: .12 + rnd() * .12 });
    }
    {
      const z4 = new THREE.Object3D(); z4.scale.set(0, 0, 0); z4.updateMatrix();
      for (let i = 0; i < n * 3; i++) dust.setMatrixAt(i, z4.matrix);
    }
    scene.add(dust);
    const showDust = c => {
      for (const d of dustData) if (d.c === c) {
        m4.position.set(d.x, .08, d.z); m4.rotation.set(0, 0, 0); m4.scale.set(d.s, d.s * .45, d.s); m4.updateMatrix();
        dust.setMatrixAt(d.i, m4.matrix); dust.instanceMatrix.needsUpdate = true;
      }
    };

    // ----- level 1: dotted ghost line shows the route to clear -----
    let ghost = null;
    if (index === 0) {
      const gg = new THREE.CircleGeometry(.2, 10); gg.rotateX(-Math.PI / 2);
      ghost = new THREE.InstancedMesh(gg, new THREE.MeshBasicMaterial({ color: 0x6f95c4, transparent: true, opacity: .5, depthWrite: false }), n);
      for (const c of cells.values()) {
        m4.position.set(c.x, .05, c.z); m4.rotation.set(0, 0, 0); m4.scale.set(1, 1, 1); m4.updateMatrix(); ghost.setMatrixAt(c.idx, m4.matrix);
      }
      scene.add(ghost);
    }
    const hideGhost = c => {
      if (!ghost) return;
      m4.position.set(c.x, .05, c.z); m4.scale.set(0, 0, 0); m4.updateMatrix(); ghost.setMatrixAt(c.idx, m4.matrix); ghost.instanceMatrix.needsUpdate = true;
    };

    // ----- snow spray puffs (instanced, recycled) -----
    const PUFFS = 48;
    const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, depthWrite: false }), PUFFS);
    const puffData = Array.from({ length: PUFFS }, () => ({ life: 0, p: V3(), v: V3() }));
    let puffI = 0; scene.add(puffs);
    const spawnPuff = (pos, n, spread = 1) => {
      for (let i = 0; i < n; i++) {
        const d = puffData[puffI = (puffI + 1) % PUFFS];
        d.life = .55 + Math.random() * .2; d.p.copy(pos);
        d.v.set((Math.random() - .5) * 2 * spread, 1 + Math.random() * 1.5, (Math.random() - .5) * 2 * spread);
      }
    };

    // ----- gentle snowfall -----
    const FLAKES = 110;
    const flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 5, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthWrite: false }), FLAKES);
    const flakeData = Array.from({ length: FLAKES }, () => ({ x: (Math.random() - .5) * 36, y: Math.random() * 13, z: (Math.random() - .5) * 36, s: .05 + Math.random() * .06, ph: Math.random() * 9 }));
    scene.add(flakes);

    // ----- fade system: tall things between the camera and the plow fade to 30% -----
    const faders = [];
    const addMatFader = (x, z, h, r, mats) => faders.push({ x, z, h, r, alpha: 1, apply(a) { for (const m of mats) m.opacity = a; } });

    // ----- village: cottages, barn, fences, icicles, chimney smoke -----
    const chimneys = [], icicles = [];
    (level.decor.cottages || []).forEach(([x, z, r]) => {
      const mats = [];
      addCottage(scene, x, z, r, chimneys, icicles, mats);
      addMatFader(x, z, 3.3, 1.8, mats);
    });
    if (level.decor.barn) addBarn(scene, level.decor.barn[0], level.decor.barn[1], level.decor.barn[2], icicles);
    addFences(scene, level.decor.fences || [], cells, m4);
    if (icicles.length) {
      const icG = new THREE.ConeGeometry(.05, .32, 5); icG.rotateX(Math.PI);
      const icM = new THREE.InstancedMesh(icG, new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: .25, transparent: true, opacity: .92 }), icicles.length);
      icicles.forEach((p, i) => { m4.position.set(p.x, p.y - .13, p.z); m4.rotation.set(0, 0, 0); m4.scale.set(1, 1, 1); m4.updateMatrix(); icM.setMatrixAt(i, m4.matrix); });
      scene.add(icM);
    }
    const SM = Math.max(1, chimneys.length * 2);
    const smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xbfcdde, transparent: true, opacity: .5, depthWrite: false }), SM);
    scene.add(smoke);

    // ----- snowy pines (instanced, per-tree colors so they can fade out) -----
    const trees = level.decor.trees || [];
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .2, 1, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 }), trees.length);
    const coneG = new THREE.ConeGeometry(1, 1.25, 7);
    const cones = new THREE.InstancedMesh(coneG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 }), trees.length * 3);
    const caps = new THREE.InstancedMesh(coneG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 }), trees.length);
    cones.castShadow = true;
    const GREENS = [0x2f8f5b, 0x3aa06a, 0x2a7f52];
    trees.forEach(([x, z, s], i) => {
      m4.rotation.set(0, 0, 0);
      m4.position.set(x, .5 * s, z); m4.scale.set(s, s, s); m4.updateMatrix(); trunk.setMatrixAt(i, m4.matrix);
      trunk.setColorAt(i, col.setHex(0x7a5230));
      [[1.05, 1.15], [.85, 1.9], [.62, 2.6]].forEach(([w, y], k) => {
        m4.position.set(x, y * s, z); m4.scale.set(w * s, s, w * s); m4.updateMatrix(); cones.setMatrixAt(i * 3 + k, m4.matrix);
        cones.setColorAt(i * 3 + k, col.setHex(GREENS[(i + k) % 3]));
      });
      m4.position.set(x, 3.05 * s, z); m4.scale.set(.4 * s, .8 * s, .4 * s); m4.updateMatrix(); caps.setMatrixAt(i, m4.matrix);
      caps.setColorAt(i, col.setHex(0xf4f8ff));
    });
    scene.add(trunk, cones, caps);

    // ----- lamp posts with wreaths (own meshes so they can fade when blocking) -----
    const lamps = level.decor.lamps || [];
    const lampG = {
      post: new THREE.CylinderGeometry(.06, .09, 2.3, 6), globe: new THREE.SphereGeometry(.2, 8, 6),
      wreath: new THREE.TorusGeometry(.24, .07, 6, 12),
    };
    lamps.forEach(([x, z]) => {
      const mats = [];
      const mat = c => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .5, transparent: true }); mats.push(m); return m; };
      const post = new THREE.Mesh(lampG.post, mat(0x5a6472)); post.position.set(x, 1.15, z); scene.add(post);
      const globeM = mat(0xffe9b0); globeM.emissive = new THREE.Color(0xffc46b); globeM.emissiveIntensity = .8;
      const globe = new THREE.Mesh(lampG.globe, globeM); globe.position.set(x, 2.42, z); scene.add(globe);
      const wreath = new THREE.Mesh(lampG.wreath, mat(0x2f8f5b)); wreath.position.set(x, 1.6, z); wreath.rotation.x = Math.PI / 2; scene.add(wreath);
      addMatFader(x, z, 2.7, .5, mats);
    });

    // ----- per-pine faders (per-instance colors fade toward the sky color) -----
    const fadeBg = new THREE.Color(0xcfe8ff), cTmp = new THREE.Color();
    trees.forEach(([x, z, s], i) => {
      const base = [new THREE.Color(GREENS[i % 3]), new THREE.Color(GREENS[(i + 1) % 3]), new THREE.Color(GREENS[(i + 2) % 3])];
      const capC = new THREE.Color(0xf4f8ff), trC = new THREE.Color(0x7a5230);
      faders.push({
        x, z, h: 3.4 * s, r: 1.05 * s, alpha: 1,
        apply(a) {
          const f = 1 - a;
          for (let k = 0; k < 3; k++) cones.setColorAt(i * 3 + k, cTmp.copy(base[k]).lerp(fadeBg, f));
          caps.setColorAt(i, cTmp.copy(capC).lerp(fadeBg, f));
          trunk.setColorAt(i, cTmp.copy(trC).lerp(fadeBg, f));
          cones.instanceColor.needsUpdate = caps.instanceColor.needsUpdate = trunk.instanceColor.needsUpdate = true;
        },
      });
    });

    // ----- frozen pond -----
    const pond = level.pond;
    const isIce = (x, z) => pond && Math.hypot(x - pond.c[0], z - pond.c[1]) < pond.r;
    if (pond) {
      const ice = new THREE.Mesh(new THREE.CircleGeometry(pond.r, 28), new THREE.MeshStandardMaterial({ color: 0xa8dcf0, roughness: .12, metalness: .1 }));
      ice.rotation.x = -Math.PI / 2; ice.position.set(pond.c[0], .03, pond.c[1]); ice.receiveShadow = true; scene.add(ice);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(pond.r, .12, 6, 28), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 }));
      rim.rotation.x = Math.PI / 2; rim.position.set(pond.c[0], .06, pond.c[1]); scene.add(rim);
    }
    // hill the snowballs roll from
    if (level.hill) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(4, 14, 10), new THREE.MeshStandardMaterial({ color: 0xf0f5fd, roughness: .8 }));
      hill.position.set(level.hill[0], -1.2, level.hill[1]); hill.scale.y = .55; scene.add(hill);
    }

    // ----- homes + goal rings -----
    const KIND = { bunny: 'burrow', fox: 'den', penguin: 'igloo', deer: 'barn' };
    const homes = [];
    for (const a of level.animals) {
      const [hx, hz] = a.home, [dx, dz] = a.homeDir;
      const g = new THREE.Group(); g.position.set(hx + dx * 1.6, 0, hz + dz * 1.6);
      g.rotation.y = Math.atan2(-dx, -dz); scene.add(g);
      const kind = KIND[a.type];
      if (kind === 'burrow') {
        const mound = new THREE.Mesh(new THREE.SphereGeometry(.85, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: .8 }));
        g.add(mound);
        const hole = new THREE.Mesh(new THREE.SphereGeometry(.42, 10, 8), new THREE.MeshBasicMaterial({ color: 0x241a14 }));
        hole.position.set(0, .18, .55); hole.scale.z = .5; g.add(hole);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 3), new THREE.MeshStandardMaterial({ color: 0xf4f8ff }));
        cap.position.y = .35; g.add(cap);
        // carrot sign post
        const post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, .9, 6), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: .8 }));
        post.position.set(.9, .45, .5); g.add(post);
        const board = new THREE.Mesh(new RoundedBoxGeometry(.42, .34, .08, 2, .04), new THREE.MeshStandardMaterial({ color: 0xd9b98a, roughness: .7 }));
        board.position.set(.9, .8, .5); g.add(board);
        const carrot = new THREE.Mesh(new THREE.ConeGeometry(.08, .26, 7), new THREE.MeshStandardMaterial({ color: 0xff7f3f, roughness: .5 }));
        carrot.position.set(.9, .72, .56); carrot.rotation.x = Math.PI; g.add(carrot);
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 5), new THREE.MeshStandardMaterial({ color: 0x4fae6a, roughness: .6 }));
        leaf.position.set(.9, .89, .55); g.add(leaf);
      } else if (kind === 'den') {
        const box = new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.1, 1.1, 2, .15), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: .7 }));
        box.position.y = .55; g.add(box);
        const hole = new THREE.Mesh(new THREE.CircleGeometry(.4, 12), new THREE.MeshBasicMaterial({ color: 0x241a14 }));
        hole.position.set(0, .45, .56); g.add(hole);
        const cap = new THREE.Mesh(new RoundedBoxGeometry(1.6, .25, 1.2, 2, .1), new THREE.MeshStandardMaterial({ color: 0xf4f8ff }));
        cap.position.y = 1.18; g.add(cap);
      } else if (kind === 'igloo') {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(.95, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xeef4fb, roughness: .6 }));
        g.add(dome);
        const hole = new THREE.Mesh(new THREE.SphereGeometry(.4, 10, 8), new THREE.MeshBasicMaterial({ color: 0x2a3444 }));
        hole.position.set(0, .1, .7); hole.scale.set(1, 1, .6); g.add(hole);
      } else { // barn
        const box = new THREE.Mesh(new RoundedBoxGeometry(1.8, 1.3, 1.4, 2, .12), new THREE.MeshStandardMaterial({ color: 0xd9534f, roughness: .6 }));
        box.position.y = .65; g.add(box);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, .8, 4), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 }));
        roof.position.y = 1.7; roof.rotation.y = Math.PI / 4; g.add(roof);
        const door = new THREE.Mesh(new RoundedBoxGeometry(.7, .85, .1, 1, .04), new THREE.MeshStandardMaterial({ color: 0x8a2e2a }));
        door.position.set(0, .43, .71); g.add(door);
      }
      // pulsing goal ring on the home cell
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.55, .07, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .85 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(hx, .35, hz); scene.add(ring);
      homes.push({ ring });
    }

    // ----- animals (1.4× bigger, each with a speech bubble showing its home icon) -----
    const animals = level.animals.map((a, i) => {
      const cr = makeCritter(a.type);
      cr.object.position.set(a.at[0], 0, a.at[1]); cr.object.scale.setScalar(1.4); scene.add(cr.object);
      const bubble = makeBubble(KIND[a.type]); scene.add(bubble);
      return { ...a, cr, bubble, state: 'wait', path: null, pi: 0, hopT: 0, homeI: i };
    });
    api.setHud(animals.map(a => EMOJI[a.type]).join(''));

    // ----- obstacles -----
    const balls = (level.snowballs || []).map(s => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(s.r, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .5 }));
      m.castShadow = true; scene.add(m); return { ...s, m, cool: 0 };
    });
    const axisTmp = V3();
    const snowmen = (level.snowmen || []).map(([x, z]) => makeSnowman(scene, x, z));

    // ----- the plow -----
    const plow = makePlow(); scene.add(plow.root);
    // soft colliders: trees, cottages, lamps, homes, the hill — a gentle push, no penalty
    const colliders = [];
    (level.decor.trees || []).forEach(([x, z, s]) => colliders.push({ x, z, r: .42 * s }));
    (level.decor.cottages || []).forEach(([x, z]) => colliders.push({ x, z, r: 1.55 }));
    (level.decor.lamps || []).forEach(([x, z]) => colliders.push({ x, z, r: .22 }));
    level.animals.forEach(a => colliders.push({ x: a.home[0] + a.homeDir[0] * 1.6, z: a.home[1] + a.homeDir[1] * 1.6, r: .7 }));
    if (level.hill) colliders.push({ x: level.hill[0], z: level.hill[1], r: 2.6 });
    const startPos = level.plow.start;
    const pos = V3(startPos[0], 0, startPos[1]);
    const velDir = V3(0, 0, -1);
    let heading = 0, v = 0, bladePos = pos.clone().add(V3(0, 0, -1.15)), shake = 0, slow = 0;
    plow.root.position.copy(pos);

    // camera focus: plow + a little toward the goal
    const focus = new THREE.Object3D(); scene.add(focus);
    const focusTarget = V3();

    // ----- clearing + combos -----
    let combo = 0, lastCell = null, lastStep = [0, 0];
    let heartDone = !level.heart, heartLeft = level.heart ? level.heart.length : 0;
    let won = false, winT = 0;
    const clearMark = (cx, cz) => {
      const c = cells.get(cx + ',' + cz);
      if (!c || c.cleared) return;
      c.cleared = true; hideTile(c); showDust(c); hideGhost(c);
      spawnPuff(V3(cx, .4, cz), 3);
      // combo: straight continuation?
      if (lastCell) {
        const st = [cx - lastCell.x, cz - lastCell.z];
        if (Math.abs(st[0]) + Math.abs(st[1]) === 1 && st[0] === lastStep[0] && st[1] === lastStep[1]) combo++;
        else combo = 1;
        lastStep = st;
      } else combo = 1;
      lastCell = { x: cx, z: cz };
      if (combo > 0 && combo % 6 === 0) { // long straight run — golden sparkle
        api.burst(V3(cx, .8, cz), [0xffd23f, 0xfff3b0, 0xffffff], 10);
        if (music) music.note(.9);
      } else if (music) music.note(.35);
      if (level.heart && !heartDone && heartSet.has(cx + ',' + cz)) {
        heartLeft--;
        if (heartLeft === 0) { // fireworks!
          heartDone = true;
          for (let k = 0; k < 5; k++) setTimeout(() => {
            api.burst(V3((Math.random() - .5) * 6, 4 + Math.random() * 3, (Math.random() - .5) * 6), [0xff6699, 0xffd23f, 0x66ddff, 0x99ff99], 26);
            api.sfx('star');
          }, k * 350);
          api.melody([659, 784, 988, 1319]);
        }
      }
      // connectivity: does any waiting animal now reach its home?
      for (const a of animals) {
        if (a.state !== 'wait') continue;
        const p = bfsPath(cells, a.at, a.home, c2 => c2.cleared);
        if (p) {
          a.state = 'going'; a.path = p; a.pi = 0; a.hopT = 0;
          a.cr.face(a.home[0] - a.at[0], a.home[1] - a.at[1]);
          api.burst(a.cr.object.position.clone().add(V3(0, 1, 0)), [0xff6699, 0xffa8c5], 10);
          if (music) music.note(1);
          api.setHud(animals.map(x => x.state === 'wait' ? EMOJI[x.type] : '💗').join(''));
        }
      }
    };
    const clearAt = (x, z) => {
      const cx = Math.round(x), cz = Math.round(z);
      if (Math.abs(x - cx) > .62 || Math.abs(z - cz) > .62) return;
      clearMark(cx, cz);
    };

    // ----- autoplay bot -----
    let route = null, rIdx = 0;
    const cellOf = (x, z) => cells.get(Math.round(x) + ',' + Math.round(z));
    function planRoute() {
      const a = animals.find(x => x.state === 'wait');
      if (!a) { route = null; return; }
      const pc = cellOf(pos.x, pos.z);
      let r = [];
      if (pc) { const p1 = bfsPath(cells, [pc.x, pc.z], a.at); if (p1) r = p1.slice(1); }
      const plan = bfsPath(cells, a.at, a.home) || [];
      r = r.concat(plan.slice(1)).filter(c => { const k = cells.get(c[0] + ',' + c[1]); return k && !k.cleared; });
      if (!r.length) r = [a.home];
      route = r; rIdx = 0;
    }

    // =================================================================
    let t = 0;
    return {
      update(dt, input) {
        t += dt;
        if (!music && api.audio) music = startMusic(api.audio, { mood: 'cozy' });
        const playing = api.playing;

        // ----- plow physics -----
        const ice = isIce(pos.x, pos.z);
        const maxV = 4.6 * (slow > 0 ? .5 : 1);
        const target = playing ? input.y * maxV : 0;
        v += clamp(target - v, -7 * dt, 5 * dt);
        if (Math.abs(v) < .02 && target === 0) v = 0;
        const steer = (playing ? input.x : 0) * 2.3 * (.4 + .6 * Math.min(1, Math.abs(v) / 2.2));
        heading += steer * dt;
        const fwd = V3(Math.sin(heading), 0, -Math.cos(heading));
        velDir.lerp(fwd, Math.min(1, dt * (ice ? 3 : 9))).normalize();
        pos.addScaledVector(velDir, v * dt);
        pos.x = clamp(pos.x, -B, B); pos.z = clamp(pos.z, -B, B);
        for (const c of colliders) { // soft bump out of trees & buildings
          const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + .6;
          if (d < min && d > .001) {
            pos.x = c.x + dx / d * min; pos.z = c.z + dz / d * min;
            if (Math.abs(v) > 2.5) { v *= .7; spawnPuff(V3(pos.x, .4, pos.z), 2, 1.2); }
          }
        }
        // blade drifts a little behind the plow in turns (momentum)
        bladePos.lerp(V3(pos.x + velDir.x * 1.15, 0, pos.z + velDir.z * 1.15), Math.min(1, dt * 10));
        plow.root.position.copy(pos);
        plow.root.rotation.y = heading;
        // gentle bounce + lean into turns
        plow.tilt.position.y = Math.abs(Math.sin(t * 9)) * .045 * Math.min(1, Math.abs(v) / 3);
        plow.tilt.rotation.z += ((-steer * .06) - plow.tilt.rotation.z) * Math.min(1, dt * 6);
        if (shake > 0) { shake -= dt; plow.tilt.rotation.z = Math.sin(t * 30) * .12 * shake; }
        plow.beaconM.emissiveIntensity = 0.4 + (Math.sin(t * 7) > 0 ? 1.4 : 0);
        // wheels spin + chunky tread bumps follow the rims
        const spin = v * dt / .34;
        plow.wheelSpin = (plow.wheelSpin || 0) + spin;
        for (let i = 0; i < 4; i++) {
          plow.wheels.getMatrixAt(i, m4.matrix); m4.matrix.decompose(m4.position, m4.quaternion, m4.scale);
          m4.rotateX(spin); m4.updateMatrix(); plow.wheels.setMatrixAt(i, m4.matrix);
        }
        plow.wheels.instanceMatrix.needsUpdate = true;
        for (let i = 0; i < 4; i++) for (let k = 0; k < plow.TREADS; k++) {
          const a = k * Math.PI / 3 + plow.wheelSpin;
          m4.position.set(plow.WHEELS[i][0], plow.WHEELS[i][1] + Math.cos(a) * .34, plow.WHEELS[i][2] + Math.sin(a) * .34);
          m4.rotation.set(0, 0, 0); m4.scale.set(1, 1, 1); m4.updateMatrix();
          plow.treads.setMatrixAt(i * plow.TREADS + k, m4.matrix);
        }
        plow.treads.instanceMatrix.needsUpdate = true;
        plow.kid.update(dt, Math.min(1, Math.abs(v) / 4));
        plow.kid.lookAt(null);
        // plowing: blade sweep clears cells (blade point + both wing tips)
        if (playing) {
          const side = V3(-velDir.z, 0, velDir.x);
          clearAt(bladePos.x, bladePos.z);
          clearAt(bladePos.x + side.x * .55, bladePos.z + side.z * .55);
          clearAt(bladePos.x - side.x * .55, bladePos.z - side.z * .55);
          if (Math.abs(v) > 1) for (const s of [-1, 1]) if (Math.random() < .45) spawnPuff(V3(bladePos.x + side.x * s * .6, .3, bladePos.z + side.z * s * .6), 1, 1.6);
          if (isIce(pos.x, pos.z) && Math.abs(v) > 2 && Math.random() < .3) spawnPuff(V3(pos.x, .2, pos.z), 1, .6);
        }
        slow = Math.max(0, slow - dt);

        // ----- animals + speech bubbles -----
        for (const a of animals) {
          const o = a.cr.object;
          a.bubble.visible = a.state !== 'home';
          if (a.bubble.visible) {
            a.bubble.position.set(o.position.x, 2.2 + Math.sin(t * 2.5 + a.homeI * 2) * .08, o.position.z);
            a.bubble.lookAt(api.camera.position);
          }
          if (a.state === 'wait') {
            a.cr.face(pos.x - o.position.x, pos.z - o.position.z);
            if (Math.random() < dt * .3) a.cr.update(dt * 3); // occasional excited wiggle
            else a.cr.update(dt);
          } else if (a.state === 'going') {
            const wp = a.path[Math.min(a.pi, a.path.length - 1)];
            const tx = wp[0], tz = wp[1];
            const dx = tx - o.position.x, dz = tz - o.position.z, d = Math.hypot(dx, dz);
            const sp = 2.6 * dt;
            if (d < sp) {
              o.position.set(tx, 0, tz); a.pi++;
              if (a.pi >= a.path.length) { // home!
                a.state = 'home'; a.cr.face(0, 1);
                homes[a.homeI].ring.visible = false;
                api.burst(o.position.clone().add(V3(0, 1.2, 0)), [0xff6699, 0xffa8c5, 0xffd23f], 18);
                api.sfx('star'); if (music) music.note(1.2);
                api.setHud(animals.map(x => x.state === 'wait' ? EMOJI[x.type] : '💗').join(''));
                if (animals.every(x => x.state === 'home') && !won) { won = true; winT = t + 1; }
              }
            } else {
              o.position.x += dx / d * sp; o.position.z += dz / d * sp;
              a.cr.face(dx, dz);
            }
            a.hopT += dt * 7;
            o.position.y = Math.max(0, Math.sin(a.hopT)) * .34;
            a.cr.update(dt, 1);
          } else { // home: happy hops
            a.hopT += dt * 4;
            o.position.y = Math.max(0, Math.sin(a.hopT)) * .18;
            a.cr.update(dt, .3);
            if (Math.random() < dt * .25) api.burst(o.position.clone().add(V3(0, 1.1, 0)), [0xff6699, 0xffa8c5], 3);
          }
        }
        if (won && t > winT) { api.win(); }

        // ----- goal rings pulse; ghost line breathes -----
        for (const h of homes) if (h.ring.visible) { const s = 1 + Math.sin(t * 4) * .12; h.ring.scale.set(s, s, 1); }
        if (ghost) ghost.material.opacity = .32 + Math.sin(t * 3) * .18;

        // ----- sparkles twinkle on the snow mounds -----
        for (let i = 0; i < sparkData.length; i++) {
          const s = sparkData[i];
          const k = s.c.cleared ? 0 : Math.max(0, Math.sin(t * 2.2 + s.ph));
          m4.position.set(s.x, s.y, s.z); m4.rotation.set(0, t * 1.5 + s.ph, 0);
          m4.scale.setScalar(k * k * k);
          m4.updateMatrix(); sparks.setMatrixAt(i, m4.matrix);
        }
        sparks.instanceMatrix.needsUpdate = true;

        // ----- fade tall things that sit between the camera and the plow -----
        {
          const cx = focus.position.x, cz = focus.position.z + 9;
          const ax = pos.x - cx, az = pos.z - cz, L2 = ax * ax + az * az;
          for (const f of faders) {
            let target = 1;
            if (f.z > pos.z - .6 && L2 > 1) {
              const tt = ((f.x - cx) * ax + (f.z - cz) * az) / L2;
              if (tt > .04 && tt < .97) {
                const d = Math.hypot(f.x - (cx + ax * tt), f.z - (cz + az * tt));
                if (d < f.r + .5 && f.h > 7 * (1 - tt)) target = .3;
              }
            }
            if (Math.abs(f.alpha - target) > .005) {
              f.alpha += (target - f.alpha) * Math.min(1, dt * 6);
              f.apply(f.alpha);
            }
          }
        }

        // ----- snowballs -----
        for (const b of balls) {
          b.cool = Math.max(0, b.cool - dt);
          const dx = b.to[0] - b.from[0], dz = b.to[1] - b.from[1], len = Math.hypot(dx, dz);
          const u = ((t * b.speed / len) + b.phase) % 1;
          b.m.position.set(b.from[0] + dx * u, b.r + Math.abs(Math.sin(t * 5 + b.phase * 9)) * .12, b.from[1] + dz * u);
          b.m.rotation.x -= b.speed * dt / b.r * Math.sign(dz || 1) * .4;
          b.m.rotation.z += b.speed * dt / b.r * Math.sign(dx || 1) * .4;
          if (playing && b.cool === 0 && b.m.position.distanceTo(pos) < b.r + .95 && api.hit()) {
            b.cool = 3; shake = .4; plow.kid.wobble();
            spawnPuff(b.m.position.clone(), 6, 2);
            b.phase = (b.phase + .5) % 1; // the snowball bounces back up the hill
          }
        }
        // ----- snowmen say hi -----
        for (const s of snowmen) {
          const d = s.g.position.distanceTo(pos);
          if (d < 1.5) {
            if (s.hi <= 0) { api.sfx('pop'); spawnPuff(s.g.position.clone().add(V3(0, .8, 0)), 4); api.burst(s.g.position.clone().add(V3(0, 1, 0)), 0xffffff, 6); }
            s.hi = .4; slow = .3;
          }
          s.hi = Math.max(0, s.hi - dt);
          const k = s.hi > 0 ? 1 + Math.sin(t * 20) * .12 : 1;
          s.g.scale.set(k, 2 - k, k);
        }

        // ----- particles: spray puffs -----
        for (let i = 0; i < PUFFS; i++) {
          const d = puffData[i];
          if (d.life > 0) {
            d.life -= dt; d.p.addScaledVector(d.v, dt); d.v.y -= 3 * dt;
            m4.position.copy(d.p); const s = Math.max(0, Math.min(1, d.life * 2)) * .16;
            m4.scale.set(s, s, s);
          } else m4.scale.set(0, 0, 0);
          m4.rotation.set(0, 0, 0); m4.updateMatrix(); puffs.setMatrixAt(i, m4.matrix);
        }
        puffs.instanceMatrix.needsUpdate = true;

        // ----- snowfall (recenters around the plow) -----
        for (let i = 0; i < FLAKES; i++) {
          const f = flakeData[i];
          f.y -= dt * (.7 + f.s * 6);
          if (f.y < 0) { f.y = 13; f.x = pos.x + (Math.random() - .5) * 36; f.z = pos.z + (Math.random() - .5) * 36; }
          let rx = f.x - pos.x; if (rx > 18) f.x -= 36; else if (rx < -18) f.x += 36;
          let rz = f.z - pos.z; if (rz > 18) f.z -= 36; else if (rz < -18) f.z += 36;
          m4.position.set(f.x + Math.sin(t * 1.3 + f.ph) * .4, f.y, f.z);
          m4.scale.set(f.s, f.s, f.s); m4.rotation.set(0, 0, 0); m4.updateMatrix(); flakes.setMatrixAt(i, m4.matrix);
        }
        flakes.instanceMatrix.needsUpdate = true;

        // ----- chimney smoke -----
        for (let i = 0; i < SM; i++) {
          const tip = chimneys[Math.floor(i / 2)];
          const u = (t * .3 + (i % 2) * .5) % 1;
          m4.position.set(tip.x + Math.sin(u * 5 + i) * .3 + u * .5, tip.y + u * 2.4, tip.z);
          const s = Math.sin(Math.PI * u) * .22 + .05;
          m4.scale.set(s, s, s); m4.rotation.set(0, 0, 0); m4.updateMatrix(); smoke.setMatrixAt(i, m4.matrix);
        }
        smoke.instanceMatrix.needsUpdate = true;

        // ----- camera: lead-follow, focus = plow + 30% toward the goal (capped) -----
        const goalA = animals.find(a => a.state === 'wait');
        const gp = goalA ? V3(goalA.home[0], 0, goalA.home[1]) : pos;
        focusTarget.set(gp.x - pos.x, 0, gp.z - pos.z);
        if (focusTarget.length() > 2.5) focusTarget.setLength(2.5);
        focus.position.set(pos.x + focusTarget.x * .3, 0, pos.z + focusTarget.z * .3);
        api.follow(focus, V3(0, 7, 9), .07);
      },

      autoplay() {
        if (!route) planRoute();
        if (!route) return { x: 0, y: 0, action: false };
        // advance waypoints
        while (rIdx < route.length) {
          const [cx, cz] = route[rIdx];
          if (Math.hypot(cx - pos.x, cz - pos.z) < .7) rIdx++;
          else break;
        }
        if (rIdx >= route.length) { route = null; return { x: 0, y: 0, action: false }; }
        const [tx, tz] = route[rIdx];
        const dx = tx - pos.x, dz = tz - pos.z;
        const dist = Math.hypot(dx, dz);
        const want = Math.atan2(dx, -dz);
        const diff = wrapA(want - heading);
        const ice = isIce(pos.x, pos.z);
        const x = clamp(diff * 2.2, -1, 1);
        // slow down for corners and near waypoints so the plow doesn't orbit them
        let y = 1;
        const ad = Math.abs(diff);
        if (ad > 1.1) y = .12;
        else if (ad > .45) y = .35;
        else if (dist < 1.6) y = .6;
        if (ice) y = Math.min(y, .5);
        return { x, y, action: false };
      },
    };
  },
});