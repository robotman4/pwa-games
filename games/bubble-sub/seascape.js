// Bubble Sub seascape: the underwater world (sand, caustics, coral reef, seaweed, rocks, schools).
// Split out of game.js so the gameplay file stays small. Shared helpers live here too.
import { THREE } from '../../shared/engine.js';
import { addReef } from './reef-lite.js';

export const TAU = Math.PI * 2;
export const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// shared geometries + material cache (kept small: fewer shader programs, reused everywhere)
export const geo = {
  sph: new THREE.SphereGeometry(1, 12, 8),
  sphHi: new THREE.SphereGeometry(1, 16, 12),
  sphLo: new THREE.SphereGeometry(1, 8, 6),
  hemi: new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI / 2),
  cap: new THREE.CapsuleGeometry(1, 1, 2, 6),
  cone: new THREE.ConeGeometry(1, 1, 8),
  disc: new THREE.CircleGeometry(1, 14),
};
export const MATS = new Map();
export function mat(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!MATS.has(key)) MATS.set(key, new THREE.MeshStandardMaterial({ color, roughness: .45, ...extra }));
  return MATS.get(key);
}
export function basic(color, extra = {}) {
  const key = 'b' + color + JSON.stringify(extra);
  if (!MATS.has(key)) MATS.set(key, new THREE.MeshBasicMaterial({ color, ...extra }));
  return MATS.get(key);
}
export const WORLD_R = 50; // play-area radius (task 010: 2–3× the old 30)
export const light = (c, k = .6) => new THREE.Color(c).lerp(new THREE.Color(0xffffff), k).getHex();
export const dark = (c, k = .25) => new THREE.Color(c).lerp(new THREE.Color(0x223), k).getHex();
export const sandY = (x, z) => Math.sin(x * .25) * Math.cos(z * .22) * .5 + Math.sin((x + z) * .11) * .4;

// soft caustic light pattern: a few wobbly organic blobs drawn once into a 256×256 canvas,
// then faded to fully transparent at the texture edges (radial mask) so no square edges show
export function makeCausticTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d'), r = mulberry(777);
  for (let i = 0; i < 6; i++) { // fewer blobs; each blob = a cluster of soft overlapping lobes
    const x = 64 + r() * 128, y = 64 + r() * 128, lobes = 5 + Math.floor(r() * 3);
    for (let k = 0; k < lobes; k++) {
      const a = k / lobes * TAU + r() * .8, d = 8 + r() * 14, rad = 13 + r() * 15;
      const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
      const g = ctx.createRadialGradient(bx, by, rad * .5, bx, by, rad);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(.7, 'rgba(255,255,255,' + (.1 + r() * .08).toFixed(2) + ')');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, rad, 0, TAU); ctx.fill();
    }
  }
  const mask = ctx.createRadialGradient(128, 128, 50, 128, 128, 128); // radial fade mask
  mask.addColorStop(0, 'rgba(0,0,0,1)'); mask.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = mask; ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(cv);
}


// ---------- instanced helper: lots of identical decor for very few draw calls ----------
export function instances(scene, ge, material, list, colors) {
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
export function buildReef(scene, rng, level, avoid) {
  // warm sunny sand floor with gentle dunes
  const fg = new THREE.PlaneGeometry(150, 150, 40, 40); fg.rotateX(-Math.PI / 2);
  const pos = fg.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, sandY(pos.getX(i), pos.getZ(i)));
  fg.computeVertexNormals();
  const floor = new THREE.Mesh(fg, mat(0xf4e3b5, { roughness: .9 }));
  floor.receiveShadow = true; scene.add(floor);

  // gentle darker ripple stripes on the sand
  const ripples = [];
  for (let i = 0; i < 30; i++) {
    const a = rng() * TAU, r = 3 + rng() * (WORLD_R - 7), x = Math.cos(a) * r, z = Math.sin(a) * r;
    ripples.push({ p: [x, sandY(x, z) + .05, z], r: [-Math.PI / 2, 0, rng() * TAU], s: [1.6 + rng() * 2.6, .35 + rng() * .3, 1] });
  }
  instances(scene, geo.disc, mat(0xe8d39c, { roughness: .9 }), ripples);

  const free = (x, z) => avoid.every(a => Math.hypot(a[0] - x, a[1] - z) > 3.5) && Math.hypot(x, z) < WORLD_R - 3;
  const spot = () => { for (let k = 0; k < 20; k++) { const a = rng() * TAU, r = 5 + rng() * (WORLD_R - 11); const x = Math.cos(a) * r, z = Math.sin(a) * r; if (free(x, z)) return [x, z]; } return null; };

  // water surface seen from below + twinkling sparkles
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), basic(0x9ff0ff, { transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }));
  surf.rotation.x = Math.PI / 2; surf.position.y = 16; scene.add(surf);
  const sparkle = new THREE.InstancedMesh(geo.sph, basic(0xeaffff, { transparent: true, opacity: .85, depthWrite: false }), 44);
  const sparks = Array.from({ length: 44 }, () => ({ x: (rng() - .5) * 130, z: (rng() - .5) * 130, ph: rng() * TAU }));
  scene.add(sparkle);

  // caustics: soft drifting light patterns (canvas texture on large additive planes)
  const causMat = new THREE.MeshBasicMaterial({ map: makeCausticTexture(), transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false });
  const caus = new THREE.InstancedMesh(new THREE.PlaneGeometry(6, 6), causMat, 20);
  caus.renderOrder = 2; scene.add(caus);
  const causParts = Array.from({ length: 20 }, () => ({ x: (rng() - .5) * 100, z: (rng() - .5) * 100, s: 1 + rng() * 1.4, ph: rng() * TAU, rot: rng() * TAU }));

  // dense saturated coral clusters: every ~7 units along the level edge + hugging each parent home
  const clusters = [];
  const edgeN = Math.round(TAU * (WORLD_R - 4) / 9.5); // edge ring hugging the whole world rim
  for (let i = 0; i < edgeN; i++) {
    const a = i / edgeN * TAU + (rng() - .5) * .35, r = WORLD_R - 4 + (rng() - .5) * 5;
    clusters.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  (level.homes || []).forEach(h => { // 3 extra clusters around each parent home
    for (let k = 0; k < 3; k++) {
      const a = rng() * TAU, d = 3.7 + rng() * .9;
      clusters.push([h[1] + Math.cos(a) * d, h[2] + Math.sin(a) * d]);
    }
  });
  // 14 small clusters INSIDE the play area, along the baby→home routes (2.5+ free around start/babies/homes)
  for (let i = 0; i < 14; i++) {
    const b = level.babies[i % level.babies.length], h = level.homes[b[3]];
    const f = .3 + rng() * .4;
    const x = b[1] + (h[1] - b[1]) * f + (rng() - .5) * 7, z = b[2] + (h[2] - b[2]) * f + (rng() - .5) * 7;
    if (avoid.every(a => Math.hypot(a[0] - x, a[1] - z) > 3) && Math.hypot(x, z) < WORLD_R - 3) clusters.push([x, z, 3 + Math.floor(rng() * 3)]);
  }
  const reefSpots = [];
  clusters.forEach(c => {
    const n = c[2] || 3 + Math.floor(rng() * 3); // big edge clusters 3–5 corals, small inner ones 3–4
    for (let b = 0; b < n; b++) {
      const a = rng() * TAU, d = rng() * 1.3;
      reefSpots.push([c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d, 1.4 + rng() * 1.0]);
    }
  });
  const reefKit = addReef(scene, reefSpots, { rng, groundY: sandY });

  // rocks first — seaweed likes to grow beside them
  const rockXY = [], rocks = [];
  for (let i = 0; i < 20; i++) { const s = spot(); if (!s) continue; rockXY.push(s); const r = .4 + rng() * .8; rocks.push({ p: [s[0], r * .12, s[1]], s: [r, r * .78, r], r: [0, rng() * TAU, 0] }); }
  instances(scene, geo.sph, mat(0xb7a48a, { roughness: .8 }), rocks);

  // seaweed: ~15 weeds, each a chain of 6 flattened-sphere leaves on a thin curving stem (2 greens),
  // mostly near rocks and coral, all swaying — two InstancedMeshes total
  const weeds = [];
  const near = [...rockXY, ...clusters];
  for (let i = 0; i < 20; i++) {
    const s = near[Math.floor(rng() * near.length)];
    const x = s[0] + (rng() - .5) * 3, z = s[1] + (rng() - .5) * 3;
    if (Math.hypot(x, z) > WORLD_R - 1 || avoid.some(a => Math.hypot(a[0] - x, a[1] - z) < 1.6)) continue;
    weeds.push({ i, x, z, h: 1.7 + rng() * 2.2, ph: rng() * TAU });
  }
  const leafMesh = instances(scene, geo.sph, mat(0xffffff, { roughness: .45 }),
    weeds.flatMap(() => Array.from({ length: 6 }, () => ({ p: [0, -9, 0], s: [.2, .07, .3] }))),
    weeds.flatMap(w => Array.from({ length: 6 }, () => new THREE.Color(w.i % 2 ? 0x5ecb72 : 0xa9d94f))));
  const stemMesh = instances(scene, geo.cap, mat(0xffffff, { roughness: .55 }),
    weeds.flatMap(() => Array.from({ length: 5 }, () => ({ p: [0, -9, 0], s: [.05, .3, .05] }))),
    weeds.flatMap(w => Array.from({ length: 5 }, () => new THREE.Color(w.i % 2 ? 0x3f9e56 : 0x86b23c))));

  // starfish (body + 5 arm bumps) + shells
  const star = [], starB = [], shell = [];
  for (let i = 0; i < 16; i++) {
    const s = spot(); if (!s) continue;
    const ry = rng() * TAU;
    star.push({ p: [s[0], .1, s[1]], s: [.26, .08, .26], r: [0, ry, 0] });
    for (let k = 0; k < 5; k++) { const a = ry + k / 5 * TAU;
      starB.push({ p: [s[0] + Math.cos(a) * .24, .1, s[1] + Math.sin(a) * .24], s: [.13, .06, .13] }); }
  }
  for (let i = 0; i < 16; i++) { const s = spot(); if (!s) continue; shell.push({ p: [s[0], .1, s[1]], s: [.2, .09, .24], r: [0, rng() * TAU, 0] }); }
  instances(scene, geo.sph, mat(0xff7043, { roughness: .6 }), star);
  instances(scene, geo.sph, mat(0xff8c5a, { roughness: .6 }), starB);
  instances(scene, geo.sph, mat(0xffe3ef, { roughness: .4 }), shell);

  // light rays from the surface: tall pale cones, slowly swaying
  const rays = [];
  for (let i = 0; i < 6; i++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(2.6 + rng() * 2, 34, 10, 1, true),
      basic(0xd8fbff, { transparent: true, opacity: .06, depthWrite: false, side: THREE.DoubleSide }));
    ray.position.set(-30 + i * 12 + rng() * 5, 16, -18 + rng() * 36);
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

  return {
    centers: clusters,
    update(t, dt) {
      const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
      weeds.forEach((w, i) => {
        const gy = sandY(w.x, w.z); let px = 0, py = 0, pz = 0;
        for (let k = 0; k < 6; k++) {
          const f = k / 5, sway = Math.sin(t * .9 + w.ph + f * 1.5) * .45 * f * f;
          const nx = w.x + Math.sin(w.ph + f * 2.4) * .3 + sway, nz = w.z + Math.cos(w.ph * 1.3 + f * 2.1) * .25 + sway * .6, ny = gy + f * w.h;
          E.set(Math.sin(t * 1.1 + k) * .2, w.ph, Math.sin(t * 1.3 + k * .8) * .3); Q.setFromEuler(E);
          const ls = 1 - f * .35;
          M4.compose(P.set(nx, ny, nz), Q, S.set(.2 * ls, .07 * ls, .3 * ls)); leafMesh.setMatrixAt(i * 6 + k, M4);
          if (k) { // thin stem segment between the previous leaf and this one
            D.set(nx - px, ny - py, nz - pz); const len = D.length();
            Q.setFromUnitVectors(UP, D.normalize());
            M4.compose(P.set((nx + px) / 2, (ny + py) / 2, (nz + pz) / 2), Q, S.set(.05, len / 3 + .02, .05));
            stemMesh.setMatrixAt(i * 5 + k - 1, M4);
          }
          px = nx; py = ny; pz = nz;
        }
      });
      leafMesh.instanceMatrix.needsUpdate = true; stemMesh.instanceMatrix.needsUpdate = true;
      reefKit.update(dt);
      causParts.forEach((c, i) => {
        const cx2 = c.x + Math.sin(t * .07 + c.ph) * 2, cz2 = c.z + Math.cos(t * .05 + c.ph) * 2;
        P.set(cx2, sandY(cx2, cz2) + .18, cz2);
        E.set(-Math.PI / 2, 0, c.rot + t * .04); Q.setFromEuler(E); S.set(c.s, c.s, 1);
        M4.compose(P, Q, S); caus.setMatrixAt(i, M4);
      });
      caus.instanceMatrix.needsUpdate = true;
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

