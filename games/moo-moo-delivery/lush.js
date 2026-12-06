// Task 019 — the lushness pass: rolling hills underfoot, puffy orchard trees (instanced),
// grass tufts, buttercup fields, bushes & rocks, turquoise streams with stone arch bridges,
// a painted far-hills backdrop, and a camera-occlusion guard that hides anything blocking
// the chase cam's view of the truck. Everything instanced / merged, all low-poly.
import { THREE } from '../../shared/engine.js';
import { BOX, SPH_LO, SPH_TINY, CYL, mat, mergeMesh } from './art.js';
import { roadDist } from './levels.js';

const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const dum = new THREE.Object3D();

// ---------- FadeGuard: hides tree/rock/bush instances that stand between the camera & truck ----------
export function makeFade() {
  const items = []; // { im, idx, x, z, m: Matrix4, hidden }
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    add(im, idx, x, z, m) { items.push({ im, idx, x, z, m, hidden: false }); },
    update(cam, truck) {
      const ax = cam.x, az = cam.z;
      const dx = truck.x - ax, dz = truck.z - az, l2 = dx * dx + dz * dz || 1;
      let dirty = null;
      for (const it of items) {
        const t = Math.max(0, Math.min(1, ((it.x - ax) * dx + (it.z - az) * dz) / l2));
        const near = Math.hypot(it.x - (ax + dx * t), it.z - (az + dz * t)) < 3.6;
        if (near === it.hidden) continue;
        it.hidden = near;
        it.im.setMatrixAt(it.idx, near ? zero : it.m);
        (dirty || (dirty = new Set())).add(it.im);
      }
      if (dirty) dirty.forEach(im => { im.instanceMatrix.needsUpdate = true; });
    },
  };
}

// ---------- ground: one big plane with soft rolling hills (sine noise) ----------
// Hills rise up to ~9 units away from the road; flat where roads, houses & the dairy are.
// Returns { mesh, groundH(x, z) } — trees & grass sample groundH so they sit on the hills.
export function makeGround(scene, theme, B, road, flatSpots, rnd) {
  const W = B.x1 - B.x0 + 400, D = B.z1 - B.z0 + 400;
  const geo = new THREE.PlaneGeometry(W, D, 96, 76);
  const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  const base = new THREE.Color(theme.ground), tc = new THREE.Color();
  const pos = geo.attributes.position;
  const groundH = (x, z) => {
    let fall = smooth((roadDist(road, x, z) - 18) / 36);
    for (const [fx, fz, r0, r1] of flatSpots) fall *= smooth((Math.hypot(x - fx, z - fz) - r0) / (r1 - r0));
    const w = .55 * Math.sin(x * .011 + 1.7) * Math.sin(z * .014 + .6) + .45 * Math.sin(x * .006 - .4) * Math.sin(z * .008 + 2.1);
    return fall * (3.5 + 5.5 * w);
  };
  for (let i = 0; i < n; i++) {
    const px = pos.getX(i), py = pos.getY(i);
    const wx = px + cx, wz = cz - py; // the plane is rotated -90° about X
    tc.copy(base).offsetHSL((rnd() - .5) * .03, (rnd() - .5) * .08, (rnd() - .5) * .06);
    const patch = Math.sin(px * .055 + py * .04) * Math.sin(py * .085 - px * .03);
    if (patch > .2) tc.offsetHSL(.012, -.1 * patch, .05 * patch);
    col[i * 3] = tc.r; col[i * 3 + 1] = tc.g; col[i * 3 + 2] = tc.b;
    pos.setZ(i, groundH(wx, wz));
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(cx, 0, cz);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, groundH };
}

// ---------- tree layout: orchard rows on the hills, clusters near the farms, shade trees ----------
// Returns [[x, z, scale], …], 150–230 trees, never on the road (≥4 from the centerline) or farms.
export function makeTreeLayout(road, farmPos, B, rnd) {
  const pos = [];
  const ok = (x, z) => roadDist(road, x, z) > 4.2 && farmPos.every(([fx, fz]) => Math.hypot(x - fx, z - fz) > 9);
  const add = (x, z, s = 1) => { if (ok(x, z)) pos.push([x, z, s]); };
  // rows of orchards out on the hills (away from the road corridor)
  const rows = 3 + (rnd() * 3 | 0);
  for (let r = 0; r < rows; r++) {
    let cx2 = 0, cz2 = 0, tries = 0;
    do { cx2 = B.x0 + rnd() * (B.x1 - B.x0); cz2 = B.z0 + rnd() * (B.z1 - B.z0); } while (roadDist(road, cx2, cz2) < 30 && ++tries < 40);
    const ang = rnd() * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang);
    const cols = 4 + (rnd() * 3 | 0), rn = 3 + (rnd() * 3 | 0);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rn; j++) {
      const ox = (i - (cols - 1) / 2) * 5.5 + (rnd() - .5) * .8, oz = (j - (rn - 1) / 2) * 5.5 + (rnd() - .5) * .8;
      add(cx2 + ox * ca - oz * sa, cz2 + ox * sa + oz * ca, .85 + rnd() * .3);
    }
  }
  // loose clusters around every farm & house
  farmPos.forEach(([fx, fz]) => {
    const n = 4 + (rnd() * 4 | 0);
    for (let k = 0; k < n * 4 && pos.length < 230; k++) {
      const a = rnd() * Math.PI * 2, r = 9 + rnd() * 9;
      add(fx + Math.cos(a) * r, fz + Math.sin(a) * r, .8 + rnd() * .3);
    }
  });
  // a few big shade trees by the road (never on it: ≥5.5 from the centerline, well spaced)
  let acc = 0;
  for (let i = 0; i < road.length - 1; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    acc += Math.hypot(x2 - x1, z2 - z1);
    if (acc < 45) continue;
    acc = 0;
    if (rnd() < .75) {
      const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1;
      const side = rnd() < .5 ? 1 : -1, off = 5.5 + rnd() * 2.5;
      add(x1 + dx * .5 - dz / l * off * side, z1 + dz * .5 + dx / l * off * side, 1.25 + rnd() * .3);
    }
  }
  // scatter fill up to ~190
  let guard = 0;
  while (pos.length < 165 && guard++ < 600) {
    const x = B.x0 + rnd() * (B.x1 - B.x0), z = B.z0 + rnd() * (B.z1 - B.z0);
    add(x, z, .8 + rnd() * .35);
  }
  return pos;
}

// ---------- puffy orchard trees: 3 variants, one InstancedMesh per part per variant ----------
// Each tree = short tilted brown trunk + 6–9 overlapping leaf spheres (2–3 greens via instance
// color), some with tiny red apples. Round clustered canopies, NOT lollipops.
const CROWN_GEO = new THREE.SphereGeometry(1, 7, 5); // 56 tris — cheaper than SPH_LO for 1000+ crowns
export function makeLushTrees(scene, treePos, rnd, greens, groundH, fade) {
  const G = greens || [0x4fae3f, 0x6cc84e, 0x3c9a3a, 0x5cbb46];
  const V = [
    { trunkH: 1.9, trunkR: .3, tilt: .1, canopyY: 3.0, blobs: 7, spread: 1.15 },
    { trunkH: 1.5, trunkR: .36, tilt: -.14, canopyY: 2.6, blobs: 8, spread: 1.3 },
    { trunkH: 2.3, trunkR: .26, tilt: .07, canopyY: 3.5, blobs: 6, spread: 1.0 },
  ];
  const trunks = V.map(() => []), crowns = V.map(() => []), crownCol = V.map(() => []);
  const apples = [], col = new THREE.Color();
  treePos.forEach(([x, z, s], i) => {
    const v = i % 3, T = V[v];
    const S = s * (.9 + rnd() * .25), Y = groundH(x, z);
    dum.rotation.set(T.tilt, rnd() * 3, T.tilt * .6); // short trunk, slightly off-vertical
    dum.position.set(x, Y + T.trunkH * .5 * S, z);
    dum.scale.set(T.trunkR * S, T.trunkH * S, T.trunkR * S);
    dum.updateMatrix();
    const ti = trunks[v].length;
    trunks[v].push({ m: dum.matrix.clone(), x, z });
    // canopy: one center puff + a ring of overlapping spheres
    const cY = Y + T.canopyY * S;
    const nB = T.blobs + (rnd() * 2 | 0);
    const spots = [[0, .4 * S, 0, 1.05]];
    for (let k = 0; k < nB - 1; k++) {
      const a = k / (nB - 1) * Math.PI * 2 + rnd() * .9;
      const rr = T.spread * S * (.5 + rnd() * .55);
      spots.push([Math.cos(a) * rr, (rnd() - .45) * .9 * S, Math.sin(a) * rr, .8 + rnd() * .35]);
    }
    spots.forEach(([ox, oy, oz, r], k) => {
      dum.rotation.set(0, 0, 0);
      dum.position.set(x + ox, cY + oy, z + oz);
      dum.scale.setScalar(r * S);
      dum.updateMatrix();
      crowns[v].push({ m: dum.matrix.clone(), x: x + ox, z: z + oz });
      crownCol[v].push(col.set(G[(i + k) % G.length]));
    });
    if (rnd() < .5) for (let k = 0; k < 4 + (rnd() * 3 | 0); k++) { // little red apples
      const a = rnd() * Math.PI * 2, r = T.spread * S * (.7 + rnd() * .6);
      apples.push([x + Math.cos(a) * r, cY + (rnd() - .5) * 1.4 * S, z + Math.sin(a) * r]);
    }
  });
  const trunkIMs = [], crownIMs = [];
  V.forEach((T, v) => {
    const tIM = new THREE.InstancedMesh(CYL, mat(0x8a6238), trunks[v].length);
    trunks[v].forEach((t, k) => { tIM.setMatrixAt(k, t.m); if (fade) fade.add(tIM, k, t.x, t.z, t.m); });
    tIM.castShadow = false; scene.add(tIM); trunkIMs.push(tIM);
    const cIM = new THREE.InstancedMesh(CROWN_GEO, new THREE.MeshStandardMaterial({ roughness: .8 }), crowns[v].length);
    crowns[v].forEach((c, k) => { cIM.setMatrixAt(k, c.m); cIM.setColorAt(k, crownCol[v][k]); if (fade) fade.add(cIM, k, c.x, c.z, c.m); });
    cIM.castShadow = false; scene.add(cIM); crownIMs.push(cIM);
  });
  if (apples.length) {
    const aIM = new THREE.InstancedMesh(SPH_TINY, mat(0xdd3322), apples.length);
    apples.forEach(([x, y, z], k) => {
      dum.rotation.set(0, 0, 0); dum.position.set(x, y, z); dum.scale.setScalar(.14); dum.updateMatrix();
      aIM.setMatrixAt(k, dum.matrix);
    });
    aIM.castShadow = false; scene.add(aIM);
  }
  return { trunkIMs, crownIMs };
}

// ---------- grass tufts: 3 crossed thin blades, instanced, denser along the road & fences ----------
export function makeGrass(scene, road, B, rnd, groundH, count = 5200) {
  // tuft geometry: 3 tapered blades crossed at 60°, 6 tris total, DoubleSide
  const pos = [], nor = [], idx = [];
  const greens = [[.42, .68, .2], [.5, .74, .24], [.34, .6, .17]];
  for (let b = 0; b < 3; b++) {
    const a = b * Math.PI / 3 + .35, ca = Math.cos(a), sa = Math.sin(a);
    const w = .045, h = .5 + (b % 2) * .14, lean = .13;
    const v0 = pos.length / 3;
    // bottom edge ±perp, top edge narrow & leaned over
    pos.push(-sa * w, 0, ca * w, sa * w, 0, -ca * w,
      ca * lean + sa * w * .3, h, sa * lean - ca * w * .3,
      ca * lean - sa * w * .3, h, sa * lean + ca * w * .3);
    for (let k = 0; k < 4; k++) nor.push(0, 1, 0);
    idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide, roughness: 1,
  }), count);
  const col = new THREE.Color();
  let n = 0;
  const put = (x, z, s) => {
    dum.position.set(x, groundH(x, z) - .03, z);
    dum.rotation.set(0, rnd() * 6.28, 0);
    dum.scale.set(s, s * (.8 + rnd() * .5), s);
    dum.updateMatrix();
    im.setMatrixAt(n, dum.matrix);
    im.setColorAt(n, col.setRGB(greens[n % 3][0], greens[n % 3][1], greens[n % 3][2]));
    n++;
  };
  // denser along the road edges & fences
  for (let i = 0; i < road.length - 1 && n < count * .72; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
    const tufts = Math.round(len * 2.2);
    for (let k = 0; k < tufts && n < count * .72; k++) {
      const t = rnd(), side = rnd() < .5 ? -1 : 1, off = 3 + rnd() * 4;
      put(x1 + dx * t - dz / len * off * side, z1 + dz * t + dx / len * off * side, .9 + rnd() * .8);
    }
  }
  while (n < count) put(B.x0 + rnd() * (B.x1 - B.x0), B.z0 + rnd() * (B.z1 - B.z0), .9 + rnd() * .8);
  im.count = n;
  im.castShadow = false;
  scene.add(im);
  return im;
}

// ---------- flowers: buttercups in patches (yellow) + white & pink, instanced, 1 draw call ----------
// One merged flower geometry (5 petal quads + tiny orange-ish center); instance color tints it.
export function makeFlowerFields(scene, road, B, rnd, groundH, count = 1600) {
  const parts = [];
  for (let k = 0; k < 5; k++) { // 5 petals: small tilted quads around the center
    const a = k / 5 * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const g = new THREE.PlaneGeometry(.09, .13);
    g.rotateX(-Math.PI / 2.6); // tilt up
    g.rotateY(-a);
    g.translate(ca * .075, .17, sa * .075);
    parts.push({ geo: g, color: 0xffffff, mat: new THREE.Matrix4() });
  }
  const center = new THREE.SphereGeometry(.035, 4, 3);
  center.translate(0, .18, 0);
  parts.push({ geo: center, color: 0xff9a1e, mat: new THREE.Matrix4() });
  const flowerGeo = mergeMesh(parts).geometry; // vertex-colored template (mergeMesh returns a Mesh)
  const TINT = [0xffe14a, 0xffd21e, 0xfff06a, 0xffffff, 0xffa8c8]; // mostly buttercup yellow
  const im = new THREE.InstancedMesh(flowerGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), count);
  const col = new THREE.Color();
  let n = 0;
  const put = (x, z, s) => {
    dum.position.set(x, groundH(x, z) - .02, z);
    dum.rotation.set(0, rnd() * 6.28, 0);
    dum.scale.setScalar(s);
    dum.updateMatrix();
    im.setMatrixAt(n, dum.matrix);
    im.setColorAt(n, col.set(TINT[rnd() < .68 ? (rnd() * 3 | 0) : 3 + (rnd() * 2 | 0)]));
    n++;
  };
  // patches across the fields (kept inside the play bounds so they're actually seen)
  for (let p = 0; p < 60 && n < count * .55; p++) {
    const px = B.x0 + rnd() * (B.x1 - B.x0), pz = B.z0 + rnd() * (B.z1 - B.z0);
    if (roadDist(road, px, pz) < 3.4) continue;
    const nn = 14 + (rnd() * 18 | 0);
    for (let k = 0; k < nn && n < count * .55; k++) put(px + (rnd() - .5) * 8, pz + (rnd() - .5) * 8, 1 + rnd() * .7);
  }
  // clusters hugging the road edges (the camera side sees them up close) — extra big ones
  while (n < count) {
    const i = (rnd() * (road.length - 1)) | 0;
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
    const t = rnd(), side = rnd() < .5 ? -1 : 1, off = 3.1 + rnd() * 2.2;
    put(x1 + dx * t - dz / len * off * side, z1 + dz * t + dx / len * off * side, 1.3 + rnd() * 1.1);
  }
  im.count = n;
  im.castShadow = false;
  scene.add(im);
  return im;
}

// ---------- round bushes (3–5 sphere clusters) + grey rounded rocks along road & streams ----------
export function makeBushesRocks(scene, road, streamLines, B, rnd, groundH, fade, bushGreens, avoid = []) {
  const col = new THREE.Color();
  const GREENS = bushGreens || [0x3f9a3a, 0x55b04a, 0x2f8a34];
  const GREYS = [0x9aa0a3, 0x878d90, 0xabafb0];
  const bushSpots = [], rocks = [];
  // bushes: clusters by the road & stream banks
  for (let b = 0; b < 55 && bushSpots.length < 55; b++) {
    let x, z;
    if (streamLines.length && b % 2) {
      const s = streamLines[b % streamLines.length];
      const t = rnd();
      x = s.x1 + (s.x2 - s.x1) * t + (rnd() - .5) * 8; z = s.z1 + (s.z2 - s.z1) * t + (rnd() - .5) * 8;
    } else {
      const i = (rnd() * (road.length - 1)) | 0;
      const [x1, z1] = road[i], [x2, z2] = road[i + 1];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
      const t = rnd(), side = rnd() < .5 ? -1 : 1, off = 4 + rnd() * 5;
      x = x1 + dx * t - dz / len * off * side; z = z1 + dz * t + dx / len * off * side;
    }
    if (roadDist(road, x, z) < 3.6) continue;
    if (avoid.some(([ax, az]) => (ax - x) ** 2 + (az - z) ** 2 < 49)) continue; // keep bridges clear
    bushSpots.push([x, z]);
  }
  // rocks: scattered + along road edges + stream banks
  for (let i = 0; i < 120 && rocks.length < 46; i++) {
    let x, z;
    if (i < 16) { x = B.x0 + rnd() * (B.x1 - B.x0); z = B.z0 + rnd() * (B.z1 - B.z0); if (roadDist(road, x, z) < 6) continue; }
    else if (streamLines.length && i % 2) {
      const s = streamLines[0];
      const t = rnd();
      const dx = s.x2 - s.x1, dz = s.z2 - s.z1, len = Math.hypot(dx, dz) || 1;
      const side = rnd() < .5 ? -1 : 1, off = 2.6 + rnd() * 1.2;
      x = s.x1 + dx * t - dz / len * off * side; z = s.z1 + dz * t + dx / len * off * side;
    } else {
      const i2 = (rnd() * (road.length - 1)) | 0;
      const [x1, z1] = road[i2], [x2, z2] = road[i2 + 1];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
      const t = rnd(), side = rnd() < .5 ? -1 : 1, off = 3.6 + rnd() * 2.5;
      x = x1 + dx * t - dz / len * off * side; z = z1 + dz * t + dx / len * off * side;
    }
    if (avoid.some(([ax, az]) => (ax - x) ** 2 + (az - z) ** 2 < 49)) continue;
    rocks.push([x, z, .5 + rnd() * .7, rnd() * 3]);
  }
  // bushes: one InstancedMesh, 3–5 spheres each
  const per = [];
  bushSpots.forEach(([x, z]) => { per.push(3 + (rnd() * 3 | 0)); });
  const total = per.reduce((a, b) => a + b, 0);
  const bushIM = new THREE.InstancedMesh(SPH_LO, new THREE.MeshStandardMaterial({ roughness: .85 }), total);
  let bi = 0;
  bushSpots.forEach(([x, z], k) => {
    const Y = groundH(x, z);
    const baseR = .7 + rnd() * .4;
    for (let j = 0; j < per[k]; j++) {
      const a = j / per[k] * Math.PI * 2 + rnd();
      const r = j ? baseR * (.5 + rnd() * .4) : baseR;
      const ox = j ? Math.cos(a) * baseR * .55 : 0, oz = j ? Math.sin(a) * baseR * .55 : 0;
      dum.rotation.set(0, rnd() * 3, 0);
      dum.position.set(x + ox, Y + r * .55, z + oz);
      dum.scale.set(r, r * .8, r);
      dum.updateMatrix();
      bushIM.setMatrixAt(bi, dum.matrix);
      bushIM.setColorAt(bi, col.set(GREENS[(k + j) % 3]));
      if (fade) fade.add(bushIM, bi, x, z, dum.matrix);
      bi++;
    }
  });
  bushIM.castShadow = false; scene.add(bushIM);
  // rocks
  const rockIM = new THREE.InstancedMesh(SPH_LO, new THREE.MeshStandardMaterial({ roughness: .95 }), rocks.length);
  rocks.forEach(([x, z, r, a], i) => {
    dum.rotation.set(0, a, 0);
    dum.position.set(x, groundH(x, z) + r * .3, z);
    dum.scale.set(r, r * .68, r * .85);
    dum.updateMatrix();
    rockIM.setMatrixAt(i, dum.matrix);
    rockIM.setColorAt(i, col.set(GREYS[i % 3]));
    if (fade) fade.add(rockIM, i, x, z, dum.matrix);
  });
  rockIM.castShadow = false; scene.add(rockIM);
  return { bushIM, rockIM };
}

// ---------- turquoise water (slightly glossy) + stone arch bridges of grey-beige blocks ----------
export const WATER_MAT = new THREE.MeshStandardMaterial({ color: 0x5fd6cd, roughness: .18, metalness: 0 });
export function makeWater(scene, lines) { // lines: {x, z, dx, dz, len, wide}
  const im = new THREE.InstancedMesh(BOX, WATER_MAT, lines.length);
  lines.forEach((s, i) => {
    dum.position.set(s.x, .02, s.z);
    dum.rotation.set(0, Math.atan2(s.dx, s.dz), 0);
    dum.scale.set(s.wide, .05, s.len);
    dum.updateMatrix();
    im.setMatrixAt(i, dum.matrix);
  });
  im.castShadow = false; scene.add(im);
  return im;
}
export function makeStoneBridge(scene, x, z, dirX, dirZ) {
  // local +Z = travel (road) direction; a shallow stone arch spans it in the Z-Y plane,
  // the water flows through the opening along local X.
  const S = [0xcfc6b0, 0xbcb39c, 0xdad2bc];
  const parts = [];
  const N = 9, SPAN = 7.6;
  for (let i = 0; i < N; i++) { // arch ring of rounded stone blocks under the deck
    const u = (i + .5) / N;
    const zz = (u - .5) * SPAN;
    const yy = Math.sin(u * Math.PI) * .3 - .22;
    const slope = Math.cos(u * Math.PI) * .3 * Math.PI / SPAN;
    parts.push({ geo: BOX, color: S[i % 2], mat: new THREE.Matrix4()
      .compose(new THREE.Vector3(0, yy, zz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan(slope), 0, 0)),
        new THREE.Vector3(5.8, .55, .8)) });
  }
  parts.push({ geo: BOX, color: S[2], mat: new THREE.Matrix4().makeTranslation(0, .22, 0).scale(new THREE.Vector3(6.5, .3, 9)) }); // deck
  parts.push({ geo: BOX, color: S[1], mat: new THREE.Matrix4().makeTranslation(-2.95, .55, 0).scale(new THREE.Vector3(.5, .55, 8.6)) }); // parapets
  parts.push({ geo: BOX, color: S[1], mat: new THREE.Matrix4().makeTranslation(2.95, .55, 0).scale(new THREE.Vector3(.5, .55, 8.6)) });
  parts.push({ geo: BOX, color: S[0], mat: new THREE.Matrix4().makeTranslation(0, .02, -4.7).scale(new THREE.Vector3(6.2, .45, 1.2)) }); // abutments
  parts.push({ geo: BOX, color: S[0], mat: new THREE.Matrix4().makeTranslation(0, .02, 4.7).scale(new THREE.Vector3(6.2, .45, 1.2)) });
  const m = mergeMesh(parts);
  m.position.set(x, 0, z);
  m.rotation.y = Math.atan2(dirX, dirZ);
  m.castShadow = false;
  scene.add(m);
  return m;
}

// ---------- far backdrop: painted panorama of layered hills, orchard dots & tiny farms ----------
// A big open cylinder around the world, BackSide, fog:false — the haze is painted into the
// texture so it fades softly into the warm horizon. 1 draw call.
export function makeBackdrop(scene, B, theme, rnd) {
  const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
  const R = Math.hypot(B.x1 - B.x0, B.z1 - B.z0) / 2 + 80;
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256;
  const g = c.getContext('2d');
  const haze = new THREE.Color(theme.horizon ?? theme.sky);
  const grass = new THREE.Color(theme.ground);
  const mix = (col, f) => '#' + col.clone().lerp(haze, f).getHexString();
  // three layered hill silhouettes (sine sums → seamless wrap), far = most hazed
  const layers = [
    { base: 120, amp: 42, f: .72, col: mix(grass, .42), dots: 0 },
    { base: 152, amp: 36, f: .45, col: mix(grass, .26), dots: 26 },
    { base: 188, amp: 26, f: .18, col: mix(grass, .1), dots: 18 },
  ];
  const ph = [rnd() * 9, rnd() * 9, rnd() * 9];
  layers.forEach((L, li) => {
    g.fillStyle = L.col;
    g.beginPath(); g.moveTo(0, 256);
    for (let x = 0; x <= 2048; x += 8) {
      const a = x / 2048 * Math.PI * 2;
      const y = L.base - L.amp * (.55 * Math.sin(a * (2 + li) + ph[li]) + .45 * Math.sin(a * (5 + li * 2) + ph[li] * 2));
      g.lineTo(x, y);
    }
    g.lineTo(2048, 256); g.closePath(); g.fill();
    // tiny orchard dots on the hill slopes
    g.fillStyle = mix(new THREE.Color(0x2f7a34), L.f + .15);
    for (let k = 0; k < L.dots; k++) {
      const x = rnd() * 2048, y = L.base + 8 + rnd() * 30;
      g.beginPath(); g.arc(x, y, 2.4 + rnd() * 2, 0, 6.28); g.fill();
    }
    if (li === 2) for (let k = 0; k < 3; k++) { // 2–3 tiny farm houses on the nearest layer
      const x = rnd() * 2048, y = L.base + 14 + rnd() * 18;
      g.fillStyle = '#f5ead2'; g.fillRect(x, y, 14, 9);
      g.fillStyle = '#b8563e';
      g.beginPath(); g.moveTo(x - 2, y); g.lineTo(x + 7, y - 7); g.lineTo(x + 16, y); g.closePath(); g.fill();
    }
  });
  // warm haze bleeding up from the bottom & fading out at the top
  const grad = g.createLinearGradient(0, 90, 0, 256);
  grad.addColorStop(0, `rgba(${haze.r * 255 | 0},${haze.g * 255 | 0},${haze.b * 255 | 0},0)`);
  grad.addColorStop(1, `rgba(${haze.r * 255 | 0},${haze.g * 255 | 0},${haze.b * 255 | 0},.55)`);
  g.fillStyle = grad; g.fillRect(0, 0, 2048, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.CylinderGeometry(R, R, 150, 48, 1, true);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    map: tex, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false,
  }));
  mesh.position.set(cx, 38, cz);
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mesh;
}

// ---------- a stream beside the road (levels with no crossing) + its rock lines ----------
// Returns the water line descriptors for makeWater and the bank lines for rocks/bushes.
export function makeRoadsideStream(curve, rnd) {
  const len = curve.getLength();
  const s = len * (.3 + rnd() * .4);
  const p = curve.getPointAt(s / len), t = curve.getTangentAt(s / len);
  const side = rnd() < .5 ? 1 : -1, off = 11 + rnd() * 3;
  const nx = -t.z * side, nz = t.x * side;
  const cx = p.x + nx * off, cz = p.z + nz * off;
  const streamLen = 44;
  const water = { x: cx, z: cz, dx: t.x, dz: t.z, len: streamLen, wide: 4.2 };
  const bank = { x1: cx - t.x * streamLen / 2, z1: cz - t.z * streamLen / 2, x2: cx + t.x * streamLen / 2, z2: cz + t.z * streamLen / 2 };
  return { water, bank };
}
