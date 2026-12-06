import { THREE as T } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { HALF } from './levels.js';

// Shared furniture builders, reused across the different rooms (task 012)
// with new colors and layouts. Each takes ctx = { scene, std, mesh, solid, rand }.

// sleeping plush cat (easter egg: winks when tapped) — placed on whatever furniture it naps on
export function plushAt(ctx, x, y, z) {
  const { scene, std, mesh } = ctx;
  const plush = new T.Group(); plush.position.set(x, y, z); scene.add(plush);
  const plushMat = std(0xe8cfa8);
  const body = mesh(new T.SphereGeometry(.55, 12, 10), plushMat, 0, 0, 0, plush); body.scale.set(1.3, .8, .9);
  mesh(new T.SphereGeometry(.38, 12, 10), plushMat, .6, .25, .1, plush);
  for (const s of [-1, 1]) mesh(new T.ConeGeometry(.14, .26, 6), plushMat, .6 + s * .22, .62, .05, plush);
  const plushEyes = [-1, 1].map(s => mesh(new T.BoxGeometry(.12, .03, .03), std(0x6b4a3a), .6 + s * .15, .3, .45, plush));
  mesh(new T.SphereGeometry(.16, 8, 6), std(0xd9b98c), -.8, .05, .2, plush); // tail
  return { plush, plushEyes };
}

// cat tree with dangling pompom — the bat-the-pompom easter egg lives in every room
export function catTree(ctx) {
  const { scene, std, mesh, solid } = ctx;
  const tree = new T.Group(); tree.position.set(10.5, 0, -9); scene.add(tree);
  const fuzzy = std(0xe0cba8, { roughness: 1 });
  mesh(new T.CylinderGeometry(1.5, 1.6, .3, 16), fuzzy, 0, .15, 0, tree);
  mesh(new T.CylinderGeometry(.42, .42, 2.6, 12), fuzzy, -.6, 1.6, 0, tree);
  mesh(new T.CylinderGeometry(.42, .42, 1.8, 12), fuzzy, .7, 1.2, .3, tree);
  mesh(new T.CylinderGeometry(1, 1, .22, 14), std(0xc98b52), -.6, 2.95, 0, tree);
  mesh(new T.CylinderGeometry(.8, .8, .22, 14), std(0xc98b52), .7, 2.2, .3, tree);
  mesh(new RoundedBoxGeometry(1.3, .9, 1.1, 2, .15), std(0xbfa886), 0, .75, -1.1, tree); // condo
  const pomPivot = new T.Group(); pomPivot.position.set(-.6, 2.85, .95); tree.add(pomPivot);
  mesh(new T.CylinderGeometry(.02, .02, .9, 4), std(0xd96c3f), 0, -.45, 0, pomPivot);
  const pompom = mesh(new T.SphereGeometry(.28, 10, 8), std(0xf5a8bc, { roughness: 1 }), 0, -.95, 0, pomPivot);
  solid(10.5, -9, 3.4, 3.4);
  return { tree, pomPivot, pompom, pomWorld: new T.Vector3(10.5 - .6, 1.9, -9 + .95) };
}

// wooden chair with cushion (+ optional gingham strips). Returns world-space leg points
// (the yarn trail wraps around them when it passes) — or null when legs aren't wanted.
export function makeChair(ctx, x, z, rot, wood, cushion, gingham, withLegs = false) {
  const { scene, std, mesh, solid } = ctx;
  const woodMat = std(wood, { roughness: .5 });
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  mesh(new RoundedBoxGeometry(1.7, .25, 1.7, 2, .08), woodMat, 0, 1.15, 0, g);
  mesh(new RoundedBoxGeometry(1.7, 1.9, .22, 2, .08), woodMat, 0, 2.2, -.75, g);
  for (const [lx, lz] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]])
    mesh(new T.CylinderGeometry(.09, .11, 1.15, 8), woodMat, lx, .57, lz, g);
  mesh(new RoundedBoxGeometry(1.45, .22, 1.45, 2, .08), std(cushion), 0, 1.35, .05, g);
  if (gingham != null) {
    const gm = std(gingham);
    for (const o of [-.38, .38]) {
      mesh(new T.BoxGeometry(1.45, .05, .34), gm, 0, 1.47, .05 + o, g);
      mesh(new T.BoxGeometry(.34, .05, 1.45), gm, o, 1.47, .05, g);
    }
  }
  solid(x, z, 2.2, 2.2);
  if (!withLegs) return null;
  const c = Math.cos(rot), s = Math.sin(rot);
  return [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]].map(([lx, lz]) =>
    new T.Vector3(x + lx * c + lz * s, 0, z - lx * s + lz * c));
}

// sage sofa with blanket, pillows + flower pillow (the plush cat is placed separately)
export function sofa(ctx) {
  const { scene, std, mesh, solid } = ctx;
  const sage = std(0x9fb68f, { roughness: .8 });
  const g = new T.Group(); g.position.set(-5, 0, -11.9); scene.add(g);
  mesh(new RoundedBoxGeometry(6.4, 1, 2.6, 3, .22), sage, 0, .8, 0, g);            // seat base
  mesh(new RoundedBoxGeometry(6.4, 2.2, .7, 3, .2), sage, 0, 1.6, -1.15, g);        // back
  mesh(new RoundedBoxGeometry(.7, 1.6, 2.6, 3, .2), sage, -3.2, 1.2, 0, g);         // arms
  mesh(new RoundedBoxGeometry(.7, 1.6, 2.6, 3, .2), sage, 3.2, 1.2, 0, g);
  mesh(new RoundedBoxGeometry(2.6, .5, 2.2, 3, .18), std(0xb0c6a2), -1.5, 1.35, .15, g); // seat cushions
  mesh(new RoundedBoxGeometry(2.6, .5, 2.2, 3, .18), std(0xb0c6a2), 1.3, 1.35, .15, g);
  // chunky pink knitted blanket: draped rounded slabs + rolls
  const pinkK = std(0xf5a8bc, { roughness: .95 });
  mesh(new RoundedBoxGeometry(1.9, .35, 2.4, 2, .14), pinkK, 2.4, 2.25, -1.1, g);
  mesh(new RoundedBoxGeometry(1.9, 1.4, .35, 2, .14), pinkK, 2.4, 1.5, .15, g);
  for (let i = 0; i < 3; i++) {
    const roll = mesh(new T.CylinderGeometry(.13, .13, 1.9, 8), pinkK, 2.4, 2.45 - i * .01, -1.75 + i * .62, g);
    roll.rotation.z = Math.PI / 2;
  }
  // pink plaid pillow
  mesh(new RoundedBoxGeometry(1.2, 1.2, .4, 2, .15), std(0xf7c6d4), -.6, 1.9, -.85, g);
  for (const o of [-.3, .3]) mesh(new T.BoxGeometry(.14, 1.15, .42), std(0xe58aa6), -.6 + o, 1.9, -.85, g);
  mesh(new T.BoxGeometry(1.15, .14, .42), std(0xe58aa6), -.6, 1.9, -.85, g);
  // flower pillow (yellow)
  const fl = new T.Group(); fl.position.set(1.4, 1.85, -.85); g.add(fl);
  const petalGeo = new T.SphereGeometry(.32, 10, 8);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    mesh(petalGeo, std(0xf5c74a), Math.cos(a) * .34, Math.sin(a) * .34, 0, fl);
  }
  mesh(new T.SphereGeometry(.26, 10, 8), std(0xe8963a), 0, 0, .12, fl);
  solid(-5, -11.9, 7.4, 2.8);
  return g;
}

// round wooden table with doily, mug and daisies (the birthday cake lands here on level 10)
export function roundTable(ctx, x, z, wood = 0x8a5a33) {
  const { scene, std, mesh, solid } = ctx;
  const woodMat = std(wood, { roughness: .5 });
  const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
  const top = mesh(new T.CylinderGeometry(1.7, 1.7, .22, 22), woodMat, 0, 1.05, 0, g); top.castShadow = true;
  mesh(new T.CylinderGeometry(.3, .42, 1, 10), woodMat, 0, .5, 0, g);
  mesh(new T.CylinderGeometry(.9, 1, .14, 14), woodMat, 0, .07, 0, g);
  mesh(new T.CylinderGeometry(1.15, 1.15, .03, 20), std(0xfff6e8, { roughness: .95 }), 0, 1.18, 0, g); // lace doily
  mesh(new T.CylinderGeometry(.24, .22, .38, 12), std(0xf5a8bc), -.7, 1.38, .4, g); // mug
  const handle = mesh(new T.TorusGeometry(.15, .05, 6, 12), std(0xf5a8bc), -.95, 1.38, .4, g);
  handle.rotation.y = Math.PI / 2;
  mesh(new T.CylinderGeometry(.2, .26, .5, 12), std(0x9fc6d8), .55, 1.44, -.3, g); // vase
  const daisyWhite = std(0xfffdf2), daisyY = std(0xf5c74a);
  const dGeo = new T.SphereGeometry(.16, 8, 6);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2;
    mesh(new T.CylinderGeometry(.02, .02, .5, 5), std(0x6fa05a), .55 + Math.cos(a) * .1, 1.85, -.3 + Math.sin(a) * .1, g);
    const d = mesh(dGeo, daisyWhite, .55 + Math.cos(a) * .14, 2.1, -.3 + Math.sin(a) * .14, g);
    d.scale.y = .45;
    mesh(new T.SphereGeometry(.07, 6, 5), daisyY, .55 + Math.cos(a) * .14, 2.17, -.3 + Math.sin(a) * .14, g);
  }
  solid(x, z, 3.2, 3.2);
  return g;
}

// bookshelf with colorful books (instanced)
export function bookshelf(ctx, x = -HALF + .95, z = 2) {
  const { scene, std, mesh, solid } = ctx;
  const woodMat = std(0x8a5a33, { roughness: .5 });
  const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
  mesh(new RoundedBoxGeometry(1.1, 4.2, 4.4, 2, .1), woodMat, 0, 2.1, 0, g);
  mesh(new T.BoxGeometry(.9, 3.9, 4), std(0x74491f), .15, 2.1, 0, g); // inner dark
  for (const y of [1.2, 2.4]) mesh(new T.BoxGeometry(.95, .1, 4), woodMat, .1, y, 0, g);
  const books = new T.InstancedMesh(new T.BoxGeometry(.55, .85, .22), std(0xffffff), 18);
  const bookCols = [0xe2574c, 0x4d9de0, 0xf5c74a, 0x7bd95a, 0xb983ff, 0xf2955a];
  const bm = new T.Matrix4(); const col = new T.Color();
  for (let i = 0; i < 18; i++) {
    const row = i < 9 ? 0 : 1, k = i % 9;
    bm.setPosition(.15, 1.72 + row * 1.2, -1.7 + k * .42);
    books.setMatrixAt(i, bm); books.setColorAt(i, col.setHex(bookCols[i % 6]));
  }
  books.castShadow = true; g.add(books);
  solid(x, z, 1.4, 4.6);
  return g;
}

// trailing plant pots hanging by the left wall (instanced vine leaves)
export function hangingPlants(ctx) {
  const { scene, std, mesh, rand } = ctx;
  const leafGeo = new T.SphereGeometry(.16, 7, 6);
  const leaves = new T.InstancedMesh(leafGeo, std(0x5f9e4f, { roughness: .7 }), 46);
  const lm = new T.Matrix4();
  for (let i = 0; i < 46; i++) {
    const vine = i % 2, t = (i / 46 | 0) % 8;
    const vz = vine ? -2.2 : 3.2;
    const drop = 1 + (t % 8) * .55 + rand() * .3;
    lm.setPosition(-HALF + .55 + Math.sin(t * 2 + vine) * .3, 4.6 - drop, vz + Math.cos(t * 1.7) * .5);
    leaves.setMatrixAt(i, lm);
  }
  scene.add(leaves);
  for (const vz of [-2.2, 3.2]) {
    mesh(new T.CylinderGeometry(.42, .32, .55, 10), std(0xd96c3f), -HALF + .55, 4.7, vz);
    mesh(new T.CylinderGeometry(.02, .02, .6, 4), std(0x8a5a33), -HALF + .55, 5.2, vz);
  }
}

// knitted pouf
export function pouf(ctx, x, z, col = 0xf0d9b8) {
  const { scene, std, mesh, solid } = ctx;
  const p = mesh(new T.SphereGeometry(.85, 14, 10), std(col, { roughness: 1 }), x, .5, z);
  p.scale.y = .62;
  solid(x, z, 1.7, 1.7);
  return p;
}

// soft round rug (flat disc, not solid)
export function roundRug(ctx, x, z, r, col) {
  const { scene, std, mesh } = ctx;
  const rug = mesh(new T.CircleGeometry(r, 26), std(col, { roughness: .95 }), x, .02, z);
  rug.rotation.x = -Math.PI / 2; rug.receiveShadow = true;
  return rug;
}