import { startGame, THREE } from '../../shared/engine.js';
import { startMusic } from '../../shared/music.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { addVegetablePatch, addGreenhouse, addSunflowers, addBunting, addFireflies, tintSunset, makeBird } from './props.js';

// ---------------------------------------------------------------- palette
const COLORS = {
  pink:   { c: 0xff7ab6, hud: '🩷' },
  yellow: { c: 0xffd23f, hud: '🟡' },
  purple: { c: 0xb98aff, hud: '🟣' },
  blue:   { c: 0x6ab7ff, hud: '🔵' },
  white:  { c: 0xfff6e0, hud: '🤍' }, // night-blooming (level 8)
};
const NOTES = [523, 587, 659, 784, 880, 1047, 1175];
const SPEED = 5.6;                 // bee top speed
const SHED = [-16, -14];           // the little red-roofed shed (fixed spot)

// Levels are pure data. Each level adds one new idea.
const levels = [
  // 1 — one color, 3 buds right next to the giver
  { par: 30, givers: [['pink', 0, -8]],
    buds: [['pink', 3, -6], ['pink', -3, -6], ['pink', 0, -11]] },
  // 2 — two colors, six buds, choose your route
  { par: 45, givers: [['pink', -9, -9], ['yellow', 9, -9]],
    buds: [['pink', -11, 0], ['pink', -5, 2], ['pink', -10, 7],
           ['yellow', 10, 1], ['yellow', 5, 4], ['yellow', 9, 8]] },
  // 3 — + the sprinkler that washes pollen off
  { par: 55, givers: [['pink', -10, -9], ['yellow', 10, -9]], sprinklers: [[0, 1]],
    buds: [['pink', -12, 2], ['pink', -6, 5], ['pink', -10, 9],
           ['yellow', 11, 3], ['yellow', 6, 7], ['yellow', 10, 10], ['pink', 0, 9]] },
  // 4 — + a third color and the pond with lily-pad flowers
  { par: 60, pond: [11, 5, 4.5],
    givers: [['pink', -10, -9], ['yellow', 9, -8], ['blue', -9, 8]],
    buds: [['pink', -12, 1], ['pink', -6, 3], ['yellow', 11, 2], ['yellow', 5, 6],
           ['blue', 12, 4], ['blue', 10, 7], ['blue', 12.5, 7.5], ['pink', 0, -2]] },
  // 5 — + wind gusts, the snoozing hedgehog, and a gnome who dances when the shed flowers bloom
  { par: 70, wind: true, hedgehog: [-2, 3], sprinklers: [[-7, -2], [7, -2]],
    givers: [['pink', -10, -9], ['yellow', 10, -9], ['purple', 0, 10]],
    buds: [['pink', -15, -13], ['pink', -12.5, -10.5], ['pink', -8, 2],
           ['yellow', 12, -1], ['yellow', 8, 3], ['yellow', 13, -12],
           ['purple', -4, 8], ['purple', 4, 8], ['purple', 0, -3]] },
  // 6 — vegetable patch: cabbages, carrots, pumpkins, a waving scarecrow
  { par: 75, patch: true,
    givers: [['pink', -10, -9], ['yellow', 9, -10]],
    buds: [['pink', -12, 1], ['pink', -7, 4], ['pink', -12, 9], ['pink', -3, 13],
           ['yellow', 9, 3.3], ['yellow', 12.5, 3.3], ['yellow', 16, 3.3],
           ['yellow', 10.5, 5.7], ['yellow', 14, 5.7]] },
  // 7 — the glass greenhouse: fly in through the door to the buds on the shelves' floor
  { par: 80, greenhouse: [13, -1],
    givers: [['pink', -10, -8], ['yellow', -3, -13]],
    buds: [['pink', -10, 2], ['pink', 11, -3.5], ['pink', 15, -3.5], ['pink', 13, -1],
           ['yellow', -6, 8], ['yellow', 11, 1.2], ['yellow', 15, 1.2]] },
  // 8 — sunset garden: golden-pink light, fireflies, glowing night-blooming white flowers
  { par: 85, sunset: true,
    givers: [['white', -9, -9], ['pink', 9, -8]],
    buds: [['white', -12, -1], ['white', -6, 3], ['white', -11, 8], ['white', 2, -13],
           ['white', 8, -12], ['white', 0, 9],
           ['pink', 12, -3], ['pink', 10, 6], ['pink', -2, 12]] },
  // 9 — butterfly friends: perfect blooms make butterflies follow you; windy sunflower ring
  { par: 85, wind: true, friends: true, sunflowers: true,
    givers: [['yellow', 10, -10], ['pink', -10, -9], ['purple', 0, 12]],
    buds: [['yellow', 13, -3], ['yellow', 9, -6], ['yellow', 15, -11],
           ['pink', -11, 1], ['pink', -6, 5], ['pink', -12, 9],
           ['purple', -3, 13], ['purple', 4, 11], ['purple', 1, -4]] },
  // 10 — grand finale, the flower show: party bunting, and the whole garden bursts open in a wave
  { par: 110, party: true,
    givers: [['pink', -10, -9], ['yellow', 10, -9], ['purple', 0, 10], ['blue', -9, 8]],
    buds: [['pink', -13, -1], ['pink', -8, 3], ['pink', -13, 8],
           ['yellow', 11, -3], ['yellow', 8, -8], ['yellow', 13, 2],
           ['purple', -3, -13], ['purple', -6, 12], ['purple', 3, 14],
           ['blue', 15, -10], ['blue', 16, 6], ['blue', 5, -13]] },
];

let music = null; // only ONE music instance ever lives

startGame({
  id: 'bumble-garden', title: 'Bumble Garden', icon: '🐝', action: null, levels,
  build(api, level, index) {
    music?.stop(); music = null;
    const { scene } = api;
    scene.background = new THREE.Color(level.sunset ? 0xffa46b : 0xbfe8ff); // sunset: golden-pink sky

    // -------------------------------------------------- shared stuff for this level
    const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .5, ...extra });
    // low-poly primitives everywhere (iPad triangle budget < 250k/level): spheres 10×8, cylinders 8, discs 14
    const SPH = new THREE.SphereGeometry(1, 10, 8);
    const CYL = new THREE.CylinderGeometry(1, 1, 1, 8);
    const DISC = new THREE.CircleGeometry(1, 14);
    const RING = new THREE.TorusGeometry(1, .07, 6, 16);
    const petalMats = {}; for (const k in COLORS) petalMats[k] = mat(COLORS[k].c, { roughness: .55 });
    const leafM = mat(0x4faf46, { roughness: .6 });
    const stemM = mat(0x3f9a3a, { roughness: .6 });
    const fuzzyM = mat(0xffe08a, { roughness: 1 });

    // gentle hills, flattened where the pond sits
    const HILL = (x, z) => .55 * Math.sin(x * .16) * Math.cos(z * .14) + .25 * Math.sin(z * .29 + 1);
    const groundY = (x, z) => {
      let y = HILL(x, z);
      if (level.pond) {
        const [px, pz, pr] = level.pond, d = Math.hypot(x - px, z - pz);
        if (d < pr + 2) y = THREE.MathUtils.lerp(-.5, y, THREE.MathUtils.smoothstep(d, pr, pr + 2));
      }
      return y;
    };
    const add = (geo, m, x = 0, y = 0, z = 0, parent = scene) => {
      const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
    };

    // -------------------------------------------------- ground (mowing stripes on hills) + path
    const gGeo = new THREE.PlaneGeometry(64, 64, 30, 30); gGeo.rotateX(-Math.PI / 2);
    { const p = gGeo.attributes.position, cols = new Float32Array(p.count * 3);
      const cA = new THREE.Color(0x7ccf5a).multiplyScalar(.88), cB = new THREE.Color(0x8fd96a), c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i); p.setY(i, groundY(x, z));
        c.copy(Math.floor((x + z + 100) / 4.5) % 2 ? cA : cB);
        cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      }
      gGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      gGeo.computeVertexNormals(); }
    const ground = new THREE.Mesh(gGeo, mat(0xffffff, { roughness: .85, vertexColors: true }));
    ground.receiveShadow = true; scene.add(ground);

    // winding stone path (instanced pebbles along a spline) — pts reused for scattering
    const pathPts = (() => {
      const curve = new THREE.CatmullRomCurve3([[-14, -12], [-7, -7], [-1, -2], [4, 2], [8, 7], [14, 10]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
      const pts = curve.getPoints(46), n = pts.length;
      const im = new THREE.InstancedMesh(CYL, mat(0xcfc8bd, { roughness: .9 }), n * 2);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
      let i = 0;
      for (const p of pts) for (const side of [-.4, .4]) {
        pos.set(p.x + side + Math.sin(i * 2.7) * .25, groundY(p.x, p.z) + .05, p.z + Math.cos(i * 1.9) * .3);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i); s.set(.42, .1, .34);
        im.setMatrixAt(i, m4.compose(pos, q, s)); i++;
      }
      im.receiveShadow = true; scene.add(im);
      return pts;
    })();

    // -------------------------------------------------- white picket fence (2 instanced meshes)
    { const posts = [], F = 23, step = 1.15;
      for (let v = -F; v <= F; v += step) { posts.push([v, -F], [v, F], [-F, v], [F, v]); }
      // plain boxes: at 14 cm wide the rounded corners are invisible, and RoundedBox(seg2) would be 300 tris each
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, .75, .07), mat(0xffffff, { roughness: .4 }), posts.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
      posts.forEach(([x, z], i) => { pos.set(x, groundY(x, z) + .37, z); im.setMatrixAt(i, m4.compose(pos, q, s)); });
      im.castShadow = true; scene.add(im);
      const railGeo = new THREE.BoxGeometry(1, .09, .05);
      const rails = new THREE.InstancedMesh(railGeo, mat(0xf2f2f2), 16);
      let i = 0;
      for (const [x, z, ry, len] of [[0, -F, 0, 2 * F], [0, F, 0, 2 * F], [-F, 0, Math.PI / 2, 2 * F], [F, 0, Math.PI / 2, 2 * F]])
        for (const h of [.25, .55]) {
          pos.set(x, groundY(x, z) + h, z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry); s.set(len, 1, 1);
          rails.setMatrixAt(i++, m4.compose(pos, q, s));
        }
      scene.add(rails);
    }

    // -------------------------------------------------- bushes (one instanced mesh of blobs)
    const bushSpots = [[-20, 6], [18, -6], [16, 14], [-18, -4], [3, 14], [-4, -16], [20, 3], [-20, 16], [8, -16], [level.hedgehog?.[0] ?? -30, level.hedgehog?.[1] ?? -30]];
    { const blobs = [];
      for (const [bx, bz] of bushSpots) { const n = 4 + (blobs.length % 3);
        for (let i = 0; i < n; i++) blobs.push([bx + Math.sin(i * 2.4) * .7, bz + Math.cos(i * 1.7) * .7, .55 + (i % 3) * .18]); }
      const im = new THREE.InstancedMesh(SPH, mat(0x58b84c, { roughness: .7 }), blobs.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), s = new THREE.Vector3();
      blobs.forEach(([x, z, r], i) => { pos.set(x, groundY(x, z) + r * .6, z); s.setScalar(r); im.setMatrixAt(i, m4.compose(pos, q, s)); });
      im.castShadow = true; scene.add(im);
    }

    // -------------------------------------------------- lush lawn: grass tufts + daisies/buttercups
    const rnd = (a, b) => a + Math.random() * (b - a);
    const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), SV = new THREE.Vector3(), PV = new THREE.Vector3(), EE = new THREE.Euler();
    const nearPath = (x, z, r) => pathPts.some(p => Math.hypot(p.x - x, p.z - z) < r);
    const inPond = (x, z) => level.pond && Math.hypot(x - level.pond[0], z - level.pond[1]) < level.pond[2] + 1.5;
    { // 400 tufts × 3 thin blades = 1200 cone instances, one draw call
      const im = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5), mat(0xffffff, { roughness: .8 }), 1200);
      const gc = new THREE.Color(); let i = 0, guard = 0;
      while (i < 1200 && guard++ < 8000) {
        const x = rnd(-21, 21), z = rnd(-21, 21);
        if (nearPath(x, z, 1.1) || inPond(x, z)) continue;
        const s = rnd(.75, 1.35);
        for (let k = 0; k < 3; k++) {
          QQ.setFromEuler(EE.set(rnd(-.3, .3), rnd(0, 6.3), rnd(-.3, .3)));
          PV.set(x + rnd(-.13, .13), groundY(x, z) + .16 * s, z + rnd(-.13, .13));
          SV.set(.07, .36 * s, .07);
          im.setMatrixAt(i, M4.compose(PV, QQ, SV));
          gc.setHex([0x69bd4a, 0x7ed957, 0x5aae3e][k]); im.setColorAt(i, gc); i++;
        }
      }
      im.count = i; scene.add(im);
    }
    { // tiny daisies (white) + buttercups (yellow)
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat(0xffffff, { roughness: .5 }), 150);
      const wc = new THREE.Color(); let i = 0, guard = 0;
      while (i < 150 && guard++ < 4000) {
        const x = rnd(-20, 20), z = rnd(-20, 20);
        if (nearPath(x, z, .8) || inPond(x, z)) continue;
        PV.set(x, groundY(x, z) + .13, z); QQ.identity(); SV.set(.1, .05, .1);
        im.setMatrixAt(i, M4.compose(PV, QQ, SV));
        wc.setHex(i % 3 ? 0xffffff : 0xffd23f); im.setColorAt(i, wc); i++;
      }
      im.count = i; scene.add(im);
    }

    // -------------------------------------------------- flower beds: dark soil, wooden stakes, REAL tiny flowers
    // merge helper: parts [{geo, matrix, color}] → one non-indexed geometry with vertex colors
    // (stem stays green, petals are white so instanceColor tints only the petals)
    const mergeParts = (parts) => {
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
    };
    let bedFlowerIM = null; const bedFlowerData = [];
    { const beds = [[-14, -20.5], [-7, -21], [0, -21], [7, -20.5], [14, -20], [-20.5, -12], [-21, -3], [-20.5, 6],
        [20.5, -12], [21, -3], [20, 6], [-12, 20.5], [-3, 21], [6, 20.5], [-4, -9], [5, -4]];
      const soil = new THREE.InstancedMesh(new RoundedBoxGeometry(2.6, .26, 1.3, 2, .08), mat(0x6b4a32, { roughness: 1 }), beds.length);
      // low wooden stakes edging every bed (one instanced mesh)
      const stakeSpots = [];
      beds.forEach(([bx, bz]) => {
        for (let k = 0; k < 6; k++) { const x = bx - 1.2 + k * .48; stakeSpots.push([x, bz - .74], [x, bz + .74]); }
        for (let k = 0; k < 3; k++) { const z = bz - .4 + k * .4; stakeSpots.push([bx - 1.36, z], [bx + 1.36, z]); }
      });
      const stakes = new THREE.InstancedMesh(new THREE.BoxGeometry(.13, .36, .13), mat(0xb98a5a, { roughness: .9 }), stakeSpots.length); // plain box: 288 × 300-tri RoundedBox would blow the budget
      stakeSpots.forEach(([x, z], i) => {
        PV.set(x, groundY(x, z) + .13, z); QQ.identity(); SV.set(1, 1, 1); stakes.setMatrixAt(i, M4.compose(PV, QQ, SV));
      });
      stakes.castShadow = true; scene.add(stakes);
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
      beds.forEach(([bx, bz], bi) => {
        const by = groundY(bx, bz);
        PV.set(bx, by + .09, bz); QQ.identity(); SV.set(1, 1, 1); soil.setMatrixAt(bi, M4.compose(PV, QQ, SV));
        for (let r = 0; r < 2; r++) for (let cI = 0; cI < 5; cI++) {
          const x = bx + (cI - 2) * .55 + rnd(-.06, .06), z = bz + (r - .5) * .55 + rnd(-.06, .06);
          bedFlowerData.push({ x, y: by + .2, z, ph: Math.random() * 6.3,
            hs: rnd(.8, 1.25), tx: rnd(-.1, .1), tz: rnd(-.1, .1), ry: rnd(0, 6.3) });
          PV.set(x, by + .2, z); QQ.setFromEuler(EE.set(0, bedFlowerData[fi].ry, 0)); SV.set(1, 1, 1);
          fl.setMatrixAt(fi, M4.compose(PV, QQ, SV));
          fc.setHex(FC[(bi + cI + r * 2) % FC.length]); fl.setColorAt(fi, fc); fi++;
        }
      });
      fl.castShadow = false; soil.receiveShadow = true; scene.add(soil, fl);
      bedFlowerIM = fl;
    }

    // -------------------------------------------------- tall round trees + hedges behind the fence
    { const treeSpots = [[-14, -28], [-2, -30], [7, -29], [23, -21], [28, -6], [26, 8], [24, 20], [-25, -18], [-28, -2], [-25, 10], [-16, 27], [2, 30], [15, 27]];
      const trunkIM = new THREE.InstancedMesh(CYL, mat(0x9a6a3e, { roughness: .9 }), treeSpots.length);
      const leafIM = new THREE.InstancedMesh(SPH, mat(0xffffff, { roughness: .7 }), treeSpots.length * 3);
      const lc = new THREE.Color(); let li = 0;
      treeSpots.forEach(([tx, tz], i) => {
        const ty = groundY(tx, tz), th = 2.2 + (i % 3) * .6;
        PV.set(tx, ty + th / 2, tz); QQ.identity(); SV.set(.32, th, .32); trunkIM.setMatrixAt(i, M4.compose(PV, QQ, SV));
        for (let k = 0; k < 3; k++) {
          PV.set(tx + Math.sin(i * 2.1 + k * 2.4) * .9, ty + th + .7 + k * 1.05, tz + Math.cos(i * 1.7 + k * 2.1) * .9);
          SV.setScalar(1.8 - k * .35); leafIM.setMatrixAt(li, M4.compose(PV, QQ, SV));
          lc.setHex([0x58b84c, 0x4aa844, 0x67c957][(i + k) % 3]); leafIM.setColorAt(li, lc); li++;
        }
      });
      trunkIM.castShadow = true; leafIM.castShadow = true; scene.add(trunkIM, leafIM);
      const hedgeSpots = [[-16, -25, 0], [-9, -25.5, 0], [10, -25.5, 0], [17, -24.5, 0], [-25.5, 15, Math.PI / 2], [25.5, 15, Math.PI / 2]];
      const him = new THREE.InstancedMesh(new RoundedBoxGeometry(6.5, 1.7, 1.5, 3, .55), mat(0x4faf46, { roughness: .7 }), hedgeSpots.length);
      hedgeSpots.forEach(([hx, hz, ry], i) => {
        PV.set(hx, groundY(hx, hz) + .75, hz); QQ.setFromEuler(EE.set(0, ry, 0)); SV.set(1, 1, 1);
        him.setMatrixAt(i, M4.compose(PV, QQ, SV));
      });
      him.castShadow = true; scene.add(him);
    }

    // -------------------------------------------------- soft clouds (one instanced mesh, drifting)
    const CLOUDS = 5;
    const cloudIM = new THREE.InstancedMesh(SPH, mat(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: .5 }), CLOUDS * 4);
    const clouds = [];
    for (let ci = 0; ci < CLOUDS; ci++) clouds.push({ x: rnd(-45, 45), y: rnd(11, 16), z: rnd(-48, 5), s: rnd(1.7, 3.2) });
    scene.add(cloudIM);

    // -------------------------------------------------- cottage with red roof + round windows, beyond the far fence
    { const cx = 17, cz = -29, cy = groundY(cx, cz);
      const cottage = new THREE.Group(); cottage.position.set(cx, cy, cz); cottage.rotation.y = -.55; scene.add(cottage);
      add(new RoundedBoxGeometry(5, 3, 4, 3, .18), mat(0xfff0da, { roughness: .6 }), 0, 1.5, 0, cottage);
      const roofM = mat(0xe8574a, { roughness: .55 });
      const r1 = add(new RoundedBoxGeometry(5.7, .25, 2.8, 2, .08), roofM, 0, 3.95, 1.2, cottage); r1.rotation.x = .78;
      const r2 = add(new RoundedBoxGeometry(5.7, .25, 2.8, 2, .08), roofM, 0, 3.95, -1.2, cottage); r2.rotation.x = -.78;
      add(new RoundedBoxGeometry(.7, 1.5, .7, 2, .1), mat(0xc96f4a), 1.5, 4.4, -.7, cottage);            // chimney
      add(new RoundedBoxGeometry(1, 1.9, .12, 2, .05), mat(0x9a6a3e), 0, .95, 2.04, cottage);            // door
      const glassM = mat(0x9fd8ff, { roughness: .2 }), frameM = mat(0xffffff, { roughness: .4 });
      for (const s of [-1.55, 1.55]) {
        add(new THREE.TorusGeometry(.5, .1, 6, 14), frameM, s, 1.9, 2.04, cottage);
        add(new THREE.CircleGeometry(.47, 14), glassM, s, 1.9, 2.02, cottage).castShadow = false;
      }
    }

    // -------------------------------------------------- bench + bird bath by the path
    const BATH = [1.5, -6.5];
    { const bench = new THREE.Group(); bench.position.set(3, groundY(3, 10), 10); bench.rotation.y = 2.7; scene.add(bench);
      const woodM = mat(0xb98a5a, { roughness: .8 });
      add(new RoundedBoxGeometry(2.2, .12, .7, 2, .05), woodM, 0, .62, 0, bench);
      add(new RoundedBoxGeometry(2.2, .55, .1, 2, .04), woodM, 0, 1.05, -.32, bench);
      for (const s of [-1, 1]) add(new RoundedBoxGeometry(.12, .62, .6, 2, .04), woodM, s * .95, .31, 0, bench);
    }
    { const bx = BATH[0], bz = BATH[1], by = groundY(bx, bz);
      add(CYL, mat(0xe8e2d8, { roughness: .8 }), bx, by + .45, bz).scale.set(.16, .9, .16);
      add(CYL, mat(0xe8e2d8, { roughness: .7 }), bx, by + .96, bz).scale.set(.68, .16, .68);
      const wtr = add(new THREE.CircleGeometry(.58, 14), mat(0x6fd3e8, { roughness: .15 }), bx, by + 1.06, bz);
      wtr.rotation.x = -Math.PI / 2; wtr.castShadow = false;
    }
    // surprise: touch the bird bath → a splash and a little bird lands for a while
    const bird = makeBird(scene);
    let birdT = 0, bathCd = 0;

    // -------------------------------------------------- shed, watering can, wheelbarrow
    { const [sx, sz] = SHED, sy = groundY(sx, sz), shed = new THREE.Group();
      shed.position.set(sx, sy, sz); shed.rotation.y = .5; scene.add(shed);
      add(new RoundedBoxGeometry(3.2, 2.2, 2.6, 3, .12), mat(0xfff3dd), 0, 1.1, 0, shed);
      const roofM = mat(0xe8574a, { roughness: .55 });
      const r1 = add(new RoundedBoxGeometry(3.7, .18, 1.9, 2, .06), roofM, 0, 2.75, .72, shed); r1.rotation.x = .72;
      const r2 = add(new RoundedBoxGeometry(3.7, .18, 1.9, 2, .06), roofM, 0, 2.75, -.72, shed); r2.rotation.x = -.72;
      add(new RoundedBoxGeometry(.9, 1.4, .1, 2, .04), mat(0x9a6a3e), 0, .7, 1.32, shed);
      add(SPH, mat(0x9fd8ff, { roughness: .2 }), 0, 1.6, 1.32, shed).scale.setScalar(.28);
    }
    { const wx = -12.8, wz = -16.5, wy = groundY(wx, wz); // watering can by the shed
      const can = new THREE.Group(); can.position.set(wx, wy, wz); can.rotation.y = -.8; scene.add(can);
      add(CYL, mat(0x58c9b0), 0, .42, 0, can).scale.set(.42, .8, .42);
      const sp = add(CYL, mat(0x58c9b0), .55, .62, 0, can); sp.scale.set(.09, .8, .09); sp.rotation.z = -1;
      const h = add(new THREE.TorusGeometry(.3, .05, 6, 12, Math.PI), mat(0x58c9b0), -.15, .85, 0, can);
    }
    { const wx = -12.2, wz = -13, wy = groundY(wx, wz); // wheelbarrow by the shed
      const wb = new THREE.Group(); wb.position.set(wx, wy, wz); wb.rotation.y = 1.9; scene.add(wb);
      add(new RoundedBoxGeometry(1.5, .55, 1, 3, .12), mat(0x7fb2e8), 0, .75, 0, wb);
      add(CYL, mat(0x555566), 0, .3, .7, wb).scale.set(.3, .12, .3);
      for (const s of [-1, 1]) { const leg = add(CYL, mat(0x9a6a3e), s * .55, .35, -.45, wb); leg.scale.set(.07, .7, .07); }
      for (const s of [-1, 1]) add(new RoundedBoxGeometry(.12, .12, 1.6, 2, .04), mat(0x9a6a3e), s * .55, .7, -.7, wb);
    }

    // -------------------------------------------------- pond + lily pads
    if (level.pond) {
      const [px, pz, pr] = level.pond;
      const water = new THREE.Mesh(DISC, mat(0x6fd3e8, { roughness: .15, transparent: true, opacity: .92 }));
      water.rotation.x = -Math.PI / 2; water.position.set(px, -.14, pz); water.scale.setScalar(pr); water.receiveShadow = true; scene.add(water);
      const pads = [[.5, .3], [-.6, -.5], [.1, -.9], [.9, -.2], [-.2, .8], [-1, .3]];
      const im = new THREE.InstancedMesh(DISC, mat(0x4fae4f, { roughness: .6 }), pads.length + 2);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), s = new THREE.Vector3(), pos = new THREE.Vector3();
      [...pads.map(([a, b]) => [px + a * pr * .6, pz + b * pr * .6, .7]), [px - 1.5, pz + 2, .5], [px + 2, pz - 1.5, .45]]
        .forEach(([x, z, r], i) => { pos.set(x, -.1, z); s.setScalar(r); im.setMatrixAt(i, m4.compose(pos, q, s)); });
      scene.add(im);
    }

    // -------------------------------------------------- flowers (givers open, buds closed)
    const flowers = [];
    function makeFlower(colorKey, x, z, open, onPad = false) {
      const col = COLORS[colorKey];
      const gy = onPad ? -.08 : groundY(x, z);
      const h = open ? 1.5 : 1.05;
      const g = new THREE.Group(); g.position.set(x, gy, z); scene.add(g);
      // buds grow 1.5× on a little soil mound so they stand out from the decoration
      const plant = new THREE.Group(); if (!open) plant.scale.setScalar(1.5); g.add(plant);
      if (!open) {
        const mound = add(SPH, mat(0x8a5a34, { roughness: 1 }), 0, .02, 0, g);
        mound.scale.set(.85, .24, .85); mound.castShadow = false;
      }
      add(CYL, stemM, 0, h / 2, 0, plant).scale.set(.07, h, .07);
      const leaf = add(SPH, leafM, .28, h * .45, 0, plant); leaf.scale.set(.3, .09, .16); leaf.rotation.z = -.5; leaf.castShadow = false;
      const head = new THREE.Group(); head.position.y = h; plant.add(head);
      if (open) {
        const n = 6;
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI * 2;
          const p = add(SPH, petalMats[colorKey], Math.cos(a) * .52, .05, Math.sin(a) * .52, head);
          p.scale.set(.34, .14, .22); p.rotation.y = -a; p.castShadow = false;
        }
        const c = add(SPH, fuzzyM, 0, .12, 0, head); c.scale.set(.3, .22, .3); c.castShadow = false;
        const glow = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: col.c, transparent: true, opacity: .5 }));
        glow.rotation.x = -Math.PI / 2; glow.position.y = .04 - gy; glow.scale.setScalar(1.1); g.add(glow);
        head.scale.setScalar(1.25);
      } else {
        // closed bud: pointy teardrop tinted with the flower color
        const bud = add(SPH, mat(col.c, { roughness: .5 }), 0, .18, 0, head); bud.scale.set(.22, .34, .22); bud.castShadow = false;
        const n = 6, pet = [];
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI * 2;
          const p = add(SPH, petalMats[colorKey], 0, 0, 0, head);
          p.userData.a = a; p.scale.setScalar(.001); p.castShadow = false; pet.push(p);
        }
        const c = add(SPH, fuzzyM, 0, 0, 0, head); c.scale.setScalar(.001); c.castShadow = false;
        // golden sparkle bobbing above the bud
        const spark = add(new THREE.OctahedronGeometry(.13), new THREE.MeshBasicMaterial({ color: 0xffe36e }), 0, h + .55, 0, plant);
        spark.castShadow = false;
        // target rings on the ground: soft colored glow + outer (hover zone) + inner gold (PERFECT zone)
        const glowR = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: col.c, transparent: true, opacity: .3, depthWrite: false }));
        glowR.rotation.x = -Math.PI / 2; glowR.position.y = .04 - gy; glowR.scale.setScalar(1.5); g.add(glowR);
        const outer = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35 }));
        outer.rotation.x = -Math.PI / 2; outer.position.y = .06 - gy; outer.scale.setScalar(1.15); g.add(outer);
        const inner = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: .5 }));
        inner.rotation.x = -Math.PI / 2; inner.position.y = .07 - gy; inner.scale.setScalar(.55); g.add(inner);
        const fill = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ color: col.c, transparent: true, opacity: .4, depthWrite: false }));
        fill.rotation.x = -Math.PI / 2; fill.position.y = .05 - gy; fill.scale.setScalar(.001); g.add(fill);
        flowers.push({ kind: 'bud', color: colorKey, group: g, plant, head, budMesh: bud, petals: pet, center: c, fill, spark,
          x, z, state: 'bud', hover: 0, perfect: 0, anim: 0, perfectBloom: false, ph: Math.random() * 6.3, h });
        return flowers[flowers.length - 1];
      }
      flowers.push({ kind: 'giver', color: colorKey, group: g, head, x, z, glow: null });
      return flowers[flowers.length - 1];
    }
    const givers = level.givers.map(([c, x, z]) => makeFlower(c, x, z, true));
    const buds = level.buds.map(([c, x, z]) => {
      let pad = false;
      if (level.pond) { const [px, pz, pr] = level.pond; pad = Math.hypot(x - px, z - pz) < pr - .5; }
      return makeFlower(c, x, z, false, pad);
    });

    // -------------------------------------------------- sprinklers
    const sprinklers = (level.sprinklers || []).map(([x, z]) => {
      const gy = groundY(x, z);
      add(CYL, mat(0x8899aa), x, gy + .3, z).scale.set(.12, .6, .12);
      add(SPH, mat(0x66d9ef), x, gy + .65, z).scale.setScalar(.18);
      const fan = new THREE.Mesh(new THREE.CircleGeometry(3.3, 14, 0, .8),
        new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .4, side: THREE.DoubleSide, depthWrite: false }));
      fan.rotation.x = -Math.PI / 2; fan.position.set(x, gy + .25, z); scene.add(fan);
      return { x, z, fan, r: 3.3 };
    });

    // -------------------------------------------------- hedgehog (snoozing, under the bush)
    let hog = null;
    if (level.hedgehog) {
      const [hx, hz] = level.hedgehog, hy = groundY(hx, hz);
      const g = new THREE.Group(); g.position.set(hx, hy, hz); g.rotation.y = .7; scene.add(g);
      const spines = add(SPH, mat(0x7a5230, { roughness: 1 }), 0, .3, -.12, g); spines.scale.set(.5, .42, .5);
      const body = add(SPH, mat(0xd9b98c), 0, .22, .12, g); body.scale.set(.4, .3, .38);
      const face = new THREE.Group(); face.position.set(0, .2, .42); g.add(face);
      add(SPH, mat(0xd9b98c), 0, 0, 0, face).scale.setScalar(.2);
      add(SPH, mat(0x33272a), 0, -.02, .18, face).scale.setScalar(.05); // nose
      for (const s of [-1, 1]) add(SPH, mat(0x33272a), s * .09, .07, .14, face).scale.setScalar(.03); // sleepy eyes
      face.traverse(o => o.castShadow = false);
      hog = { g, face, spines, body, curl: 0, x: hx, z: hz };
    }

    // -------------------------------------------------- gnome easter egg (levels 5 & 10)
    let gnome = null;
    if (level.wind || level.party) {
      const [gx, gz] = [SHED[0] + 2.6, SHED[1] + 2.8], gy = groundY(gx, gz);
      const g = new THREE.Group(); g.position.set(gx, gy, gz); g.rotation.y = .9; scene.add(g);
      add(new RoundedBoxGeometry(.6, .7, .45, 3, .15), mat(0x5a7fe0), 0, .35, 0, g);          // body
      add(SPH, mat(0xffd9b8), 0, .85, 0, g).scale.setScalar(.24);                              // head
      const beard = add(SPH, mat(0xffffff, { roughness: .9 }), 0, .72, .12, g); beard.scale.set(.2, .24, .14);
      add(new THREE.ConeGeometry(.2, .55, 8), mat(0xe8574a), 0, 1.2, 0, g);                   // hat
      g.traverse(o => o.castShadow = false);
      gnome = { g, dance: 0, done: false, buds: buds.filter(b => Math.hypot(b.x - SHED[0], b.z - SHED[1]) < 6) };
    }

    // -------------------------------------------------- butterflies
    const butterflies = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group(); scene.add(g);
      const col = [0xffb3d9, 0xa8d8ff, 0xfff0a0][i];
      add(new THREE.CapsuleGeometry(.05, .22, 2, 6), mat(0x554455), 0, 0, 0, g).rotation.x = Math.PI / 2;
      const wings = [-1, 1].map(s => {
        const w = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), mat(col, { transparent: true, opacity: .85, side: THREE.DoubleSide }));
        w.scale.set(1, .1, .7); w.position.x = s * .2; g.add(w); return w;
      });
      g.traverse(o => o.castShadow = false);
      butterflies.push({ g, wings, cx: Math.sin(i * 4) * 10, cz: Math.cos(i * 3) * 8, ph: i * 2.1, follow: false, idx: i });
    }

    // -------------------------------------------------- level 6–10 scenery (props.js)
    let patch = null, fireflies = null;
    if (level.patch) patch = addVegetablePatch(scene, groundY);
    if (level.greenhouse) addGreenhouse(scene, groundY, level.greenhouse[0], level.greenhouse[1]);
    if (level.sunflowers) addSunflowers(scene, groundY, [[SHED[0], SHED[1], 5.5]]);
    if (level.party) addBunting(scene, groundY);
    if (level.sunset) { fireflies = addFireflies(scene); tintSunset(scene); }

    // -------------------------------------------------- drifting dandelion fluff (instanced)
    const FLUFF = 34;
    const fluffIM = new THREE.InstancedMesh(SPH, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 }), FLUFF);
    const fluff = [];
    for (let i = 0; i < FLUFF; i++) fluff.push({ x: (Math.random() - .5) * 44, y: .5 + Math.random() * 5, z: (Math.random() - .5) * 44, ph: Math.random() * 9 });
    scene.add(fluffIM);

    // -------------------------------------------------- the bee
    const bee = new THREE.Group(); scene.add(bee);
    const beeBody = new THREE.Group(); bee.add(beeBody);
    const darkM = mat(0x2a2438, { roughness: .35 });
    const beeBall = add(SPH, mat(0xffcf3f, { roughness: .55 }), 0, 0, 0, beeBody); beeBall.scale.set(.46, .42, .52);
    for (const [zz, r] of [[-.1, .4], [.2, .37]]) add(new THREE.TorusGeometry(r, .085, 6, 14), darkM, 0, 0, zz, beeBody);
    for (const s of [-1, 1]) { // big shiny eyes + highlights
      add(SPH, mat(0x1b1b2a, { roughness: .15 }), s * .17, .1, .42, beeBody).scale.setScalar(.095);
      add(SPH, new THREE.MeshBasicMaterial({ color: 0xffffff }), s * .2, .14, .49, beeBody).scale.setScalar(.035);
      add(SPH, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 }), s * .14, .06, .5, beeBody).scale.setScalar(.018);
      const ch = add(SPH, new THREE.MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: .55, depthWrite: false }), s * .28, -.05, .34, beeBody); ch.scale.set(.07, .05, .05);
      const ant = add(CYL, darkM, s * .12, .42, .12, beeBody); ant.scale.set(.02, .22, .02); ant.rotation.z = s * -.4;
      add(SPH, darkM, s * .2, .55, .12, beeBody).scale.setScalar(.05);
      const leg = add(new THREE.CapsuleGeometry(.03, .12, 2, 6), darkM, s * .14, -.42, .12, beeBody);
    }
    const wings = [-1, 1].map(s => {
      const pivot = new THREE.Group(); pivot.position.set(s * .14, .34, -.08); beeBody.add(pivot);
      const w = new THREE.Mesh(SPH, new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: .5, roughness: .1 }));
      w.scale.set(.16, .03, .34); w.position.set(s * .14, .05, -.1); pivot.add(w); return pivot;
    });
    // fuzzy pollen dots that stick to the bee (max 3)
    const pollenDots = [];
    for (let i = 0; i < 3; i++) {
      const d = add(SPH, mat(0xffffff, { roughness: 1 }), Math.sin(i * 2.1) * .3, .15 + i * .1, -.3 + i * .18, beeBody);
      d.scale.setScalar(.09); d.visible = false; d.castShadow = false; pollenDots.push(d);
    }
    beeBody.traverse(o => o.castShadow = (o === beeBall)); // only the round body casts a shadow
    // faint dotted sparkle trail behind the bee while it carries pollen (ring buffer, 1 draw call)
    const TRAIL = 26;
    const trailIM = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.07),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: .75, depthWrite: false }), TRAIL);
    trailIM.frustumCulled = false;
    const trail = [];
    for (let i = 0; i < TRAIL; i++) { trail.push({ life: 0, x: 0, y: 0, z: 0 }); trailIM.setColorAt(i, new THREE.Color(0xffffff)); }
    scene.add(trailIM);
    let trailT = 0;

    // goal arrow (level 1): bounces above the bee, points at the giver / nearest bud
    let arrow = null;
    if (index === 0) {
      arrow = new THREE.Group(); scene.add(arrow);
      const am = new THREE.MeshBasicMaterial({ color: 0xffd23f });
      const shaft = add(CYL, am, 0, 0, 0, arrow); shaft.scale.set(.09, .75, .09); shaft.rotation.x = Math.PI / 2; shaft.castShadow = false;
      const tip = add(new THREE.ConeGeometry(.22, .45, 8), am, 0, 0, .58, arrow); tip.rotation.x = Math.PI / 2; tip.castShadow = false;
    }

    bee.position.set(0, 1.5, 1);
    // surprise: tapping the bee makes it do a happy spin with a giggle buzz
    api.onTap((raycaster) => {
      if (!api.playing || spinT > 0) return;
      if (raycaster.ray.distanceToPoint(bee.position) < 1.1) {
        spinT = .9; api.sfx('boing'); api.melody([880, 1047, 1319], .07);
        api.burst(bee.position, [0xffd23f, 0xffffff], 12);
      }
    });
    const vel = new THREE.Vector3();
    let yaw = 0, prevYaw = 0, shakeT = 0, bobPh = 0, loopT = 0;
    const camLook = new THREE.Vector3(0, 3.5, -4);

    // -------------------------------------------------- state
    let pollenColor = null, pollenCount = 0, perfectCount = 0, combo = 0, t = 0;
    let winTimer = -1, gustT = 3 + Math.random() * 3, gust = 0, gustDir = 1;
    let spinT = 0; // happy spin when the bee is tapped
    const wave = { on: false, t: 0, x: 0, z: 0, bursts: 0 }; // level 10 finale wave
    const totalBuds = buds.length;
    const starsFor = (time, hits, par) => (hits === 0 || time <= par) ? 3 : (hits <= 3 || time <= par * 2) ? 2 : 1;

    function washOff(msg) {
      if (pollenCount > 0) { pollenCount = 0; pollenColor = null; pollenDots.forEach(d => d.visible = false); }
      shakeT = .7;
      api.burst(bee.position, [0x9fe8ff, 0x6fd3e8, 0xffffff], 14);
      api.sfx('splash');
    }

    function bloom(b) {
      b.state = 'bloom'; b.anim = 0;
      b.budMesh.visible = false; b.spark.visible = false;
      b.perfectBloom = b.perfect >= .5;
      pollenCount--; if (pollenCount <= 0) { pollenColor = null; pollenDots.forEach(d => d.visible = false); }
      const pos = new THREE.Vector3(b.x, groundY(b.x, b.z) + (b.fill ? 1.25 : 1.2), b.z);
      combo++;
      music?.note(NOTES[Math.min(combo, NOTES.length - 1)]);
      api.burst(pos, COLORS[b.color].c, b.perfectBloom ? 26 : 14);
      if (b.perfectBloom) {
        perfectCount++; api.sfx('star'); loopT = 1.15; // victory loop-the-loop!
        api.burst(pos, [0xffd700, 0xfff3b0, 0xffee55], 18);
        music?.note(NOTES[Math.min(combo + 2, NOTES.length - 1)], .7);
        if (level.friends) { // a butterfly friend comes to follow the bee
          const fr = butterflies.find(f => !f.follow);
          if (fr) { fr.follow = true; api.burst(fr.g.position, [0xffffff, 0xfff0a0], 10); music?.note(NOTES[4], .7); }
        }
      }
      if (b.color === 'white') { // night-blooming: a soft glowing halo
        const halo = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: .3, depthWrite: false }));
        halo.scale.setScalar(.8); halo.position.y = .1; halo.castShadow = false; b.head.add(halo); b.halo = halo;
      }
      if (gnome && !gnome.done && !level.party && gnome.buds.every(bb => bb.state === 'bloom')) {
        gnome.done = true; gnome.dance = 3.5;
        api.melody([659, 784, 880, 1047, 880, 1047]);
        api.burst(gnome.g.position.clone().add(new THREE.Vector3(0, 1.2, 0)), [0xffd700, 0xff7ab6, 0x6ab7ff], 30);
      }
      if (buds.every(bb => bb.state === 'bloom')) {
        winTimer = level.party ? 2.8 : .9;
        if (level.party) { // GRAND FINALE: the whole garden bursts open in a wave from the bee
          wave.on = true; wave.t = 0; wave.x = bee.position.x; wave.z = bee.position.z; wave.bursts = 0;
          api.melody([523, 659, 784, 1047, 1319, 1568, 2093], .14);
          if (gnome) { gnome.done = true; gnome.dance = 5; }
          api.burst(bee.position, [0xffd700, 0xff7ab6, 0x6ab7ff, 0xb98aff], 30);
        }
      }
    }

    // -------------------------------------------------- per-frame
    function update(dt, input) {
      t += dt;
      if (!music && api.audio) music = startMusic(api.audio, { mood: 'happy' });

      // --- movement (joystick X/Z, gentle damped flight)
      let dx = input.x, dz = -input.y;
      const il = Math.hypot(dx, dz); if (il > 1) { dx /= il; dz /= il; }
      const k = Math.min(1, dt * (il > 0 ? 2.8 : 5)); // gentle ease-in when taking off, snappy stop
      vel.x += (dx * SPEED - vel.x) * k;
      vel.z += (dz * SPEED - vel.z) * k;
      // wind gusts (level 5): shove the bee sideways for a moment
      let gusting = false;
      if (level.wind) {
        gustT -= dt;
        if (gustT <= 0) { gust = gust > 0 ? 0 : 1.8; gustT = gust > 0 ? 4 + Math.random() * 3 : 4 + Math.random() * 3;
          if (gust > 0) { gustDir = Math.random() < .5 ? -1 : 1; api.sfx('whoosh'); } }
        if (gust > 0) { gust -= dt; vel.x += gustDir * 4.5 * dt; gusting = true; }
      }
      bee.position.x = THREE.MathUtils.clamp(bee.position.x + vel.x * dt, -22, 22);
      bee.position.z = THREE.MathUtils.clamp(bee.position.z + vel.z * dt, -22, 22);
      const speed = Math.hypot(vel.x, vel.z);
      bobPh += dt * (2.5 + speed * .5);
      bee.position.y = 1.5 + Math.sin(bobPh) * .09 + Math.min(speed, SPEED) * .05; // rises gently when hurrying

      // facing, bank into turns via yaw rate, shake-dry wiggle
      if (speed > .4) { const ty = Math.atan2(vel.x, vel.z); let d = ty - yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * Math.min(1, dt * 6); }
      bee.rotation.y = yaw + (shakeT > 0 ? Math.sin(t * 40) * .35 * shakeT : 0);
      shakeT = Math.max(0, shakeT - dt);
      const yawRate = dt > 0 ? (yaw - prevYaw) / dt : 0; prevYaw = yaw;
      beeBody.rotation.z = THREE.MathUtils.lerp(beeBody.rotation.z,
        THREE.MathUtils.clamp(-yawRate * .45, -.6, .6), Math.min(1, dt * 8)); // lean into the turn
      beeBody.rotation.x = THREE.MathUtils.lerp(beeBody.rotation.x, vel.z * Math.cos(yaw) * .03 - vel.x * Math.sin(yaw) * .03, .15);
      // little loop-the-loop after every PERFECT bloom: arc up + one full flip
      if (loopT > 0) {
        loopT -= dt;
        const ph = (1 - Math.max(0, loopT) / 1.15) * Math.PI * 2;
        bee.position.y += Math.sin(ph) * 1.35;
        beeBody.rotation.x = -ph;
      }
      beeBody.scale.setScalar(1 + pollenCount * .06); // a little rounder with pollen
      // wings flutter fast
      const flap = Math.sin(t * 46);
      wings[0].rotation.z = .35 + flap * .55; wings[1].rotation.z = -.35 - flap * .55;
      wings[0].scale.setScalar(1 + Math.abs(flap) * .12); wings[1].scale.setScalar(1 + Math.abs(flap) * .12);
      // happy spin when tapped (giggle buzz already played on tap)
      if (spinT > 0) {
        spinT -= dt;
        beeBody.rotation.y += dt * 16;
        bee.position.y += Math.sin((1 - spinT / .9) * Math.PI) * .55;
      }

      // --- giver: pick up pollen (needs to leave the ring before re-arming)
      for (const gv of givers) {
        const d = Math.hypot(bee.position.x - gv.x, bee.position.z - gv.z);
        gv.group.children[gv.group.children.length - 1].scale.setScalar(1.1 + Math.sin(t * 3) * .12); // pulsing glow ring
        if (d < 1.4) {
          if (!gv.armed) {
            gv.armed = true;
            if (pollenCount > 0 && pollenColor !== gv.color) {
              // different color in hands: swap the load at the giver (kid-friendly, no dead ends)
              pollenColor = gv.color; pollenCount = 1;
              pollenDots.forEach((dd, i) => { dd.visible = i === 0; dd.material.color.setHex(COLORS[gv.color].c); });
              api.sfx('pick'); music?.note(NOTES[2]);
              api.burst(gv.head.getWorldPosition(new THREE.Vector3()), COLORS[gv.color].c, 10);
            } else if (pollenCount < 3) {
              pollenCount++; if (!pollenColor || pollenColor === gv.color) pollenColor = gv.color;
              pollenDots[pollenCount - 1].visible = true;
              pollenDots[pollenCount - 1].material.color.setHex(COLORS[gv.color].c);
              api.sfx('pick'); music?.note(NOTES[pollenCount + 1]);
              api.burst(gv.head.getWorldPosition(new THREE.Vector3()), COLORS[gv.color].c, 10);
            }
          }
        } else if (d > 2.4) gv.armed = false;
      }

      // --- buds: hover to bloom, inner gold circle = PERFECT
      for (const b of buds) {
        if (b.state === 'bud') {
          b.plant.rotation.z = Math.sin(t * 1.6 + b.ph) * .06; // gentle sway
          b.spark.rotation.y += dt * 3;
          b.spark.position.y = b.h + .55 + Math.sin(t * 2.5 + b.ph) * .12;
          b.spark.scale.setScalar(.85 + Math.sin(t * 5 + b.ph) * .25);
          const d = Math.hypot(bee.position.x - b.x, bee.position.z - b.z);
          const canHover = d < 1.15 && speed < 2.4 && pollenCount > 0 && pollenColor === b.color;
          if (canHover) {
            b.hover += dt; if (d < .55) b.perfect += dt;
            if (b.hover >= .6) bloom(b);
          } else { b.hover = 0; b.perfect = 0; }
          b.fill.scale.setScalar(Math.max(.001, b.hover / .6) * 1.1);
          b.fill.material.opacity = .25 + b.hover * .3;
        } else if (b.state === 'bloom' && b.anim < 1) {
          b.anim = Math.min(1, b.anim + dt * 2);
          const a = b.anim, s = (b.perfectBloom ? 1.25 : 1) * (1 + 2.7 * Math.pow(a - 1, 3) + 1.7 * Math.pow(a - 1, 2)); // easeOutBack
          b.head.scale.setScalar(Math.max(.001, s));
          for (const p of b.petals) {
            const spread = .55 * a;
            p.position.set(Math.cos(p.userData.a) * spread, .04, Math.sin(p.userData.a) * spread);
            p.scale.set(.32, .13, .21); p.rotation.y = -p.userData.a;
          }
          b.center.scale.setScalar(Math.max(.001, .28 * a));
        }
        if (b.halo) b.halo.scale.setScalar(.75 + Math.sin(t * 2.5 + b.ph) * .13); // night-blooming glow
      }

      // --- sprinklers: rotating spray washes pollen off
      for (const sp of sprinklers) {
        sp.fan.rotation.z = -t * 1.3;
        const d = Math.hypot(bee.position.x - sp.x, bee.position.z - sp.z);
        if (d < sp.r) {
          const ang = Math.atan2(bee.position.z - sp.z, bee.position.x - sp.x);
          const mid = t * 1.3 + .4; // world angle of the middle of the rotating spray fan
          let da = ang - mid; da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) < .45 && api.hit()) washOff();
        }
      }

      // --- hedgehog: touching it makes it curl up
      if (hog) {
        const d = Math.hypot(bee.position.x - hog.x, bee.position.z - hog.z);
        if (hog.curl > 0) {
          hog.curl -= dt;
          hog.face.scale.setScalar(.001); hog.spines.scale.set(.55, .5, .55); hog.body.scale.set(.45, .4, .45);
          if (hog.curl <= 0) { hog.face.scale.setScalar(1); hog.spines.scale.set(.5, .42, .5); hog.body.scale.set(.4, .3, .38); }
        } else if (d < 1 && api.hit()) { hog.curl = 3; api.sfx('boing'); }
        else hog.g.position.y = groundY(hog.x, hog.z) + Math.sin(t * 1.5) * .02; // snooze breathing
      }

      // --- gnome dance
      if (gnome && gnome.dance > 0) {
        gnome.dance -= dt;
        gnome.g.rotation.y += dt * 9;
        gnome.g.position.y = groundY(gnome.g.position.x, gnome.g.position.z) + Math.abs(Math.sin(t * 9)) * .5;
      }

      // --- butterflies wander, or orbit the bee as friends (level 9)
      for (const b of butterflies) {
        if (b.follow) {
          const a = t * 2.2 + b.idx * 2.1;
          b.g.position.set(bee.position.x + Math.cos(a) * 1.3, bee.position.y + .5 + Math.sin(t * 3 + b.idx) * .15,
            bee.position.z + Math.sin(a) * 1.3);
          b.g.rotation.y = -a;
        } else {
          const a = t * .35 + b.ph;
          b.g.position.set(b.cx + Math.sin(a) * 6, 1.6 + Math.sin(a * 2.3) * .6, b.cz + Math.cos(a * 1.3) * 5);
          b.g.rotation.y = a + Math.PI / 2;
        }
        b.wings[0].rotation.z = Math.sin(t * 18 + b.ph) * .9; b.wings[1].rotation.z = -Math.sin(t * 18 + b.ph) * .9;
      }

      // --- bird bath surprise: splash, a bird lands, chirps, then flies off
      if (bathCd > 0) bathCd -= dt;
      {
        const d = Math.hypot(bee.position.x - BATH[0], bee.position.z - BATH[1]);
        const restY = groundY(BATH[0], BATH[1]) + 1.22;
        if (birdT <= 0 && d < 1.4 && bathCd <= 0) {
          bathCd = 12; birdT = 5; bird.phase = 'in'; bird.g.visible = true;
          bird.g.position.set(BATH[0] + 2.5, restY + 3, BATH[1] + 2.5);
          api.sfx('splash'); music?.note(NOTES[5]);
          api.burst(new THREE.Vector3(BATH[0], restY, BATH[1]), [0x9fe8ff, 0xffffff, 0x6fd3e8], 12);
        }
        if (birdT > 0) {
          birdT -= dt;
          bird.g.rotation.y = Math.atan2(bee.position.x - BATH[0], bee.position.z - BATH[1]);
          if (bird.phase === 'in') {
            bird.g.position.lerp(PV.set(BATH[0], restY, BATH[1]), Math.min(1, dt * 4));
            bird.wings[0].rotation.z = Math.sin(t * 22) * .7; bird.wings[1].rotation.z = -Math.sin(t * 22) * .7;
            if (bird.g.position.distanceTo(PV.set(BATH[0], restY, BATH[1])) < .12) { bird.phase = 'sit'; api.sfx('pop'); }
          } else if (bird.phase === 'sit') {
            bird.g.position.y = restY + Math.sin(t * 3) * .02;
            bird.wings[0].rotation.z *= .9; bird.wings[1].rotation.z *= .9;
            if (birdT < 1.2) { bird.phase = 'out'; api.sfx('whoosh'); }
          } else {
            bird.g.position.y += dt * 3; bird.g.position.x += dt * 2.5;
            bird.wings[0].rotation.z = Math.sin(t * 26) * .8; bird.wings[1].rotation.z = -Math.sin(t * 26) * .8;
            if (birdT <= 0) bird.g.visible = false;
          }
        }
      }

      // --- level scenery updates
      if (patch) patch.update(dt, t);
      if (fireflies) fireflies.update(t);

      // --- dandelion fluff drifts (faster in wind)
      { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
        const windX = gusting ? gustDir * 3 : .25;
        for (let i = 0; i < FLUFF; i++) { const f = fluff[i];
          f.x += (windX + Math.sin(t + f.ph) * .3) * dt; f.z += Math.cos(t * .7 + f.ph) * .3 * dt; f.y += Math.sin(t * 1.3 + f.ph) * .25 * dt;
          if (f.x > 24) f.x = -24; if (f.x < -24) f.x = 24;
          pos.set(f.x, f.y, f.z); s.setScalar(.05 + (i % 3) * .02);
          fluffIM.setMatrixAt(i, m4.compose(pos, q, s)); }
        fluffIM.instanceMatrix.needsUpdate = true; }

      // --- dotted sparkle trail while carrying pollen
      { trailT -= dt;
        if (pollenCount > 0 && trailT <= 0) {
          trailT = .08;
          let slot = trail.findIndex(o => o.life <= 0);
          if (slot < 0) { slot = 0; for (let i = 1; i < TRAIL; i++) if (trail[i].life < trail[slot].life) slot = i; }
          trail[slot].life = 1;
          trail[slot].x = bee.position.x + rnd(-.12, .12);
          trail[slot].y = bee.position.y - .1;
          trail[slot].z = bee.position.z + rnd(-.12, .12);
          trailIM.setColorAt(slot, new THREE.Color(COLORS[pollenColor].c));
        }
        for (let i = 0; i < TRAIL; i++) {
          const o = trail[i];
          if (o.life > 0) { o.life -= dt * .8; o.y += dt * .25; } // drifts up gently as it fades
          QQ.identity(); PV.set(o.x, o.y, o.z); SV.setScalar(Math.max(.0001, o.life * 1.1));
          trailIM.setMatrixAt(i, M4.compose(PV, QQ, SV));
        }
        trailIM.instanceMatrix.needsUpdate = true;
        if (trailIM.instanceColor) trailIM.instanceColor.needsUpdate = true; }

      // --- bed flowers sway gently; in the finale they pop open in a wave from the bee
      if (wave.on) wave.t += dt;
      if (bedFlowerIM) {
        for (let i = 0; i < bedFlowerData.length; i++) { const fd = bedFlowerData[i];
          let s = fd.hs;
          if (wave.on) {
            if (!fd.waved && Math.hypot(fd.x - wave.x, fd.z - wave.z) < wave.t * 9) {
              fd.waved = true; fd.waveT = 0;
              if (wave.bursts < 9) { wave.bursts++;
                api.burst(PV.clone().set(fd.x, fd.y + .6, fd.z), [0xff7ab6, 0xffd23f, 0xb98aff, 0x6ab7ff], 6); }
            }
            if (fd.waved) { fd.waveT += dt; s *= 1 + Math.sin(Math.min(1, fd.waveT * 2.2) * Math.PI) * .9; }
          }
          QQ.setFromEuler(EE.set(fd.tx + Math.sin(t * 1.4 + fd.ph) * .07, fd.ry, fd.tz + Math.cos(t * 1.1 + fd.ph) * .07));
          PV.set(fd.x, fd.y, fd.z); SV.set(1, s, 1);
          bedFlowerIM.setMatrixAt(i, M4.compose(PV, QQ, SV)); }
        bedFlowerIM.instanceMatrix.needsUpdate = true; }

      // --- clouds drift slowly across the sky
      { let ci = 0;
        for (const cl of clouds) { cl.x += dt * .4; if (cl.x > 52) cl.x = -52;
          for (let k = 0; k < 4; k++) {
            PV.set(cl.x + (k - 1.5) * cl.s * .9, cl.y + (k % 2) * cl.s * .35, cl.z + Math.sin(k * 2.2) * cl.s * .4);
            QQ.identity(); SV.set(cl.s, cl.s * .55, cl.s * .8);
            cloudIM.setMatrixAt(ci++, M4.compose(PV, QQ, SV));
          } }
        cloudIM.instanceMatrix.needsUpdate = true; }

      // --- HUD, stars, camera, win
      const left = buds.filter(b => b.state === 'bud').length;
      const hud = '🌷' + left + (gusting ? '💨' : '') + (pollenColor ? ' ' + COLORS[pollenColor].hud + '×' + pollenCount : '');
      api.setHud(hud);
      const base = starsFor(api.time, api.hits, level.par);
      api.setStars(perfectCount === totalBuds ? 3 : base);
      // lead-follow camera: gaze a point 30% of the way toward the current goal (max 2.5 units),
      // offset (0, 4.5, 8.5) — the bee sits around the screen center with a hint of lead
      const goal = steerGoal();
      let lx = bee.position.x, lz = bee.position.z;
      if (goal) {
        const gdx = goal.x - bee.position.x, gdz = goal.z - bee.position.z, gd = Math.hypot(gdx, gdz);
        if (gd > .01) { const f = Math.min(gd * .3, 2.5); lx += gdx / gd * f; lz += gdz / gd * f; }
      }
      PV.set(lx, bee.position.y + 4.5, lz + 8.5);
      api.camera.position.lerp(PV, .08);
      camLook.lerp(PV.set(lx, bee.position.y + .35, lz), .09);
      api.camera.lookAt(camLook);

      // level 1 arrow: bee → giver (no pollen yet), then → nearest matching bud
      if (arrow) {
        const unb = buds.filter(b => b.state === 'bud');
        let ag = null;
        if (unb.length) {
          if (pollenCount > 0) { const mine = unb.filter(b => b.color === pollenColor); ag = nearest(mine.length ? mine : unb); }
          else ag = nearest(givers);
        }
        arrow.visible = !!ag;
        if (ag) {
          arrow.position.set(bee.position.x, bee.position.y + 1.15 + Math.sin(t * 4) * .07, bee.position.z);
          arrow.rotation.y = Math.atan2(ag.x - bee.position.x, ag.z - bee.position.z);
        }
      }
      if (winTimer > 0) { winTimer -= dt; if (winTimer <= 0) { winTimer = -1; api.win(); } }
    }

    // -------------------------------------------------- goal steering (shared by camera + autoplay bot):
    // giver of nearest bud's color, then bloom the nearest buds of that color. Sticky target.
    const nearest = (arr) => arr.reduce((best, o) =>
      !best || Math.hypot(o.x - bee.position.x, o.z - bee.position.z) < Math.hypot(best.x - bee.position.x, best.z - bee.position.z) ? o : best, null);
    let botTarget = null; // sticky: two equally near buds must not flip-flop the steering
    function steerGoal() {
      const unb = buds.filter(b => b.state === 'bud');
      if (!unb.length) return null;
      if (!botTarget || botTarget.bud.state !== 'bud') {
        let bud;
        if (pollenCount > 0) {
          const mine = unb.filter(b => b.color === pollenColor);
          bud = mine.length ? nearest(mine) : nearest(unb);
        } else bud = nearest(unb);
        botTarget = { bud, giver: givers.find(g => g.color === bud.color) };
      }
      const needGiver = pollenCount === 0 || pollenColor !== botTarget.bud.color;
      return needGiver ? botTarget.giver : botTarget.bud;
    }
    return {
      update,
      autoplay() {
        const goal = steerGoal();
        if (!goal) return { x: 0, y: 0, action: false };
        const dx = goal.x - bee.position.x, dz = goal.z - bee.position.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < .45) return { x: 0, y: 0, action: false };
        const s = Math.min(1, d / 1.6); // slow down near the goal so the hover counts
        return { x: dx / d * s, y: -dz / d * s, action: false };
      },
    };
  },
});