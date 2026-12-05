import { startGame, THREE } from '../../shared/engine.js';
import { BOX, SPH, CYL, CONE, CONE12, TOR, mat, put, mergeMesh, blob, M4, makeItem, itemParts, GLOW } from './art.js';
import { makeTruck } from './truck.js';
import { makeHills, makeClouds, makeTrees, makeFences, makeRocks, makePebbles, makeFlowers, makeBigFlowers,
  makeBarn, makeCow, makePin, makeChevrons, roadPath } from './scenery.js';

const EMOJI = { milk: '🥛', eggs: '🥚', hay: '🌾' };
const CRATE_COLORS = { milk: 0xffffff, eggs: 0xffe9b0, hay: 0xd8b04a };

// ---------- level data ----------
// house: [x, z] with orders; road: points; streams/bridges: crossings; sheep: wandering.
const levels = [
  {
    par: 20, dairy: [0, 0],
    road: [[0, 0], [0, -24]],
    houses: [{ pos: [0, -30], orders: ['milk'] }],
  },
  {
    par: 35, dairy: [0, 0],
    road: [[0, 0], [0, -14], [-8, -22], [-8, -32], [0, -40], [10, -40]],
    houses: [
      { pos: [-12, -30], orders: ['milk'] },
      { pos: [15, -44], orders: ['eggs'] },
    ],
  },
  {
    par: 50, dairy: [0, 0],
    road: [[0, 0], [0, -12], [8, -18], [8, -30], [-6, -38], [-14, -48], [-6, -58], [8, -62]],
    houses: [
      { pos: [12, -20], orders: ['milk'] },
      { pos: [-2, -44], orders: ['eggs'] },
      { pos: [13, -68], orders: ['hay'] },
    ],
  },
  {
    par: 55, dairy: [0, 0],
    road: [[0, 0], [0, -10], [-9, -18], [-9, -30], [4, -38], [12, -48], [4, -60]],
    houses: [
      { pos: [-14, -20], orders: ['milk'] },
      { pos: [1, -44], orders: ['eggs'] },
      { pos: [15, -62], orders: ['hay'] },
    ],
    sheep: [[-4, -20], [8, -32], [-2, -50], [8, -55]],
  },
  {
    par: 70, dairy: [0, 0],
    road: [[0, 0], [0, -12], [10, -20], [10, -32], [0, -40], [0, -52], [10, -60], [20, -60], [26, -50]],
    houses: [
      { pos: [-15, -22], orders: ['milk'] },
      { pos: [4, -60], orders: ['eggs'] },
      { pos: [32, -56], orders: ['hay'] },
      { pos: [22, -70], orders: ['milk'] },
    ],
    sheep: [[-6, -18], [14, -28], [4, -58], [16, -66], [-8, -40]],
    streams: [[8, -46, -8, -46]], // little blue stream crossing the road
    bridges: [[0, -46]], // wooden bridge deck over the stream
  },
  {
    par: 75, dairy: [0, 0],
    road: [[0, 0], [0, -12], [10, -20], [10, -34], [2, -42], [-8, -52], [-8, -64], [2, -72], [12, -72]],
    houses: [
      { pos: [15, -22], orders: ['milk'] },
      { pos: [-2, -48], orders: ['eggs'] },
      { pos: [-13, -66], orders: ['hay'] },
      { pos: [17, -76], orders: ['milk'] },
    ],
    sheep: [[5, -26], [-2, -46], [6, -68]],
    mud: [[10, -27, 3.5], [2, -42, 4], [-8, -58, 3.5]], // sticky mud: slow
  },
  {
    par: 85, dairy: [0, 0],
    road: [[0, 0], [0, -14], [-10, -22], [-10, -36], [-2, -46], [-2, -60], [8, -68], [18, -76], [28, -76]],
    houses: [
      { pos: [-15, -24], orders: ['milk'] },
      { pos: [-14, -50], orders: ['eggs'] },
      { pos: [4, -62], orders: ['hay'] },
      { pos: [20, -82], orders: ['milk'] },
      { pos: [34, -72], orders: ['eggs'] },
    ],
    sheep: [[-5, -28], [-14, -42], [2, -66], [22, -72]],
    streams: [[-18, -29, -2, -29], [-10, -53, 6, -53]],
    bridges: [[-10, -29], [-2, -53]],
  },
  {
    par: 90, dairy: [0, 0],
    road: [[0, 0], [0, -12], [12, -20], [12, -34], [2, -42], [2, -56], [12, -64], [24, -64], [30, -52]],
    houses: [
      { pos: [17, -22], orders: ['milk'] },
      { pos: [-4, -44], orders: ['eggs'] },
      { pos: [-2, -60], orders: ['hay'] },
      { pos: [16, -70], orders: ['milk'] },
      { pos: [36, -50], orders: ['eggs'] },
    ],
    // duck families crossing the road, back and forth (bump one → it quacks & flutters)
    ducks: [[[8, -27], [16, -27]], [[-2, -49], [6, -49]]],
  },
  {
    par: 100, dairy: [0, 0],
    road: [[0, 0], [0, -10], [8, -16], [8, -28], [0, -34], [0, -46], [8, -52], [8, -66], [-2, -74], [-2, -88], [8, -94]],
    houses: [
      { pos: [13, -18], orders: ['milk'] },
      { pos: [-6, -30], orders: ['eggs'] },
      { pos: [-6, -42], orders: ['hay'] },
      { pos: [14, -58], orders: ['milk'] },
      { pos: [-8, -80], orders: ['eggs'] },
      { pos: [14, -96], orders: ['hay'] },
    ],
    sheep: [[3, -22], [3, -40], [3, -58], [-7, -68], [3, -86]],
    narrow: true, // fences hug both sides of the road
  },
  {
    par: 120, dairy: [0, 0], evening: true, // warm sunset sky, glowing house windows
    road: [[0, 0], [0, -14], [10, -22], [10, -36], [0, -44], [-10, -52], [-10, -66], [0, -74], [10, -82], [22, -88], [32, -88]],
    houses: [
      { pos: [15, -24], orders: ['milk'] },
      { pos: [5, -50], orders: ['eggs'] },
      { pos: [-17, -50], orders: ['hay'] },
      { pos: [-4, -70], orders: ['milk'] },
      { pos: [16, -84], orders: ['eggs'] },
      { pos: [28, -94], orders: ['hay'] },
      { pos: [38, -82], orders: ['milk'] },
    ],
    sheep: [[5, -28], [5, -40], [-14, -44], [-6, -80], [16, -78]],
    mud: [[10, -29, 3.5], [-10, -64, 3]],
    streams: [[-16, -57, -4, -57]],
    bridges: [[-10, -57]],
    ducks: [[[-5, -8], [5, -8]], [[-15, -63], [-5, -63]]],
  },
];

startGame({
  id: 'moo-moo-delivery', title: 'Moo-Moo Delivery', icon: '🚚', action: '📯', levels,
  build(api, level, index) {
    const { scene } = api;
    scene.background = new THREE.Color(level.evening ? 0xff9950 : 0x9fd3f5);
    // warm golden-hour light: low sun + blue sky / grass-green bounce
    scene.traverse(o => {
      if (o.isDirectionalLight) {
        o.color.set(level.evening ? 0xffa050 : 0xffe2b0); o.intensity = level.evening ? 2 : 2.2;
        o.position.set(30, level.evening ? 9 : 14, 22);
        // NOTE: real shadow maps are off — the engine disposes all materials on every level
        // load, which forces the software renderer to recompile the shadow shader variants
        // (~1 s freeze per level on slow GPUs). We paint soft blob shadows instead.
        o.castShadow = false;
      } else if (o.isHemisphereLight) {
        o.color.set(level.evening ? 0xffc890 : 0xbfe3ff); o.groundColor.set(0x9bc46a); o.intensity = 1.5;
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

    // ----- ground -----
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mat(0x86cc57));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    // ----- warm reddish-brown dirt road with two darker wheel ruts -----
    const road = level.road;
    const d0 = new THREE.Vector2(road[1][0] - road[0][0], road[1][1] - road[0][1]).normalize();
    const dum = new THREE.Object3D(), nSeg = road.length - 1;
    const roadIM = new THREE.InstancedMesh(BOX, mat(0xc08a5a), nSeg);
    const midIM = new THREE.InstancedMesh(BOX, mat(0xd19a66), nSeg); // slightly lighter middle
    const rutIM = new THREE.InstancedMesh(BOX, mat(0xaa7a4e), nSeg * 2);
    const discIM = new THREE.InstancedMesh(CYL, mat(0xc08a5a), road.length);
    for (let i = 0; i < nSeg; i++) {
      const [x1, z1] = road[i], [x2, z2] = road[i + 1];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
      dum.position.set((x1 + x2) / 2, .05, (z1 + z2) / 2); dum.rotation.set(0, a, 0);
      dum.scale.set(5.5, .1, len + 5.5); dum.updateMatrix(); roadIM.setMatrixAt(i, dum.matrix);
      dum.position.y = .108; dum.scale.set(3.4, .03, len); dum.updateMatrix(); midIM.setMatrixAt(i, dum.matrix); // lighter worn middle
      [-1.25, 1.25].forEach((s, k) => { // wheel ruts: darker strips on top of the middle
        dum.position.set((x1 + x2) / 2 - dz / len * s, .125, (z1 + z2) / 2 + dx / len * s);
        dum.scale.set(.7, .03, len); dum.updateMatrix(); rutIM.setMatrixAt(i * 2 + k, dum.matrix);
      });
    }
    road.forEach(([x, z], i) => { // round discs at every road point so bends have no box seams
      dum.rotation.set(0, 0, 0);
      dum.position.set(x, .05, z); dum.scale.set(2.75, .1, 2.75); dum.updateMatrix(); discIM.setMatrixAt(i, dum.matrix);
    });
    scene.add(roadIM, midIM, rutIM, discIM);

    // ----- rolling hills, ponds, clouds -----
    makeHills(scene);
    makeClouds(scene);

    // ----- streams + bridges -----
    const streams = level.streams || (level.stream ? [level.stream] : []);
    const bridges = level.bridges || (level.bridge ? [level.bridge] : []);
    const waterParts = streams.map(([x1, z1, x2, z2]) => [BOX, 0x4aa8e8, (x1 + x2) / 2, .02, (z1 + z2) / 2, 5, .06, Math.hypot(x2 - x1, z2 - z1), 0, Math.atan2(x2 - x1, z2 - z1), 0]);
    bridges.forEach(([bx, bz]) => waterParts.push([BOX, 0x9a6a3a, bx, .12, bz, 5, .2, 7], [BOX, 0x7a5230, bx - 2.4, .5, bz, .2, .8, 7], [BOX, 0x7a5230, bx + 2.4, .5, bz, .2, .8, 7]));
    if (waterParts.length) blob(scene, false, ...waterParts);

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

    // ----- dairy (start): red barn with X-trim doors + grey silos, off to the side -----
    const { ring: dairyRing } = makeBarn(scene, level.dairy[0] - d0.y * 14, level.dairy[1] + d0.x * 14);

    // ----- houses with order bubbles -----
    const HOUSE_COLORS = [0xff8844, 0x66aaff, 0xffcc44, 0xcc77ee, 0x55ddaa, 0xff6688, 0x88dd33];
    const houses = level.houses.map((h, i) => {
      const g = new THREE.Group(); g.position.set(h.pos[0], 0, h.pos[1]); scene.add(g);
      const inner = new THREE.Group(); inner.scale.setScalar(.6); g.add(inner);
      const c = HOUSE_COLORS[i % HOUSE_COLORS.length];
      blob(inner, true,
        [BOX, c, 0, 1.5, 0, 5, 3, 4],
        [CONE, 0xbb4433, 0, 4.2, 0, 4.4, 2.4, 3.6, 0, Math.PI / 4, 0], // roof
        [BOX, 0x775533, 0, 1, 2.05, 1.4, 2, .2], // door
        [BOX, 0x996644, 1.5, 4.3, -.9, .7, 1.8, .7]); // chimney
      if (level.evening) { // glowing windows in the evening level: one merged mesh
        const wg = mergeMesh([[-1.5, 1.8], [1.5, 1.8]].map(([wx, wy]) => ({ geo: BOX, color: 0xffdd66, mat: M4(wx, wy, 2.02, 1.1, .9, .12) })));
        wg.material = GLOW; inner.add(wg);
      }
      // family: 2 round figures by the door (one merged mesh each)
      const family = [];
      [[-1.2, 0xffddbb], [1.2, 0xeeaa77]].forEach(([fx, fc], j) => {
        const f = new THREE.Group(); f.position.set(fx, 0, 2.8);
        blob(f, false, [SPH, fc, 0, .7, 0, .55, .7, .5], [SPH, fc, 0, 1.5, 0, .35]);
        g.add(f); family.push(f);
      });
      // ring in front of the house
      const ringDir = new THREE.Vector2(-h.pos[0] - level.dairy[0], -h.pos[1] - level.dairy[1]);
      ringDir.normalize();
      const ringPos = new THREE.Vector3(h.pos[0] + ringDir.x * 5.5, .3, h.pos[1] + ringDir.y * 5.5);
      const ring = new THREE.Mesh(TOR, mat(0xffee33));
      ring.rotation.x = -Math.PI / 2; ring.position.copy(ringPos); ring.scale.setScalar(1.7); scene.add(ring);
      // floating order bubble: white rounded panel with the item inside
      const bubble = new THREE.Group(); bubble.position.set(h.pos[0], 8.5, h.pos[1]); bubble.scale.setScalar(1.5); scene.add(bubble);
      const puffs = blob(bubble, false,
        [SPH, 0xffffff, 0, 0, 0, 1.8, 1.4, .9], [SPH, 0xffffff, -1.3, -.3, 0, 1, 1, 1], [SPH, 0xffffff, 1.3, -.3, 0, 1, 1, 1]);
      const orderMeshes = h.orders.map((t, j) => {
        const item = makeItem(t); item.scale.setScalar(.8);
        item.position.x = (j - (h.orders.length - 1) / 2) * 1.3;
        bubble.add(item); return item;
      });
      return { g, ring, ringPos, bubble, puffs, orderMeshes, orders: h.orders.slice(), remaining: h.orders.length, family, done: false, jump: 0, hearts: 0, heartT: 0, px: h.pos[0], pz: h.pos[1] };
    });

    // ----- milk truck: starts on the road 6 units in front of the dairy, facing along it -----
    const truckObj = makeTruck();
    const truck = truckObj.group;
    truck.position.set(level.road[0][0] + d0.x * 6, 0, level.road[0][1] + d0.y * 6);
    truck.scale.setScalar(1.3); scene.add(truck);
    const wheels = truckObj.wheels;
    // soft shadow that follows the truck on the ground
    const truckShadow = new THREE.Group(); scene.add(truckShadow);
    blobShadow(truckShadow, 0, 0, 2.3, 3.6);
    // crates on the bed (collected up front, delivered from there): box + icon in one mesh each
    const allItems = houses.flatMap(h => h.orders);
    const crates = allItems.map((t, i) => {
      const iconM = M4(0, .7, 0, .45, .45, .45);
      const c = mergeMesh([
        { geo: BOX, color: CRATE_COLORS[t], mat: M4(0, .35, 0, .8) },
        ...itemParts(t).map(([g, col, x, y, z, sx, sy, sz]) => ({ geo: g, color: col, mat: iconM.clone().multiply(M4(x, y, z, sx, sy, sz)) })),
      ]);
      c.scale.setScalar(.5);
      const col = i % 2, row = Math.floor(i / 2);
      c.position.set(col ? .5 : -.5, row >= 2 ? .42 : .02, .1 - (row % 2) * .6);
      truckObj.bed.add(c); return { type: t, mesh: c, row };
    });

    // ----- wooden rail fences along the road -----
    makeFences(scene, road, level.narrow);

    // ----- cauliflower trees & hay bales -----
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const nearRoad = (x, z) => road.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 6) ||
      houses.some(h => Math.hypot(x - h.px, z - h.pz) < 9);
    const treePos = [], balePos = [];
    for (let i = 0; i < 20; i++) {
      const x = (rnd() - .5) * 90, z = -rnd() * 80 + 10;
      if (nearRoad(x, z)) continue;
      treePos.push([x, z]);
    }
    makeTrees(scene, treePos, rnd);
    for (let i = 0; i < 8; i++) {
      const x = (rnd() - .5) * 70, z = -rnd() * 70;
      if (nearRoad(x, z)) continue;
      balePos.push([x, z, rnd() * 3]);
    }
    const baleIM = new THREE.InstancedMesh(CYL, mat(0xe0c060), balePos.length);
    balePos.forEach(([x, z, r], i) => {
      dum.position.set(x, .8, z); dum.rotation.set(Math.PI / 2, 0, r); dum.scale.set(.8, 1.2, .8); dum.updateMatrix();
      baleIM.setMatrixAt(i, dum.matrix);
    });
    scene.add(baleIM);

    // ----- rocks, pebbles, puddles -----
    makeRocks(scene, rnd, nearRoad);
    makePebbles(scene, road, rnd, dum);
    const puddles = [];
    const puddleParts = [];
    for (let i = 0; i < 6; i++) {
      const x = (rnd() - .5) * 60, z = -rnd() * 60;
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
      const x = (rnd() - .5) * 70, z = -rnd() * 80 + 5;
      if (nearRoad(x, z)) continue;
      const g = makeCow(); g.position.set(x, 0, z); g.rotation.y = rnd() * Math.PI * 2; scene.add(g);
      blobShadow(g, 0, 0, 1.35, 1.7);
      cows.push({ mesh: g, jump: 0, spin: 0, baseRot: g.rotation.y });
    }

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

    // ----- yellow buttercup flowers: small field ones + big clusters near the camera -----
    makeFlowers(scene, rnd, nearRoad);
    makeBigFlowers(scene, road, rnd);

    // ----- state -----
    let heading = Math.atan2(-d0.x, -d0.y), speed = 0, remaining = crates.slice();
    const flying = []; // items in flight: {mesh, from, to, t, house}
    const hearts = []; // little red hearts floating up from delivered houses
    const puffs = []; // dust puffs behind the wheels
    const DUSTMAT = new THREE.MeshStandardMaterial({ color: 0xe9d6b2, transparent: true, opacity: .55, roughness: 1 });
    let puffT = 0;
    const nextHouse = () => houses.find(h => !h.done);
    let hud = '';
    let roll = 0, prevHeading = heading, bumpT = 0, wasOnRoad = true, prevHits = 0;

    // low chase camera behind the truck, looking far ahead down the road
    const camDesired = new THREE.Vector3(), lookPt = new THREE.Vector3();
    function chase() {
      const fx = -Math.sin(heading), fz = -Math.cos(heading);
      camDesired.set(truck.position.x - fx * 13, 6.5, truck.position.z - fz * 13);
      api.camera.position.lerp(camDesired, .06);
      lookPt.set(truck.position.x + fx * 8, 1, truck.position.z + fz * 8);
      api.camera.lookAt(lookPt);
    }
    // place the camera right away so the first frame is already behind the truck
    {
      const fx = -Math.sin(heading), fz = -Math.cos(heading);
      api.camera.position.set(truck.position.x - fx * 13, 6.5, truck.position.z - fz * 13);
      api.camera.lookAt(truck.position.x + fx * 8, 1, truck.position.z + fz * 8);
    }

    // how much of a point is on road? (returns true near any road segment)
    const onRoad = (x, z) => {
      for (let i = 0; i < road.length - 1; i++) {
        const [x1, z1] = road[i], [x2, z2] = road[i + 1];
        const dx = x2 - x1, dz = z2 - z1;
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t)) < 2.6) return true;
      }
      return false;
    };
    const inPuddle = (x, z) => puddles.some(p => Math.hypot(x - p.x, z - p.z) < p.r);
    const inMud = (x, z) => (level.mud || []).some(([mx, mz, mr]) => Math.hypot(x - mx, z - mz) < mr);

    // delivery: hop the crate in an arc to the house bubble
    function deliver(house) {
      const want = house.orders[0];
      const idx = Math.max(0, remaining.findIndex(c => c.type === want));
      const [item] = remaining.splice(idx, 1);
      truckObj.bed.remove(item.mesh); scene.add(item.mesh);
      item.mesh.position.copy(truckObj.bed.localToWorld(new THREE.Vector3(0, .5, 0)));
      flying.push({ mesh: item.mesh, from: item.mesh.position.clone(), to: new THREE.Vector3(house.px, 6, house.pz), t: 0, house });
      house.remaining--;
      house.orders = house.orders.slice(0, house.remaining);
      house.bubble.children.slice().forEach(o => { if (o !== house.puffs) house.bubble.remove(o); }); // drop old item meshes, keep the puffs
      house.orders.forEach((t, j) => {
        const it = makeItem(t); it.scale.setScalar(.8);
        it.position.x = (j - (house.orders.length - 1) / 2) * 1.3;
        house.bubble.add(it);
      });
      house.jump = 1;
      house.hearts = 5; house.heartT = 0; // family keeps waving & hearts float up for a few seconds
      api.sfx('pick');
      api.burst(house.ringPos.clone().setY(1), [0xffcc00, 0xff8844, 0xffffff], 24);
      if (mooCd <= 0) { moo(); mooCd = 1; }
      hud = remaining.map(c => EMOJI[c.type]).join('');
      api.setHud(hud);
      if (!remaining.length) api.win();
    }

    // ----- sounds -----
    let mooCd = 0, baaCd = 0;
    const moo = () => { // low sawtooth slide
      const ac = api.audio; if (!ac) return;
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.linearRampToValueAtTime(90, t + .5);
      g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + .6);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .6);
    };
    const flap = () => api.melody([900, 1200], .05, 'square');
    api.setHud(remaining.map(c => EMOJI[c.type]).join(''));
    api.onTap((ray) => { // tap: cows moo & spin, sheep hop, everything else goes "flap"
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
        // --- driving: joystick is camera-relative (up = drive straight ahead) ---
        const mag = Math.hypot(input.x, input.y);
        if (mag > .05) {
          const fx = -Math.sin(heading), fz = -Math.cos(heading); // truck forward
          const wx = fx * input.y + Math.cos(heading) * input.x; // wanted world direction
          const wz = fz * input.y - Math.sin(heading) * input.x;
          const target = Math.atan2(-wx, -wz);
          let d = target - heading;
          while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
          heading += Math.max(-5 * dt, Math.min(5 * dt, d));
          let maxSpeed = 9.5;
          if (!onRoad(truck.position.x, truck.position.z)) maxSpeed *= .62;
          if (inPuddle(truck.position.x, truck.position.z)) { maxSpeed *= .7; if (Math.random() < dt * 8) api.burst(truck.position.clone().setY(.3), 0x8a6a40, 4); }
          if (inMud(truck.position.x, truck.position.z)) { maxSpeed *= .45; if (Math.random() < dt * 8) api.burst(truck.position.clone().setY(.3), 0x6a4526, 4); }
          speed += (maxSpeed - speed) * Math.min(1, dt * 4);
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
        if (api.hits > prevHits) { bumpT = .5; prevHits = api.hits; } // jolt on a bump into sheep/ducks/rocks
        bumpT = Math.max(0, bumpT - dt);
        truck.position.y = (Math.abs(Math.sin(api.time * 9)) * .07 + Math.sin(api.time * 25) * .015) * (speed > .5 ? 1 : 0)
          + Math.abs(Math.sin(bumpT * 14)) * bumpT * .4; // extra bob on bumps
        wheels.forEach(({ w, r }) => { w.rotation.x -= speed * dt / r; });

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
          if (h.jump > 0 || h.hearts > 0) { // family jumps & waves
            h.jump -= dt; h.hearts -= dt;
            h.family.forEach((f, j) => {
              f.position.y = Math.abs(Math.sin(api.time * 10 + j)) * .6;
              f.rotation.z = Math.sin(api.time * 12) * .3;
            });
            if (h.hearts > 0) { // little hearts float up from the house
              h.heartT -= dt;
              if (h.heartT <= 0) {
                h.heartT = .4;
                const hm = put(scene, SPH, 0xff3355, h.px + (Math.random() - .5) * 3, 3.5, h.pz + (Math.random() - .5) * 3, .22);
                hm.castShadow = false;
                hearts.push({ mesh: hm, life: 2 });
              }
            }
          } else h.family.forEach(f => { f.position.y = 0; f.rotation.z = 0; });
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
                g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .35);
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
          sheep.forEach(s => { if (truck.position.distanceTo(s.mesh.position) < 7) s.hop = .8; });
        }

        chase();
        truckShadow.position.set(truck.position.x, .16, truck.position.z);
        truckShadow.rotation.y = heading;
      },
      autoplay() {
        // steer toward the next house's ring; input is camera-relative, so
        // convert the world direction into the truck's frame (up = straight ahead)
        const nh = nextHouse(); if (!nh) return { x: 0, y: 0, action: false };
        let dx = nh.ringPos.x - truck.position.x, dz = nh.ringPos.z - truck.position.z;
        const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        return {
          x: dx * Math.cos(heading) - dz * Math.sin(heading),
          y: -dx * Math.sin(heading) - dz * Math.cos(heading),
          action: false,
        };
      },
    };
  },
});
