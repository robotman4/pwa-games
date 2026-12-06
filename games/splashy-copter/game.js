import { startGame, THREE } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { makeCopter } from './copter.js';
import { buildTown } from './town.js';
import { buildHouseDetails } from './houses.js';
import { makeBuildingGhosts } from './ghosts.js';
import { makeCars, makeBirds } from './streets.js';

// Splashy Copter: fly a cute round red helicopter over a toy city and put out rooftop fires.
// Grid: 5x5 blocks, pitch 8 (5-wide buildings, 3-wide roads). Copter flies at y = 8.

const N = 5, PITCH = 8, HALF = (N - 1) * PITCH / 2;          // city half-size 16
const BOUND = HALF + PITCH / 2 - 1;                           // soft clamp for the copter
const FLY_H = 8, SPEED = 9, RING_R = 2.5, FIRE_TIME = 1.5;

const levels = [
  { par: 25, fires: [[2, 2], [3, 2]], birds: 0 },
  { par: 35, fires: [[1, 1], [3, 2], [2, 4]], birds: 0 },
  { par: 45, fires: [[0, 0], [4, 1], [1, 3], [3, 4]], birds: 0, tank: true },
  { par: 55, fires: [[0, 4], [2, 0], [4, 4], [1, 2], [3, 3]], birds: 2, tank: true },
  { par: 65, fires: [[0, 0], [2, 1], [4, 0], [1, 3], [3, 2], [4, 4]], birds: 4, tank: true },
  { par: 75, fires: [[0, 0], [2, 1], [4, 0], [1, 2], [3, 2], [0, 4], [4, 4]], birds: 4, tank: true, grow: true },
  { par: 80, fires: [[1, 0], [3, 0], [0, 2], [2, 2], [4, 2], [1, 4], [3, 4]], birds: 3, tank: true, crane: true },
  { par: 90, fires: [[0, 0], [2, 0], [4, 0], [0, 2], [4, 2], [0, 4], [2, 4], [4, 4]], birds: 5, tank: true, lakes: 2 },
  { par: 95, fires: [[0, 1], [2, 0], [4, 1], [1, 2], [3, 2], [0, 4], [2, 3], [4, 4]], birds: 3, tank: true, balloons: 3 },
  { par: 120, fires: [[0, 0], [1, 0], [3, 0], [4, 0], [0, 2], [4, 2], [0, 4], [1, 4], [3, 4], [4, 4]], birds: 5, tank: true, balloons: 2, evening: true },
];

const cellPos = (c, r) => [(c - (N - 1) / 2) * PITCH, (r - (N - 1) / 2) * PITCH];
const PASTELS = [0xffb3ba, 0xb5ead7, 0xa0e7ff, 0xfdffb6, 0xd9c9ff, 0xffd6a5];
const RAINBOW = [0xff3355, 0xff9500, 0xffee00, 0x66dd44, 0x2299ff, 0x9955ff];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
// small seeded PRNG (mulberry32) so each level's town is random but stable
const mulberry32 = s => () => {
  s |= 0; s = s + 0x6D2B79F5 | 0;
  let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

startGame({
  id: 'splashy-copter', title: 'Splashy Copter', icon: '🚁', action: '💧', levels,
  build(api, level, levelIndex) {
    const { scene } = api;
    const S = (c, opts = {}) => new THREE.MeshStandardMaterial({ color: c, ...opts });
    // little synthesized slides/glides (the engine's api.audio, null until first tap)
    const blip = (f0, f1, dur, type = 'sine', vol = .12, when = 0) => {
      const ac = api.audio; if (!ac) return;
      const t0 = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t0); o.stop(t0 + dur + .02);
    };
    // per-level seeded randomness: the same town every time you replay a level
    const srnd = mulberry32(levelIndex * 7919 + 101);
    const rand = (a, b) => a + srnd() * (b - a);
    const pick = arr => arr[Math.floor(srnd() * arr.length)];
    const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(srnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };

    // ---------- ground + roads ----------
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(PITCH * (N + 2), PITCH * (N + 2)), S(level.evening ? 0x5a9e46 : 0x7ccf5a));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    if (level.evening) scene.background = new THREE.Color(0xff9e57);   // warm sunset sky
    else scene.background = new THREE.Color(0xa8dcff);
    scene.traverse(o => {                                              // warm sunny light
      if (o.isDirectionalLight) { o.color.set(0xfff0d0); o.intensity = 2.0; }
      else if (o.isHemisphereLight) { o.intensity = 1.15; o.groundColor.set(0x9fb97e); }
    });
    const town = buildTown(THREE, scene, level, { N, PITCH, HALF });   // streets, plaza, river, trees, fire truck

    // ---------- buildings: a varied little toy town ----------
    // pitch = 2–3 storey house with a small pitched roof · flat = shop with parapet rim + awning
    // tall = narrow townhouse. Random but seeded, so every level looks the same on replay.
    const bodyGeo = new RoundedBoxGeometry(1, 1, 1, 2, .05);
    const roofGeo = new THREE.CylinderGeometry(.75, .75, 1, 3, 1, false, Math.PI).rotateX(Math.PI / 2);
    const HOUSE_COLS = [0xfdf3e3, 0xffc9d3, 0xbfe3ff, 0xd9c9ff, 0xffd9b0, 0xfde8f0];
    const ROOF_COLS = [0xe0663a, 0x3fa7a0, 0xd9463b, 0x5b7fb5];
    const CHIMNEY_COLS = [0xc9501e, 0xa86a4a, 0x8d6e63];
    const fireAt = (c, r) => level.fires.some(([fc, fr]) => fc === c && fr === r);
    // lakes (tank levels): the cell FARTHEST from the fires — refilling is a real trip
    const LAKE_CELLS = [[2, 2], [0, 4], [4, 0], [2, 0], [0, 0], [4, 4], [2, 4], [4, 2], [1, 1], [3, 1], [1, 3], [3, 3], [0, 2], [4, 2], [2, 1], [2, 3]];
    const nLakes = level.lakes ?? (level.tank ? 1 : 0);
    const fc = level.fires.reduce((s, [a, b]) => [s[0] + a / level.fires.length, s[1] + b / level.fires.length], [0, 0]);
    const lakeCells = LAKE_CELLS.filter(([c, r]) => !fireAt(c, r))
      .sort((a, b) => Math.hypot(b[0] - fc[0], b[1] - fc[1]) - Math.hypot(a[0] - fc[0], a[1] - fc[1]))
      .slice(0, nLakes);
    // a few garden gaps in the town so blocks don't feel packed
    const openCells = [];
    for (let c = 0; c < N; c++) for (let r = 0; r < N; r++)
      if (!fireAt(c, r) && !lakeCells.some(([lc, lr]) => lc === c && lr === r)) openCells.push([c, r]);
    const gardenCells = shuffle(openCells).slice(0, 4);

    const buildings = [];                    // null on lake/garden cells
    const wins = [], fboxes = [], awns = [], doors = [], tanks = [], ants = [], parapets = [], chimneys = [];
    const ob = new THREE.Object3D(), tmpC = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
    const dummy = new THREE.Object3D();
    let instIdx = 0;
    for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) {
      if (lakeCells.some(([lc, lr]) => lc === c && lr === r)) { buildings.push(null); continue; }
      if (gardenCells.some(([gc, gr]) => gc === c && gr === r)) { buildings.push(null); continue; }
      const [x, z] = cellPos(c, r);
      // fires always sit on flat roofs, so they are never hidden by a pitched roof
      const roll = srnd();
      const type = fireAt(c, r) ? 'flat' : roll < .48 ? 'pitch' : roll < .78 ? 'flat' : 'tall';
      let w, d, h, roofH = 0, hasRoof = false;
      if (type === 'pitch') {
        w = rand(4.2, 4.6); d = rand(4.2, 4.6); h = pick([2.6, 3.4, 4.2]);   // 2–3 storeys
        roofH = rand(.7, 1.0); hasRoof = true;                                // low pitch
      } else if (type === 'flat') {
        w = rand(4.4, 4.8); d = rand(4.2, 4.6); h = rand(2.8, 3.4);
      } else {
        w = rand(2.6, 3.0); d = rand(4.4, 4.8); h = rand(5.5, 7.5);
        if (srnd() < .5) { roofH = rand(.7, .9); hasRoof = true; }
      }
      const b = { x, z, w, d, h, roofH, hasRoof, type, col: pick(HOUSE_COLS), roofCol: pick(ROOF_COLS), idx: instIdx++, bounce: 0 };
      if (hasRoof) {
        const rsy = roofH / 1.125;
        b.rsx = (w + .2) / 1.3; b.rsy = rsy; b.rsz = d + .2;                  // small .1 overhang
        b.ry = h - .1 + .375 * rsy;
      }
      buildings.push(b);
      // rows of windows on all 4 sides, some with flower boxes
      const offs = w > 3.8 ? [-1.25, 1.25] : w > 3.2 ? [-.85, .85] : [0];
      for (let face = 0; face < 4; face++) {
        for (let y = 2.2; y < h - .4; y += 1.35) {
          for (const side of offs) {
            const p = face === 0 ? [x + side, y, z + d / 2 + .02] : face === 1 ? [x + side, y, z - d / 2 - .02]
              : face === 2 ? [x + w / 2 + .02, y, z + side] : [x - w / 2 - .02, y, z + side];
            wins.push([p, face]);
            if (y < 3.8 && srnd() < .4) fboxes.push([p, face]);
          }
        }
      }
      // door + striped awning (every flat shop, some houses)
      const face = Math.floor(srnd() * 4), side = rand(-.8, .8);
      const dOff = (face < 2 ? d : w) / 2 + .06;
      const dp = face === 0 ? [x, .8, z + dOff] : face === 1 ? [x, .8, z - dOff]
        : face === 2 ? [x + dOff, .8, z] : [x - dOff, .8, z];
      doors.push([dp, face]);
      if (type === 'flat' || srnd() < .3) {
        const aOff = (face < 2 ? d : w) / 2 + .3;
        const ap = face === 0 ? [x + side, 1.95, z + aOff] : face === 1 ? [x + side, 1.95, z - aOff]
          : face === 2 ? [x + aOff, 1.95, z + side] : [x - aOff, 1.95, z + side];
        awns.push([ap, face]);
      }
      if (type === 'flat' || (type === 'tall' && !hasRoof)) {
        // parapet rim: 4 thin boxes around the roof edge
        const ph = h + .18;
        parapets.push([x, ph, z + d / 2 + .02, 0, w + .24, b.roofCol], [x, ph, z - d / 2 - .02, 0, w + .24, b.roofCol],
          [x + w / 2 + .02, ph, z, Math.PI / 2, d + .24, b.roofCol], [x - w / 2 - .02, ph, z, Math.PI / 2, d + .24, b.roofCol]);
      }
      if (hasRoof) {
        // chimney on the roof slope
        chimneys.push([x + w * .24, h + roofH * .4, z + rand(-d * .25, d * .25), pick(CHIMNEY_COLS)]);
        const det = srnd();
        if (det < .14) tanks.push([x - w * .15, h + roofH * .55, z + rand(-.4, .4)]);
        else if (det < .3) ants.push([x + rand(-.6, .6), h + roofH + .55, z + rand(-.6, .6)]);
      }
    }
    // bodies + pitched roofs (instanced; flat roofs get a zero matrix)
    const bCount = buildings.filter(Boolean).length;
    const bodyIM = new THREE.InstancedMesh(bodyGeo, S(0xffffff), bCount);
    const roofIM = new THREE.InstancedMesh(roofGeo, S(0xffffff), bCount);
    bodyIM.castShadow = bodyIM.receiveShadow = true; roofIM.castShadow = true;
    bodyIM.frustumCulled = roofIM.frustumCulled = false;
    for (const b of buildings) if (b) {
      ob.rotation.set(0, 0, 0);
      ob.position.set(b.x, b.h / 2, b.z); ob.scale.set(b.w, b.h, b.d); ob.updateMatrix();
      bodyIM.setMatrixAt(b.idx, ob.matrix); bodyIM.setColorAt(b.idx, tmpC.setHex(b.col));
      b.bodyM = ob.matrix.clone();
      if (b.hasRoof) {
        ob.position.set(b.x, b.ry, b.z); ob.scale.set(b.rsx, b.rsy, b.rsz); ob.updateMatrix();
        roofIM.setMatrixAt(b.idx, ob.matrix); roofIM.setColorAt(b.idx, tmpC.setHex(b.roofCol));
        b.roofM = ob.matrix.clone();
      } else roofIM.setMatrixAt(b.idx, ZERO);
    }
    scene.add(bodyIM, roofIM);
    // cobble / grass block pads so the town isn't a grey car park
    const padIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(6.9, 6.9).rotateX(-Math.PI / 2), S(0xffffff), N * N);
    padIM.receiveShadow = true; padIM.frustumCulled = false;
    let pi = 0;
    for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) {
      const [px, pz] = cellPos(c, r);
      const isGarden = !buildings[r * N + c];           // gardens + lakes get grass
      ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
      ob.position.set(px, .02, pz); ob.updateMatrix(); padIM.setMatrixAt(pi, ob.matrix);
      padIM.setColorAt(pi, tmpC.setHex(isGarden ? 0x74c655 : 0xe9dcc2)); pi++;
    }
    padIM.instanceColor.needsUpdate = true;
    scene.add(padIM);
    // buildings between the camera and the copter turn see-through (see ghosts.js)
    const updateGhosting = makeBuildingGhosts(THREE, { scene, bodyGeo, roofGeo, bCount, buildings, S });
    buildHouseDetails(THREE, scene, level, { wins, fboxes, awns, doors, tanks, ants, parapets, chimneys });

    // ---------- garden gaps: flower beds + round bushes ----------
    if (gardenCells.length) {
      const GARDEN_COLS = [0xff8fb8, 0xffffff, 0xff5566, 0xffd23f, 0xd9c9ff];
      const gfIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 6, 5), S(0xffffff), gardenCells.length * 9);
      const gbIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.45, 10, 8), S(0x58b04a), gardenCells.length * 2);
      gfIM.frustumCulled = gbIM.frustumCulled = false;
      gardenCells.forEach(([gc, gr], gi) => {
        const [gx, gz] = cellPos(gc, gr);
        for (let k = 0; k < 2; k++) {
          dummy.rotation.set(0, 0, 0);
          dummy.position.set(gx + rand(-1.8, 1.8), .3, gz + rand(-1.8, 1.8));
          dummy.scale.set(1.2, .8, 1.2); dummy.updateMatrix(); gbIM.setMatrixAt(gi * 2 + k, dummy.matrix);
        }
        for (let k = 0; k < 9; k++) {
          dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
          dummy.position.set(gx + rand(-2.2, 2.2), .25 + rand(0, .2), gz + rand(-2.2, 2.2));
          dummy.updateMatrix(); gfIM.setMatrixAt(gi * 9 + k, dummy.matrix);
          gfIM.setColorAt(gi * 9 + k, tmpC.setHex(GARDEN_COLS[(gi + k) % GARDEN_COLS.length]));
        }
      });
      gfIM.instanceColor.needsUpdate = true;
      scene.add(gfIM, gbIM);
    }


    // ---------- shared duck parts (lake ducks + hidden easter-egg duck) ----------
    const duckBodyGeo = new THREE.SphereGeometry(.3, 10, 8);
    const duckHeadGeo = new THREE.SphereGeometry(.18, 8, 6);
    const beakGeo = new THREE.ConeGeometry(.08, .22, 6);
    const duckMat = S(0xfff3b0), beakMat = S(0xff9500);
    const makeDuck = scale => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(duckBodyGeo, duckMat); body.scale.set(1, .85, 1.2); g.add(body);
      const head = new THREE.Mesh(duckHeadGeo, duckMat); head.position.set(0, .35, .22); g.add(head);
      const beak = new THREE.Mesh(beakGeo, beakMat);
      beak.rotation.x = Math.PI / 2; beak.position.set(0, .33, .42); g.add(beak);
      g.scale.setScalar(scale);
      return g;
    };

    // ---------- lakes with ducks (duck parts instanced to keep draw calls low) ----------
    const lakes = [];
    const duckList = [];                        // { x, z, yaw, seed }
    const duckBodyIM = new THREE.InstancedMesh(duckBodyGeo, duckMat, lakeCells.length * 3);
    const duckHeadIM = new THREE.InstancedMesh(duckHeadGeo, duckMat, lakeCells.length * 3);
    const duckBeakIM = new THREE.InstancedMesh(beakGeo, beakMat, lakeCells.length * 3);
    for (const im of [duckBodyIM, duckHeadIM, duckBeakIM]) { im.frustumCulled = false; scene.add(im); }
    for (const [lc, lr] of lakeCells) {
      const [lx, lz] = cellPos(lc, lr);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, .14, 28),
        S(0x3d9bff, { roughness: .15, metalness: .2 }));
      water.position.set(lx, .07, lz); scene.add(water);
      for (let i = 0; i < 3; i++) {
        const a = i / 3 * Math.PI * 2 + .6;
        duckList.push({ x: lx + Math.cos(a) * 1.4, z: lz + Math.sin(a) * 1.4, yaw: -a - Math.PI / 2, seed: i * 2.1 });
      }
      lakes.push({ x: lx, z: lz });
    }
    // lily pads + a small wooden dock by the first lake
    if (lakes.length) {
      const padIM = new THREE.InstancedMesh(new THREE.CircleGeometry(.38, 10).rotateX(-Math.PI / 2), S(0x4faf4a), lakes.length * 3);
      padIM.frustumCulled = false;
      lakes.forEach((lk, li) => {
        for (let k = 0; k < 3; k++) {
          const a = rand(0, Math.PI * 2), rr = rand(1.2, 2.2);
          ob.rotation.set(0, rand(0, 3), 0); ob.scale.setScalar(rand(.8, 1.3));
          ob.position.set(lk.x + Math.cos(a) * rr, .17, lk.z + Math.sin(a) * rr);
          ob.updateMatrix(); padIM.setMatrixAt(li * 3 + k, ob.matrix);
        }
      });
      scene.add(padIM);
      const lk = lakes[0];
      const plankIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.42, .08, 1.1), S(0xb98a5a), 5);
      const postIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.08, .08, .8, 6), S(0x8d6e63), 4);
      plankIM.frustumCulled = postIM.frustumCulled = false;
      for (let k = 0; k < 5; k++) {
        ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
        ob.position.set(lk.x + 1.9 + k * .44, .32, lk.z); ob.updateMatrix(); plankIM.setMatrixAt(k, ob.matrix);
      }
      [[2.0, -.45], [2.0, .45], [3.8, -.45], [3.8, .45]].forEach(([px, pz], i) => {
        ob.position.set(lk.x + px, .1, lk.z + pz); ob.updateMatrix(); postIM.setMatrixAt(i, ob.matrix);
      });
      scene.add(plankIM, postIM);
    }

    // ---------- fires: rounded teardrop flames + soft grey smoke, big, glowing, cute ----------
    // only fires on cells that really have a building (never on a lake or off the grid)
    const fireCells = level.fires.filter(([c, r]) => r >= 0 && r < N && c >= 0 && c < N && buildings[r * N + c]);
    const NF = fireCells.length;
    // teardrop profile: round belly, pinched tip — a rounded cartoon flame
    const flamePts = [[.02, 0], [.3, .02], [.44, .2], [.4, .45], [.26, .72], [.11, .95], [.02, 1.12]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const flameGeo = new THREE.LatheGeometry(flamePts, 10);    // unit teardrop: base at y 0, height 1.12
    // unlit + toneMapped off: the flames stay vivid cartoon orange/yellow in the bright light
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false });
    const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false });
    const flameOuter = new THREE.InstancedMesh(flameGeo, flameOuterMat, NF * 3);
    const flameInner = new THREE.InstancedMesh(flameGeo, flameInnerMat, NF * 2);
    const SMOKE_PER = 4;
    const smokeGeo = new THREE.SphereGeometry(.5, 10, 8);
    const smokeMat = S(0x8f8f8f, { transparent: true, opacity: .45 });
    const smoke = new THREE.InstancedMesh(smokeGeo, smokeMat, NF * SMOKE_PER);
    for (const im of [flameOuter, flameInner, smoke]) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; }
    scene.add(flameOuter, flameInner, smoke);
    const zeroM = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4();
    const fires = fireCells.map(([c, r], i) => {
      const b = buildings[r * N + c];
      // 3 orange teardrops in a ring + 2 smaller yellow ones inside
      const slots = [];
      for (let k = 0; k < 3; k++) {
        const a = k / 3 * Math.PI * 2 + .4;
        slots.push({ mesh: flameOuter, idx: i * 3 + k, x: Math.cos(a) * .6, z: Math.sin(a) * .6, base: 1.6, seed: rand(0, 10) });
      }
      for (let k = 0; k < 2; k++)
        slots.push({ mesh: flameInner, idx: i * 2 + k, x: rand(-.35, .35), z: rand(-.35, .35), base: 1, seed: rand(0, 10) });
      return {
        x: b.x, z: b.z, b, y: b.h + .02, slots, health: 1, out: false, t: rand(0, 10), age: 0, grow: 1,
        puffIdx: [i * SMOKE_PER, i * SMOKE_PER + 1, i * SMOKE_PER + 2, i * SMOKE_PER + 3], fade: 0,
        dmgIn: 0, dmgOut: 0, sparkT: 0,
      };
    });
    // smoke starts grey
    const greyC = new THREE.Color(0x888888), whiteC = new THREE.Color(0xffffff);
    for (let i = 0; i < NF * SMOKE_PER; i++) smoke.setColorAt(i, greyC);
    smoke.instanceColor.needsUpdate = true;

    // ---------- residents: tiny round people that pop up on cooled-off roofs ----------
    const resGeo = new THREE.SphereGeometry(.32, 10, 8);
    const handGeo = new THREE.SphereGeometry(.1, 6, 5);
    const resMesh = new THREE.InstancedMesh(resGeo, S(0xffffff), NF * 2);
    const handMesh = new THREE.InstancedMesh(handGeo, S(0xffffff), NF * 4);
    for (const im of [resMesh, handMesh]) {
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      for (let i = 0; i < im.count; i++) im.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));   // hide until spawned
      scene.add(im);
    }
    const RES_COLS = [0xff8a80, 0x82b3ff, 0xfff176, 0xa5d6a7, 0xffb3ba, 0xd9c9ff, 0xffcc80];
    const residents = [];
    const spawnResidents = f => {
      for (let k = 0; k < 2 && residents.length < NF * 2; k++) {
        const i = residents.length;
        const r = {
          x: f.x + rand(-1.6, 1.6), z: f.z + rand(-1.6, 1.6), y0: f.y + .3,
          t: 0, ph: rand(0, 6),
        };
        residents.push(r);
        const col = new THREE.Color(pick(RES_COLS));
        resMesh.setColorAt(i, col);
        handMesh.setColorAt(i * 2, col); handMesh.setColorAt(i * 2 + 1, col);
        resMesh.instanceColor.needsUpdate = handMesh.instanceColor.needsUpdate = true;
      }
    };

    // ---------- cats on a few roofs (spray them → jump + meow, no penalty) ----------
    const freeCells = [];
    for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) {
      if (!buildings[r * N + c]) continue;
      if (level.fires.some(([fc, fr]) => fc === c && fr === r)) continue;
      freeCells.push([c, r]);
    }
    const shuffled = shuffle(freeCells);
    const catCells = shuffled.slice(0, Math.min(3, shuffled.length - 1));
    const eggCell = shuffled[catCells.length];
    const catBodyGeo = new THREE.SphereGeometry(.28, 10, 8);
    const catHeadGeo = new THREE.SphereGeometry(.17, 8, 6);
    const catTailGeo = new THREE.CylinderGeometry(.04, .06, .5, 6);
    const CAT_COLS = [0xffa94f, 0x9e9e9e, 0x555555, 0xffffff];
    const cats = catCells.map(([c, r], i) => {
      const b = buildings[r * N + c];
      const col = CAT_COLS[i % CAT_COLS.length];
      const g = new THREE.Group();
      const body = new THREE.Mesh(catBodyGeo, S(col)); body.scale.set(1, .85, 1.3); g.add(body);
      const head = new THREE.Mesh(catHeadGeo, S(col)); head.position.set(0, .3, .3); g.add(head);
      const tail = new THREE.Mesh(catTailGeo, S(col)); tail.position.set(0, .25, -.4); tail.rotation.x = -.7; g.add(tail);
      const side = rand(-1.5, 1.5);
      const roofY = b.hasRoof ? b.h + b.roofH * .55 + .24 : b.h + .24;
      g.position.set(b.x + side, roofY, b.z + rand(-1.5, 1.5));
      g.rotation.y = rand(0, Math.PI * 2);
      scene.add(g);
      return { g, tail, y0: roofY, jumpY: 0, vy: 0, cool: 0, ph: rand(0, 6) };
    });

    // ---------- hidden rubber duck easter egg + rainbow ----------
    let eggDuck = null;
    if (eggCell && buildings[eggCell[1] * N + eggCell[0]]) {
      const b = buildings[eggCell[1] * N + eggCell[0]];
      const g = makeDuck(.6);
      g.position.set(b.x + rand(-1.5, 1.5), b.h + (b.hasRoof ? b.roofH * .5 : .2), b.z + rand(-1.5, 1.5));
      g.rotation.y = rand(0, Math.PI * 2);
      scene.add(g);
      eggDuck = { x: g.position.x, z: g.position.z, g, found: false };
    }
    const rainbow = new THREE.Group(); rainbow.visible = false; scene.add(rainbow);
    for (let i = 0; i < 6; i++) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(15 + i * 1.15, .55, 8, 32, Math.PI),
        new THREE.MeshBasicMaterial({ color: RAINBOW[i] }));
      rainbow.add(arc);
    }
    rainbow.position.set(0, .5, 0);
    let rainbowT = 0;

    // ---------- toy cars cruising the streets, birds circling (see streets.js) ----------
    const updateCars = makeCars(THREE, scene, { N, PITCH, HALF, rand, S });
    const updateBirds = makeBirds(THREE, scene, level.birds || 0, { rand, S, FLY_H });

    // ---------- crane (level 7): tall yellow tower with a slowly swinging arm ----------
    let crane = null;
    if (level.crane) {
      const lines = [-12, -4, 4, 12];
      const px = pick(lines), pz = pick(lines);
      const yellow = S(0xffcc00);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1, 8.2, 1), yellow);
      tower.position.set(px, 4.1, pz); tower.castShadow = true; scene.add(tower);
      const pivot = new THREE.Group(); pivot.position.set(px, 8.3, pz); scene.add(pivot);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(7.4, .5, .5), yellow);
      arm.position.x = 2; arm.castShadow = true; pivot.add(arm);
      const weight = new THREE.Mesh(new THREE.BoxGeometry(1.1, .9, .9), S(0x888888));
      weight.position.x = -2.2; pivot.add(weight);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.4, 4), S(0x444444));
      cable.position.set(5, -1.3, 0); pivot.add(cable);
      crane = { px, pz, pivot, ph: rand(0, 6) };
    }

    // ---------- hot-air balloons (levels 9-10): touch → bump + boing, bounce away ----------
    const balloons = [];
    for (let i = 0; i < (level.balloons || 0); i++) {
      const g = new THREE.Group();
      const env = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 12), S(RAINBOW[i % RAINBOW.length]));
      env.scale.y = 1.15; g.add(env);
      const basket = new THREE.Mesh(new THREE.BoxGeometry(.5, .4, .5), S(0x8d6e63));
      basket.position.y = -1.7; g.add(basket);
      const y0 = rand(6.5, 9);
      g.position.set(rand(-BOUND + 4, BOUND - 4), y0, rand(-BOUND + 4, BOUND - 4));
      scene.add(g);
      const a = rand(0, Math.PI * 2), sp = rand(.5, 1);
      balloons.push({ g, x: g.position.x, z: g.position.z, y0, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, ph: rand(0, 6), cool: 0 });
    }

    // ---------- copter ----------
    const { copter, rollG, rotorG, tailRotor, pilot, nozzle } = makeCopter(THREE);
    copter.position.set(0, FLY_H, 6);
    copter.scale.setScalar(1.05); scene.add(copter);
    // tapping the copter → barrel roll + "whee!"
    let rollT = 0;
    const ROLL_DUR = .8;
    api.onTap(ray => {
      if (rollT <= 0 && ray.intersectObject(copter, true).length) {
        rollT = ROLL_DUR;
        blip(300, 1400, .7, 'sine', .1);
        api.sfx('whoosh');
      }
    });

    // water landing ring + bright inner "perfect" circle + goal arrow
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, .18, 10, 40),
      new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: .85, depthTest: false, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .06; ring.renderOrder = 5; scene.add(ring);
    const INNER_R = 1;
    const innerCircle = new THREE.Mesh(new THREE.CircleGeometry(INNER_R, 24),
      new THREE.MeshBasicMaterial({ color: 0xf2ffff, transparent: true, opacity: .8, depthTest: false, toneMapped: false }));
    innerCircle.position.z = .01; innerCircle.renderOrder = 6; ring.add(innerCircle);
    // height of whatever is under a point: rooftop, else ground
    const surfaceY = (x, z) => {
      for (const b of buildings)
        if (b && Math.abs(x - b.x) < 2.75 && Math.abs(z - b.z) < 2.75) return b.h + .45;
      return .06;
    };
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(.9, 1.8, 12), S(0xffdd00, { emissive: 0x775500 }));
    arrow.rotation.x = Math.PI; scene.add(arrow);

    // ---------- arcing water stream: tube along a bezier from nozzle to the ring ----------
    const jet = new THREE.Mesh(new THREE.BufferGeometry(),
      new THREE.MeshStandardMaterial({ color: 0xa8e4ff, transparent: true, opacity: .7, roughness: .15, emissive: 0x1a3a55 }));
    jet.visible = false; jet.frustumCulled = false; scene.add(jet);
    const jA = new THREE.Vector3(), jB = new THREE.Vector3(), jC = new THREE.Vector3();
    const drawJet = () => {
      nozzle.getWorldPosition(jA);
      jB.set(ring.position.x, ring.position.y + .12, ring.position.z);
      jC.lerpVectors(jA, jB, .5); jC.y += 1.4;                      // arc high in the middle
      const curve = new THREE.QuadraticBezierCurve3(jA.clone(), jC.clone(), jB.clone());
      jet.geometry.dispose();
      jet.geometry = new THREE.TubeGeometry(curve, 12, .13 + Math.sin(api.time * 22) * .025, 6);
      jet.visible = true;
    };

    // ---------- splash droplets at the stream end (reused pool) ----------
    const dropGeo = new THREE.SphereGeometry(.16, 8, 6);
    const dropMat = S(0x44aaff, { emissive: 0x113366 });
    const drops = [];
    for (let i = 0; i < 12; i++) {
      const d = new THREE.Mesh(dropGeo, dropMat); d.visible = false; scene.add(d);
      drops.push({ m: d, v: new THREE.Vector3(), alive: false });
    }
    let dropCount = 0;
    const spawnDrop = () => {
      const d = drops.find(x => !x.alive); if (!d) return;
      d.alive = true; d.m.visible = true;
      d.m.position.set(ring.position.x + rand(-.7, .7), ring.position.y + rand(.05, .4), ring.position.z + rand(-.7, .7));
      d.v.set(rand(-1.4, 1.4), rand(1.5, 3.2), rand(-1.4, 1.4));
      d.ty = surfaceY(d.m.position.x, d.m.position.z);   // splash on roof or ground
    };

    // ---------- puddle rings on roofs (fade after splashes) ----------
    const puddleGeo = new THREE.TorusGeometry(.45, .07, 6, 20);
    const puddles = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(puddleGeo, new THREE.MeshBasicMaterial({ color: 0x88ddff, transparent: true, opacity: 0 }));
      m.rotation.x = Math.PI / 2; m.visible = false; scene.add(m);
      puddles.push({ m, t: 0, alive: false });
    }
    const spawnPuddle = (x, y, z) => {
      const p = puddles.find(p => !p.alive); if (!p) return;
      p.alive = true; p.t = 0; p.m.visible = true;
      p.m.position.set(x, y + .03, z);
      p.m.scale.setScalar(1);
      p.m.material.opacity = .7;
    };

    // duck instance helpers (used by the bobbing code below)
    const dm = new THREE.Object3D(), bd = new THREE.Object3D(), hd = new THREE.Object3D(), bk = new THREE.Object3D(), tm = new THREE.Matrix4();

    // ---------- state ----------
    const vel = new THREE.Vector3();
    let won = false, celebrate = 0, fwT = 0;
    const tmp = new THREE.Vector3();
    const TANK_MAX = 5, TANK_USE = TANK_MAX / 4;         // ~4 s of spraying
    let tank = level.tank ? TANK_MAX : Infinity;
    let glugT = 0, hudDrops = TANK_MAX;
    let perfects = 0;                                       // fires put out with steady aim
    const ringBase = new THREE.Color(0x66ccff), ringBright = new THREE.Color(0xeaffff);

    function updateHud() {
      const left = fires.filter(f => !f.out).length;
      let hud = left ? '🔥'.repeat(left) : '🎉';
      if (level.tank) {
        const d = Math.ceil(tank);
        if (d > 0) hud += ' ' + '💧'.repeat(d);
      }
      api.setHud(hud);
    }
    updateHud();

    // distance from a point to a segment (XZ plane) — for the crane arm
    const segDist = (px, pz, ax, az, bx, bz) => {
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
    };

    return {
      update(dt, input) {
        // --- movement: gentle easing, smooth turn, tilt ---
        const target = tmp.set(input.x * SPEED, 0, -input.y * SPEED);
        vel.lerp(target, 1 - Math.pow(.02, dt));           // smooth accel/decel
        copter.position.addScaledVector(vel, dt);
        copter.position.y = FLY_H + Math.sin(api.time * 2.2) * .15;
        // soft clamp to city bounds
        for (const ax of ['x', 'z']) {
          if (Math.abs(copter.position[ax]) > BOUND) {
            copter.position[ax] = THREE.MathUtils.clamp(copter.position[ax], -BOUND, BOUND);
            vel[ax] *= .2;
          }
        }
        if (vel.lengthSq() > .5) {
          const want = Math.atan2(vel.x, vel.z);
          let d = want - copter.rotation.y;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          copter.rotation.y += d * Math.min(1, 5 * dt);
        }
        copter.rotation.z = THREE.MathUtils.lerp(copter.rotation.z, -vel.x * .02, 6 * dt);
        copter.rotation.x = THREE.MathUtils.lerp(copter.rotation.x, vel.z * .02, 6 * dt);
        // barrel roll from a tap
        if (rollT > 0) {
          rollT = Math.max(0, rollT - dt);
          const p = 1 - rollT / ROLL_DUR;
          rollG.rotation.z = p * Math.PI * 2;
          if (rollT === 0) rollG.rotation.z = 0;
        }
        rotorG.rotation.y += dt * 26;
        tailRotor.rotation.x += dt * 40;
        pilot.update(dt);
        town.update(dt, api.time);

        // ring follows the copter, sitting on rooftop or ground
        ring.position.x = copter.position.x; ring.position.z = copter.position.z;
        ring.position.y = THREE.MathUtils.lerp(ring.position.y, surfaceY(ring.position.x, ring.position.z), 8 * dt);
        const pulse = 1 + Math.sin(api.time * 5) * .03;
        ring.scale.set(pulse, pulse, 1);

        // --- water tank: spray usage + refill over a lake ---
        let overLake = false;
        if (lakes.length && level.tank && tank < TANK_MAX) {
          for (const lk of lakes) {
            const ld = Math.hypot(copter.position.x - lk.x, copter.position.z - lk.z);
            if (ld < 3) {
              overLake = true;
              tank = Math.min(TANK_MAX, tank + dt * TANK_MAX);   // full refill in ~1 s
              glugT += dt;
              if (glugT > .2) { glugT = 0; api.sfx('pick'); }
            }
          }
        }
        const hudWater = Math.ceil(tank);
        if (level.tank && hudWater !== hudDrops) { hudDrops = hudWater; updateHud(); }
        // ring turns bright over a lake
        ring.material.color.lerp(overLake ? ringBright : ringBase, Math.min(1, 10 * dt));
        // ducks bob on the water (instanced)
        duckList.forEach((d, di) => {
          dm.position.set(d.x, .25 + Math.sin(api.time * 2.5 + d.seed) * .07, d.z);
          dm.rotation.set(0, d.yaw, Math.sin(api.time * 2 + d.seed) * .1);
          dm.scale.setScalar(1); dm.updateMatrix();
          bd.position.set(0, 0, 0); bd.rotation.set(0, 0, 0); bd.scale.set(1, .85, 1.2); bd.updateMatrix();
          tm.multiplyMatrices(dm.matrix, bd.matrix); duckBodyIM.setMatrixAt(di, tm);
          hd.position.set(0, .35, .22); hd.rotation.set(0, 0, 0); hd.scale.setScalar(1); hd.updateMatrix();
          tm.multiplyMatrices(dm.matrix, hd.matrix); duckHeadIM.setMatrixAt(di, tm);
          bk.position.set(0, .33, .42); bk.rotation.set(Math.PI / 2, 0, 0); bk.scale.setScalar(1); bk.updateMatrix();
          tm.multiplyMatrices(dm.matrix, bk.matrix); duckBeakIM.setMatrixAt(di, tm);
        });
        duckBodyIM.instanceMatrix.needsUpdate = duckHeadIM.instanceMatrix.needsUpdate = duckBeakIM.instanceMatrix.needsUpdate = true;

        // --- arrow above the nearest burning fire (or over a lake when tank is empty) ---
        const lit = fires.filter(f => !f.out);
        const tankEmpty = level.tank && tank <= 0;
        if (tankEmpty && lakes.length) {
          let best = lakes[0], bd = Infinity;
          for (const lk of lakes) {
            const d = (lk.x - copter.position.x) ** 2 + (lk.z - copter.position.z) ** 2;
            if (d < bd) { bd = d; best = lk; }
          }
          arrow.visible = true;
          arrow.position.set(best.x, 4.5 + Math.sin(api.time * 4) * .5, best.z);
          arrow.rotation.y += dt * 3;
        } else if (lit.length) {
          let best = lit[0], bd = Infinity;
          for (const f of lit) {
            const d = (f.x - copter.position.x) ** 2 + (f.z - copter.position.z) ** 2;
            if (d < bd) { bd = d; best = f; }
          }
          arrow.visible = true;
          arrow.position.set(best.x, best.b.h + 5.2 + Math.sin(api.time * 4) * .4, best.z);   // floats high above the fire
          arrow.rotation.y += dt * 3;
        } else arrow.visible = false;

        // --- spraying water ---
        const spraying = input.action && (!level.tank || tank > 0);
        if (level.tank && spraying) tank = Math.max(0, tank - dt * TANK_USE);
        if (spraying) { spawnDrop(); drawJet(); } else jet.visible = false;
        for (const d of drops) {
          if (!d.alive) continue;
          d.v.y -= 14 * dt;
          d.m.position.addScaledVector(d.v, dt);
          if (d.m.position.y < d.ty + .1) {
            d.alive = false; d.m.visible = false;
            const sx = d.m.position.x, sz = d.m.position.z;
            if (++dropCount % 6 === 0) api.burst(d.m.position, [0xffffff, 0xbfefff], 3);   // tiny splash
            if (d.ty > .06) spawnPuddle(sx, d.ty, sz);                                     // puddle ring on the roof
            // spray a cat → it jumps and meows (funny, no penalty)
            for (const cat of cats) {
              if (cat.cool <= 0 && cat.jumpY === 0 &&
                Math.abs(sx - cat.g.position.x) < 1.4 && Math.abs(sz - cat.g.position.z) < 1.4) {
                cat.vy = 4.5; cat.cool = 1.6;
                blip(850, 480, .25, 'triangle', .16);            // meow slide
                blip(600, 900, .12, 'triangle', .1, .22);
              }
            }
          }
        }
        for (const p of puddles) {
          if (!p.alive) continue;
          p.t += dt;
          p.m.material.opacity = Math.max(0, .7 * (1 - p.t / .9));
          p.m.scale.setScalar(1 + p.t * .8);
          if (p.t > .9) { p.alive = false; p.m.visible = false; }
        }

        // --- fires ---
        let left = 0;
        for (const f of fires) {
          f.t += dt;
          if (f.out) {
            // white smoke floats away, shrinking
            f.fade += dt;
            const s = Math.max(0, 1.4 * (1 - f.fade / 2.2));
            for (let k = 0; k < SMOKE_PER; k++) {
              const i = f.puffIdx[k];
              smoke.getMatrixAt(i, m4);
              const p = new THREE.Vector3().setFromMatrixPosition(m4);
              p.y += dt * 1.5;
              dummy.position.copy(p); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(s);
              dummy.updateMatrix(); smoke.setMatrixAt(i, dummy.matrix);
              if (f.fade > 2.2) smoke.setMatrixAt(i, zeroM);
            }
            continue;
          }
          left++;
          f.age += dt;
          // level 6: fires left burning grow a little bigger after 20 s (never spread)
          f.grow = level.grow ? 1 + Math.min(.6, Math.max(0, f.age - 20) * .025) : 1;
          // flicker + growth, via instance matrices (teardrops stretch and sway)
          for (const s of f.slots) {
            const sc = Math.max(.06, f.health) * s.base * f.grow * (1 + Math.sin(f.t * 12 + s.seed) * .14);
            const sy = sc * (1 + Math.sin(f.t * 17 + s.seed * 2) * .2);
            dummy.position.set(f.x + s.x, f.y, f.z + s.z);
            dummy.rotation.set(0, 0, Math.sin(f.t * 9 + s.seed) * .12);
            dummy.scale.set(sc, sy, sc);
            dummy.updateMatrix();
            s.mesh.setMatrixAt(s.idx, dummy.matrix);
          }
          // smoke: soft grey puffs rising, growing, shrinking away, in a loop
          for (let k = 0; k < SMOKE_PER; k++) {
            const ph = (f.t * .4 + k / SMOKE_PER) % 1;
            const sc = (.55 + ph * 1.5) * (ph < .75 ? 1 : (1 - ph) * 4);
            dummy.position.set(f.x + Math.sin(f.t * 1.5 + k * 2.4) * .35, f.y + 2.1 + ph * 2.6, f.z + Math.cos(f.t * 1.2 + k * 1.7) * .35);
            dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(sc * f.grow);
            dummy.updateMatrix();
            smoke.setMatrixAt(f.puffIdx[k], dummy.matrix);
          }
          // damage under the ring — but 2× faster + gold sparkles while the fire sits in the
          // bright inner circle: keeping the copter steady over the fire is the skill
          const fdx = f.x - copter.position.x, fdz = f.z - copter.position.z;
          const fd2 = fdx * fdx + fdz * fdz;
          if (spraying && fd2 < RING_R * RING_R) {
            const inner = fd2 < INNER_R * INNER_R;
            const dmg = dt * (inner ? 2 : 1) / (FIRE_TIME * f.grow);
            f.health -= dmg;
            if (inner) {
              f.dmgIn += dmg;
              f.sparkT -= dt;
              if (f.sparkT <= 0) {
                f.sparkT = .3;
                api.burst(new THREE.Vector3(f.x, f.y + 1, f.z), [0xffd700, 0xfff6b0], 5);
                blip(1100 + srnd() * 400, 1900, .1, 'sine', .05);   // little rising chime
              }
            } else f.dmgOut += dmg;
            if (f.health <= 0) {
              f.out = true;
              if (f.dmgIn > f.dmgOut) {
                perfects++;
                api.burst(new THREE.Vector3(f.x, f.y + 1.2, f.z), [0xffd700, 0xfff3a0, 0xffffff], 34);
                api.sfx('star');
                api.melody([880, 1175, 1568], .08);        // PERFECT splash chime
              } else {
                api.burst(new THREE.Vector3(f.x, f.y + 1.2, f.z), [0x66ccff, 0xffffff], 26);
                api.sfx('splash');
              }
              pilot.cheer();                                   // the pilot cheers!
              for (let k = 0; k < SMOKE_PER; k++) smoke.setColorAt(f.puffIdx[k], whiteC);
              smoke.instanceColor.needsUpdate = true;
              for (const s of f.slots) s.mesh.setMatrixAt(s.idx, zeroM);
              f.b.bounce = 1;
              spawnResidents(f);                     // happy residents pop up on the roof!
              updateHud();
            }
          }
        }
        flameOuter.instanceMatrix.needsUpdate = flameInner.instanceMatrix.needsUpdate = smoke.instanceMatrix.needsUpdate = true;

        // residents bob + wave their little hands
        if (residents.length) {
          residents.forEach((r, i) => {
            r.t += dt;
            const pop = Math.min(1, r.t * 3);
            const y = r.y0 + pop * .25 + (r.t > .35 ? Math.abs(Math.sin(api.time * 6 + r.ph)) * .18 : 0);
            const s = .3 + pop * .7;
            dummy.rotation.set(0, 0, 0);
            dummy.position.set(r.x, y, r.z); dummy.scale.setScalar(s);
            dummy.updateMatrix(); resMesh.setMatrixAt(i, dummy.matrix);
            for (let k = 0; k < 2; k++) {
              const side = k ? 1 : -1;
              dummy.position.set(r.x + side * .34, y + .1 + Math.sin(api.time * 9 + r.ph + k * Math.PI) * .14, r.z);
              dummy.scale.setScalar(pop);
              dummy.updateMatrix(); handMesh.setMatrixAt(i * 2 + k, dummy.matrix);
            }
          });
          resMesh.instanceMatrix.needsUpdate = handMesh.instanceMatrix.needsUpdate = true;
        }

        // cats: idle tail sway, jump physics after a spray
        for (const cat of cats) {
          cat.cool = Math.max(0, cat.cool - dt);
          if (cat.jumpY > 0 || cat.vy > 0) {
            cat.vy -= 12 * dt;
            cat.jumpY += cat.vy * dt;
            if (cat.jumpY <= 0) { cat.jumpY = 0; cat.vy = 0; }
            cat.g.rotation.x = cat.jumpY * .6;             // happy little flip
          }
          cat.g.position.y = cat.y0 + cat.jumpY + Math.sin(api.time * 3 + cat.ph) * .02;
          cat.tail.rotation.z = Math.sin(api.time * 4 + cat.ph) * .3;
        }

        // hidden duck easter egg: fly over it → squeak + rainbow for 3 s
        if (eggDuck && !eggDuck.found &&
          Math.hypot(copter.position.x - eggDuck.x, copter.position.z - eggDuck.z) < 2.2) {
          eggDuck.found = true;
          rainbowT = 3; rainbow.visible = true;
          blip(1200, 1900, .09, 'square', .09);
          blip(1900, 1300, .1, 'square', .09, .1);
          api.melody([523, 587, 659, 784, 880, 1047, 880, 1047], .1);
          api.burst(new THREE.Vector3(eggDuck.x, eggDuck.g.position.y + 1, eggDuck.z), RAINBOW, 20);
        }
        if (rainbowT > 0) {
          rainbowT -= dt;
          rainbow.position.y = .5 + Math.sin(api.time) * .3;
          if (rainbowT <= 0) rainbow.visible = false;
        }
        if (eggDuck) eggDuck.g.rotation.y += dt * .5;

        // building happy bounce (squash the instanced body + roof)
        let bounceDirty = false;
        for (const b of buildings) {
          if (b && b.bounce > 0) {
            b.bounce = Math.max(0, b.bounce - dt * 1.4);
            const s = 1 + Math.sin(b.bounce * Math.PI * 3) * .18 * b.bounce;
            const w = 1 + (1 - s) * .5;
            ob.rotation.set(0, 0, 0);
            ob.position.set(b.x, b.h * s / 2, b.z); ob.scale.set(b.w * w, b.h * s, b.d * w); ob.updateMatrix();
            bodyIM.setMatrixAt(b.idx, ob.matrix); b.bodyM.copy(ob.matrix);
            if (b.hasRoof) {
              ob.position.set(b.x, b.ry * s, b.z); ob.scale.set(b.rsx, b.rsy * s, b.rsz); ob.updateMatrix();
              roofIM.setMatrixAt(b.idx, ob.matrix); b.roofM.copy(ob.matrix);
            }
            bounceDirty = true;
          }
        }
        if (bounceDirty) bodyIM.instanceMatrix.needsUpdate = roofIM.instanceMatrix.needsUpdate = true;

        // --- birds ---
        updateBirds(dt, api.time, copter.position, () => api.hit(), p => api.burst(p, [0xffffff, 0xffcccc]));

        // --- crane: slow swing, bump if you touch the arm ---
        if (crane) {
          crane.pivot.rotation.y = Math.sin(api.time * .35 + crane.ph) * 2.2;
          const th = crane.pivot.rotation.y, ca = Math.cos(th), sa = Math.sin(th);
          // arm runs from -2.4 to +5.8 along local x, at copter height
          const ax = crane.px + ca * -2.4, az = crane.pz - sa * -2.4;
          const bx = crane.px + ca * 5.8, bz = crane.pz - sa * 5.8;
          if (segDist(copter.position.x, copter.position.z, ax, az, bx, bz) < 1.5 && api.hit()) {
            api.burst(copter.position, [0xffcc00, 0xffffff]);
          }
        }

        // --- balloons: drift, bump → boing + bounce away ---
        for (const bl of balloons) {
          bl.cool = Math.max(0, bl.cool - dt);
          bl.x += bl.vx * dt; bl.z += bl.vz * dt;
          if (Math.abs(bl.x) > BOUND - 2) { bl.vx *= -1; bl.x = THREE.MathUtils.clamp(bl.x, -BOUND + 2, BOUND - 2); }
          if (Math.abs(bl.z) > BOUND - 2) { bl.vz *= -1; bl.z = THREE.MathUtils.clamp(bl.z, -BOUND + 2, BOUND - 2); }
          bl.g.position.set(bl.x, bl.y0 + Math.sin(api.time * .8 + bl.ph) * .5, bl.z);
          bl.g.rotation.y += dt * .3;
          const dx = bl.x - copter.position.x, dz = bl.z - copter.position.z;
          if (bl.cool <= 0 && Math.hypot(dx, dz) < 2.4 && Math.abs(bl.g.position.y - copter.position.y) < 2.6 && api.hit()) {
            api.sfx('boing');
            api.burst(copter.position, [RAINBOW[0], 0xffffff], 12);
            const len = Math.hypot(dx, dz) || 1;
            bl.vx = dx / len * 2.2; bl.vz = dz / len * 2.2;   // bounce away
            bl.cool = 1.2;
          }
        }

        // toy cars cruise along the roads (decoration only)
        updateCars(dt);

        // --- level 10 finale: fireworks in the sky for 2 s, then win ---
        if (celebrate > 0) {
          celebrate -= dt; fwT -= dt;
          if (fwT <= 0) {
            fwT = .22;
            api.burst(new THREE.Vector3(rand(-14, 14), rand(10, 16), rand(-14, 4)), pick(RAINBOW), 20);
            api.sfx('whoosh');
          }
          if (celebrate <= 0) api.win();
        }

        updateGhosting(copter.position, api.camera, bodyIM, roofIM);
        api.follow(copter, new THREE.Vector3(0, 20, 13), .06);
        if (!lit.length && fires.length && !won) {
          won = true;
          // steady-aim rating: 3★ if most fires were put out PERFECTLY with few bumps
          const pRatio = NF ? perfects / NF : 0, bumps = api.hits;
          api.setStars(pRatio >= .6 && bumps <= 1 ? 3 : (pRatio >= .3 || bumps <= 3) ? 2 : 1);
          if (levelIndex === levels.length - 1) { celebrate = 2; fwT = 0; }
          else setTimeout(() => api.win(), 400);
        }
      },

      autoplay() {
        const cx = copter.position.x, cz = copter.position.z;
        const lit = fires.filter(f => !f.out);
        if (!lit.length) return { x: 0, y: 0, action: false };
        const steer = (tx, tz) => {
          const dx = tx - cx, dz = tz - cz, len = Math.hypot(dx, dz);
          if (len < .04) return { x: 0, y: 0 };
          const s = Math.min(1, len / 1.4);          // ease in slowly for a precise hover
          return { x: dx / len * s, y: -dz / len * s };
        };
        // tank empty (or nearly) → refill at the nearest lake first
        if (level.tank && tank <= 0 && lakes.length) {
          let best = lakes[0], bd = Infinity;
          for (const lk of lakes) {
            const d = (lk.x - cx) ** 2 + (lk.z - cz) ** 2;
            if (d < bd) { bd = d; best = lk; }
          }
          const len = Math.hypot(best.x - cx, best.z - cz);
          return len < .4 ? { x: 0, y: 0, action: false } : { ...steer(best.x, best.z), action: false };
        }
        let best = lit[0], bd = Infinity;
        for (const f of lit) {
          const d = (f.x - cx) ** 2 + (f.z - cz) ** 2;
          if (d < bd) { bd = d; best = f; }
        }
        const len = Math.hypot(best.x - cx, best.z - cz);
        const action = len < .9;                 // spray while inside the ring, aim for the inner circle
        return len < .08 ? { x: 0, y: 0, action } : { ...steer(best.x, best.z), action };
      },
    };
  },
});