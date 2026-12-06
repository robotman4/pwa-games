// Golden-hour countryside scenery: hills, clouds, cauliflower trees, rail fences, rocks,
// pebbles, buttercup flowers, the red dairy barn with silos, picture-style cows,
// the golden destination pin and the road chevrons.
import { THREE } from '../../shared/engine.js';
import { BOX, SPH, SPH_LO, SPH_TINY, DOME, CYL, CONE, CONE12, TOR, ARC, RBOX, mat, M4, mergeMesh, blob, makeItem, VCMAT } from './art.js';

// ----- rolling hills + ponds: merged into ONE mesh -----
export function makeHills(scene, snow, autumn) {
  const G = snow ? [0xeef4fb, 0xe2ecf8, 0xf6faff] : autumn ? [0xc9b25a, 0xbda74e, 0xd6bf62] : [0x8fcf5a, 0x7cc04e, 0xa6d86b];
  const FAR = snow ? [0xc9d8ea, 0xc0d0e4, 0xd2dcec] : [0x84b895, 0x7fae9b, 0x93c2a4];
  const parts = [];
  [[-52, -25, 18, 5.5], [46, -35, 16, 4.5], [-46, -75, 20, 6], [50, -80, 18, 5.5], [-28, -115, 22, 6.5],
    [34, -118, 20, 5.5], [-58, 8, 16, 4.5], [54, 12, 17, 5], [-22, 24, 15, 4], [26, -8, 13, 3.5],
    [-40, 42, 14, 4], [44, -110, 16, 4.5], [-64, -48, 15, 4.5], [62, -56, 15, 4.5]]
    .forEach(([x, z, r, h], i) => parts.push([SPH_LO, G[i % 3], x, 0, z, r, h, r * .8]));
  // distant bluish-green hills for depth
  [[-70, -160, 30, 9], [0, -178, 34, 11], [70, -160, 30, 9], [-110, -120, 26, 8], [110, -120, 26, 8],
    [0, 95, 30, 8], [-85, 85, 26, 7], [90, 78, 26, 7]]
    .forEach(([x, z, r, h], i) => parts.push([SPH_LO, FAR[i % 3], x, 0, z, r, h, r * .7]));
  [[-19, 11, 4.5, 3.2], [25, -31, 3.5, 2.6]].forEach(([x, z, rx, rz]) => parts.push([SPH_LO, snow ? 0xbfe0f0 : 0x4aa8e8, x, .02, z, rx, .06, rz]));
  blob(scene, false, ...parts);
}

// ----- big fluffy clouds: pure white (unlit MeshBasic so they never look beige),
// with a light blue-grey underside layer for volume — two merged meshes total -----
export function makeClouds(scene) {
  const top = [], bot = [];
  [[-45, 26, -55, 1.2], [38, 30, -70, 1.4], [8, 34, -90, 1.6], [-68, 27, -18, 1.1], [62, 25, -28, 1.2],
    [-18, 31, 55, 1.3], [55, 28, 40, 1]].forEach(([x, y, z, s]) => {
    for (let k = 0; k < 5; k++) {
      const r = (1.6 + Math.random()) * s;
      const cx = x + (k - 2) * 1.7 * s, cy = y + (k % 2) * .8 * s, cz = z + (Math.random() - .5) * 1.5;
      top.push({ geo: SPH_LO, color: 0xffffff, mat: M4(cx, cy, cz, r, r * .72, r) });
      bot.push({ geo: SPH_LO, color: 0xe8f0fa, mat: M4(cx, cy - r * .3, cz, r * .96, r * .55, r * .96) }); // shaded belly
    }
  });
  const basic = new THREE.MeshBasicMaterial({ vertexColors: true });
  scene.add(mergeMesh(top, basic), mergeMesh(bot, basic));
}

// ----- round cauliflower trees: trunk IM + crown-sphere IM (2 greens) + apple IM -----
export function makeTrees(scene, treePos, rnd, greens) {
  const G = greens || [0x3faa44, 0x5ec44e, 0x2f9440];
  const trunkIM = new THREE.InstancedMesh(CYL, mat(0x8a6238), treePos.length);
  const crownIM = new THREE.InstancedMesh(SPH, new THREE.MeshStandardMaterial({ roughness: .8 }), treePos.length * 6);
  const apples = [];
  const dum = new THREE.Object3D(), col = new THREE.Color();
  let ci = 0;
  treePos.forEach(([x, z], i) => {
    dum.rotation.set(0, 0, 0);
    dum.position.set(x, 1.2, z); dum.scale.set(.32, 2.4, .32); dum.updateMatrix(); trunkIM.setMatrixAt(i, dum.matrix);
    const base = 2.9 + rnd() * .5;
    // crown: 1 big + 5 overlapping spheres, alternating greens
    const blobs = [[0, base, 0, 1.25], ...Array.from({ length: 5 }, (_, k) => {
      const a = k / 5 * Math.PI * 2 + rnd();
      return [Math.cos(a) * .85, base - .3 + rnd() * .8, Math.sin(a) * .85, .85 + rnd() * .3];
    })];
    blobs.forEach(([ox, oy, oz, r], k) => {
      dum.position.set(x + ox, oy, z + oz); dum.scale.setScalar(r); dum.updateMatrix();
      crownIM.setMatrixAt(ci, dum.matrix);
      crownIM.setColorAt(ci, col.set(G[(i + k) % G.length])); ci++;
    });
    if (rnd() < .45) for (let k = 0; k < 5; k++) { // red apples on some trees
      const a = rnd() * Math.PI * 2, r = 1 + rnd() * .8;
      apples.push([x + Math.cos(a) * r, base + (rnd() - .4) * 1.1, z + Math.sin(a) * r]);
    }
  });
  crownIM.count = ci;
  crownIM.castShadow = trunkIM.castShadow = false; // trees don't cast: keeps the software-renderer first frame cheap
  scene.add(trunkIM, crownIM);
  if (apples.length) {
    const appleIM = new THREE.InstancedMesh(SPH_TINY, mat(0xdd3322), apples.length);
    apples.forEach(([x, y, z], k) => {
      dum.position.set(x, y, z); dum.scale.setScalar(.13); dum.updateMatrix(); appleIM.setMatrixAt(k, dum.matrix);
    });
    scene.add(appleIM);
  }
}

// ----- smooth winding dirt road: ONE continuous ribbon mesh per road -----
// A CatmullRomCurve3 through the road points, sampled ~8× per unit; each sample
// gives 2 vertices (left/right along the XZ curve normal). All ribbons (soft light
// edge, main dirt, two darker wheel ruts) are merged into one vertex-colored mesh.
const ROAD_W = 5.5;
function ribbonParts(curve, width, y, color, offset = 0) {
  const n = Math.max(2, Math.round(curve.getLength() * 8));
  const pts = curve.getSpacedPoints(n);
  const pos = [], col = [], idx = [];
  const c = new THREE.Color(color), half = width / 2;
  for (let i = 0; i <= n; i++) {
    const p = pts[i], r = pts[Math.max(0, i - 1)], q = pts[Math.min(n, i + 1)];
    let tx = q.x - r.x, tz = q.z - r.z;
    const l = Math.hypot(tx, tz) || 1;
    const nx = -tz / l, nz = tx / l;
    pos.push(p.x + nx * (offset + half), y, p.z + nz * (offset + half));
    pos.push(p.x + nx * (offset - half), y, p.z + nz * (offset - half));
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } // CCW seen from above → normal up
  }
  return { pos, col, idx };
}
function mergeRibbons(parts) {
  let vc = 0, ic = 0;
  parts.forEach(p => { vc += p.pos.length / 3; ic += p.idx.length; });
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3), idx = new Uint16Array(ic);
  let vo = 0, io = 0;
  for (const p of parts) {
    pos.set(p.pos, vo * 3); col.set(p.col, vo * 3); idx.set(p.idx, io);
    for (let i = 0; i < p.pos.length / 3; i++) nor[(vo + i) * 3 + 1] = 1; // flat, facing up
    vo += p.pos.length / 3; io += p.idx.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return new THREE.Mesh(g, VCMAT);
}
export function roadCurve(points) {
  return new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
}
export function makeRoad(scene, curve, width = ROAD_W, snow = false) {
  const C = snow ? [0xffffff, 0xe9eef6, 0xcfd9e6, 0xcfd9e6] : [0xd7b08a, 0xc08a5a, 0xa8744a, 0xa8744a];
  const m = mergeRibbons([
    ribbonParts(curve, width + .3, .015, C[0]),            // soft lighter edge blending into the ground
    ribbonParts(curve, width, .02, C[1]),                  // the road itself, flush with the ground
    ribbonParts(curve, .35, .025, C[2], .6),               // darker wheel rut (left)
    ribbonParts(curve, .35, .025, C[3], -.6),              // darker wheel rut (right)
  ]);
  scene.add(m);
  return m;
}

// ----- wooden rail fences beside the road: posts IM + rails IM, sampled along the curve -----
// Posts sit at width/2 + 1 from the centerline (never on the road); rails connect consecutive posts.
export function makeFences(scene, curve, narrow) {
  const dum = new THREE.Object3D();
  const off = ROAD_W / 2 + 1;
  const n = Math.max(2, Math.round(curve.getLength() / 2.5));
  const pts = curve.getSpacedPoints(n);
  const dense = curve.getSpacedPoints(Math.ceil(curve.getLength())); // safety: keep posts off the road
  const onCurve = (x, z) => dense.some(p => Math.hypot(x - p.x, z - p.z) < ROAD_W / 2 + .4);
  const fencePos = [], rails = [];
  (narrow ? [1, -1] : [1]).forEach(s => {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const p = pts[i], r = pts[Math.max(0, i - 1)], q = pts[Math.min(n, i + 1)];
      let tx = q.x - r.x, tz = q.z - r.z;
      const l = Math.hypot(tx, tz) || 1;
      const px = p.x - tz / l * s * off, pz = p.z + tx / l * s * off;
      if (onCurve(px, pz)) { prev = null; continue; } // pinch at a sharp corner: skip rather than cross the road
      fencePos.push([px, pz]);
      if (prev) rails.push([(prev[0] + px) / 2, (prev[1] + pz) / 2, Math.atan2(px - prev[0], pz - prev[1]), Math.hypot(px - prev[0], pz - prev[1])]);
      prev = [px, pz];
    }
  });
  const postIM = new THREE.InstancedMesh(BOX, mat(0x9a6a3e), fencePos.length);
  fencePos.forEach(([px, pz], i) => {
    dum.rotation.set(0, 0, 0); dum.position.set(px, .55, pz); dum.scale.set(.16, 1.1, .16); dum.updateMatrix();
    postIM.setMatrixAt(i, dum.matrix);
  });
  const railIM = new THREE.InstancedMesh(BOX, mat(0xa8784a), rails.length * 2);
  let ri = 0;
  rails.forEach(([px, pz, a, len]) => {
    [.5, .88].forEach(h => {
      dum.rotation.set(0, a, 0); dum.position.set(px, h, pz); dum.scale.set(.09, .13, len); dum.updateMatrix();
      railIM.setMatrixAt(ri++, dum.matrix);
    });
  });
  scene.add(postIM, railIM);
}

// ----- grey rounded rocks + tiny pebbles at the road edges -----
export function makeRocks(scene, rnd, nearRoad) {
  const dum = new THREE.Object3D(), col = new THREE.Color();
  const GREYS = [0x9aa0a3, 0x878d90, 0xabafb0];
  const rocks = [];
  for (let i = 0; i < 16 && rocks.length < 16; i++) {
    const x = (rnd() - .5) * 80, z = -rnd() * 85 + 8;
    if (nearRoad(x, z)) continue;
    rocks.push([x, z, .6 + rnd() * .7, rnd() * 3]);
  }
  const rockIM = new THREE.InstancedMesh(SPH, new THREE.MeshStandardMaterial({ roughness: .95 }), rocks.length);
  rocks.forEach(([x, z, r, a], i) => {
    dum.rotation.set(0, a, 0); dum.position.set(x, r * .35, z); dum.scale.set(r, r * .68, r * .85); dum.updateMatrix();
    rockIM.setMatrixAt(i, dum.matrix); rockIM.setColorAt(i, col.set(GREYS[i % 3]));
  });
  scene.add(rockIM);
}
export function makePebbles(scene, road, rnd, dum) {
  const IM = new THREE.InstancedMesh(SPH_TINY, mat(0xa89272), road.length * 6);
  let n = 0;
  for (let i = 0; i < road.length - 1; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    for (let k = 0; k < 3; k++) {
      const t = rnd(), s = (rnd() < .5 ? -1 : 1) * (2.5 + rnd() * .5);
      dum.rotation.set(0, 0, 0);
      dum.position.set(x1 + dx * t - dz / len * s, .1, z1 + dz * t + dx / len * s);
      dum.scale.set(.1 + rnd() * .1, .07, .1 + rnd() * .1); dum.updateMatrix();
      IM.setMatrixAt(n++, dum.matrix);
    }
  }
  IM.count = n; scene.add(IM);
}

// ----- tiny buttercup flowers: 5 petal spheres around an orange center on a green stem,
// ~0.25 across. One InstancedMesh for petals, one for centers, one for stems — 3 draw calls total. -----
function flowerMeshes(scene, centers, rnd) {
  const n = centers.length;
  const petals = new THREE.InstancedMesh(SPH_TINY, new THREE.MeshStandardMaterial({ roughness: .6 }), n * 5);
  const middles = new THREE.InstancedMesh(SPH_TINY, mat(0xff8a1e), n);
  const stems = new THREE.InstancedMesh(CYL, mat(0x3f9a3a), n);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const C = [0xffd21e, 0xffe84a, 0xffc400, 0xffdd33];
  let pi = 0;
  centers.forEach(([x, z, s]) => {
    const h = .16 * s;
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, h / 2, z); dummy.scale.set(.018 * s, h, .018 * s); dummy.updateMatrix();
    stems.setMatrixAt(pi, dummy.matrix);
    dummy.position.set(x, h + .02 * s, z); dummy.scale.setScalar(.035 * s); dummy.updateMatrix();
    middles.setMatrixAt(pi, dummy.matrix);
    for (let k = 0; k < 5; k++) { // 5 tiny petals in a ring
      const a = k / 5 * Math.PI * 2;
      dummy.position.set(x + Math.cos(a) * .07 * s, h + .015 * s, z + Math.sin(a) * .07 * s);
      dummy.scale.set(.045 * s, .028 * s, .045 * s); dummy.updateMatrix();
      petals.setMatrixAt(pi * 5 + k, dummy.matrix);
      petals.setColorAt(pi * 5 + k, col.set(C[(rnd() * C.length) | 0]));
    }
    pi++;
  });
  [petals, middles, stems].forEach(im => { im.instanceMatrix.needsUpdate = true; scene.add(im); });
  if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
}

// ----- buttercups: field clusters + a foreground cluster hugging the road edge near the start -----
export function makeFlowers(scene, rnd, nearRoad, road) {
  const centers = [];
  // field clusters
  for (let p = 0; p < 14; p++) {
    const x = (rnd() - .5) * 80, z = -rnd() * 78 + 8;
    if (nearRoad(x, z)) continue;
    for (let k = 0; k < 10; k++) centers.push([x + (rnd() - .5) * 3.5, z + (rnd() - .5) * 3.5, .8 + rnd() * .5]);
  }
  // big roadside cluster near the start (both sides of the first stretch)
  let s = 2;
  while (s < 26) {
    const p = pathAt(road, s); if (!p) break;
    for (const side of [-1, 1]) {
      const cx = p.x + p.nx * side * (3.6 + rnd()), cz = p.z + p.nz * side * (3.6 + rnd());
      for (let k = 0; k < 7; k++) centers.push([cx + (rnd() - .5) * 1.8, cz + (rnd() - .5) * 1.8, 1 + rnd() * .5]);
    }
    s += 2.6 + rnd() * 2;
  }
  flowerMeshes(scene, centers, rnd);
}
function pathAt(road, d) { // point + normal at distance d along the road
  let acc = 0;
  for (let i = 0; i < road.length - 1; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    if (acc + len >= d) { const t = (d - acc) / len; return { x: x1 + dx * t, z: z1 + dz * t, nx: -dz / len, nz: dx / len }; }
    acc += len;
  }
  return null;
}

// ----- bumpy dirt shortcut: pick the sharpest road corner and cut it with a dirt path.
// Returns the waypoint list, or null when no corner is sharp enough. -----
export function findDirtShortcut(road) {
  let bi = -1, bestTurn = 1.15;
  for (let i = 1; i < road.length - 1; i++) {
    const [ax, az] = road[i - 1], [bx, bz] = road[i], [cx, cz] = road[i + 1];
    const v1x = ax - bx, v1z = az - bz, v2x = cx - bx, v2z = cz - bz;
    const l1 = Math.hypot(v1x, v1z) || 1, l2 = Math.hypot(v2x, v2z) || 1;
    const turn = Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1z * v2z) / (l1 * l2))));
    if (turn > bestTurn) { bestTurn = turn; bi = i; }
  }
  if (bi < 1) return null;
  const A = road[bi - 1], B = road[bi], C = road[bi + 1];
  // bow the path a little toward the corner so it stays shorter than the road
  return [A, [(A[0] + C[0]) / 2 * .72 + B[0] * .28, (A[1] + C[1]) / 2 * .72 + B[1] * .28], C];
}

// ----- bumpy dirt shortcut path itself: one smooth ribbon joining the main road -----
export function makeDirtPath(scene, pts) {
  const dum = new THREE.Object3D();
  const curve = roadCurve(pts);
  scene.add(mergeRibbons([ribbonParts(curve, 3.4, .02, 0xa8763e)]));
  // little bumps & ruts so it reads as "rough"
  const bumps = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    for (let k = 0; k < 4; k++) {
      const t = rndB();
      bumps.push([x1 + (x2 - x1) * t + (rndB() - .5) * 2, .1, z1 + (z2 - z1) * t + (rndB() - .5) * 2, .25 + rndB() * .3]);
    }
  }
  const bim = new THREE.InstancedMesh(SPH_LO, mat(0x8f6234), bumps.length);
  bumps.forEach(([x, y, z, r], i) => {
    dum.rotation.set(0, 0, 0); dum.position.set(x, y, z); dum.scale.set(r, r * .45, r); dum.updateMatrix();
    bim.setMatrixAt(i, dum.matrix);
  });
  scene.add(bim);
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    segs.push({ x1, z1, dx: x2 - x1, dz: z2 - z1, l2: (x2 - x1) ** 2 + (z2 - z1) ** 2 || 1 });
  }
  return { check(x, z) {
    for (const s of segs) {
      const t = Math.max(0, Math.min(1, ((x - s.x1) * s.dx + (z - s.z1) * s.dz) / s.l2));
      if (Math.hypot(x - (s.x1 + s.dx * t), z - (s.z1 + s.dz * t)) < 2) return true;
    }
    return false;
  } };
}
let seedB = 31; const rndB = () => (seedB = (seedB * 16807) % 2147483647) / 2147483647;

// ----- red dairy barn with white X-trim doors + two grey silos with blue domes -----
export function makeBarn(scene, x, z) {
  const dairy = new THREE.Group(); dairy.position.set(x, 0, z); scene.add(dairy);
  const RED = 0xc8402e, WHITE = 0xf7f3e8;
  blob(dairy, true,
    [RBOX(8, 4.2, 6, .25), RED, 0, 2.1, -4], // barn body
    [CONE, 0x8f3325, 0, 5.4, -4, 6.7, 2.6, 5.3, 0, Math.PI / 4, 0], // roof
    [BOX, WHITE, 0, 4.35, -1.1, 1.2, 1.2, .3], // hay-loft window frame
    [BOX, 0x8a5c34, 0, 4.35, -1.05, .8, .8, .2],
    // big doors with white X-trim
    [BOX, WHITE, 0, 1.5, -.98, 2.6, 3, .12],
    [BOX, RED, 0, 1.5, -.9, 2.2, 2.6, .1],
    [BOX, WHITE, 0, 1.5, -.83, .28, 3.1, .08, 0, 0, .72],
    [BOX, WHITE, 0, 1.5, -.83, .28, 3.1, .08, 0, 0, -.72],
    [BOX, WHITE, 0, 2.95, -.85, 2.6, .22, .1], [BOX, WHITE, 0, .12, -.85, 2.6, .22, .1],
    // two grey silos with blue domes
    [CYL, 0xc9ccd2, 5.6, 2.7, -5.5, 1.3, 5.4, 1.3],
    [DOME, 0x3d5a99, 5.6, 5.4, -5.5, 1.4, 1.3, 1.4],
    [CYL, 0xc9ccd2, -5.6, 2.2, -6.5, 1.1, 4.4, 1.1],
    [DOME, 0x3d5a99, -5.6, 4.4, -6.5, 1.2, 1.15, 1.2],
  );
  const ring = new THREE.Mesh(TOR, mat(0xffffff));
  ring.rotation.x = -Math.PI / 2; ring.position.set(3, .3, 3); ring.scale.setScalar(1.6);
  dairy.add(ring);
  return { group: dairy, ring };
}

// ----- picture-style cow: white rounded body, black patches, pink snout, happy eyes, brass bell -----
export function makeCow() {
  const g = new THREE.Group();
  blob(g, false,
    [RBOX(1.25, 1.05, 1.95, .4), 0xfdfdf6, 0, 1.2, 0], // body
    [SPH, 0x2b2b2b, .35, 1.55, .35, .4, .3, .55], // patches
    [SPH, 0x2b2b2b, -.45, 1.1, -.4, .3, .45, .4],
    [SPH, 0x2b2b2b, .1, .95, .95, .35, .3, .25],
    [RBOX(.72, .68, .62, .28), 0xfdfdf6, 0, 1.75, -1.25], // head
    [SPH, 0xf5a8b8, 0, 1.58, -1.62, .3, .22, .2], // pink snout
    [SPH, 0x2b2b2b, -.38, 2.02, -1.2, .14, .18, .1], // ears
    [SPH, 0x2b2b2b, .38, 2.02, -1.2, .14, .18, .1],
    // closed happy eyes (dark arcs) + brass bell on a leather strap
    [ARC, 0x2b2b2b, -.16, 1.86, -1.55, .08, .08, .08],
    [ARC, 0x2b2b2b, .16, 1.86, -1.55, .08, .08, .08],
    [BOX, 0x8a5c34, 0, 1.42, -1.32, .5, .1, .5],
    [SPH, 0xd4a017, 0, 1.28, -1.42, .12],
    [SPH, 0xf5b8c4, 0, .62, .7, .38, .22, .38], // udder
    ...[[-.42, .55], [.42, .55], [-.42, -.6], [.42, -.6]].map(([lx, lz]) => [CYL, 0xf4f4ec, lx, .38, lz, .13, .75, .13]),
    ...[[-.42, .55], [.42, .55], [-.42, -.6], [.42, -.6]].map(([lx, lz]) => [CYL, 0x2b2b2b, lx, .06, lz, .14, .12, .14]),
    [CYL, 0xf4f4ec, 0, 1.25, 1.05, .05, .6, .05], // tail
    [SPH, 0x2b2b2b, 0, .9, 1.08, .1],
  );
  return g;
}

// ----- golden map-pin destination marker: gold ball + down cone + milk-bottle icon + rays -----
export function makePin() {
  const pin = new THREE.Group();
  const rays = [];
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2;
    rays.push({ geo: BOX, color: 0xffe36e, mat: M4(Math.cos(a) * .85, .6 + Math.sin(a) * .85, 0, .42, .07, .07, 0, 0, a) });
  }
  pin.add(mergeMesh([
    { geo: SPH, color: 0xffc21e, mat: M4(0, .6, 0, .52) }, // gold ball
    { geo: CONE12, color: 0xffb300, mat: M4(0, -.15, 0, .34, .85, .34, Math.PI, 0, 0) }, // cone pointing down
    ...rays,
  ]));
  const icon = makeItem('milk'); icon.scale.setScalar(.55);
  icon.position.set(0, .05, .45); pin.add(icon); // white bottle icon on the ball
  return pin;
}

// ----- flat yellow chevrons on the road pointing toward the next house -----
export function makeChevrons(scene) {
  const geo = mergeMesh([
    { geo: BOX, color: 0xffd21e, mat: M4(-.26, 0, .05, .15, .07, .95, 0, -.7, 0) },
    { geo: BOX, color: 0xffd21e, mat: M4(.26, 0, .05, .15, .07, .95, 0, .7, 0) },
  ]).geometry;
  geo.material = mat(0xffd21e);
  const im = new THREE.InstancedMesh(geo, geo.material, 3);
  im.frustumCulled = false; scene.add(im);
  return im;
}

// ----- road path helpers: project a point onto the polyline, sample points along it -----
export function roadPath(road) {
  const segs = []; let total = 0;
  for (let i = 0; i < road.length - 1; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    segs.push({ x1, z1, dx, dz, len, acc: total }); total += len;
  }
  function project(x, z) { // distance along path of the closest point
    let best = 0, bd = 1e9;
    for (const s of segs) {
      const t = Math.max(0, Math.min(1, ((x - s.x1) * s.dx + (z - s.z1) * s.dz) / (s.len * s.len || 1)));
      const d = Math.hypot(x - (s.x1 + s.dx * t), z - (s.z1 + s.dz * t));
      if (d < bd) { bd = d; best = s.acc + s.len * t; }
    }
    return best;
  }
  function at(s) { // point + direction at distance s along the path
    s = Math.max(0, Math.min(total, s));
    const sg = segs.find(q => s < q.acc + q.len) || segs[segs.length - 1];
    const t = (s - sg.acc) / (sg.len || 1);
    return { x: sg.x1 + sg.dx * t, z: sg.z1 + sg.dz * t, dx: sg.dx / sg.len, dz: sg.dz / sg.len };
  }
  return { project, at, total };
}