import { startGame, THREE } from '../../shared/engine.js';
import { startMusic } from '../../shared/music.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { addVegetablePatch, addGreenhouse, addSunflowers, addBunting, addFireflies, tintSunset, makeBird,
  addHero, addFence, addBorderTrees, addBushes, addCottage, addClouds,
  buildPath, addFlowerBeds, mergeParts, PATH_ORDER } from './props.js';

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

// Levels are pure data. Each level adds one new idea.
// The garden is big (playable area ±29): buds sit in several areas (front garden south,
// orchard west, vegetable patch east, pond) and givers are spread out, so routes matter.
// par = bot time × 1.2 (measured).
const levels = [
  // 1 — one color, 6 buds in two clusters across the big front garden
  { par: 65, givers: [['pink', 0, -15]],
    buds: [['pink', -8, -8], ['pink', 7, -9], ['pink', -15, 9], ['pink', -19, 3],
           ['pink', 15, 10], ['pink', 19, 4]] },
  // 2 — two colors, 8 buds: orchard (west) vs. sunny side (east), choose your route
  { par: 84, givers: [['pink', -13, -13], ['yellow', 13, -12]],
    buds: [['pink', -17, -4], ['pink', -12, 3], ['pink', -16, 10], ['pink', -7, 12],
           ['yellow', 17, -3], ['yellow', 12, 4], ['yellow', 16, 11], ['yellow', 7, 12]] },
  // 3 — + the sprinklers that wash pollen off (two of them, mid-garden)
  { par: 82, givers: [['pink', -10, -9], ['yellow', 10, -9]], sprinklers: [[-3, -1], [4, 2]],
    buds: [['pink', -13, -2], ['pink', -9, 3], ['pink', -12, 9], ['pink', -5, 11], ['pink', 0, -13],
           ['yellow', 13, -2], ['yellow', 9, 4], ['yellow', 12, 9], ['yellow', 5, 11], ['yellow', 14, 3]] },
  // 4 — + a third color and the pond with lily-pad flowers (blue buds on the pads)
  { par: 84, pond: [11, 5, 4.5],
    givers: [['pink', -10, -8], ['yellow', 8, -7], ['blue', 5, 9]],
    buds: [['pink', -11, -2], ['pink', -7, 2], ['pink', -9, 6], ['pink', -3, 10],
           ['yellow', 12, -2], ['yellow', 15, 9], ['yellow', 7, 11], ['yellow', 11, 12],
           ['blue', 11.3, 5.3], ['blue', 9.8, 7.2], ['blue', 12.6, 7.8], ['blue', -4, 8]] },
  // 5 — + wind gusts, the snoozing hedgehog, and a gnome who dances when the shed flowers bloom
  { par: 95, wind: true, hedgehog: [-2, 3], sprinklers: [[-5, -2], [5, 0]],
    givers: [['pink', -10, -9], ['yellow', 10, -8], ['purple', 0, 11]],
    buds: [['pink', -13, -2], ['pink', -8, 2], ['pink', -11, 8],
           ['yellow', 13, -2], ['yellow', 9, 2], ['yellow', 11, 8], ['yellow', 12, -7],
           ['purple', -4, 9], ['purple', 5, 8], ['purple', -7, -5], ['purple', 8, -6],
           ['pink', 2, -2], ['yellow', -2, -10]] },
  // 6 — vegetable patch: cabbages, carrots, pumpkins, a waving scarecrow (yellow buds between the rows)
  { par: 94, patch: true,
    givers: [['pink', -8, -8], ['yellow', 10, -5]],
    buds: [['pink', -12, -2], ['pink', -8, 1], ['pink', -11, 7], ['pink', -4, 8],
           ['pink', -9, -4], ['pink', -2, 5], ['pink', -6, -1],
           ['yellow', 9.5, 3.3], ['yellow', 13, 3.3], ['yellow', 16.5, 3.3],
           ['yellow', 9.5, 5.8], ['yellow', 13, 5.8], ['yellow', 16.5, 5.8],
           ['yellow', 12, -3], ['yellow', 16, 9]] },
  // 7 — the glass greenhouse: fly in through the door to the buds on the shelves' floor
  { par: 112, greenhouse: [13, -1],
    givers: [['pink', -1, -5], ['yellow', 2, 10]],
    buds: [['pink', -13, -2], ['pink', -9, 3], ['pink', -12, 8], ['pink', -6, -7], ['pink', 0, 13],
           ['pink', 10.8, -2.6], ['pink', 15, -2.6], ['pink', 13, -1],
           ['yellow', -7, 6], ['yellow', 0, 9], ['yellow', 6, 10], ['yellow', 13, 6],
           ['yellow', 15, 11], ['yellow', 11, 0.8], ['yellow', 15, 0.8], ['yellow', 3, -8]] },
  // 8 — sunset garden: golden-pink light, fireflies, glowing night-blooming white flowers
  { par: 112, sunset: true,
    givers: [['white', -9, -5], ['pink', 9, -4]],
    buds: [['white', -12, -2], ['white', -8, 2], ['white', -10, 7], ['white', 1, -8],
           ['white', 5, -5], ['white', 0, 6], ['white', -4, 7], ['white', 5, 7], ['white', 11, 4],
           ['pink', 12, -2], ['pink', 8, 2], ['pink', 11, 7], ['pink', -6, -4],
           ['pink', 10, -6], ['pink', -7, 9], ['pink', 2, 1], ['pink', -10, 9]] },
  // 9 — butterfly friends: perfect blooms make butterflies follow you; windy sunflower ring
  { par: 118, wind: true, friends: true, sunflowers: true,
    givers: [['yellow', 9, -9], ['pink', -9, -9], ['purple', 0, 12]],
    buds: [['yellow', 11, -2], ['yellow', 8, 2], ['yellow', 11, 7], ['yellow', 5, 8],
           ['yellow', 10, -5], ['yellow', 2, -11],
           ['pink', -11, -2], ['pink', -8, 2], ['pink', -11, 7], ['pink', -5, 8],
           ['pink', -10, -5], ['pink', -2, -10],
           ['purple', -2, 9], ['purple', 3, 8], ['purple', 0, -2], ['purple', 6, 1],
           ['purple', 11, 2], ['purple', -11, 2], ['purple', 0, 4]] },
  // 10 — grand finale, the flower show: party bunting, and the whole garden bursts open in a wave
  { par: 116, party: true,
    givers: [['pink', -8, -7], ['yellow', 8, -7], ['purple', 1, 9], ['blue', -8, 7]],
    buds: [['pink', -11, -2], ['pink', -6, 2], ['pink', -9, 6], ['pink', -3, 6],
           ['pink', -11, -10], ['pink', -1, -10],
           ['yellow', 11, -2], ['yellow', 6, 2], ['yellow', 9, 6], ['yellow', 4, 7],
           ['yellow', 11, -10], ['yellow', 2, -10],
           ['purple', -2, 8], ['purple', 3, 7], ['purple', 0, 13], ['purple', 6, -4], ['purple', -5, -10],
           ['blue', -11, 10], ['blue', -6, 11], ['blue', -12, 5], ['blue', -1, 4], ['blue', 7, 10]] },
];

let music = null; // only ONE music instance ever lives

startGame({
  id: 'bumble-garden', title: 'Bumble Garden', icon: '🐝', action: null, levels,
  build(api, level, index) {
    music?.stop(); music = null;
    const { scene } = api;

    scene.background = new THREE.Color(level.sunset ? 0xffa46b : 0xbfe8ff); // sunset: golden-pink sky

    // -------------------------------------------------- seeded layout variation (task 006): every level is a new place
    let _seed = (index + 1) * 7919 + 104729;
    const srnd = () => (_seed = _seed * 16807 % 2147483647) / 2147483647;
    const spick = (arr) => arr[Math.floor(srnd() * arr.length)];
    const occupied = [
      ...level.givers.map(([, x, z]) => [x, z]),
      ...level.buds.map(([, x, z]) => [x, z]),
      ...(level.sprinklers || []),
      ...(level.hedgehog ? [level.hedgehog] : []),
      ...(level.pond ? [level.pond] : []),
      ...(level.patch ? [[13, 4.5]] : []),
      ...(level.greenhouse ? [level.greenhouse] : []),
    ];
    const clearOf = (x, z, r = 3) => occupied.every(([ox, oz]) => Math.hypot(ox - x, oz - z) > r);
    const inPondArea = (x, z, extra = 1) => !!level.pond && Math.hypot(x - level.pond[0], z - level.pond[1]) < level.pond[2] + extra;
    // -------------------------------------------------- camera corridor rule (task 008): the camera always
    // watches a spot from above and behind (+z), so nothing taller than 1 unit may stand within 7 units
    // on the +z side of the bee's start or of any bud/giver. Fixed level structures (the level-7
    // greenhouse) are exempt by design; anything that still crosses the view ghosts (see bigProps).
    const camRule = (anchors) => (x, z, h = 2) =>
      h <= 1 || !anchors.some(([ax, az]) => z > az && Math.hypot(x - ax, z - az) <= 7);
    const spotAnchors = [...level.givers.map(([, x, z]) => [x, z]), ...level.buds.map(([, x, z]) => [x, z])];
    const clearSpot = camRule(spotAnchors);
    const shedOpts = [[-24, -20], [23, -21], [-22, 20], [24, 21]].filter(([x, z]) => clearSpot(x, z, 2.8));
    const shedPos = spick(shedOpts.length ? shedOpts : [[-24, -20], [23, -21], [-22, 20], [24, 21]]);
    const shedRy = spick([.5, 2.2, -1.2, 3.6]);
    // one hero feature per level near the start (level 7's hero IS the greenhouse)
    const heroKind = ['hive', 'apple', 'swing', 'ducks', 'arch', 'laundry', null, 'apple', 'swing', 'laundry'][index];
    const heroSpot = (() => {
      if (!heroKind || heroKind === 'arch' || heroKind === 'ducks') return null;
      const cands = [[-9, -4], [9, -4], [-9, 7], [9, 7], [0, -6], [0, 9], [-13, 1], [13, 1],
        [-16, -9], [16, -9], [0, 15], [-5, -12]].filter(([x, z]) => clearOf(x, z, 3.4) && clearSpot(x, z, 3));
      return cands.length ? spick(cands) : (clearSpot(-6, -6, 3) ? [-6, -6] : null);
    })();
    // bee start: level 1 sets off from the beehive, level 7 stands on the path facing the greenhouse
    let startX = 0, startZ = 1;
    if (index === 0 && heroSpot) { startX = heroSpot[0]; startZ = heroSpot[1] + 1.7; }
    if (index === 6) { startX = 13; startZ = 8.5; }

    // -------------------------------------------------- shared stuff for this level
    const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .5, ...extra });
    // low-poly primitives everywhere (iPad triangle budget < 250k/level): spheres 10×8, cylinders 8, discs 14
    const SPH = new THREE.SphereGeometry(1, 10, 8);
    const CYL = new THREE.CylinderGeometry(1, 1, 1, 8);
    const DISC = new THREE.CircleGeometry(1, 14);
    const RING = new THREE.TorusGeometry(1, .07, 6, 16);
    const petalMats = {}; for (const k in COLORS) petalMats[k] = mat(COLORS[k].c, { roughness: .55 });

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
    const gGeo = new THREE.PlaneGeometry(96, 96, 44, 44); gGeo.rotateX(-Math.PI / 2);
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

    // winding stone path — a different shape per level (props.js); 'loop' also returns its tree
    const { pts: pathPts, treeG: pathTree } = buildPath(scene, groundY, mat, PATH_ORDER[index] || 's1', level.pond);
    // a spot beside the path at control-point index i, offset s units to one side
    const sideSpot = (i, s) => {
      const p = pathPts[Math.min(i, pathPts.length - 1)], p0 = pathPts[Math.max(0, i - 1)];
      const dx = p.x - p0.x, dz = p.z - p0.z, l = Math.hypot(dx, dz) || 1;
      return [p.x + dz / l * s, p.z - dx / l * s];
    };

    // -------------------------------------------------- white picket fence
    addFence(scene, groundY);

    // -------------------------------------------------- flower beds: this level gets 3–6 of them, round or long
    // rectangular borders, placed away from the gameplay spots (shared with bush placement below)
    const beds = (() => {
      const cands = [[-20, -28], [-10, -28.5], [0, -29], [10, -28.5], [20, -27], [-28.5, -16], [-29, -4],
        [-28.5, 8], [28.5, -16], [29, -4], [28, 8], [-16, 28], [-4, 29], [8, 28.5], [-6, -12],
        [7, -6], [16, -24], [-24, 22], [23, -22], [-28, 21], [4, 14], [-14, 4], [18, 22], [-21, -24]]
        .filter(([x, z]) => clearOf(x, z, 3) && !inPondArea(x, z, 3));
      const want = 3 + Math.floor(srnd() * 4), out = [];
      while (out.length < want && cands.length) {
        const i = Math.floor(srnd() * cands.length);
        const [x, z] = cands.splice(i, 1)[0];
        if (out.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 4.5)) continue;
        out.push([x, z, srnd() < .5 ? 'round' : 'rect']);
      }
      return out;
    })();

    // -------------------------------------------------- bushes (one instanced mesh of blobs)
    const bushSpots = [[-28, 8], [26, -8], [23, 20], [-26, -6], [4, 20], [-6, -23], [28, 4], [-28, 23],
      [11, -23], [-20, 28], [26, 27], [-29, -26], [-13, -18], [17, 16], [level.hedgehog?.[0] ?? -40, level.hedgehog?.[1] ?? -40]]
      .filter(([bx, bz]) => !beds.some(([bx2, bz2]) => Math.hypot(bx2 - bx, bz2 - bz) < 2.8) && clearSpot(bx, bz, 1.4));
    addBushes(scene, groundY, bushSpots);

    // -------------------------------------------------- lush lawn: grass tufts + daisies/buttercups
    const rnd = (a, b) => a + Math.random() * (b - a);
    const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), SV = new THREE.Vector3(), PV = new THREE.Vector3(), EE = new THREE.Euler();
    const nearPath = (x, z, r) => pathPts.some(p => Math.hypot(p.x - x, p.z - z) < r);
    const inPond = (x, z) => level.pond && Math.hypot(x - level.pond[0], z - level.pond[1]) < level.pond[2] + 1.5;
    { // 630 tufts × 3 thin blades = 1900 cone instances, one draw call
      const im = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5), mat(0xffffff, { roughness: .8 }), 1900);
      const gc = new THREE.Color(); let i = 0, guard = 0;
      while (i + 3 <= 1900 && guard++ < 14000) { // never overshoot the instance buffer (garbage draws!)
        const x = rnd(-28, 28), z = rnd(-28, 28);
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
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat(0xffffff, { roughness: .5 }), 230);
      const wc = new THREE.Color(); let i = 0, guard = 0;
      while (i < 230 && guard++ < 7000) {
        const x = rnd(-28, 28), z = rnd(-28, 28);
        if (nearPath(x, z, .8) || inPond(x, z)) continue;
        PV.set(x, groundY(x, z) + .13, z); QQ.identity(); SV.set(.1, .05, .1);
        im.setMatrixAt(i, M4.compose(PV, QQ, SV));
        wc.setHex(i % 3 ? 0xffffff : 0xffd23f); im.setColorAt(i, wc); i++;
      }
      im.count = i; scene.add(im);
    }

    // -------------------------------------------------- flower beds: this level's soil, stakes + real tiny flowers
    const { im: bedFlowerIM, data: bedFlowerData } = addFlowerBeds(scene, groundY, mat, beds);

    // -------------------------------------------------- tall round trees + hedges behind the fence
    const borderTrees = addBorderTrees(scene, groundY, clearSpot);

    // -------------------------------------------------- soft clouds (drifting)
    const { im: cloudIM, list: clouds } = addClouds(scene);

    // -------------------------------------------------- cottage with red roof + round windows (seeded corner)
    let cottageG = null;
    { const opts = [[26, -38], [-26, -38], [38, 12], [-38, 14]].filter(([x, z]) => clearSpot(x, z, 4.5));
      const [cx, cz] = spick(opts.length ? opts : [[26, -38], [-26, -38], [38, 12], [-38, 14]]);
      cottageG = addCottage(scene, groundY, cx, cz, Math.atan2(-cx, -cz) + (srnd() - .5) * .6);
    }

    // -------------------------------------------------- bench + bird bath beside the path (seeded spots)
    const BATH = (() => {
      const opts = [sideSpot(12, -1.9), sideSpot(15, 2.1), sideSpot(20, -2.2)]
        .filter(([x, z]) => Math.abs(x) < 29 && Math.abs(z) < 29 && !inPondArea(x, z) && clearOf(x, z, 1.8) && clearSpot(x, z, 1.1));
      const fb = [[1.5, -6.5], [-3, -8], [5, -9], [-6, -10], [0, -12]].find(([x, z]) => clearSpot(x, z, 1.1));
      return opts.length ? opts[0] : (fb || [1.5, -6.5]);
    })();
    { const spot = spick([sideSpot(30, 2), sideSpot(34, -2), sideSpot(38, 2.2), sideSpot(26, -2.2)]);
      const okSpot = (x, z) => Math.abs(x) < 29 && Math.abs(z) < 29 && !inPondArea(x, z) && clearSpot(x, z, 1.1);
      const benchAt = okSpot(spot[0], spot[1]) ? spot : (okSpot(3, 10) ? [3, 10] : null);
      if (benchAt) { const [bxs, bzs] = benchAt;
      const bench = new THREE.Group();
      bench.position.set(bxs, groundY(bxs, bzs), bzs); bench.rotation.y = srnd() * 6.3; scene.add(bench);
      const woodM = mat(0xb98a5a, { roughness: .8 });
      add(new RoundedBoxGeometry(2.2, .12, .7, 2, .05), woodM, 0, .62, 0, bench);
      add(new RoundedBoxGeometry(2.2, .55, .1, 2, .04), woodM, 0, 1.05, -.32, bench);
      for (const s of [-1, 1]) add(new RoundedBoxGeometry(.12, .62, .6, 2, .04), woodM, s * .95, .31, 0, bench);
      }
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

    // -------------------------------------------------- shed, watering can, wheelbarrow (shed corner is seeded)
    let shedG = null;
    { const [sx, sz] = shedPos, sy = groundY(sx, sz), shed = new THREE.Group(); shedG = shed;
      shed.position.set(sx, sy, sz); shed.rotation.y = shedRy; scene.add(shed);
      add(new RoundedBoxGeometry(3.2, 2.2, 2.6, 3, .12), mat(0xfff3dd), 0, 1.1, 0, shed);
      const roofM = mat(0xe8574a, { roughness: .55 });
      const r1 = add(new RoundedBoxGeometry(3.7, .18, 1.9, 2, .06), roofM, 0, 2.75, .72, shed); r1.rotation.x = .72;
      const r2 = add(new RoundedBoxGeometry(3.7, .18, 1.9, 2, .06), roofM, 0, 2.75, -.72, shed); r2.rotation.x = -.72;
      add(new RoundedBoxGeometry(.9, 1.4, .1, 2, .04), mat(0x9a6a3e), 0, .7, 1.32, shed);
      add(SPH, mat(0x9fd8ff, { roughness: .2 }), 0, 1.6, 1.32, shed).scale.setScalar(.28);
    }
    { const wx = shedPos[0] - 3, wz = shedPos[1] + 2.4, wy = groundY(wx, wz); // watering can by the shed
      const can = new THREE.Group(); can.position.set(wx, wy, wz); can.rotation.y = -.8; scene.add(can);
      add(CYL, mat(0x58c9b0), 0, .42, 0, can).scale.set(.42, .8, .42);
      const sp = add(CYL, mat(0x58c9b0), .55, .62, 0, can); sp.scale.set(.09, .8, .09); sp.rotation.z = -1;
      const h = add(new THREE.TorusGeometry(.3, .05, 6, 12, Math.PI), mat(0x58c9b0), -.15, .85, 0, can);
    }
    { const wx = shedPos[0] + 2.9, wz = shedPos[1] + 2.7, wy = groundY(wx, wz); // wheelbarrow by the shed
      const wb = new THREE.Group(); wb.position.set(wx, wy, wz); wb.rotation.y = 1.9 + shedRy; scene.add(wb);
      add(new RoundedBoxGeometry(1.5, .55, 1, 3, .12), mat(0x7fb2e8), 0, .75, 0, wb);
      add(CYL, mat(0x555566), 0, .3, .7, wb).scale.set(.3, .12, .3);
      for (const s of [-1, 1]) { const leg = add(CYL, mat(0x9a6a3e), s * .55, .35, -.45, wb); leg.scale.set(.07, .7, .07); }
      for (const s of [-1, 1]) add(new RoundedBoxGeometry(.12, .12, 1.6, 2, .04), mat(0x9a6a3e), s * .55, .7, -.7, wb);
    }

    // -------------------------------------------------- this level's hero feature near the start
    let hero = null;
    if (heroKind === 'arch') { // the rose arch spans the path just after the start
      const p = pathPts[7], p2 = pathPts[9];
      hero = addHero(scene, groundY, 'arch', { x: p.x, z: p.z, ry: Math.atan2(p2.x - p.x, p2.z - p.z) });
    } else if (heroKind === 'ducks') {
      hero = addHero(scene, groundY, 'ducks', { pond: level.pond });
    } else if (heroKind && heroSpot) {
      hero = addHero(scene, groundY, heroKind, { x: heroSpot[0], z: heroSpot[1], ry: srnd() * 6.3 });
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
    // Merged geometry keeps every flower cheap: a bud is ~7 draw calls (stem+leaf+mound share one
    // vertex-colored mesh, the 6 petals bake into one), so the big garden with 20+ buds stays
    // inside the draw-call budget. Shared geometries, one material per color.
    const bakeM = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    const PET = new THREE.SphereGeometry(1, 8, 6);
    const C = (hex) => new THREE.Color(hex);
    const plantM = mat(0xffffff, { roughness: .6, vertexColors: true });
    const stemLeaf = (h) => [
      { geo: CYL, matrix: bakeM(0, h / 2, 0, .07, h, .07), color: C(0x3f9a3a) },
      { geo: PET, matrix: bakeM(.28, h * .45, 0, .3, .09, .16, 0, 0, -.5), color: C(0x4faf46) },
    ];
    const PLANT_OPEN = mergeParts(stemLeaf(1.5));
    // bud plant: stem + leaf + soil mound (pre-scale; the plant group grows it 1.5×)
    const PLANT_BUD = mergeParts([...stemLeaf(1.05), { geo: PET, matrix: bakeM(0, .03, 0, .6, .17, .6), color: C(0x8a5a34) }]);
    // open head: 6 petals + fuzzy center, vertex colors (one mesh per giver)
    const openHeadM = mat(0xffffff, { roughness: .55, vertexColors: true });
    const openHeads = {}, budPetalGeos = {};
    for (const k in COLORS) {
      openHeads[k] = mergeParts([
        ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2;
          return { geo: PET, matrix: bakeM(Math.cos(a) * .52, .05, Math.sin(a) * .52, .34, .14, .22, 0, -a, 0), color: C(COLORS[k].c) }; }),
        { geo: PET, matrix: bakeM(0, .12, 0, .3, .22, .3), color: C(0xffe08a) },
      ]);
      // closed-bud petals baked at their open spread — the bloom animation just scales them up;
      // the fuzzy gold center is baked in too (it grows at .28× the petals, same curve)
      budPetalGeos[k] = mergeParts([...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2;
        return { geo: PET, matrix: bakeM(Math.cos(a) * .55, .04, Math.sin(a) * .55, .32, .13, .21, 0, -a, 0), color: C(COLORS[k].c) }; }),
        { geo: PET, matrix: bakeM(0, 0, 0, .28, .28, .28), color: C(0xffe08a) }]);
    }
    const budPetalM = mat(0xffffff, { roughness: .55, vertexColors: true });
    // target rings: white hover ring + gold PERFECT ring merged into one mesh
    const RING2 = mergeParts([
      { geo: RING, matrix: bakeM(0, 0, 0, 1.15, 1.15, 1.15, -Math.PI / 2), color: C(0xffffff) },
      { geo: RING, matrix: bakeM(0, .02, 0, .55, .55, .55, -Math.PI / 2), color: C(0xffd700) },
    ]);
    const ringM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .45 });

    const flowers = [];
    function makeFlower(colorKey, x, z, open, onPad = false) {
      const col = COLORS[colorKey];
      const gy = onPad ? -.08 : groundY(x, z);
      const h = open ? 1.5 : 1.05;
      const g = new THREE.Group(); g.position.set(x, gy, z); scene.add(g);
      const plant = new THREE.Group(); if (!open) plant.scale.setScalar(1.5); g.add(plant);
      const stemMesh = new THREE.Mesh(open ? PLANT_OPEN : PLANT_BUD, plantM);
      stemMesh.castShadow = open; plant.add(stemMesh);
      const head = new THREE.Group(); head.position.y = h; plant.add(head);
      if (open) {
        head.scale.setScalar(1.25);
        head.add(new THREE.Mesh(openHeads[colorKey], openHeadM));
        const glow = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: col.c, transparent: true, opacity: .5 }));
        glow.rotation.x = -Math.PI / 2; glow.position.y = .04 - gy; glow.scale.setScalar(1.1); g.add(glow);
        flowers.push({ kind: 'giver', color: colorKey, group: g, head, x, z, glow: null });
        return flowers[flowers.length - 1];
      }
      // closed bud: pointy teardrop tinted with the flower color
      const budMesh = new THREE.Mesh(PET, petalMats[colorKey]);
      budMesh.position.y = .18; budMesh.scale.set(.22, .34, .22); head.add(budMesh);
      const petals = new THREE.Mesh(budPetalGeos[colorKey], budPetalM);
      petals.scale.setScalar(.001); head.add(petals);
      // the hover-fill disc grows while the bee hovers; the spark + target rings are instanced below
      const fill = new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ color: col.c, transparent: true, opacity: .4, depthWrite: false }));
      fill.rotation.x = -Math.PI / 2; fill.position.y = .06 - gy; fill.scale.setScalar(.001); g.add(fill);
      flowers.push({ kind: 'bud', color: colorKey, group: g, plant, head, budMesh, petals, fill,
        x, z, state: 'bud', hover: 0, perfect: 0, anim: 0, perfectBloom: false, ph: Math.random() * 6.3, h });
      return flowers[flowers.length - 1];
    }
    const givers = level.givers.map(([c, x, z]) => makeFlower(c, x, z, true));
    const buds = level.buds.map(([c, x, z]) => {
      let pad = false;
      if (level.pond) { const [px, pz, pr] = level.pond; pad = Math.hypot(x - px, z - pz) < pr - .5; }
      return makeFlower(c, x, z, false, pad);
    });
    // golden sparks bobbing above the buds + target rings: two instanced meshes for ALL buds
    // (a plain mesh per bud would cost 2 draw calls each — 40+ on the big levels)
    const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p3 = new THREE.Vector3(), _s3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const sparkIM = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.13), new THREE.MeshBasicMaterial({ color: 0xffe36e }), buds.length);
    sparkIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const ringIM = new THREE.InstancedMesh(RING2, ringM, buds.length);
    buds.forEach((b, i) => {
      b.sparkIdx = i; b.spin = Math.random() * 6.3;
      ringIM.setMatrixAt(i, _m4.compose(_p3.set(b.x, .05, b.z), _q.identity(), _s3.set(1, 1, 1)));
      // buds sit in a plant group scaled 1.5×, so the spark rides at 1.5× its local height
      sparkIM.setMatrixAt(i, _m4.compose(_p3.set(b.x, b.group.position.y + 1.5 * (b.h + .55), b.z), _q.identity(), _s3.set(1, 1, 1)));
    });
    scene.add(sparkIM, ringIM);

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

    // -------------------------------------------------- gnome easter egg (levels 5 & 10) — skipped where
    // the camera corridor rule applies
    let gnome = null;
    if ((level.wind || level.party) && clearSpot(shedPos[0] - .5, shedPos[1] + 3.6, 1.5)) {
      const [gx, gz] = [shedPos[0] - .5, shedPos[1] + 3.6], gy = groundY(gx, gz);
      const g = new THREE.Group(); g.position.set(gx, gy, gz); g.rotation.y = .9; scene.add(g);
      add(new RoundedBoxGeometry(.6, .7, .45, 3, .15), mat(0x5a7fe0), 0, .35, 0, g);          // body
      add(SPH, mat(0xffd9b8), 0, .85, 0, g).scale.setScalar(.24);                              // head
      const beard = add(SPH, mat(0xffffff, { roughness: .9 }), 0, .72, .12, g); beard.scale.set(.2, .24, .14);
      add(new THREE.ConeGeometry(.2, .55, 8), mat(0xe8574a), 0, 1.2, 0, g);                   // hat
      g.traverse(o => o.castShadow = false);
      gnome = { g, dance: 0, done: false, buds: buds.filter(b => Math.hypot(b.x - shedPos[0], b.z - shedPos[1]) < 6) };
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
      butterflies.push({ g, wings, cx: Math.sin(i * 4) * 16, cz: Math.cos(i * 3) * 13, ph: i * 2.1, follow: false, idx: i });
    }

    // -------------------------------------------------- level 6–10 scenery (props.js)
    let patch = null, fireflies = null, greenhouseG = null;
    if (level.patch) patch = addVegetablePatch(scene, groundY);
    if (level.greenhouse) greenhouseG = addGreenhouse(scene, groundY, level.greenhouse[0], level.greenhouse[1]).g;
    if (level.sunflowers) addSunflowers(scene, groundY, [[shedPos[0], shedPos[1], 5.5]], clearSpot);
    if (level.party) addBunting(scene, groundY, shedPos);
    if (level.sunset) { fireflies = addFireflies(scene); tintSunset(scene); }

    // -------------------------------------------------- occlusion ghosts (task 008): the camera chases the
    // bee at bee + (0, 4.5, 8.5) and can fly right through big scenery. Any big prop whose bounding
    // sphere sits between the camera and the bee fades to 30 % opacity, so the bee is never hidden.
    const bigProps = [];
    const registerBig = (obj) => {
      if (!obj) return;
      const mats = [];
      obj.traverse(o => { if (o.isMesh && !o.isInstancedMesh) { const m = o.material.clone(); o.material = m; mats.push({ m, base: m.opacity }); } });
      const sph = new THREE.Sphere(); new THREE.Box3().setFromObject(obj).getBoundingSphere(sph);
      bigProps.push({ mats, sph, fade: 1 });
    };
    registerBig(shedG); registerBig(cottageG); registerBig(hero && hero.g);
    registerBig(greenhouseG); registerBig(pathTree);
    if (patch) for (const o of patch.occluders || []) registerBig(o);
    for (const o of borderTrees) registerBig(o);

    // -------------------------------------------------- drifting dandelion fluff (instanced)
    const FLUFF = 34;
    const fluffIM = new THREE.InstancedMesh(SPH, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 }), FLUFF);
    const fluff = [];
    for (let i = 0; i < FLUFF; i++) fluff.push({ x: (Math.random() - .5) * 62, y: .5 + Math.random() * 5, z: (Math.random() - .5) * 62, ph: Math.random() * 9 });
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

    bee.position.set(startX, 1.5, startZ);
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
    const FA = new THREE.Vector3(), FB = new THREE.Vector3(), FC = new THREE.Vector3(); // occlusion-fade scratch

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
      b.budMesh.visible = false;
      sparkIM.setMatrixAt(b.sparkIdx, _m4.compose(_p3.set(0, -10, 0), _q.identity(), _s3.set(0, 0, 0)));
      sparkIM.instanceMatrix.needsUpdate = true;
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
      bee.position.x = THREE.MathUtils.clamp(bee.position.x + vel.x * dt, -29, 29);
      bee.position.z = THREE.MathUtils.clamp(bee.position.z + vel.z * dt, -29, 29);
      const speed = Math.hypot(vel.x, vel.z);
      bobPh += dt * (2.5 + speed * .5);
      bee.position.y = 1.5 + Math.sin(bobPh) * .09 + Math.min(speed, SPEED) * .05; // rises gently when hurrying

      // facing (turn rate capped at 1.8 rad/s so big joystick reversals stay gentle), bank via yaw rate, shake-dry wiggle
      if (speed > .4) { const ty = Math.atan2(vel.x, vel.z); let d = ty - yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        yaw += THREE.MathUtils.clamp(d * Math.min(1, dt * 6), -1.8 * dt, 1.8 * dt); }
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
            // swapping mid-flight would ping-pong the bee between givers, so only swap when the
            // load is full, no buds of the carried color are left, or this giver is the one the
            // bot's current target needs (the kid-friendly no-dead-ends rule)
            const mineLeft = buds.some(b => b.state === 'bud' && b.color === pollenColor);
            const wanted = botTarget && botTarget.bud.state === 'bud' && botTarget.bud.color === gv.color;
            if (pollenCount > 0 && pollenColor !== gv.color && (pollenCount >= 3 || !mineLeft || wanted)) {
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
          b.spin += dt * 3; // instanced spark: bob + spin + pulse
          sparkIM.setMatrixAt(b.sparkIdx, _m4.compose(
            _p3.set(b.x, b.group.position.y + 1.5 * (b.h + .55 + Math.sin(t * 2.5 + b.ph) * .12), b.z),
            _q.setFromAxisAngle(UP, b.spin), _s3.setScalar(1.5 * (.85 + Math.sin(t * 5 + b.ph) * .25))));
          sparkIM.instanceMatrix.needsUpdate = true;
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
          b.petals.scale.setScalar(Math.max(.001, a)); // petals + baked center (baked at full spread) pop open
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
      if (hero) hero.update(dt, t);
      if (fireflies) fireflies.update(t);

      // --- dandelion fluff drifts (faster in wind)
      { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
        const windX = gusting ? gustDir * 3 : .25;
        for (let i = 0; i < FLUFF; i++) { const f = fluff[i];
          f.x += (windX + Math.sin(t + f.ph) * .3) * dt; f.z += Math.cos(t * .7 + f.ph) * .3 * dt; f.y += Math.sin(t * 1.3 + f.ph) * .25 * dt;
          if (f.x > 32) f.x = -32; if (f.x < -32) f.x = 32;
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

      // --- occlusion ghosts: big props between the camera and the bee fade to 30 % opacity
      { const a = api.camera.position;
        for (const fp of bigProps) {
          FA.subVectors(bee.position, a);
          const len2 = FA.lengthSq(); if (len2 < .01) continue;
          const t = FB.subVectors(fp.sph.center, a).dot(FA) / len2; // strictly between camera & bee?
          let blocked = false;
          if (t > .03 && t < .98) {
            FC.copy(a).addScaledVector(FA, t);
            blocked = FC.distanceTo(fp.sph.center) < fp.sph.radius * .75;
          }
          const target = blocked ? .3 : 1;
          if (Math.abs(fp.fade - target) > .004) {
            fp.fade += (target - fp.fade) * Math.min(1, dt * 6);
            for (const { m, base } of fp.mats) {
              m.opacity = base * fp.fade;
              m.transparent = fp.fade < .98 || base < 1;
              m.depthWrite = fp.fade > .9 || base < .5;
            }
          }
        } }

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