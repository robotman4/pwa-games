// Golden-hour countryside scenery: hills, clouds, cauliflower trees, rail fences, rocks,
// pebbles, buttercup flowers, the red dairy barn with silos, picture-style cows,
// the golden destination pin and the road chevrons.
import { THREE } from '../../shared/engine.js';
import { BOX, SPH, SPH_LO, SPH_TINY, DOME, CYL, CONE, CONE12, TOR, ARC, RBOX, mat, M4, mergeMesh, blob, makeItem } from './art.js';

// ----- rolling hills + ponds: merged into ONE mesh -----
export function makeHills(scene) {
  const G = [0x8fcf5a, 0x7cc04e, 0xa6d86b], FAR = [0x84b895, 0x7fae9b, 0x93c2a4];
  const parts = [];
  [[-52, -25, 18, 5.5], [46, -35, 16, 4.5], [-46, -75, 20, 6], [50, -80, 18, 5.5], [-28, -115, 22, 6.5],
    [34, -118, 20, 5.5], [-58, 8, 16, 4.5], [54, 12, 17, 5], [-22, 24, 15, 4], [26, -8, 13, 3.5],
    [-40, 42, 14, 4], [44, -110, 16, 4.5], [-64, -48, 15, 4.5], [62, -56, 15, 4.5]]
    .forEach(([x, z, r, h], i) => parts.push([SPH_LO, G[i % 3], x, 0, z, r, h, r * .8]));
  // distant bluish-green hills for depth
  [[-70, -160, 30, 9], [0, -178, 34, 11], [70, -160, 30, 9], [-110, -120, 26, 8], [110, -120, 26, 8],
    [0, 95, 30, 8], [-85, 85, 26, 7], [90, 78, 26, 7]]
    .forEach(([x, z, r, h], i) => parts.push([SPH_LO, FAR[i % 3], x, 0, z, r, h, r * .7]));
  [[-19, 11, 4.5, 3.2], [25, -31, 3.5, 2.6]].forEach(([x, z, rx, rz]) => parts.push([SPH_LO, 0x4aa8e8, x, .02, z, rx, .06, rz]));
  blob(scene, false, ...parts);
}

// ----- big fluffy clouds: pure white with a little emissive glow, ONE merged mesh -----
export function makeClouds(scene) {
  const parts = [];
  [[-45, 26, -55, 1.2], [38, 30, -70, 1.4], [8, 34, -90, 1.6], [-68, 27, -18, 1.1], [62, 25, -28, 1.2],
    [-18, 31, 55, 1.3], [55, 28, 40, 1]].forEach(([x, y, z, s]) => {
    for (let k = 0; k < 5; k++) {
      const r = (1.6 + Math.random()) * s;
      parts.push([SPH_LO, 0xffffff, x + (k - 2) * 1.7 * s, y + (k % 2) * .8 * s, z + (Math.random() - .5) * 1.5, r, r * .72, r]);
    }
  });
  const m = blob(scene, false, ...parts);
  m.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, emissive: 0xffffff, emissiveIntensity: .3 });
}

// ----- round cauliflower trees: trunk IM + crown-sphere IM (2 greens) + apple IM -----
export function makeTrees(scene, treePos, rnd) {
  const GREENS = [0x3faa44, 0x5ec44e, 0x2f9440];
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
      crownIM.setColorAt(ci, col.set(GREENS[(i + k) % 3])); ci++;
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

// ----- wooden rail fences along the road: posts IM + rails IM -----
export function makeFences(scene, road, narrow) {
  const dum = new THREE.Object3D(), fencePos = [], rails = [];
  for (let i = 0; i < road.length - 1; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
    (narrow ? [3.0, -3.0] : [3.4]).forEach(s => {
      const nx = -dz / len * s, nz = dx / len * s;
      const n = Math.floor(len / (narrow ? 2 : 3));
      for (let k = 0; k <= n; k++) fencePos.push([x1 + dx * (k / n) + nx, z1 + dz * (k / n) + nz]);
      [.5, .88].forEach(h => rails.push([(x1 + x2) / 2 + nx, h, (z1 + z2) / 2 + nz, a, len]));
    });
  }
  const postIM = new THREE.InstancedMesh(BOX, mat(0x9a6a3e), fencePos.length);
  fencePos.forEach(([px, pz], i) => {
    dum.rotation.set(0, 0, 0); dum.position.set(px, .55, pz); dum.scale.set(.16, 1.1, .16); dum.updateMatrix();
    postIM.setMatrixAt(i, dum.matrix);
  });
  const railIM = new THREE.InstancedMesh(BOX, mat(0xa8784a), rails.length);
  rails.forEach(([px, py, pz, a, len], i) => {
    dum.rotation.set(0, a, 0); dum.position.set(px, py, pz); dum.scale.set(.09, .13, len); dum.updateMatrix();
    railIM.setMatrixAt(i, dum.matrix);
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

// ----- big yellow buttercup clusters hugging the road edge near the start (foreground) -----
export function makeBigFlowers(scene, road, rnd) {
  const IM = new THREE.InstancedMesh(SPH_TINY, new THREE.MeshStandardMaterial({ roughness: .7 }), 72);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const C = [0xffd21e, 0xffe84a, 0xffc400, 0xffdd33];
  // walk the first stretch of road, drop clusters of 6 big blossoms on both sides
  let fi = 0, s = 2;
  const at = (d) => { // point + normal at distance d along the first segments
    let acc = 0;
    for (let i = 0; i < road.length - 1; i++) {
      const [x1, z1] = road[i], [x2, z2] = road[i + 1];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      if (acc + len >= d) { const t = (d - acc) / len; return { x: x1 + dx * t, z: z1 + dz * t, nx: -dz / len, nz: dx / len }; }
      acc += len;
    }
    return null;
  };
  while (fi < 72 && s < 26) {
    const p = at(s); if (!p) break;
    for (const side of [-1, 1]) {
      if (fi >= 72) break;
      const cx = p.x + p.nx * side * (3.6 + rnd()), cz = p.z + p.nz * side * (3.6 + rnd());
      for (let k = 0; k < 6 && fi < 72; k++, fi++) {
        dummy.position.set(cx + (rnd() - .5) * 1.6, .3 + rnd() * .2, cz + (rnd() - .5) * 1.6);
        dummy.scale.setScalar(.3 + rnd() * .18); dummy.updateMatrix();
        IM.setMatrixAt(fi, dummy.matrix);
        IM.setColorAt(fi, col.set(C[(rnd() * C.length) | 0]));
      }
    }
    s += 2.6 + rnd() * 2;
  }
  IM.count = fi; IM.instanceMatrix.needsUpdate = true;
  if (IM.instanceColor) IM.instanceColor.needsUpdate = true;
  scene.add(IM);
}

// ----- yellow buttercup flowers in clusters -----
export function makeFlowers(scene, rnd, nearRoad) {
  const flowerMat = new THREE.MeshStandardMaterial({ roughness: .8 });
  const flowers = new THREE.InstancedMesh(SPH_TINY, flowerMat, 120);
  const dummy = new THREE.Object3D();
  const C = [0xffd21e, 0xffe84a, 0xffd21e, 0xffc400, 0xffffff, 0xff9d2e];
  let fi = 0;
  for (let p = 0; p < 14 && fi < 120; p++) {
    const x = (rnd() - .5) * 80, z = -rnd() * 78 + 8;
    if (nearRoad(x, z)) continue;
    for (let k = 0; k < 9 && fi < 120; k++, fi++) {
      dummy.position.set(x + (rnd() - .5) * 3.5, .18, z + (rnd() - .5) * 3.5);
      dummy.scale.setScalar(.13 + rnd() * .1); dummy.updateMatrix();
      flowers.setMatrixAt(fi, dummy.matrix);
      flowers.setColorAt(fi, new THREE.Color(C[(rnd() * C.length) | 0]));
    }
  }
  flowers.count = fi; flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  scene.add(flowers);
}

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