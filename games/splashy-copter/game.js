import { startGame, THREE } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { makeCopter } from './copter.js';
import { buildTown } from './town.js';
import { buildHouseDetails } from './houses.js';
import { makeBuildingGhosts } from './ghosts.js';
import { makeCars, makeBirds } from './streets.js';
import { buildRooftopDetails } from './rooftops.js';
import { buildFinale, stopFinaleMusic } from './finale.js';
import { makeChibi } from '../../shared/toys.js';
import { startMusic } from '../../shared/music.js';

// one background-music instance for the whole game; stopped when a level is rebuilt
let music = null;

// Splashy Copter: fly a cute round red helicopter over a toy city and put out rooftop fires.
// Grid: 7x7 blocks, pitch 8 (5-wide buildings, 3-wide roads). Copter flies at y = 8.
// Fires come in WAVES: a fresh group lights up when the previous one is out, so every
// level is a real 1–2 minute tour across the districts of the bigger town.

const N = 7, PITCH = 8, HALF = (N - 1) * PITCH / 2;          // city half-size 24
const BOUND = HALF + PITCH / 2 - 1;                           // soft clamp for the copter
const FLY_H = 8, SPEED = 9, RING_R = 2.5, FIRE_TIME = 1.5;

// waves of fire cells [col,row] on the 7x7 grid — spread across the districts
// (4–7 waves of 2–4 fires so a calm child gets a full 60–120 s tour; pars set from bot time × 1.2)
const levels = [
  { par: 70, waves: [[[3, 4], [4, 4], [3, 3]], [[6, 6], [5, 6], [6, 5]], [[6, 0], [5, 0], [6, 1]], [[0, 0], [0, 1], [1, 0]], [[0, 6], [1, 6], [0, 5]], [[6, 3], [6, 4], [5, 3]], [[3, 1], [3, 2], [2, 1]]], birds: 0 },
  { par: 93, waves: [[[0, 0], [6, 0], [3, 3]], [[6, 6], [0, 6], [3, 0]], [[6, 3], [0, 3], [1, 1]], [[3, 6], [2, 2], [5, 5]], [[1, 4], [5, 1], [4, 5]], [[1, 2], [5, 4], [2, 5]]], birds: 0 },
  { par: 91, waves: [[[2, 2], [3, 2], [3, 3]], [[5, 5], [6, 5], [5, 4]], [[0, 4], [0, 5], [1, 5]], [[0, 0], [1, 0], [1, 1]]], birds: 0, tank: true },
  { par: 100, waves: [[[2, 0], [3, 0], [4, 0]], [[6, 2], [6, 3], [5, 3]], [[4, 6], [3, 6], [2, 6]], [[0, 3], [0, 2], [1, 3]], [[4, 4], [5, 4], [4, 3]]], birds: 2, tank: true },
  { par: 95, waves: [[[0, 0], [1, 0], [0, 1]], [[6, 0], [5, 0], [6, 1]], [[6, 6], [5, 6], [6, 5]], [[0, 6], [1, 6], [0, 5]], [[3, 3], [2, 3], [3, 4]]], birds: 4, tank: true },
  { par: 107, waves: [[[0, 2], [0, 3], [1, 2], [1, 3]], [[6, 2], [6, 3], [5, 2], [5, 3]], [[2, 6], [3, 6], [2, 5], [3, 5]], [[2, 0], [3, 0], [4, 0], [4, 1]]], birds: 4, tank: true, grow: true },
  { par: 100, waves: [[[3, 0], [2, 0], [4, 0]], [[6, 3], [6, 4], [5, 4]], [[3, 6], [4, 6], [2, 6]], [[0, 2], [0, 3], [1, 2]], [[4, 3], [3, 3], [4, 4]]], birds: 3, tank: true, crane: true },
  { par: 87, waves: [[[1, 1], [2, 1], [1, 2]], [[5, 1], [5, 0], [6, 1]], [[5, 5], [6, 5], [5, 6]], [[1, 5], [0, 5], [1, 6]], [[3, 3], [3, 4], [4, 3]]], birds: 5, tank: true, lakes: 2 },
  { par: 118, waves: [[[0, 1], [0, 2], [1, 1]], [[6, 1], [6, 0], [5, 1]], [[6, 5], [6, 6], [5, 6]], [[0, 5], [0, 6], [1, 6]], [[2, 3], [3, 3], [3, 2]]], birds: 3, tank: true, balloons: 3 },
  { par: 139, waves: [[[3, 3], [2, 2], [4, 3]], [[6, 0], [5, 0], [6, 1]], [[0, 6], [0, 5], [1, 6]], [[6, 6], [5, 6], [6, 5]], [[1, 1], [2, 1], [1, 2]], [[0, 3], [0, 4], [1, 4]]], birds: 5, tank: true, balloons: 2, evening: true },
  // finale levels live in finale.js (harbor town + snowy mountain village)
  { par: 128, theme: 'harbor', birds: 4, grow: true },
  { par: 105, theme: 'snow', grow: true },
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
// merge torus arcs into one vertex-colored geometry, so a rainbow is a single draw call
const mergeArcs = (THREE, arcs) => {
  let vc = 0, ic = 0;
  for (const a of arcs) { vc += a.geo.attributes.position.count; ic += a.geo.index.count; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3);
  const idx = new Uint16Array(ic);
  const c = new THREE.Color(), v = new THREE.Vector3();
  let vo = 0, io = 0;
  for (const a of arcs) {
    const p = a.geo.attributes.position, nn = a.geo.attributes.normal;
    c.setHex(a.color);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      pos[(vo + i) * 3] = v.x; pos[(vo + i) * 3 + 1] = v.y; pos[(vo + i) * 3 + 2] = v.z;
      nor[(vo + i) * 3] = nn.getX(i); nor[(vo + i) * 3 + 1] = nn.getY(i); nor[(vo + i) * 3 + 2] = nn.getZ(i);
      col[(vo + i) * 3] = c.r; col[(vo + i) * 3 + 1] = c.g; col[(vo + i) * 3 + 2] = c.b;
    }
    const ai = a.geo.index;
    for (let i = 0; i < ai.count; i++) idx[io + i] = ai.getX(i) + vo;
    vo += p.count; io += ai.count;
    a.geo.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
};

startGame({
  id: 'splashy-copter', title: 'Splashy Copter', icon: '🚁', action: '💧', levels,
  build(api, level, levelIndex) {
    if (music) { music.stop(); music = null; }        // never leave an old level's music running
    stopFinaleMusic();
    if (level.theme === 'harbor' || level.theme === 'snow') return buildFinale(api, level, levelIndex);
    const { scene } = api;
    // gentle background music: starts on the first tap/keys during play
    const mood = level.evening ? 'cozy' : 'happy';
    const startBg = () => {
      if (!music && api.playing && api.audio) music = startMusic(api.audio, { mood });
    };
    const S = (c, opts = {}) => new THREE.MeshStandardMaterial({ color: c, ...opts });
    // little synthesized slides/glides (the engine's api.audio, null until first tap)
    const blip = (f0, f1, dur, type = 'sine', vol = .12, when = 0) => {
      const ac = api.audio; if (!ac) return;
      const t0 = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
      g.gain.setValueAtTime(Math.min(vol, .1), t0);   // never louder than the background music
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
    const fireAt = (c, r) => level.waves.some(w => w.some(([fc, fr]) => fc === c && fr === r));
    // lakes (tank levels): the cells FARTHEST from the fires — refilling is a real trip
    const allCells = [];
    for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) if (!fireAt(c, r)) allCells.push([c, r]);
    const nLakes = level.lakes ?? (level.tank ? 1 : 0);
    const fc = level.waves.flat().reduce((s, [a, b]) => [s[0] + a / level.waves.flat().length, s[1] + b / level.waves.flat().length], [0, 0]);
    const lakeCells = allCells.slice()
      .sort((a, b) => Math.hypot(b[0] - fc[0], b[1] - fc[1]) - Math.hypot(a[0] - fc[0], a[1] - fc[1]))
      .slice(0, nLakes);
    // a few garden gaps in the town so blocks don't feel packed
    const openCells = [];
    for (let c = 0; c < N; c++) for (let r = 0; r < N; r++)
      if (!fireAt(c, r) && !lakeCells.some(([lc, lr]) => lc === c && lr === r)) openCells.push([c, r]);
    const gardenCells = shuffle(openCells).slice(0, 6);

    const buildings = [];                    // null on lake/garden cells
    const roofSpots = [];                    // flat non-fire roofs, for rooftop dressing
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
      if (type === 'flat' && !fireAt(c, r)) roofSpots.push({ x, z, w, d, h, c, r });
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
      const isGarden = !buildings[c * N + r];           // gardens + lakes get grass
      ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
      ob.position.set(px, .02, pz); ob.updateMatrix(); padIM.setMatrixAt(pi, ob.matrix);
      padIM.setColorAt(pi, tmpC.setHex(isGarden ? 0x74c655 : 0xe9dcc2)); pi++;
    }
    padIM.instanceColor.needsUpdate = true;
    scene.add(padIM);
    // buildings between the camera and the copter turn see-through (see ghosts.js)
    const updateGhosting = makeBuildingGhosts(THREE, { scene, bodyGeo, roofGeo, bCount, buildings, S });
    buildHouseDetails(THREE, scene, level, { wins, fboxes, awns, doors, tanks, ants, parapets, chimneys });
    buildRooftopDetails(THREE, scene, roofSpots, { rand, pick });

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

    // ---------- lakes with ducks (duck parts instanced to keep draw calls low) ----------
    const lakes = [];
    const duckList = [];                        // { x, z, yaw, seed }
    const duckBodyIM = new THREE.InstancedMesh(duckBodyGeo, duckMat, (lakeCells.length + 1) * 3);
    const duckHeadIM = new THREE.InstancedMesh(duckHeadGeo, duckMat, (lakeCells.length + 1) * 3);
    const duckBeakIM = new THREE.InstancedMesh(beakGeo, beakMat, (lakeCells.length + 1) * 3);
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
    // fires come in waves — the group after the first stays dormant (hidden) until the
    // previous wave is out. Only fires on cells that really have a building count.
    const waveCells = [];
    level.waves.forEach((w, wi) => w.forEach(([c, r]) => {
      if (r >= 0 && r < N && c >= 0 && c < N && buildings[c * N + r]) waveCells.push({ c, r, wave: wi });
    }));
    const NF = waveCells.length;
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
    for (const im of [flameOuter, flameInner, smoke])
      for (let i = 0; i < im.count; i++) im.setMatrixAt(i, zeroM);   // dormant fires stay hidden
    let waveIdx = 0;                                                  // the wave that is burning now
    const fires = waveCells.map(({ c, r, wave }, i) => {
      const b = buildings[c * N + r];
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
        wave, dormant: wave > 0, puffIdx: [i * SMOKE_PER, i * SMOKE_PER + 1, i * SMOKE_PER + 2, i * SMOKE_PER + 3],
        fade: 0, dmgIn: 0, dmgOut: 0, sparkT: 0,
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
    // first few rescued residents are real chibi characters who wave at the copter
    // (capped at 3 for the draw-call budget); the rest are the simple instanced folk
    const CHIBI_LOOKS = [
      { shirt: 0xff7aa2, pants: 0x5aa9ff, hat: 0xffd23f, hair: 0x6b3e26 },
      { skin: 0xf2b98d, shirt: 0x82b3ff, pants: 0x66bb6a, hat: null, hair: 0x2a2a30 },
      { skin: 0xffe0c0, shirt: 0xa5d6a7, pants: 0xff8a65, hat: 0xffffff, hair: 0xb9824a },
    ];
    const residents = [];
    let instRes = 0, chibiN = 0;
    const spawnResidents = f => {
      if (chibiN < 3) {
        const kid = makeChibi(pick(CHIBI_LOOKS));
        kid.object.traverse(o => { o.castShadow = false; });   // no shadow pass → half the draw calls
        kid.object.scale.setScalar(.001);
        kid.object.position.set(f.x + rand(-1.5, 1.5), f.y + .02, f.z + rand(-1.5, 1.5));
        scene.add(kid.object);
        residents.push({
          kid, x: kid.object.position.x, z: kid.object.position.z, y0: f.y + .02,
          t: 0, ph: rand(0, 6), waveT: rand(.4, 1.2), s: .5,
        });
        chibiN++;
        return;
      }
      for (let k = 0; k < 2 && instRes < NF * 2; k++) {
        const i = instRes++;
        const r = {
          i,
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
      if (!buildings[c * N + r]) continue;
      if (fireAt(c, r)) continue;
      freeCells.push([c, r]);
    }
    const shuffled = shuffle(freeCells);
    const catCells = shuffled.slice(0, Math.min(3, shuffled.length - 1));
    const eggCell = shuffled[catCells.length];
    // ---------- cats sunbathing on a few roofs (parts instanced: 3 draw calls total) ----------
    const catBodyGeo = new THREE.SphereGeometry(.28, 10, 8);
    const catHeadGeo = new THREE.SphereGeometry(.17, 8, 6);
    const catTailGeo = new THREE.CylinderGeometry(.04, .06, .5, 6);
    const CAT_COLS = [0xffa94f, 0x9e9e9e, 0x555555, 0xffffff];
    const cats = catCells.map(([c, r], i) => {
      const b = buildings[c * N + r];
      const side = rand(-1.5, 1.5);
      const roofY = b.hasRoof ? b.h + b.roofH * .55 + .24 : b.h + .24;
      return {
        x: b.x + side, z: b.z + rand(-1.5, 1.5), y0: roofY, col: CAT_COLS[i % CAT_COLS.length],
        ry: rand(0, Math.PI * 2), jumpY: 0, vy: 0, cool: 0, ph: rand(0, 6),
      };
    });
    const catBodyIM = new THREE.InstancedMesh(catBodyGeo, S(0xffffff), cats.length);
    const catHeadIM = new THREE.InstancedMesh(catHeadGeo, S(0xffffff), cats.length);
    const catTailIM = new THREE.InstancedMesh(catTailGeo, S(0xffffff), cats.length);
    for (const im of [catBodyIM, catHeadIM, catTailIM]) {
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; scene.add(im);
      cats.forEach((cat, i) => im.setColorAt(i, tmpC.setHex(cat.col)));
    }
    const cm = new THREE.Object3D(), clm = new THREE.Object3D(), ctm = new THREE.Matrix4();
    const writeCat = (ci, cat) => {
      cm.position.set(cat.x, cat.y0 + cat.jumpY + Math.sin(api.time * 3 + cat.ph) * .02, cat.z);
      cm.rotation.set(cat.jumpY * .6, cat.ry, 0); cm.scale.setScalar(1); cm.updateMatrix();
      clm.position.set(0, 0, 0); clm.rotation.set(0, 0, 0); clm.scale.set(1, .85, 1.3); clm.updateMatrix();
      ctm.multiplyMatrices(cm.matrix, clm.matrix); catBodyIM.setMatrixAt(ci, ctm);
      clm.position.set(0, .3, .3); clm.rotation.set(0, 0, 0); clm.scale.setScalar(1); clm.updateMatrix();
      ctm.multiplyMatrices(cm.matrix, clm.matrix); catHeadIM.setMatrixAt(ci, ctm);
      clm.position.set(0, .25, -.4); clm.rotation.set(-.7, 0, Math.sin(api.time * 4 + cat.ph) * .3); clm.updateMatrix();
      ctm.multiplyMatrices(cm.matrix, clm.matrix); catTailIM.setMatrixAt(ci, ctm);
    };
    cats.forEach((cat, ci) => writeCat(ci, cat));
    catBodyIM.instanceMatrix.needsUpdate = catHeadIM.instanceMatrix.needsUpdate = catTailIM.instanceMatrix.needsUpdate = true;
    // sunbathing towels under the cats
    if (cats.length) {
      const towelIM = new THREE.InstancedMesh(new THREE.CircleGeometry(.55, 14).rotateX(-Math.PI / 2), S(0xffffff), cats.length);
      towelIM.frustumCulled = false; scene.add(towelIM);
      cats.forEach((cat, i) => {
        dummy.rotation.set(0, rand(0, 3), 0); dummy.scale.setScalar(1);
        dummy.position.set(cat.x, cat.y0 - .21, cat.z); dummy.updateMatrix();
        towelIM.setMatrixAt(i, dummy.matrix);
        towelIM.setColorAt(i, tmpC.setHex(pick([0xff8fb8, 0xffd23f, 0x82b3ff])));
      });
      towelIM.instanceColor.needsUpdate = true;
    }

    // ---------- hidden rubber duck easter egg (reuses the lake ducks' instanced meshes) ----------
    let eggDuck = null;
    if (eggCell && buildings[eggCell[0] * N + eggCell[1]]) {
      const b = buildings[eggCell[0] * N + eggCell[1]];
      const ex = b.x + rand(-1.5, 1.5), ez = b.z + rand(-1.5, 1.5);
      const ey = b.h + (b.hasRoof ? b.roofH * .5 : .2) + .12;
      duckList.push({ x: ex, z: ez, yaw: rand(0, Math.PI * 2), seed: 0, s: .6, fy: ey, spin: true });
      eggDuck = { x: ex, z: ez, y: ey, found: false };
    }
    const rainbow = new THREE.Mesh(
      mergeArcs(THREE, RAINBOW.map((color, i) => ({ geo: new THREE.TorusGeometry(24 + i * 1.5, .55, 8, 32, Math.PI), color }))),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }));
    rainbow.visible = false;
    rainbow.position.set(0, .5, 0); scene.add(rainbow);
    let rainbowT = 0;

    // a small rainbow that pops up in the spray on every PERFECT (6 thin colored arcs, 1 draw)
    const sprayRainbow = new THREE.Mesh(
      mergeArcs(THREE, RAINBOW.map((color, i) => ({ geo: new THREE.TorusGeometry(.75 + i * .13, .04, 6, 20, Math.PI), color }))),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, toneMapped: false }));
    sprayRainbow.visible = false; scene.add(sprayRainbow);
    let sprayRainbowT = 0, sprayRainbowBoost = 1;

    // ---------- toy cars cruising the streets, birds circling (see streets.js) ----------
    const updateCars = makeCars(THREE, scene, { N, PITCH, HALF, rand, S });
    const updateBirds = makeBirds(THREE, scene, level.birds || 0, { rand, S, FLY_H });

    // ---------- crane (level 7): tall yellow tower with a slowly swinging arm ----------
    let crane = null;
    if (level.crane) {
      const lines = [-20, -12, -4, 4, 12, 20];
      const px = pick(lines), pz = pick(lines);
      const yellow = S(0xffcc00);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1, 8.2, 1), yellow);
      tower.position.set(px, 4.1, pz); scene.add(tower);
      const pivot = new THREE.Group(); pivot.position.set(px, 8.3, pz); scene.add(pivot);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(7.4, .5, .5), yellow);
      arm.position.x = 2; pivot.add(arm);
      const weight = new THREE.Mesh(new THREE.BoxGeometry(1.1, .9, .9), S(0x888888));
      weight.position.x = -2.2; pivot.add(weight);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.4, 4), S(0x444444));
      cable.position.set(5, -1.3, 0); pivot.add(cable);
      crane = { px, pz, pivot, ph: rand(0, 6) };
    }

    // ---------- hot-air balloons (levels 9-10): touch → bump + boing, bounce away (instanced) ----------
    // one spare slot (the +1) stays hidden until a rare surprise might send a golden balloon in
    const balloons = [];
    const NB = level.balloons || 0;
    const envIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1.15, 14, 12), S(0xffffff), Math.max(1, NB) + 1);
    const basketIM = new THREE.InstancedMesh(new RoundedBoxGeometry(.5, .4, .5, 2, .08), S(0x8d6e63), Math.max(1, NB) + 1);
    for (const im of [envIM, basketIM]) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; scene.add(im); }
    for (let i = 0; i < envIM.count; i++) { envIM.setMatrixAt(i, ZERO); basketIM.setMatrixAt(i, ZERO); }   // spare slots stay invisible
    for (let i = 0; i < NB; i++) {
      const y0 = rand(6.5, 9);
      envIM.setColorAt(i, tmpC.setHex(RAINBOW[i % RAINBOW.length]));
      const a = rand(0, Math.PI * 2), sp = rand(.5, 1);
      balloons.push({
        i, x: rand(-BOUND + 4, BOUND - 4), z: rand(-BOUND + 4, BOUND - 4), y0,
        vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, ph: rand(0, 6), cool: 0, ry: rand(0, 6),
      });
    }
    if (envIM.instanceColor) envIM.instanceColor.needsUpdate = true; // null when the level has no balloons

    // ---------- rare surprise (about every 3rd level): a rainbow, a V-flock, or a golden balloon ----------
    // fires once, mid-level, purely decorative — never blocks winning or the autoplay bot
    const surpriseType = levelIndex % 3 === 2 ? Math.floor(srnd() * 3) : -1;
    const surpriseAt = rand(7, 14);
    let surpriseDone = false;
    // the V-flock is pre-built hidden (3 instanced meshes, 0 draw calls until it flies)
    const VF = 5, VF_DUR = 9;
    let vfT = 0, vfBody = null, vfWings = null;
    const vfStart = new THREE.Vector3();
    if (surpriseType === 1) {
      vfBody = new THREE.InstancedMesh(new THREE.SphereGeometry(.3, 8, 6), S(0x6b6b76), VF);
      vfWings = new THREE.InstancedMesh(new THREE.BoxGeometry(.95, .06, .4), S(0x8a8a96), VF * 2);
      for (const im of [vfBody, vfWings]) {
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.frustumCulled = false; im.visible = false; scene.add(im);
      }
    }
    const vd = new THREE.Object3D(), vwd = new THREE.Object3D(), vbm = new THREE.Matrix4(), vwm = new THREE.Matrix4();
    const runSurprise = () => {
      if (surpriseType === 0) {                          // a big rainbow arcs over the town
        rainbowT = 6; rainbow.visible = true;
        api.melody([523, 659, 784, 1047, 1319], .12);
        api.burst(new THREE.Vector3(0, 9, 0), RAINBOW, 24);
      } else if (surpriseType === 1) {                  // birds fly across in a friendly V
        vfT = VF_DUR; vfBody.visible = vfWings.visible = true;
        vfStart.set(srnd() < .5 ? -42 : 42, 10.5, rand(-8, 8));
        api.melody([784, 880, 1047, 880, 1319], .1);
        api.sfx('whoosh');
      } else {                                          // a surprise golden balloon drifts in
        const i = envIM.count - 1;
        const a = rand(0, Math.PI * 2);
        balloons.push({
          i, x: rand(-BOUND + 4, BOUND - 4), z: rand(-BOUND + 4, BOUND - 4), y0: rand(7, 9.5),
          vx: Math.cos(a) * .8, vz: Math.sin(a) * .8, ph: rand(0, 6), cool: 0, ry: rand(0, 6),
        });
        envIM.setColorAt(i, tmpC.setHex(0xffd700));
        envIM.instanceColor.needsUpdate = true;
        api.melody([659, 784, 988], .12);
        api.burst(new THREE.Vector3(balloons[balloons.length - 1].x, 9, balloons[balloons.length - 1].z), [0xffd700, 0xffffff], 14);
      }
    };

    // ---------- easter egg: every level 3★ → fireworks over the town on the menu ----------
    let allThree = false;
    try {
      const sv = JSON.parse(localStorage.getItem('pwa-games:splashy-copter') || '{"stars":[]}').stars;
      allThree = sv.length >= levels.length && sv.every(v => v >= 3);
    } catch (e) { /* private mode etc. — no fireworks */ }
    let menuFwT = .4;

    // ---------- copter ----------
    const L1 = levelIndex === 0;                   // level 1: extra-guided for little kids
    const { copter, rollG, rotorG, tailRotor, pilot, nozzle } = makeCopter(THREE);
    copter.position.set(0, FLY_H, 6);
    copter.scale.setScalar(1.05); scene.add(copter);
    if (fires.length) {                            // start facing the first wave so the goal is obvious
      const w0 = fires.filter(f => f.wave === 0);
      const fx = w0.reduce((s, f) => s + f.x, 0) / w0.length;
      const fz = w0.reduce((s, f) => s + f.z, 0) / w0.length;
      copter.rotation.y = Math.atan2(fx - copter.position.x, fz - copter.position.z);
    }
    // tapping the copter → barrel roll + pilot waves + a happy loop-the-loop wobble + "whee!"
    let rollT = 0, wobbleT = 0;
    const ROLL_DUR = .8, WOBBLE_DUR = 1.4;
    api.onTap(ray => {
      startBg();
      if (rollT <= 0 && ray.intersectObject(copter, true).length) {
        rollT = ROLL_DUR; wobbleT = WOBBLE_DUR;
        pilot.wave();
        blip(300, 1400, .7, 'sine', .1);
        api.sfx('whoosh');
        api.burst(copter.position.clone().add(new THREE.Vector3(0, 1.5, 0)), [0xffd700, 0xff8fb8, 0xffffff], 12);
        if (music) music.note(.9);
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
      jC.lerpVectors(jA, jB, .5); jC.y += 1.7;                      // arc high in the middle
      const curve = new THREE.QuadraticBezierCurve3(jA.clone(), jC.clone(), jB.clone());
      jet.geometry.dispose();
      jet.geometry = new THREE.TubeGeometry(curve, 12, .2 + Math.sin(api.time * 22) * .045, 6);
      jet.visible = true;
    };

    // ---------- splash droplets at the stream end (one instanced mesh, sparkly) ----------
    const dropGeo = new THREE.SphereGeometry(.16, 8, 6);
    const dropIM = new THREE.InstancedMesh(dropGeo, S(0xffffff, { emissive: 0x336699 }), 14);
    dropIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    dropIM.frustumCulled = false; scene.add(dropIM);
    const drops = [];
    for (let i = 0; i < 14; i++) {
      drops.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), alive: false, ph: i * 1.7 });
      dropIM.setColorAt(i, tmpC.setHex(i % 2 ? 0xffffff : 0x66bbff));   // sparkly white + blue
      dropIM.setMatrixAt(i, zeroM);
    }
    dropIM.instanceColor.needsUpdate = true;
    let dropCount = 0;
    const spawnDrop = () => {
      const d = drops.find(x => !x.alive); if (!d) return;
      d.alive = true;
      d.p.set(ring.position.x + rand(-.7, .7), ring.position.y + rand(.05, .4), ring.position.z + rand(-.7, .7));
      d.v.set(rand(-1.4, 1.4), rand(1.5, 3.2), rand(-1.4, 1.4));
      d.ty = surfaceY(d.p.x, d.p.z);   // splash on roof or ground
    };

    // ---------- puddle rings on roofs (one instanced mesh, rings grow + shrink away) ----------
    const puddleGeo = new THREE.TorusGeometry(.45, .07, 6, 20).rotateX(Math.PI / 2);
    const puddleIM = new THREE.InstancedMesh(puddleGeo,
      new THREE.MeshBasicMaterial({ color: 0x88ddff, transparent: true, opacity: .75 }), 5);
    puddleIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    puddleIM.frustumCulled = false; scene.add(puddleIM);
    const puddles = [];
    for (let i = 0; i < 5; i++) { puddleIM.setMatrixAt(i, zeroM); puddles.push({ x: 0, y: 0, z: 0, t: 0, alive: false }); }
    const spawnPuddle = (x, y, z) => {
      const p = puddles.find(p => !p.alive); if (!p) return;
      p.alive = true; p.t = 0; p.x = x; p.y = y; p.z = z;
    };

    // duck instance helpers (used by the bobbing code below)
    const dm = new THREE.Object3D(), bd = new THREE.Object3D(), hd = new THREE.Object3D(), bk = new THREE.Object3D(), tm = new THREE.Matrix4();

    // ---------- state ----------
    const vel = new THREE.Vector3();
    let won = false, celebrate = 0, fwT = 0;
    let fountainCool = 0;                               // re-spray cooldown for the park fountain
    // victory happy loop + the pilot waving at fires
    let loopT = 0, pilotWaveT = 2;
    const LOOP_DUR = 1.8;
    const loopStart = new THREE.Vector3(), loopDir = new THREE.Vector3(0, 0, 1);
    const honk = when => { blip(370, 370, .2, 'square', .1, when); blip(466, 466, .2, 'square', .08, when + .02); };
    // ---------- sounds: soft looping "shhh" while spraying + crackling fires when close ----------
    let noiseBuf = null, sprayNodes = null;
    const getNoise = () => {
      const ac = api.audio; if (!ac) return null;
      if (!noiseBuf) {
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      return noiseBuf;
    };
    const spraySound = on => {
      const ac = api.audio;
      if (on && !sprayNodes && ac) {
        const src = ac.createBufferSource(); src.buffer = getNoise(); src.loop = true;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .7;
        const g = ac.createGain(); g.gain.value = 0;
        src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
        sprayNodes = { g, ac };
      }
      if (!sprayNodes) return;
      sprayNodes.g.gain.setTargetAtTime(on ? .05 : 0, sprayNodes.ac.currentTime, .06);
    };
    const crackle = () => {                        // one tiny noise tick (a burning branch)
      const ac = api.audio; if (!ac) return;
      const src = ac.createBufferSource(); src.buffer = getNoise();
      src.playbackRate.value = .5 + Math.random();
      const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800;
      const g = ac.createGain(); const t0 = ac.currentTime;
      g.gain.setValueAtTime(.03 + Math.random() * .015, t0);
      g.gain.exponentialRampToValueAtTime(.001, t0 + .06);
      src.connect(f); f.connect(g); g.connect(ac.destination);
      src.start(t0, Math.random() * .5, .07);
    };
    const tmp = new THREE.Vector3();
    const TANK_MAX = 5, TANK_USE = TANK_MAX / 4;         // ~4 s of spraying
    let tank = level.tank ? TANK_MAX : Infinity;
    let glugT = 0, hudDrops = TANK_MAX;
    let perfects = 0;                                       // fires put out with steady aim
    const ringBase = new THREE.Color(0x66ccff), ringBright = new THREE.Color(0xeaffff);

    function updateHud() {
      const left = fires.filter(f => !f.out).length;
      let hud = left > 6 ? '🔥 ' + left : left ? '🔥'.repeat(left) : '🎉'; // compact count when many fires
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
        if (input.actionPressed || input.action || Math.abs(input.x) + Math.abs(input.y) > .01) startBg();
        // menu backdrop with all levels 3★: fireworks over the town!
        if (allThree && !api.playing) {
          menuFwT -= dt;
          if (menuFwT <= 0) {
            menuFwT = .7 + Math.random() * .5;
            api.burst(new THREE.Vector3(rand(-24, 24), rand(9, 16), rand(-24, 10)), pick(RAINBOW), 18);
            if (api.audio) api.sfx('whoosh');
          }
        }
        if (loopT > 0) {
          // happy victory loop: a little vertical circle, nose pitching all the way round
          loopT = Math.max(0, loopT - dt);
          const a = (1 - loopT / LOOP_DUR) * Math.PI * 2, R = 2.6;
          copter.position.x = loopStart.x + loopDir.x * Math.sin(a) * R;
          copter.position.z = loopStart.z + loopDir.z * Math.sin(a) * R;
          copter.position.y = FLY_H + (1 - Math.cos(a)) * R * .85;
          copter.rotation.x = -a;
          if (loopT === 0) copter.rotation.x = 0;
          vel.set(0, 0, 0);
        } else {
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
          copter.rotation.y += THREE.MathUtils.clamp(d * 5 * dt, -1.8 * dt, 1.8 * dt);   // gentle, capped turn rate
        }
        copter.rotation.z = THREE.MathUtils.lerp(copter.rotation.z, -vel.x * .02, 6 * dt);
        copter.rotation.x = THREE.MathUtils.lerp(copter.rotation.x, vel.z * .02, 6 * dt);
        }
        // barrel roll from a tap
        if (rollT > 0) {
          rollT = Math.max(0, rollT - dt);
          const p = 1 - rollT / ROLL_DUR;
          rollG.rotation.z = p * Math.PI * 2;
          if (rollT === 0) rollG.rotation.z = 0;
        }
        // happy tap wobble: little loop-the-loop hops and wiggles on top of normal flight (never blocks play)
        if (wobbleT > 0 && loopT <= 0) {
          wobbleT = Math.max(0, wobbleT - dt);
          const p = 1 - wobbleT / WOBBLE_DUR, w = wobbleT / WOBBLE_DUR;
          copter.position.y += Math.abs(Math.sin(p * Math.PI * 3)) * .8 * w;
          copter.rotation.x += Math.sin(p * Math.PI * 6) * .22 * w;
          copter.rotation.z += Math.sin(p * Math.PI * 5) * .18 * w;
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
          dm.position.set(d.x, d.fy ?? .25 + Math.sin(api.time * 2.5 + d.seed) * .07, d.z);
          dm.rotation.set(0, d.spin ? api.time * .5 : d.yaw, d.spin ? 0 : Math.sin(api.time * 2 + d.seed) * .1);
          dm.scale.setScalar(d.s ?? 1); dm.updateMatrix();
          bd.position.set(0, 0, 0); bd.rotation.set(0, 0, 0); bd.scale.set(1, .85, 1.2); bd.updateMatrix();
          tm.multiplyMatrices(dm.matrix, bd.matrix); duckBodyIM.setMatrixAt(di, tm);
          hd.position.set(0, .35, .22); hd.rotation.set(0, 0, 0); hd.scale.setScalar(1); hd.updateMatrix();
          tm.multiplyMatrices(dm.matrix, hd.matrix); duckHeadIM.setMatrixAt(di, tm);
          bk.position.set(0, .33, .42); bk.rotation.set(Math.PI / 2, 0, 0); bk.scale.setScalar(1); bk.updateMatrix();
          tm.multiplyMatrices(dm.matrix, bk.matrix); duckBeakIM.setMatrixAt(di, tm);
        });
        duckBodyIM.instanceMatrix.needsUpdate = duckHeadIM.instanceMatrix.needsUpdate = duckBeakIM.instanceMatrix.needsUpdate = true;

        // --- arrow above the nearest burning fire (or over a lake when tank is empty) ---
        const lit = fires.filter(f => !f.out && !f.dormant);
        // the pilot waves at a fire he's about to splash
        pilotWaveT -= dt;
        if (lit.length && pilotWaveT <= 0) {
          let nd = Infinity;
          for (const f of lit) nd = Math.min(nd, Math.hypot(f.x - copter.position.x, f.z - copter.position.z));
          if (nd < 8) { pilot.wave(); pilotWaveT = 2.4; }
        }
        const tankEmpty = level.tank && tank <= 0;
        if (tankEmpty && lakes.length) {
          let best = lakes[0], bd = Infinity;
          for (const lk of lakes) {
            const d = (lk.x - copter.position.x) ** 2 + (lk.z - copter.position.z) ** 2;
            if (d < bd) { bd = d; best = lk; }
          }
          arrow.visible = true;
          arrow.scale.setScalar(L1 ? 1.4 : 1);
          arrow.position.set(best.x, 4.5 + Math.sin(api.time * 4) * .5, best.z);
          arrow.rotation.y += dt * 3;
        } else if (lit.length) {
          let best = lit[0], bd = Infinity;
          for (const f of lit) {
            const d = (f.x - copter.position.x) ** 2 + (f.z - copter.position.z) ** 2;
            if (d < bd) { bd = d; best = f; }
          }
          arrow.visible = true;
          arrow.scale.setScalar(L1 ? 1.4 : 1);                                    // big friendly arrow on level 1
          arrow.position.set(best.x, best.b.h + 5.2 + Math.sin(api.time * (L1 ? 6 : 4)) * (L1 ? .9 : .4), best.z);   // floats high above the fire
          arrow.rotation.y += dt * 3;
        } else arrow.visible = false;
        // fires crackle softly when the copter is near
        if (lit.length && api.audio) {
          let nd2 = Infinity;
          for (const f of lit) nd2 = Math.min(nd2, (f.x - copter.position.x) ** 2 + (f.z - copter.position.z) ** 2);
          if (nd2 < 100 && Math.random() < dt * 2.5) crackle();
        }

        // --- spraying water ---
        const spraying = loopT <= 0 && input.action && (!level.tank || tank > 0);
        if (level.tank && spraying) tank = Math.max(0, tank - dt * TANK_USE);
        spraySound(spraying);
        if (spraying) { spawnDrop(); drawJet(); } else jet.visible = false;
        for (const d of drops) {
          if (!d.alive) continue;
          d.v.y -= 14 * dt;
          d.p.addScaledVector(d.v, dt);
          dummy.rotation.set(0, 0, 0);
          dummy.position.copy(d.p);
          dummy.scale.setScalar(.7 + Math.sin(api.time * 25 + d.ph) * .35);   // twinkle
          dummy.updateMatrix();
          dropIM.setMatrixAt(drops.indexOf(d), dummy.matrix);
          dropIM.instanceMatrix.needsUpdate = true;
          if (d.p.y < d.ty + .1) {
            d.alive = false;
            dropIM.setMatrixAt(drops.indexOf(d), zeroM);
            dropIM.instanceMatrix.needsUpdate = true;
            const sx = d.p.x, sz = d.p.z;
            if (++dropCount % 6 === 0) api.burst(d.p, [0xffffff, 0xbfefff], 3);   // tiny splash
            if (d.ty > .06) spawnPuddle(sx, d.ty, sz);                                     // puddle ring on the roof
            // spray a cat → it jumps and meows (funny, no penalty)
            for (const cat of cats) {
              if (cat.cool <= 0 && cat.jumpY === 0 &&
                Math.abs(sx - cat.x) < 1.4 && Math.abs(sz - cat.z) < 1.4) {
                cat.vy = 4.5; cat.cool = 1.6;
                blip(850, 480, .25, 'triangle', .1);            // meow slide
                blip(600, 900, .12, 'triangle', .1, .22);
              }
            }
            // spray the park fountain → it shoots water way up with a glug!
            fountainCool = Math.max(0, fountainCool - dt);
            if (fountainCool <= 0 && Math.hypot(sx - town.fountain.x, sz - town.fountain.z) < 6.5) {
              fountainCool = 2.5;
              town.fountainBlast();
              blip(180, 900, .5, 'sine', .1); blip(900, 240, .5, 'sine', .09, .35);
              api.sfx('splash');
              api.burst(new THREE.Vector3(town.fountain.x, 2.4, town.fountain.z), [0x9fdcff, 0xffffff, 0x66bbff], 16);
            }
            // spray a tree → it bursts into flowers!
            const ti = town.treeAt(sx, sz);
            if (ti >= 0 && town.bloomTree(ti)) {
              const [tx2, tz2] = town.treeSpots[ti];
              api.burst(new THREE.Vector3(tx2, 2.4, tz2), [0xff8fb8, 0xffd23f, 0xffffff, 0xff5566], 16);
              blip(600, 900, .12, 'triangle', .09); blip(900, 1350, .15, 'triangle', .09, .12);
              api.sfx('pop');
              if (music) music.note(1.1);
            }
          }
        }
        puddles.forEach((p, pi) => {
          if (!p.alive) return;
          p.t += dt;
          dummy.rotation.set(0, 0, 0); dummy.position.set(p.x, p.y + .03, p.z);
          dummy.scale.setScalar(p.t > .65 ? Math.max(0, (.9 - p.t) * 4) * (1 + p.t * .8) : 1 + p.t * .8);
          dummy.updateMatrix(); puddleIM.setMatrixAt(pi, dummy.matrix);
          puddleIM.instanceMatrix.needsUpdate = true;
          if (p.t > .9) { p.alive = false; puddleIM.setMatrixAt(pi, zeroM); }
        });

        // --- fires ---
        let left = 0;
        for (const f of fires) {
          f.t += dt;
          if (f.dormant) continue;                     // the next wave hasn't been lit yet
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
                const big = L1 && perfects === 1;      // first PERFECT on level 1: extra-big party!
                api.burst(new THREE.Vector3(f.x, f.y + 1.2, f.z), [0xffd700, 0xfff3a0, 0xffffff], big ? 50 : 34);
                if (big) {
                  api.burst(new THREE.Vector3(f.x, f.y + 2.6, f.z), RAINBOW, 24);
                  api.burst(new THREE.Vector3(f.x, f.y + .4, f.z), [0xffd700, 0xffffff], 20);
                  pilot.hop(); honk(0); honk(.25);
                }
                api.sfx('star');
                api.melody(big ? [659, 784, 988, 1319, 1568, 2093] : [880, 1175, 1568], .08);        // PERFECT splash chime
                if (music) { music.note(.9); setTimeout(() => music && music.note(.9), 140); }   // two quick notes in the music
                sprayRainbowT = big ? 2.6 : 1.5; sprayRainbowBoost = big ? 1.9 : 1;
                sprayRainbow.visible = true;   // rainbow in the spray!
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

        // wave progression: a fresh group of fires lights up when the current wave is out
        if (waveIdx < level.waves.length - 1 && !fires.some(f => f.wave === waveIdx && !f.out)) {
          waveIdx++;
          for (const f of fires) if (f.wave === waveIdx) f.dormant = false;
          api.sfx('whoosh');
          api.melody([523, 659, 784], .09);
          for (const f of fires) if (f.wave === waveIdx)
            api.burst(new THREE.Vector3(f.x, f.y + 1, f.z), [0xffd23a, 0xff7a1a], 8);   // little ignition pop
        }

        // residents: chibi folk wave at the copter, simple folk bounce + wave
        if (residents.length) {
          let instDirty = false;
          for (const r of residents) {
            r.t += dt;
            const pop = Math.min(1, r.t * 3);
            if (r.kid) {
              const hop = r.t > .35 ? Math.abs(Math.sin(api.time * 6 + r.ph)) * .1 : 0;
              r.kid.object.scale.setScalar(Math.max(.001, r.s * pop));
              r.kid.object.position.y = r.y0 + hop;
              r.kid.lookAt(copter.position);
              r.kid.update(dt, 0);
              r.waveT -= dt;
              if (r.waveT <= 0) {
                r.kid.wave();
                const near = copter.position.distanceToSquared(tmp.set(r.x, r.y0, r.z)) < 144;
                r.waveT = near ? rand(1.6, 3) : 6;
              }
            } else {
              const y = r.y0 + pop * .25 + (r.t > .35 ? Math.abs(Math.sin(api.time * 6 + r.ph)) * .18 : 0);
              const s = .3 + pop * .7;
              dummy.rotation.set(0, 0, 0);
              dummy.position.set(r.x, y, r.z); dummy.scale.setScalar(s);
              dummy.updateMatrix(); resMesh.setMatrixAt(r.i, dummy.matrix);
              for (let k = 0; k < 2; k++) {
                const side = k ? 1 : -1;
                dummy.position.set(r.x + side * .34, y + .1 + Math.sin(api.time * 9 + r.ph + k * Math.PI) * .14, r.z);
                dummy.scale.setScalar(pop);
                dummy.updateMatrix(); handMesh.setMatrixAt(r.i * 2 + k, dummy.matrix);
              }
              instDirty = true;
            }
          }
          if (instDirty) resMesh.instanceMatrix.needsUpdate = handMesh.instanceMatrix.needsUpdate = true;
        }

        // cats: idle tail sway + breathing bob, jump physics after a spray
        let catsDirty = false;
        cats.forEach((cat, ci) => {
          cat.cool = Math.max(0, cat.cool - dt);
          if (cat.jumpY > 0 || cat.vy > 0) {
            cat.vy -= 12 * dt;
            cat.jumpY += cat.vy * dt;
            if (cat.jumpY <= 0) { cat.jumpY = 0; cat.vy = 0; }
          }
          writeCat(ci, cat);
          catsDirty = true;
        });
        if (catsDirty) catBodyIM.instanceMatrix.needsUpdate = catHeadIM.instanceMatrix.needsUpdate = catTailIM.instanceMatrix.needsUpdate = true;

        // hidden duck easter egg: fly over it → squeak + rainbow for 3 s
        if (eggDuck && !eggDuck.found &&
          Math.hypot(copter.position.x - eggDuck.x, copter.position.z - eggDuck.z) < 2.2) {
          eggDuck.found = true;
          rainbowT = 3; rainbow.visible = true;
          blip(1200, 1900, .09, 'square', .09);
          blip(1900, 1300, .1, 'square', .09, .1);
          api.melody([523, 587, 659, 784, 880, 1047, 880, 1047], .1);
          api.burst(new THREE.Vector3(eggDuck.x, eggDuck.y + 1, eggDuck.z), RAINBOW, 20);
        }
        if (rainbowT > 0) {
          rainbowT -= dt;
          rainbow.position.y = .5 + Math.sin(api.time) * .3;
          if (rainbowT <= 0) rainbow.visible = false;
        }
        // PERFECT spray rainbow: pops up over the ring, fades after a moment
        if (sprayRainbowT > 0) {
          sprayRainbowT -= dt;
          sprayRainbow.position.set(ring.position.x, ring.position.y + .25, ring.position.z);
          sprayRainbow.rotation.y = Math.atan2(copter.position.x - ring.position.x, copter.position.z - ring.position.z);
          const k = Math.min(1, sprayRainbowT / .5);
          sprayRainbow.scale.setScalar((.85 + (1 - k) * .35) * sprayRainbowBoost);
          sprayRainbow.material.opacity = .9 * k;
          if (sprayRainbowT <= 0) sprayRainbow.visible = false;
        }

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
        let balDirty = false;
        for (const bl of balloons) {
          bl.cool = Math.max(0, bl.cool - dt);
          bl.x += bl.vx * dt; bl.z += bl.vz * dt;
          if (Math.abs(bl.x) > BOUND - 2) { bl.vx *= -1; bl.x = THREE.MathUtils.clamp(bl.x, -BOUND + 2, BOUND - 2); }
          if (Math.abs(bl.z) > BOUND - 2) { bl.vz *= -1; bl.z = THREE.MathUtils.clamp(bl.z, -BOUND + 2, BOUND - 2); }
          bl.ry += dt * .3;
          const by = bl.y0 + Math.sin(api.time * .8 + bl.ph) * .5;
          dummy.rotation.set(0, bl.ry, 0); dummy.scale.set(1, 1.15, 1);
          dummy.position.set(bl.x, by, bl.z); dummy.updateMatrix(); envIM.setMatrixAt(bl.i, dummy.matrix);
          dummy.scale.setScalar(1); dummy.position.y = by - 1.7; dummy.updateMatrix();
          basketIM.setMatrixAt(bl.i, dummy.matrix);
          balDirty = true;
          const dx = bl.x - copter.position.x, dz = bl.z - copter.position.z;
          if (bl.cool <= 0 && Math.hypot(dx, dz) < 2.4 && Math.abs(by - copter.position.y) < 2.6 && api.hit()) {
            api.sfx('boing');
            api.burst(copter.position, [RAINBOW[0], 0xffffff], 12);
            const len = Math.hypot(dx, dz) || 1;
            bl.vx = dx / len * 2.2; bl.vz = dz / len * 2.2;   // bounce away
            bl.cool = 1.2;
          }
        }
        if (balDirty) envIM.instanceMatrix.needsUpdate = basketIM.instanceMatrix.needsUpdate = true;

        // toy cars cruise along the roads (decoration only)
        updateCars(dt);

        // --- rare surprise + the V-flock flight (decorative, never blocks anything) ---
        if (surpriseType >= 0 && !surpriseDone && api.time > surpriseAt) { surpriseDone = true; runSurprise(); }
        if (vfT > 0) {
          vfT = Math.max(0, vfT - dt);
          const p = 1 - vfT / VF_DUR, dir = vfStart.x < 0 ? 1 : -1;
          const hx = vfStart.x + dir * p * 62, hz = vfStart.z + Math.sin(p * Math.PI) * 3;
          const yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          for (let i = 0; i < VF; i++) {
            const k = i === 0 ? 0 : Math.ceil(i / 2), side = i % 2 ? 1 : -1;
            const bx = hx - dir * k * 1.25, bz = hz + side * k * .95;
            const by = vfStart.y + Math.sin(api.time * 2 + i * 1.3) * .18;
            vd.position.set(bx, by, bz); vd.rotation.set(0, yaw, 0); vd.scale.setScalar(1); vd.updateMatrix();
            vfBody.setMatrixAt(i, vd.matrix);
            vbm.copy(vd.matrix);
            const flap = Math.sin(api.time * 12 + i * 1.1) * .55;
            vwd.position.set(-.6, .06, 0); vwd.rotation.set(0, 0, flap); vwd.updateMatrix();
            vwm.multiplyMatrices(vbm, vwd.matrix); vfWings.setMatrixAt(i * 2, vwm);
            vwd.position.set(.6, .06, 0); vwd.rotation.set(0, 0, -flap); vwd.updateMatrix();
            vwm.multiplyMatrices(vbm, vwd.matrix); vfWings.setMatrixAt(i * 2 + 1, vwm);
          }
          vfBody.instanceMatrix.needsUpdate = vfWings.instanceMatrix.needsUpdate = true;
          if (vfT === 0) vfBody.visible = vfWings.visible = false;
        }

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
        api.follow(copter, new THREE.Vector3(0, 16, 14), .06);
        if (!fires.some(f => !f.out) && fires.length && !won) {
          won = true;
          // steady-aim rating: 3★ if most fires were put out PERFECTLY with few bumps
          const pRatio = NF ? perfects / NF : 0, bumps = api.hits;
          api.setStars(pRatio >= .6 && bumps <= 1 ? 3 : (pRatio >= .3 || bumps <= 3) ? 2 : 1);
          // happy victory loop + fireworks + the fire truck honks (all levels!)
          loopT = LOOP_DUR;
          loopStart.copy(copter.position);
          loopDir.set(Math.sin(copter.rotation.y), 0, Math.cos(copter.rotation.y));
          celebrate = levelIndex === levels.length - 1 ? 3.2 : 2.4; fwT = 0;
          honk(0); honk(.5);
          if (music) [0, 160, 320].forEach(d => setTimeout(() => music && music.note(.9), d));   // three notes: level complete!
          pilot.cheer();
        }
      },

      autoplay() {
        const cx = copter.position.x, cz = copter.position.z;
        const lit = fires.filter(f => !f.out && !f.dormant);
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