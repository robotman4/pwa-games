import { startGame, THREE } from '../../shared/engine.js';

// ---------- shared geometries & materials ----------
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPH = new THREE.SphereGeometry(1, 16, 12);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const CONE = new THREE.ConeGeometry(1, 1, 4);
const TOR = new THREE.TorusGeometry(1, .13, 10, 28);
const MATS = {};
const mat = c => MATS[c] || (MATS[c] = new THREE.MeshStandardMaterial({ color: c }));
function put(parent, geo, c, x, y, z, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat(c));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; parent.add(m); return m;
}

// ---------- item shapes: milk bottle, egg basket, hay bale ----------
function makeItem(type) {
  const g = new THREE.Group();
  if (type === 'milk') {
    put(g, CYL, 0xffffff, 0, .5, 0, .32, 1, .32);
    put(g, CYL, 0xffffff, 0, 1.08, 0, .15, .3, .15);
    put(g, CYL, 0x4499ff, 0, 1.25, 0, .17, .1, .17);
  } else if (type === 'eggs') {
    put(g, CYL, 0xc08a4a, 0, .16, 0, .5, .32, .5);
    [[-.2, .12], [.2, .12], [0, -.22], [0, .25]].forEach(([x, z]) => put(g, SPH, 0xfff6e6, x, .38, z, .16, .2, .16));
  } else {
    put(g, BOX, 0xe8c34a, 0, .4, 0, .95, .75, .6);
    put(g, BOX, 0xc79a2e, 0, .4, 0, .99, .1, .64);
  }
  return g;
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
    stream: [8, -46, -8, -46], // little blue stream crossing the road
    bridge: [0, -46], // wooden bridge deck over the stream
  },
];

startGame({
  id: 'moo-moo-delivery', title: 'Moo-Moo Delivery', icon: '🚜', action: '📯', levels,
  build(api, level) {
    const { scene } = api;

    // ----- ground -----
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), mat(0x7ccf5a));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    // ----- dirt road from points: wide sandy road with a lighter middle stripe -----
    const road = level.road;
    const d0 = new THREE.Vector2(road[1][0] - road[0][0], road[1][1] - road[0][1]).normalize();
    for (let i = 0; i < road.length - 1; i++) {
      const [x1, z1] = road[i], [x2, z2] = road[i + 1];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      const ang = Math.atan2(dx, dz);
      const seg = put(scene, BOX, 0xd9b47a, (x1 + x2) / 2, .05, (z1 + z2) / 2, 5.5, .1, len + 5.5);
      seg.rotation.y = ang; seg.castShadow = false;
      const stripe = put(scene, BOX, 0xeccf9c, (x1 + x2) / 2, .11, (z1 + z2) / 2, 2.2, .12, len + 5.5);
      stripe.rotation.y = ang; stripe.castShadow = false;
    }

    // ----- soft green hills around the edges -----
    const HILL_G = [0x69bd4c, 0x8ad868, 0x59ad41, 0x74c957];
    [[-48, -75], [42, -85], [-55, 0], [52, -25], [-25, -95], [30, 18], [-45, -40]].forEach(([hx, hz], i) => {
      const hill = put(scene, SPH, HILL_G[i % HILL_G.length], hx, 0, hz, 16 + (i % 3) * 5, 5 + (i % 2) * 2, 13);
      hill.castShadow = false;
    });

    // ----- ponds -----
    [[-19, 11, 4.5, 3.2], [25, -31, 3.5, 2.6]].forEach(([px, pz, rx, rz]) => {
      const pond = put(scene, SPH, 0x4aa8e8, px, .02, pz, rx, .06, rz); pond.castShadow = false;
    });

    // ----- stream + bridge (level 5) -----
    if (level.stream) {
      const [x1, z1, x2, z2] = level.stream;
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      const water = put(scene, BOX, 0x4aa8e8, (x1 + x2) / 2, .02, (z1 + z2) / 2, 5, .06, len);
      water.rotation.y = Math.atan2(dx, dz); water.castShadow = false;
    }
    if (level.bridge) {
      const [bx, bz] = level.bridge;
      const deck = put(scene, BOX, 0x9a6a3a, bx, .12, bz, 5, .2, 7);
      deck.castShadow = false;
      put(scene, BOX, 0x7a5230, bx - 2.4, .5, bz, .2, .8, 7);
      put(scene, BOX, 0x7a5230, bx + 2.4, .5, bz, .2, .8, 7);
    }

    // ----- dairy (start): white barn with big milk bottle on the roof, off to the side of the road -----
    const dairy = new THREE.Group();
    const [dx0, dz0] = level.dairy; dairy.position.set(dx0 - d0.y * 11, 0, dz0 + d0.x * 11); scene.add(dairy);
    put(dairy, BOX, 0xf5f5f0, 0, 2, -4, 8, 4, 6);
    const roof = put(dairy, CONE, 0xdd4444, 0, 5, -4, 6.4, 2.4, 5); roof.rotation.y = Math.PI / 4;
    put(dairy, BOX, 0x885522, 0, 1.4, -1, 2.2, 2.8, .3); // door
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
      put(inner, BOX, c, 0, 1.5, 0, 5, 3, 4);
      const roof = put(inner, CONE, 0xbb4433, 0, 4.2, 0, 4.4, 2.4, 3.6); roof.rotation.y = Math.PI / 4;
      put(inner, BOX, 0x775533, 0, 1, 2.05, 1.4, 2, .2);
      put(inner, BOX, 0x996644, 1.5, 4.3, -.9, .7, 1.8, .7); // chimney
      // family: 2 round figures by the door
      const family = [];
      [[-1.2, 0xffddbb], [1.2, 0xeeaa77]].forEach(([fx, fc], j) => {
        const f = new THREE.Group(); f.position.set(fx, 0, 2.8);
        put(f, SPH, fc, 0, .7, 0, .55, .7, .5);
        put(f, SPH, fc, 0, 1.5, 0, .35);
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
      [[0, 0, 0, 1.8, 1.4, .9], [-1.3, -.3, 0, 1, 1, 1], [1.3, -.3, 0, 1, 1, 1]].forEach(([bx, by, bz, sx, sy, sz]) => {
        const puff = put(bubble, SPH, 0xffffff, bx, by, bz, sx, sy, sz); puff.castShadow = false;
      });
      const orderMeshes = h.orders.map((t, j) => {
        const item = makeItem(t); item.scale.setScalar(.8);
        item.position.x = (j - (h.orders.length - 1) / 2) * 1.3;
        bubble.add(item); return item;
      });
      return { g, ring, ringPos, bubble, orderMeshes, orders: h.orders.slice(), remaining: h.orders.length, family, done: false, jump: 0, px: h.pos[0], pz: h.pos[1] };
    });

    // ----- tractor with trailer: starts on the road 6 units in front of the dairy, facing along it -----
    const tractor = new THREE.Group();
    tractor.position.set(level.road[0][0] + d0.x * 6, 0, level.road[0][1] + d0.y * 6);
    tractor.scale.setScalar(1.3); scene.add(tractor);
    put(tractor, BOX, 0xdd3333, 0, .75, -.5, 1.5, .9, 2.8); // body + hood (front is -Z)
    put(tractor, BOX, 0xdd3333, 0, .9, 1.1, 1.6, .9, 1.4); // rear body
    put(tractor, BOX, 0xdd3333, 0, 1.75, 1.1, 1.4, 1.2, 1.3); // cab
    put(tractor, BOX, 0x9fd8ff, 0, 1.85, .42, 1.1, .7, .1); // window, front of cab
    put(tractor, BOX, 0x9fd8ff, 0, 1.85, 1.78, 1.1, .7, .1); // window, back of cab
    put(tractor, CYL, 0x555555, .5, 1.7, -1.3, .1, 1.1, .1); // exhaust pipe on the hood
    const wheels = [];
    [[-1.0, 1.0, .7], [1.0, 1.0, .7]].forEach(([wx, wz, r]) => {
      const w = put(tractor, CYL, 0x222222, wx, r, wz, r, .45, r); w.rotation.z = Math.PI / 2; wheels.push({ w, r });
    });
    [[-.85, -1.1, .45], [.85, -1.1, .45]].forEach(([wx, wz, r]) => {
      const w = put(tractor, CYL, 0x222222, wx, r, wz, r, .4, r); w.rotation.z = Math.PI / 2; wheels.push({ w, r });
    });
    // trailer behind
    const trailer = new THREE.Group(); trailer.position.set(0, 0, 2.7); tractor.add(trailer);
    put(trailer, BOX, 0x88aa44, 0, .5, 0, 1.8, .3, 2.4);
    put(trailer, CYL, 0x222222, -.9, .4, 0, .4, .2, .4).rotation.z = Math.PI / 2;
    put(trailer, CYL, 0x222222, .9, .4, 0, .4, .2, .4).rotation.z = Math.PI / 2;
    // crates on trailer (collected up front, delivered from here)
    const allItems = houses.flatMap(h => h.orders);
    const crates = allItems.map((t, i) => {
      const c = new THREE.Group();
      put(c, BOX, CRATE_COLORS[t], 0, .35, 0, .8);
      const icon = makeItem(t); icon.scale.setScalar(.45); icon.position.y = .7; c.add(icon);
      const col = i % 2, row = Math.floor(i / 2);
      c.position.set(col ? .45 : -.45, .65, -.8 + row * .8);
      trailer.add(c); return { type: t, mesh: c, row };
    });

    // ----- fence posts along parts of the road -----
    for (let i = 0; i < road.length - 1; i += 1) {
      const [x1, z1] = road[i], [x2, z2] = road[i + 1];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      const nx = -dz / len * 3.4, nz = dx / len * 3.4;
      const n = Math.floor(len / 3);
      for (let k = 0; k <= n; k++) {
        const px = x1 + dx * (k / n) + nx, pz = z1 + dz * (k / n) + nz;
        put(scene, BOX, 0xffffff, px, .5, pz, .18, 1, .18);
      }
    }

    // ----- trees & hay bales scattered -----
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const nearRoad = (x, z) => road.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 6) ||
      houses.some(h => Math.hypot(x - h.px, z - h.pz) < 9);
    for (let i = 0; i < 26; i++) {
      const x = (rnd() - .5) * 90, z = -rnd() * 80 + 10;
      if (nearRoad(x, z)) continue;
      const t = new THREE.Group(); t.position.set(x, 0, z); scene.add(t);
      put(t, CYL, 0x8a6238, 0, 1, 0, .35, 2, .35);
      put(t, SPH, 0x3faa44, 0, 2.8, 0, 1.6, 1.8, 1.6);
    }
    for (let i = 0; i < 8; i++) {
      const x = (rnd() - .5) * 70, z = -rnd() * 70;
      if (nearRoad(x, z)) continue;
      const bale = put(scene, CYL, 0xe0c060, x, .8, z, .8, 1.2, .8);
      bale.rotation.x = Math.PI / 2; bale.rotation.z = rnd() * 3;
    }

    // ----- puddles on the grass -----
    const puddles = [];
    for (let i = 0; i < 6; i++) {
      const x = (rnd() - .5) * 60, z = -rnd() * 60;
      if (nearRoad(x, z)) continue;
      const p = put(scene, SPH, 0x66bbee, x, .02, z, 1.8, .04, 1.4);
      p.castShadow = false; puddles.push({ x, z, r: 2 });
    }

    // ----- wandering sheep -----
    const sheep = (level.sheep || []).map(([x, z]) => {
      const s = new THREE.Group(); s.position.set(x, 0, z); scene.add(s);
      put(s, SPH, 0xfafafa, 0, .8, 0, .8, .65, .9); // fluffy body
      put(s, SPH, 0x443333, 0, 1, -.95, .35); // head
      put(s, SPH, 0xfafafa, 0, 1.35, -.9, .2); // tuft
      [[-.4, .5], [.4, .5], [-.4, -.5], [.4, -.5]].forEach(([lx, lz]) => put(s, CYL, 0x443333, lx, .3, lz, .1, .6, .1));
      return { mesh: s, home: new THREE.Vector2(x, z), dir: Math.random() * Math.PI * 2, timer: Math.random() * 2, bounce: 0 };
    });

    // ----- bouncing arrow over the next house -----
    const arrow = new THREE.Group(); scene.add(arrow);
    put(arrow, CONE, 0xff3355, 0, .6, 0, .5, 1, .5).rotation.x = Math.PI;
    put(arrow, BOX, 0xff3355, 0, 1.3, 0, .35, .8, .35);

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
    api.onTap((ray) => { // tap: cows... here: clicking anything makes animals react
      if (ray.intersectObjects(sheep.map(s => s.mesh), true).length) { moo(); return; }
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
      house.bubble.children.filter(o => o.isGroup).forEach(o => house.bubble.remove(o));
      house.orders.forEach((t, j) => {
        const it = makeItem(t); it.scale.setScalar(.8);
        it.position.x = (j - (house.orders.length - 1) / 2) * 1.3;
        house.bubble.add(it);
      });
      house.jump = 1;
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
          speed += (maxSpeed - speed) * Math.min(1, dt * 4);
        } else speed *= Math.max(0, 1 - dt * 5);
        tractor.position.x -= Math.sin(heading) * speed * dt;
        tractor.position.z -= Math.cos(heading) * speed * dt;
        tractor.rotation.y = heading;
        tractor.position.y = Math.sin(api.time * 20) * .03 * (speed > 1 ? 1 : 0); // gentle rumble
        wheels.forEach(({ w, r }) => { w.rotation.x -= speed * dt / r; });

        // exhaust smoke
        smokeT -= dt;
        if (smokeT <= 0 && speed > .5) {
          smokeT = .25;
          const p = put(scene, SPH, 0xdddddd, 0, 0, 0, .2); p.castShadow = false;
          p.position.copy(tractor.localToWorld(new THREE.Vector3(.5, 2.35, -1.3)));
          smoke.push({ mesh: p, life: 1 });
        }
        for (let i = smoke.length - 1; i >= 0; i--) {
          const s = smoke[i]; s.life -= dt * 1.5; s.mesh.position.y += dt * 2; s.mesh.scale.setScalar(Math.max(.05, s.life) * .25);
          if (s.life <= 0) { scene.remove(s.mesh); smoke.splice(i, 1); }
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
          if (h.jump > 0) { // family jumps & waves
            h.jump -= dt;
            h.family.forEach((f, j) => {
              f.position.y = Math.abs(Math.sin(api.time * 10 + j)) * .6;
              f.rotation.z = Math.sin(api.time * 12) * .3;
            });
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

        // --- horn ---
        if (input.actionPressed) {
          api.melody([392, 330], .15, 'square');
          if (mooCd <= 0) { moo(); mooCd = .8; }
          flap();
          api.burst(tractor.position.clone().setY(2.5), 0xffee66, 8);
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