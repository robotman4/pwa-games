// Snow Buddies — reusable props & critters (split out of game.js to keep it small).
import * as THREE from '../../shared/vendor/three.module.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { makeChibi } from '../../shared/toys.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- homes + pulsing goal rings (one instanced torus mesh for all homes) ----------
export const HOME_KIND = { bunny: 'burrow', fox: 'den', penguin: 'igloo', deer: 'barn' };
export function addHomes(scene, level) {
  const homes = [], ringSpots = [];
  const homeSeen = new Set();
  for (const a of level.animals) {
    const hkey = a.home.join(',');
    const first = !homeSeen.has(hkey); homeSeen.add(hkey);
    if (!first) { homes.push({ ring: null }); continue; } // one home per cell (sled family shares)
    const [hx, hz] = a.home, [dx, dz] = a.homeDir;
    const g = new THREE.Group(); g.position.set(hx + dx * 1.6, 0, hz + dz * 1.6);
    g.rotation.y = Math.atan2(-dx, -dz); scene.add(g);
    const kind = HOME_KIND[a.type];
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
    ringSpots.push([hx, hz]);
    homes.push({ ring: ringSpots.length - 1 });
  }
  const ringOn = ringSpots.map(() => true);
  const ringIM = new THREE.InstancedMesh(new THREE.TorusGeometry(.55, .07, 6, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .85 }), Math.max(1, ringSpots.length));
  ringIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(ringIM);
  const rq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const rm = new THREE.Matrix4(), rp = new THREE.Vector3(), rs = new THREE.Vector3();
  const paintRings = s => {
    for (let i = 0; i < ringSpots.length; i++) {
      const [x, z] = ringSpots[i];
      rm.compose(rp.set(x, .35, z), rq, rs.set(ringOn[i] ? s : 0, ringOn[i] ? s : 0, ringOn[i] ? s : 0));
      ringIM.setMatrixAt(i, rm);
    }
    ringIM.instanceMatrix.needsUpdate = true;
  };
  paintRings(1);
  return { homes, ringSpots, ringOn, ringIM, paintRings };
}

// ---------- tiny geometry baker: fuse static parts into one mesh per material (few draw calls) ----------
function mergeGeos(list) {
  let vc = 0; for (const g of list) vc += g.attributes.position.count;
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
  let o = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += n;
  }
  for (let i = 0; i < nor.length; i += 3) { // re-normalize after non-uniform scales
    const x = nor[i], y = nor[i + 1], z = nor[i + 2], l = Math.hypot(x, y, z) || 1;
    nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
// parts: [{ geo, mat, p:[x,y,z], s:[sx,sy,sz], r:[rx,ry,rz] }] -> one Mesh per material, added to `parent`
function bakeParts(parts, parent) {
  const byMat = new Map();
  const q = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4();
  for (const pt of parts) {
    m.compose(V3(...pt.p), q.setFromEuler(e.set(...(pt.r || [0, 0, 0]))), V3(...(pt.s || [1, 1, 1])));
    const g = (pt.geo.index ? pt.geo.toNonIndexed() : pt.geo.clone()).applyMatrix4(m);
    if (!byMat.has(pt.mat)) byMat.set(pt.mat, []);
    byMat.get(pt.mat).push(g);
  }
  for (const [mat, list] of byMat) parent.add(new THREE.Mesh(mergeGeos(list), mat));
  return parent.children.filter(o => o.isMesh);
}

// ---------- critters (bunny / fox / penguin / deer) ----------
export function makeCritter(type) {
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
  const parts = []; // static parts are baked per material below (few draw calls)
  const add = (geo, m, p, s = [1, 1, 1], r = null) => { parts.push({ geo, mat: m, p, s, r }); };
  add(G.sph, mb, [0, .34, 0], [.3, .28, .28]);                       // round body
  add(G.sph, mbelly, [0, .3, .14], [.2, .19, .16]);                  // belly
  add(G.sph, mb, [0, .82, 0], [.27, .25, .25]);                      // big head
  if (type === 'penguin') add(G.sph, mbelly, [0, .78, .12], [.2, .19, .18]);
  add(G.sph, mWhite, [-.115, .885, .235], [.018, .018, .01]);        // eye highlights (baked together)
  add(G.sph, mWhite, [.085, .845, .235], [.009, .009, .006]);
  add(G.disc, mBlush, [-.19, .76, .17], [.05, .035, 1], [0, -.5, 0]); // pink blush cheeks
  add(G.disc, mBlush, [.19, .76, .17], [.05, .035, 1], [0, .5, 0]);
  add(G.sph, new THREE.MeshStandardMaterial({ color: P.nose, roughness: .4 }), [0, .78, .26], [.035, .028, .02]);
  if (P.ear === 'long') { add(G.cap, mb, [-.09, 1.16, 0], [.06, .16, .06], [0, 0, .15]); add(G.cap, mb, [.09, 1.16, 0], [.06, .16, .06], [0, 0, -.15]); }
  if (P.ear === 'point') { add(G.cone, mb, [-.15, 1.05, 0], [.09, .16, .07], [0, 0, .3]); add(G.cone, mb, [.15, 1.05, 0], [.09, .16, .07], [0, 0, -.3]); }
  if (P.antler) { add(G.cone, mfoot, [-.13, 1.12, 0], [.035, .16, .035], [0, 0, .35]); add(G.cone, mfoot, [.13, 1.12, 0], [.035, .16, .035], [0, 0, -.35]); }
  add(G.sph, mfoot, [-.12, .07, .05], [.08, .06, .1]);               // stubby feet
  add(G.sph, mfoot, [.12, .07, .05], [.08, .06, .1]);
  if (type === 'penguin') { // flippers
    add(G.sph, mb, [-.28, .42, 0], [.05, .16, .09], [0, 0, .35]);
    add(G.sph, mb, [.28, .42, 0], [.05, .16, .09], [0, 0, -.35]);
  } else {
    add(G.sph, type === 'fox' ? mbelly : mb, [0, .3, -.3], [.09, .09, .12]); // tail
  }
  bakeParts(parts, body);
  // eyes stay separate little spheres so they can blink
  for (const s of [-1, 1]) {
    const o = new THREE.Mesh(G.sph, mBlack); o.position.set(s * .1, .86, .21); o.scale.set(.05, .065, .03); body.add(o);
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
export function makePlow() {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const morange = new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: .35 });
  // open cab: low side panels + back + seat, driver clearly visible (no roof, no front)
  const mcab = new THREE.MeshStandardMaterial({ color: 0xffd9a8, roughness: .4 });
  const panelG = new RoundedBoxGeometry(.12, .5, .8, 2, .05);
  // curved yellow blade: a compact open-cylinder scoop facing forward, darker cutting edge
  const mblade = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: .3, side: THREE.DoubleSide });
  const mEdge = new THREE.MeshStandardMaterial({ color: 0xc7941c, roughness: .35 });
  const bladeGeo = new THREE.CylinderGeometry(.62, .62, 1.5, 10, 1, true, Math.PI * .7, Math.PI * .6);
  bladeGeo.rotateZ(Math.PI / 2); bladeGeo.rotateX(.35);
  // static body + cab parts are baked into one mesh per material (few draw calls)
  const tiltMeshes = bakeParts([
    { geo: new RoundedBoxGeometry(1.25, .55, 1.7, 3, .16), mat: morange, p: [0, .5, 0] },
    { geo: panelG, mat: mcab, p: [-.55, .95, .3] }, { geo: panelG, mat: mcab, p: [.55, .95, .3] },
    { geo: new RoundedBoxGeometry(1.2, .5, .14, 2, .05), mat: mcab, p: [0, .95, .78] },
    { geo: new RoundedBoxGeometry(.6, .18, .4, 2, .06), mat: new THREE.MeshStandardMaterial({ color: 0x3d5a80, roughness: .5 }), p: [0, .86, .5] },
    { geo: new THREE.CylinderGeometry(.03, .03, .35, 5), mat: mEdge, p: [0, 1.78, .6] },
  ], tilt);
  for (const m of tiltMeshes) if (m.material === morange) m.castShadow = true;
  const bladeG = new THREE.Group(); bladeG.position.set(0, .42, -1); tilt.add(bladeG);
  const bladeMeshes = bakeParts([
    { geo: bladeGeo, mat: mblade, p: [0, 0, 0] },
    { geo: new RoundedBoxGeometry(1.62, .13, .13, 2, .05), mat: mEdge, p: [0, -.46, -.28] },
    { geo: new RoundedBoxGeometry(.14, .55, .6, 2, .05), mat: mblade, p: [-.78, .02, .35], r: [0, -.4, 0] },
    { geo: new RoundedBoxGeometry(.14, .55, .6, 2, .05), mat: mblade, p: [.78, .02, .35], r: [0, .4, 0] },
    { geo: new RoundedBoxGeometry(.12, .5, .12, 2, .04), mat: mEdge, p: [-.78, 0, .12], r: [0, -.4, 0] },
    { geo: new RoundedBoxGeometry(.12, .5, .12, 2, .04), mat: mEdge, p: [.78, 0, .12], r: [0, .4, 0] },
  ], bladeG);
  for (const m of bladeMeshes) if (m.material === mblade) m.castShadow = true;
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
  // headlight pair (bright lamps on the cab front) — lit up at night, casts a warm pool
  const mLamp = new THREE.MeshStandardMaterial({ color: 0xfff3c8, emissive: 0x000000, roughness: .3 });
  [-1, 1].forEach(s => { const h = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), mLamp); h.position.set(s * .45, 1.22, -.72); tilt.add(h); });
  const head = new THREE.PointLight(0xffe9b0, 0, 11, 1.8); head.position.set(0, 1, -2.2); tilt.add(head);
  // soft light cone on the snow in front of the blade
  const coneG = new THREE.ConeGeometry(1.15, 3.4, 10, 1, true);
  coneG.rotateX(-Math.PI / 2);
  const coneM = new THREE.MeshBasicMaterial({ color: 0xffeeb8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(coneG, coneM); cone.position.set(0, .5, -2.9); cone.scale.set(1, .35, 1); tilt.add(cone);
  const kid = makeChibi({ skin: 0xffd9b8, shirt: 0xff8a3d, pants: 0x3d5a80, hat: 0x3d8bff });
  kid.object.scale.setScalar(.7); kid.object.position.set(0, .82, .38); kid.object.rotation.y = Math.PI;
  kid.object.traverse(o => { o.castShadow = false; }); // the plow body casts the shadow; the kid inside doesn't need one (saves ~20 draw calls)
  tilt.add(kid.object);
  return { root, tilt, bladeG, beaconM, mLamp, head, cone, coneM, kid, wheels, treads, WHEELS, TREADS };
}

// ---------- scenery pieces ----------
const SHUTTER_COLORS = [0x4f9dd8, 0x3fb8a5, 0xe878a8, 0x8f7fe8];
let shutterI = 0;
export function addCottage(scene, x, z, rot, chimneys, icicles, fadeMats) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const mat = (c, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .65, transparent: true, ...o }); fadeMats.push(m); return m; };
  const bodyM = mat(0xb0713e, { roughness: .7 });
  const parts = [
    { geo: new RoundedBoxGeometry(2.6, 1.7, 2.2, 3, .12), mat: bodyM, p: [0, .85, 0] },
    { geo: new THREE.ConeGeometry(2.15, 1.3, 4), mat: mat(0x8a4a2e, { roughness: .6 }), p: [0, 2.3, 0], r: [0, Math.PI / 4, 0] },
    { geo: new THREE.ConeGeometry(1.8, .9, 4), mat: mat(0xf4f8ff, { roughness: .6 }), p: [0, 2.6, 0], r: [0, Math.PI / 4, 0] },
    { geo: new RoundedBoxGeometry(.6, 1, .1, 2, .05), mat: mat(0x6b3e26, { roughness: .7 }), p: [0, .5, 1.11] },
    { geo: new THREE.TorusGeometry(.17, .055, 6, 12), mat: mat(0x2f8f5b, { roughness: .7 }), p: [0, .62, 1.2] },
    { geo: new THREE.SphereGeometry(.055, 6, 5), mat: mat(0xe45d5d), p: [0, .46, 1.22] },
    { geo: new RoundedBoxGeometry(.4, .8, .4, 2, .06), mat: mat(0x9a5a3a, { roughness: .7 }), p: [.8, 2.7, -.4] },
  ];
  // round windows with colored shutters
  const winM = mat(0xffc46b, { emissive: 0xffa030, emissiveIntensity: .8, roughness: .4 });
  const frameM = mat(0xf6f2e8);
  const shutM = mat(SHUTTER_COLORS[shutterI++ % SHUTTER_COLORS.length], { roughness: .55 });
  const winG = new THREE.CylinderGeometry(.24, .24, .1, 12); winG.rotateX(Math.PI / 2);
  const rimG = new THREE.TorusGeometry(.25, .045, 6, 14);
  const shutG = new RoundedBoxGeometry(.2, .62, .08, 2, .04);
  for (const wx of [-.65, .65]) {
    parts.push({ geo: winG, mat: winM, p: [wx, 1, 1.12] }, { geo: rimG, mat: frameM, p: [wx, 1, 1.12] });
    for (const s of [-1, 1]) parts.push({ geo: shutG, mat: shutM, p: [wx + s * .36, 1, 1.12], r: [0, s * .25, 0] });
  }
  const meshes = bakeParts(parts, g);
  for (const m of meshes) if (m.material === bodyM) m.castShadow = true;
  const tip = new THREE.Vector3(.8, 3.2, -.4).applyAxisAngle(V3(0, 1, 0), rot).add(V3(x, 0, z));
  chimneys.push(tip);
  // icicles hanging from the front eave (world space, one instanced mesh)
  for (let k = -1; k <= 1; k++) {
    const p = new THREE.Vector3(k * .8 + (k === 0 ? .15 : 0), 1.62 - Math.abs(k) * .06, 1.5).applyAxisAngle(V3(0, 1, 0), rot).add(V3(x, 0, z));
    icicles.push(p);
  }
}
export function addBarn(scene, x, z, rot, icicles) {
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
// snow-capped fence posts + rails along straight segments.
// One set of instanced meshes per segment (few segments) so each can fade on its own;
// posts on path cells are skipped. Returns [{x, z, r, mats}] for the occluder-fade system.
export function addFences(scene, segs, cells, m4, segInfos) {
  const postG = new RoundedBoxGeometry(.12, .72, .12, 2, .05);
  const capG = new THREE.SphereGeometry(.1, 7, 5);
  const railG = new THREE.BoxGeometry(1, .07, .07);
  for (const [x1, z1, x2, z2] of segs) {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / 1.1));
    const line = [];
    for (let i = 0; i <= n; i++) {
      const x = x1 + dx * i / n, z = z1 + dz * i / n;
      line.push(cells.has(Math.round(x) + ',' + Math.round(z)) ? null : { x, z });
    }
    const pts = line.filter(Boolean);
    if (!pts.length) continue;
    const mats = [];
    const mat = (c) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .72, transparent: true }); mats.push(m); return m; };
    const postM = new THREE.InstancedMesh(postG, mat(0x9a7248), pts.length);
    const capM = new THREE.InstancedMesh(capG, mat(0xffffff), pts.length);
    pts.forEach((p, i) => {
      m4.position.set(p.x, .36, p.z); m4.rotation.set(0, 0, 0); m4.scale.set(1, 1, 1); m4.updateMatrix(); postM.setMatrixAt(i, m4.matrix);
      m4.position.set(p.x, .74, p.z); m4.scale.set(1.2, .55, 1.2); m4.updateMatrix(); capM.setMatrixAt(i, m4.matrix);
    });
    scene.add(postM, capM);
    let rn = 0; for (let i = 0; i < line.length - 1; i++) if (line[i] && line[i + 1]) rn += 2;
    const railM = new THREE.InstancedMesh(railG, mat(0xa87e52), rn);
    let ri = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1];
      if (!a || !b) continue;
      for (const y of [.28, .55]) {
        m4.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
        m4.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, 0);
        m4.scale.set(Math.hypot(b.x - a.x, b.z - a.z), 1, 1); m4.updateMatrix(); railM.setMatrixAt(ri++, m4.matrix);
      }
    }
    scene.add(railM);
    m4.rotation.set(0, 0, 0); m4.scale.set(1, 1, 1);
    if (segInfos) segInfos.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, r: len / 2 + .6, mats });
  }
}
// floating speech bubble with a tiny 3D icon of the animal's home (no text!)
export function makeBubble(kind) {
  const g = new THREE.Group();
  const mw = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .35, transparent: true, opacity: .96 });
  bakeParts([
    { geo: new THREE.SphereGeometry(.3, 12, 10), mat: mw, p: [0, 0, 0], s: [1.15, 1, .55] },
    { geo: new THREE.ConeGeometry(.09, .16, 6), mat: mw, p: [0, -.34, 0], r: [Math.PI, 0, 0] },
  ], g);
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
export function makeSnowman(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const wm = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: .55 });
  const mm = new THREE.MeshStandardMaterial({ color: 0x222233 });
  const mArm = new THREE.MeshStandardMaterial({ color: 0x6b4a2e });
  const parts = [
    { geo: new THREE.SphereGeometry(.42, 10, 8), mat: wm, p: [0, .38, 0] },
    { geo: new THREE.SphereGeometry(.3, 10, 8), mat: wm, p: [0, .85, 0] },
    { geo: new THREE.ConeGeometry(.06, .3, 6), mat: new THREE.MeshStandardMaterial({ color: 0xff8a3d }), p: [0, .87, .32], r: [Math.PI / 2, 0, 0] },
    { geo: new THREE.TorusGeometry(.24, .06, 6, 12), mat: new THREE.MeshStandardMaterial({ color: 0xe45d5d, roughness: .6 }), p: [0, .68, 0], r: [Math.PI / 2, 0, 0] },
  ];
  for (const ex of [-.09, .09]) parts.push({ geo: new THREE.SphereGeometry(.035, 6, 5), mat: mm, p: [ex, .95, .26] });
  for (const s of [-1, 1]) parts.push({ geo: new THREE.CylinderGeometry(.025, .025, .5, 5), mat: mArm, p: [s * .35, .9, 0], r: [0, 0, s * 1.1] });
  bakeParts(parts, g);
  return { g, hi: 0 };
}
// little owl on a snowy stump (level 6) — hoots when the plow rolls by
export function makeOwl(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(.28, .34, .8, 7), new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: .8 }));
  stump.position.y = .4; g.add(stump);
  const snow = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .08, 7), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 }));
  snow.position.y = .82; g.add(snow);
  const owl = new THREE.Group(); owl.position.y = .86; g.add(owl);
  const mb = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: .6 });
  // the owl itself is static — bake all its parts into a few meshes
  const parts = [
    { geo: new THREE.SphereGeometry(1, 10, 8), mat: mb, p: [0, .27, 0], s: [.22, .27, .2] },
    { geo: new THREE.SphereGeometry(1, 8, 6), mat: new THREE.MeshStandardMaterial({ color: 0xd9c4a0, roughness: .6 }), p: [0, .22, .1], s: [.15, .18, .12] },
    { geo: new THREE.ConeGeometry(.035, .09, 5), mat: new THREE.MeshStandardMaterial({ color: 0xffa63d, roughness: .4 }), p: [0, .27, .21], r: [Math.PI / 2, 0, 0] },
  ];
  const mEyeW = new THREE.MeshBasicMaterial({ color: 0xfff8e8 });
  const mEyeB = new THREE.MeshStandardMaterial({ color: 0x1b1b2a, roughness: .2 });
  for (const s of [-1, 1]) {
    parts.push(
      { geo: new THREE.SphereGeometry(.07, 8, 6), mat: mEyeW, p: [s * .09, .34, .16] },
      { geo: new THREE.SphereGeometry(.035, 6, 5), mat: mEyeB, p: [s * .09, .34, .22] },
      { geo: new THREE.ConeGeometry(.05, .12, 5), mat: mb, p: [s * .13, .52, 0], r: [0, 0, s * -.3] },   // ear tufts
      { geo: new THREE.SphereGeometry(1, 6, 5), mat: mb, p: [s * .2, .28, 0], s: [.05, .16, .1] },      // wings
    );
  }
  bakeParts(parts, owl);
  return { g, owl, cd: 0 };
}
// market stall with hot cocoa or gingerbread (level 9)
export function makeStall(scene, x, z, rot, kind) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a42, roughness: .75 });
  const postG = new THREE.CylinderGeometry(.05, .05, 1.9, 6);
  const parts = [
    { geo: postG, mat: wood, p: [-.7, .95, -.45] }, { geo: postG, mat: wood, p: [.7, .95, -.45] },
    { geo: postG, mat: wood, p: [-.7, .95, .45] }, { geo: postG, mat: wood, p: [.7, .95, .45] },
    { geo: new RoundedBoxGeometry(1.7, .5, 1.1, 2, .06), mat: new THREE.MeshStandardMaterial({ color: 0xb98a5a, roughness: .7 }), p: [0, .55, 0] },
    { geo: new RoundedBoxGeometry(1.75, .1, 1.15, 2, .05), mat: new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 }), p: [0, .84, 0] },
  ];
  // striped awning (red/white for cocoa, green/white for gingerbread) — two materials for three stripes
  const c1 = kind === 'cocoa' ? 0xe45d5d : 0x3aa06a;
  const mAwn1 = new THREE.MeshStandardMaterial({ color: 0xfdf6e8, roughness: .6 });
  const mAwn2 = new THREE.MeshStandardMaterial({ color: c1, roughness: .6 });
  for (let i = 0; i < 3; i++) {
    parts.push({ geo: new THREE.BoxGeometry(.6, .08, 1.4), mat: i % 2 ? mAwn1 : mAwn2, p: [-.58 + i * .58, 1.98, 0], r: [.18, 0, 0] });
  }
  if (kind === 'cocoa') { // giant cocoa mug + sign
    const mugM = new THREE.MeshStandardMaterial({ color: 0xe45d5d, roughness: .5 });
    parts.push(
      { geo: new THREE.CylinderGeometry(.2, .17, .34, 10), mat: mugM, p: [-.3, 1.06, 0] },
      { geo: new THREE.CylinderGeometry(.17, .17, .04, 10), mat: new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: .4 }), p: [-.3, 1.23, 0] },
      { geo: new THREE.TorusGeometry(.1, .03, 6, 10), mat: mugM, p: [-.52, 1.06, 0] },
      { geo: new THREE.SphereGeometry(.14, 8, 6), mat: new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: .5 }), p: [.45, 1.02, 0], s: [1, .8, 1] },
    );
  } else { // gingerbread man on a plate
    const gb = new THREE.MeshStandardMaterial({ color: 0xa86a3a, roughness: .6 });
    const mEye = new THREE.MeshBasicMaterial({ color: 0x1b1b2a });
    parts.push({ geo: new THREE.CylinderGeometry(.3, .3, .05, 10), mat: new THREE.MeshStandardMaterial({ color: 0xfdf6e8, roughness: .5 }), p: [0, .9, 0] });
    parts.push(
      { geo: new THREE.SphereGeometry(1, 8, 6), mat: gb, p: [0, 1.12, 0], s: [.14, .17, .06] },
      { geo: new THREE.SphereGeometry(.11, 8, 6), mat: gb, p: [0, 1.36, 0] },
    );
    for (const s of [-1, 1]) {
      parts.push(
        { geo: new THREE.CapsuleGeometry(.035, .12, 2, 5), mat: gb, p: [s * .18, 1.16, 0], r: [0, 0, s * 1.1] },
        { geo: new THREE.CapsuleGeometry(.04, .1, 2, 5), mat: gb, p: [s * .07, .95, 0] },
        { geo: new THREE.SphereGeometry(.02, 5, 4), mat: mEye, p: [s * .04, 1.38, .1] },
      );
    }
  }
  bakeParts(parts, g);
  return g;
}
// the big festival tree (level 10) — instanced baubles + garland lights + a star on top.
// lightsOn(false) keeps the baubles dark; lightsOn(true) makes them glow.
export function makeFestivalTree(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const GREENS = [0x2f8f5b, 0x3aa06a, 0x2a7f52];
  const capM = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 });
  const coneParts = [], capParts = [];
  [[2.3, 1.5, 1.1], [1.85, 1.4, 2.3], [1.4, 1.3, 3.4], [.95, 1.2, 4.3]].forEach(([w, h, y], i) => {
    coneParts.push({ geo: new THREE.ConeGeometry(w, h, 9), mat: new THREE.MeshStandardMaterial({ color: GREENS[i % 3], roughness: .6 }), p: [0, y, 0] });
    capParts.push({ geo: new THREE.ConeGeometry(w * .55, h * .4, 7), mat: capM, p: [0, y + h * .32, 0] });
  });
  for (const m of bakeParts(coneParts, g)) m.castShadow = true;
  bakeParts(capParts, g);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.3, .36, 1, 7), new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: .8 }));
  trunk.position.y = .5; g.add(trunk);
  const BAULBS = 26;
  const baM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .3, emissive: 0x000000, emissiveIntensity: 1 });
  const baubles = new THREE.InstancedMesh(new THREE.SphereGeometry(.11, 8, 6), baM, BAULBS);
  const COLORS = [0xff5a7a, 0xffd23f, 0x4fc3ff, 0x9dff70, 0xff9a3d, 0xd07aff];
  const b4 = new THREE.Object3D();
  for (let i = 0; i < BAULBS; i++) {
    const y = 1.2 + (i / BAULBS) * 3.6;
    const r = 2.1 * (1 - (i / BAULBS) * .72) + .15;
    const a = i * 2.39996; // golden angle spiral
    b4.position.set(Math.cos(a) * r, y, Math.sin(a) * r); b4.updateMatrix();
    baubles.setMatrixAt(i, b4.matrix);
    baubles.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length]).multiplyScalar(.45));
  }
  g.add(baubles);
  const starM = new THREE.MeshStandardMaterial({ color: 0xffe98a, emissive: 0x000000, roughness: .3 });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(.34), starM);
  star.position.y = 5.15; g.add(star);
  // gifts under the tree
  const giftG = new RoundedBoxGeometry(.5, .42, .5, 2, .06);
  const ribG = new THREE.BoxGeometry(.52, .44, .1);
  const giftParts = [];
  [[1.3, .6, 0xe45d5d, 0xffd23f], [-1.2, .8, 0x4f9dd8, 0xfdf6e8], [.4, -1.4, 0x3aa06a, 0xff6699]].forEach(([gx, gz, gc, gr]) => {
    giftParts.push({ geo: giftG, mat: new THREE.MeshStandardMaterial({ color: gc, roughness: .55 }), p: [gx, .21, gz], r: [0, gx * 1.7, 0] });
    giftParts.push({ geo: ribG, mat: new THREE.MeshStandardMaterial({ color: gr, roughness: .5 }), p: [gx, .21, gz], r: [0, gx * 1.7, 0] });
  });
  bakeParts(giftParts, g);
  const glow = new THREE.PointLight(0xffd9a0, 0, 14, 1.6); glow.position.set(0, 2.5, 0); g.add(glow);
  let on = false;
  return {
    g,
    get on() { return on; },
    setOn(v) {
      on = v;
      for (let i = 0; i < BAULBS; i++) baubles.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length]).multiplyScalar(v ? 1 : .45));
      baubles.instanceColor.needsUpdate = true;
      baM.emissive.setHex(v ? 0xffffff : 0x000000); baM.emissiveIntensity = v ? .55 : 0;
      starM.emissive.setHex(v ? 0xffd23f : 0x000000); starM.emissiveIntensity = v ? 1.2 : 0;
      glow.intensity = v ? 20 : 0;
    },
    update(dt, t) { star.rotation.y += dt * (on ? 1.6 : .3); },
  };
}
// a little red sled with runners (level 7 bunny family)
export function makeSled(scene) {
  const g = new THREE.Group(); scene.add(g);
  const deck = new THREE.Mesh(new RoundedBoxGeometry(.7, .14, 1.15, 2, .06), new THREE.MeshStandardMaterial({ color: 0xe45d5d, roughness: .5 }));
  deck.position.y = .22; g.add(deck);
  const runnerG = new RoundedBoxGeometry(.08, .1, 1.2, 2, .04);
  [-1, 1].forEach(s => { const r = new THREE.Mesh(runnerG, new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: .4 })); r.position.set(s * .26, .1, 0); g.add(r); });
  const back = new THREE.Mesh(new RoundedBoxGeometry(.7, .3, .1, 2, .04), new THREE.MeshStandardMaterial({ color: 0xc94848, roughness: .5 }));
  back.position.set(0, .4, -.52); g.add(back);
  return g;
}