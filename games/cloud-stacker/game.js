import { startGame, THREE } from '../../shared/engine.js';

// ---------- config ----------
const BH = 0.6;              // block height
const R = 3;                 // buildable cell radius (baseplate radius ~4)
const cellOk = (x, z) => Math.abs(x) <= R && Math.abs(z) <= R && x * x + z * z <= 10;

const CANDY = [0xff6b9a, 0x4fc3f7, 0xffd54f, 0x81c784, 0xba68c8, 0xff8a65];
const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0];   // C major pentatonic
const RAINBOW = [0xff4466, 0xffcc00, 0x44ddff, 0x66ff66, 0xcc99ff, 0xff8833];
const GOLDS = [0xffd23f, 0xffe98a, 0xfff7c0];

// sparkle stars: [x, layer, z] — cells 1–2 off the straight column, never further
const levels = [
  { par: 40, goal: 5, gx: 0, gz: 0, sky: 0xffd6e7, sparkles: [[2, 2, 0], [-2, 3, 0], [1, 4, 1]] },        // dawn pink
  { par: 55, goal: 7, gx: 0, gz: 0, sky: 0xbfe6ff, sparkles: [[2, 3, 1], [-1, 4, 0], [0, 6, -2]] },       // sky blue
  { par: 70, goal: 9, gx: 1, gz: 0, sky: 0xffe1b8, sparkles: [[3, 3, -1], [-1, 5, 1], [1, 7, -2]] },      // sunset peach, goal to the side
  { par: 85, goal: 11, gx: 0, gz: 0, sky: 0xdcd0ff, balloon: true, sparkles: [[2, 4, 0], [-2, 5, -1], [1, 8, 2]] }, // lilac dusk + balloon
  { par: 100, goal: 14, gx: 0, gz: 0, sky: 0x1d2b5c, night: true, sparkles: [[2, 5, 1], [-1, 6, 0], [0, 9, -2]] },  // calm night, smiling moon
  { par: 120, goal: 16, gx: 0, gz: 0, sky: 0xff9a5c, balloon: 'near', sparkles: [[2, 6, -1], [-2, 7, 1], [1, 10, 2]] }, // sunset, balloon passes close
  { par: 135, goal: 18, gx: 0, gz: 0, sky: 0x9fe9e0, rainbow: true, sparkles: [[2, 7, 1], [-2, 8, 0], [1, 11, -2]] }, // rainbow arch beside the tower
  { par: 150, goal: 20, gx: 0, gz: 0, sky: 0xc8f0d8, nest: true, sparkles: [[2, 8, 0], [-1, 9, -2], [1, 12, 2]] },    // bird nest goal + 3 chicks
  { par: 165, goal: 22, gx: 0, gz: 0, sky: 0xd4e4f0, snow: true, sparkles: [[2, 8, -1], [-2, 10, 1], [0, 13, -2]] },  // snowy, white blocks
  { par: 190, goal: 25, gx: 0, gz: 0, sky: 0x0d1235, space: true, sparkles: [[2, 9, 1], [-2, 11, 0], [1, 14, -2]] },  // space, rocket goal
];

// ---------- shared geometry / materials ----------
const boxGeo = new THREE.BoxGeometry(0.96, BH, 0.96);
const studGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.16, 12);
const sphGeo = new THREE.SphereGeometry(1, 12, 10);
const sparkleCone = new THREE.ConeGeometry(0.26, 0.5, 4);
const matCache = new Map();
const mat = (hex) => {
  if (!matCache.has(hex)) matCache.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0 }));
  return matCache.get(hex);
};

function makeBlock(color, ghost = false) {
  const g = new THREE.Group();
  const m = ghost
    ? new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.2, depthWrite: false })
    : mat(color);
  const box = new THREE.Mesh(boxGeo, m); box.castShadow = !ghost; g.add(box);
  for (const [sx, sz] of [[-0.25, -0.25], [0.25, 0.25]]) {
    const s = new THREE.Mesh(studGeo, m); s.position.set(sx, BH / 2 + 0.08, sz); g.add(s);
  }
  if (ghost) {
    // soft pulsing outline so the landing spot is crystal clear
    const em = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), em);
    e.scale.setScalar(1.1);
    g.add(e);
    g.userData.edge = em;
  }
  return g;
}

// every 7th block is a little special: flower / window / tiny tree
function addSpecialDecor(g, kind) {
  if (kind === 0) {                                  // flower block
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), mat(0x4caf50));
    stem.position.y = BH / 2 + 0.15; g.add(stem);
    const pm = mat(0xff6b9a);
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(sphGeo, pm); p.scale.setScalar(0.07);
      const a = i * Math.PI * 2 / 5;
      p.position.set(Math.cos(a) * 0.1, BH / 2 + 0.32, Math.sin(a) * 0.1); g.add(p);
    }
    const c = new THREE.Mesh(sphGeo, mat(0xffd54f)); c.scale.setScalar(0.08);
    c.position.y = BH / 2 + 0.32; g.add(c);
  } else if (kind === 1) {                           // window block
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x9ad8ff, emissive: 0x4fc3f7, emissiveIntensity: 0.4, roughness: 0.2 }));
    w.position.set(0, 0.02, 0.49); g.add(w);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.12), mat(0xffffff));
    sill.position.set(0, -0.22, 0.49); g.add(sill);
  } else {                                           // tiny tree block
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.18, 6), mat(0x8a5a2b));
    trunk.position.y = BH / 2 + 0.09; g.add(trunk);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 8), mat(0x2e9e4f));
    cone.position.y = BH / 2 + 0.38; g.add(cone);
  }
}

const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35 });
function makeCloud(scale = 1) {
  const g = new THREE.Group();
  const m = cloudMat;
  const puffs = [[0, 0, 0, 1], [0.9, -0.1, 0.2, 0.75], [-0.9, -0.15, -0.1, 0.7], [0.4, 0.35, -0.3, 0.6], [-0.4, 0.3, 0.35, 0.55]];
  for (const [x, y, z, s] of puffs) {
    const p = new THREE.Mesh(sphGeo, m);
    p.position.set(x, y, z); p.scale.setScalar(s); g.add(p);
  }
  g.scale.setScalar(scale);
  return g;
}

function makeFigure() {
  const g = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10);
  legGeo.translate(0, -0.25, 0);                      // pivot at the hip so it can swing
  const legs = new THREE.Mesh(legGeo, mat(0x5a7bd8));
  legs.position.y = 0.5; g.add(legs);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.34), mat(0xff7f66));
  body.position.y = 0.75; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(sphGeo, mat(0xffd9b3));
  head.scale.setScalar(0.26); head.position.y = 1.22; head.castShadow = true; g.add(head);
  const eyeGeo = new THREE.SphereGeometry(0.035, 8, 8);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(eyeGeo, mat(0x333344)); e.position.set(0.09 * s, 1.27, 0.23); g.add(e);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI), mat(0xcc5544));
  smile.position.set(0, 1.16, 0.23); smile.rotation.z = Math.PI; g.add(smile);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 14), mat(0xffd23f));
  brim.position.y = 1.38; g.add(brim);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xffd23f));
  dome.position.y = 1.39; g.add(dome);
  // arms: pivot at the shoulder (top of the cylinder) so they can wave / star-jump
  const armGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.42, 8);
  armGeo.translate(0, -0.21, 0);
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(armGeo, mat(0xff7f66));
    a.position.set(0.3 * s, 0.95, 0);
    a.rotation.z = s * 0.18;
    g.add(a); arms.push(a);
  }
  g.userData = { arms, head, leg: legs };
  return g;
}

// easter egg: a butterfly that visits the tower
function makeButterfly() {
  const g = new THREE.Group();
  const hue = [0xff6b9a, 0x4fc3f7, 0xba68c8, 0xffd54f][Math.floor(Math.random() * 4)];
  const wm = new THREE.MeshStandardMaterial({ color: hue, emissive: hue, emissiveIntensity: 0.3, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.26, 0.34);
  wingGeo.translate(0.13, 0, 0);                      // pivot at the body
  const pL = new THREE.Group(); pL.add(new THREE.Mesh(wingGeo, wm));
  const pR = new THREE.Group();
  const wr = new THREE.Mesh(wingGeo, wm); wr.scale.x = -1; pR.add(wr);
  g.add(pL, pR);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 6), mat(0x554466));
  body.rotation.x = Math.PI / 2; g.add(body);
  g.userData = { pL, pR };
  return g;
}

function makeBird() {
  const g = new THREE.Group();
  const m = mat(0x6688bb);
  const body = new THREE.Mesh(sphGeo, m); body.scale.set(0.16, 0.13, 0.22); g.add(body);
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.4, 6), m);
    w.rotation.z = s * Math.PI / 2; w.position.x = 0.22 * s; g.add(w);
  }
  return g;
}

function makeGift() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), mat(0xff6b8a)); b.castShadow = true; g.add(b);
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.12), mat(0xffd23f)); g.add(r1);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.54), mat(0xffd23f)); g.add(r2);
  return g;
}

// golden sparkle star: two flattened cones + a soft glowing core
function makeSparkleStar() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb300, emissiveIntensity: 0.7, roughness: 0.3 });
  const up = new THREE.Mesh(sparkleCone, m); up.position.y = 0.24; g.add(up);
  const dn = new THREE.Mesh(sparkleCone, m); dn.rotation.x = Math.PI; dn.position.y = -0.24; g.add(dn);
  const core = new THREE.Mesh(sphGeo, new THREE.MeshStandardMaterial({ color: 0xfff7c0, emissive: 0xffe98a, emissiveIntensity: 1, transparent: true, opacity: 0.75 }));
  core.scale.setScalar(0.18); g.add(core);
  g.scale.z = 0.55;
  g.userData.mat = m;
  return g;
}

function makeMoon() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xfff9cf, emissive: 0xffe98a, emissiveIntensity: 0.9, roughness: 0.6 });
  const ball = new THREE.Mesh(sphGeo, m); ball.scale.setScalar(1.7); g.add(ball);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(sphGeo, mat(0x665522)); e.scale.setScalar(0.16); e.position.set(0.55 * s, 0.4, 1.55); g.add(e); eyes.push(e);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.1, 6, 14, Math.PI), mat(0xcc9933));
  smile.position.set(0, -0.25, 1.6); smile.rotation.z = Math.PI; g.add(smile);
  g.userData.mat = m; g.userData.eyes = eyes;
  return g;
}

function makeNest() {
  const g = new THREE.Group();
  const nest = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.3, 10, 20), mat(0x8a5a2b));
  nest.rotation.x = Math.PI / 2; g.add(nest);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.15, 16), mat(0x6b4420));
  floor.position.y = -0.1; g.add(floor);
  const chicks = [];
  const chickGeoBody = new THREE.SphereGeometry(0.26, 10, 8);
  const beakGeo = new THREE.ConeGeometry(0.07, 0.16, 6);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group();
    const b = new THREE.Mesh(chickGeoBody, mat(0xffe066)); b.position.y = 0.2; c.add(b);
    const beak = new THREE.Mesh(beakGeo, mat(0xff8833)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.2, 0.28); c.add(beak);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(sphGeo, mat(0x333344)); e.scale.setScalar(0.04); e.position.set(0.09 * s, 0.28, 0.22); c.add(e);
    }
    const a = i * Math.PI * 2 / 3 + 0.5;
    c.position.set(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45);
    c.userData.a = a;
    g.add(c); chicks.push(c);
  }
  g.userData.chicks = chicks;
  return g;
}

function makeRocket() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 1.3, 14), mat(0xf2f4ff)); body.castShadow = true; g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.7, 14), mat(0xff5566)); nose.position.y = 1.0; g.add(nose);
  const win = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 8, 14), mat(0x4488cc)); win.position.set(0, 0.25, 0.42); g.add(win);
  const glass = new THREE.Mesh(sphGeo, mat(0x9ad8ff)); glass.scale.setScalar(0.14); glass.position.set(0, 0.25, 0.4); g.add(glass);
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.35), mat(0xff5566));
    const a = i * Math.PI * 2 / 3;
    fin.position.set(Math.cos(a) * 0.5, -0.55, Math.sin(a) * 0.5);
    fin.rotation.y = -a; g.add(fin);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 10), new THREE.MeshStandardMaterial({ color: 0xffaa33, emissive: 0xff7722, emissiveIntensity: 1, transparent: true, opacity: 0.9 }));
  flame.rotation.x = Math.PI; flame.position.y = -0.95; g.add(flame);
  g.userData.flame = flame;
  return g;
}

function makePlanet(hex, radius, ringHex) {
  const g = new THREE.Group();
  const p = new THREE.Mesh(sphGeo, mat(hex)); p.scale.setScalar(radius); g.add(p);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.7, radius * 0.14, 8, 28), mat(ringHex));
  ring.rotation.x = Math.PI / 2.4; g.add(ring);
  return g;
}

// ---------- music (module scope so rebuilds can stop it) ----------
let musicTimer = 0;
function softNote(ac, f, vol, attack, release) {
  const t = ac.currentTime;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
  o.connect(g).connect(ac.destination);
  o.start(t); o.stop(t + attack + release + 0.05);
}

startGame({
  id: 'cloud-stacker', title: 'Cloud Stacker', icon: '🧱', action: '🧱', joystick: true, levels,
  build(api, level) {
    clearInterval(musicTimer); musicTimer = 0;   // stop old music on rebuild
    const { scene, THREE: T } = api;
    scene.background = new T.Color(level.sky);
    api.setStars(1);                             // sparkles decide the rating: min 1

    // ----- baseplate -----
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.3, 0.5, 32), mat(0x5fd35f));
    plate.position.y = -0.25; plate.receiveShadow = true; scene.add(plate);
    const pStud = new THREE.CylinderGeometry(0.26, 0.26, 0.16, 10);
    for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
      if (!cellOk(x, z) || (x === 0 && z === 0)) continue;
      const s = new THREE.Mesh(pStud, mat(0x7fe37f)); s.position.set(x, 0.08, z); scene.add(s);
    }

    // ----- columns / ghost -----
    const cols = new Map();               // "x,z" -> height
    const colH = (x, z) => cols.get(x + ',' + z) || 0;
    let ghost = { x: 0, z: 0 };
    const palette = level.snow ? CANDY.concat([0xffffff, 0xeef4ff, 0xffffff]) : CANDY;
    let nextColor = palette[Math.floor(Math.random() * palette.length)];
    let ghostMesh = makeBlock(nextColor, true);
    scene.add(ghostMesh);
    const ghostY = () => colH(ghost.x, ghost.z) * BH + BH / 2;
    ghostMesh.position.set(ghost.x, ghostY(), ghost.z);

    // ----- goal: cloud + gift, smiling moon, bird nest, or rocket -----
    const goalBaseY = level.goal * BH + 1.7;
    const goalPos = new T.Vector3(level.gx, goalBaseY, level.gz);      // where the tower must reach
    const goalObjY = level.night ? 12 : goalBaseY;                     // night: moon hangs high in the backdrop
    let goalObj, moonMat = null, moonEyes = null, chicks = [], rocketFlame = null;
    if (level.night) {
      goalObj = makeMoon(); moonMat = goalObj.userData.mat; moonEyes = goalObj.userData.eyes;
      goalObj.position.set(5, 12, -18);
    } else if (level.nest) {
      goalObj = makeNest(); chicks = goalObj.userData.chicks;
    } else if (level.space) {
      goalObj = makeRocket(); rocketFlame = goalObj.userData.flame;
    } else {
      goalObj = makeCloud(1.1);
      const gift = makeGift(); gift.position.y = 0.9; goalObj.add(gift);
    }
    if (!level.night) goalObj.position.set(level.gx, goalObjY, level.gz);
    scene.add(goalObj);

    // ----- sparkle stars to collect -----
    let collected = 0;
    const sparkles = (level.sparkles || []).map(([x, layer, z], i) => {
      const o = makeSparkleStar();
      const baseY = layer * BH + BH / 2 + 0.55;
      o.position.set(x, baseY, z);
      scene.add(o);
      return { x, layer, z, o, baseY, i, collected: false, flyT: -1, from: null };
    });

    // ----- figure: stands on the back-left corner of the top block -----
    const figure = makeFigure();
    const CORNER = -0.3;
    figure.position.set(CORNER, 0, CORNER); scene.add(figure);
    let topCell = '0,0', topH = 0;
    let hop = null;                      // {from, to, t}
    const figArms = figure.userData.arms, figHead = figure.userData.head, figLeg = figure.userData.leg;

    // ----- ambient life: drifting clouds + birds -----
    const drifters = [];
    for (let i = 0; i < (level.space ? 0 : 4); i++) {
      const c = makeCloud(0.8 + Math.random() * 1.2);
      c.position.set(-25 + Math.random() * 50, 2 + Math.random() * 8, -12 + Math.random() * 8);
      scene.add(c); drifters.push({ o: c, v: 0.3 + Math.random() * 0.4 });
    }
    const birds = [];
    for (let i = 0; i < (level.space ? 0 : 2); i++) {
      const b = makeBird();
      b.position.set(-20 + i * 14, 4 + i * 3, -6);
      scene.add(b); birds.push(b);
    }
    let balloon = null;
    if (level.balloon) {
      balloon = new T.Group();
      const env = new T.Mesh(sphGeo, mat(0xff8a65)); env.scale.set(0.8, 0.95, 0.8); balloon.add(env);
      const basket = new T.Mesh(new T.BoxGeometry(0.35, 0.3, 0.35), mat(0xa0703c)); basket.position.y = -1.5; balloon.add(basket);
      const str = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.7), mat(0xffffff)); str.position.y = -1.05; balloon.add(str);
      balloon.position.set(6, 3, -3); scene.add(balloon);
    }

    // ----- rainbow arch beside the tower -----
    if (level.rainbow) {
      for (let i = 0; i < 6; i++) {
        const ring = new T.Mesh(new T.TorusGeometry(2.5 + i * 0.5, 0.2, 8, 24, Math.PI), mat(RAINBOW[i]));
        ring.position.set(-6.5, 0, -1); ring.rotation.y = 0.25;
        scene.add(ring);
      }
    }

    // ----- night: one Points cloud of ~150 twinkling stars -----
    let starMat = null;
    if (level.night) {
      const n = 150, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, el = 0.05 + Math.random() * 0.42, r = 55;
        pos[i * 3] = Math.cos(a) * Math.cos(el) * r; pos[i * 3 + 1] = Math.sin(el) * r; pos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
      }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      starMat = new T.PointsMaterial({ color: 0xfff8d8, size: 0.6, transparent: true, sizeAttenuation: true });
      scene.add(new T.Points(geo, starMat));
    }

    // ----- space: planets with rings -----
    if (level.space) {
      const planets = [
        [makePlanet(0xff9aa2, 1.6, 0xffe9b8), new T.Vector3(-12, 6, -9)],
        [makePlanet(0x9ad8ff, 2.2, 0xdcd0ff), new T.Vector3(11, 9, -11)],
        [makePlanet(0xb8f0a8, 1.1, 0xfff3a0), new T.Vector3(5, 15, -15)],
      ];
      for (const [p, pos] of planets) { p.position.copy(pos); scene.add(p); }
    }

    // ----- snow: falling snowflakes -----
    let snow = null, snowVel = null;
    if (level.snow) {
      const n = 220, pos = new Float32Array(n * 3);
      snowVel = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = -14 + Math.random() * 28;
        pos[i * 3 + 1] = Math.random() * 22;
        pos[i * 3 + 2] = -14 + Math.random() * 28;
        snowVel[i] = 0.8 + Math.random() * 1.2;
      }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      snow = new T.Points(geo, new T.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9 }));
      scene.add(snow);
    }

    // ----- state -----
    const drops = [];
    let musicOn = false, repT = 0, won = false, winT = -1, elapsed = 0, winFx = null;
    let placedCount = 0, lastPlace = 0;               // special blocks + idle timer
    let danceT = -1, danceStar = false, danceY0 = 0, pendingStar = false;   // figure dance / star jump
    let idleMode = -1, idleTime = 0;
    let bfly = null, bflyNext = 9;                    // butterfly visitor
    let shoot = null, winkT = -1;                     // night: shooting star + moon wink

    function startMusic() {
      const ac = api.audio; if (!ac || musicTimer) return;
      musicOn = true;
      musicTimer = setInterval(() => {
        const a = api.audio; if (!a || !musicOn) return;
        softNote(a, PENTA[Math.floor(Math.random() * PENTA.length)] / 2, 0.04, 0.08, 2.4);
      }, 1500);
    }

    function chime(layer) {
      const ac = api.audio; if (!ac) return;
      const f = PENTA[layer % 5] * Math.pow(2, Math.floor(layer / 5));
      softNote(ac, Math.min(f, 1568), 0.22, 0.02, 1.2);
      softNote(ac, Math.min(f, 1568) * 2, 0.05, 0.02, 0.8);
    }

    function collectSparkle(s) {
      s.collected = true; s.flyT = 0;
      s.from = s.o.position.clone();
      collected++;
      api.setStars(Math.max(1, collected));
      api.burst(s.o.position.clone(), GOLDS, 14);
      api.melody([659.25, 830.61, 987.77], 0.11);   // rising arpeggio
    }

    function startDance(star) {
      if (danceT >= 0) return;
      danceT = 0; danceStar = star; danceY0 = figure.position.y;
      api.melody([1174.66, 1760]);                    // two quick high notes: "yay!"
    }

    function place() {
      if (won || winT >= 0) return;
      const h = colH(ghost.x, ghost.z);
      cols.set(ghost.x + ',' + ghost.z, h + 1);
      placedCount++;
      const special = placedCount % 7 === 0;
      const g = makeBlock(nextColor);
      if (special) addSpecialDecor(g, Math.floor(Math.random() * 3));
      const ty = h * BH + BH / 2;
      g.position.set(ghost.x, ty + 3, ghost.z);
      scene.add(g);
      drops.push({ g, y0: ty + 3, y1: ty, t: 0 });
      chime(h);
      if (special) {
        // slightly different chime for the surprise block
        const ac = api.audio;
        if (ac) { softNote(ac, 1046.5, 0.09, 0.02, 0.5); softNote(ac, 1396.9, 0.07, 0.14, 0.7); }
      }
      startMusic();
      lastPlace = elapsed;
      if (h + 1 > topH) {
        topH = h + 1; topCell = ghost.x + ',' + ghost.z;
        hop = { from: figure.position.clone(), to: new T.Vector3(ghost.x + CORNER, topH * BH, ghost.z + CORNER), t: 0 };
      }
      for (const s of sparkles) {
        if (!s.collected && s.x === ghost.x && s.z === ghost.z && h + 1 >= s.layer) { collectSparkle(s); pendingStar = true; }
      }
      nextColor = palette[Math.floor(Math.random() * palette.length)];
      if (topCell === level.gx + ',' + level.gz && topH >= level.goal) {
        winT = 0; // let the block land first
      }
    }

    api.onTap(ray => {
      if (!won && winT < 0 && ray.intersectObject(ghostMesh, true).length) { place(); return; }
      if (ray.intersectObject(figure, true).length) { startDance(false); return; }
      if (moonEyes && ray.intersectObject(goalObj, true).length && winkT < 0) {
        winkT = 0;                                    // the moon winks…
        api.melody([1567.98, 2093.0]);
        const sg = new T.Group();                    // …and a shooting star crosses the sky
        const core = new T.Mesh(sphGeo, new T.MeshBasicMaterial({ color: 0xfff9cf }));
        core.scale.setScalar(0.25); sg.add(core);
        const tail = new T.Mesh(new T.ConeGeometry(0.14, 1.8, 8), new T.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.55 }));
        tail.rotation.z = Math.PI / 2; tail.position.x = -1.0; sg.add(tail);
        sg.position.set(-24, 17 + Math.random() * 4, -18);
        scene.add(sg);
        shoot = { o: sg, t: 0 };
      }
    });

    function win() {
      won = true; musicOn = false; clearInterval(musicTimer); musicTimer = 0;
      api.burst(goalPos, RAINBOW, 40);
      api.sfx('star');
      if (level.space) {
        // big celebration: staggered extra bursts around the rocket
        winFx = [];
        for (let i = 0; i < 6; i++) {
          winFx.push({ at: 0.25 + i * 0.35, p: goalPos.clone().add(new T.Vector3((Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.5) * 3)) });
        }
      }
      api.win();
    }

    let botT = 0, botLast = 0, botPress = false;

    function moveGhost(dx, dz) {
      const nx = ghost.x + dx, nz = ghost.z + dz;
      if (!cellOk(nx, nz)) return;
      ghost = { x: nx, z: nz };
    }

    return {
      update(dt, input) {
        elapsed += dt;

        // ghost movement (0.2 s repeat) + placement
        if (!won && winT < 0) {
          repT -= dt;
          if (repT <= 0 && Math.hypot(input.x, input.y) > 0.45) {
            if (Math.abs(input.x) >= Math.abs(input.y)) moveGhost(Math.sign(input.x), 0);
            else moveGhost(0, -Math.sign(input.y));
            repT = 0.2;
          }
          if (input.actionPressed) { place(); repT = 0.25; }
        }

        // ghost sits exactly where the block will land, with a soft pulsing outline
        ghostMesh.position.x += (ghost.x - ghostMesh.position.x) * Math.min(1, dt * 14);
        ghostMesh.position.z += (ghost.z - ghostMesh.position.z) * Math.min(1, dt * 14);
        ghostMesh.position.y = ghostY() + Math.sin(elapsed * 3) * 0.05;
        ghostMesh.userData.edge.opacity = 0.45 + 0.4 * Math.sin(elapsed * 4);

        // falling blocks: ease-out drop + soft squash
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i]; d.t += dt / 0.55;
          const t = Math.min(d.t, 1), e = 1 - Math.pow(1 - t, 3);
          d.g.position.y = d.y0 + (d.y1 - d.y0) * e;
          if (d.t >= 0.8 && d.t < 1.2) {
            const s = Math.sin((d.t - 0.8) / 0.4 * Math.PI);
            d.g.scale.set(1 + s * 0.12, 1 - s * 0.2, 1 + s * 0.12);
          }
          if (d.t >= 1) {
            d.g.scale.set(1, 1, 1);
            api.burst(d.g.position.clone().add(new T.Vector3(0, BH, 0)), [0xffffff, 0xfff3c4, 0xffd6ec], 6);
            drops.splice(i, 1);
          }
        }

        // sparkle stars: spin, bob, twinkle — or fly up to the HUD when collected
        for (const s of sparkles) {
          if (s.collected) {
            if (s.flyT >= 0) {
              s.flyT += dt / 0.9;
              const t = Math.min(s.flyT, 1), e = 1 - Math.pow(1 - t, 2);
              s.o.position.lerpVectors(s.from, s.from.clone().add(new T.Vector3(0, 4.5, 1.5)), e);
              s.o.scale.set(1 - t * 0.85, (1 - t * 0.85) * 1, 0.55 * (1 - t * 0.85));
              s.o.rotation.y += dt * 10;
              if (s.flyT >= 1) { s.o.visible = false; s.flyT = -1; }
            }
            continue;
          }
          s.o.rotation.y += dt * 1.6;
          s.o.position.y = s.baseY + Math.sin(elapsed * 2 + s.i * 2.1) * 0.09;
          s.o.userData.mat.emissiveIntensity = 0.55 + 0.35 * Math.sin(elapsed * 3 + s.i * 2);
        }

        // figure hop + wiggle
        if (hop) {
          hop.t += dt / 0.45;
          const t = Math.min(hop.t, 1);
          figure.position.lerpVectors(hop.from, hop.to, t);
          figure.position.y = hop.from.y + (hop.to.y - hop.from.y) * t + Math.sin(t * Math.PI) * 0.9;
          if (hop.t >= 1) {
            hop = null; api.sfx('boing');
            if (pendingStar) { pendingStar = false; startDance(true); }   // star jump on a sparkle layer!
          }
        }
        // reset pose, then face the camera (dance spins freely instead)
        for (const [i, a] of figArms.entries()) a.rotation.z = (i ? 1 : -1) * 0.18;
        figHead.rotation.y = 0; figLeg.rotation.x = 0; figure.rotation.x = 0;
        if (danceT >= 0) {
          danceT += dt / 1.1;
          const t = Math.min(danceT, 1);
          figure.rotation.y += dt * 14;
          figure.position.y = danceY0 + Math.abs(Math.sin(t * Math.PI * 3)) * 0.45 * (1 - t * 0.4);
          for (const [i, a] of figArms.entries()) {
            a.rotation.z = (i ? 1 : -1) * (danceStar ? 1.5 : 2.2 + Math.sin(elapsed * 20) * 0.35);
          }
          if (danceT >= 1) danceT = -1;
        } else {
          figure.lookAt(api.camera.position.x, figure.position.y, api.camera.position.z);
          if (hop) figure.rotation.z = Math.sin(hop.t * 18) * 0.18 * (1 - Math.min(hop.t, 1)); // happy wiggle
          // idle life: after 5 s without a placement, cycle wave → look around → sit & swing
          const idle = !hop && elapsed - lastPlace > 5 && !won && winT < 0;
          if (idle) {
            idleTime += dt;
            if (idleTime > 3.2) { idleTime = 0; idleMode = (idleMode + 1) % 3; }
            if (idleMode === 0) {
              figArms[1].rotation.z = 2.3 + Math.sin(elapsed * 8) * 0.4;      // wave!
            } else if (idleMode === 1) {
              figHead.rotation.y = Math.sin(elapsed * 1.5) * 0.7;             // look around
            } else {
              figure.rotation.x = -0.55;                                      // sit and swing legs
              figLeg.rotation.x = Math.sin(elapsed * 5) * 0.6;
              figure.position.y += 0.05;
            }
          } else { idleTime = 0; idleMode = -1; }
        }

        // goal: bob / happy bounce / specials
        const goalBobY = goalObjY + Math.sin(elapsed * 1.5) * 0.15;
        goalObj.position.y = goalBobY;
        goalObj.rotation.y = Math.sin(elapsed * 0.7) * 0.2;
        if (moonMat) moonMat.emissiveIntensity = 0.8 + 0.25 * Math.sin(elapsed * 1.2);
        if (winkT >= 0) {
          winkT += dt;
          moonEyes[1].scale.y = winkT < 0.7 ? 0.03 : 0.16;
          if (winkT > 0.7) winkT = -1;
        }
        if (shoot) {
          shoot.t += dt;
          shoot.o.position.x += 20 * dt;
          shoot.o.position.y -= 5 * dt;
          if (shoot.t > 1.5) { scene.remove(shoot.o); shoot = null; }
        }
        if (rocketFlame) {
          rocketFlame.scale.y = 0.8 + Math.sin(elapsed * 12) * 0.25;
          rocketFlame.material.emissiveIntensity = 0.8 + 0.4 * Math.sin(elapsed * 15);
        }
        if (chicks.length) {
          chicks.forEach((c, i) => {
            c.position.y = Math.max(0, Math.sin(elapsed * 3 + i * 1.7)) * 0.18;
            c.rotation.y = Math.sin(elapsed * 1.3 + i) * 0.6;
          });
          if (api.audio && Math.floor(elapsed) % 4 === 0 && elapsed - Math.floor(elapsed) < dt) {
            softNote(api.audio, 1900, 0.05, 0.02, 0.12);
            softNote(api.audio, 2400, 0.04, 0.02, 0.15);
          }
        }
        if (winT >= 0) {
          winT += dt;
          const s = 1 + Math.sin(Math.min(winT, 1) * Math.PI) * 0.35;
          goalObj.scale.setScalar((level.nest ? 1 : level.night ? 1 : 1.1) * s);
          if (winFx) {
            for (const f of winFx) {
              if (winT >= f.at && !f.done) { f.done = true; api.burst(f.p, RAINBOW, 30); api.sfx('pop'); }
            }
          }
          if (winT > 0.8 && !won) win();
        }

        // ambient: drifting clouds, birds, balloon, stars, snow
        for (const d of drifters) {
          d.o.position.x += d.v * dt;
          if (d.o.position.x > 30) d.o.position.x = -30;
          d.o.position.y += Math.sin(elapsed * 0.5 + d.v * 10) * dt * 0.1;
        }
        for (const b of birds) {
          b.position.x += 2.2 * dt;
          b.position.y += Math.sin(elapsed * 2 + b.position.z) * dt * 0.5;
          b.children[1].rotation.z = Math.PI / 2 + Math.sin(elapsed * 10) * 0.5;
          b.children[2].rotation.z = -Math.PI / 2 - Math.sin(elapsed * 10) * 0.5;
          if (b.position.x > 25) b.position.x = -25;
        }
        if (balloon) {
          if (level.balloon === 'near') {
            // passes close by the tower, rising with it
            balloon.position.x = Math.sin(elapsed * 0.3) * 5.5;
            balloon.position.z = 2.5;
            balloon.position.y = 3 + topH * BH * 0.5 + Math.sin(elapsed * 0.5) * 0.8;
          } else {
            balloon.position.y = 3 + Math.sin(elapsed * 0.4) * 1.5 + elapsed * 0.05;
            balloon.position.x = 6 + Math.sin(elapsed * 0.25) * 2;
          }
          balloon.rotation.y += dt * 0.3;
        }
        if (starMat) starMat.opacity = 0.6 + 0.4 * Math.sin(elapsed * 2.3);
        // easter egg: a butterfly flutters in, lands on the tower for a bit, then flutters away
        if (!bfly) {
          bflyNext -= dt;
          if (bflyNext <= 0 && !level.space && !won && winT < 0) {
            bfly = makeButterfly();
            const side = Math.random() < 0.5 ? -1 : 1;
            bfly.from = new T.Vector3(side * 14, 2 + Math.random() * 3, 1 + Math.random() * 2);
            bfly.position.copy(bfly.from);
            bfly.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
            bfly.t = 0; bfly.phase = 'in';
            scene.add(bfly);
            bflyNext = 16 + Math.random() * 10;
          }
        } else {
          bfly.t += dt;
          const [tx, tz] = topCell.split(',').map(Number);
          const flap = Math.sin(elapsed * 16) * 0.7;
          bfly.userData.pL.rotation.z = flap;
          bfly.userData.pR.rotation.z = -flap;
          if (bfly.phase === 'in') {
            const to = new T.Vector3(tx, topH * BH + 0.45, tz);
            const t = Math.min(bfly.t / 2.6, 1);
            bfly.position.lerpVectors(bfly.from, to, t);
            bfly.position.y += Math.sin(t * Math.PI * 3) * 0.35 * (1 - t);
            if (t >= 1) { bfly.phase = 'land'; bfly.t = 0; }
          } else if (bfly.phase === 'land') {
            bfly.position.y = topH * BH + 0.45 + Math.sin(elapsed * 2) * 0.03;
            if (bfly.t > 3.5) {
              bfly.phase = 'out'; bfly.t = 0;
              bfly.from = bfly.position.clone();
              bfly.to = bfly.from.clone().add(new T.Vector3(bfly.from.x > 0 ? 12 : -12, 6, 2));
            }
          } else {
            const t = Math.min(bfly.t / 2.2, 1);
            bfly.position.lerpVectors(bfly.from, bfly.to, t);
            if (t >= 1) { scene.remove(bfly); bfly = null; }
          }
        }
        if (snow) {
          const pos = snow.geometry.attributes.position;
          for (let i = 0; i < snowVel.length; i++) {
            let y = pos.array[i * 3 + 1] - snowVel[i] * dt;
            if (y < 0) y = 22;
            pos.array[i * 3 + 1] = y;
            pos.array[i * 3] += Math.sin(elapsed + i) * dt * 0.3;
          }
          pos.needsUpdate = true;
        }

        api.follow(figure, new T.Vector3(0, 4, 9), 0.03);
        if (level.night || level.space) api.camera.rotation.x += 0.33;   // tilt up so the moon / planets are in view
        api.setHud('🧱 ' + topH + ' / ' + level.goal + '  ' + '✨'.repeat(collected));
      },

      autoplay() {
        const now = performance.now();
        const out = { x: 0, y: 0, action: botPress };
        botPress = false;
        if (won || winT >= 0) return out;
        // visit each sparkle column (lowest layer first), then the goal column
        const s = sparkles.find(sp => !sp.collected);
        const tx = s ? s.x : level.gx, tz = s ? s.z : level.gz;
        const need = s ? s.layer : level.goal;
        if (ghost.x !== tx || ghost.z !== tz) {
          if (now - botT > 200) {
            botT = now;
            const dx = tx - ghost.x, dz = tz - ghost.z;
            if (Math.abs(dx) >= Math.abs(dz)) moveGhost(Math.sign(dx), 0);
            else moveGhost(0, Math.sign(dz));
          }
        } else if (colH(tx, tz) < need) {
          if (now - botLast > 360) {
            botLast = now; botPress = true;   // one-frame press, released next frame
          }
        }
        return out;
      },
    };
  },
});