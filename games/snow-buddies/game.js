import { startGame, THREE } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { startMusic } from '../../shared/music.js';
import { levels } from './levels.js';
import { makeCritter, makePlow, addCottage, addBarn, addFences, makeBubble, makeSnowman, makeOwl, makeStall, makeFestivalTree, makeSled } from './props.js';

// Snow Buddies — clear the snowy paths with a little plow so the animal friends can hop home.
let music = null; // the ONE background-music instance (module-level, stopped in build)

const EMOJI = { bunny: '🐰', fox: '🦊', penguin: '🐧', deer: '🦌' };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// ---------- levels (data!) ----------
// paths: axis-aligned segments [x1,z1,x2,z2] on a 1×1 grid. Cells become snowy blocks to clear.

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
  for (const [x, z] of level.deep || []) { const c = cells.get(x + ',' + z); if (c) c.depth = 2; }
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

// =================================================================
startGame({
  id: 'snow-buddies', title: 'Snow Buddies', icon: '⛄', action: null, levels,
  build(api, level, index) {
    if (music) { music.stop(); music = null; }
    const { scene } = api;
    const night = !!level.night;
    scene.background = new THREE.Color(night ? 0x16223f : 0xcfe8ff);
    if (night) scene.fog = new THREE.Fog(0x16223f, 26, 62);
    const B = level.bound || 12;
    let seed = 987654 + index * 7919; // deterministic scenery per level
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    // ----- ground: blue-white snow, clearly darker than the path mounds -----
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: night ? 0x7f93bd : 0xe6eef8, roughness: .85 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    // ----- soft drifts on the ground, away from the path grid -----
    const cells0 = makeCells(level);
    const nearPath = (x, z, m) => { for (let dx = -m; dx <= m; dx++) for (let dz = -m; dz <= m; dz++) if (cells0.has((x + dx) + ',' + (z + dz))) return true; return false; };
    // ----- placement sanity: lamps & trees stay 1.5 tiles off the path, and NOTHING tall
    // stands in the camera-side band (+z, within 6 units of the play area) — that band is
    // exactly where the chase camera looks from, so tall props there fill the screen. ----- 
    let zMaxPlay = level.plow.start[1];
    for (const c of cells0.values()) zMaxPlay = Math.max(zMaxPlay, c.z);
    for (const a of level.animals) zMaxPlay = Math.max(zMaxPlay, a.at[1], a.home[1]);
    const distToPath = (x, z) => { let d = 99; for (const c of cells0.values()) { const dd = Math.hypot(c.x - x, c.z - z); if (dd < d) d = dd; } return d; };
    const inCamBand = (x, z) => z > zMaxPlay - 1 && z < zMaxPlay + 6.5 && Math.abs(x) < B + 3.5;
    function fixSpot(x, z, near) {
      const ok = (px, pz) => !inCamBand(px, pz) && (!near || distToPath(px, pz) > 1.5);
      if (ok(x, z)) return [x, z];
      const sx = Math.sign(x || 1) * (B + 3.6 + rnd() * 2); // push out to the sides
      if (ok(sx, z)) return [sx, z];
      const bz = -(B + 1 + rnd() * 4);                      // or send it behind (-z)
      if (ok(x, bz)) return [x, bz];
      return null;
    }
    const decor = level.decor;
    const cottages = (decor.cottages || []).map(c => fixSpot(c[0], c[1], false)).filter(Boolean);
    const barnP = decor.barn ? fixSpot(decor.barn[0], decor.barn[1], false) : null;
    const trees = (decor.trees || []).map(t => { const p = fixSpot(t[0], t[1], true); return p && [p[0], p[1], t[2]]; }).filter(Boolean);
    // lamps are tall and thin: keep them 3 tiles off any path so they never overlap the plow on screen
    const lamps = (decor.lamps || []).map(l => fixSpot(l[0], l[1], true)).filter(l => l && distToPath(l[0], l[1]) > 3);
    const DRIFTS = 18, driftPos = [];
    for (let tries = 0; tries < 120 && driftPos.length < DRIFTS; tries++) {
      const x = (rnd() - .5) * (B * 2 + 10), z = (rnd() - .5) * (B * 2 + 10);
      if (nearPath(Math.round(x), Math.round(z), 1) || inCamBand(x, z)) continue;  // no big lumps in front of the camera
      driftPos.push([x, z, 1.2 + rnd() * 1.6, .9 + rnd() * .9]);
    }
    const drifts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), new THREE.MeshStandardMaterial({ color: night ? 0xa9bcdd : 0xf0f6fd, roughness: .8 }), driftPos.length);
    {
      const d4 = new THREE.Object3D();
      driftPos.forEach(([x, z, sx, sz], i) => {
        d4.position.set(x, -.1, z); d4.scale.set(sx, .32, sz); d4.rotation.set(0, rnd() * 3, 0); d4.updateMatrix();
        drifts.setMatrixAt(i, d4.matrix);
      });
    }
    drifts.receiveShadow = true; scene.add(drifts);

    // ----- grid: warm cobblestones under, fluffy white snow mounds on top -----
    const cells = cells0;
    const n = cells.size;
    const cobble = new THREE.InstancedMesh(new RoundedBoxGeometry(.96, .14, .96, 2, .06), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75 }), n);
    const snowT = new THREE.InstancedMesh(new RoundedBoxGeometry(1, .5, 1, 3, .26), new THREE.MeshStandardMaterial({ color: night ? 0xc3d2ea : 0xffffff, roughness: .55 }), n);
    snowT.castShadow = true;
    const m4 = new THREE.Object3D(), col = new THREE.Color();
    for (const c of cells.values()) {
      m4.position.set(c.x, .06, c.z); m4.rotation.set(0, (c.x * 7 + c.z * 13) % 4 * .04, 0); m4.scale.set(1, 1, 1); m4.updateMatrix();
      cobble.setMatrixAt(c.idx, m4.matrix);
      col.setHex(((c.x + c.z) & 1) ? 0xc9a27a : 0xb38b63); col.offsetHSL(0, 0, ((c.x * 7 + c.z * 13) % 3) * .025 - .02);
      cobble.setColorAt(c.idx, col);
      m4.position.y = c.depth ? .32 : .24; m4.rotation.y = (rnd() - .5) * .22; const ss = .97 + rnd() * .07; m4.scale.set(ss, c.depth ? 1.35 : 1, ss); m4.updateMatrix(); snowT.setMatrixAt(c.idx, m4.matrix);
      snowT.setColorAt(c.idx, col.setHex(c.depth ? 0xd8ecff : 0xffffff)); // deep-snow tiles read as pale blue
    }
    snowT.instanceColor.needsUpdate = true;
    cobble.receiveShadow = true; scene.add(cobble, snowT);
    const hideTile = c => { m4.position.set(c.x, .24, c.z); m4.rotation.set(0, 0, 0); m4.scale.set(0, 0, 0); m4.updateMatrix(); snowT.setMatrixAt(c.idx, m4.matrix); snowT.instanceMatrix.needsUpdate = true; };
    const lowerTile = c => { m4.position.set(c.x, .12, c.z); m4.rotation.set(0, 0, 0); m4.scale.set(1, .55, 1); m4.updateMatrix(); snowT.setMatrixAt(c.idx, m4.matrix); snowT.instanceMatrix.needsUpdate = true; };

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

    // ----- night sky: twinkling stars (level 6) -----
    let stars = null; const starData = [];
    if (night) {
      const STARS = 130;
      stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.16), new THREE.MeshBasicMaterial({ color: 0xfff6cf, fog: false }), STARS);
      for (let i = 0; i < STARS; i++) {
        const a = rnd() * Math.PI * 2, r = 34 + rnd() * 26;
        starData.push({ x: Math.cos(a) * r, y: 9 + rnd() * 24, z: Math.sin(a) * r, s: .5 + rnd() * .9, ph: rnd() * 9 });
      }
      scene.add(stars);
    }

    // ----- fade system: tall things between the camera and the plow fade to 30% -----
    const faders = [];
    const addMatFader = (x, z, h, r, mats) => faders.push({ x, z, h, r, alpha: 1, apply(a) { for (const m of mats) m.opacity = a; } });

    // ----- village: cottages, barn, fences, icicles, chimney smoke -----
    const chimneys = [], icicles = [];
    cottages.forEach(([x, z, r]) => {
      const mats = [];
      addCottage(scene, x, z, r, chimneys, icicles, mats);
      addMatFader(x, z, 3.3, 1.8, mats);
    });
    if (barnP) addBarn(scene, barnP[0], barnP[1], decor.barn[2], icicles);
    const fenceSegs = [];
    addFences(scene, decor.fences || [], cells, m4, fenceSegs);
    for (const fs of fenceSegs) addMatFader(fs.x, fs.z, 1.1, fs.r, fs.mats); // fences fade too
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
    const lampG = {
      post: new THREE.CylinderGeometry(.06, .09, 2.3, 6), globe: new THREE.SphereGeometry(.2, 8, 6),
      wreath: new THREE.TorusGeometry(.24, .07, 6, 12),
    };
    lamps.forEach(([x, z]) => {
      const mats = [];
      const mat = c => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .5, transparent: true }); mats.push(m); return m; };
      const post = new THREE.Mesh(lampG.post, mat(0x5a6472)); post.position.set(x, 1.15, z); scene.add(post);
      const globeM = mat(0xffe9b0); globeM.emissive = new THREE.Color(0xffc46b); globeM.emissiveIntensity = night ? 2.4 : .8;
      const globe = new THREE.Mesh(lampG.globe, globeM); globe.position.set(x, 2.42, z); scene.add(globe);
      const wreath = new THREE.Mesh(lampG.wreath, mat(0x2f8f5b)); wreath.position.set(x, 1.6, z); wreath.rotation.x = Math.PI / 2; scene.add(wreath);
      addMatFader(x, z, 2.7, .5, mats);
    });

    // ----- per-pine faders (per-instance colors fade toward the sky color) -----
    const fadeBg = new THREE.Color(night ? 0x16223f : 0xcfe8ff), cTmp = new THREE.Color();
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
    const homeSeen = new Set();
    for (const a of level.animals) {
      const hkey = a.home.join(',');
      const first = !homeSeen.has(hkey); homeSeen.add(hkey);
      if (!first) { homes.push({ ring: null }); continue; } // one home per cell (sled family shares)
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
    let sledN = 0;
    const animals = level.animals.map((a, i) => {
      const cr = makeCritter(a.type);
      const sI = a.sled ? sledN++ : 0;
      const sx = a.at[0], sz = a.at[1] - sI * .7; // the sled family queues up behind the top of the run
      cr.object.position.set(sx, a.sled ? .45 : 0, sz); cr.object.scale.setScalar(1.4); scene.add(cr.object);
      const bubble = makeBubble(KIND[a.type]); scene.add(bubble);
      const sled = a.sled ? makeSled(scene) : null;
      if (sled) sled.position.set(sx, 0, sz);
      return { ...a, cr, bubble, sled, sledI: sI, delay: 0, gather: null, state: 'wait', path: null, pi: 0, hopT: 0, homeI: i };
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
    if (night) { plow.head.intensity = 26; plow.mLamp.emissive.setHex(0xffe9a8); } // headlights light the path
    // soft colliders: trees, cottages, lamps, homes, the hill — a gentle push, no penalty
    const colliders = [];
    trees.forEach(([x, z, s]) => colliders.push({ x, z, r: .42 * s }));
    cottages.forEach(([x, z]) => colliders.push({ x, z, r: 1.55 }));
    lamps.forEach(([x, z]) => colliders.push({ x, z, r: .22 }));
    level.animals.forEach(a => colliders.push({ x: a.home[0] + a.homeDir[0] * 1.6, z: a.home[1] + a.homeDir[1] * 1.6, r: .42 }));
    if (level.hill) colliders.push({ x: level.hill[0], z: level.hill[1], r: 2.6 });
    // ----- market stalls, owls and the festival tree -----
    (decor.stalls || []).forEach(([sx, sz, sr, kind]) => {
      const g = makeStall(scene, sx, sz, sr, kind);
      const mats = [];
      g.traverse(o => { if (o.material && !mats.includes(o.material)) { o.material.transparent = true; mats.push(o.material); } });
      addMatFader(sx, sz, 2.2, 1.1, mats);
      colliders.push({ x: sx, z: sz, r: 1.05 });
    });
    const owls = (level.owls || []).map(([ox, oz]) => { const o = makeOwl(scene, ox, oz); colliders.push({ x: ox, z: oz, r: .38 }); return o; });
    const tree = level.festival ? makeFestivalTree(scene, 0, 0) : null;
    if (tree) {
      colliders.push({ x: 0, z: 0, r: 1.7 });
      const tmats = [];
      tree.g.traverse(o => { if (o.material && !tmats.includes(o.material)) { o.material.transparent = true; tmats.push(o.material); } });
      addMatFader(0, 0, 7, 2.3, tmats); // the big tree fades too when it blocks the view
    }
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
    let won = false, winT = 0, festival = null;
    const clearMark = (cx, cz) => {
      const c = cells.get(cx + ',' + cz);
      if (!c || c.cleared) return;
      if (c.depth && !c.deep) { // deep snow: the first pass only presses it down
        c.deep = true; lowerTile(c); spawnPuff(V3(cx, .5, cz), 6, 1.6);
        api.sfx('splash'); if (music) music.note(.3);
        return;
      }
      c.cleared = true; hideTile(c); showDust(c); hideGhost(c);
      spawnPuff(V3(cx, .4, cz), c.depth ? 6 : 3);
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
          a.delay = a.sled ? a.sledI * .9 : 0; // the sled family sets off one by one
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
        if (!music && api.audio) music = startMusic(api.audio, { mood: level.mood || 'cozy' });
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
        if (night) plow.coneM.opacity = .07 + Math.sin(t * 5) * .02; // headlight beam breathes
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
            if (a.delay > 0) { a.delay -= dt; a.cr.update(dt); } // sled family waits its turn
            else {
            const wp = a.path[Math.min(a.pi, a.path.length - 1)];
            const tx = wp[0], tz = wp[1];
            const dx = tx - o.position.x, dz = tz - o.position.z, d = Math.hypot(dx, dz);
            const sp = (a.sled ? 3.6 : 2.6) * dt;
            if (d < sp) {
              o.position.set(tx, a.sled ? .45 : 0, tz); a.pi++;
              if (a.pi >= a.path.length) { // home!
                a.state = 'home'; a.cr.face(0, 1);
                if (homes[a.homeI].ring) homes[a.homeI].ring.visible = false;
                api.burst(o.position.clone().add(V3(0, 1.2, 0)), [0xff6699, 0xffa8c5, 0xffd23f], 18);
                api.sfx('star'); if (music) music.note(1.2);
                api.setHud(animals.map(x => x.state === 'wait' ? EMOJI[x.type] : '💗').join(''));
                if (animals.every(x => x.state === 'home') && !won) {
                  won = true; winT = t + (level.festival ? 8 : 1);
                  if (level.festival) { // everyone gathers round the big tree
                    animals.forEach((a2, k) => {
                      const ang = (k / animals.length) * Math.PI * 2 + .5;
                      a2.gather = V3(Math.cos(ang) * 2.6, 0, Math.sin(ang) * 2.6);
                    });
                    festival = { lights: false, fw: .5 };
                  }
                }
              }
            } else {
              o.position.x += dx / d * sp; o.position.z += dz / d * sp;
              a.cr.face(dx, dz);
            }
            if (a.sled) { // sliding down the hill: smooth glide, snow spray behind
              a.sled.position.set(o.position.x, 0, o.position.z);
              a.sled.rotation.y = Math.atan2(dx, dz);
              o.position.y = .45 + Math.sin(t * 6) * .02;
              if (Math.random() < dt * 7) spawnPuff(V3(o.position.x, .25, o.position.z), 1, 1.3);
            } else {
              a.hopT += dt * 7;
              o.position.y = Math.max(0, Math.sin(a.hopT)) * .34;
            }
            a.cr.update(dt, 1);
            }
          } else { // home: happy hops (festival: gather round the tree)
            if (a.gather) {
              const gx = a.gather.x - o.position.x, gz = a.gather.z - o.position.z, gd = Math.hypot(gx, gz);
              if (gd > .12) {
                const gs = Math.min(gd, 2.4 * dt);
                o.position.x += gx / gd * gs; o.position.z += gz / gd * gs;
                a.cr.face(gx, gz);
              } else a.cr.face(-o.position.x, -o.position.z); // look at the tree
            }
            a.hopT += dt * 4;
            o.position.y = (a.sled ? .45 : 0) + Math.max(0, Math.sin(a.hopT)) * .18;
            a.cr.update(dt, .3);
            if (Math.random() < dt * .25) api.burst(o.position.clone().add(V3(0, 1.1, 0)), [0xff6699, 0xffa8c5], 3);
          }
        }
        if (won && t > winT) { api.win(); }
        // ----- festival finale: lights on, sparkling snow, fireworks -----
        if (festival) {
          const ft = t - (winT - 8);
          tree.update(dt, t);
          if (!festival.lights && ft > 4) {
            festival.lights = true;
            tree.setOn(true);
            api.burst(V3(0, 3.5, 0), [0xffd23f, 0xff6699, 0x66ddff, 0x99ff99], 30);
            api.melody([523, 659, 784, 1047, 1319]);
          }
          if (festival.lights) {
            festival.fw -= dt;
            if (festival.fw <= 0) {
              festival.fw = 1.1;
              api.burst(V3((Math.random() - .5) * 9, 4.5 + Math.random() * 3, (Math.random() - .5) * 9), [0xff6699, 0xffd23f, 0x66ddff, 0x99ff99], 26);
              api.burst(V3((Math.random() - .5) * 7, .6 + Math.random() * 2.5, (Math.random() - .5) * 7), 0xffffff, 8);
              api.sfx('star');
            }
          }
        }

        // ----- goal rings pulse; ghost line breathes -----
        for (const h of homes) if (h.ring && h.ring.visible) { const s = 1 + Math.sin(t * 4) * .12; h.ring.scale.set(s, s, 1); }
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

        // ----- owls hoot when the plow rolls by -----
        for (const o of owls) {
          o.cd = Math.max(0, o.cd - dt);
          const dx = pos.x - o.g.position.x, dz = pos.z - o.g.position.z;
          o.owl.rotation.y = Math.atan2(dx, dz);
          if (dx * dx + dz * dz < 12 && o.cd === 0) {
            o.cd = 7; api.melody([330, 262], .45, 'sine');
            o.owl.scale.set(1.18, .88, 1.18);
            spawnPuff(o.g.position.clone().add(V3(0, 1.1, 0)), 2, .5);
          }
          o.owl.scale.lerp(V3(1, 1, 1), Math.min(1, dt * 2.5));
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

        // ----- twinkling night stars -----
        if (stars) {
          for (let i = 0; i < starData.length; i++) {
            const s = starData[i];
            m4.position.set(s.x, s.y, s.z);
            m4.scale.setScalar(s.s * (.55 + .45 * Math.sin(t * 1.8 + s.ph)));
            m4.updateMatrix(); stars.setMatrixAt(i, m4.matrix);
          }
          stars.instanceMatrix.needsUpdate = true;
        }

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