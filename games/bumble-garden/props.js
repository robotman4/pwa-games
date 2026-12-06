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
export function addVegetablePatch(scene, groundY) {
  const cx = 13, cz = 4.5;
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
  return { update(dt, t) { armR.rotation.z = Math.sin(t * 3) * .5 - .2; g.rotation.z = Math.sin(t * 1.2) * .02; } };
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
export function addSunflowers(scene, groundY, avoid = []) {
  const spots = [];
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2, r = 19 + rnd(-.8, .8);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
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
export function addBunting(scene, groundY) {
  // garlands around the garden edge (they must not cross the bee's flight space)
  const strings = [
    [[-22, -22], [22, -22]],
    [[-22, -22], [-22, 22]],
    [[22, -22], [22, 22]],
    [[-16, -22], [-16, -14]], // short tail from the far fence to the shed roof area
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
  const N = 40;
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(.06, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xd9ff8a, transparent: true, opacity: .9 }), N);
  im.frustumCulled = false; scene.add(im);
  const f = [];
  for (let i = 0; i < N; i++) f.push({ x: rnd(-20, 20), y: .6 + Math.random() * 3, z: rnd(-20, 20), ph: Math.random() * 9 });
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