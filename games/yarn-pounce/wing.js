import { THREE as T } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { DOOR_W } from './levels.js';
import { bookshelf, pouf, roundRug } from './furniture.js';

// Task 013: the home grows — a hallway and a second room hang off the main room's right wall,
// connected by open doorways, so the kitten explores living room → hallway → kitchen & friends.
// The second room gets its own cozy theme per level (WING_THEMES[index]).
export const WING_THEMES = ['kitchen', 'living', 'sunroom', 'bedroom', 'kitchen', 'living', 'sunroom', 'kitchen', 'bedroom', 'kitchen'];

const WP = {
  kitchen: { wall: 0xddebd9, floor: 0xf3ead6, plank: 0xdccfb2, rug: 0xa9c3ab },
  living: { wall: 0xe9e4cf, floor: 0xe2c39a, plank: 0xc7a276, rug: 0x9fb68f },
  bedroom: { wall: 0xf4dee3, floor: 0xe9cba6, plank: 0xd3ab82, rug: 0xc9b4e4 },
  sunroom: { wall: 0xd9ecef, floor: 0xf1ece0, plank: 0xd8cbb4, rug: 0x8fc6cf },
};

export function buildWing(scene, ctx, theme) {
  const { std, mesh, solid, rand } = ctx;
  const p = WP[theme] || WP.living;
  // a soft warm fill so the wing never looks gloomy
  const fill = new T.DirectionalLight(0xfff1de, 1.5); fill.position.set(30, 4, 7); scene.add(fill);

  // ---------- floor: warm planks over the whole wing (one instanced seam mesh) ----------
  const floor = mesh(new T.PlaneGeometry(23.9, 23.5), std(p.floor, { roughness: .8 }), 24.95, .006, 0);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const planks = new T.InstancedMesh(new T.BoxGeometry(23.7, .02, .05), std(p.plank, { roughness: .9 }), 7);
  const pm = new T.Matrix4();
  for (let i = 0; i < 7; i++) { pm.identity().setPosition(24.95, .016, (i - 3) * 3.3); planks.setMatrixAt(i, pm); }
  scene.add(planks);

  // ---------- all wing walls in ONE instanced mesh (+ collision footprints) ----------
  // [x, y, z, w, h, d, collide] — hallway sides, wing shell, door lintel (no collision overhead)
  const walls = [
    [17.9, 2.5, -5.3, 8.9, 5, .6, 1],   // hallway, front side
    [17.9, 2.5, 5.3, 8.9, 5, .6, 1],    // hallway, back side
    [22.3, 2.5, -(DOOR_W / 2 + 4.4), .6, 5, 8.8, 1],  // wing left wall, front of door
    [22.3, 2.5, DOOR_W / 2 + 4.4, .6, 5, 8.8, 1],     // wing left wall, behind door
    [22.3, 4.3, 0, .6, 1.4, DOOR_W + .4, 0],          // wing door lintel
    [36.3, 2.5, 0, .6, 5, 23.5, 1],                   // wing right wall
    [29.4, 2.5, -11.3, 14.6, 5, .6, 1],               // wing back wall
    [29.4, 2.5, 11.3, 14.6, 5, .6, 1],                // wing front wall
  ];
  const wallMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), std(p.wall), walls.length);
  const wm = new T.Matrix4();
  walls.forEach(([x, y, z, w, h, d, col], i) => {
    wm.makeScale(w, h, d).setPosition(x, y, z);
    wallMesh.setMatrixAt(i, wm);
    if (col) solid(x, z, w, d);
  });
  scene.add(wallMesh);
  // rounded doorway posts on the wing door (cozy trim, solid)
  const trimMat = std(0xfbf7ea);
  for (const s of [-1, 1]) {
    mesh(new RoundedBoxGeometry(.55, 3.7, .55, 2, .14), trimMat, 22.3, 1.85, s * (DOOR_W / 2 + .3));
    solid(22.3, s * (DOOR_W / 2 + .3), .7, .6);
  }

  // ---------- striped runner rug leading through the hallway into the wing ----------
  const stripes = new T.InstancedMesh(new T.BoxGeometry(.78, .04, 2.4), std(0xffffff, { roughness: .95 }), 16);
  const sm = new T.Matrix4(), scol = new T.Color();
  const cols = [0xf2a0b5, 0xfbf3dd];
  for (let i = 0; i < 16; i++) {
    sm.identity().setPosition(14.4 + i * .82, .022, 0);
    stripes.setMatrixAt(i, sm); stripes.setColorAt(i, scol.setHex(cols[i % 2]));
  }
  stripes.receiveShadow = true; scene.add(stripes);
  roundRug(ctx, 29.6, -3.2, 2.8, p.rug);

  // ---------- potted plants in the corners (pots + foliage + trunks: 3 instanced meshes) ----------
  const spots = [[24.7, -9.7, 1.1], [34.9, -9.8, 1.2], [35, 9.7, 1.1], [24.4, 9.8, 1.3], [31.5, 9.9, 1]];
  const pots = new T.InstancedMesh(new T.CylinderGeometry(.5, .38, .72, 9), std(0xd96c3f, { roughness: .8 }), spots.length);
  const greens = [0x5f9e4f, 0x77b25e, 0x4c8a44, 0x8fc46e];
  const fol = new T.InstancedMesh(new T.SphereGeometry(.5, 8, 6), std(0xffffff, { roughness: .7 }), spots.length * 4);
  const trunks = new T.InstancedMesh(new T.CylinderGeometry(.07, .1, 1.3, 6), std(0x8a5a33), 2);
  const pc = new T.Color(), offs = [[0, 1, 0, .62], [.35, .72, .15, .42], [-.32, .78, -.12, .4], [.05, .6, .32, .34]];
  let ti = 0;
  spots.forEach(([x, z, s], i) => {
    pm.identity().setPosition(x, .36 * s, z).scale(new T.Vector3(s, s, s));
    pots.setMatrixAt(i, pm);
    offs.forEach(([ox, oy, oz, r], k) => {
      pm.compose(new T.Vector3(x + ox * s, oy * s + .3, z + oz * s), new T.Quaternion(),
        new T.Vector3(r / .5 * s * .8, r / .5 * s * .8, r / .5 * s * .8));
      fol.setMatrixAt(i * 4 + k, pm); fol.setColorAt(i * 4 + k, pc.setHex(greens[(i + k) % 4]));
    });
    if (s > 1.2) { pm.identity().setPosition(x, 1.1 * s, z); trunks.setMatrixAt(ti++, pm); }
    solid(x, z, 1.3, 1.3);
  });
  scene.add(pots, fol, trunks);

  // ---------- a themed prop or two so no corner feels empty ----------
  const woodMat = std(0xc98b52, { roughness: .5 });
  if (theme === 'kitchen') {
    // little round breakfast table with a fruit bowl + two knitted poufs
    const table = new T.Group(); table.position.set(30.3, 0, -5.6); scene.add(table);
    mesh(new T.CylinderGeometry(1.5, 1.5, .2, 18), woodMat, 0, 1, 0, table);
    mesh(new T.CylinderGeometry(.28, .4, .95, 8), woodMat, 0, .48, 0, table);
    mesh(new T.CylinderGeometry(.8, .9, .12, 12), woodMat, 0, .06, 0, table);
    mesh(new T.CylinderGeometry(.5, .42, .26, 10), std(0xf5a8bc, { roughness: .8 }), 0, 1.22, 0, table);
    const fruits = new T.InstancedMesh(new T.SphereGeometry(.15, 8, 6), std(0xffffff, { roughness: .5 }), 5);
    const fm = new T.Matrix4(), fc = new T.Color();
    [0xf2955a, 0xe2574c, 0x7bd95a, 0xf5c74a, 0xa98ad6].forEach((c, i) => {
      const a = i / 4 * Math.PI * 2, r = i === 4 ? 0 : .26;
      fm.identity().setPosition(Math.cos(a) * r, 1.4 + (i === 4 ? .14 : 0), Math.sin(a) * r);
      fruits.setMatrixAt(i, fm); fruits.setColorAt(i, fc.setHex(c));
    });
    table.add(fruits);
    solid(30.3, -5.6, 3, 3);
    pouf(ctx, 27.6, -7.6, 0xf5c74a); pouf(ctx, 33.2, -3, 0xf0d9b8);
  } else if (theme === 'living') {
    // a bookshelf by the door wall + a framed kitty portrait + soft poufs
    bookshelf(ctx, 23.4, 6.9);
    const pic = new T.Group(); pic.position.set(35.9, 3, 3.5); pic.rotation.y = -Math.PI / 2; scene.add(pic);
    mesh(new RoundedBoxGeometry(1.6, 2, .12, 2, .05), std(0x8a5a33, { roughness: .5 }), 0, 0, 0, pic);
    mesh(new T.BoxGeometry(1.3, 1.7, .06), std(0xfdf6e3, { roughness: .9 }), 0, 0, .05, pic);
    const paint = mesh(new T.SphereGeometry(.45, 10, 8), std(0x6aa6e0, { roughness: .9 }), 0, -.1, .1, pic);
    paint.scale.z = .15;
    pouf(ctx, 27.8, 7.8, 0xf2a0b5); pouf(ctx, 32.6, 6.9, 0xf0d9b8);
  } else if (theme === 'bedroom') {
    // a toy box with peeking toys + a story-time rug corner
    const toybox = new T.Group(); toybox.position.set(30.4, 0, -6.2); toybox.rotation.y = -.2; scene.add(toybox);
    mesh(new RoundedBoxGeometry(2.6, 1.4, 1.8, 2, .1), std(0x6aa6e0, { roughness: .5 }), 0, .7, 0, toybox);
    const lid = mesh(new RoundedBoxGeometry(2.7, .24, 1.9, 2, .08), std(0x5588c2, { roughness: .5 }), 0, 1.7, -.75, toybox);
    lid.rotation.x = -1;
    mesh(new T.SphereGeometry(.28, 10, 8), std(0xf5c74a), -.5, 1.5, .2, toybox);
    mesh(new T.SphereGeometry(.24, 10, 8), std(0x7bd95a), .8, 1.45, .4, toybox);
    solid(30.4, -6.2, 2.9, 2.1);
    pouf(ctx, 26.5, 8.4, 0xc9b4e4); pouf(ctx, 33, -8.4, 0xf2a0b5);
  } else { // sunroom
    // wicker chair + small side table with daisies
    const chair = new T.Group(); chair.position.set(27.5, 0, -7.4); chair.rotation.y = .5; scene.add(chair);
    mesh(new T.CylinderGeometry(.95, .8, .62, 10), std(0xd8b071, { roughness: 1 }), 0, .31, 0, chair);
    mesh(new T.CylinderGeometry(.95, .95, 1.25, 10, 1, true, Math.PI / 2, Math.PI),
      std(0xc2985a, { roughness: 1, side: T.DoubleSide }), 0, .95, 0, chair);
    mesh(new T.CylinderGeometry(.78, .78, .2, 10), std(0xf5c7d4, { roughness: .9 }), 0, .72, .05, chair);
    solid(27.5, -7.4, 2, 2);
    const table = new T.Group(); table.position.set(33, 0, -6.4); scene.add(table);
    mesh(new T.CylinderGeometry(.9, .9, .14, 12), std(0xd8b071, { roughness: 1 }), 0, .95, 0, table);
    mesh(new T.CylinderGeometry(.24, .32, .9, 8), std(0xc2985a, { roughness: 1 }), 0, .45, 0, table);
    mesh(new T.CylinderGeometry(.16, .2, .36, 8), std(0x9fc6d8), 0, 1.2, 0, table);
    for (let i = 0; i < 2; i++) {
      const a = i * 2.4 + .7;
      mesh(new T.CylinderGeometry(.02, .02, .4, 4), std(0x6fa05a), Math.cos(a) * .07, 1.55, Math.sin(a) * .07, table);
      const d = mesh(new T.SphereGeometry(.14, 8, 6), std(0xfffdf2), Math.cos(a) * .1, 1.78, Math.sin(a) * .1, table);
      d.scale.y = .45;
    }
    solid(33, -6.4, 1.9, 1.9);
    pouf(ctx, 28, 7.4, 0xfbf3dd);
  }
}