import { startGame, THREE } from '../../shared/engine.js';

// Splashy Copter: fly a cute round red helicopter over a toy city and put out rooftop fires.
// Grid: 5x5 blocks, pitch 8 (5-wide buildings, 3-wide roads). Copter flies at y = 8.

const N = 5, PITCH = 8, HALF = (N - 1) * PITCH / 2;          // city half-size 16
const BOUND = HALF + PITCH / 2 - 1;                           // soft clamp for the copter
const FLY_H = 8, SPEED = 9, RING_R = 2.5, FIRE_TIME = 1.5;

const levels = [
  { par: 25, fires: [[2, 2], [3, 2]], birds: 0 },
  { par: 35, fires: [[1, 1], [3, 2], [2, 4]], birds: 0 },
  { par: 45, fires: [[0, 0], [4, 1], [1, 3], [3, 4]], birds: 0 },
  { par: 55, fires: [[0, 4], [2, 0], [4, 4], [1, 2], [3, 3]], birds: 2 },
  { par: 65, fires: [[0, 0], [2, 1], [4, 0], [1, 3], [3, 2], [4, 4]], birds: 4 },
];

const cellPos = (c, r) => [(c - (N - 1) / 2) * PITCH, (r - (N - 1) / 2) * PITCH];
const PASTELS = [0xffb3ba, 0xfdffb6, 0xb5ead7, 0xc9c5ff, 0xffd6a5, 0xa0e7ff, 0xffcdea, 0xd4f0f0];
const ROOFS = [0x8d6e63, 0x6d4c41, 0x78909c, 0x8e24aa, 0x5d4037];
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
    const winMat = S(0xffe066, { emissive: 0x554400 });
    const buildings = [];                    // { x, z, h, group, bounce }
    const wins = [];                         // instance transforms
    for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) {
      const [x, z] = cellPos(c, r);
      const h = rand(2, 7);
      const g = new THREE.Group(); g.position.set(x, 0, z);
      const body = new THREE.Mesh(bodyGeo, S(pick(PASTELS)));
      body.scale.y = h; body.position.y = h / 2; body.castShadow = body.receiveShadow = true;
      const roof = new THREE.Mesh(roofGeo, S(pick(ROOFS)));
      roof.position.y = h + .17; roof.castShadow = true;
      g.add(body, roof); scene.add(g);
      buildings.push({ x, z, h, group: g, bounce: 0 });
      // 3-4 windows on two sides
      const nWin = 3 + Math.floor(Math.random() * 2);
      for (let w = 0; w < nWin; w++) {
        const face = Math.floor(Math.random() * 4), side = rand(-1.6, 1.6), y = rand(1, h - .5);
        const off = 2.53;
        const p = face === 0 ? [x + side, y, z + off] : face === 1 ? [x + side, y, z - off]
          : face === 2 ? [x + off, y, z + side] : [x - off, y, z + side];
        wins.push([p, face >= 2]);
      }
    }
    const winMesh = new THREE.InstancedMesh(winGeo, winMat, wins.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    wins.forEach(([p, side], i) => {
      q.setFromEuler(e.set(0, side ? Math.PI / 2 : 0, 0));
      winMesh.setMatrixAt(i, m4.compose(new THREE.Vector3(...p), q, new THREE.Vector3(1, 1, 1)));
    });
    scene.add(winMesh);

    // ---------- fires ----------
    const coneGeo = new THREE.ConeGeometry(.45, 1.2, 8);
    const smokeGeo = new THREE.SphereGeometry(.35, 10, 8);
    const fires = level.fires.map(([c, r]) => {
      const b = buildings[r * N + c];
      const g = new THREE.Group(); g.position.set(b.x, b.h + .35, b.z);
      const cones = [];
      const mats = [S(0xff7b00, { emissive: 0x882200 }), S(0xffa62b, { emissive: 0x993300 }), S(0xffd166, { emissive: 0x884400 })];
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(coneGeo, mats[i]);
        cone.position.set(rand(-.7, .7), .5, rand(-.7, .7));
        cone.userData.seed = Math.random() * 10;
        g.add(cone); cones.push(cone);
      }
      const smoke = new THREE.Mesh(smokeGeo, S(0x555555, { transparent: true, opacity: .85 }));
      smoke.position.y = 1.6; g.add(smoke);
      scene.add(g);
      return { g, cones, smoke, x: b.x, z: b.z, b, health: 1, out: false, t: 0, fade: 0 };
    });

    // ---------- copter ----------
    const copter = new THREE.Group(); copter.position.set(0, FLY_H, 6); scene.add(copter);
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
    // skids
    for (const sx of [-.6, .6]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.6, 8), S(0xcccccc));
      skid.rotation.x = Math.PI / 2; skid.position.set(sx, -1.15, .1); copter.add(skid);
    }

    // water landing ring + goal arrow
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, .18, 10, 40),
      new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: .8 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .06; scene.add(ring);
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
    const spawnDrop = () => {
      const d = drops.find(x => !x.alive); if (!d) return;
      d.alive = true; d.m.visible = true;
      d.m.position.copy(copter.position).add(new THREE.Vector3(rand(-.6, .6), -.8, rand(-.6, .6)));
      d.v.set(rand(-1, 1), -6, rand(-1, 1));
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

    function updateHud() {
      const left = fires.filter(f => !f.out).length;
      api.setHud(left ? '🔥'.repeat(left) : '🎉');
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

        // ring follows the copter
        ring.position.x = copter.position.x; ring.position.z = copter.position.z;
        const pulse = 1 + Math.sin(api.time * 5) * .03;
        ring.scale.set(pulse, pulse, 1);

        // --- arrow above the nearest burning fire ---
        const lit = fires.filter(f => !f.out);
        if (lit.length) {
          let best = lit[0], bd = Infinity;
          for (const f of lit) {
            const d = (f.x - copter.position.x) ** 2 + (f.z - copter.position.z) ** 2;
            if (d < bd) { bd = d; best = f; }
          }
          arrow.visible = true;
          arrow.position.set(best.x, best.g.position.y + 3.2 + Math.sin(api.time * 4) * .4, best.z);
          arrow.rotation.y += dt * 3;
        } else arrow.visible = false;

        // --- spraying water ---
        const spraying = input.action;
        if (spraying) for (let i = 0; i < 2; i++) spawnDrop();
        for (const d of drops) {
          if (!d.alive) continue;
          d.v.y -= 14 * dt;
          d.m.position.addScaledVector(d.v, dt);
          if (d.m.position.y < .15) { d.alive = false; d.m.visible = false; }
        }

        // --- fires ---
        let left = 0;
        for (const f of fires) {
          if (f.out) {
            // white smoke floats away
            f.fade += dt;
            f.smoke.position.y += dt * 1.5;
            f.smoke.material.opacity = Math.max(0, .85 - f.fade * .4);
            if (f.fade > 2.2) f.smoke.visible = false;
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
          f.smoke.position.y = 1.6 + Math.sin(f.t * 3) * .25;
          f.smoke.position.x = Math.sin(f.t * 2.3) * .2;
          // damage if under the ring
          if (spraying && (f.x - copter.position.x) ** 2 + (f.z - copter.position.z) ** 2 < RING_R * RING_R) {
            f.health -= dt / FIRE_TIME;
            if (f.health <= 0) {
              f.out = true;
              api.burst(f.g.position.clone().add(new THREE.Vector3(0, 1, 0)), [0x66ccff, 0xffffff], 26);
              api.sfx('splash');
              f.smoke.material.color.set(0xffffff);
              f.cones.forEach(c => c.visible = false);
              f.b.bounce = 1;
              updateHud();
            }
          }
        }

        // building happy bounce
        for (const b of buildings) {
          if (b.bounce > 0) {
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

        api.follow(copter, new THREE.Vector3(0, 9, 11));
        if (!lit.length && !won) { won = true; setTimeout(() => api.win(), 400); }
      },
    };
  },
});