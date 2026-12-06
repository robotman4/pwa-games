// Bumble Garden — extra scenery pieces for levels 6–10 (task 005).
// Everything here is built from three.js primitives; callers pass in groundY() and get back
// small objects with an optional update(dt, t).
import { THREE } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';

const M = (c, e = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...e });
const SPH = new THREE.SphereGeometry(1, 10, 8);
const SPH_LO = new THREE.SphereGeometry(1, 8, 6);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8);
const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), SV = new THREE.Vector3(), PV = new THREE.Vector3(), EE = new THREE.Euler();
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- level 6: vegetable patch + scarecrow
export function addVegetablePatch(scene, groundY, px = 13, pz = 4.5) {
  const cx = px, cz = pz;
  const rowZ = [cz - 2.5, cz, cz + 2.5];
  // soil rows
  const soil = new THREE.InstancedMesh(new RoundedBoxGeometry(11.5, .3, .9, 2, .1), M(0x6b4a32, { roughness: 1 }), 3);
  rowZ.forEach((z, i) => { PV.set(cx, groundY(cx, z) + .08, z); QQ.identity(); SV.set(1, 1, 1); soil.setMatrixAt(i, M4.compose(PV, QQ, SV)); });
  soil.receiveShadow = true; scene.add(soil);
  // cabbages: round green balls with a lighter heart
  const nCab = 7, cab = new THREE.InstancedMesh(SPH_LO, M(0x58b84c, { roughness: .65 }), nCab);
  const cabH = new THREE.InstancedMesh(SPH_LO, M(0x8fd96a, { roughness: .6 }), nCab);
  for (let i = 0; i < nCab; i++) {
    const x = cx - 4.5 + i * 1.5, z = rowZ[0], y = groundY(x, z);
    PV.set(x, y + .34, z); QQ.identity(); SV.set(.45, .36, .45); cab.setMatrixAt(i, M4.compose(PV, QQ, SV));
    PV.set(x, y + .44, z); SV.set(.24, .2, .24); cabH.setMatrixAt(i, M4.compose(PV, QQ, SV));
  }
  cab.castShadow = true; scene.add(cab, cabH);
  // carrots: orange shoulder poking out + green tuft
  const nCar = 9, car = new THREE.InstancedMesh(new THREE.ConeGeometry(.16, .3, 7), M(0xff8c42, { roughness: .6 }), nCar);
  const tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(.14, .34, 5), M(0x4faf46, { roughness: .7 }), nCar);
  for (let i = 0; i < nCar; i++) {
    const x = cx - 4.8 + i * 1.2, z = rowZ[1], y = groundY(x, z);
    PV.set(x, y + .22, z); QQ.setFromEuler(EE.set(Math.PI, 0, 0)); SV.set(1, 1, 1); car.setMatrixAt(i, M4.compose(PV, QQ, SV));
    QQ.setFromEuler(EE.set(rnd(-.2, .2), rnd(0, 6), rnd(-.2, .2)));
    PV.set(x, y + .45, z); SV.set(1, 1, 1); tuft.setMatrixAt(i, M4.compose(PV, QQ, SV));
  }
  scene.add(car, tuft);
  // pumpkins: squashed orange balls + stubby stems
  const nPum = 5, pum = new THREE.InstancedMesh(SPH_LO, M(0xff9d2e, { roughness: .55 }), nPum);
  const stem = new THREE.InstancedMesh(CYL, M(0x7a5230, { roughness: .9 }), nPum);
  for (let i = 0; i < nPum; i++) {
    const x = cx - 4 + i * 2, z = rowZ[2], y = groundY(x, z);
    PV.set(x, y + .38, z); QQ.identity(); SV.set(.55, .4, .55); pum.setMatrixAt(i, M4.compose(PV, QQ, SV));
    PV.set(x, y + .78, z); SV.set(.07, .18, .07); stem.setMatrixAt(i, M4.compose(PV, QQ, SV));
  }
  pum.castShadow = true; scene.add(pum, stem);
  // friendly scarecrow — the right arm waves hello
  const g = new THREE.Group(); g.position.set(cx + 7, groundY(cx + 7, cz), cz); g.rotation.y = -.4; scene.add(g);
  const woodM = M(0xb98a5a, { roughness: .9 });
  const post = new THREE.Mesh(CYL, woodM); post.scale.set(.09, 2.4, .09); post.position.y = 1.2; g.add(post);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .8, 2, 6), woodM);
  armL.rotation.z = Math.PI / 2; armL.position.set(-.55, 1.7, 0); g.add(armL);
  const armR = new THREE.Group(); armR.position.set(.2, 1.85, 0); g.add(armR);
  const armRm = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .8, 2, 6), woodM);
  armRm.rotation.z = Math.PI / 2 - .5; armRm.position.set(.5, .22, 0); armR.add(armRm);
  const shirt = new THREE.Mesh(new RoundedBoxGeometry(.7, .8, .4, 3, .16), M(0xe8574a, { roughness: .7 }));
  shirt.position.y = 1.55; g.add(shirt);
  const head = new THREE.Mesh(SPH, M(0xf5d9a8, { roughness: .7 })); head.scale.setScalar(.3); head.position.y = 2.25; g.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(.42, .45, 8), M(0xffd23f, { roughness: .7 })); hat.position.y = 2.62; g.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .05, 10), M(0xffd23f, { roughness: .7 })); brim.position.y = 2.44; g.add(brim);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(SPH_LO, M(0x33272a)); e.scale.setScalar(.04); e.position.set(s * .1, 2.3, .27); g.add(e); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.05, .18, 6), M(0xff8c42)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.2, .32); g.add(nose);
  g.traverse(o => o.castShadow = true);
  return { update(dt, t) { armR.rotation.z = Math.sin(t * 3) * .5 - .2; g.rotation.z = Math.sin(t * 1.2) * .02; }, occluders: [g] };
}

// ---------------------------------------------------------------- level 7: glass greenhouse (door on +z side)
export function addGreenhouse(scene, groundY, cx, cz) {
  const W = 8, D = 6, H = 2.8, doorW = 1.8;
  const gy = groundY(cx, cz);
  const g = new THREE.Group(); g.position.set(cx, gy, cz); scene.add(g);
  const glassM = M(0xbfeaff, { roughness: .08, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false });
  const frameM = M(0xffffff, { roughness: .4 });
  // slab
  const slab = new THREE.Mesh(new RoundedBoxGeometry(W + .6, .25, D + .6, 2, .08), M(0xcfc8bd, { roughness: .9 }));
  slab.position.y = .05; slab.receiveShadow = true; g.add(slab);
  const pane = (w, h, x, y, z, ry = 0, rx = 0) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassM);
    p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.castShadow = false; g.add(p); return p;
  };
  const bar = (w, h, d, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameM); b.position.set(x, y, z); b.castShadow = true; g.add(b); };
  // walls: back, sides, front split around the door gap
  pane(W, H, 0, H / 2, -D / 2);
  pane(D, H, -W / 2, H / 2, 0, Math.PI / 2);
  pane(D, H, W / 2, H / 2, 0, Math.PI / 2);
  const side = (W - doorW) / 2;
  pane(side, H, -(doorW / 2 + side / 2), H / 2, D / 2);
  pane(side, H, doorW / 2 + side / 2, H / 2, D / 2);
  // pitched glass roof (two slanted panes) + gable triangles
  const slope = Math.atan2(1.4, W / 2), len = Math.hypot(W / 2, 1.4);
  const ZAX = new THREE.Vector3(0, 0, 1);
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(len, D), glassM);
    r.position.set(s * W / 4, H + .7, 0);
    r.rotation.x = -Math.PI / 2;
    r.rotateOnWorldAxis(ZAX, -s * slope); // tilt up toward the ridge
    r.castShadow = false; g.add(r);
  }
  const tri = new THREE.Shape(); tri.moveTo(-W / 2, 0); tri.lineTo(W / 2, 0); tri.lineTo(0, 1.4); tri.closePath();
  for (const s of [-1, 1]) {
    const gm = new THREE.Mesh(new THREE.ShapeGeometry(tri), glassM);
    gm.position.set(0, H, s * D / 2); if (s < 0) gm.rotation.y = Math.PI; gm.castShadow = false; g.add(gm);
  }
  // frame: corner posts, eave rails, ridge, door frame + an open door panel
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2], [-doorW / 2, D / 2], [doorW / 2, D / 2]])
    bar(.12, H, .12, x, H / 2, z);
  bar(W + .1, .12, .12, 0, H, -D / 2); bar(W + .1, .12, .12, 0, H, D / 2);
  bar(.12, .12, D + .1, -W / 2, H, 0); bar(.12, .12, D + .1, W / 2, H, 0);
  bar(W + .1, .12, .12, 0, H + 1.4, 0);
  bar(doorW + .3, .12, .12, 0, H - .3, D / 2); // door lintel
  const door = new THREE.Group(); door.position.set(-doorW / 2, 0, D / 2); door.rotation.y = -.9; g.add(door);
  const dp = new THREE.Mesh(new THREE.PlaneGeometry(doorW, H - .35), glassM); dp.position.set(doorW / 2, (H - .35) / 2 + .1, 0); dp.castShadow = false; door.add(dp);
  const df1 = new THREE.Mesh(new THREE.BoxGeometry(doorW, .1, .08), frameM); df1.position.set(doorW / 2, H - .3, 0); door.add(df1);
  const df2 = df1.clone(); df2.position.y = .15; door.add(df2);
  // shelves with potted flowers along the back wall
  const shelfM = M(0xb98a5a, { roughness: .85 });
  for (const h of [.9, 1.7]) { const s = new THREE.Mesh(new THREE.BoxGeometry(W - 1.6, .08, .7), shelfM); s.position.set(0, h, -D / 2 + .5); s.castShadow = true; g.add(s); }
  const pots = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .12, .22, 8), M(0xd97a4a, { roughness: .8 }), 16);
  const blooms = new THREE.InstancedMesh(SPH_LO, M(0xffffff, { roughness: .55 }), 16);
  const bc = new THREE.Color();
  let pi = 0;
  for (const h of [.9, 1.7]) for (let i = 0; i < 8; i++) {
    const x = -W / 2 + 1.3 + i * ((W - 2.6) / 7), y = groundY(cx + x, cz - D / 2 + .5) - gy + h;
    PV.set(x, y + .11, -D / 2 + .5); QQ.identity(); SV.set(1, 1, 1); pots.setMatrixAt(pi, M4.compose(PV, QQ, SV));
    PV.set(x, y + .32, -D / 2 + .5); SV.set(.17, .15, .17); blooms.setMatrixAt(pi, M4.compose(PV, QQ, SV));
    bc.setHex([0xff7ab6, 0xffd23f, 0xb98aff, 0x6ab7ff][i % 4]); blooms.setColorAt(pi, bc); pi++;
  }
  pots.castShadow = true; g.add(pots, blooms); // pots live in greenhouse-local space
  return { g };
}

// ---------------------------------------------------------------- level 9: tall sunflower ring
export function addSunflowers(scene, groundY, avoid = [], clear = () => true) {
  const spots = [];
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * Math.PI * 2, r = 26 + rnd(-.8, .8);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
    if (!clear(x, z, 3)) continue;
    spots.push([x, z]);
  }
  const n = spots.length;
  const stems = new THREE.InstancedMesh(CYL, M(0x3f9a3a, { roughness: .6 }), n);
  const petals = new THREE.InstancedMesh(SPH_LO, M(0xffd23f, { roughness: .55 }), n * 8);
  const centers = new THREE.InstancedMesh(SPH_LO, M(0x7a4a20, { roughness: .9 }), n);
  const pc = new THREE.Color(); let k = 0;
  spots.forEach(([x, z], i) => {
    const y = groundY(x, z), h = 2.6 + (i % 3) * .5;
    PV.set(x, y + h / 2, z); QQ.setFromEuler(EE.set(0, 0, rnd(-.06, .06))); SV.set(.07, h, .07); stems.setMatrixAt(i, M4.compose(PV, QQ, SV));
    for (let p = 0; p < 8; p++) {
      const a2 = p / 8 * Math.PI * 2;
      PV.set(x + Math.cos(a2) * .34, y + h + Math.sin(a2) * .34, z + .12);
      QQ.setFromEuler(EE.set(0, 0, a2)); SV.set(.24, .1, .05); petals.setMatrixAt(k, M4.compose(PV, QQ, SV)); k++;
    }
    PV.set(x, y + h, z + .16); QQ.identity(); SV.setScalar(.2); centers.setMatrixAt(i, M4.compose(PV, QQ, SV));
  });
  stems.castShadow = true; petals.castShadow = true; scene.add(stems, petals, centers);
}

// ---------------------------------------------------------------- level 10: party bunting
export function addBunting(scene, groundY, shed = [-16, -14]) {
  // garlands around the garden edge (they must not cross the bee's flight space)
  const strings = [
    [[-31, -31], [31, -31]],
    [[-31, -31], [-31, 31]],
    [[31, -31], [31, 31]],
    [[shed[0], shed[1] < 0 ? -31 : 31], [shed[0], shed[1]]], // tail from the fence to the shed roof area
  ];
  const flagM = M(0xffffff, { roughness: .6, side: THREE.DoubleSide });
  const flags = new THREE.InstancedMesh(new THREE.ConeGeometry(.17, .34, 4), flagM, strings.length * 14);
  const fc = new THREE.Color(); let fi = 0;
  const tubeM = M(0xffffff, { roughness: .8 });
  for (const [[x0, z0], [x1, z1]] of strings) {
    const y0 = groundY(x0, z0) + 3.6, y1 = groundY(x1, z1) + 3.6;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x0, y0, z0),
      new THREE.Vector3((x0 + x1) / 2, Math.min(y0, y1) - 1, (z0 + z1) / 2),
      new THREE.Vector3(x1, y1, z1),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, .025, 4), tubeM);
    tube.castShadow = false; scene.add(tube);
    for (let i = 1; i <= 14; i++) {
      const p = curve.getPoint(i / 15);
      PV.set(p.x, p.y - .17, p.z); QQ.setFromEuler(EE.set(Math.PI, rnd(-.3, .3), 0)); SV.set(1, 1, 1);
      flags.setMatrixAt(fi, M4.compose(PV, QQ, SV));
      fc.setHex([0xff7ab6, 0xffd23f, 0xb98aff, 0x6ab7ff, 0x7ce87c][i % 5]); flags.setColorAt(fi, fc); fi++;
    }
  }
  flags.count = fi; scene.add(flags);
}

// ---------------------------------------------------------------- level 8: fireflies
export function addFireflies(scene) {
  const N = 56;
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(.06, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xd9ff8a, transparent: true, opacity: .9 }), N);
  im.frustumCulled = false; scene.add(im);
  const f = [];
  for (let i = 0; i < N; i++) f.push({ x: rnd(-28, 28), y: .6 + Math.random() * 3, z: rnd(-28, 28), ph: Math.random() * 9 });
  return { update(t) {
    for (let i = 0; i < N; i++) { const o = f[i];
      PV.set(o.x + Math.sin(t * .7 + o.ph) * 1.6, o.y + Math.sin(t * 1.1 + o.ph * 2) * .5, o.z + Math.cos(t * .5 + o.ph) * 1.6);
      QQ.identity(); SV.setScalar(.6 + Math.max(0, Math.sin(t * 2.4 + o.ph * 3)) * .8);
      im.setMatrixAt(i, M4.compose(PV, QQ, SV)); }
    im.instanceMatrix.needsUpdate = true;
  } };
}

// ---------------------------------------------------------------- sunset light tint (level 8)
export function tintSunset(scene) {
  scene.traverse(o => {
    if (o.isHemisphereLight) { o.color.set(0xffd9b8); o.groundColor.set(0x9a6a50); o.intensity = 1.3; }
    if (o.isDirectionalLight) { o.color.set(0xffb066); o.intensity = 1.5; }
  });
}

// ---------------------------------------------------------------- the bird that lands in the bath
export function makeBird(scene) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const body = new THREE.Mesh(SPH, M(0x6ab7ff, { roughness: .5 })); body.scale.set(.2, .18, .26); g.add(body);
  const head = new THREE.Mesh(SPH, M(0x6ab7ff, { roughness: .5 })); head.scale.setScalar(.14); head.position.set(0, .18, .16); g.add(head);
  const belly = new THREE.Mesh(SPH_LO, M(0xfff0da)); belly.scale.set(.15, .12, .18); belly.position.set(0, -.06, .06); g.add(belly);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.045, .12, 6), M(0xff9d2e)); beak.rotation.x = Math.PI / 2; beak.position.set(0, .16, .32); g.add(beak);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(SPH_LO, M(0x222233)); e.scale.setScalar(.025); e.position.set(s * .07, .22, .26); g.add(e); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.07, .2, 5), M(0x5a9fe0)); tail.rotation.x = -Math.PI / 2.4; tail.position.set(0, .06, -.26); g.add(tail);
  const wings = [-1, 1].map(s => { const w = new THREE.Mesh(SPH_LO, M(0x5a9fe0)); w.scale.set(.05, .12, .18); w.position.set(s * .18, .05, 0); g.add(w); return w; });
  g.traverse(o => o.castShadow = false);
  return { g, wings };
}
// ---------------------------------------------------------------- task 006: path shapes (seeded per level)
// Control points for the pebble path. 'bridge' crosses the level-4 pond (11, 5, r4.5);
// 'loop' circles a tree at (0.5, -4); gate shapes end at a little fence gate.
export const PATH_SHAPES = {
  loop: [[-22, -19], [-13, -14], [-6, -11], [-3.5, -6], [0.5, -2.5], [4.5, -6], [6, -12], [1, -14.5], [-3.5, -10], [-1.5, -3], [4, 3], [13, 8], [22, 13]],
  s1:   [[-22, -17], [-12, -11], [-6, -3], [-9, 6], [0, 10], [10, 8], [16, 14], [23, 20]],
  s2:   [[-22, 16], [-13, 10], [-16, 1], [-9, -6], [1, -7], [9, -13], [19, -17]],
  s3:   [[22, -17], [12, -11], [6, -3], [9, 6], [0, 10], [-10, 8], [-16, 14], [-23, 20]],
  s4:   [[22, 16], [13, 10], [16, 1], [9, -6], [-1, -7], [-9, -13], [-19, -17]],
  gate: [[-22, 17], [-13, 11], [-4, 6], [4, 0], [13, -6], [20, -11], [26, -15]],
  gate2: [[22, 17], [13, 11], [4, 6], [-4, 0], [-13, -6], [-20, -11], [-26, -15]],
  bridge: [[-20, -14], [-12, -7], [-4, -2], [3, 2], [7, 4], [11, 5], [15, 8], [18, 11], [22, 15]],
  gh:   [[13, 20], [13, 14], [13, 8], [13, 4.2]],
};
// which shape each level takes (level 7 walks straight up to the greenhouse door)
export const PATH_ORDER = ['loop', 'gate', 's1', 'bridge', 's2', 'loop', 'gh', 'gate2', 's3', 's4'];

// ---------------------------------------------------------------- task 006: hero features
export function addHero(scene, groundY, kind, opts = {}) {
  const { x = 0, z = 0, ry = 0, pond = null } = opts;
  if (kind === 'ducks') return addDucks(scene, pond || [0, 0, 4]);
  const g = new THREE.Group(); g.position.set(x, groundY(x, z), z); g.rotation.y = ry; scene.add(g);
  let update = null;
  if (kind === 'hive') update = addHive(g);
  else if (kind === 'apple') update = addAppleTree(g);
  else if (kind === 'swing') update = addSwing(g);
  else if (kind === 'arch') addRoseArch(g);
  else if (kind === 'laundry') update = addLaundry(g);
  return { g, update: update || (() => {}) };
}

// a beehive home: stacked straw tiers, cone roof, dark doorway, two idle bees buzzing by
function addHive(g) {
  const straw = M(0xf2bd4d, { roughness: .8 });
  for (const [w, h, y] of [[2, .72, .5], [1.72, .66, 1.16], [1.4, .6, 1.76]]) {
    const t = new THREE.Mesh(new RoundedBoxGeometry(w, h, w * .8, 3, .22), straw);
    t.position.y = y; g.add(t);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, .75, 8), M(0xe8574a, { roughness: .6 }));
  roof.position.y = 2.4; g.add(roof);
  const door = new THREE.Mesh(SPH_LO, M(0x4a3320, { roughness: 1 }));
  door.scale.set(.22, .26, .1); door.position.set(0, .48, .78); g.add(door);
  const porch = new THREE.Mesh(new RoundedBoxGeometry(.55, .07, .5, 2, .03), M(0xb98a5a, { roughness: .9 }));
  porch.position.set(0, .3, .95); g.add(porch);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(CYL, M(0xb98a5a)); leg.scale.set(.05, .3, .05); leg.position.set(s * .8, .15, .6); g.add(leg); }
  const bees = [];
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Mesh(SPH_LO, M(0xffcf3f, { roughness: .6 }));
    b.scale.setScalar(.09); g.add(b); bees.push(b);
  }
  g.traverse(o => o.castShadow = true);
  return (dt, t) => {
    bees.forEach((b, i) => {
      const a = t * 2.4 + i * 3.1;
      b.position.set(Math.cos(a) * 1.1, 1.4 + Math.sin(t * 3.3 + i) * .3, Math.sin(a) * 1.1 + .4);
    });
  };
}

// apple tree: fat canopy, red apples on the branches + 5 apples that drop, bounce and pop back up
function addAppleTree(g) {
  const trunk = new THREE.Mesh(CYL, M(0x9a6a3e, { roughness: .9 }));
  trunk.scale.set(.35, 2.8, .35); trunk.position.y = 1.4; g.add(trunk);
  const canopy = [[0, 3.6, 0, 2], [1.1, 3.1, .5, 1.5], [-1, 3.2, -.4, 1.6], [.2, 4.6, -.2, 1.3]];
  for (const [x, y, z, r] of canopy) { const s = new THREE.Mesh(SPH, M(0x4aa844, { roughness: .7 })); s.scale.setScalar(r); s.position.set(x, y, z); g.add(s); }
  const onTree = new THREE.InstancedMesh(SPH_LO, M(0xe83a3a, { roughness: .4 }), 10);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4, r = 1.6 + (i % 3) * .3;
    PV.set(Math.cos(a) * r, 3.2 + (i % 4) * .6, Math.sin(a) * r); QQ.identity(); SV.setScalar(.14);
    onTree.setMatrixAt(i, M4.compose(PV, QQ, SV));
  }
  onTree.castShadow = true; g.add(onTree);
  const fallers = [];
  for (let i = 0; i < 5; i++) {
    const a = new THREE.Mesh(SPH_LO, M(0xe83a3a, { roughness: .4 }));
    a.scale.setScalar(.15); a.castShadow = true; g.add(a);
    fallers.push({ m: a, x: (i - 2) * .7 + rnd(-.2, .2), z: rnd(-.6, .6), ph: i * 1.4, y: 3.4, rest: 0 });
  }
  return (dt, t) => {
    for (const f of fallers) {
      const cyc = (t * .55 + f.ph) % 3.2; // fall (0–.8) → lie (0.8–2.4) → pop back (2.4–3.2)
      if (cyc < .8) { f.y = 3.4 - cyc / .8 * 3.2; f.m.rotation.x += dt * 6; }
      else if (cyc < 2.4) f.y = .15;
      else f.y = .15 + (cyc - 2.4) / .8 * 3.2;
      f.m.position.set(f.x, f.y, f.z);
    }
    g.rotation.z = Math.sin(t * .8) * .008;
  };
}

// big tree with a branch and a swaying rope swing
function addSwing(g) {
  const trunk = new THREE.Mesh(CYL, M(0x9a6a3e, { roughness: .9 }));
  trunk.scale.set(.4, 3.4, .4); trunk.position.y = 1.7; g.add(trunk);
  for (const [x, y, z, r] of [[0, 4.2, 0, 2.1], [1.4, 3.7, .6, 1.4], [-1.2, 3.8, -.5, 1.5], [0, 5.4, .1, 1.2]]) {
    const s = new THREE.Mesh(SPH, M(0x58b84c, { roughness: .7 })); s.scale.setScalar(r); s.position.set(x, y, z); g.add(s);
  }
  const woodM = M(0xb98a5a, { roughness: .85 });
  const branch = new THREE.Mesh(CYL, woodM);
  branch.scale.set(.13, 1.8, .13); branch.position.set(1.3, 2.9, 0); branch.rotation.z = Math.PI / 2 - .35; g.add(branch);
  const pivot = new THREE.Group(); pivot.position.set(1.9, 2.85, 0); g.add(pivot);
  const ropeM = M(0xd9c08a, { roughness: .9 });
  for (const s of [-1, 1]) { const r = new THREE.Mesh(CYL, ropeM); r.scale.set(.03, 1.7, .03); r.position.set(0, -.85, s * .3); pivot.add(r); }
  const seat = new THREE.Mesh(new RoundedBoxGeometry(.3, .08, .85, 2, .03), M(0xe8574a, { roughness: .6 }));
  seat.position.set(0, -1.72, 0); pivot.add(seat);
  g.traverse(o => o.castShadow = true);
  return (dt, t) => { pivot.rotation.z = Math.sin(t * 1.4) * .28; };
}

// wooden arch covered in pink roses (spans the path)
function addRoseArch(g) {
  const woodM = M(0xfff6e0, { roughness: .5 });
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(CYL, woodM);
    post.scale.set(.1, 2.5, .1); post.position.set(s * 1.35, 1.25, 0); g.add(post);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.35, .1, 6, 14, Math.PI), woodM);
  arch.position.y = 2.5; g.add(arch);
  const roses = new THREE.InstancedMesh(SPH_LO, M(0xff7ab6, { roughness: .5 }), 16);
  const leaves = new THREE.InstancedMesh(SPH_LO, M(0x4faf46, { roughness: .7 }), 12);
  const rc = new THREE.Color();
  for (let i = 0; i < 16; i++) {
    const a = i / 15 * Math.PI;
    const r = 1.35 + rnd(-.08, .12);
    PV.set(Math.cos(a) * r, 2.5 + Math.sin(a) * r + rnd(-.1, .1), rnd(-.12, .12));
    QQ.identity(); SV.setScalar(rnd(.13, .2)); roses.setMatrixAt(i, M4.compose(PV, QQ, SV));
    rc.setHex([0xff7ab6, 0xff9dc6, 0xff5a9e][i % 3]); roses.setColorAt(i, rc);
  }
  for (let i = 0; i < 12; i++) {
    const a = rnd(0, Math.PI);
    PV.set(Math.cos(a) * 1.35 + rnd(-.15, .15), 2.5 + Math.sin(a) * 1.35 + rnd(-.2, .1), rnd(-.15, .15));
    QQ.identity(); SV.set(.14, .07, .1); leaves.setMatrixAt(i, M4.compose(PV, QQ, SV));
  }
  roses.castShadow = true; g.add(roses, leaves);
}

// washing line with colorful laundry swaying in the breeze
function addLaundry(g) {
  const poleM = M(0xb98a5a, { roughness: .85 });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(CYL, poleM); p.scale.set(.09, 2.6, .09); p.position.set(s * 2.3, 1.3, 0); g.add(p);
  }
  const line = new THREE.Mesh(CYL, M(0xffffff, { roughness: .6 }));
  line.scale.set(.02, 4.6, .02); line.rotation.z = Math.PI / 2; line.position.y = 2.45; g.add(line);
  const cloths = [];
  const cols = [0xff7ab6, 0xffd23f, 0x6ab7ff, 0xfff6e0, 0xb98aff];
  cols.forEach((c, i) => {
    const piv = new THREE.Group(); piv.position.set(-1.6 + i * .8, 2.42, 0); g.add(piv);
    const cloth = new THREE.Mesh(new RoundedBoxGeometry(.55, .72, .05, 2, .02), M(c, { roughness: .7 }));
    cloth.position.y = -.4; piv.add(cloth);
    cloths.push(piv);
  });
  g.traverse(o => o.castShadow = true);
  return (dt, t) => { cloths.forEach((p, i) => { p.rotation.x = Math.sin(t * 2 + i * 1.3) * .16; p.rotation.z = Math.sin(t * 1.4 + i) * .06; }); };
}

// two ducks paddling slow circles on the pond
function addDucks(scene, [px, pz, pr]) {
  const ducks = [];
  for (let i = 0; i < 2; i++) {
    const d = new THREE.Group(); scene.add(d);
    const body = new THREE.Mesh(SPH, M(i ? 0xffffff : 0xfff0b0, { roughness: .6 }));
    body.scale.set(.32, .26, .42); body.position.y = .1; d.add(body);
    const head = new THREE.Mesh(SPH, M(i ? 0xffffff : 0xfff0b0, { roughness: .6 }));
    head.scale.setScalar(.19); head.position.set(0, .42, .28); d.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(.07, .18, 6), M(0xff9d2e, { roughness: .5 }));
    beak.rotation.x = Math.PI / 2; beak.position.set(0, .4, .48); d.add(beak);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(SPH_LO, M(0x222233)); e.scale.setScalar(.035); e.position.set(s * .1, .48, .38); d.add(e); }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(.1, .22, 5), M(i ? 0xffffff : 0xfff0b0));
    tail.rotation.x = -Math.PI / 2.5; tail.position.set(0, .22, -.4); d.add(tail);
    d.traverse(o => o.castShadow = false);
    ducks.push(d);
  }
  return { update(dt, t) {
    ducks.forEach((d, i) => {
      const a = t * .35 + i * Math.PI, r = pr * .5;
      d.position.set(px + Math.cos(a) * r, -.1 + Math.sin(t * 2 + i) * .03, pz + Math.sin(a) * r);
      d.rotation.y = -a; // paddle head-first along the circle
    });
  } };
}

// ================================================================ task 006: base layout pieces
// (moved out of game.js so it stays slim — each level composes a different garden from these)

const addM = (geo, m, x = 0, y = 0, z = 0, parent) => {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
};

// winding stone path (instanced pebbles along a spline); 'bridge' crosses the pond on a
// wooden bridge, gate shapes end in a fence gate, 'loop' circles a tree. Returns the points.
export function buildPath(scene, groundY, mat, kind, pond) {
  const curve = new THREE.CatmullRomCurve3(PATH_SHAPES[kind].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const pts = curve.getPoints(46);
  const onPond = (x, z) => !!pond && Math.hypot(x - pond[0], z - pond[1]) < pond[2] + 1.2;
  const bridge = pts.map(p => onPond(p.x, p.z)); // points over the pond become bridge planks
  const land = pts.map((p, i) => ({ p, i })).filter(o => !bridge[o.i]);
  const im = new THREE.InstancedMesh(CYL, mat(0xcfc8bd, { roughness: .9 }), land.length * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
  let i = 0;
  for (const { p } of land) for (const side of [-.4, .4]) {
    pos.set(p.x + side + Math.sin(i * 2.7) * .25, groundY(p.x, p.z) + .05, p.z + Math.cos(i * 1.9) * .3);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i); s.set(.42, .1, .34);
    im.setMatrixAt(i, m4.compose(pos, q, s)); i++;
  }
  im.receiveShadow = true; scene.add(im);
  // wooden bridge over the pond: planks + railing posts
  const bIdx = pts.map((p, j) => bridge[j] ? j : -1).filter(j => j >= 0);
  if (bIdx.length) {
    const dirOf = (j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    const planks = new THREE.InstancedMesh(new RoundedBoxGeometry(1.25, .09, .42, 2, .03), mat(0xb98a5a, { roughness: .85 }), bIdx.length);
    const posts = new THREE.InstancedMesh(CYL, mat(0x9a6a3e, { roughness: .8 }), bIdx.length * 2);
    let pi = 0;
    for (const j of bIdx) {
      const { x, z } = pts[j], [dx, dz] = dirOf(j);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz));
      pos.set(x, .32, z); s.set(1, 1, 1); planks.setMatrixAt(pi, m4.compose(pos, q, s));
      for (const sd of [-1, 1]) {
        q.identity(); s.set(.06, .8, .06);
        pos.set(x + dz * .62 * sd, .62, z - dx * .62 * sd); posts.setMatrixAt(pi, m4.compose(pos, q, s));
      }
      pi++;
    }
    planks.castShadow = true; posts.castShadow = true; scene.add(planks, posts);
  }
  // little white gate where the path meets the fence
  if (kind === 'gate' || kind === 'gate2') {
    const a = pts[40], b = pts[43] || pts[42];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
    const gateM = mat(0xffffff, { roughness: .45 });
    for (const sd of [-1, 1]) {
      const gx = a.x + nx * 1.5 * sd, gz = a.z + nz * 1.5 * sd;
      const post = new THREE.Mesh(CYL, gateM);
      post.scale.set(.13, 2.7, .13); post.position.set(gx, groundY(gx, gz) + 1.35, gz);
      post.castShadow = true; scene.add(post);
    }
    const bar = new THREE.Mesh(new RoundedBoxGeometry(3.4, .3, .18, 2, .06), gateM);
    bar.position.set(a.x, groundY(a.x, a.z) + 2.75, a.z);
    bar.rotation.y = Math.atan2(dx, dz); bar.castShadow = true; scene.add(bar);
  }
  // leafy tree in the middle of the loop path (returned so the camera-fade can ghost it)
  let treeG = null;
  if (kind === 'loop') {
    const ty = groundY(.5, -4);
    treeG = new THREE.Group(); treeG.position.set(.5, ty, -4); scene.add(treeG);
    const trunk = new THREE.Mesh(CYL, mat(0x9a6a3e, { roughness: .9 }));
    trunk.scale.set(.34, 2.6, .34); trunk.position.y = 1.3; trunk.castShadow = true; treeG.add(trunk);
    for (const [ox, oy, oz, r] of [[0, 3.4, 0, 1.9], [1, 2.9, .4, 1.3], [-.9, 3, -.3, 1.4]]) {
      const s2 = new THREE.Mesh(SPH, mat(0x58b84c, { roughness: .7 }));
      s2.scale.setScalar(r); s2.position.set(ox, oy, oz); s2.castShadow = true; treeG.add(s2);
    }
  }
  return { pts, treeG };
}

// merge helper: parts [{geo, matrix, color}] → one non-indexed geometry with vertex colors
export function mergeParts(parts) {
  const pos = [], nrm = [], col = [];
  const nm3 = new THREE.Matrix3(), v = new THREE.Vector3(), nv = new THREE.Vector3();
  for (const { geo, matrix, color } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, n = g.attributes.normal;
    nm3.getNormalMatrix(matrix);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix); pos.push(v.x, v.y, v.z);
      nv.fromBufferAttribute(n, i).applyMatrix3(nm3).normalize(); nrm.push(nv.x, nv.y, nv.z);
      col.push(color.r, color.g, color.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

// flower beds: dark soil (long rounded borders or round discs), wooden stakes, REAL tiny flowers.
// beds: [[x, z, 'rect'|'round'], ...]. Returns { im, data } for the per-frame sway.
export function addFlowerBeds(scene, groundY, mat, beds) {
  const data = [];
  const rect = beds.filter(b => b[2] === 'rect'), round = beds.filter(b => b[2] === 'round');
  if (rect.length) {
    const soil = new THREE.InstancedMesh(new RoundedBoxGeometry(2.6, .26, 1.3, 2, .08), mat(0x6b4a32, { roughness: 1 }), rect.length);
    rect.forEach(([bx, bz], i) => {
      PV.set(bx, groundY(bx, bz) + .09, bz); QQ.identity(); SV.set(1, 1, 1); soil.setMatrixAt(i, M4.compose(PV, QQ, SV));
    });
    soil.receiveShadow = true; scene.add(soil);
    const stakeSpots = [];
    rect.forEach(([bx, bz]) => {
      for (let k = 0; k < 6; k++) { const x = bx - 1.2 + k * .48; stakeSpots.push([x, bz - .74], [x, bz + .74]); }
      for (let k = 0; k < 3; k++) { const z = bz - .4 + k * .4; stakeSpots.push([bx - 1.36, z], [bx + 1.36, z]); }
    });
    const stakes = new THREE.InstancedMesh(new THREE.BoxGeometry(.13, .36, .13), mat(0xb98a5a, { roughness: .9 }), stakeSpots.length); // plain box: RoundedBox × 288 would blow the budget
    stakeSpots.forEach(([x, z], i) => {
      PV.set(x, groundY(x, z) + .13, z); QQ.identity(); SV.set(1, 1, 1); stakes.setMatrixAt(i, M4.compose(PV, QQ, SV));
    });
    stakes.castShadow = true; scene.add(stakes);
  }
  if (round.length) {
    const soil = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.3, 1.42, .26, 14), mat(0x6b4a32, { roughness: 1 }), round.length);
    round.forEach(([bx, bz], i) => {
      PV.set(bx, groundY(bx, bz) + .09, bz); QQ.identity(); SV.set(1, 1, 1); soil.setMatrixAt(i, M4.compose(PV, QQ, SV));
    });
    soil.receiveShadow = true; scene.add(soil);
  }
  // one merged tiny flower: thin green stem + 5-petal head + yellow center
  const mtx = (x, y, z, sx, sy, sz, ry = 0) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
  const greenC = new THREE.Color(0x3f9a3a), whiteC = new THREE.Color(0xffffff), goldC = new THREE.Color(0xffd23f);
  // tiny flowers use ultra-low-poly parts (160 instances: a 20×14 sphere here alone would be ~450k tris)
  const PETAL = new THREE.SphereGeometry(1, 6, 4), FSTEM = new THREE.CylinderGeometry(1, 1, 1, 5);
  const parts = [{ geo: FSTEM, matrix: mtx(0, .24, 0, .028, .48, .028), color: greenC }];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    parts.push({ geo: PETAL, matrix: mtx(Math.cos(a) * .085, .5, Math.sin(a) * .085, .095, .035, .055, -a), color: whiteC });
  }
  parts.push({ geo: PETAL, matrix: mtx(0, .52, 0, .05, .04, .05), color: goldC });
  const flowerGeo = mergeParts(parts);
  const fl = new THREE.InstancedMesh(flowerGeo, mat(0xffffff, { roughness: .6, vertexColors: true }), beds.length * 10);
  const FC = [0xff6fa5, 0xffd23f, 0xb98aff, 0x6ab7ff, 0xff5a5a, 0xff9d5c];
  const fc = new THREE.Color(); let fi = 0;
  beds.forEach(([bx, bz, kind], bi) => {
    const by = groundY(bx, bz);
    const spots = [];
    if (kind === 'rect') { for (let r = 0; r < 2; r++) for (let cI = 0; cI < 5; cI++) spots.push([bx + (cI - 2) * .55, bz + (r - .5) * .55]); }
    else {
      for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + .4; spots.push([bx + Math.cos(a) * .5, bz + Math.sin(a) * .5]); }
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; spots.push([bx + Math.cos(a) * .95, bz + Math.sin(a) * .95]); }
    }
    spots.forEach(([x0, z0], si) => {
      const x = x0 + rnd(-.06, .06), z = z0 + rnd(-.06, .06);
      data.push({ x, y: by + .2, z, ph: Math.random() * 6.3,
        hs: rnd(.8, 1.25), tx: rnd(-.1, .1), tz: rnd(-.1, .1), ry: rnd(0, 6.3) });
      PV.set(x, by + .2, z); QQ.setFromEuler(EE.set(0, data[fi].ry, 0)); SV.set(1, 1, 1);
      fl.setMatrixAt(fi, M4.compose(PV, QQ, SV));
      fc.setHex(FC[(bi + si) % FC.length]); fl.setColorAt(fi, fc); fi++;
    });
  });
  fl.castShadow = false; scene.add(fl);
  return { im: fl, data };
}

// white picket fence (2 instanced meshes)
export function addFence(scene, groundY) {
  const posts = [], F = 31, step = 1.15;
  for (let v = -F; v <= F; v += step) { posts.push([v, -F], [v, F], [-F, v], [F, v]); }
  // plain boxes: at 14 cm wide the rounded corners are invisible, and RoundedBox(seg2) would be 300 tris each
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, .75, .07), M(0xffffff, { roughness: .4 }), posts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
  posts.forEach(([x, z], i) => { pos.set(x, groundY(x, z) + .37, z); im.setMatrixAt(i, m4.compose(pos, q, s)); });
  im.castShadow = true; scene.add(im);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .09, .05), M(0xf2f2f2), 16);
  let i = 0;
  for (const [x, z, ry, len] of [[0, -F, 0, 2 * F], [0, F, 0, 2 * F], [-F, 0, Math.PI / 2, 2 * F], [F, 0, Math.PI / 2, 2 * F]])
    for (const h of [.25, .55]) {
      pos.set(x, groundY(x, z) + h, z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry); s.set(len, 1, 1);
      rails.setMatrixAt(i++, m4.compose(pos, q, s));
    }
  scene.add(rails);
}

// tall round trees + rounded hedges behind the fence.
// Each tree is ONE merged vertex-colored mesh (task 008: the camera can fly between a tree and the
// bee, and then the tree must be able to ghost on its own). `clear(x, z, h)` filters out spots that
// would stand too close to a gameplay anchor on the camera (+z) side.
export function addBorderTrees(scene, groundY, clear = () => true) {
  const treeSpots = [[-20, -38], [-3, -40], [10, -38], [31, -28], [38, -8], [35, 10], [32, 27], [-34, -25], [-38, -3], [-34, 13], [-22, 36], [3, 40], [20, 36]];
  const occluders = [];
  treeSpots.forEach(([tx, tz], i) => {
    if (!clear(tx, tz, 4)) return;
    const ty = groundY(tx, tz), th = 2.2 + (i % 3) * .6;
    const parts = [{ geo: CYL, matrix: new THREE.Matrix4().compose(new THREE.Vector3(0, th / 2, 0), new THREE.Quaternion(), new THREE.Vector3(.32, th, .32)), color: new THREE.Color(0x9a6a3e) }];
    for (let k = 0; k < 3; k++) {
      parts.push({ geo: SPH, matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(Math.sin(i * 2.1 + k * 2.4) * .9, th + .7 + k * 1.05, Math.cos(i * 1.7 + k * 2.1) * .9),
        new THREE.Quaternion(), new THREE.Vector3().setScalar(1.8 - k * .35)),
        color: new THREE.Color([0x58b84c, 0x4aa844, 0x67c957][(i + k) % 3]) });
    }
    const tree = new THREE.Mesh(mergeParts(parts), M(0xffffff, { roughness: .7, vertexColors: true }));
    tree.position.set(tx, ty, tz); tree.castShadow = true; scene.add(tree); occluders.push(tree);
  });
  const hedgeSpots = [[-22, -34.5, 0], [-11, -35, 0], [13, -35, 0], [23, -34, 0], [-35, 20, Math.PI / 2], [35, 20, Math.PI / 2]]
    .filter(([hx, hz]) => clear(hx, hz, 1.7));
  const him = new THREE.InstancedMesh(new RoundedBoxGeometry(6.5, 1.7, 1.5, 3, .55), M(0x4faf46, { roughness: .7 }), hedgeSpots.length);
  hedgeSpots.forEach(([hx, hz, ry], i) => {
    PV.set(hx, groundY(hx, hz) + .75, hz); QQ.setFromEuler(EE.set(0, ry, 0)); SV.set(1, 1, 1);
    him.setMatrixAt(i, M4.compose(PV, QQ, SV));
  });
  him.castShadow = true; scene.add(him);
  return occluders;
}

// fluffy bushes: clusters of overlapping spheres, one instanced mesh
export function addBushes(scene, groundY, spots) {
  const blobs = [];
  for (const [bx, bz] of spots) { const n = 4 + (blobs.length % 3);
    for (let i = 0; i < n; i++) blobs.push([bx + Math.sin(i * 2.4) * .7, bz + Math.cos(i * 1.7) * .7, .55 + (i % 3) * .18]); }
  const im = new THREE.InstancedMesh(SPH, M(0x58b84c, { roughness: .7 }), blobs.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), s = new THREE.Vector3();
  blobs.forEach(([x, z, r], i) => { pos.set(x, groundY(x, z) + r * .6, z); s.setScalar(r); im.setMatrixAt(i, m4.compose(pos, q, s)); });
  im.castShadow = true; scene.add(im);
}

// cottage with red roof + round windows (faces the garden). Returns the group (task 008 fade).
export function addCottage(scene, groundY, cx, cz, ry) {
  const cy = groundY(cx, cz);
  const cottage = new THREE.Group(); cottage.position.set(cx, cy, cz); cottage.rotation.y = ry; scene.add(cottage);
  addM(new RoundedBoxGeometry(5, 3, 4, 3, .18), M(0xfff0da, { roughness: .6 }), 0, 1.5, 0, cottage);
  const roofM = M(0xe8574a, { roughness: .55 });
  const r1 = addM(new RoundedBoxGeometry(5.7, .25, 2.8, 2, .08), roofM, 0, 3.95, 1.2, cottage); r1.rotation.x = .78;
  const r2 = addM(new RoundedBoxGeometry(5.7, .25, 2.8, 2, .08), roofM, 0, 3.95, -1.2, cottage); r2.rotation.x = -.78;
  addM(new RoundedBoxGeometry(.7, 1.5, .7, 2, .1), M(0xc96f4a), 1.5, 4.4, -.7, cottage);            // chimney
  addM(new RoundedBoxGeometry(1, 1.9, .12, 2, .05), M(0x9a6a3e), 0, .95, 2.04, cottage);            // door
  const glassM = M(0x9fd8ff, { roughness: .2 }), frameM = M(0xffffff, { roughness: .4 });
  for (const s of [-1.55, 1.55]) {
    addM(new THREE.TorusGeometry(.5, .1, 6, 14), frameM, s, 1.9, 2.04, cottage);
    addM(new THREE.CircleGeometry(.47, 14), glassM, s, 1.9, 2.02, cottage).castShadow = false;
  }
  return cottage;
}

// soft clouds (one instanced mesh). Returns { im, list } — drift the list each frame.
export function addClouds(scene) {
  const CLOUDS = 5;
  const im = new THREE.InstancedMesh(SPH, M(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: .5 }), CLOUDS * 4);
  const list = [];
  for (let ci = 0; ci < CLOUDS; ci++) list.push({ x: rnd(-45, 45), y: rnd(11, 16), z: rnd(-48, 5), s: rnd(1.7, 3.2) });
  scene.add(im);
  return { im, list };
}
