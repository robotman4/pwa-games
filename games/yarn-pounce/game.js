import { startGame, THREE } from '../../shared/engine.js';

// ---------- levels (pure data) ----------
// furniture: [x, z, w, d, h, color]
const SOFA_L2 = [[-5, -7, 6, 2.2, 1.1, 0xe2574c], [-5, -8.3, 6, 0.7, 2.1, 0xc94437]];
const TABLE_L2 = [[4.5, 2, 3.4, 2.2, 1.0, 0x9a6a3d]];
const levels = [
  { par: 25, balls: 2, room: 22, furniture: [] },
  { par: 35, balls: 3, room: 22, furniture: [...SOFA_L2, ...TABLE_L2] },
  { par: 45, balls: 4, room: 22, dog: [7, 4], furniture: [...SOFA_L2, ...TABLE_L2] },
  { par: 55, balls: 5, room: 28, dog: [9, 7], furniture: [...SOFA_L2, ...TABLE_L2, [9, -10, 4.5, 1.4, 3.2, 0x7a4a2b]] },
  { par: 65, balls: 6, room: 28, dog: [10, 9], vacuum: true, furniture: [...SOFA_L2, ...TABLE_L2, [10, -11, 4.5, 1.4, 3.2, 0x7a4a2b]] },
];

const YARN_COLORS = [0xff4d6d, 0x4dc3ff, 0xffd23f, 0x7bd95a, 0xb983ff, 0xff9a3d, 0x40e0d0];
const KITTEN_R = .55, BALL_R = .55;

// ---------- collision helpers ----------
function hitsBox(x, z, r, b) {
  const cx = Math.min(Math.max(x, b.x0), b.x1), cz = Math.min(Math.max(z, b.z0), b.z1);
  const dx = x - cx, dz = z - cz;
  return dx * dx + dz * dz < r * r;
}
// push a circle out of boxes (slides along), returns true if it touched
function resolveCircle(pos, r, boxes) {
  let touched = false;
  for (const b of boxes) {
    const cx = Math.min(Math.max(pos.x, b.x0), b.x1), cz = Math.min(Math.max(pos.z, b.z0), b.z1);
    let dx = pos.x - cx, dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      touched = true;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); pos.x = cx + dx / d * r; pos.z = cz + dz / d * r; }
      else { // center inside box: push out the nearest side
        const pl = pos.x - b.x0 + r, pr = b.x1 - pos.x + r, pt = pos.z - b.z0 + r, pb = b.z1 - pos.z + r;
        const m = Math.min(pl, pr, pt, pb);
        if (m === pl) pos.x = b.x0 - r; else if (m === pr) pos.x = b.x1 + r;
        else if (m === pt) pos.z = b.z0 - r; else pos.z = b.z1 + r;
      }
    }
  }
  return touched;
}

function makeKitten(scene) {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0xffa04d });
  const furDark = new THREE.MeshStandardMaterial({ color: 0xe8853a });
  const pink = new THREE.MeshStandardMaterial({ color: 0xff9db0 });
  const black = new THREE.MeshStandardMaterial({ color: 0x2b2b33 });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); g.add(mesh); return mesh; };

  const body = add(new THREE.Mesh(new THREE.SphereGeometry(.55, 20, 14), fur), 0, .5, -.1);
  body.scale.set(1, .85, 1.2);
  const head = add(new THREE.Mesh(new THREE.SphereGeometry(.42, 20, 14), fur), 0, .82, .5);
  // ears (cone + pink inner cone)
  for (const s of [-1, 1]) {
    add(new THREE.Mesh(new THREE.ConeGeometry(.17, .34, 10), furDark), s * .24, 1.18, .42);
    add(new THREE.Mesh(new THREE.ConeGeometry(.09, .18, 8), pink), s * .24, 1.16, .48);
  }
  add(new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), pink), 0, .78, .92); // nose
  for (const s of [-1, 1]) {
    add(new THREE.Mesh(new THREE.SphereGeometry(.08, 10, 8), black), s * .17, .9, .82); // eye
    add(new THREE.Mesh(new THREE.SphereGeometry(.028, 6, 5), white), s * .15, .93, .89); // highlight
  }
  // stripes (tabby!)
  for (let i = 0; i < 3; i++) {
    const st = add(new THREE.Mesh(new THREE.BoxGeometry(.5, .08, .12), furDark), 0, .95, -.35 + i * .25);
    st.rotation.x = -.2;
  }
  // legs
  const legs = [];
  for (const [x, z] of [[-.3, .32], [.3, .32], [-.3, -.45], [.3, -.45]]) {
    const leg = add(new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, .4, 8), fur), x, .2, z);
    legs.push(leg);
  }
  // tail: chain of little spheres
  const tail = [];
  for (let i = 0; i < 6; i++) {
    const t = add(new THREE.Mesh(new THREE.SphereGeometry(.17 - i * .018, 10, 8), i === 5 ? furDark : fur), 0, .6, -1);
    tail.push(t);
  }
  scene.add(g);
  return { group: g, body, head, legs, tail };
}

function makeYarnBall(scene, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 16, 12), mat));
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(BALL_R * .98, .045, 6, 20), mat);
    ring.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    g.add(ring);
  }
  g.position.y = BALL_R;
  scene.add(g);
  return g;
}

function makeDog(scene, x, z) {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0xd9b183 });
  const furDark = new THREE.MeshStandardMaterial({ color: 0xb08756 });
  const add = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); return m; };
  const body = add(new THREE.Mesh(new THREE.SphereGeometry(1.3, 18, 14), fur), 0, .8, 0);
  body.scale.set(1.25, .7, 1);
  const head = add(new THREE.Mesh(new THREE.SphereGeometry(.65, 16, 12), fur), 0, 1, 1.35);
  add(new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), furDark), 0, .9, 1.95); // snout
  add(new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3a2b20 })), 0, .98, 2.1); // nose
  for (const s of [-1, 1]) { // floppy ears
    const ear = add(new THREE.Mesh(new THREE.SphereGeometry(.28, 10, 8), furDark), s * .55, .85, 1.25);
    ear.scale.set(.6, 1.2, .8);
  }
  const tail = add(new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), furDark), 0, .9, -1.5);
  tail.scale.set(.7, .7, 1.4);
  g.position.set(x, 0, z);
  scene.add(g);
  // Zzz bubbles
  const zzz = [];
  const zMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 });
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), zMat.clone());
    scene.add(s); zzz.push(s);
  }
  return { group: g, zzz, x, z, wake: 0 };
}

function makeVacuum(scene) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.85, .95, .28, 20), new THREE.MeshStandardMaterial({ color: 0x33363f }));
  body.position.y = .14; g.add(body);
  const light = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8), new THREE.MeshBasicMaterial({ color: 0x4dc3ff }));
  light.position.set(0, .32, 0); g.add(light);
  scene.add(g);
  return { group: g, a: 0 };
}

startGame({
  id: 'yarn-pounce', title: 'Yarn Pounce', icon: '🐱', action: '🐾', levels,
  build(api, level, index) {
    const { scene, THREE: T } = api;
    const half = level.room / 2;
    scene.background = new T.Color(0xaee2ff);

    // ----- room: warm plank floor -----
    const plankA = new T.MeshStandardMaterial({ color: 0xb9825a });
    const plankB = new T.MeshStandardMaterial({ color: 0xa56f47 });
    const plankGeo = new T.BoxGeometry(level.room / 9, .1, level.room);
    for (let i = 0; i < 9; i++) {
      const p = new T.Mesh(plankGeo, i % 2 ? plankA : plankB);
      p.position.set(-half + level.room / 18 + i * level.room / 9, -.05, 0);
      p.receiveShadow = true; scene.add(p);
    }
    // soft rug
    const rug = new T.Mesh(new T.CylinderGeometry(4, 4, .06, 28), new T.MeshStandardMaterial({ color: 0xff8fa3 }));
    rug.position.set(0, .04, 1); rug.receiveShadow = true; scene.add(rug);
    const rug2 = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, .07, 24), new T.MeshStandardMaterial({ color: 0xffc2cf }));
    rug2.position.set(0, .05, 1); scene.add(rug2);
    // walls
    const wallMat = new T.MeshStandardMaterial({ color: 0xffeacf });
    const wallH = 3.4;
    for (const [x, z, w, d] of [[0, -half - .4, level.room + 2, .8], [0, half + .4, level.room + 2, .8], [-half - .4, 0, .8, level.room + 2], [half + .4, 0, .8, level.room + 2]]) {
      const wall = new T.Mesh(new T.BoxGeometry(w, wallH, d), wallMat);
      wall.position.set(x, wallH / 2, z); scene.add(wall);
    }
    // window with blue sky on the back wall
    const win = new T.Group();
    const sky = new T.Mesh(new T.PlaneGeometry(6, 2.6), new T.MeshBasicMaterial({ color: 0x6ec6ff }));
    win.add(sky);
    const frameMat = new T.MeshStandardMaterial({ color: 0xffffff });
    for (const [x, y, w, h] of [[0, 1.45, 6.4, .3], [0, -1.45, 6.4, .3], [-3.1, 0, .3, 2.9], [3.1, 0, .3, 2.9], [0, 0, .18, 2.6]]) {
      const f = new T.Mesh(new T.BoxGeometry(w, h, .15), frameMat); f.position.set(x, y, .05); win.add(f);
    }
    const sunDisc = new T.Mesh(new T.SphereGeometry(.5, 12, 10), new T.MeshBasicMaterial({ color: 0xffe066 }));
    sunDisc.position.set(1.8, .6, -.1); win.add(sunDisc);
    win.position.set(-3, 2.2, -half + .05); scene.add(win);

    // ----- furniture (data boxes, toy-like) -----
    const boxes = [];
    for (const [x, z, w, d, h, color] of level.furniture) {
      const mat = new T.MeshStandardMaterial({ color });
      const body = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      body.position.set(x, h / 2, z); body.castShadow = true; scene.add(body);
      const top = new T.Mesh(new T.BoxGeometry(w * .96, .16, d * .96),
        new T.MeshStandardMaterial({ color: new T.Color(color).multiplyScalar(1.25) }));
      top.position.set(x, h + .06, z); scene.add(top);
      if (h > 2.5) { // bookshelf: colorful books peeking out
        const bookGeo = new T.BoxGeometry(.32, .8, .5);
        [0xff4d6d, 0x4dc3ff, 0xffd23f, 0x7bd95a, 0xb983ff].forEach((c, i) => {
          const bk = new T.Mesh(bookGeo, new T.MeshStandardMaterial({ color: c }));
          bk.position.set(x - w / 2 + .6 + i * .55, 2.35, z + d / 2 - .2); bk.rotation.z = (i % 2 ? .12 : -.12); scene.add(bk);
        });
      }
      boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    }
    // plant pot in a corner (always)
    const px = -half + 1.6, pz = -half + 1.6;
    const pot = new T.Mesh(new T.CylinderGeometry(.55, .4, .8, 12), new T.MeshStandardMaterial({ color: 0xd96c3f }));
    pot.position.set(px, .4, pz); scene.add(pot);
    const leafMat = new T.MeshStandardMaterial({ color: 0x4caf50 });
    for (const [ox, oy, oz, s] of [[0, 1.3, 0, .6], [.4, 1.05, .2, .45], [-.35, 1.1, -.15, .42]]) {
      const leaf = new T.Mesh(new T.SphereGeometry(s, 10, 8), leafMat);
      leaf.position.set(px + ox, oy, pz + oz); scene.add(leaf);
    }
    boxes.push({ x0: px - .55, x1: px + .55, z0: pz - .55, z1: pz + .55 });

    // ----- kitten -----
    const kit = makeKitten(scene);
    kit.group.position.set(0, 0, half - 4);
    let yaw = Math.PI, walkPhase = 0, moveAmt = 0;
    const hist = []; // past positions for tail + yarn lines

    // ----- pounce state -----
    let pounce = null, cooldown = 0;
    const fwd = new T.Vector3();
    const getFwd = () => fwd.set(Math.sin(yaw), 0, Math.cos(yaw));

    // ----- yarn balls -----
    const balls = [];
    for (let i = 0; i < level.balls; i++) {
      const color = YARN_COLORS[i % YARN_COLORS.length];
      let x, z, tries = 0;
      do {
        x = (Math.random() * 2 - 1) * (half - 2); z = (Math.random() * 2 - 1) * (half - 2); tries++;
      } while (tries < 60 && (Math.hypot(x, z - (half - 4)) < 5 || boxes.some(b => hitsBox(x, z, 1.2, b))));
      const mesh = makeYarnBall(scene, color);
      mesh.position.set(x, BALL_R, z);
      balls.push({ mesh, color, x, z, vx: 0, vz: 0, caught: false, catchT: 0, spin: Math.random() * 6 });
    }
    const hud = () => api.setHud('🧶'.repeat(balls.filter(b => !b.caught).length));
    hud();

    // yarn lines + trailing balls for caught ones
    const trailPts = 40;
    for (const b of balls) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(trailPts * 3), 3));
      b.line = new T.Line(geo, new T.LineBasicMaterial({ color: b.color }));
      b.line.frustumCulled = false; b.line.visible = false;
      scene.add(b.line);
    }

    // ----- dog / vacuum -----
    const dog = level.dog ? makeDog(scene, level.dog[0], level.dog[1]) : null;
    if (dog) boxes.push({ x0: dog.x - 1.6, x1: dog.x + 1.6, z0: dog.z - 1.6, z1: dog.z + 1.9 });
    const vac = level.vacuum ? makeVacuum(scene) : null;
    let vacHitCd = 0;
    if (vac) vac.group.position.set(-6, 0, 0);

    const pos = new T.Vector3();
    let won = false, botTarget = null;

    function catchBall(b) {
      b.caught = true; b.catchT = 0;
      api.sfx('pop');
      api.burst(b.mesh.position, b.color, 26);
      b.line.visible = true;
      hud();
      if (balls.every(x => x.caught) && !won) { won = true; api.win(); }
    }

    function updateKitten(dt, input) {
      getFwd();
      // pounce state machine
      if (cooldown > 0) cooldown -= dt;
      if (!pounce && cooldown <= 0 && input.actionPressed && !won) {
        pounce = { phase: 'wind', t: 0, fx: pos.x, fz: pos.z };
      }
      let moving = Math.hypot(input.x, input.y) > .1;
      if (pounce) {
        pounce.t += dt;
        if (pounce.phase === 'wind') { // wiggly butt + squash, then jump
          kit.body.scale.set(1 + pounce.t, .85 - pounce.t, 1.2 + pounce.t);
          kit.group.rotation.z = Math.sin(pounce.t * 60) * .08;
          if (pounce.t >= .12) {
            pounce.phase = 'air'; pounce.t = 0;
            const f = getFwd();
            pounce.tx = Math.min(Math.max(pounce.fx + f.x * 3, -half + KITTEN_R), half - KITTEN_R);
            pounce.tz = Math.min(Math.max(pounce.fz + f.z * 3, -half + KITTEN_R), half - KITTEN_R);
            cooldown = .6; api.sfx('boing');
          }
        } else { // airborne arc
          const k = Math.min(pounce.t / .45, 1);
          pos.x = pounce.fx + (pounce.tx - pounce.fx) * k;
          pos.z = pounce.fz + (pounce.tz - pounce.fz) * k;
          pos.y = Math.sin(k * Math.PI) * 1.2;
          kit.body.scale.set(.9, 1.05, 1.35);
          // landing check: pounce onto a ball
          if (k >= 1) {
            kit.group.rotation.z = 0;
            for (const b of balls) {
              if (!b.caught && Math.hypot(b.x - pos.x, b.z - pos.z) < 1.4) catchBall(b);
            }
            api.burst(new T.Vector3(pos.x, .3, pos.z), 0xffffff, 8);
            pounce = null; pos.y = 0;
            resolveCircle(pos, KITTEN_R, boxes);
          }
          moving = true;
        }
      } else {
        kit.body.scale.set(1, .85 + Math.sin(api.time * 4) * .02, 1.2);
        // joystick: camera-relative (y=+1 = forward = -Z)
        if (moving && !won) {
          // camera-relative movement, then push out of furniture (slides along)
          pos.x = Math.min(Math.max(pos.x + input.x * 6 * dt, -half + KITTEN_R), half - KITTEN_R);
          pos.z = Math.min(Math.max(pos.z - input.y * 6 * dt, -half + KITTEN_R), half - KITTEN_R);
          resolveCircle(pos, KITTEN_R, boxes);
          // turn smoothly toward movement direction (input y=+1 = -Z world)
          const tYaw = Math.atan2(input.x, -input.y);
          let dy = tYaw - yaw;
          while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
          yaw += dy * Math.min(dt * 10, 1);
          walkPhase += dt * 12;
        } else if (!pounce) {
          // idle: slowly face camera-ish / keep yaw
        }
      }
      moveAmt += ((moving ? 1 : 0) - moveAmt) * Math.min(dt * 8, 1);
      kit.group.position.set(pos.x, pos.y, pos.z);
      kit.group.rotation.y = yaw;
      // legs walk
      kit.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(walkPhase + i * Math.PI * (i % 2 ? 1 : -1) + (i > 1 ? Math.PI : 0)) * .55 * moveAmt; });
      // tail follows history with delay + sway
      hist.push([pos.x, pos.z]); if (hist.length > 120) hist.shift();
      const f = getFwd();
      kit.tail.forEach((t, i) => {
        const h = hist[Math.max(0, hist.length - 1 - (i + 1) * 3)] || [pos.x, pos.z];
        const sway = Math.sin(api.time * 3 + i * .7) * .1;
        // history (world) -> kitten-local, damped, so the tail lags behind but stays a chain
        const wx = h[0] - pos.x, wz = h[1] - pos.z;
        const lx = (wx * Math.cos(yaw) - wz * Math.sin(yaw)) * .5;
        const lz = (wx * Math.sin(yaw) + wz * Math.cos(yaw)) * .5;
        t.position.set(lx + sway, .55 + Math.sin(i / 5 * Math.PI) * .25 + Math.sin(api.time * 3 + i) * .04, lz - .6 - i * .15);
      });
    }

    function updateBalls(dt) {
      for (const b of balls) {
        if (b.caught) {
          b.catchT += dt;
          // trail behind the kitten, unrolling a yarn line
          const f = getFwd();
          const bx = pos.x - f.x * 1.7, bz = pos.z - f.z * 1.7;
          const hop = Math.abs(Math.sin(b.catchT * 5)) * .4 * Math.max(0, 1 - b.catchT);
          b.mesh.position.set(bx, BALL_R + .1 + Math.sin(api.time * 3) * .08 + hop, bz);
          b.mesh.rotation.x += dt * 4; b.mesh.rotation.z += dt * 2;
          const arr = b.line.geometry.attributes.position.array;
          for (let i = 0; i < trailPts; i++) {
            const h = hist[Math.max(0, hist.length - 1 - i * 3)] || [bx, bz];
            arr[i * 3] = i === 0 ? bx : h[0];
            arr[i * 3 + 1] = i === 0 ? b.mesh.position.y : .12;
            arr[i * 3 + 2] = i === 0 ? bz : h[1];
          }
          b.line.geometry.attributes.position.needsUpdate = true;
          continue;
        }
        // flee from the kitten when it gets close
        const dx = b.x - pos.x, dz = b.z - pos.z, d = Math.hypot(dx, dz) || 1;
        if (d < 3 && !won) {
          const sp = 3;
          b.vx += (dx / d * sp - b.vx) * Math.min(dt * 6, 1);
          b.vz += (dz / d * sp - b.vz) * Math.min(dt * 6, 1);
        } else { b.vx *= 1 - Math.min(dt * 4, 1); b.vz *= 1 - Math.min(dt * 4, 1); }
        // move with wall/furniture bounce
        const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
        if (hitsBox(nx, b.z, BALL_R, boxes) || Math.abs(nx) > half - BALL_R) b.vx *= -1; else b.x = nx;
        if (hitsBox(b.x, nz, BALL_R, boxes) || Math.abs(nz) > half - BALL_R) b.vz *= -1; else b.z = nz;
        // roll
        const sp = Math.hypot(b.vx, b.vz);
        b.spin += sp * dt / BALL_R;
        b.mesh.position.set(b.x, BALL_R + Math.sin(b.spin * 3) * .02, b.z);
        b.mesh.rotation.x += b.vz * dt / BALL_R;
        b.mesh.rotation.z -= b.vx * dt / BALL_R;
        // caught by gentle contact (cornered against a wall)
        if (Math.hypot(dx, dz) < KITTEN_R + BALL_R) catchBall(b);
      }
    }

    function updateDogVac(dt) {
      if (dog) {
        if (dog.wake > 0) {
          dog.wake -= dt;
          // turn toward the kitten while awake
          const t = Math.atan2(pos.x - dog.x, pos.z - dog.z);
          dog.group.rotation.y += (t - dog.group.rotation.y) * Math.min(dt * 4, 1);
          dog.group.position.y = Math.abs(Math.sin(dog.wake * 10)) * .15; // startles up
        } else {
          dog.group.position.y = 0;
        }
        // Zzz bubbles float up while asleep
        dog.zzz.forEach((s, i) => {
          const k = ((api.time * .4 + i / 3) % 1);
          s.position.set(dog.x + .6 + k * .4, 1.4 + k * 1.4, dog.z + 1.6);
          s.scale.setScalar(dog.wake > 0 ? .01 : Math.sin(k * Math.PI) * 1.2 + .2);
        });
        const dogBox = { x0: dog.x - 1.6, x1: dog.x + 1.6, z0: dog.z - 1.6, z1: dog.z + 1.9 };
        if (dog.wake <= 0 && dog.hitCd <= 0 && hitsBox(pos.x, pos.z, KITTEN_R + .2, dogBox)) {
          dog.hitCd = 2.5;
          if (api.hit()) { dog.wake = 2; api.melody([150, 110], .2, 'sawtooth'); api.burst(new T.Vector3(dog.x, 2, dog.z), 0xffffff, 6); }
        }
        if (dog.hitCd > 0) dog.hitCd -= dt;
      }
      if (vac) {
        vac.a += dt * .5;
        const r = Math.min(half - 4, 8);
        vac.group.position.set(Math.cos(vac.a) * r, 0, Math.sin(vac.a) * r * .7);
        vac.group.rotation.y = -vac.a;
        if (vacHitCd > 0) vacHitCd -= dt;
        if (vacHitCd <= 0 && Math.hypot(pos.x - vac.group.position.x, pos.z - vac.group.position.z) < KITTEN_R + .95) {
          vacHitCd = 2;
          if (api.hit()) { api.melody([880, 880], .12, 'square'); api.burst(vac.group.position.clone().setY(.5), 0x4dc3ff, 8); }
        }
      }
    }
    if (dog) dog.hitCd = 0;

    return {
      update(dt, input) {
        updateKitten(dt, input);
        updateBalls(dt);
        updateDogVac(dt);
        api.follow(kit.group, new T.Vector3(0, 11, 9));
      },
      autoplay() {
        // pick the easiest uncaught ball: close, near a wall (cornerable), not behind furniture.
        // Hysteresis: stay with the current target unless another is clearly better.
        const score = b => {
          const d = Math.hypot(b.x - pos.x, b.z - pos.z);
          const wall = Math.min(half - Math.abs(b.x), half - Math.abs(b.z));
          let blocked = 0;
          for (let t = .3; t <= 1; t += .35)
            if (boxes.some(bb => hitsBox(pos.x + (b.x - pos.x) * t, pos.z + (b.z - pos.z) * t, .9, bb))) blocked++;
          return d + wall * .9 + blocked * 6 - (b === botTarget ? 5 : 0);
        };
        let best = null, bs = 1e9;
        for (const b of balls) { if (b.caught) continue; const s = score(b); if (s < bs) { bs = s; best = b; } }
        if (!best) return { x: 0, y: 0, action: false };
        botTarget = best;
        const bd = Math.hypot(best.x - pos.x, best.z - pos.z) || 1;
        let dx = (best.x - pos.x) / bd, dz = (best.z - pos.z) / bd;
        // detour around furniture / the dog directly ahead
        const blockedAhead = () => boxes.some(bb => hitsBox(pos.x + dx * 2.4, pos.z + dz * 2.4, 1.1, bb));
        if (blockedAhead()) {
          let ok = null;
          for (const s of [-1, 1]) {
            const px = dx - dz * s * 1.1, pz = dz + dx * s * 1.1;
            if (!boxes.some(bb => hitsBox(pos.x + px * 2.4, pos.z + pz * 2.4, 1.1, bb)) && ok === null) ok = [px, pz];
          }
          if (ok) { dx = ok[0]; dz = ok[1]; }
        }
        const f = getFwd();
        const facing = f.x * dx + f.z * dz;
        const flip = (Math.floor(api.time * 4) % 2 === 0);
        const action = bd < 2.6 && facing > .75 && flip;
        return { x: dx, y: -dz, action };
      },
    };
  },
});