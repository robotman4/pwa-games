import { startGame, THREE } from '../../shared/engine.js';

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
];

const cellPos = (c, r) => [(c - (N - 1) / 2) * PITCH, (r - (N - 1) / 2) * PITCH];
const PASTELS = [0xffb3ba, 0xb5ead7, 0xa0e7ff, 0xfdffb6, 0xd9c9ff, 0xffd6a5];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

startGame({
  id: 'splashy-copter', title: 'Splashy Copter', icon: '🚁', action: '💧', levels,
  build(api, level) {
    const { scene } = api;
    const S = (c, opts = {}) => new THREE.MeshStandardMaterial({ color: c, ...opts });

    // ---------- ground + roads ----------
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(PITCH * (N + 2), PITCH * (N + 2)), S(0x7ccf5a));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const roadMat = S(0x9e9e9e);
    const roadGeo = new THREE.PlaneGeometry(PITCH, PITCH * N + PITCH);
    for (let i = 0; i < N + 1; i++) {
      const off = (i - N / 2) * PITCH;
      for (const rot of [0, 1]) {
        const road = new THREE.Mesh(roadGeo, roadMat);
        road.rotation.x = -Math.PI / 2; road.rotation.z = rot * Math.PI / 2;
        road.position.set(rot ? 0 : off, .01 + i * .001, rot ? off : 0);
        road.receiveShadow = true; scene.add(road);
      }
    }

    // ---------- buildings ----------
    const bodyGeo = new THREE.BoxGeometry(5, 1, 5);
    const roofGeo = new THREE.BoxGeometry(5.5, .35, 5.5);
    const winGeo = new THREE.BoxGeometry(.7, .9, .12);
    const winMat = S(0xfff3b0, { emissive: 0x665522 });
    // water tank levels (3+) have a lake in one park cell — pick a cell without fires
    const LAKE_CELLS = [[2, 2], [0, 4], [4, 0], [2, 0], [0, 0], [4, 4], [2, 4], [4, 2]];
    const lakeCell = level.tank ? LAKE_CELLS.find(([c, r]) => !level.fires.some(([fc, fr]) => fc === c && fr === r)) : null;

    const buildings = [];                    // { x, z, h, group, bounce } (null on the lake cell)
    const wins = [];                         // instance transforms
    for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) {
      if (lakeCell && c === lakeCell[0] && r === lakeCell[1]) { buildings.push(null); continue; }
      const [x, z] = cellPos(c, r);
      const h = rand(2, 7);
      const g = new THREE.Group(); g.position.set(x, 0, z);
      const bodyCol = pick(PASTELS);
      const body = new THREE.Mesh(bodyGeo, S(bodyCol));
      body.scale.y = h; body.position.y = h / 2; body.castShadow = body.receiveShadow = true;
      // roof: lighter shade of the building's own color
      const roof = new THREE.Mesh(roofGeo, S(new THREE.Color(bodyCol).lerp(new THREE.Color(0xffffff), .5)));
      roof.position.y = h + .17; roof.castShadow = true;
      g.add(body, roof); scene.add(g);
      // roof detail: water tank or antenna on some roofs
      const det = Math.random();
      if (det < .22) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .8, 12), S(pick(PASTELS)));
        tank.position.set(rand(-1.4, 1.4), h + .75, rand(-1.4, 1.4)); tank.castShadow = true;
        g.add(tank);
      } else if (det < .4) {
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.6, 6), S(0xffffff));
        ant.position.set(rand(-1.4, 1.4), h + 1.1, rand(-1.4, 1.4));
        const knob = new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 6), S(0xff5566, { emissive: 0x551122 }));
        knob.position.y = .8; ant.add(knob);
        g.add(ant);
      }
      buildings.push({ x, z, h, group: g, bounce: 0 });
      // rows of windows on all 4 sides
      for (let face = 0; face < 4; face++) {
        for (let y = 1.3; y < h - .6; y += 1.3) {
          for (const side of [-1.2, 1.2]) {
            const off = 2.53;
            const p = face === 0 ? [x + side, y, z + off] : face === 1 ? [x + side, y, z - off]
              : face === 2 ? [x + off, y, z + side] : [x - off, y, z + side];
            wins.push([p, face >= 2]);
          }
        }
      }
    }
    const winMesh = new THREE.InstancedMesh(winGeo, winMat, wins.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    wins.forEach(([p, side], i) => {
      q.setFromEuler(e.set(0, side ? Math.PI / 2 : 0, 0));
      winMesh.setMatrixAt(i, m4.compose(new THREE.Vector3(...p), q, new THREE.Vector3(1, 1, 1)));
    });
    scene.add(winMesh);

    // ---------- fires: big, glowing, dramatic ----------
    const bigGeo = new THREE.ConeGeometry(.65, 2.2, 8);
    const midGeo = new THREE.ConeGeometry(.5, 1.7, 8);
    const smallGeo = new THREE.ConeGeometry(.35, 1.1, 8);
    const smokeGeo = new THREE.SphereGeometry(.5, 10, 8);
    const fireMats = [
      S(0xff2200, { emissive: 0xdd2200 }), S(0xff7b00, { emissive: 0xff5500 }), S(0xffdd33, { emissive: 0xffaa00 }),
    ];
    const fires = level.fires.map(([c, r]) => {
      const b = buildings[r * N + c];
      const g = new THREE.Group(); g.position.set(b.x, b.h + .35, b.z);
      const cones = [];
      const addCone = (geo, mat, x, y, z) => {
        const cone = new THREE.Mesh(geo, mat);
        cone.position.set(x, y, z);
        cone.userData.seed = Math.random() * 10;
        g.add(cone); cones.push(cone);
      };
      for (let i = 0; i < 3; i++) {           // big red/orange ring
        const a = i / 3 * Math.PI * 2 + .4;
        addCone(bigGeo, fireMats[i % 2], Math.cos(a) * .75, 1.1, Math.sin(a) * .75);
      }
      addCone(midGeo, fireMats[1], rand(-.4, .4), .85, rand(-.4, .4));
      addCone(smallGeo, fireMats[2], rand(-.2, .2), .55, rand(-.2, .2));
      addCone(smallGeo, fireMats[2], rand(-.2, .2), .55, rand(-.2, .2));
      const puffs = [];
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(smokeGeo, S(0x888888, { transparent: true, opacity: .7 }));
        puff.userData.off = i / 3;
        g.add(puff); puffs.push(puff);
      }
      scene.add(g);
      return { g, cones, puffs, x: b.x, z: b.z, b, health: 1, out: false, t: 0, fade: 0 };
    });

    // ---------- lake with ducks (tank levels) ----------
    let lake = null;
    if (lakeCell) {
      const [lx, lz] = cellPos(lakeCell[0], lakeCell[1]);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, .14, 28),
        S(0x3d9bff, { roughness: .15, metalness: .2 }));
      water.position.set(lx, .07, lz); scene.add(water);
      const duckBodyGeo = new THREE.SphereGeometry(.3, 10, 8);
      const duckHeadGeo = new THREE.SphereGeometry(.18, 8, 6);
      const beakGeo = new THREE.ConeGeometry(.08, .22, 6);
      const duckMat = S(0xfff3b0), beakMat = S(0xff9500);
      const ducks = [];
      for (let i = 0; i < 3; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(duckBodyGeo, duckMat); body.scale.set(1, .85, 1.2); g.add(body);
        const head = new THREE.Mesh(duckHeadGeo, duckMat); head.position.set(0, .35, .22); g.add(head);
        const beak = new THREE.Mesh(beakGeo, beakMat);
        beak.rotation.x = Math.PI / 2; beak.position.set(0, .33, .42); g.add(beak);
        const a = i / 3 * Math.PI * 2 + .6;
        g.position.set(lx + Math.cos(a) * 1.4, .25, lz + Math.sin(a) * 1.4);
        g.rotation.y = -a - Math.PI / 2;
        scene.add(g);
        ducks.push({ g, seed: i * 2.1 });
      }
      lake = { x: lx, z: lz, ducks };
    }

    // ---------- trees along the roads + toy cars ----------
    const treeTrunkGeo = new THREE.CylinderGeometry(.18, .22, .8, 8);
    const treeTopGeo = new THREE.SphereGeometry(.75, 12, 10);
    const trunkMat = S(0x8d6e63);
    const treeMats = [S(0x4caf50), S(0x66bb6a), S(0x388e3c)];
    for (let i = 0; i < 12; i++) {
      const line = (Math.floor(rand(0, N + 1)) - N / 2) * PITCH;   // road line
      const along = rand(-HALF - 3, HALF + 3);
      const side = pick([-1, 1]) * rand(1, 1.6);
      const vert = Math.random() < .5;
      const x = vert ? line + side : along, z = vert ? along : line + side;
      const t = new THREE.Group(); t.position.set(x, 0, z);
      const trunk = new THREE.Mesh(treeTrunkGeo, trunkMat); trunk.position.y = .4; t.add(trunk);
      const top = new THREE.Mesh(treeTopGeo, pick(treeMats));
      top.position.y = 1.25; top.castShadow = true; t.add(top);
      scene.add(t);
    }
    const cars = [];
    const carBodyGeo = new THREE.BoxGeometry(1.3, .45, .7);
    const wheelGeo = new THREE.CylinderGeometry(.16, .16, .12, 10);
    const wheelMat = S(0x333333);
    const CAR_COLS = [0xff8a80, 0x82b3ff, 0xfff176, 0xa5d6a7, 0xffcc80];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(carBodyGeo, S(CAR_COLS[i])); body.castShadow = true; body.position.y = .35;
      g.add(body);
      for (const [wx, wz] of [[-.4, .38], [.4, .38], [-.4, -.38], [.4, -.38]]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.x = Math.PI / 2; w.position.set(wx, .16, wz); g.add(w);
      }
      const vert = i % 2 === 0;
      const line = (Math.floor(rand(0, N + 1)) - N / 2) * PITCH + rand(-.6, .6);
      const dir = Math.random() < .5 ? 1 : -1;
      g.position.set(vert ? line : rand(-HALF, HALF), 0, vert ? rand(-HALF, HALF) : line);
      if (!vert) g.rotation.y = Math.PI / 2;
      scene.add(g);
      cars.push({ g, vert, dir, sp: rand(1.5, 2.5) });
    }

    // ---------- copter ----------
    const copter = new THREE.Group(); copter.position.set(0, FLY_H, 6);
    copter.scale.setScalar(.75); scene.add(copter);
    const bodyM = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 16), S(0xff4455));
    bodyM.scale.set(1, .95, 1.1); bodyM.castShadow = true; copter.add(bodyM);
    const eyeM = S(0xbfefff, { emissive: 0x224455 });
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.55, 14, 12), eyeM);
    eye.position.set(0, .25, .8); copter.add(eye);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(.14, .3, 1.8, 10), S(0xff4455));
    tail.rotation.x = Math.PI / 2; tail.position.set(0, .2, -1.6); copter.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(.12, .9, .6), S(0xffcc00));
    fin.position.set(0, .6, -2.4); copter.add(fin);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(4.2, .08, .5), S(0x444444));
    rotor.position.y = 1.35; copter.add(rotor);
    const rotor2 = new THREE.Mesh(new THREE.BoxGeometry(.5, .08, 4.2), S(0x444444));
    rotor2.position.y = 1.35; copter.add(rotor2);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .5, 8), S(0x888888));
    mast.position.y = 1.15; copter.add(mast);
    const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.1, .2), S(0x444444));
    tailRotor.position.set(.2, .5, -2.4); copter.add(tailRotor);
    // white stripe around the body
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(1.04, .1, 8, 24), S(0xffffff));
    stripe.rotation.x = Math.PI / 2; stripe.scale.set(1, 1.1, 1); stripe.position.y = .05; copter.add(stripe);
    // white skids
    for (const sx of [-.6, .6]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.6, 8), S(0xffffff));
      skid.rotation.x = Math.PI / 2; skid.position.set(sx, -1.15, .1); copter.add(skid);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .5, 6), S(0xffffff));
      strut.position.set(sx, -.95, .1); copter.add(strut);
    }

    // water landing ring + goal arrow
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, .18, 10, 40),
      new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: .8 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .06; scene.add(ring);
    // height of whatever is under a point: rooftop, else ground
    const surfaceY = (x, z) => {
      for (const b of buildings)
        if (b && Math.abs(x - b.x) < 2.75 && Math.abs(z - b.z) < 2.75) return b.h + .45;
      return .06;
    };
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(.9, 1.8, 12), S(0xffdd00, { emissive: 0x775500 }));
    arrow.rotation.x = Math.PI; scene.add(arrow);

    // ---------- water drops (reused pool) ----------
    const dropGeo = new THREE.SphereGeometry(.16, 8, 6);
    const dropMat = S(0x44aaff, { emissive: 0x113366 });
    const drops = [];
    for (let i = 0; i < 36; i++) {
      const d = new THREE.Mesh(dropGeo, dropMat); d.visible = false; scene.add(d);
      drops.push({ m: d, v: new THREE.Vector3(), alive: false });
    }
    let dropCount = 0;
    const spawnDrop = () => {
      const d = drops.find(x => !x.alive); if (!d) return;
      d.alive = true; d.m.visible = true;
      d.m.position.copy(copter.position).add(new THREE.Vector3(rand(-.6, .6), -.6, rand(-.6, .6)));
      d.v.set(rand(-1, 1), -6, rand(-1, 1));
      d.ty = surfaceY(d.m.position.x, d.m.position.z);   // splash on roof or ground
    };

    // ---------- birds ----------
    const birdGeo = new THREE.SphereGeometry(.45, 10, 8);
    const wingGeo = new THREE.BoxGeometry(1.1, .08, .5);
    const birds = [];
    for (let i = 0; i < level.birds; i++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(birdGeo, S(0xffffff)); b.castShadow = true; g.add(b);
      const wl = new THREE.Mesh(wingGeo, S(0xffffff)); wl.position.x = -.75;
      const wr = new THREE.Mesh(wingGeo, S(0xffffff)); wr.position.x = .75;
      g.add(wl, wr); scene.add(g);
      birds.push({ g, wl, wr, a: (i / level.birds) * Math.PI * 2, r: rand(8, 14), sp: rand(.25, .45) * (i % 2 ? 1 : -1), cx: rand(-6, 6), cz: rand(-6, 6) });
    }

    // ---------- state ----------
    const vel = new THREE.Vector3();
    let won = false;
    const tmp = new THREE.Vector3();
    const TANK_MAX = 5, TANK_USE = TANK_MAX / 4;         // ~4 s of spraying
    let tank = level.tank ? TANK_MAX : Infinity;
    let glugT = 0, hudDrops = TANK_MAX;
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
        rotor.rotation.y += dt * 30; rotor2.rotation.y += dt * 30;
        tailRotor.rotation.x += dt * 40;

        // ring follows the copter, sitting on rooftop or ground
        ring.position.x = copter.position.x; ring.position.z = copter.position.z;
        ring.position.y = THREE.MathUtils.lerp(ring.position.y, surfaceY(ring.position.x, ring.position.z), 8 * dt);
        const pulse = 1 + Math.sin(api.time * 5) * .03;
        ring.scale.set(pulse, pulse, 1);

        // --- water tank: spray usage + refill over the lake ---
        let overLake = false;
        if (lake && level.tank && tank < TANK_MAX) {
          const ld = Math.hypot(copter.position.x - lake.x, copter.position.z - lake.z);
          if (ld < 3) {
            overLake = true;
            tank = Math.min(TANK_MAX, tank + dt * TANK_MAX);   // full refill in ~1 s
            glugT += dt;
            if (glugT > .2) { glugT = 0; api.sfx('pick'); }
          }
        }
        const hudWater = Math.ceil(tank);
        if (level.tank && hudWater !== hudDrops) { hudDrops = hudWater; updateHud(); }
        // ring turns bright over the lake
        ring.material.color.lerp(overLake ? ringBright : ringBase, Math.min(1, 10 * dt));
        // ducks bob on the water
        for (const d of lake ? lake.ducks : []) {
          d.g.position.y = .25 + Math.sin(api.time * 2.5 + d.seed) * .07;
          d.g.rotation.z = Math.sin(api.time * 2 + d.seed) * .1;
        }

        // --- arrow above the nearest burning fire (or over the lake when tank is empty) ---
        const lit = fires.filter(f => !f.out);
        const tankEmpty = level.tank && tank <= 0;
        if (tankEmpty && lake) {
          arrow.visible = true;
          arrow.position.set(lake.x, 4.5 + Math.sin(api.time * 4) * .5, lake.z);
          arrow.rotation.y += dt * 3;
        } else if (lit.length) {
          let best = lit[0], bd = Infinity;
          for (const f of lit) {
            const d = (f.x - copter.position.x) ** 2 + (f.z - copter.position.z) ** 2;
            if (d < bd) { bd = d; best = f; }
          }
          arrow.visible = true;
          arrow.position.set(best.x, best.g.position.y + 3.8 + Math.sin(api.time * 4) * .4, best.z);
          arrow.rotation.y += dt * 3;
        } else arrow.visible = false;

        // --- spraying water ---
        const spraying = input.action && (!level.tank || tank > 0);
        if (level.tank && spraying) tank = Math.max(0, tank - dt * TANK_USE);
        if (spraying) for (let i = 0; i < 2; i++) spawnDrop();
        for (const d of drops) {
          if (!d.alive) continue;
          d.v.y -= 14 * dt;
          d.m.position.addScaledVector(d.v, dt);
          if (d.m.position.y < d.ty + .1) {
            d.alive = false; d.m.visible = false;
            if (++dropCount % 4 === 0) api.burst(d.m.position, [0xffffff, 0xbfefff], 3);   // tiny splash
          }
        }

        // --- fires ---
        let left = 0;
        for (const f of fires) {
          if (f.out) {
            // white smoke floats away
            f.fade += dt;
            for (const p of f.puffs) {
              p.position.y += dt * 1.5;
              p.material.opacity = Math.max(0, .65 - f.fade * .3);
            }
            if (f.fade > 2.2) f.puffs.forEach(p => p.visible = false);
            continue;
          }
          left++;
          // flicker
          f.t += dt;
          for (const c of f.cones) {
            const s = f.health * (1 + Math.sin(f.t * 14 + c.userData.seed) * .18);
            c.scale.set(Math.max(.05, f.health) * (1 + Math.sin(f.t * 11 + c.userData.seed) * .1), Math.max(.05, s), Math.max(.05, f.health));
            c.rotation.z = Math.sin(f.t * 9 + c.userData.seed) * .15;
          }
          // smoke: 3 puffs rising, growing and fading in a loop
          for (const p of f.puffs) {
            const ph = (f.t * .45 + p.userData.off) % 1;
            p.position.set(Math.sin(f.t * 1.5 + p.userData.off * 9) * .3, 2.4 + ph * 2.6, Math.cos(f.t * 1.2 + p.userData.off * 7) * .3);
            const s = .6 + ph * 1.5;
            p.scale.set(s, s, s);
            p.material.opacity = .65 * (1 - ph);
          }
          // damage if under the ring
          if (spraying && (f.x - copter.position.x) ** 2 + (f.z - copter.position.z) ** 2 < RING_R * RING_R) {
            f.health -= dt / FIRE_TIME;
            if (f.health <= 0) {
              f.out = true;
              api.burst(f.g.position.clone().add(new THREE.Vector3(0, 1, 0)), [0x66ccff, 0xffffff], 26);
              api.sfx('splash');
              f.puffs.forEach(p => p.material.color.set(0xffffff));
              f.cones.forEach(c => c.visible = false);
              f.b.bounce = 1;
              updateHud();
            }
          }
        }

        // building happy bounce
        for (const b of buildings) {
          if (b && b.bounce > 0) {
            b.bounce = Math.max(0, b.bounce - dt * 1.4);
            const s = 1 + Math.sin(b.bounce * Math.PI * 3) * .18 * b.bounce;
            b.group.scale.set(1 + (1 - s) * .5, s, 1 + (1 - s) * .5);
          }
        }

        // --- birds ---
        for (const b of birds) {
          b.a += b.sp * dt;
          b.g.position.set(b.cx + Math.cos(b.a) * b.r, FLY_H, b.cz + Math.sin(b.a) * b.r);
          b.g.rotation.y = -b.a - Math.PI / 2 * Math.sign(b.sp);
          const flap = Math.sin(api.time * 10 + b.a) * .6;
          b.wl.rotation.z = flap; b.wr.rotation.z = -flap;
          if (b.g.position.distanceTo(copter.position) < 1.8 && api.hit()) {
            api.burst(copter.position, [0xffffff, 0xffcccc]);
          }
        }

        // toy cars cruise along the roads (decoration only)
        for (const car of cars) {
          const ax = car.vert ? 'z' : 'x';
          car.g.position[ax] += car.dir * car.sp * dt;
          if (car.g.position[ax] > HALF + 4) car.g.position[ax] = -HALF - 4;
          if (car.g.position[ax] < -HALF - 4) car.g.position[ax] = HALF + 4;
        }

        api.follow(copter, new THREE.Vector3(0, 13, 12));
        if (!lit.length && !won) { won = true; setTimeout(() => api.win(), 400); }
      },

      autoplay() {
        const cx = copter.position.x, cz = copter.position.z;
        const lit = fires.filter(f => !f.out);
        if (!lit.length) return { x: 0, y: 0, action: false };
        const steer = (tx, tz) => {
          const dx = tx - cx, dz = tz - cz, len = Math.hypot(dx, dz);
          if (len < .05) return { x: 0, y: 0 };
          const s = Math.min(1, len / 3);          // slow down so we don't overshoot
          return { x: dx / len * s, y: -dz / len * s };
        };
        // tank empty (or nearly) → refill at the lake first
        if (level.tank && tank <= 0 && lake) {
          const len = Math.hypot(lake.x - cx, lake.z - cz);
          return len < .4 ? { x: 0, y: 0, action: false } : { ...steer(lake.x, lake.z), action: false };
        }
        let best = lit[0], bd = Infinity;
        for (const f of lit) {
          const d = (f.x - cx) ** 2 + (f.z - cz) ** 2;
          if (d < bd) { bd = d; best = f; }
        }
        const len = Math.hypot(best.x - cx, best.z - cz);
        const action = len < 1.5;
        return len < .4 ? { x: 0, y: 0, action } : { ...steer(best.x, best.z), action };
      },
    };
  },
});