import { startGame, THREE } from '../../shared/engine.js';
import { makeKitten } from '../../shared/toys.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';

// ---------- levels (pure data) ----------
// ballSpeed: flee speed · zig: zig-zag · hiders: balls nap under the sofa
const levels = [
  { par: 30, balls: 2, ballSpeed: 1.8 },
  { par: 40, balls: 3, ballSpeed: 2.2 },
  { par: 45, balls: 3, ballSpeed: 2.6, zig: true },
  { par: 50, balls: 4, ballSpeed: 2.8 },
  { par: 55, balls: 4, ballSpeed: 3.0, hiders: 1 },
  { par: 60, balls: 5, ballSpeed: 3.2, zig: true },
  { par: 65, balls: 5, ballSpeed: 3.4, hiders: 2 },
  { par: 75, balls: 6, ballSpeed: 3.6, zig: true, hiders: 2 },
];

const SOFT = [0xf27a9a, 0x6aa6e0, 0xf5c74a, 0xa98ad6, 0x5cc2b8, 0xf2955a];
const BALL_R = .55, KIT_R = .62, POUNCE_LEN = 3.2, ROOM = 27, HALF = ROOM / 2;
const BASKET = { x: 7.5, z: 7.5 };

// deterministic per-level RNG so every level plays out the same way each time
function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ---------- collision helpers ----------
const hitsBox = (x, z, r, b) => {
  const cx = Math.min(Math.max(x, b.x0), b.x1), cz = Math.min(Math.max(z, b.z0), b.z1);
  const dx = x - cx, dz = z - cz;
  return dx * dx + dz * dz < r * r;
};
function resolveCircle(pos, r, boxes) {
  for (const b of boxes) {
    const cx = Math.min(Math.max(pos.x, b.x0), b.x1), cz = Math.min(Math.max(pos.z, b.z0), b.z1);
    let dx = pos.x - cx, dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-9) { const d = Math.sqrt(d2); pos.x = cx + dx / d * r; pos.z = cz + dz / d * r; }
      else {
        const pl = pos.x - b.x0 + r, pr = b.x1 - pos.x + r, pt = pos.z - b.z0 + r, pb = b.z1 - pos.z + r;
        const m = Math.min(pl, pr, pt, pb);
        if (m === pl) pos.x = b.x0 - r; else if (m === pr) pos.x = b.x1 + r;
        else if (m === pt) pos.z = b.z0 - r; else pos.z = b.z1 + r;
      }
    }
  }
}

// yarn ball: sphere + thin darker wraps, shared geometries
const ballGeo = new THREE.SphereGeometry(BALL_R, 16, 12);
const wrapGeo = new THREE.TorusGeometry(BALL_R * .97, .05, 5, 18);
function makeYarnBall(scene, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: .85 });
  const wrap = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(.72), roughness: .9 });
  const core = new THREE.Mesh(ballGeo, mat); core.castShadow = true; g.add(core);
  const n = 6 + (Math.random() * 2 | 0);
  for (let i = 0; i < n; i++) {
    const w = new THREE.Mesh(wrapGeo, wrap);
    w.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    g.add(w);
  }
  g.position.y = BALL_R;
  scene.add(g);
  return g;
}

startGame({
  id: 'yarn-pounce', title: 'Yarn Pounce', icon: '🐱', action: '🐾', levels,
  build(api, level, index) {
    const { scene } = api;
    const T = THREE;
    const rand = mulberry32(1234 + index * 7717);
    scene.background = new T.Color(0xf7e3c4);
    // warm afternoon light: replace the engine's cool default lights
    for (const o of [...scene.children]) if (o.isLight) scene.remove(o);
    scene.add(new T.HemisphereLight(0xfff2dc, 0xc9a06a, 1.1));
    const sun = new T.DirectionalLight(0xffd9a0, 2.2);
    sun.position.set(-4, 9, -16); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 });
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const std = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: .6, ...extra });
    const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => {
      const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
    };

    // ---------- floor + sunlight ----------
    const floor = mesh(new T.PlaneGeometry(ROOM + 6, ROOM + 6), std(0xc98b52, { roughness: .8 }), 0, 0, 0);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    const plankMat = std(0xb3763f, { roughness: .9 });
    const plankGeo = new T.BoxGeometry(.07, .02, ROOM + 6);
    for (let i = -3; i <= 3; i++) mesh(plankGeo, plankMat, i * 4.2, .012, 0);
    // warm sun patches under the windows
    const patchMat = new T.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: .32, depthWrite: false });
    for (const px of [-5, 3]) {
      const p = mesh(new T.PlaneGeometry(5, 6.5), patchMat, px, .02, -8);
      p.rotation.x = -Math.PI / 2; p.rotation.z = .2;
    }

    // ---------- walls + windows ----------
    const wallMat = std(0xf6e6c9);
    const back = mesh(new T.BoxGeometry(ROOM + 2, 5, .6), wallMat, 0, 2.5, -HALF - .3);
    mesh(new T.BoxGeometry(.6, 5, ROOM + 2), wallMat, -HALF - .3, 2.5, 0);
    mesh(new T.BoxGeometry(.6, 5, ROOM + 2), wallMat, HALF + .3, 2.5, 0);
    const frameMat = std(0xe8d9be), glassMat = new T.MeshBasicMaterial({ color: 0xfff3c9 });
    for (const wx of [-5, 3]) {
      mesh(new T.PlaneGeometry(4.6, 3), glassMat, wx, 2.6, -HALF + .02);
      for (const [ox, oy, w, h] of [[0, 1.6, 5, .3], [0, -1.6, 5, .3], [-2.4, 0, .3, 3.2], [2.4, 0, .3, 3.2], [0, 0, .16, 3], [0, 0, 4.6, .16]])
        mesh(new T.BoxGeometry(w, h, .18), frameMat, wx + ox, 2.6 + oy, -HALF + .1);
    }

    // ---------- braided rug ----------
    const rugCols = [0xf3e7cf, 0x9fb68f, 0xf3e7cf, 0xdcc9a4];
    [[4.6, .5], [3.5, .42], [2.5, .34], [1.6, .26]].forEach(([r, tube], i) => {
      const ring = mesh(new T.TorusGeometry(r, tube, 7, 26), std(rugCols[i], { roughness: .95 }), -4, .07 + tube * .3, -6.5);
      ring.rotation.x = -Math.PI / 2; ring.receiveShadow = true;
    });

    const boxes = []; // collision footprints
    const solid = (x, z, w, d) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });

    // ---------- sage sofa with blanket, pillows + plush cat ----------
    const sage = std(0x9fb68f, { roughness: .8 });
    const sofa = new T.Group(); sofa.position.set(-5, 0, -11.9); scene.add(sofa);
    mesh(new RoundedBoxGeometry(6.4, 1, 2.6, 3, .22), sage, 0, .8, 0, sofa);            // seat base
    mesh(new RoundedBoxGeometry(6.4, 2.2, .7, 3, .2), sage, 0, 1.6, -1.15, sofa);        // back
    mesh(new RoundedBoxGeometry(.7, 1.6, 2.6, 3, .2), sage, -3.2, 1.2, 0, sofa);         // arms
    mesh(new RoundedBoxGeometry(.7, 1.6, 2.6, 3, .2), sage, 3.2, 1.2, 0, sofa);
    mesh(new RoundedBoxGeometry(2.6, .5, 2.2, 3, .18), std(0xb0c6a2), -1.5, 1.35, .15, sofa); // seat cushions
    mesh(new RoundedBoxGeometry(2.6, .5, 2.2, 3, .18), std(0xb0c6a2), 1.3, 1.35, .15, sofa);
    // chunky pink knitted blanket: draped rounded slabs + rolls
    const pinkK = std(0xf5a8bc, { roughness: .95 });
    mesh(new RoundedBoxGeometry(1.9, .35, 2.4, 2, .14), pinkK, 2.4, 2.25, -1.1, sofa);
    mesh(new RoundedBoxGeometry(1.9, 1.4, .35, 2, .14), pinkK, 2.4, 1.5, .15, sofa);
    for (let i = 0; i < 3; i++) {
      const roll = mesh(new T.CylinderGeometry(.13, .13, 1.9, 8), pinkK, 2.4, 2.45 - i * .01, -1.75 + i * .62, sofa);
      roll.rotation.z = Math.PI / 2;
    }
    // pink plaid pillow
    mesh(new RoundedBoxGeometry(1.2, 1.2, .4, 2, .15), std(0xf7c6d4), -.6, 1.9, -.85, sofa);
    for (const o of [-.3, .3]) mesh(new T.BoxGeometry(.14, 1.15, .42), std(0xe58aa6), -.6 + o, 1.9, -.85, sofa);
    mesh(new T.BoxGeometry(1.15, .14, .42), std(0xe58aa6), -.6, 1.9, -.85, sofa);
    // flower pillow (yellow)
    const fl = new T.Group(); fl.position.set(1.4, 1.85, -.85); sofa.add(fl);
    const petalGeo = new T.SphereGeometry(.32, 10, 8);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      mesh(petalGeo, std(0xf5c74a), Math.cos(a) * .34, Math.sin(a) * .34, 0, fl);
    }
    mesh(new T.SphereGeometry(.26, 10, 8), std(0xe8963a), 0, 0, .12, fl);
    // sleeping plush cat (easter egg: winks when tapped)
    const plush = new T.Group(); plush.position.set(-2.3, 1.75, -.5); sofa.add(plush);
    const plushMat = std(0xe8cfa8);
    const plushBody = mesh(new T.SphereGeometry(.55, 12, 10), plushMat, 0, 0, 0, plush); plushBody.scale.set(1.3, .8, .9);
    mesh(new T.SphereGeometry(.38, 12, 10), plushMat, .6, .25, .1, plush);
    for (const s of [-1, 1]) mesh(new T.ConeGeometry(.14, .26, 6), plushMat, .6 + s * .22, .62, .05, plush);
    const plushEyes = [-1, 1].map(s => mesh(new T.BoxGeometry(.12, .03, .03), std(0x6b4a3a), .6 + s * .15, .3, .45, plush));
    mesh(new T.SphereGeometry(.16, 8, 6), std(0xd9b98c), -.8, .05, .2, plush); // tail
    let plushWink = 0;
    solid(-5, -11.9, 7.4, 2.8);
    const underSofa = { x0: -7.8, x1: -2.2, z: -12.4 }; // hiding spot (z center)

    // ---------- round coffee table with doily, mug, daisies ----------
    const woodMat = std(0x8a5a33, { roughness: .5 });
    const table = new T.Group(); table.position.set(-4, 0, -6.5); scene.add(table);
    const top = mesh(new T.CylinderGeometry(1.7, 1.7, .22, 22), woodMat, 0, 1.05, 0, table); top.castShadow = true;
    mesh(new T.CylinderGeometry(.3, .42, 1, 10), woodMat, 0, .5, 0, table);
    mesh(new T.CylinderGeometry(.9, 1, .14, 14), woodMat, 0, .07, 0, table);
    mesh(new T.CylinderGeometry(1.15, 1.15, .03, 20), std(0xfff6e8, { roughness: .95 }), 0, 1.18, 0, table); // lace doily
    mesh(new T.CylinderGeometry(.22, .2, .34, 12), std(0xf5a8bc), -.7, 1.36, .4, table); // mug
    const handle = mesh(new T.TorusGeometry(.14, .045, 6, 12), std(0xf5a8bc), -.92, 1.36, .4, table);
    handle.rotation.y = Math.PI / 2;
    mesh(new T.CylinderGeometry(.2, .26, .5, 12), std(0x9fc6d8), .55, 1.44, -.3, table); // vase
    const daisyWhite = std(0xfffdf2), daisyY = std(0xf5c74a);
    const dGeo = new T.SphereGeometry(.14, 8, 6);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      mesh(new T.CylinderGeometry(.02, .02, .5, 5), std(0x6fa05a), .55 + Math.cos(a) * .1, 1.85, -.3 + Math.sin(a) * .1, table);
      const d = mesh(dGeo, daisyWhite, .55 + Math.cos(a) * .14, 2.1, -.3 + Math.sin(a) * .14, table);
      d.scale.y = .45;
      mesh(new T.SphereGeometry(.06, 6, 5), daisyY, .55 + Math.cos(a) * .14, 2.17, -.3 + Math.sin(a) * .14, table);
    }
    solid(-4, -6.5, 3.2, 3.2);

    // ---------- bookshelf with colorful books (instanced) ----------
    const shelf = new T.Group(); shelf.position.set(-HALF + .95, 0, 2); scene.add(shelf);
    mesh(new RoundedBoxGeometry(1.1, 4.2, 4.4, 2, .1), woodMat, 0, 2.1, 0, shelf);
    mesh(new T.BoxGeometry(.9, 3.9, 4), std(0x74491f), .15, 2.1, 0, shelf); // inner dark
    for (const y of [1.2, 2.4]) mesh(new T.BoxGeometry(.95, .1, 4), woodMat, .1, y, 0, shelf);
    const bookGeo = new T.BoxGeometry(.55, .85, .22);
    const books = new T.InstancedMesh(bookGeo, std(0xffffff), 18);
    const bookCols = [0xe2574c, 0x4d9de0, 0xf5c74a, 0x7bd95a, 0xb983ff, 0xf2955a];
    const bm = new T.Matrix4(); const col = new T.Color();
    for (let i = 0; i < 18; i++) {
      const row = i < 9 ? 0 : 1, k = i % 9;
      bm.makeRotationX(0); bm.setPosition(.15, 1.72 + row * 1.2, -1.7 + k * .42);
      books.setMatrixAt(i, bm); books.setColorAt(i, col.setHex(bookCols[i % 6]));
    }
    books.castShadow = true; shelf.add(books);
    solid(-HALF + .95, 2, 1.4, 4.6);

    // ---------- hanging plant (instanced vine leaves) ----------
    const leafGeo = new T.SphereGeometry(.16, 7, 6);
    const leaves = new T.InstancedMesh(leafGeo, std(0x5f9e4f, { roughness: .7 }), 46);
    const lm = new T.Matrix4();
    for (let i = 0; i < 46; i++) {
      const vine = i % 2, t = (i / 46 | 0) % 8;
      const vz = vine ? -2.2 : 3.2;
      const drop = 1 + (t % 8) * .55 + Math.random() * .3;
      lm.setPosition(-HALF + .55 + Math.sin(t * 2 + vine) * .3, 4.6 - drop, vz + Math.cos(t * 1.7) * .5);
      leaves.setMatrixAt(i, lm);
    }
    scene.add(leaves);
    for (const vz of [-2.2, 3.2]) {
      mesh(new T.CylinderGeometry(.42, .32, .55, 10), std(0xd96c3f), -HALF + .55, 4.7, vz);
      mesh(new T.CylinderGeometry(.02, .02, .6, 4), std(0x8a5a33), -HALF + .55, 5.2, vz);
    }

    // ---------- cat tree with dangling pompom ----------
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
    let pomSwing = 0;
    solid(10.5, -9, 3.4, 3.4);
    const pomWorld = new T.Vector3(10.5 - .6, 1.9, -9 + .95);

    // ---------- wooden chair with gingham cushion ----------
    const chair = new T.Group(); chair.position.set(10, 0, 3.5); chair.rotation.y = -.5; scene.add(chair);
    mesh(new RoundedBoxGeometry(1.7, .25, 1.7, 2, .08), woodMat, 0, 1.15, 0, chair);
    mesh(new RoundedBoxGeometry(1.7, 1.9, .22, 2, .08), woodMat, 0, 2.2, -.75, chair);
    for (const [lx, lz] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]])
      mesh(new T.CylinderGeometry(.09, .11, 1.15, 8), woodMat, lx, .57, lz, chair);
    mesh(new RoundedBoxGeometry(1.45, .22, 1.45, 2, .08), std(0x9fb68f), 0, 1.35, .05, chair); // cushion
    mesh(new T.BoxGeometry(1.45, .05, .3), std(0xdbe8d2), 0, 1.47, .05, chair);
    mesh(new T.BoxGeometry(.3, .05, 1.45), std(0xdbe8d2), 0, 1.47, .05, chair);
    solid(10, 3.5, 2.2, 2.2);

    // ---------- knitted pouf ----------
    const pouf = mesh(new T.SphereGeometry(.85, 14, 10), std(0xf0d9b8, { roughness: 1 }), 2.5, .5, 5.5);
    pouf.scale.y = .62;

    // ---------- wicker basket (the goal) ----------
    const basket = new T.Group(); basket.position.set(BASKET.x, 0, BASKET.z); scene.add(basket);
    const wicker = std(0xc9a05e, { roughness: 1 });
    mesh(new T.CylinderGeometry(.95, .75, .7, 14, 1, true), wicker, 0, .35, 0, basket);
    mesh(new T.CylinderGeometry(.75, .75, .06, 14), wicker, 0, .06, 0, basket);
    const rim = mesh(new T.TorusGeometry(.95, .1, 7, 18), std(0xb08745, { roughness: 1 }), 0, .7, 0, basket);
    rim.rotation.x = Math.PI / 2;
    // bouncing arrow hints where to deliver
    const arrow = mesh(new T.ConeGeometry(.35, .7, 8), std(0xf5c74a), BASKET.x, 2.2, BASKET.z);
    arrow.rotation.x = Math.PI; arrow.visible = false;
    const basketGlow = mesh(new T.TorusGeometry(1.25, .06, 6, 22), new T.MeshBasicMaterial({ color: 0xf5c74a, transparent: true, opacity: .6 }), BASKET.x, .06, BASKET.z);
    basketGlow.rotation.x = -Math.PI / 2; basketGlow.visible = false;

    // ---------- the kitten ----------
    const cat = makeKitten();
    cat.object.scale.setScalar(1.3);
    scene.add(cat.object);
    const pos = new T.Vector3(0, 0, 5);
    let yaw = Math.PI, moveAmt = 0, pounce = null, cooldown = 0;
    const fwd = new T.Vector3();
    const getFwd = () => fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
    const hist = []; // past positions for the yarn trail

    // dust puffs behind the paws
    const puffMat = new T.MeshBasicMaterial({ color: 0xfff6e8, transparent: true, opacity: 0, depthWrite: false });
    const puffs = [];
    for (let i = 0; i < 6; i++) {
      const p = mesh(new T.SphereGeometry(.18, 7, 6), puffMat.clone());
      p.visible = false; p.userData.t = -1; puffs.push(p);
    }
    let puffT = 0;

    // ---------- yarn balls ----------
    const balls = [];
    let hidersLeft = level.hiders || 0;
    for (let i = 0; i < level.balls; i++) {
      const color = SOFT[i % SOFT.length];
      let x, z, tries = 0, hidden = false;
      if (hidersLeft > 0 && i % 2 === 1) {
        hidden = true; hidersLeft--;
        x = underSofa.x0 + 1 + rand() * 4; z = underSofa.z;
      } else {
        do {
          x = (rand() * 2 - 1) * (HALF - 3); z = (rand() * 2 - 1) * (HALF - 4); tries++;
        } while (tries < 60 && (Math.hypot(x - pos.x, z - pos.z) < 5 ||
          Math.hypot(x - BASKET.x, z - BASKET.z) < 3 || boxes.some(b => hitsBox(x, z, 1.4, b))));
      }
      const meshBall = makeYarnBall(scene, color);
      meshBall.position.set(x, BALL_R * (hidden ? .72 : 1), z);
      const b = { mesh: meshBall, color, x, z, y: BALL_R * (hidden ? .72 : 1), vy: 0, pop: 0,
        vx: 0, vz: 0, caught: false, delivered: false, hidden, hideT: 0, catchT: 0, spin: Math.random() * 6, tube: null, reel: 0 };
      balls.push(b);
    }
    const hud = () => api.setHud('🧶'.repeat(balls.filter(b => !b.delivered).length) + '🧺');
    hud();

    // ---------- sparkle ring (perfect pounce) ----------
    const sparkles = [];
    function sparkleRing(x, z) {
      const ring = mesh(new T.TorusGeometry(.6, .08, 6, 22), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .95 }), x, .3, z);
      ring.rotation.x = -Math.PI / 2; ring.userData.t = 0; sparkles.push(ring);
      api.melody([784, 988, 1318], .07); api.sfx('star');
    }

    // ---------- butterfly easter egg ----------
    const butterfly = new T.Group(); butterfly.visible = false; scene.add(butterfly);
    const wingGeo = new T.CircleGeometry(.22, 8);
    const wingMat = new T.MeshBasicMaterial({ color: 0xa98ad6, side: T.DoubleSide, transparent: true, opacity: .9 });
    const wings = [-1, 1].map(s => { const w = mesh(wingGeo, wingMat, s * .2, 0, 0, butterfly); w.scale.y = .7; return w; });
    mesh(new T.CapsuleGeometry(.05, .3, 3, 6), std(0x4a4a55), 0, 0, 0, butterfly).rotation.x = Math.PI / 2;
    let butterflyT = 6 + Math.random() * 8, butterflyLife = 0;

    // taps: plush cat wink, pompom bat
    api.onTap((ray) => {
      const hitPlush = ray.intersectObject(plush, true);
      if (hitPlush.length) { plushWink = .9; api.sfx('pop'); api.burst(plush.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, .5, 0)), [0xffc2cf, 0xffffff], 8); }
      else if (ray.intersectObject(pompom, false).length) batPompom();
    });
    function batPompom() {
      pomSwing = 1; api.sfx('boing');
      api.burst(pomWorld, [0xf5a8bc, 0xffd23f], 12);
    }

    let perfects = 0, catches = 0, delivered = 0, won = false;

    function catchBall(b, perfect) {
      b.caught = true; b.catchT = 0;
      catches++; if (perfect) perfects++;
      cat.happy(1); api.sfx('pop');
      api.burst(b.mesh.position, b.color, 20);
      if (perfect) sparkleRing(b.x, b.z);
      // star override: mostly-perfect hunting with ≤1 bump = 3 stars
      if (perfects * 2 >= catches && api.hits <= 1) api.setStars(3);
      hud();
    }

    function deliverBall(b) {
      b.delivered = true; delivered++;
      api.burst(b.mesh.position.clone().setY(1), [b.color, 0xffd23f, 0xffffff], 26);
      api.melody([440, 554, 659, 880], .09); // happy rising meow
      b.reel = 1; // yarn reels in
      hud();
      if (delivered === balls.length && !won) { won = true; cat.happy(2); api.win(); }
    }

    function updateKitten(dt, input) {
      getFwd();
      if (cooldown > 0) cooldown -= dt;
      let moving = Math.hypot(input.x, input.y) > .1;
      if (!pounce && cooldown <= 0 && input.actionPressed && !won) {
        pounce = { phase: 'crouch', t: 0, fx: pos.x, fz: pos.z };
        cat.wiggle(); cat.setStretch(-1);
      }
      if (pounce) {
        pounce.t += dt;
        if (pounce.phase === 'crouch') {
          if (pounce.t >= .25) {
            pounce.phase = 'air'; pounce.t = 0;
            const f = getFwd();
            pounce.tx = Math.min(Math.max(pounce.fx + f.x * POUNCE_LEN, -HALF + KIT_R), HALF - KIT_R);
            pounce.tz = Math.min(Math.max(pounce.fz + f.z * POUNCE_LEN, -HALF + KIT_R), HALF - KIT_R);
            cooldown = .55; api.sfx('whoosh'); cat.setStretch(1);
          }
        } else {
          const k = Math.min(pounce.t / .45, 1);
          pos.x = pounce.fx + (pounce.tx - pounce.fx) * k;
          pos.z = pounce.fz + (pounce.tz - pounce.fz) * k;
          pos.y = Math.sin(k * Math.PI) * 1.15;
          // catch a ball mid-air or on landing; PERFECT if it was a long well-timed pounce
          for (const b of balls) {
            if (b.caught || b.delivered) continue;
            if (Math.hypot(b.x - pos.x, b.z - pos.z) < 1.45 && (k > .5 || pos.y < .4)) {
              const startDist = Math.hypot(b.x - pounce.fx, b.z - pounce.fz);
              catchBall(b, startDist >= 2.5 && startDist <= 3.6);
              if (startDist >= 2.5) { b.vy = 4.5; b.pop = 1; } // ball pops up spinning
            }
          }
          if (Math.hypot(pompom.position.x + tree.position.x - .6 - pos.x, pomWorld.z - pos.z) < 1.4 && pomSwing <= 0) batPompom();
          if (k >= 1) {
            pounce = null; pos.y = 0; cat.setStretch(0);
            resolveCircle(pos, KIT_R, boxes);
            api.burst(new T.Vector3(pos.x, .25, pos.z), 0xfff6e8, 7);
          }
        }
        moving = true;
      } else {
        if (moving && !won) {
          pos.x = Math.min(Math.max(pos.x + input.x * 6 * dt, -HALF + KIT_R), HALF - KIT_R);
          pos.z = Math.min(Math.max(pos.z - input.y * 6 * dt, -HALF + KIT_R), HALF - KIT_R);
          resolveCircle(pos, KIT_R, boxes);
          pos.x = Math.min(Math.max(pos.x, -HALF + KIT_R), HALF - KIT_R);
          pos.z = Math.min(Math.max(pos.z, -HALF + KIT_R), HALF - KIT_R);
          const tYaw = Math.atan2(input.x, -input.y);
          let dy = tYaw - yaw;
          while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
          yaw += dy * Math.min(dt * 10, 1);
        }
      }
      moveAmt += ((moving ? 1 : 0) - moveAmt) * Math.min(dt * 8, 1);
      cat.object.position.set(pos.x, pos.y, pos.z);
      cat.object.rotation.y = yaw;
      cat.update(dt, moveAmt);
      hist.push([pos.x, pos.z]); if (hist.length > 260) hist.shift();
      // dust puffs behind the paws while running
      puffT -= dt;
      if (moving && pos.y === 0 && moveAmt > .6 && puffT <= 0) {
        puffT = .16;
        const p = puffs.find(p => p.userData.t < 0) || puffs[0];
        p.userData.t = 0; p.visible = true;
        p.position.set(pos.x - Math.sin(yaw) * .8 + (Math.random() - .5) * .3, .15, pos.z - Math.cos(yaw) * .8 + (Math.random() - .5) * .3);
      }
      for (const p of puffs) {
        if (p.userData.t < 0) continue;
        p.userData.t += dt;
        const k = p.userData.t / .5;
        if (k >= 1) { p.userData.t = -1; p.visible = false; continue; }
        p.scale.setScalar(.6 + k * 1.4); p.position.y += dt * .5;
        p.material.opacity = .55 * (1 - k);
      }
    }

    function updateBalls(dt) {
      const spd = level.ballSpeed || 2;
      for (const b of balls) {
        if (b.delivered) {
          // settle into the basket, yarn reels in
          b.mesh.position.x += (BASKET.x - b.mesh.position.x) * Math.min(dt * 6, 1);
          b.mesh.position.z += (BASKET.z - b.mesh.position.z) * Math.min(dt * 6, 1);
          b.mesh.position.y += (BALL_R + .35 - b.mesh.position.y) * Math.min(dt * 6, 1);
          if (b.tube && b.reel > 0) {
            b.reel -= dt * 2.5;
            b.tube.material.opacity = Math.max(0, b.reel);
            if (b.reel <= 0) { scene.remove(b.tube); b.tube.geometry.dispose(); b.tube = null; }
          }
          continue;
        }
        if (b.caught) {
          b.catchT += dt;
          const f = getFwd();
          const bx = pos.x - f.x * 1.6, bz = pos.z - f.z * 1.6;
          b.mesh.position.set(bx, BALL_R + .15 + Math.sin(api.time * 3) * .07, bz);
          b.mesh.rotation.x += dt * 5; b.mesh.rotation.z += dt * 2;
          // delivery: walk into the basket
          if (Math.hypot(pos.x - BASKET.x, pos.z - BASKET.z) < 1.6) { deliverBall(b); continue; }
          continue;
        }
        // hidden balls nap under the sofa and peek out when you come close
        if (b.hidden) {
          const sx = Math.min(Math.max(pos.x, underSofa.x0), underSofa.x1);
          const near = Math.hypot(b.x - sx, b.z - pos.z) < 3.6 || Math.hypot(b.x - pos.x, b.z - pos.z) < 4;
          if (!near) { b.mesh.position.y += (BALL_R * .72 - b.mesh.position.y) * dt * 4; continue; }
          b.hidden = false; b.z += 2.6; b.x += (rand() - .5) * 2; // dart out from under
          b.mesh.position.y = BALL_R;
          api.sfx('boing');
        }
        // flee from the kitten, some zig-zag
        const dx = b.x - pos.x, dz = b.z - pos.z, d = Math.hypot(dx, dz) || 1;
        if (d < 4.5 && !won) {
          const z = level.zig ? Math.sin(api.time * 3 + b.spin) * 1.2 : 0;
          const tx = dx / d * spd - dz / d * z, tz = dz / d * spd + dx / d * z;
          b.vx += (tx - b.vx) * Math.min(dt * 5, 1);
          b.vz += (tz - b.vz) * Math.min(dt * 5, 1);
        } else { b.vx *= 1 - Math.min(dt * 4, 1); b.vz *= 1 - Math.min(dt * 4, 1); }
        // perfect-pounce pop: spin in the air
        if (b.pop > 0) {
          b.vy -= dt * 12; b.y += b.vy * dt; b.spin += dt * 14;
          if (b.y <= BALL_R) { b.y = BALL_R; b.pop = 0; b.vy = 0; api.burst(new T.Vector3(b.x, .3, b.z), 0xffd23f, 8); }
        }
        const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
        if (hitsBox(nx, b.z, BALL_R, boxes) || Math.abs(nx) > HALF - BALL_R - .5) b.vx *= -1; else b.x = nx;
        if (hitsBox(b.x, nz, BALL_R, boxes) || Math.abs(nz) > HALF - BALL_R - .5) b.vz *= -1; else b.z = nz;
        // never let a ball end up inside furniture (e.g. the tree/wall slot): push it out the nearest side
        for (const bx of boxes) {
          if (!hitsBox(b.x, b.z, BALL_R, bx)) continue;
          const pl = b.x - (bx.x0 - BALL_R), pr = (bx.x1 + BALL_R) - b.x;
          const pt = b.z - (bx.z0 - BALL_R), pb = (bx.z1 + BALL_R) - b.z;
          const m = Math.min(pl, pr, pt, pb);
          if (m === pl) { b.x = bx.x0 - BALL_R; b.vx = -Math.abs(b.vx); }
          else if (m === pr) { b.x = bx.x1 + BALL_R; b.vx = Math.abs(b.vx); }
          else if (m === pt) { b.z = bx.z0 - BALL_R; b.vz = -Math.abs(b.vz); }
          else { b.z = bx.z1 + BALL_R; b.vz = Math.abs(b.vz); }
        }
        const sp = Math.hypot(b.vx, b.vz);
        b.spin += sp * dt / BALL_R;
        b.mesh.position.set(b.x, b.y + Math.sin(b.spin * 3) * .02, b.z);
        b.mesh.rotation.x += b.vz * dt / BALL_R;
        b.mesh.rotation.z -= b.vx * dt / BALL_R;
        // gentle contact catch
        if (Math.hypot(dx, dz) < KIT_R + BALL_R + .25 && b.pop <= 0) catchBall(b, false);
      }
    }

    // ---------- yarn trails: tubes along the kitten's path ----------
    let tubeT = 0;
    function updateTrails(dt) {
      tubeT -= dt;
      if (tubeT > 0) return;
      tubeT = .1;
      for (const b of balls) {
        if (!b.caught || b.delivered) continue;
        const pts = [b.mesh.position.clone()];
        for (let i = 2; i < hist.length; i += 4) {
          pts.push(new T.Vector3(hist[hist.length - i][0], .08, hist[hist.length - i][1]));
          if (i > 120) break;
        }
        if (pts.length < 3) continue;
        const curve = new T.CatmullRomCurve3(pts);
        const geo = new T.TubeGeometry(curve, Math.min(pts.length * 2, 48), .06, 5, false);
        if (!b.tube) {
          b.tube = new T.Mesh(geo, std(b.color, { roughness: .9, transparent: true }));
          scene.add(b.tube);
        } else { b.tube.geometry.dispose(); b.tube.geometry = geo; }
      }
    }

    function updateExtras(dt) {
      // pompom swing
      if (pomSwing > 0) { pomSwing -= dt * .7; pomPivot.rotation.z = Math.sin(pomSwing * 18) * pomSwing * .6; }
      else pomPivot.rotation.z = Math.sin(api.time * .8) * .06;
      // plush wink
      if (plushWink > 0) { plushWink -= dt; plushEyes.forEach(e => e.scale.y = 3.5); }
      else plushEyes.forEach(e => e.scale.y = 1);
      // sparkle rings
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i]; s.userData.t += dt;
        const k = s.userData.t / .6;
        if (k >= 1) { scene.remove(s); s.geometry.dispose(); s.material.dispose(); sparkles.splice(i, 1); continue; }
        s.scale.setScalar(1 + k * 2.5); s.material.opacity = .95 * (1 - k);
      }
      // butterfly visits now and then; the kitten watches it
      butterflyT -= dt;
      if (butterflyT <= 0 && butterflyLife <= 0) { butterflyLife = 8; butterfly.visible = true; butterflyT = 14 + Math.random() * 10; }
      if (butterflyLife > 0) {
        butterflyLife -= dt;
        const k = 1 - butterflyLife / 8;
        butterfly.position.set(-5 + k * 14, 2.4 + Math.sin(api.time * 2.2) * .5, -HALF + 1 + Math.sin(k * 6) * 3 + k * 6);
        butterfly.rotation.y = Math.atan2(Math.cos(k * 6) * 14, Math.cos(api.time * 2.2) * 2);
        wings[0].rotation.y = Math.sin(api.time * 18) * .9;
        wings[1].rotation.y = -Math.sin(api.time * 18) * .9;
        if (butterflyLife <= 0) butterfly.visible = false;
        else if (!pounce && moveAmt < .1 && !won) {
          const tYaw = Math.atan2(butterfly.position.x - pos.x, butterfly.position.z - pos.z);
          let dy = tYaw - yaw;
          while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
          yaw += dy * Math.min(dt * 2, 1);
        }
      }
      // basket goal hint: arrow + glow when carrying yarn
      const carrying = balls.some(b => b.caught && !b.delivered);
      arrow.visible = basketGlow.visible = carrying;
      if (carrying) {
        arrow.position.y = 2 + Math.sin(api.time * 4) * .25;
        basketGlow.scale.setScalar(1 + Math.sin(api.time * 4) * .08);
      }
    }

    let botTarget = null, wp = null, wpUntil = 0, chkX = 0, chkZ = 0, chkT = 0;
    window.__yarn = { balls, get pos() { return pos; }, get carrying() { return balls.filter(b => b.caught && !b.delivered).length; }, get delivered() { return delivered; }, get dbg() { const cb = balls.find(b => b.caught && !b.delivered); return { botTarget: botTarget ? [botTarget.x | 0, botTarget.z | 0] : null, wp, cb: cb ? [+cb.x.toFixed(1), +cb.z.toFixed(1)] : null, dbasket: cb ? +Math.hypot(pos.x - BASKET.x, pos.z - BASKET.z).toFixed(1) : null }; } };
    return {
      update(dt, input) {
        window.__yarn.lastInput = { x: +input.x.toFixed(2), y: +input.y.toFixed(2), a: input.action };
        window.__yarn.trace = window.__yarn.trace || [];
        window.__yarn.trace.push([+api.time.toFixed(2), +pos.x.toFixed(2), +pos.z.toFixed(2), +input.x.toFixed(2), +input.y.toFixed(2), pounce ? pounce.phase : '-', wp ? +wp.x.toFixed(1) : null, wp ? +wp.z.toFixed(1) : null]);
        if (window.__yarn.trace.length > 400) window.__yarn.trace.shift();
        updateKitten(dt, input);
        updateBalls(dt);
        updateTrails(dt);
        updateExtras(dt);
        api.follow(cat.object, new T.Vector3(0, 10, 8.5));
      },
      autoplay() {
        // stuck watch: if we barely moved in the last second, jump to a random clear waypoint
        if (api.time - chkT > 1) {
          if (Math.hypot(pos.x - chkX, pos.z - chkZ) < .6 && api.time >= wpUntil) {
            for (let i = 0; i < 12; i++) {
              const a = (chkT * 2.3999 + i * 1.7) % (Math.PI * 2); // deterministic golden-angle sweep
              const px = pos.x + Math.sin(a) * 3, pz = pos.z - Math.cos(a) * 3;
              if (Math.abs(px) < HALF - 1.5 && Math.abs(pz) < HALF - 1.5 && !boxes.some(bb => hitsBox(px, pz, 1, bb))) {
                wp = { x: px, z: pz }; break;
              }
            }
          }
          chkX = pos.x; chkZ = pos.z; chkT = api.time;
        }
        if (won) return { x: 0, y: 0, action: false };
        // carrying yarn? deliver it to the basket
        const carrying = balls.find(b => b.caught && !b.delivered);
        if (carrying) {
          const dx = BASKET.x - pos.x, dz = BASKET.z - pos.z;
          const d = Math.hypot(dx, dz) || 1;
          return steer(dx / d, dz / d, BASKET.x, BASKET.z);
        }
        // pick the nearest free ball (hysteresis keeps the same target)
        let best = null, bs = 1e9;
        for (const b of balls) {
          if (b.caught || b.delivered) continue;
          const d = Math.hypot(b.x - pos.x, b.z - pos.z);
          const s = d - (b === botTarget ? 4 : 0);
          if (s < bs) { bs = s; best = b; }
        }
        if (!best) return { x: 0, y: 0, action: false };
        botTarget = best;
        // hidden balls nap under the sofa: approach the sofa front to make them peek out
        if (best.hidden) return steer(best.x - pos.x, -8.9 - pos.z, best.x, -8.9, best);
        const bd = Math.hypot(best.x - pos.x, best.z - pos.z);
        // close enough: just chase straight in — the contact catch is generous
        if (bd < 2.6) {
          const f = getFwd();
          const flip = Math.floor(api.time * 5) % 2 === 0;
          const action = bd > 2.3 && f.x * (best.x - pos.x) / bd + f.z * (best.z - pos.z) / bd > .6 && flip && !pounce && cooldown <= 0;
          return { x: (best.x - pos.x) / bd, y: -(best.z - pos.z) / bd, action };
        }
        return steer(best.x - pos.x, best.z - pos.z, best.x, best.z, best);
      },
    };

    // is the straight segment clear of furniture (with a little margin)?
    function pathClear(x0, z0, x1, z1) {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.ceil(L / .6));
      for (let i = 1; i <= n; i++) {
        const px = x0 + (x1 - x0) * i / n, pz = z0 + (z1 - z0) * i / n;
        if (Math.abs(px) > HALF - 1 || Math.abs(pz) > HALF - 1) return false;
        for (const b of boxes) if (hitsBox(px, pz, .72, b)) return false;
      }
      return true;
    }
    // waypoint navigation: when the direct path is blocked, hop corner-to-corner around the blocker.
    // On arrival at a corner we must pick the NEXT corner at least minLeg away — no tie-flip oscillation.
    function pickCorner(dx, dz, tx, tz, minLeg) {
      const d = Math.hypot(tx - pos.x, tz - pos.z);
      let blocker = null;
      for (let i = 1; i <= Math.ceil(d / .5) && !blocker; i++) {
        const px = pos.x + dx * i * .5, pz = pos.z + dz * i * .5;
        for (const b of boxes) if (hitsBox(px, pz, .72, b)) { blocker = b; break; }
      }
      if (!blocker) return null;
      let best = null, bs = 1e9;
      for (const [cx, cz] of [[blocker.x0 - 1.2, blocker.z0 - 1.2], [blocker.x1 + 1.2, blocker.z0 - 1.2],
        [blocker.x0 - 1.2, blocker.z1 + 1.2], [blocker.x1 + 1.2, blocker.z1 + 1.2]]) {
        if (Math.abs(cx) > HALF - 1 || Math.abs(cz) > HALF - 1) continue;
        const legA = Math.hypot(cx - pos.x, cz - pos.z);
        if (legA < minLeg) continue;
        if (!pathClear(pos.x, pos.z, cx, cz)) continue;
        const back = Math.max(0, .25 - ((cx - pos.x) * dx + (cz - pos.z) * dz) / (legA || 1)) * 10;
        const sc = legA + Math.hypot(tx - cx, tz - cz) + back;
        if (sc < bs) { bs = sc; best = { x: cx, z: cz }; }
      }
      return best;
    }
    function steer(dx, dz, tx, tz, target = null) {
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      const clear = pathClear(pos.x, pos.z, tx, tz);
      if (wp && clear) { wp = null; wpUntil = 0; }
      if (!wp && !clear) { wp = pickCorner(dx, dz, tx, tz, 0); wpUntil = api.time + 1.6; }
      else if (wp && !clear && Math.hypot(wp.x - pos.x, wp.z - pos.z) < 1.5 && api.time >= wpUntil) {
        const c = pickCorner(dx, dz, tx, tz, 1.5);
        if (c) { wp = c; wpUntil = api.time + 1.6; }
      }
      let gx = tx, gz = tz;
      if (wp) { gx = wp.x; gz = wp.z; }
      let mx = gx - pos.x, mz = gz - pos.z;
      const ml = Math.hypot(mx, mz) || 1;
      mx /= ml; mz /= ml;
      const f = getFwd();
      const facing = f.x * mx + f.z * mz;
      // pounce from ~3 units away (perfect range) when lined up; else keep chasing for the contact catch
      const flip = Math.floor(api.time * 5) % 2 === 0;
      const action = target && d > 2.3 && d < 3.8 && facing > .6 && flip && !pounce && cooldown <= 0;
      return { x: mx, y: -mz, action };
    }
  },
});