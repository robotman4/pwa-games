import { startGame, THREE } from '../../shared/engine.js';

// ---------- shared geometries & materials ----------
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPH = new THREE.SphereGeometry(1, 16, 12);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const CONE = new THREE.ConeGeometry(1, 1, 4);
const TOR = new THREE.TorusGeometry(1, .13, 10, 28);
const MATS = {};
const mat = c => MATS[c] || (MATS[c] = new THREE.MeshStandardMaterial({ color: c }));
// glowing window material for the evening level
const GLOW = new THREE.MeshStandardMaterial({ color: 0xffdd66, emissive: 0xffaa22, emissiveIntensity: 1 });
function put(parent, geo, c, x, y, z, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat(c));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  parent.add(m); return m; // no shadows by default: only tractor, houses & trees cast
}

// ---------- merged static meshes: many parts, ONE draw call (vertex colors) ----------
const VCMAT = new THREE.MeshStandardMaterial({ vertexColors: true });
function M4(x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
function mergeMesh(parts) { // parts: {geo, color, mat:Matrix4}
  let vc = 0, ic = 0;
  parts.forEach(p => { vc += p.geo.attributes.position.count; ic += p.geo.index.count; });
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3), idx = new Uint16Array(ic);
  const c = new THREE.Color(), v = new THREE.Vector3(), nrm = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const p of parts) {
    c.set(p.color); nrm.getNormalMatrix(p.mat);
    const gp = p.geo.attributes.position, gn = p.geo.attributes.normal, gi = p.geo.index;
    for (let i = 0; i < gp.count; i++) {
      v.fromBufferAttribute(gp, i).applyMatrix4(p.mat);
      pos[(vo + i) * 3] = v.x; pos[(vo + i) * 3 + 1] = v.y; pos[(vo + i) * 3 + 2] = v.z;
      v.fromBufferAttribute(gn, i).applyMatrix3(nrm).normalize();
      nor[(vo + i) * 3] = v.x; nor[(vo + i) * 3 + 1] = v.y; nor[(vo + i) * 3 + 2] = v.z;
      col[(vo + i) * 3] = c.r; col[(vo + i) * 3 + 1] = c.g; col[(vo + i) * 3 + 2] = c.b;
    }
    for (let i = 0; i < gi.count; i++) idx[io + i] = gi.getX(i) + vo;
    vo += gp.count; io += gi.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return new THREE.Mesh(g, VCMAT);
}
// blob: merged static mesh in one draw call; parts are [geo, color, x,y,z, sx,sy,sz, rx,ry,rz]
function blob(parent, shadow, ...parts) {
  const m = mergeMesh(parts.map(p => ({ geo: p[0], color: p[1], mat: M4(...p.slice(2)) })));
  m.castShadow = shadow; parent.add(m); return m;
}

// ---------- item shapes: milk bottle, egg basket, hay bale ----------
function itemParts(type) { // local parts [geo, color, x, y, z, sx, sy, sz] — merged into one mesh
  if (type === 'milk') return [
    [CYL, 0xffffff, 0, .5, 0, .32, 1, .32],
    [CYL, 0xffffff, 0, 1.08, 0, .15, .3, .15],
    [CYL, 0x4499ff, 0, 1.25, 0, .17, .1, .17],
  ];
  if (type === 'eggs') return [
    [CYL, 0xc08a4a, 0, .16, 0, .5, .32, .5],
    ...[[-.2, .12], [.2, .12], [0, -.22], [0, .25]].map(([x, z]) => [SPH, 0xfff6e6, x, .38, z, .16, .2, .16]),
  ];
  return [
    [BOX, 0xe8c34a, 0, .4, 0, .95, .75, .6],
    [BOX, 0xc79a2e, 0, .4, 0, .99, .1, .64],
  ];
}
function makeItem(type) { // one merged mesh per item
  return mergeMesh(itemParts(type).map(([g, c, x, y, z, sx, sy, sz]) => ({ geo: g, color: c, mat: M4(x, y, z, sx, sy, sz) })));
}
const EMOJI = { milk: '🥛', eggs: '🥚', hay: '🌾' };
const CRATE_COLORS = { milk: 0xffffff, eggs: 0xffe9b0, hay: 0xd8b04a };

// ---------- level data ----------
// house: [x, z] with orders; road: points; stream: optional [x1,z1,x2,z2] strip with bridge; sheep: wandering.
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
    mud: [[10, -27, 3.5], [2, -42, 4], [-8, -58, 3.5]], // sticky mud: 30% speed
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
  id: 'moo-moo-delivery', title: 'Moo-Moo Delivery', icon: '🚜', action: '📯', levels,
  build(api, level, index) {
    const { scene } = api;
    if (level.evening) scene.background = new THREE.Color(0xff9950); // warm sunset

    // ----- ground -----
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), mat(0x7ccf5a));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    // ----- dirt road from points: wide sandy road with a lighter middle stripe -----
    // one InstancedMesh for road boxes, stripe boxes, corner discs and stripe discs
    const road = level.road;
    const d0 = new THREE.Vector2(road[1][0] - road[0][0], road[1][1] - road[0][1]).normalize();
    const dum = new THREE.Object3D(), nSeg = road.length - 1;
    const roadIM = new THREE.InstancedMesh(BOX, mat(0xd9b47a), nSeg);
    const stripeIM = new THREE.InstancedMesh(BOX, mat(0xeccf9c), nSeg);
    const discIM = new THREE.InstancedMesh(CYL, mat(0xd9b47a), road.length);
    const sdiscIM = new THREE.InstancedMesh(CYL, mat(0xeccf9c), road.length);
    for (let i = 0; i < nSeg; i++) {
      const [x1, z1] = road[i], [x2, z2] = road[i + 1];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      dum.position.set((x1 + x2) / 2, .05, (z1 + z2) / 2); dum.rotation.set(0, Math.atan2(dx, dz), 0);
      dum.scale.set(5.5, .1, len + 5.5); dum.updateMatrix(); roadIM.setMatrixAt(i, dum.matrix);
      dum.position.y = .11; dum.scale.set(2.2, .12, len + 5.5); dum.updateMatrix(); stripeIM.setMatrixAt(i, dum.matrix);
    }
    road.forEach(([x, z], i) => { // round discs at every road point so bends have no box seams
      dum.rotation.set(0, 0, 0);
      dum.position.set(x, .05, z); dum.scale.set(2.75, .1, 2.75); dum.updateMatrix(); discIM.setMatrixAt(i, dum.matrix);
      dum.position.set(x, .11, z); dum.scale.set(1.1, .13, 1.1); dum.updateMatrix(); sdiscIM.setMatrixAt(i, dum.matrix);
    });
    scene.add(roadIM, stripeIM, discIM, sdiscIM);

    // ----- soft green hills around the edges + ponds: one merged mesh, no shadows -----
    const HILL_G = [0x69bd4c, 0x8ad868, 0x59ad41, 0x74c957];
    const landParts = [[-48, -75], [42, -85], [-55, 0], [52, -25], [-25, -95], [30, 18], [-45, -40]]
      .map(([hx, hz], i) => [SPH, HILL_G[i % HILL_G.length], hx, 0, hz, 16 + (i % 3) * 5, 5 + (i % 2) * 2, 13]);
    [[-19, 11, 4.5, 3.2], [25, -31, 3.5, 2.6]].forEach(([px, pz, rx, rz]) => landParts.push([SPH, 0x4aa8e8, px, .02, pz, rx, .06, rz]));
    blob(scene, false, ...landParts);

    // ----- streams + bridges -----
    const streams = level.streams || (level.stream ? [level.stream] : []);
    const bridges = level.bridges || (level.bridge ? [level.bridge] : []);
    const waterParts = streams.map(([x1, z1, x2, z2]) => [BOX, 0x4aa8e8, (x1 + x2) / 2, .02, (z1 + z2) / 2, 5, .06, Math.hypot(x2 - x1, z2 - z1), 0, Math.atan2(x2 - x1, z2 - z1), 0]);
    bridges.forEach(([bx, bz]) => waterParts.push([BOX, 0x9a6a3a, bx, .12, bz, 5, .2, 7], [BOX, 0x7a5230, bx - 2.4, .5, bz, .2, .8, 7], [BOX, 0x7a5230, bx + 2.4, .5, bz, .2, .8, 7]));
    if (waterParts.length) blob(scene, false, ...waterParts);

    // ----- mud patches: brown flat discs with bubbly spheres, slow the tractor to 30% -----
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

    // ----- dairy (start): white barn with big milk bottle on the roof, off to the side of the road -----
    const dairy = new THREE.Group();
    const [dx0, dz0] = level.dairy; dairy.position.set(dx0 - d0.y * 11, 0, dz0 + d0.x * 11); scene.add(dairy);
    blob(dairy, true,
      [BOX, 0xf5f5f0, 0, 2, -4, 8, 4, 6],
      [CONE, 0xdd4444, 0, 5, -4, 6.4, 2.4, 5, 0, Math.PI / 4, 0], // roof
      [BOX, 0x885522, 0, 1.4, -1, 2.2, 2.8, .3]); // door
    const roofBottle = makeItem('milk'); roofBottle.scale.setScalar(2.2);
    roofBottle.position.set(0, 6.2, -4); dairy.add(roofBottle);
    const dairyRing = new THREE.Mesh(TOR, mat(0xffffff));
    dairyRing.rotation.x = -Math.PI / 2; dairyRing.position.set(dairy.position.x + 3, .3, dairy.position.z + 3);
    dairyRing.scale.setScalar(1.6); scene.add(dairyRing);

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
      const ringDir = new THREE.Vector2(-h.pos[0] - dx0, -h.pos[1] - dz0); // roughly toward dairy
      ringDir.normalize();
      const ringPos = new THREE.Vector3(h.pos[0] + ringDir.x * 5.5, .3, h.pos[1] + ringDir.y * 5.5);
      const ring = new THREE.Mesh(TOR, mat(0xffee33));
      ring.rotation.x = -Math.PI / 2; ring.position.copy(ringPos); ring.scale.setScalar(1.7); scene.add(ring);
      // floating order bubble: white rounded panel with the item inside, 1.5x so it reads from high up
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

    // ----- tractor with trailer: starts on the road 6 units in front of the dairy, facing along it -----
    const tractor = new THREE.Group();
    tractor.position.set(level.road[0][0] + d0.x * 6, 0, level.road[0][1] + d0.y * 6);
    tractor.scale.setScalar(1.3); scene.add(tractor);
    blob(tractor, true, // body + hood (front is -Z), cab & windows, exhaust pipe — one merged mesh
      [BOX, 0xdd3333, 0, .75, -.5, 1.5, .9, 2.8],
      [BOX, 0xdd3333, 0, .9, 1.1, 1.6, .9, 1.4],
      [BOX, 0xdd3333, 0, 1.75, 1.1, 1.4, 1.2, 1.3],
      [BOX, 0x9fd8ff, 0, 1.85, .42, 1.1, .7, .1],
      [BOX, 0x9fd8ff, 0, 1.85, 1.78, 1.1, .7, .1],
      [CYL, 0x555555, .5, 1.7, -1.3, .1, 1.1, .1]);
    const wheels = [];
    [[-1.0, 1.0, .7], [1.0, 1.0, .7]].forEach(([wx, wz, r]) => {
      const w = put(tractor, CYL, 0x222222, wx, r, wz, r, .45, r); w.rotation.z = Math.PI / 2; w.castShadow = true; wheels.push({ w, r });
    });
    [[-.85, -1.1, .45], [.85, -1.1, .45]].forEach(([wx, wz, r]) => {
      const w = put(tractor, CYL, 0x222222, wx, r, wz, r, .4, r); w.rotation.z = Math.PI / 2; w.castShadow = true; wheels.push({ w, r });
    });
    // trailer behind (bed + wheels merged, they don't turn)
    const trailer = new THREE.Group(); trailer.position.set(0, 0, 2.7); tractor.add(trailer);
    blob(trailer, false,
      [BOX, 0x88aa44, 0, .5, 0, 1.8, .3, 2.4],
      [CYL, 0x222222, -.9, .4, 0, .4, .2, .4, 0, 0, Math.PI / 2],
      [CYL, 0x222222, .9, .4, 0, .4, .2, .4, 0, 0, Math.PI / 2]);
    // crates on trailer (collected up front, delivered from here): box + icon in one mesh each
    const allItems = houses.flatMap(h => h.orders);
    const crates = allItems.map((t, i) => {
      const iconM = M4(0, .7, 0, .45, .45, .45);
      const c = mergeMesh([
        { geo: BOX, color: CRATE_COLORS[t], mat: M4(0, .35, 0, .8) },
        ...itemParts(t).map(([g, col, x, y, z, sx, sy, sz]) => ({ geo: g, color: col, mat: iconM.clone().multiply(M4(x, y, z, sx, sy, sz)) })),
      ]);
      const col = i % 2, row = Math.floor(i / 2);
      c.position.set(col ? .45 : -.45, .65, -.8 + row * .8);
      trailer.add(c); return { type: t, mesh: c, row };
    });

    // ----- fence posts along parts of the road: ONE InstancedMesh for all posts -----
    const fencePos = [];
    for (let i = 0; i < road.length - 1; i += 1) {
      const [x1, z1] = road[i], [x2, z2] = road[i + 1];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      (level.narrow ? [3.0, -3.0] : [3.4]).forEach(s => {
        const nx = -dz / len * s, nz = dx / len * s;
        const n = Math.floor(len / (level.narrow ? 2 : 3));
        for (let k = 0; k <= n; k++) fencePos.push([x1 + dx * (k / n) + nx, z1 + dz * (k / n) + nz]);
      });
    }
    const fenceIM = new THREE.InstancedMesh(BOX, mat(0xffffff), fencePos.length);
    fencePos.forEach(([px, pz], i) => {
      dum.position.set(px, .5, pz); dum.rotation.set(0, 0, 0); dum.scale.set(.18, 1, .18); dum.updateMatrix();
      fenceIM.setMatrixAt(i, dum.matrix);
    });
    scene.add(fenceIM);

    // ----- trees (one InstancedMesh for trunks, one for crowns) & hay bales (one) -----
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const nearRoad = (x, z) => road.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 6) ||
      houses.some(h => Math.hypot(x - h.px, z - h.pz) < 9);
    const treePos = [], balePos = [];
    for (let i = 0; i < 26; i++) {
      const x = (rnd() - .5) * 90, z = -rnd() * 80 + 10;
      if (nearRoad(x, z)) continue;
      treePos.push([x, z]);
    }
    const trunkIM = new THREE.InstancedMesh(CYL, mat(0x8a6238), treePos.length);
    const crownIM = new THREE.InstancedMesh(SPH, mat(0x3faa44), treePos.length);
    treePos.forEach(([x, z], i) => {
      dum.rotation.set(0, 0, 0);
      dum.position.set(x, 1, z); dum.scale.set(.35, 2, .35); dum.updateMatrix(); trunkIM.setMatrixAt(i, dum.matrix);
      dum.position.set(x, 2.8, z); dum.scale.set(1.6, 1.8, 1.6); dum.updateMatrix(); crownIM.setMatrixAt(i, dum.matrix);
    });
    trunkIM.castShadow = crownIM.castShadow = true; // only tractor, houses & trees cast shadows
    scene.add(trunkIM, crownIM);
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

    // ----- puddles on the grass: one merged mesh -----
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
      blob(s, false, // fluffy body, head, tuft & 4 legs in one draw call
        [SPH, 0xfafafa, 0, .8, 0, .8, .65, .9], [SPH, 0x443333, 0, 1, -.95, .35], [SPH, 0xfafafa, 0, 1.35, -.9, .2],
        ...[[-.4, .5], [.4, .5], [-.4, -.5], [.4, -.5]].map(([lx, lz]) => [CYL, 0x443333, lx, .3, lz, .1, .6, .1]));
      return { mesh: s, home: new THREE.Vector2(x, z), dir: Math.random() * Math.PI * 2, timer: Math.random() * 2, bounce: 0, hop: 0 };
    });

    // ----- black & white cows standing in the fields (2–4 per level): one merged mesh each -----
    const COW_PARTS = [
      [BOX, 0xf5f5f5, 0, 1.1, 0, 1.1, .9, 1.7], // body
      [BOX, 0x222222, 0, 1.2, .35, 1.14, .55, .6], // spot on the back
      [BOX, 0x222222, 0, .95, -.55, 1.14, .5, .5], // spot on the side
      [BOX, 0xf5f5f5, 0, 1.55, -1.15, .6, .55, .6], // head
      [BOX, 0xff99aa, 0, 1.4, -1.5, .42, .26, .14], // pink nose
      [BOX, 0x222222, -.36, 1.75, -1.15, .16, .3, .16], // ear
      [BOX, 0x222222, .36, 1.75, -1.15, .16, .3, .16], // ear
      [BOX, 0xffaacc, 0, .6, .7, .4, .25, .4], // udder
      ...[[-.4, .55], [.4, .55], [-.4, -.6], [.4, -.6]].map(([lx, lz]) => [BOX, 0x333333, lx, .35, lz, .18, .7, .18]),
      [BOX, 0x333333, 0, 1.2, .95, .08, .5, .08], // tail
    ];
    const cows = [];
    const cowCount = 2 + (index % 3);
    let cowTries = 0;
    while (cows.length < cowCount && cowTries++ < 80) {
      const x = (rnd() - .5) * 70, z = -rnd() * 80 + 5;
      if (nearRoad(x, z)) continue;
      const g = blob(scene, false, ...COW_PARTS); g.position.set(x, 0, z); g.rotation.y = rnd() * Math.PI * 2;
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
      [CONE, 0xff8820, 0, .95, -.55, .09, .25, .09, -Math.PI / 2, 0, 0],
      [CONE, 0xff5533, 0, 1.22, -.3, .09, .22, .09]);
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
          [CONE, 0xff8820, 0, .7, -.48, .08, .2, .08, -Math.PI / 2, 0, 0]);
        const w1 = put(d, BOX, 0xf0c830, -.37, .4, 0, .12, .26, .36);
        const w2 = put(d, BOX, 0xf0c830, .37, .4, 0, .12, .26, .36);
        d.rotation.y = Math.atan2(grp.bx - grp.ax, grp.bz - grp.az); // face along the crossing
        scene.add(d);
        grp.units.push({ mesh: d, off: k * .9, w1, w2, quack: 0 });
      }
      return grp;
    });

    // ----- bouncing arrow over the next house -----
    const arrow = new THREE.Group(); scene.add(arrow);
    blob(arrow, false,
      [CONE, 0xff3355, 0, .6, 0, .5, 1, .5, Math.PI, 0, 0],
      [BOX, 0xff3355, 0, 1.3, 0, .35, .8, .35]);

    // ----- smoke puffs -----
    const smoke = [];
    let smokeT = 0;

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

    // ----- flowers: one InstancedMesh of tiny colored spheres in patches -----
    const flowerMat = new THREE.MeshStandardMaterial({ roughness: .8 });
    const flowers = new THREE.InstancedMesh(SPH, flowerMat, 120);
    const dummy = new THREE.Object3D(), FLOWER_C = [0xff6688, 0xffcc33, 0xff8833, 0xffffff, 0xcc66ff];
    let fi = 0;
    for (let p = 0; p < 12 && fi < 120; p++) {
      const x = (rnd() - .5) * 80, z = -rnd() * 75 + 8;
      if (nearRoad(x, z)) continue;
      for (let k = 0; k < 10 && fi < 120; k++, fi++) {
        dummy.position.set(x + (rnd() - .5) * 3.5, .18, z + (rnd() - .5) * 3.5);
        dummy.scale.setScalar(.14 + rnd() * .1); dummy.updateMatrix();
        flowers.setMatrixAt(fi, dummy.matrix);
        flowers.setColorAt(fi, new THREE.Color(FLOWER_C[(rnd() * FLOWER_C.length) | 0]));
      }
    }
    flowers.count = fi; flowers.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
    scene.add(flowers);

    // ----- state -----
    let heading = Math.atan2(-d0.x, -d0.y), speed = 0, remaining = crates.slice();
    const flying = []; // items in flight: {mesh, from, to, t, house}
    const hearts = []; // little red hearts floating up from delivered houses
    const nextHouse = () => houses.find(h => !h.done);
    let hud = '';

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
      trailer.remove(item.mesh); scene.add(item.mesh);
      item.mesh.position.copy(trailer.localToWorld(new THREE.Vector3(0, 1, 0)));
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

    api.setHud(remaining.map(c => EMOJI[c.type]).join(''));
    api.follow(tractor, new THREE.Vector3(0, 18, 14), .06);

    return {
      update(dt, input) {
        // HUD: one emoji per item still to deliver — set every frame so it's never empty
        api.setHud(remaining.map(c => EMOJI[c.type]).join(''));
        // --- driving: joystick direction is a world direction relative to camera ---
        const mag = Math.hypot(input.x, input.y);
        if (mag > .05) {
          const target = Math.atan2(-input.x, input.y); // tractor forward is -Z
          let d = target - heading;
          while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
          heading += Math.max(-4 * dt, Math.min(4 * dt, d));
          let maxSpeed = 7;
          if (!onRoad(tractor.position.x, tractor.position.z)) maxSpeed *= .5;
          if (inPuddle(tractor.position.x, tractor.position.z)) { maxSpeed *= .6; if (Math.random() < dt * 8) api.burst(tractor.position.clone().setY(.3), 0x8a6a40, 4); }
          if (inMud(tractor.position.x, tractor.position.z)) { maxSpeed *= .3; if (Math.random() < dt * 8) api.burst(tractor.position.clone().setY(.3), 0x6a4526, 4); }
          speed += (maxSpeed - speed) * Math.min(1, dt * 4);
        } else speed *= Math.max(0, 1 - dt * 5);
        tractor.position.x -= Math.sin(heading) * speed * dt;
        tractor.position.z -= Math.cos(heading) * speed * dt;
        tractor.rotation.y = heading;
        tractor.position.y = (Math.abs(Math.sin(api.time * 9)) * .07 + Math.sin(api.time * 25) * .015) * (speed > .5 ? 1 : 0); // suspension bounce while driving
        wheels.forEach(({ w, r }) => { w.rotation.x -= speed * dt / r; });

        // exhaust smoke
        smokeT -= dt;
        if (smokeT <= 0 && speed > .5) {
          smokeT = .3;
          const p = put(scene, SPH, 0xdddddd, 0, 0, 0, .2); p.castShadow = false;
          p.position.copy(tractor.localToWorld(new THREE.Vector3(.5, 2.35, -1.3)));
          smoke.push({ mesh: p, life: 1 });
        }
        for (let i = smoke.length - 1; i >= 0; i--) {
          const s = smoke[i]; s.life -= dt * 1.5; s.mesh.position.y += dt * 2; s.mesh.scale.setScalar(Math.max(.05, s.life) * .25);
          if (s.life <= 0) { scene.remove(s.mesh); smoke.splice(i, 1); }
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
          if (!h.done && h === nh && Math.hypot(tractor.position.x - h.ringPos.x, tractor.position.z - h.ringPos.z) < 2.6) {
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

        // --- arrow over next house ---
        if (nh) {
          arrow.visible = true;
          arrow.position.set(nh.px, 9.5 + Math.abs(Math.sin(api.time * 4)) * .8, nh.pz);
          arrow.rotation.y += dt * 2;
        } else arrow.visible = false;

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
          if (tractor.position.distanceTo(d) < 1.6 && api.hit()) {
            s.bounce = .6; s.dir = Math.atan2(d.x - tractor.position.x, d.z - tractor.position.z);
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
        if (!chickenState.found && tractor.position.distanceTo(chicken.position) < 2.2) {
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
            if (u.quack <= 0 && tractor.position.distanceTo(u.mesh.position) < 1.5 && api.hit()) {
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
          api.burst(tractor.position.clone().setY(2.5), 0xffee66, 8);
          cows.forEach(c => { if (tractor.position.distanceTo(c.mesh.position) < 7) { c.jump = 1; if (mooCd <= 0) { moo(); mooCd = .8; } } });
          sheep.forEach(s => { if (tractor.position.distanceTo(s.mesh.position) < 7) s.hop = .8; });
        }

        api.follow(tractor, new THREE.Vector3(0, 18, 14), .06);
      },
      autoplay() {
        // steer straight at the next house's ring
        const nh = nextHouse(); if (!nh) return { x: 0, y: 0, action: false };
        const dx = nh.ringPos.x - tractor.position.x, dz = nh.ringPos.z - tractor.position.z, l = Math.hypot(dx, dz) || 1;
        return { x: dx / l, y: -dz / l, action: false };
      },
    };
  },
});