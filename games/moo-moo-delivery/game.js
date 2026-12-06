import { startGame, THREE } from '../../shared/engine.js';
import { BOX, SPH, SPH_TINY, CYL, CONE12, TOR, RBOX, mat, put, mergeMesh, blob, M4, makeItem, GLOW } from './art.js';
import { makeTruck } from './truck.js';
import { makeFamily } from './family.js';
import { makeHills, makeClouds, makeFences, makePebbles, makeDirtPath, findDirtShortcut,
  makeBarn, makeCow, makePin, makeChevrons, roadPath, roadCurve, makeRoad, addRoadsideLandmarks } from './scenery.js';
import { makeFade, makeGround, makeTreeLayout, makeLushTrees, makeGrass, makeFlowerFields, makeBushesRocks,
  makeWater, makeStoneBridge, makeBackdrop, makeRoadsideStream } from './lush.js';
import { makeSeason, makePines } from './seasons.js';
import { themeFor, addMood, makeSkyDome } from './themes.js';
import { RoomEnvironment } from '../../shared/vendor/RoomEnvironment.js';
import { levels, roadDist, roadBounds } from './levels.js';
import { startMusic } from '../../shared/music.js';
import { loadModel } from '../../shared/models.js';
import { makeSkyEvent, makeSecretStar, makeGoldenTrail, makePartyHat, RAINBOW, GOLD } from './surprise.js';

let music = null; // the one background-music instance (module-level, stopped in build())
let envMap = null; // the one PMREM room-environment map (module-level, shared by all levels)

const EMOJI = { milk: '🥛', eggs: '🥚', hay: '🌾', apple: '🍎', pumpkin: '🎃', cocoa: '☕', present: '🎁' };

// the real 3D models (truck task 013, cow/barn/house task 017), loaded once before the game
// starts (cached by loadModel)
const [truckModel, cowModel, barnModel, houseModel] = await Promise.all([
  loadModel('./models/truck.glb'), loadModel('./models/cow.glb'),
  loadModel('./models/barn.glb'), loadModel('./models/house.glb'),
]);

startGame({
  id: 'moo-moo-delivery', title: 'Moo-Moo Delivery', icon: '🚚', action: '📯', levels,
  build(api, level, index) {
    if (music) { music.stop(); music = null; } // only ONE music instance alive
    const { scene } = api;
    // per-level mood: sky, sun color/angle, hemisphere bounce, ground tint, optional fog (themes.js)
    const theme = themeFor(level, index);
    // Task 016: no flat engine sky — a gradient sky dome (below) is the sky. background:null hides the
    // engine's single-color sky dome so ours shows.
    scene.background = null;
    scene.add(makeSkyDome(theme.sky, theme.horizon ?? theme.sky)); // gradient sky dome (camera-relative, fog:false)
    if (theme.fog) scene.fog = new THREE.Fog(theme.horizon ?? theme.sky, theme.fog.near, theme.fog.far);
    else scene.fog = new THREE.Fog(theme.horizon ?? theme.sky, 70, 340); // far land fades into warm haze
    // image-based light: a soft room environment makes the truck & toys read bright and creamy
    if (!envMap && api.renderer) {
      const pmrem = new THREE.PMREMGenerator(api.renderer);
      envMap = pmrem.fromScene(new RoomEnvironment(), .04).texture;
      pmrem.dispose();
      api.renderer.toneMappingExposure = 1.1; // a touch more exposure for the golden-hour look
    }
    if (envMap) { scene.environment = envMap; scene.environmentIntensity = .6; }
    scene.traverse(o => {
      if (o.isDirectionalLight) {
        o.color.set(theme.sun); o.intensity = theme.sunI; o.position.set(theme.sunPos[0], theme.sunPos[1], theme.sunPos[2]);
        o.castShadow = false; // no shadow maps: the quantized truck model breaks the depth pass — painted blob shadows instead
      } else if (o.isHemisphereLight) {
        o.color.set(theme.hemi); o.groundColor.set(theme.hemiGround); o.intensity = 1.5;
      }
    });
    // soft painted blob shadow (one shared geometry + material, very cheap)
    const BLOB_GEO = new THREE.CircleGeometry(1, 20);
    const BLOB_MAT = new THREE.MeshBasicMaterial({ color: 0x2a4a1a, transparent: true, opacity: .22, depthWrite: false });
    const blobShadow = (parent, x, z, sx, sz) => {
      const m = new THREE.Mesh(BLOB_GEO, BLOB_MAT);
      m.rotation.x = -Math.PI / 2; m.position.set(x, .16, z); m.scale.set(sx, sz, 1); m.renderOrder = 1;
      parent.add(m); return m;
    };

    // ----- world bounds & seeded RNG: all scenery covers the whole (big) world -----
    const road = level.road;
    const B = roadBounds(road);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const inB = (m = 6) => [B.x0 + m + rnd() * (B.x1 - B.x0 - 2 * m), B.z0 + m + rnd() * (B.z1 - B.z0 - 2 * m)];
    const roadD = (x, z) => roadDist(road, x, z); // distance to the road (for keeping hills off it)
    const d0 = new THREE.Vector2(road[1][0] - road[0][0], road[1][1] - road[0][1]).normalize();
    const dairyPos = [level.dairy[0] - d0.y * 14, level.dairy[1] + d0.x * 14];
    const farmPos = [dairyPos, ...level.houses.map(h => h.pos)];
    const fade = makeFade(); // hides trees/rocks/bushes standing between the chase cam & the truck

    // ----- ground: one big plane with soft rolling hills (lush.js); flat on roads & farms -----
    const { groundH } = makeGround(scene, theme, B, road, farmPos.map(([fx, fz]) => [fx, fz, 9, 22]), rnd);

    // ----- smooth winding dirt road: ONE ribbon mesh (light edge + dirt + two wheel ruts), no seams -----
    const dum = new THREE.Object3D();
    const curve = roadCurve(road);
    makeRoad(scene, curve, undefined, level.winter);

    // ----- rolling hills, ponds, clouds, painted far-hills backdrop -----
    makeHills(scene, level.winter, level.season === 'autumn', B, roadD, groundH);
    makeClouds(scene, B, rnd);
    makeBackdrop(scene, B, theme, rnd);

    // ----- turquoise streams + stone arch bridges (lush.js) -----
    const streams = level.streams || (level.stream ? [level.stream] : []);
    const bridges = level.bridges || (level.bridge ? [level.bridge] : []);
    const waterLines = [], bankLines = [];
    streams.forEach(([x1, z1, x2, z2]) => {
      waterLines.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, dx: x2 - x1, dz: z2 - z1, len: Math.hypot(x2 - x1, z2 - z1) + 10, wide: 5 });
      bankLines.push({ x1, z1, x2, z2 });
    });
    if (!streams.length) { // no crossing in this level: a stream beside the road with rocks
      const rs = makeRoadsideStream(curve, rnd);
      waterLines.push(rs.water); bankLines.push(rs.bank);
    }
    makeWater(scene, waterLines);
    bridges.forEach(([bx, bz]) => {
      // orient the bridge along the ROAD at the crossing point (the stream runs underneath)
      let best = 0, bd = Infinity;
      for (let i = 0; i < road.length - 1; i++) {
        const [x1, z1] = road[i], [x2, z2] = road[i + 1];
        const dx = x2 - x1, dz = z2 - z1, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((bx - x1) * dx + (bz - z1) * dz) / l2));
        const d = (bx - x1 - dx * t) ** 2 + (bz - z1 - dz * t) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      const [x1, z1] = road[best], [x2, z2] = road[best + 1];
      makeStoneBridge(scene, bx, bz, x2 - x1, z2 - z1);
    });

    // ----- mud patches: brown flat discs with bubbly spheres, slow the truck -----
    const mudBubbles = [];
    const mudDiscParts = (level.mud || []).map(([mx, mz, mr]) => [CYL, 0x6a4526, mx, .07, mz, mr, .14, mr]);
    if (mudDiscParts.length) blob(scene, false, ...mudDiscParts);
    (level.mud || []).forEach(([mx, mz, mr]) => {
      for (let k = 0; k < 6; k++) {
        const r = .15 + Math.random() * .22;
        const b = put(scene, SPH, 0x7d5530, mx + (Math.random() - .5) * mr * 1.5, .12, mz + (Math.random() - .5) * mr * 1.5, r);
        mudBubbles.push({ m: b, r, ph: Math.random() * 6 });
      }
    });

    // ----- dairy (start): the real barn model, delivery ring right in front of its door -----
    const { ring: dairyRing } = makeBarn(scene, dairyPos[0], dairyPos[1], barnModel);

    // ----- houses with order bubbles -----
    const houses = level.houses.map((h, i) => {
      void i;
      const g = new THREE.Group(); g.position.set(h.pos[0], 0, h.pos[1]); scene.add(g);
      // real farmhouse model (task 017): one clone per house, scaled to the old cottage's size
      const hm = houseModel.clone(true);
      hm.traverse(o => { if (o.isMesh) { o.material.metalness = 0; o.material.roughness = .8; o.castShadow = true; o.receiveShadow = true; } });
      g.add(hm);
      let hbox = new THREE.Box3().setFromObject(hm);
      hm.scale.multiplyScalar(3.2 / (hbox.max.y - hbox.min.y)); // old cottage ≈ 3.2 tall incl. roof
      hm.updateMatrixWorld(true);
      hbox = new THREE.Box3().setFromObject(hm);
      hm.position.x -= (hbox.min.x + hbox.max.x) / 2;
      hm.position.z -= (hbox.min.z + hbox.max.z) / 2;
      hm.position.y -= hbox.min.y - .06; // sink the model's ground clutter slightly
      if (level.evening || level.winter) { // glowing windows on the front gable wall
        const fz = (hbox.max.z - hbox.min.z) / 2 - .05;
        const wg = mergeMesh([[-.85, 1.35], [.85, 1.35]].map(([wx, wy]) => ({ geo: BOX, color: 0xffdd66, mat: M4(wx, wy, fz, .8, .7, .12) })));
        wg.material = GLOW; g.add(wg);
      }
      // ring in front of the house, on the road side (toward the nearest road point)
      let nrP = road[0], nrD = 1e9;
      road.forEach(p => { const dd = Math.hypot(p[0] - h.pos[0], p[1] - h.pos[1]); if (dd < nrD) { nrD = dd; nrP = p; } });
      const ringDir = new THREE.Vector2(nrP[0] - h.pos[0], nrP[1] - h.pos[1]).normalize();
      const ringPos = new THREE.Vector3(h.pos[0] + ringDir.x * 5.5, .3, h.pos[1] + ringDir.y * 5.5);
      const ring = new THREE.Mesh(TOR, mat(0xffee33));
      ring.rotation.x = -Math.PI / 2; ring.position.copy(ringPos); ring.scale.setScalar(1.7); scene.add(ring);
      // cute chibi family by the door: parent + little kid, facing the road/ring
      const family = makeFamily(scene, h.pos[0] + ringDir.x * 3.2, h.pos[1] + ringDir.y * 3.2, Math.atan2(ringDir.x, ringDir.y), rnd);
      // floating order bubble: white rounded panel with the item icons, clearly readable
      const bubble = new THREE.Group(); bubble.position.set(h.pos[0], 8.5, h.pos[1]); bubble.scale.setScalar(1.5); scene.add(bubble);
      const bw = h.orders.length * 1.4 + .9;
      const puffs = blob(bubble, false,
        [RBOX(bw, 1.9, .3, .14), 0xffffff, 0, .1, 0], // rounded white panel
        [RBOX(bw - .35, 1.5, .34, .12), 0xcfe8ff, 0, .1, .02], // pale blue inner card so icons pop
        [SPH, 0xffffff, -.55, -1.15, 0, .32], [SPH, 0xffffff, .05, -1.55, 0, .2]); // little speech tail
      const orderMeshes = h.orders.map((t, j) => {
        const item = makeItem(t); item.scale.setScalar(1);
        item.position.x = (j - (h.orders.length - 1) / 2) * 1.3;
        bubble.add(item); return item;
      });
      return { g, ring, ringPos, bubble, puffs, orderMeshes, orders: h.orders.slice(), remaining: h.orders.length, family, done: false, hearts: 0, heartT: 0, px: h.pos[0], pz: h.pos[1] };
    });

    // ----- milk truck: starts on the road 6 units in front of the dairy, facing along it -----
    const truckObj = makeTruck(truckModel);
    const truck = truckObj.group;
    truck.position.set(level.road[0][0] + d0.x * 6, 0, level.road[0][1] + d0.y * 6);
    truck.scale.setScalar(1.3); scene.add(truck);
    const wheels = truckObj.wheels;
    // soft shadow that follows the truck on the ground
    const truckShadow = new THREE.Group(); scene.add(truckShadow);
    blobShadow(truckShadow, 0, 0, 2.3, 3.6);
    // cargo: the model's bed is already loaded with silver milk cans (task 017) — no more
    // floating white cards above it; the orders live on as HUD icons and house bubbles
    const allItems = houses.flatMap(h => h.orders);
    const crates = allItems.map(t => ({ type: t, mesh: null, row: 0, slosh: 0, ph: Math.random() * 6.28, by: 0 }));

    // ----- wooden rail fences beside the road (posts + rails follow the curve, never on the road) -----
    makeFences(scene, curve, level.narrow);

    // ----- puffy orchard trees (3 instanced variants on the hills) & hay bales -----
    const nearRoad = (x, z) => {
      for (let i = 0; i < road.length - 1; i++) { // distance to road SEGMENTS, not just points
        const [x1, z1] = road[i], [x2, z2] = road[i + 1];
        const dx = x2 - x1, dz = z2 - z1;
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t)) < 5.5) return true;
      }
      return houses.some(h => Math.hypot(x - h.px, z - h.pz) < 9);
    };
    const treePos = makeTreeLayout(road, farmPos, B, rnd); // 150–230 trees: hill orchards, farm clusters, shade trees
    const balePos = [];
    if (level.winter) makePines(scene, treePos, rnd, groundH, fade);
    else makeLushTrees(scene, treePos, rnd, level.season === 'autumn' ? [0xd4821f, 0xc9581f, 0xe8a820, 0xb8562a] : null, groundH, fade);
    if (!level.winter) { // golden hay bales scattered along the journey (they'd vanish in the snow)
      const baleN = Math.max(8, Math.min(18, Math.round(curve.getLength() / 40)));
      for (let i = 0; i < baleN; i++) {
        const [x, z] = inB(8);
        if (nearRoad(x, z)) continue;
        balePos.push([x, z, rnd() * 3]);
      }
      const baleIM = new THREE.InstancedMesh(CYL, mat(0xe0c060), balePos.length);
      balePos.forEach(([x, z, r], i) => {
        dum.position.set(x, .8, z); dum.rotation.set(Math.PI / 2, 0, r); dum.scale.set(.8, 1.2, .8); dum.updateMatrix();
        baleIM.setMatrixAt(i, dum.matrix);
      });
      scene.add(baleIM);
    }
    // seasonal decor: autumn leaves/pumpkins/leaf piles, or winter snow/ice/snowman
    const season = makeSeason(scene, level, road, rnd, B);
    // hero landmark + time-of-day touch for levels 1–10 (themes.js); 11–12 keep autumn/winter
    const mood = addMood(scene, index, level, curve, rnd, nearRoad, B);
    // journey landmarks every ~105 units so the drive is never boring (skip types the theme covers)
    const landmarks = addRoadsideLandmarks(scene, curve, rnd, B, nearRoad,
      index === 1 ? ['windmill'] : index === 2 ? ['pond'] : index === 7 ? ['field'] : []);

    // ----- bushes & rocks along the road and streams, pebbles, puddles -----
    makeBushesRocks(scene, road, bankLines, B, rnd, groundH, fade, level.winter ? [0xe8f0f6, 0xdde8f0, 0xf2f7fb] : null, bridges);
    makePebbles(scene, road, rnd, dum);
    const puddles = [];
    const puddleParts = [];
    for (let i = 0; i < 10; i++) {
      const [x, z] = inB(6);
      if (nearRoad(x, z)) continue;
      puddleParts.push([SPH, 0x66bbee, x, .02, z, 1.8, .04, 1.4]);
      puddles.push({ x, z, r: 2 });
    }
    if (puddleParts.length) blob(scene, false, ...puddleParts);

    // ----- wandering sheep (one merged mesh each) -----
    const sheep = (level.sheep || []).map(([x, z]) => {
      const s = new THREE.Group(); s.position.set(x, 0, z); scene.add(s);
      blobShadow(s, 0, 0, .95, 1.15);
      blob(s, false, // fluffy body, head, tuft & 4 legs in one draw call
        [SPH, 0xfafafa, 0, .8, 0, .8, .65, .9], [SPH, 0x443333, 0, 1, -.95, .35], [SPH, 0xfafafa, 0, 1.35, -.9, .2],
        ...[[-.4, .5], [.4, .5], [-.4, -.5], [.4, -.5]].map(([lx, lz]) => [CYL, 0x443333, lx, .3, lz, .1, .6, .1]));
      return { mesh: s, home: new THREE.Vector2(x, z), dir: Math.random() * Math.PI * 2, timer: Math.random() * 2, bounce: 0, hop: 0 };
    });

    // ----- picture-style cows standing in the fields (2–4 per level) -----
    const cows = [];
    const cowCount = 2 + (index % 3);
    let cowTries = 0;
    while (cows.length < cowCount && cowTries++ < 80) {
      const [x, z] = inB(6);
      if (nearRoad(x, z)) continue;
      const g = makeCow(cowModel); g.position.set(x, 0, z); g.rotation.y = rnd() * Math.PI * 2; scene.add(g);
      blobShadow(g, 0, 0, 1.5, 2);
      cows.push({ mesh: g, jump: 0, spin: 0, baseRot: g.rotation.y });
    }

    // ----- cows waiting at the roadside: HONK and they trot across the road -----
    const waiters = [];
    [.32, .7].forEach((f, wi) => {
      if (wi && index < 3) return; // one waiter on the early levels, two later
      const s = f * curve.getLength();
      const p = curve.getPointAt(s / curve.getLength()), t = curve.getTangentAt(s / curve.getLength());
      const nx = -t.z, nz = t.x;
      const g = makeCow(cowModel);
      g.position.set(p.x + nx * 5.5, 0, p.z + nz * 5.5);
      g.rotation.y = Math.atan2(nx, nz); // facing across the road (the cow's head is at -Z)
      scene.add(g); blobShadow(g, 0, 0, 1.5, 2);
      waiters.push({ mesh: g, start: g.position.clone(), dirX: -nx, dirZ: -nz, t: -1 });
    });

    // ----- easter egg: a hidden golden chicken behind the last house -----
    const chH = houses[houses.length - 1];
    let nearP = road[0], bd = 1e9;
    road.forEach(p => { const d = Math.hypot(p[0] - chH.px, p[1] - chH.pz); if (d < bd) { bd = d; nearP = p; } });
    const chA = new THREE.Vector2(chH.px - nearP[0], chH.pz - nearP[1]).normalize();
    const chicken = new THREE.Group();
    chicken.position.set(chH.px + chA.x * 6.5, 0, chH.pz + chA.y * 6.5);
    scene.add(chicken);
    blob(chicken, false, // golden body, head, beak & comb in one draw call
      [SPH, 0xffc820, 0, .5, 0, .4, .45, .5], [SPH, 0xffc820, 0, .95, -.3, .22],
      [CONE12, 0xff8820, 0, .95, -.55, .09, .25, .09, -Math.PI / 2, 0, 0],
      [CONE12, 0xff5533, 0, 1.22, -.3, .09, .22, .09]);
    const wingL = put(chicken, BOX, 0xffee44, -.44, .55, 0, .12, .32, .42);
    const wingR = put(chicken, BOX, 0xffee44, .44, .55, 0, .12, .32, .42);
    const chickenState = { found: false, t: 0, egg: false };

    // ----- surprise moments: rare sky event, secret golden star (levels 7+), party hat -----
    const sky = makeSkyEvent();
    const trail = makeGoldenTrail(api);
    const hat = makePartyHat(truck);
    let secret = null;
    if (index >= 6) { // hidden in the fields of the later levels, far from the road
      let sx = 0, sz = 0;
      for (let tries = 0; tries < 60; tries++) {
        ([sx, sz] = inB(10));
        if (!nearRoad(sx, sz)) break;
      }
      const star = makeSecretStar(); star.position.set(sx, 1.6, sz); star.scale.setScalar(1.5); scene.add(star);
      secret = { mesh: star, found: false, ph: Math.random() * 6 };
    }
    const findSecret = () => {
      if (secret.found) return;
      secret.found = true; scene.remove(secret.mesh);
      trail.lightUp(); // golden sparkle trail for the rest of the level
      api.burst(secret.mesh.position.clone(), [0xffd700, 0xffee88, ...RAINBOW], 70);
      api.melody([523, 659, 784, 1047, 1319, 1568], .09); api.sfx('star');
    };
    let dance = 0, danceCd = 0, fwT = 0, partyT = 0, partyAll = false;

    // ----- duck families crossing the road in a loop -----
    const duckGroups = (level.ducks || []).map(([a, b]) => {
      const grp = { ax: a[0], az: a[1], bx: b[0], bz: b[1], t: Math.random(), dir: 1, units: [] };
      const len = Math.hypot(grp.bx - grp.ax, grp.bz - grp.az) || 1;
      grp.len = len;
      for (let k = 0; k < 3; k++) {
        const d = new THREE.Group();
        blob(d, false, // body, head & beak in one draw call
          [SPH, 0xffdd44, 0, .35, 0, .35, .3, .45], [SPH, 0xffdd44, 0, .72, -.25, .2],
          [CONE12, 0xff8820, 0, .7, -.48, .08, .2, .08, -Math.PI / 2, 0, 0]);
        const w1 = put(d, BOX, 0xf0c830, -.37, .4, 0, .12, .26, .36);
        const w2 = put(d, BOX, 0xf0c830, .37, .4, 0, .12, .26, .36);
        d.rotation.y = Math.atan2(grp.bx - grp.ax, grp.bz - grp.az); // face along the crossing
        scene.add(d);
        grp.units.push({ mesh: d, off: k * .9, w1, w2, quack: 0 });
      }
      return grp;
    });

    // ----- golden map-pin over the next house + chevrons on the road -----
    const pin = makePin(); scene.add(pin);
    const chev = makeChevrons(scene);
    const path = roadPath(road);

    // ----- levels 3+: a bumpy dirt shortcut cutting across the sharpest road corner -----
    // (a decision: the short rough dirt way vs the long smooth road — smooth keeps the milk calm)
    const dirtPaths = [];
    if (index >= 2) {
      const dp = findDirtShortcut(road);
      if (dp) dirtPaths.push(makeDirtPath(scene, dp));
    }
    const onDirt = (x, z) => dirtPaths.some(d => d.check(x, z));

    // ----- optional golden apples on side paths: collecting one calms every crate instantly -----
    const apples = [];
    if (index >= 1) {
      [[.3, 1], [.62, -1]].forEach(([f, side]) => {
        const p = path.at(path.total * f);
        const x = p.x - p.dz * side * 6, z = p.z + p.dx * side * 6;
        const a = new THREE.Group(); a.position.set(x, .55, z); scene.add(a);
        blob(a, false, // golden apple + stem + leaf, one draw call
          [SPH, 0xffc820, 0, 0, 0, .32, .3, .32], [CYL, 0x7a5230, 0, .3, 0, .035, .16, .035],
          [SPH, 0x55cc44, .13, .34, 0, .13, .04, .07]);
        apples.push({ mesh: a, taken: false, ph: Math.random() * 6 });
      });
    }

    // ----- lush ground cover: grass tufts along the road & fences, buttercup flower fields -----
    if (!level.winter) makeGrass(scene, road, B, rnd, groundH, 4600);
    if (!level.winter && level.season !== 'autumn') makeFlowerFields(scene, road, B, rnd, groundH, 1500); // autumn: fallen leaves instead (in makeSeason)

    // ----- state -----
    let heading = Math.atan2(-d0.x, -d0.y), speed = 0, remaining = crates.slice();
    const flying = []; // items in flight: {mesh, from, to, t, house}
    const hearts = []; // little red hearts floating up from delivered houses
    const puffs = []; // dust puffs behind the wheels
    const DUSTMAT = new THREE.MeshStandardMaterial({ color: 0xe9d6b2, transparent: true, opacity: .55, roughness: 1 });
    let puffT = 0;
    const nextHouse = () => houses.find(h => !h.done);
    let hud = '';
    let steerS = 0, roll = 0, prevHeading = heading, bumpT = 0, wasOnRoad = true, prevHits = 0, fadeT = 0;
    let prevSpeed = 0, delivTotal = 0, delivPerfect = 0, finaleT = 0; // finaleT: winter fireworks before the win screen
    const milkDrops = []; // white drops flying out of the bed when slosh is high
    const MILK_MAT = mat(0xffffff);
    const rings = []; // golden sparkle rings on perfect deliveries
    function goldRing(pos) {
      const m = new THREE.Mesh(TOR, new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true }));
      m.rotation.x = -Math.PI / 2; m.position.set(pos.x, .5, pos.z); m.scale.setScalar(.4); scene.add(m);
      rings.push({ mesh: m, life: 1 });
    }
    const dropMilk = () => {
      const m = put(scene, SPH_TINY, MILK_MAT, 0, 0, 0, .09);
      m.position.copy(truck.localToWorld(new THREE.Vector3((Math.random() - .5) * 1.4, 2.1, 1.7)));
      milkDrops.push({ mesh: m, life: 1, vx: (Math.random() - .5) * 2.5, vy: 1.5 + Math.random() * 1.5, vz: (Math.random() - .5) * 2.5 });
    };

    // centered chase camera (Task 019): straight behind the truck along a smoothed heading
    // (turns ≤ 2.5 rad/s, no snapping), pulled back & up so the truck takes ~1/4 of the screen
    // and the road ahead is clearly visible: eye 4.5 up, 10 back, look 6 ahead.
    const lookPt = new THREE.Vector3();
    let camH = heading; // smoothed camera heading
    function chase(dt) {
      let dh = heading - camH; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const maxT = 2.5 * dt;
      camH += Math.abs(dh) < maxT ? dh : Math.sign(dh) * maxT;
      const fx = -Math.sin(camH), fz = -Math.cos(camH);
      api.camera.position.set(truck.position.x - fx * 10, 4.5, truck.position.z - fz * 10);
      lookPt.set(truck.position.x + fx * 6, 1.4, truck.position.z + fz * 6);
      api.camera.lookAt(lookPt);
    }
    // place the camera right away so the first frame is already behind the truck
    {
      const fx = -Math.sin(heading), fz = -Math.cos(heading);
      api.camera.position.set(truck.position.x - fx * 10, 4.5, truck.position.z - fz * 10);
      api.camera.lookAt(truck.position.x + fx * 6, 1.4, truck.position.z + fz * 6);
    }

    // how much of a point is on road? distance to the actual (smooth) road curve
    const curvePts = curve.getSpacedPoints(Math.ceil(curve.getLength()));
    const onRoad = (x, z) => curvePts.some(p => Math.hypot(x - p.x, z - p.z) < 3);
    const inPuddle = (x, z) => puddles.some(p => Math.hypot(x - p.x, z - p.z) < p.r);
    const inMud = (x, z) => (level.mud || []).some(([mx, mz, mr]) => Math.hypot(x - mx, z - mz) < mr);
    const inIce = (x, z) => (level.ice || []).some(([ix, iz, ir]) => Math.hypot(x - ix, z - iz) < ir);

    // delivery: hop the crate in an arc to the house bubble; quality depends on its slosh
    function deliver(house) {
      const want = house.orders[0];
      const idx = Math.max(0, remaining.findIndex(c => c.type === want));
      const [item] = remaining.splice(idx, 1);
      delivTotal++;
      const flyMesh = makeItem(want); // the ordered item hops from the bed to the house bubble
      flyMesh.scale.setScalar(.9);
      flyMesh.position.copy(truckObj.bed.localToWorld(new THREE.Vector3(0, .5, 0)));
      scene.add(flyMesh);
      flying.push({ mesh: flyMesh, from: flyMesh.position.clone(), to: new THREE.Vector3(house.px, 6, house.pz), t: 0, house });
      house.remaining--;
      house.orders = house.orders.slice(0, house.remaining);
      house.bubble.children.slice().forEach(o => { if (o !== house.puffs) house.bubble.remove(o); }); // drop old item meshes, keep the puffs
      house.orders.forEach((t, j) => {
        const it = makeItem(t); it.scale.setScalar(1);
        it.position.x = (j - (house.orders.length - 1) / 2) * 1.3;
        house.bubble.add(it);
      });
      if (!house.remaining) { house.bubble.visible = false; house.ring.visible = false; } // order complete: retire the bubble & ring
      if (item.slosh < .4) { // PERFECT delivery: golden sparkle ring + 3-note jingle + two music notes
        delivPerfect++;
        goldRing(house.ringPos);
        api.burst(house.ringPos.clone().setY(1), [0xffd700, 0xffee88, 0xffffff], 40);
        api.melody([659, 784, 988], .12);
        if (music) { music.note(.9); setTimeout(() => music && music.note(.9), 150); }
      } else if (item.slosh > .7) { // wobbly crate: family still smiles, milk splats on the ground
        put(scene, SPH, mat(0xf4f8ff), house.ringPos.x, .17, house.ringPos.z, 1.3, .03, 1); // milk puddle
        api.burst(house.ringPos.clone().setY(1), 0xffffff, 12);
        api.sfx('pop');
      } else { // normal delivery
        api.sfx('pick');
        api.burst(house.ringPos.clone().setY(1), [0xffcc00, 0xff8844, 0xffffff], 24);
      }
      house.hearts = 5; house.heartT = 0; // family keeps cheering & waving, hearts float up
      house.family.cheer();
      const pct = delivPerfect / delivTotal; // 3★: ≥70% perfect & ≤1 bump, 2★: ≥40% perfect
      api.setStars(pct >= .7 && api.hits <= 1 ? 3 : pct >= .4 ? 2 : 1);
      if (mooCd <= 0) { moo(); mooCd = 1; }
      hud = remaining.map(c => EMOJI[c.type]).join('');
      api.setHud(hud);
      if (!remaining.length) {
        if (level.finale && finaleT <= 0) { // winter finale: fireworks over the farm, everyone waves, then stars
          finaleT = 2.6; fwT = 0;
          houses.forEach(h => h.family.cheer());
          api.melody([523, 659, 784, 1047], .15);
        } else {
          if (music) [0, 1, 2].forEach(i => setTimeout(() => music && music.note(.9), i * 170)); // three-note victory phrase
          api.win();
        }
      }
    }

    // ----- sounds -----
    let mooCd = 0, baaCd = 0;
    const moo = () => { // low sawtooth slide
      const ac = api.audio; if (!ac) return;
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.linearRampToValueAtTime(90, t + .5);
      g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.001, t + .6);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .6);
    };
    const flap = () => api.melody([900, 1200], .05, 'square');
    api.setHud(remaining.map(c => EMOJI[c.type]).join(''));
    api.onTap((ray) => { // tap: the truck dances, the secret star sparkles, cows moo & spin, sheep hop
      if (!music && api.audio) music = startMusic(api.audio, { mood: level.evening || level.winter ? 'cozy' : 'happy' });
      if (secret && !secret.found && ray.intersectObject(secret.mesh, true).length) { findSecret(); return; }
      if (ray.intersectObject(truck, true).length) { // the main character does a little dance + giggle
        dance = 1.2;
        if (danceCd <= 0) {
          danceCd = .5;
          api.melody([880, 988, 1175, 1568], .05, 'square'); api.sfx('boing');
          api.burst(truck.localToWorld(new THREE.Vector3(0, 3, 0)), GOLD, 14);
        }
        return;
      }
      const cowHit = ray.intersectObjects(cows.map(c => c.mesh), true)[0];
      if (cowHit) {
        let o = cowHit.object;
        while (o && !cows.some(c => c.mesh === o)) o = o.parent;
        const c = cows.find(cc => cc.mesh === o);
        if (c) {
          c.spin = 1; c.jump = .8;
          if (mooCd <= 0) { moo(); mooCd = .6; }
          api.burst(c.mesh.position.clone().setY(2), 0xffffff, 14);
          return;
        }
      }
      if (ray.intersectObjects(sheep.map(s => s.mesh), true).length) {
        sheep.forEach(s => { if (ray.intersectObject(s.mesh, true).length) s.hop = .8; });
        flap(); api.sfx('tap'); return;
      }
      flap(); api.sfx('tap');
    });

    return {
      update(dt, input) {
        // HUD: one emoji per item still to deliver — set every frame so it's never empty
        api.setHud(remaining.map(c => EMOJI[c.type]).join(''));
        // background music starts on the first tap/key (input) once audio is unlocked
        if (!music && api.audio && (Math.hypot(input.x, input.y) > .05 || input.actionPressed))
          music = startMusic(api.audio, { mood: level.evening || level.winter ? 'cozy' : 'happy' });
        // --- driving: steering-wheel style (kid-friendly) ---
        // left/right turn the wheel (smoothed, max ~1.8 rad/s); push up/sideways drives forward; pull down = reverse slowly.
        const mag = Math.hypot(input.x, input.y);
        const reversing = input.y < -.35;
        const steer = Math.max(-1, Math.min(1, input.x));
        steerS += (steer - steerS) * Math.min(1, dt * 3);                     // the wheel turns smoothly
        if (mag > .05) {
          const icy = inIce(truck.position.x, truck.position.z);
          const turn = icy ? 1.1 : 1.8;                                         // on ice: wider, sliding turns
          // like a real car: steering follows the direction of travel (flips when backing up)
          heading -= steerS * turn * dt * Math.min(1, .4 + Math.abs(speed) / 6) * Math.sign(speed || 1);
          let maxSpeed = reversing ? -3.5 * Math.min(1, -input.y)                // gentle reverse
            : 9.5 * Math.min(1, mag) * (1 - .3 * Math.abs(steerS));             // slow down in sharp turns
          if (icy) { maxSpeed *= .96; if (Math.random() < dt * 6) api.burst(truck.position.clone().setY(.3), 0xdff2ff, 3); }
          if (!onRoad(truck.position.x, truck.position.z) && !onDirt(truck.position.x, truck.position.z)) maxSpeed *= .62;
          if (inPuddle(truck.position.x, truck.position.z)) { maxSpeed *= .7; if (Math.random() < dt * 8) api.burst(truck.position.clone().setY(.3), 0x8a6a40, 4); }
          if (inMud(truck.position.x, truck.position.z)) { maxSpeed *= .45; if (Math.random() < dt * 8) api.burst(truck.position.clone().setY(.3), 0x6a4526, 4); }
          speed += (maxSpeed - speed) * Math.min(1, dt * 2);                    // gentle acceleration
        } else speed *= Math.max(0, 1 - dt * 5);
        truck.position.x -= Math.sin(heading) * speed * dt;
        truck.position.z -= Math.cos(heading) * speed * dt;
        truck.rotation.y = heading;
        // gentle body roll toward the outside of the turn (max .08 rad) + bob over bumps
        let dh = heading - prevHeading; prevHeading = heading;
        const rollTarget = Math.max(-.08, Math.min(.08, -(dh / Math.max(dt, 1e-4)) * .018));
        roll += (rollTarget - roll) * Math.min(1, dt * 6);
        truck.rotation.z = roll;
        const nowOn = onRoad(truck.position.x, truck.position.z);
        if (nowOn !== wasOnRoad) { bumpT = .5; wasOnRoad = nowOn; } // jolt when leaving/returning to the road
        if (api.hits > prevHits) { bumpT = .5; prevHits = api.hits; crates.forEach(c => { c.slosh = Math.min(1, c.slosh + .45); }); } // jolt + slosh on a bump
        bumpT = Math.max(0, bumpT - dt);

        // --- "Don't spill the milk!": slosh grows with rough driving, calms on the smooth road ---
        const onDirtNow = onDirt(truck.position.x, truck.position.z);
        const yawRate = Math.abs(dh) / Math.max(dt, 1e-4);
        const decel = (prevSpeed - speed) / Math.max(dt, 1e-4);
        let sloshAdd = 0;
        if (!nowOn && !onDirtNow) sloshAdd += dt * .3;             // driving off the road
        if (onDirtNow) sloshAdd += dt * .55;                       // bumpy dirt shortcut
        if (inMud(truck.position.x, truck.position.z)) sloshAdd += dt * .4;
        if (inIce(truck.position.x, truck.position.z)) sloshAdd += dt * .45;   // sliding on ice sloshes the milk
        if (prevSpeed > 6.5 && decel > 5) sloshAdd += dt * 1.1;    // hard braking at full speed
        if (yawRate > 1.1 && speed > 6.5) sloshAdd += dt * .9;     // sharp turn at full speed
        const calm = sloshAdd === 0 && nowOn ? dt * .45 : 0;       // smooth road slowly calms
        let maxSlosh = 0;
        crates.forEach(c => {
          c.slosh = Math.max(0, Math.min(1, c.slosh + sloshAdd - calm));
          maxSlosh = Math.max(maxSlosh, c.slosh);
          if (c.mesh) { // (crates no longer have meshes; the milk cans sway via truckObj.cans)
            c.mesh.rotation.x = Math.sin(api.time * 7 + c.ph) * .2 * c.slosh;
            c.mesh.rotation.z = Math.cos(api.time * 9.3 + c.ph) * .2 * c.slosh;
            c.mesh.position.y = c.by + Math.abs(Math.sin(api.time * 11 + c.ph)) * .07 * c.slosh;
          }
          if (c.slosh > .55 && Math.random() < dt * 7 * c.slosh) dropMilk();  // milk drops splash out
        });
        truckObj.cans.rotation.z = Math.sin(api.time * 8.5) * .07 * maxSlosh; // the silver milk cans sway too
        truckObj.cans.rotation.x = Math.cos(api.time * 7.2) * .05 * maxSlosh;
        prevSpeed = speed;
        truck.position.y = (Math.abs(Math.sin(api.time * 9)) * .07 + Math.sin(api.time * 25) * .015) * (Math.abs(speed) > .5 ? 1 : 0)
          + Math.abs(Math.sin(bumpT * 14)) * bumpT * .4; // extra bob on bumps
        wheels.forEach(({ w, r }) => { w.rotation.x -= speed * dt / r; });
        truckObj.steer.forEach(sg => { sg.rotation.y = -steerS * .4; }); // fronts turn with the wheel

        // small dust puffs trailing behind the wheels, only while driving
        puffT -= dt;
        if (puffT <= 0 && speed > 1.5) {
          puffT = .16;
          const m = put(scene, SPH, DUSTMAT, 0, 0, 0, .15);
          m.position.copy(truck.localToWorld(new THREE.Vector3(Math.random() < .5 ? -1.05 : 1.05, .12, 2.5)));
          puffs.push({ mesh: m, life: 1 });
        }
        for (let i = puffs.length - 1; i >= 0; i--) {
          const s = puffs[i]; s.life -= dt * 1.6;
          s.mesh.position.y += dt * .4;
          s.mesh.scale.setScalar(Math.max(.05, .15 + (1 - s.life) * .35)); // start .15, grow to .5
          if (s.life <= 0) { scene.remove(s.mesh); puffs.splice(i, 1); }
        }

        // mud bubbles pulse
        mudBubbles.forEach(b => { b.m.scale.y = b.r * (1 + Math.sin(api.time * 3 + b.ph) * .5); });
        if (season) season.update(dt, api, truck); // autumn leaves & piles / winter snowfall & snowman
        if (mood) mood.update(dt, api.time); // windmill sails, dew sparkles, boat rocking, lamp twinkle…
        if (landmarks) landmarks.update(dt); // journey-landmark animations

        // winter finale: fireworks while the farm family waves goodbye
        if (finaleT > 0) {
          finaleT -= dt; fwT -= dt;
          if (fwT <= 0) {
            fwT = .3;
            api.burst(new THREE.Vector3(truck.position.x + (Math.random() - .5) * 30, 11 + Math.random() * 7, truck.position.z - Math.random() * 20), RAINBOW, 30);
            if (Math.random() < .6) api.sfx('pop');
          }
          if (finaleT <= 0) api.win();
        }

        // milk drops fly out of the bed & fall
        for (let i = milkDrops.length - 1; i >= 0; i--) {
          const d = milkDrops[i]; d.life -= dt * 1.1; d.vy -= dt * 9;
          d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
          if (d.life <= 0 || d.mesh.position.y < .1) { scene.remove(d.mesh); milkDrops.splice(i, 1); }
        }
        // golden sparkle rings expand & fade on perfect deliveries
        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i]; r.life -= dt * 1.4;
          r.mesh.scale.setScalar(.4 + (1 - r.life) * 4); r.mesh.material.opacity = Math.max(0, r.life);
          if (r.life <= 0) { scene.remove(r.mesh); r.mesh.material.dispose(); rings.splice(i, 1); }
        }

        // hearts float up & fade
        for (let i = hearts.length - 1; i >= 0; i--) {
          const ht = hearts[i]; ht.life -= dt; ht.mesh.position.y += dt * 1.6;
          ht.mesh.scale.setScalar(Math.max(.02, ht.life / 2) * .22);
          if (ht.life <= 0) { scene.remove(ht.mesh); hearts.splice(i, 1); }
        }

        // --- deliveries ---
        const nh = nextHouse();
        houses.forEach(h => {
          h.bubble.position.y = 8.5 + Math.sin(api.time * 2 + h.px) * .4;
          h.ring.rotation.z = api.time;
          if (!h.done && h === nh && Math.hypot(truck.position.x - h.ringPos.x, truck.position.z - h.ringPos.z) < 2.6) {
            h.done = true;
            deliver(h);
          }
          // cute chibi family: looks at the truck, waves when near, cheers on delivery.
          // Hidden & frozen when the truck is far away (draw-call budget).
          const fd = Math.hypot(truck.position.x - h.px, truck.position.z - h.pz);
          h.family.group.visible = fd < 24;
          if (h.family.group.visible) h.family.update(dt, truck.position);
          if (h.hearts > 0) { // little hearts float up from the house
            h.hearts -= dt; h.heartT -= dt;
            if (h.heartT <= 0) {
              h.heartT = .4;
              const hm = put(scene, SPH, 0xff3355, h.px + (Math.random() - .5) * 3, 3.5, h.pz + (Math.random() - .5) * 3, .22);
              hm.castShadow = false;
              hearts.push({ mesh: hm, life: 2 });
            }
          }
        });

        // flying items
        for (let i = flying.length - 1; i >= 0; i--) {
          const f = flying[i]; f.t += dt * 1.6;
          f.mesh.position.lerpVectors(f.from, f.to, Math.min(1, f.t));
          f.mesh.position.y += Math.sin(Math.min(1, f.t) * Math.PI) * 4;
          f.mesh.rotation.y += dt * 6;
          if (f.t >= 1) { scene.remove(f.mesh); flying.splice(i, 1); }
        }

        // --- golden map-pin above the next house: bobs & faces the camera ---
        if (nh) {
          pin.visible = true;
          pin.position.set(nh.px, 11 + Math.sin(api.time * 2.5) * .4, nh.pz);
          pin.rotation.y = Math.atan2(api.camera.position.x - nh.px, api.camera.position.z - nh.pz);
        } else pin.visible = false;

        // --- yellow chevrons on the road ahead, pointing toward the next house ---
        if (nh) {
          chev.visible = true;
          const sT = path.project(truck.position.x, truck.position.z);
          for (let i = 0; i < 3; i++) {
            const s = sT + 4 + i * 3.2;
            if (s > path.total - 3) { dum.scale.setScalar(0); }
            else {
              const p = path.at(s), q = path.at(s + .8);
              dum.rotation.set(0, Math.atan2(-(q.x - p.x), -(q.z - p.z)), 0);
              dum.position.set(p.x, .18, p.z);
              const k = 1 + Math.sin(api.time * 5 - i * 1.2) * .12;
              dum.scale.set(k, 1, k);
            }
            dum.updateMatrix(); chev.setMatrixAt(i, dum.matrix);
          }
          chev.instanceMatrix.needsUpdate = true;
        } else chev.visible = false;

        // --- dairy ring pulse ---
        dairyRing.rotation.z = api.time * .5;

        // --- golden apples: bob & spin; driving through one calms every crate instantly ---
        apples.forEach(a => {
          if (a.taken) return;
          a.mesh.position.y = .55 + Math.sin(api.time * 3 + a.ph) * .12;
          a.mesh.rotation.y = api.time * 1.5;
          if (truck.position.distanceTo(a.mesh.position) < 2.4) {
            a.taken = true; scene.remove(a.mesh);
            crates.forEach(c => { c.slosh = 0; if (c.mesh) { c.mesh.rotation.x = c.mesh.rotation.z = 0; c.mesh.position.y = c.by; } });
            api.burst(a.mesh.position.clone(), [0xffd700, 0xffee88], 30);
            api.melody([784, 1047], .09); api.sfx('pick'); // crunchy sparkle!
          }
        });

        // --- sheep ---
        mooCd -= dt; baaCd -= dt;
        sheep.forEach(s => {
          if (s.bounce > 0) { // knocked away
            s.bounce -= dt;
            s.mesh.position.x += Math.sin(s.dir) * 8 * dt;
            s.mesh.position.z += Math.cos(s.dir) * 8 * dt;
            s.mesh.rotation.z = Math.sin(s.bounce * 20) * .3;
            if (s.bounce <= 0) s.mesh.rotation.z = 0;
            return;
          }
          s.timer -= dt;
          if (s.timer <= 0) { s.timer = 1 + Math.random() * 2; s.dir = Math.random() * Math.PI * 2; }
          const d = s.mesh.position;
          if (Math.hypot(d.x - s.home.x, d.z - s.home.y) > 6) s.dir = Math.atan2(s.home.x - d.x, s.home.y - d.y);
          d.x -= Math.sin(s.dir) * .8 * dt; d.z -= Math.cos(s.dir) * .8 * dt;
          s.mesh.position.y = Math.abs(Math.sin(api.time * 6 + s.home.x)) * .08;
          if (s.hop > 0) { s.hop -= dt; s.mesh.position.y = Math.max(s.mesh.position.y, Math.abs(Math.sin(api.time * 12)) * .7); }
          // bump!
          if (truck.position.distanceTo(d) < 1.6 && api.hit()) {
            s.bounce = .6; s.dir = Math.atan2(d.x - truck.position.x, d.z - truck.position.z);
            if (baaCd <= 0) { // "baa": descending two-tone
              const ac = api.audio;
              if (ac) { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
                o.type = 'sawtooth'; o.frequency.setValueAtTime(320, t); o.frequency.linearRampToValueAtTime(240, t + .3);
                g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.001, t + .35);
                o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .35); }
              baaCd = .5;
            }
            api.burst(d.clone().setY(1), 0xffffff, 12);
          }
        });

        // --- cows: honk makes them jump, tap makes them spin ---
        cows.forEach(c => {
          if (c.jump > 0) { c.jump -= dt; c.mesh.position.y = Math.abs(Math.sin(c.jump * 6)) * .9; }
          else c.mesh.position.y = 0;
          if (c.spin > 0) { c.spin -= dt; c.mesh.rotation.y += dt * 14; if (c.spin <= 0) c.mesh.rotation.y = c.baseRot; }
        });

        // --- waiting cows: a honk starts their road crossing; afterwards they go back to wait ---
        waiters.forEach(w => {
          if (w.t < 0) return;
          w.t += dt;
          w.mesh.position.x += w.dirX * 2.2 * dt;
          w.mesh.position.z += w.dirZ * 2.2 * dt;
          w.mesh.position.y = Math.abs(Math.sin(api.time * 9)) * .1; // little trot bounce
          if (w.t > 6) { w.t = -1; w.mesh.position.copy(w.start); w.mesh.position.y = 0; }
        });

        // --- golden chicken easter egg: flaps into the air, lays a rainbow egg ---
        if (!chickenState.found && truck.position.distanceTo(chicken.position) < 2.2) {
          chickenState.found = true; chickenState.t = 0;
          api.sfx('whoosh');
          api.burst(chicken.position.clone().setY(1), 0xffd700, 20);
        }
        if (chickenState.found) {
          chickenState.t += dt;
          chicken.position.y = Math.min(9, chickenState.t * 3.5);
          chicken.position.x += Math.sin(api.time * 2.5) * dt * 1.5;
          chicken.position.z += Math.cos(api.time * 2.5) * dt * 1.5;
          wingL.rotation.z = Math.sin(api.time * 22) * .8; wingR.rotation.z = -Math.sin(api.time * 22) * .8;
          if (!chickenState.egg && chickenState.t > .5) {
            chickenState.egg = true;
            put(scene, SPH, 0xffffff, chicken.position.x, .35, chicken.position.z, .3, .38, .3); // the rainbow egg stays as a trophy
            api.melody([523, 659, 784, 1047, 1319]);
            api.burst(chicken.position.clone().setY(1), [0xff2244, 0xff8800, 0xffee00, 0x22cc44, 0x2288ff, 0x8844ff], 60);
          }
        }

        // --- ducks crossing the road ---
        duckGroups.forEach(grp => {
          grp.t += grp.dir * dt * 1.2 / grp.len;
          if (grp.t > 1) { grp.t = 1; grp.dir = -1; }
          if (grp.t < 0) { grp.t = 0; grp.dir = 1; }
          const dx = grp.bx - grp.ax, dz = grp.bz - grp.az;
          grp.units.forEach((u, i) => {
            const t = Math.max(0, Math.min(1, grp.t - u.off / grp.len * grp.dir));
            u.mesh.position.set(grp.ax + dx * t, Math.abs(Math.sin(api.time * 5 + i)) * .06, grp.az + dz * t);
            if (u.quack > 0) { // startled: quack & flutter
              u.quack -= dt;
              u.w1.rotation.z = Math.sin(api.time * 30) * .9; u.w2.rotation.z = -Math.sin(api.time * 30) * .9;
              u.mesh.position.y += Math.abs(Math.sin(api.time * 18)) * .4;
            } else { u.w1.rotation.z = 0; u.w2.rotation.z = 0; }
            if (u.quack <= 0 && truck.position.distanceTo(u.mesh.position) < 1.5 && api.hit()) {
              u.quack = 1;
              api.melody([440, 330], .07, 'square'); // quack!
              api.burst(u.mesh.position.clone().setY(.8), 0xffdd44, 10);
            }
          });
        });

        // --- horn ---
        if (input.actionPressed) {
          api.melody([392, 330], .15, 'square');
          if (mooCd <= 0) { moo(); mooCd = .8; }
          flap();
          api.burst(truck.position.clone().setY(2.5), 0xffee66, 8);
          cows.forEach(c => { if (truck.position.distanceTo(c.mesh.position) < 7) { c.jump = 1; if (mooCd <= 0) { moo(); mooCd = .8; } } });
          waiters.forEach(w => { if (w.t < 0 && truck.position.distanceTo(w.mesh.position) < 10) { w.t = 0; if (mooCd <= 0) { moo(); mooCd = .8; } } });
          sheep.forEach(s => { if (truck.position.distanceTo(s.mesh.position) < 7) s.hop = .8; });
          if (season && season.onHonk) season.onHonk(truck, api); // the snowman waves back
        }

        // ----- surprise moments -----
        danceCd -= dt;
        if (sky) sky.update(dt, api, truck);
        trail.update(dt, truck);
        if (secret && !secret.found) { // bobs, spins & pulses so little fingers can find and tap it
          secret.mesh.position.y = 1.6 + Math.sin(api.time * 2.5 + secret.ph) * .25;
          secret.mesh.rotation.y = api.time * 2;
          secret.mesh.scale.setScalar(1.5 + Math.sin(api.time * 4 + secret.ph) * .12);
          if (truck.position.distanceTo(secret.mesh.position) < 2.6) findSecret(); // or drive through it
        }
        if (dance > 0) { // happy hop & wiggle when tapped
          dance -= dt;
          truck.position.y += Math.abs(Math.sin(dance * 10)) * .5;
          truck.rotation.z = Math.sin(dance * 13) * .18;
        }
        if (!api.playing) { // menu backdrop: fireworks + party hat when every level has 3 stars
          partyT -= dt;
          if (partyT <= 0) {
            partyT = 1;
            try {
              const sv = JSON.parse(localStorage.getItem('pwa-games:moo-moo-delivery'));
              partyAll = !!(sv && levels.every((_, i) => sv.stars?.[i] === 3));
            } catch { partyAll = false; }
            hat.visible = partyAll;
          }
          if (partyAll) {
            fwT -= dt;
            if (fwT <= 0) {
              fwT = .6 + Math.random() * .5;
              api.burst(new THREE.Vector3(truck.position.x + (Math.random() - .5) * 24, 10 + Math.random() * 6, truck.position.z - Math.random() * 14), RAINBOW, 26);
              if (Math.random() < .5) api.sfx('pop');
            }
          }
        } else hat.visible = false;

        chase(dt);
        fadeT -= dt; // throttle the occlusion guard: hide anything blocking the view of the truck
        if (fadeT <= 0) { fadeT = .15; fade.update(api.camera.position, truck.position); }
        truckShadow.position.set(truck.position.x, .16, truck.position.z);
        truckShadow.rotation.y = heading;
      },
      autoplay() {
        // Drive along the road points (smooth driving = calm cargo = perfect deliveries),
        // then hop to the ring of the next house. Input is camera-relative:
        // convert the world direction into the truck's frame (up = straight ahead).
        const nh = nextHouse(); if (!nh) return { x: 0, y: 0, action: false };
        let tx = nh.ringPos.x, tz = nh.ringPos.z;
        const dRing = Math.hypot(truck.position.x - tx, truck.position.z - tz);
        if (dRing > 9) {
          const sT = path.project(truck.position.x, truck.position.z);
          const sR = path.project(tx, tz);
          let s = sT + 3; // follow the road until a road point is close to the ring
          while (s < sR && Math.hypot(path.at(s).x - tx, path.at(s).z - tz) > 7) s += 3;
          const p = path.at(Math.min(s, sR));
          // only take the road if it really brings us closer; otherwise cut straight over
          if (sT < sR && Math.hypot(p.x - tx, p.z - tz) < dRing - 2) { tx = p.x; tz = p.z; }
        }
        let dx = tx - truck.position.x, dz = tz - truck.position.z;
        const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const bx = dx * Math.cos(heading) - dz * Math.sin(heading), by = -dx * Math.sin(heading) - dz * Math.cos(heading);
        // target behind: turn around while rolling forward (pulling down would reverse)
        return by < 0 ? { x: bx < 0 ? -1 : 1, y: .2, action: false } : { x: bx, y: by, action: false };
      },
    };
  },
});
