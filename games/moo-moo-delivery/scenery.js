// Golden-hour countryside scenery: hills, clouds, cauliflower trees, rail fences, rocks,
// pebbles, buttercup flowers, the red dairy barn with silos, picture-style cows,
// the golden destination pin and the road chevrons.
import { THREE } from '../../shared/engine.js';
import { BOX, SPH, SPH_LO, SPH_TINY, DOME, CYL, CONE, CONE12, TOR, ARC, RBOX, mat, M4, mergeMesh, blob, makeItem, VCMAT } from './art.js';

// ----- rolling hills + ponds: merged into ONE mesh. Hills ring the whole (big) world;
// when nearRoad is given, hills that would sit on the road are skipped. -----
export function makeHills(scene, snow, autumn, B, nearRoad) {
  const G = snow ? [0xeef4fb, 0xe2ecf8, 0xf6faff] : autumn ? [0xc9b25a, 0xbda74e, 0xd6bf62] : [0x8fcf5a, 0x7cc04e, 0xa6d86b];
  const FAR = snow ? [0xc9d8ea, 0xc0d0e4, 0xd2dcec] : [0x84b895, 0x7fae9b, 0x93c2a4];
  const parts = [];
  const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, w = B.x1 - B.x0, d = B.z1 - B.z0;
  const hx = f => B.x0 + f * w, hz = f => B.z0 + f * d;
  // hills ringing the world (fraction of the bounds — always outside the play corridor)
  [[.07, .1], [.28, .05], [.55, .08], [.82, .12], [.95, .38], [.93, .72], [.72, .94], [.45, .96],
    [.18, .92], [.04, .62], [.03, .34], [.96, .9]]
    .forEach(([fx, fz], i) => {
      const x = hx(fx), z = hz(fz), r = 13 + (i * 37) % 9, h = 4 + (i * 53) % 4;
      if (nearRoad && nearRoad(x, z) < 15) return;
      parts.push([SPH_LO, G[i % 3], x, 0, z, r, h, r * .8]);
    });
  // distant bluish-green hills far beyond the world for depth
  [[cx - w, cz - d * .3], [cx, cz - d - 60], [cx + w, cz - d * .3], [cx - w * .8, cz + d], [cx + w * .8, cz + d],
    [cx - w, cz + d * .4], [cx + w, cz + d * .4], [cx, cz + d + 70]]
    .forEach(([x, z], i) => parts.push([SPH_LO, FAR[i % 3], x, 0, z, 26 + (i % 3) * 5, 8 + (i % 3) * 1.5, 20]));
  // a couple of ponds out in the fields
  parts.push([SPH_LO, snow ? 0xbfe0f0 : 0x4aa8e8, hx(.2), .02, hz(.3), 5, .06, 3.6]);
  parts.push([SPH_LO, snow ? 0xbfe0f0 : 0x4aa8e8, hx(.85), .02, hz(.78), 4, .06, 3]);
  blob(scene, false, ...parts);
}

// ----- big fluffy clouds over the whole world: pure white (unlit MeshBasic so they never look
// beige), with a light blue-grey underside layer for volume — two merged meshes total -----
export function makeClouds(scene, B, rnd) {
  const top = [], bot = [];
  for (let i = 0; i < 10; i++) {
    const x = B.x0 + rnd() * (B.x1 - B.x0), z = B.z0 + rnd() * (B.z1 - B.z0);
    const y = 24 + rnd() * 8, s = 1.1 + rnd() * .7;
    for (let k = 0; k < 5; k++) {
      const r = (1.6 + rnd()) * s;
      const cx = x + (k - 2) * 1.7 * s, cy = y + (k % 2) * .8 * s, cz = z + (rnd() - .5) * 1.5;
      top.push({ geo: SPH_LO, color: 0xffffff, mat: M4(cx, cy, cz, r, r * .72, r) });
      bot.push({ geo: SPH_LO, color: 0xe8f0fa, mat: M4(cx, cy - r * .3, cz, r * .96, r * .55, r * .96) }); // shaded belly
    }
  }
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
  const C = snow ? [0xffffff, 0xe9eef6, 0xcfd9e6, 0xcfd9e6] : [0xd9a468, 0xc08a52, 0xa5713f, 0xa5713f]; // warm dirt road (Task 016)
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
export function makeRocks(scene, rnd, nearRoad, B) {
  const dum = new THREE.Object3D(), col = new THREE.Color();
  const GREYS = [0x9aa0a3, 0x878d90, 0xabafb0];
  const rocks = [];
  for (let i = 0; i < 90 && rocks.length < 16; i++) {
    const x = B.x0 + rnd() * (B.x1 - B.x0), z = B.z0 + rnd() * (B.z1 - B.z0);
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
  const IM = new THREE.InstancedMesh(SPH_TINY, mat(0xa89272), road.length * 3);
  let n = 0;
  for (let i = 0; i < road.length - 1; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    for (let k = 0; k < 2; k++) {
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

// ----- buttercups: field clusters across the whole world + a foreground cluster near the start -----
export function makeFlowers(scene, rnd, nearRoad, road, B) {
  const centers = [];
  // field clusters
  for (let p = 0; p < 20; p++) {
    const x = B.x0 + rnd() * (B.x1 - B.x0), z = B.z0 + rnd() * (B.z1 - B.z0);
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
// ----- journey landmarks: something to see every ~110 units of driving -----
// A windmill, haystacks, a hamlet, an orchard, a tunnel hill, a brook with a bridge,
// a tractor field or a duck pond — placed alternately along the road, off to the side.
export function addRoadsideLandmarks(scene, curve, rnd, B, nearRoad, skip = []) {
  const updaters = [];
  const len = curve.getLength();
  const pool = ['windmill', 'haystack', 'village', 'orchard', 'tunnel', 'brook', 'field', 'pond'].filter(t => !skip.includes(t));
  for (let i = pool.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0;[pool[i], pool[j]] = [pool[j], pool[i]]; }
  const count = Math.max(3, Math.min(6, Math.floor(len / 105)));
  let side = 1;
  for (let k = 0; k < count && pool.length; k++) {
    const s = (k + .6) / (count + .2) * len;
    const p = curve.getPointAt(s / len), t = curve.getTangentAt(s / len);
    const nx = -t.z, nz = t.x, dist = 15 + rnd() * 4;
    let x = p.x + nx * dist * side, z = p.z + nz * dist * side;
    if (nearRoad(x, z)) { x = p.x - nx * dist * side; z = p.z - nz * dist * side; }
    side = -side;
    buildLandmark(pool.pop(), x, z, Math.atan2(t.x, t.z), p, rnd, scene, updaters);
  }
  return updaters.length ? { update(dt) { updaters.forEach(u => u(dt)); } } : null;
}

function buildLandmark(type, x, z, rot, roadPt, rnd, scene, updaters) {
  if (type === 'windmill') { // cream tower, red cap, 4 spinning sails
    blob(scene, false,
      [CYL, 0xf2e3c8, x, 4.5, z, 1.7, 9, 1.5],
      [CONE12, 0xcc4433, x, 9.7, z, 1.8, 1.8, 1.8],
      [CYL, 0x8a5c34, x, .3, z, 2.4, .6, 2.4]);
    const blades = mergeMesh([
      ...Array.from({ length: 4 }, (_, k) => ({ geo: BOX, color: k % 2 ? 0xf7f3e8 : 0xffee99, mat: M4(0, 0, 0, .5, 4.4, .12, 0, 0, k * Math.PI / 2 + .4) })),
      { geo: SPH, color: 0x8a5c34, mat: M4(0, 0, 0, .42) },
    ]);
    blades.position.set(x, 8.6, z + 1.7); scene.add(blades);
    updaters.push(dt => { blades.rotation.z += dt * 1.3; });
  } else if (type === 'haystack') { // three golden rolls stacked pyramid-style
    blob(scene, false,
      [CYL, 0xe0c060, x - 1, .8, z, .8, 1.9, .8, 0, 0, Math.PI / 2],
      [CYL, 0xd8b45a, x + 1, .8, z, .8, 1.9, .8, 0, 0, Math.PI / 2],
      [CYL, 0xe8cc70, x, 2.15, z, .8, 1.9, .8, Math.PI / 2, 0, 0]);
  } else if (type === 'village') { // a little hamlet: three houses with pyramid roofs
    const HC = [0xff8844, 0x66aaff, 0xffcc44], parts = [];
    [[0, 0], [7.5, 3], [-5, 5.5]].forEach(([ox, oz], k) => {
      const c = x + ox, cz = z + oz;
      parts.push([BOX, HC[k], c, 1.4, cz, 4.4, 2.8, 3.6],
        [CONE, 0xbb4433, c, 3.7, cz, 3.9, 2, 3.2, 0, Math.PI / 4, 0],
        [BOX, 0x775533, c, .9, cz + 1.85, 1.2, 1.7, .2]);
    });
    blob(scene, false, ...parts);
  } else if (type === 'orchard') { // a neat 3×3 grove of apple trees
    const spots = [];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
      const ox = (a - 1) * 4.8, oz = (b - 1) * 4.8;
      spots.push([x + ox * Math.cos(rot) + oz * Math.sin(rot), z - ox * Math.sin(rot) + oz * Math.cos(rot)]);
    }
    makeTrees(scene, spots, rnd, null);
  } else if (type === 'tunnel') { // a big green hill with a dark mouth facing the road
    const ux = roadPt.x - x, uz = roadPt.z - z, ul = Math.hypot(ux, uz) || 1;
    blob(scene, false,
      [SPH_LO, 0x6ab04e, x, 0, z, 15, 7.5, 11],
      [SPH_LO, 0x5aa046, x + ux / ul * 4, 0, z + uz / ul * 4, 10, 5.5, 8],
      [SPH, 0x2b2b2b, x + ux / ul * 9, 1.5, z + uz / ul * 9, 2.3, 1.9, .5]);
  } else if (type === 'brook') { // a stream with a little wooden bridge
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    blob(g, false,
      [BOX, 0x4aa8e8, 0, .02, 0, 4.5, .06, 30],
      [BOX, 0x9a6a3a, 0, .12, 0, 5, .2, 9],
      [BOX, 0x7a5230, -2.4, .5, 0, .2, .8, 9],
      [BOX, 0x7a5230, 2.4, .5, 0, .2, .8, 9]);
  } else if (type === 'field') { // tilled field with green rows + a parked red tractor
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    blob(g, false,
      [BOX, 0xd8b06a, 0, .03, 0, 12, .06, 9],
      ...Array.from({ length: 4 }, (_, k) => [BOX, k % 2 ? 0x77cc55 : 0x55bb44, 0, .12, -3 + k * 2, 11, .18, .9]),
      [RBOX(2.2, .95, 3.2, .2), 0xd8382a, 3.5, .95, 2],
      [RBOX(1.5, .9, 1.3, .2), 0xd8382a, 3.5, 1.8, 2.6],
      [BOX, 0xaaddff, 3.5, 1.9, 3.3, 1.1, .6, .1],
      [CYL, 0x2b2b2b, 2.4, .7, 1.2, .7, .3, .7, 0, 0, Math.PI / 2],
      [CYL, 0x2b2b2b, 4.6, .7, 1.2, .7, .3, .7, 0, 0, Math.PI / 2],
      [CYL, 0x2b2b2b, 2.6, .45, 3, .45, .25, .45, 0, 0, Math.PI / 2],
      [CYL, 0x2b2b2b, 4.4, .45, 3, .45, .25, .45, 0, 0, Math.PI / 2]);
  } else { // pond with reeds & two ducks
    blob(scene, false,
      [SPH_LO, 0x4aa8e8, x, .02, z, 6.5, .06, 5],
      ...Array.from({ length: 6 }, (_, k) => {
        const a = k / 6 * Math.PI * 2;
        return [CONE12, 0x4a9a3a, x + Math.cos(a) * 6.2, .9, z + Math.sin(a) * 4.8, .08, 1.7, .08];
      }),
      [SPH, 0xffdd44, x - 1.5, .35, z + .8, .45, .38, .58], [SPH, 0xffdd44, x - 1.5, .75, z + 1.2, .24],
      [CONE12, 0xff8820, x - 1.5, .72, z + 1.55, .09, .24, .09, -Math.PI / 2, 0, 0],
      [SPH, 0xffdd44, x + 1.8, .35, z - 1, .45, .38, .58], [SPH, 0xffdd44, x + 1.8, .75, z - .6, .24],
      [CONE12, 0xff8820, x + 1.8, .72, z - .25, .09, .24, .09, -Math.PI / 2, .4, 0]);
  }
}
