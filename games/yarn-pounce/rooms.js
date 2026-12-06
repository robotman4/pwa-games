import { THREE as T } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { HALF, ROOM, DOOR_W } from './levels.js';
import { plushAt, catTree, makeChair, sofa, roundTable, bookshelf, hangingPlants, pouf, roundRug } from './furniture.js';

// Task 012: every level a different cozy place in the house.
export const THEMES = ['living', 'living', 'kitchen', 'kitchen', 'bedroom', 'bedroom', 'sunroom', 'sunroom', 'living', 'living'];
export const ROOM_BG = { living: 0xf6ead8, kitchen: 0xf3f1df, bedroom: 0xf8e9ee, sunroom: 0xedf5f0 };

const P = {
  living:  { wall: 0xe9e4cf, wainscot: 0xd3ccb0, floor: 0xe2c39a, plank: 0xc7a276 },
  kitchen: { wall: 0xddebd9, wainscot: 0xfbf7ea, check: [0xf3ead6, 0xa9c3ab] },
  bedroom: { wall: 0xf4dee3, wainscot: 0xfbf3f0, floor: 0xe9cba6, plank: 0xd3ab82 },
  sunroom: { wall: 0xd9ecef, wainscot: 0xfbf7ea, check: [0xf1ece0, 0xcfdde2] },
};

export function buildRoom(scene, ctx, theme) {
  const { std, mesh, solid, rand } = ctx;
  const night = !!ctx.night;
  const p = P[theme];
  // sunroom: three big floor-to-almost-ceiling windows; every other room: two cosy windows
  const wins = theme === 'sunroom'
    ? [{ x: -8, w: 6.4, y0: .45, y1: 4.7 }, { x: 0, w: 6.4, y0: .45, y1: 4.7 }, { x: 8, w: 6.4, y0: .45, y1: 4.7 }]
    : [{ x: -5, w: 5.4, y0: 1.4, y1: 4.6 }, { x: 3, w: 5.4, y0: 1.4, y1: 4.6 }];
  const patches = theme === 'sunroom' ? [-8, 0, 8] : [-5, 3];

  // ---------- floor: warm planks (living/bedroom) or checkered tiles (kitchen/sunroom) ----------
  const floor = mesh(new T.PlaneGeometry(ROOM + 6, ROOM + 6), std(p.floor || p.check[0], { roughness: .8 }), 0, 0, 0);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  if (p.plank) {
    // thin darker seams between the planks
    const planks = new T.InstancedMesh(new T.BoxGeometry(.05, .02, ROOM + 6), std(p.plank, { roughness: .9 }), 7);
    const pm = new T.Matrix4();
    for (let i = 0; i < 7; i++) { pm.identity().setPosition((i - 3) * 4.2, .012, 0); planks.setMatrixAt(i, pm); }
    scene.add(planks);
  } else {
    // ONE instanced mesh for the whole checkered floor
    const n = 16, sz = (ROOM + 6) / n;
    const tiles = new T.InstancedMesh(new T.BoxGeometry(sz - .07, .02, sz - .07), std(0xffffff, { roughness: .8 }), n * n);
    const tm = new T.Matrix4(), tc = new T.Color();
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      tm.identity().setPosition((i - (n - 1) / 2) * sz, .012, (j - (n - 1) / 2) * sz);
      tiles.setMatrixAt(i * n + j, tm);
      tiles.setColorAt(i * n + j, tc.setHex((i + j) % 2 ? p.check[1] : p.check[0]));
    }
    tiles.receiveShadow = true; scene.add(tiles);
  }
  // warm sun patches under the windows
  const patchMat = new T.MeshBasicMaterial({ color: 0xfff3c0, transparent: true, opacity: .38, depthWrite: false });
  for (const px of night ? [] : patches) { // no sun patches after dark
    const q = mesh(new T.PlaneGeometry(5.4, 7), patchMat, px, .02, -7.5);
    q.rotation.x = -Math.PI / 2; q.rotation.z = .2;
  }

  // ---------- walls + wainscot + window openings with sky & leaves ----------
  const wallMat = std(p.wall), wainscotMat = std(p.wainscot);
  const seg = (x0, x1, y0, y1) => {
    if (x1 - x0 > .02 && y1 - y0 > .02)
      mesh(new T.BoxGeometry(x1 - x0, y1 - y0, .6), wallMat, (x0 + x1) / 2, (y0 + y1) / 2, -HALF - .3);
  };
  let cur = -HALF - 1;
  for (const o of wins) {
    seg(cur, o.x - o.w / 2, 0, 5);                    // full-height part left of the opening
    seg(o.x - o.w / 2, o.x + o.w / 2, 0, o.y0);       // below the opening
    seg(o.x - o.w / 2, o.x + o.w / 2, o.y1, 5);       // above the opening
    cur = o.x + o.w / 2;
  }
  seg(cur, HALF + 1, 0, 5);
  mesh(new T.BoxGeometry(.6, 5, ROOM + 2), wallMat, -HALF - .3, 2.5, 0);
  // right wall: open doorway to the hallway (task 013) — two segments + a lintel above the opening
  const segL = (ROOM + 2 - DOOR_W) / 2; // 12
  mesh(new T.BoxGeometry(.6, 5, segL), wallMat, HALF + .3, 2.5, -(DOOR_W / 2 + segL / 2));
  mesh(new T.BoxGeometry(.6, 5, segL), wallMat, HALF + .3, 2.5, DOOR_W / 2 + segL / 2);
  mesh(new T.BoxGeometry(.6, 1.4, DOOR_W + .4), wallMat, HALF + .3, 4.3, 0);
  // rounded doorway posts — cozy trim, also solid so nobody clips them
  const trimMat = std(0xfbf7ea);
  for (const s of [-1, 1]) {
    mesh(new RoundedBoxGeometry(.55, 3.7, .55, 2, .14), trimMat, HALF + .3, 1.85, s * (DOOR_W / 2 + .3));
    solid(HALF + .3, s * (DOOR_W / 2 + .3), .7, .6);
  }
  // wall collision: the kitten and the balls stay inside the home (doorways stay open)
  solid(0, -HALF - .3, ROOM + 2, .6); // back wall
  solid(-HALF - .3, 0, .6, ROOM + 2); // left wall
  solid(HALF + .3, -(DOOR_W / 2 + segL / 2), .6, segL); // right wall, below-door segment
  solid(HALF + .3, DOOR_W / 2 + segL / 2, .6, segL);   // right wall, above-door segment
  mesh(new T.BoxGeometry(ROOM + 2, 1.3, .16), wainscotMat, 0, .65, -HALF + .08); // wainscot strips
  mesh(new T.BoxGeometry(.16, 1.3, ROOM + 2), wainscotMat, -HALF + .08, .65, 0);
  mesh(new T.BoxGeometry(.16, 1.3, ROOM + 2), wainscotMat, HALF - .08, .65, 0);
  const frameMat = std(0xfbf7ea);
  for (const o of wins) {
    const cy = (o.y0 + o.y1) / 2, h = o.y1 - o.y0;
    for (const [ox, oy, w, hh] of [[0, h / 2 + .2, o.w + .4, .3], [0, -(h / 2 + .2), o.w + .4, .3],
      [-(o.w / 2 + .1), 0, .3, h + .3], [o.w / 2 + .1, 0, .3, h + .3], [0, 0, .16, h], [0, 0, o.w, .16]])
      mesh(new T.BoxGeometry(w, hh, .18), frameMat, o.x + ox, cy + oy, -HALF + .1);
  }
  // bright sky panels behind the openings + leafy clusters just outside
  const skyPanel = new T.InstancedMesh(new T.PlaneGeometry(wins[0].w, wins[0].y1 - wins[0].y0),
    new T.MeshBasicMaterial({ color: night ? 0x1a2a55 : 0xfef8dd }), wins.length);
  const spm = new T.Matrix4();
  wins.forEach((o, i) => { spm.identity().setPosition(o.x, (o.y0 + o.y1) / 2, -HALF - 1); skyPanel.setMatrixAt(i, spm); });
  scene.add(skyPanel);
  if (night) { // deep-blue evening sky: twinkling stars + a moon
    const stars = new T.InstancedMesh(new T.SphereGeometry(.06, 6, 5), new T.MeshBasicMaterial({ color: 0xfff6d8 }), wins.length * 12);
    const stm = new T.Matrix4();
    for (const o of wins) for (let i = 0; i < 12; i++) {
      stm.identity().setPosition(o.x + (rand() - .5) * (o.w - .8), o.y0 + .3 + rand() * (o.y1 - o.y0 - .6), -HALF - .88);
      stars.setMatrixAt(stars.count - 1 - i, stm);
    }
    scene.add(stars);
    mesh(new T.SphereGeometry(.55, 12, 10), new T.MeshBasicMaterial({ color: 0xfff3c4 }),
      wins[0].x + wins[0].w / 2 - 1.2, wins[0].y1 - .3, -HALF - .9);
  }
  const blobs = new T.InstancedMesh(new T.SphereGeometry(.55, 7, 6), std(night ? 0x3f5f47 : 0x77b25e, { roughness: .8 }), wins.length * 10);
  const bmm = new T.Matrix4(), bsc = new T.Vector3();
  let bi = 0;
  for (const o of wins) for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1, s = .6 + rand() * .8;
    bmm.compose(new T.Vector3(o.x + side * (o.w / 5 + rand() * o.w / 3), o.y0 + .2 + rand() * (o.y1 - o.y0 - .4), -HALF - .55),
      new T.Quaternion(), bsc.setScalar(s));
    blobs.setMatrixAt(bi++, bmm);
  }
  scene.add(blobs);

  // ---------- striped runner rug (in every room) ----------
  const stripes = new T.InstancedMesh(new T.BoxGeometry(2.3, .04, .78), std(0xffffff, { roughness: .95 }), 8);
  const sm = new T.Matrix4(), scol = new T.Color();
  const stripeCols = [0xf2a0b5, 0xfbf3dd];
  for (let i = 0; i < 8; i++) {
    sm.identity().setPosition(7.6, .02, -3.6 + i * .82);
    stripes.setMatrixAt(i, sm); stripes.setColorAt(i, scol.setHex(stripeCols[i % 2]));
  }
  stripes.receiveShadow = true; scene.add(stripes);

  // ---------- the themed furniture ----------
  const fx = { living: buildLiving, kitchen: buildKitchen, bedroom: buildBedroom, sunroom: buildSunroom }[theme](ctx);
  return Object.assign({ beam: { x: theme === 'sunroom' ? 0 : 3, z: -7.5 } }, fx);
}

// ---------- 1–2 & 9–10: the cozy living room (as before) ----------
function buildLiving(ctx) {
  const { scene, std, mesh, solid } = ctx;
  roundRug(ctx, -4, -6.5, 3, 0x9fb68f); // soft sage rug under the coffee table
  sofa(ctx);
  const { plush, plushEyes } = plushAt(ctx, -7.3, 1.75, -12.4); // napping on the sofa arm side
  roundTable(ctx, -4, -6.5);
  bookshelf(ctx);
  hangingPlants(ctx);
  const tree = catTree(ctx);
  const legPts = makeChair(ctx, 10, 3.5, -.5, 0x8a5a33, 0xf2efe0, 0x9fb68f, true);
  pouf(ctx, 2.5, 5.5, 0xf0d9b8);
  return { hide: { x0: -7.8, x1: -2.2, z: -12.4, frontZ: -8.9 }, legPts, plush, plushEyes, ...tree };
}

// ---------- 3–4: the kitchen — checkered floor, table & chairs, fridge with magnets, fruit bowl ----------
function buildKitchen(ctx) {
  const { scene, std, mesh, solid, rand } = ctx;
  // round table with a fruit bowl (where the coffee table used to be)
  const woodMat = std(0xc98b52, { roughness: .5 });
  const table = new T.Group(); table.position.set(-4, 0, -6.5); scene.add(table);
  const top = mesh(new T.CylinderGeometry(1.7, 1.7, .22, 22), woodMat, 0, 1.05, 0, table); top.castShadow = true;
  mesh(new T.CylinderGeometry(.3, .42, 1, 10), woodMat, 0, .5, 0, table);
  mesh(new T.CylinderGeometry(.9, 1, .14, 14), woodMat, 0, .07, 0, table);
  mesh(new T.CylinderGeometry(.62, .5, .3, 12), std(0xf5a8bc, { roughness: .8 }), 0, 1.3, 0, table); // fruit bowl
  const fruits = new T.InstancedMesh(new T.SphereGeometry(.17, 8, 6), std(0xffffff, { roughness: .5 }), 6);
  const fm = new T.Matrix4(), fc = new T.Color();
  const fruitCols = [0xf2955a, 0xe2574c, 0x7bd95a, 0xf5c74a, 0xa98ad6, 0xf2955a];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, r = i === 5 ? 0 : .3;
    fm.identity().setPosition(Math.cos(a) * r, 1.5 + (i === 5 ? .16 : 0), Math.sin(a) * r);
    fruits.setMatrixAt(i, fm); fruits.setColorAt(i, fc.setHex(fruitCols[i]));
  }
  table.add(fruits);
  solid(-4, -6.5, 3.2, 3.2);
  // two more chairs around the table
  makeChair(ctx, -4, -3.9, Math.PI, 0x8a5a33, 0xfbf3dd);
  makeChair(ctx, -6.9, -6.6, Math.PI / 2, 0x8a5a33, 0xfbf3dd);
  // fridge with colorful magnets (left wall, where the bookshelf used to be)
  const fridge = new T.Group(); fridge.position.set(-HALF + .95, 0, 2); scene.add(fridge);
  mesh(new RoundedBoxGeometry(1.5, 4.3, 2.9, 3, .12), std(0xe9f3ec, { roughness: .35 }), 0, 2.15, 0, fridge);
  mesh(new T.BoxGeometry(.05, .07, 2.7), std(0xc9d8cd), .76, 2.8, 0, fridge); // freezer door seam
  for (const hy of [1.9, 3.5]) mesh(new RoundedBoxGeometry(.1, .9, .14, 2, .04), std(0x9fb6a8), .78, hy, -.95, fridge);
  const mags = new T.InstancedMesh(new T.SphereGeometry(.11, 7, 6), std(0xffffff, { roughness: .4 }), 8);
  const mm = new T.Matrix4(), mc = new T.Color();
  const magCols = [0xe2574c, 0xf5c74a, 0x4d9de0, 0x7bd95a, 0xf27a9a, 0xb983ff, 0xf2955a, 0x5cc2b8];
  for (let i = 0; i < 8; i++) {
    mm.identity().setPosition(.79, 1.1 + rand() * 2.7, -1 + rand() * 2);
    mags.setMatrixAt(i, mm); mags.setColorAt(i, mc.setHex(magCols[i]));
  }
  fridge.add(mags);
  solid(-HALF + .95, 2, 1.9, 3.1);
  // counter with cabinet doors along the back wall (where the sofa used to be)
  const counter = new T.Group(); counter.position.set(-5, 0, -11.9); scene.add(counter);
  mesh(new RoundedBoxGeometry(5.8, 1.9, 2.4, 2, .08), std(0xf0e4ce), 0, .95, 0, counter);
  mesh(new RoundedBoxGeometry(6.2, .26, 2.7, 2, .08), std(0xc98b52, { roughness: .45 }), 0, 2.03, 0, counter);
  for (const dx of [-1.95, 0, 1.95]) mesh(new RoundedBoxGeometry(1.7, 1.4, .08, 2, .04), std(0xe4d4b8), dx, .95, 1.22, counter);
  solid(-5, -11.9, 6.2, 2.6);
  const { plush, plushEyes } = plushAt(ctx, -7, 2.6, -11.5); // plush cat naps on the counter
  hangingPlants(ctx);
  const tree = catTree(ctx);
  const legPts = makeChair(ctx, 10, 3.5, -.5, 0x8a5a33, 0xf2efe0, 0x9fb68f, true);
  pouf(ctx, 2.5, 5.5, 0xf5c74a);
  return { hide: { x0: -5.6, x1: -2.4, z: -6.5, frontZ: -3.6 }, legPts, plush, plushEyes, ...tree };
}

// ---------- 5–6: kid's bedroom — bed with patchwork quilt, toy box, rocket lamp, star rug ----------
function buildBedroom(ctx) {
  const { scene, std, mesh, solid } = ctx;
  // bed with patchwork quilt (where the sofa used to be); balls can nap underneath
  const bed = new T.Group(); bed.position.set(-5, 0, -11.9); scene.add(bed);
  const woodMat = std(0xc98b52, { roughness: .55 });
  for (const [lx, lz] of [[-3.05, -1.45], [3.05, -1.45], [-3.05, 1.45], [3.05, 1.45]])
    mesh(new T.CylinderGeometry(.13, .15, .55, 8), std(0x8a5a33), lx, .27, lz, bed);
  mesh(new RoundedBoxGeometry(6.7, 1, 3.3, 3, .1), woodMat, 0, 1.05, 0, bed);            // base
  mesh(new RoundedBoxGeometry(6.9, 2.4, .4, 2, .12), woodMat, 0, 2, -1.75, bed);          // headboard
  mesh(new RoundedBoxGeometry(6.3, .65, 3, 2, .15), std(0xfffdf2, { roughness: .9 }), 0, 1.87, 0, bed); // mattress
  const quilt = new T.InstancedMesh(new T.BoxGeometry(1.5, .1, 1.42), std(0xffffff, { roughness: .95 }), 8);
  const qm = new T.Matrix4(), qc = new T.Color();
  const quiltCols = [0xf27a9a, 0xf5c74a, 0x6aa6e0, 0x7bd95a, 0xa98ad6, 0x5cc2b8, 0xf2955a, 0xf5a8bc];
  let qi = 0;
  for (const qx of [-2.25, -.75, .75, 2.25]) for (const qz of [-.72, .72]) {
    qm.identity().setPosition(qx, 2.24, qz);
    quilt.setMatrixAt(qi, qm); quilt.setColorAt(qi, qc.setHex(quiltCols[qi])); qi++;
  }
  bed.add(quilt);
  mesh(new T.BoxGeometry(6.3, .9, .1), std(0xf5a8bc, { roughness: .95 }), 0, 1.75, 1.55, bed); // quilt drape
  mesh(new RoundedBoxGeometry(1.9, .5, 1.15, 2, .18), std(0xbcd8f0), -2.1, 2.35, -.8, bed);  // pillow
  solid(-5, -11.9, 7, 3.4);
  const { plush, plushEyes } = plushAt(ctx, -3.3, 2.7, -12.1); // plush cat naps on the bed
  // toy box with toys peeking out (where the coffee table used to be)
  const toybox = new T.Group(); toybox.position.set(-4, 0, -6.5); scene.add(toybox);
  mesh(new RoundedBoxGeometry(2.7, 1.5, 1.9, 2, .1), std(0xe2574c, { roughness: .5 }), 0, .75, 0, toybox);
  const lid = mesh(new RoundedBoxGeometry(2.8, .26, 2, 2, .08), std(0xc9453c, { roughness: .5 }), 0, 1.85, -.8, toybox);
  lid.rotation.x = -1;
  mesh(new T.SphereGeometry(.3, 10, 8), std(0x7bd95a), -.6, 1.6, .2, toybox);
  const blk = mesh(new RoundedBoxGeometry(.5, .5, .5, 2, .06), std(0xf5c74a), .5, 1.6, 0, toybox); blk.rotation.y = .4;
  mesh(new T.SphereGeometry(.26, 10, 8), std(0x6aa6e0), 1, 1.55, .5, toybox);
  solid(-4, -6.5, 2.9, 2.1);
  // star rug: lavender round rug + flat golden stars (one instanced extruded star)
  roundRug(ctx, 1.5, -4, 3.2, 0xc9b4e4);
  const star = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? .24 : .55, a = i / 10 * Math.PI * 2 - Math.PI / 2;
    if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starsMesh = new T.InstancedMesh(new T.ExtrudeGeometry(star, { depth: .05, bevelEnabled: false }),
    std(0xf5c74a, { emissive: 0x6b5310, emissiveIntensity: .25, roughness: .7 }), 7);
  const stm = new T.Matrix4(), stq = new T.Quaternion(), ste = new T.Euler();
  [[1.5, -4], [.2, -2.7], [2.9, -3], [0, -5.3], [3, -5.4], [1.7, -1.6], [3.4, -4.4]].forEach(([x, z], i) => {
    ste.set(-Math.PI / 2, 0, i * 1.3); stm.compose(new T.Vector3(x, .03, z), stq.setFromEuler(ste), new T.Vector3(1, 1, 1));
    starsMesh.setMatrixAt(i, stm);
  });
  starsMesh.receiveShadow = true; scene.add(starsMesh);
  // rocket lamp glowing in the corner
  const lamp = new T.Group(); lamp.position.set(-11.6, 0, 8.6); scene.add(lamp);
  mesh(new T.CylinderGeometry(.5, .6, .16, 10), std(0x8a5a33), 0, .08, 0, lamp);
  mesh(new T.CylinderGeometry(.06, .08, 2.4, 8), std(0xb9a88f), 0, 1.3, 0, lamp);
  mesh(new T.CylinderGeometry(.32, .36, 1.1, 10), std(0xfffdf2, { roughness: .4 }), 0, 2.9, 0, lamp);
  mesh(new T.ConeGeometry(.32, .55, 10), new T.MeshStandardMaterial({ color: 0xf27a9a, emissive: 0xf27a9a, emissiveIntensity: .6, roughness: .4 }), 0, 3.7, 0, lamp);
  const fins = new T.InstancedMesh(new T.ConeGeometry(.16, .4, 4), std(0xe2574c, { roughness: .5 }), 3);
  const fmm = new T.Matrix4();
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2;
    fmm.makeRotationZ(.5).setPosition(Math.cos(a) * .34, 2.45, Math.sin(a) * .34);
    fins.setMatrixAt(i, fmm);
  }
  lamp.add(fins);
  const glow = mesh(new T.CircleGeometry(1.2, 18), new T.MeshBasicMaterial({ color: 0xffd9e8, transparent: true, opacity: .3, depthWrite: false }), 0, .03, 0, lamp);
  glow.rotation.x = -Math.PI / 2;
  solid(-11.6, 8.6, 1.3, 1.3);
  bookshelf(ctx);
  hangingPlants(ctx);
  const tree = catTree(ctx);
  const legPts = makeChair(ctx, 10, 3.5, -.5, 0x8a5a33, 0xf7d9e2, 0xf2a0b5, true);
  pouf(ctx, 2.5, 5.5, 0xc9b4e4);
  return { hide: { x0: -7.9, x1: -2.1, z: -12.5, frontZ: -9.7 }, legPts, plush, plushEyes, ...tree };
}

// ---------- 7–8: sunroom / conservatory — big windows, potted plants, wicker chairs ----------
function buildSunroom(ctx) {
  const { scene, std, mesh, solid, rand } = ctx;
  const wicker = std(0xd8b071, { roughness: 1 });
  const wickerD = std(0xc2985a, { roughness: 1, side: T.DoubleSide });
  // wicker chairs by the big windows
  const wickerChair = (x, z, rot) => {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    mesh(new T.CylinderGeometry(.95, .8, .62, 10), wicker, 0, .31, 0, g);
    mesh(new T.CylinderGeometry(.95, .95, 1.25, 10, 1, true, Math.PI / 2, Math.PI), wickerD, 0, .95, 0, g);
    mesh(new T.CylinderGeometry(.78, .78, .2, 10), std(0xf5c7d4, { roughness: .9 }), 0, .72, .05, g); // pink cushion
    solid(x, z, 2, 2);
    return g;
  };
  wickerChair(-6.3, -11, .55);
  wickerChair(-1.9, -11.3, -.45);
  const { plush, plushEyes } = plushAt(ctx, -6.3, 1.25, -11); // plush cat naps in a wicker chair
  // little wicker table with a vase of daisies — balls nap underneath
  // (kept well clear of the wicker chairs: no narrow pocket for a fleeing yarn ball)
  const table = new T.Group(); table.position.set(-4, 0, -6.0); scene.add(table);
  mesh(new T.CylinderGeometry(1.25, 1.25, .16, 12), wicker, 0, 1.02, 0, table);
  mesh(new T.CylinderGeometry(.32, .4, .9, 8), wicker, 0, .5, 0, table);
  mesh(new T.CylinderGeometry(.85, .9, .14, 12), wickerD, 0, .07, 0, table);
  mesh(new T.CylinderGeometry(.18, .22, .4, 10), std(0x9fc6d8), 0, 1.3, 0, table);
  const dGeo = new T.SphereGeometry(.16, 8, 6);
  for (let i = 0; i < 2; i++) {
    const a = i * 2.4 + .7;
    mesh(new T.CylinderGeometry(.02, .02, .45, 5), std(0x6fa05a), Math.cos(a) * .08, 1.65, Math.sin(a) * .08, table);
    const d = mesh(dGeo, std(0xfffdf2), Math.cos(a) * .12, 1.9, Math.sin(a) * .12, table); d.scale.y = .45;
    mesh(new T.SphereGeometry(.07, 6, 5), std(0xf5c74a), Math.cos(a) * .12, 1.97, Math.sin(a) * .12, table);
  }
  solid(-4, -6.0, 2.7, 2.7);
  // plants in pots around the room (pots + foliage + trunks: 3 instanced meshes total)
  const spots = [[-11.3, -5.6, 1], [-11.7, 6.4, 1.2], [6.9, -12.1, 1.1], [12.1, -.9, 1], [-9.6, 11.9, 1.4], [11.7, 8.9, 1.3]];
  const pots = new T.InstancedMesh(new T.CylinderGeometry(.5, .38, .72, 9), std(0xd96c3f, { roughness: .8 }), spots.length);
  const greens = [0x5f9e4f, 0x77b25e, 0x4c8a44, 0x8fc46e];
  const fol = new T.InstancedMesh(new T.SphereGeometry(.5, 8, 6), std(0xffffff, { roughness: .7 }), spots.length * 4);
  const trunks = new T.InstancedMesh(new T.CylinderGeometry(.07, .1, 1.3, 6), std(0x8a5a33), 2);
  const pm = new T.Matrix4(), pc = new T.Color(), offs = [[0, 1, 0, .62], [.35, .72, .15, .42], [-.32, .78, -.12, .4], [.05, .6, .32, .34]];
  let ti = 0;
  spots.forEach(([x, z, s], i) => {
    pm.identity().setPosition(x, .36 * s, z).scale(new T.Vector3(s, s, s));
    pots.setMatrixAt(i, pm);
    offs.forEach(([ox, oy, oz, r], k) => {
      pm.compose(new T.Vector3(x + ox * s, oy * s + .3, z + oz * s), new T.Quaternion(), new T.Vector3(r / .5 * s * .8, r / .5 * s * .8, r / .5 * s * .8));
      fol.setMatrixAt(i * 4 + k, pm); fol.setColorAt(i * 4 + k, pc.setHex(greens[(i + k) % 4]));
    });
    if (s > 1.2) { pm.identity().setPosition(x, 1.1 * s, z); trunks.setMatrixAt(ti++, pm); }
    solid(x, z, 1.3, 1.3);
  });
  scene.add(pots, fol, trunks);
  bookshelf(ctx);
  const tree = catTree(ctx);
  const legPts = makeChair(ctx, 10, 3.5, -.5, 0x8a5a33, 0xd8ecef, 0x8fc6cf, true);
  pouf(ctx, 2.5, 5.5, 0xfbf3dd);
  return { hide: { x0: -5.35, x1: -2.65, z: -6.0, frontZ: -3.3 }, legPts, plush, plushEyes, ...tree };
}