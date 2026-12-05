import { startGame, THREE } from '../../shared/engine.js';

// ---------- config ----------
const BH = 0.6;              // block height
const R = 3;                 // buildable cell radius (baseplate radius ~4)
const cellOk = (x, z) => Math.abs(x) <= R && Math.abs(z) <= R && x * x + z * z <= 10;

const PASTELS = [0xff9aa2, 0xffc7a0, 0xfff3a0, 0xb8f0a8, 0x9ad8ff, 0xc7b3ff, 0xffb3e6, 0x9ff0e0];
const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0];   // C major pentatonic
const RAINBOW = [0xff4466, 0xffcc00, 0x44ddff, 0x66ff66, 0xcc99ff];

const levels = [
  { par: 40, goal: 5, gx: 0, gz: 0, sky: 0xffd1dd },                    // dawn pink
  { par: 55, goal: 7, gx: 0, gz: 0, sky: 0x9fd8ff },                    // sky blue
  { par: 70, goal: 9, gx: 1, gz: 0, sky: 0xffc9a3 },                    // sunset peach, goal to the side
  { par: 85, goal: 11, gx: 0, gz: 0, sky: 0xd9c8f5, balloon: true },    // lilac dusk + balloon
  { par: 100, goal: 14, gx: 0, gz: 0, sky: 0x1a2a5e, night: true },     // calm night, smiling moon
];

// ---------- shared geometry / materials ----------
const boxGeo = new THREE.BoxGeometry(0.96, BH, 0.96);
const studGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.16, 12);
const sphGeo = new THREE.SphereGeometry(1, 12, 10);
const matCache = new Map();
const mat = (hex) => {
  if (!matCache.has(hex)) matCache.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55 }));
  return matCache.get(hex);
};

function makeBlock(color, ghost = false) {
  const g = new THREE.Group();
  const m = ghost
    ? new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.45, emissive: color, emissiveIntensity: 0.6, roughness: 0.3 })
    : mat(color);
  const box = new THREE.Mesh(boxGeo, m); box.castShadow = !ghost; g.add(box);
  for (const sx of [-0.25, 0.25]) for (const sz of [-0.25, 0.25]) {
    const s = new THREE.Mesh(studGeo, m); s.position.set(sx, BH / 2 + 0.08, sz); g.add(s);
  }
  return g;
}

function makeCloud(scale = 1) {
  const g = new THREE.Group();
  const m = mat(0xffffff);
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
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10), mat(0x5a7bd8));
  legs.position.y = 0.25; g.add(legs);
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

    // ----- baseplate -----
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.3, 0.5, 32), mat(0x7ccf5a));
    plate.position.y = -0.25; plate.receiveShadow = true; scene.add(plate);
    const pStud = new THREE.CylinderGeometry(0.26, 0.26, 0.16, 10);
    for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
      if (!cellOk(x, z) || (x === 0 && z === 0)) continue;
      const s = new THREE.Mesh(pStud, mat(0x8fdb6c)); s.position.set(x, 0.08, z); scene.add(s);
    }

    // ----- columns / ghost -----
    const cols = new Map();               // "x,z" -> height
    const colH = (x, z) => cols.get(x + ',' + z) || 0;
    let ghost = { x: 0, z: 0 };
    let nextColor = PASTELS[Math.floor(Math.random() * PASTELS.length)];
    let ghostMesh = makeBlock(nextColor, true);
    scene.add(ghostMesh);
    const ghostY = () => colH(ghost.x, ghost.z) * BH + BH / 2 + 0.02;
    ghostMesh.position.set(ghost.x, ghostY(), ghost.z);

    // ----- goal cloud (or moon) -----
    const goalY = level.goal * BH + 1.7;
    const goalPos = new T.Vector3(level.gx, goalY, level.gz);
    let goalObj;
    if (level.night) {
      goalObj = new T.Group();
      const moon = new THREE.Mesh(sphGeo, new T.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffe27a, emissiveIntensity: 0.9 }));
      moon.scale.setScalar(1.1); goalObj.add(moon);
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(sphGeo, mat(0x886622)); e.scale.setScalar(0.1); e.position.set(0.35 * s, 0.25, 0.98); goalObj.add(e);
      }
      const smile = new THREE.Mesh(new T.TorusGeometry(0.3, 0.07, 6, 14, Math.PI), mat(0xcc9933));
      smile.position.set(0, -0.15, 1.0); smile.rotation.z = Math.PI; goalObj.add(smile);
    } else {
      goalObj = makeCloud(1.1);
      const gift = makeGift(); gift.position.y = 0.9; goalObj.add(gift);
    }
    goalObj.position.copy(goalPos); scene.add(goalObj);

    // ----- figure -----
    const figure = makeFigure();
    figure.position.set(0, 0, 0); scene.add(figure);
    let topCell = '0,0', topH = 0;
    let hop = null;                      // {from, to, t}

    // ----- ambient life: drifting clouds + birds -----
    const drifters = [];
    for (let i = 0; i < 4; i++) {
      const c = makeCloud(0.8 + Math.random() * 1.2);
      c.position.set(-25 + Math.random() * 50, 2 + Math.random() * 8, -12 + Math.random() * 8);
      scene.add(c); drifters.push({ o: c, v: 0.3 + Math.random() * 0.4 });
    }
    const birds = [];
    for (let i = 0; i < 2; i++) {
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
    let starMats = [];
    if (level.night) {
      for (let k = 0; k < 2; k++) {
        const n = 80, pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, el = Math.random() * Math.PI * 0.45 + 0.1, r = 55;
          pos[i * 3] = Math.cos(a) * Math.cos(el) * r; pos[i * 3 + 1] = Math.sin(el) * r; pos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
        }
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
        const m = new T.PointsMaterial({ color: 0xfff8d8, size: 0.5, transparent: true, sizeAttenuation: true });
        scene.add(new T.Points(geo, m)); starMats.push(m);
      }
    }

    // ----- state -----
    const drops = [];
    let musicOn = false, repT = 0, won = false, winT = -1, elapsed = 0;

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

    function recolorGhost() {
      scene.remove(ghostMesh);
      ghostMesh.traverse(o => o.material?.dispose?.());
      nextColor = PASTELS[Math.floor(Math.random() * PASTELS.length)];
      ghostMesh = makeBlock(nextColor, true);
      ghostMesh.position.set(ghost.x, ghostY(), ghost.z);
      scene.add(ghostMesh);
    }

    function place() {
      if (won || winT >= 0) return;
      const h = colH(ghost.x, ghost.z);
      cols.set(ghost.x + ',' + ghost.z, h + 1);
      const g = makeBlock(nextColor);
      const ty = h * BH + BH / 2;
      g.position.set(ghost.x, ty + 3, ghost.z);
      scene.add(g);
      drops.push({ g, y0: ty + 3, y1: ty, t: 0 });
      chime(h);
      startMusic();
      if (h + 1 > topH) {
        topH = h + 1; topCell = ghost.x + ',' + ghost.z;
        hop = { from: figure.position.clone(), to: new T.Vector3(ghost.x, topH * BH, ghost.z), t: 0 };
      }
      recolorGhost();
      if (topCell === level.gx + ',' + level.gz && topH >= level.goal) {
        winT = 0; // let the block land first
      }
    }

    api.onTap(ray => { if (ray.intersectObject(ghostMesh, true).length) place(); });

    function win() {
      won = true; musicOn = false; clearInterval(musicTimer); musicTimer = 0;
      api.burst(goalPos, RAINBOW, 40);
      api.sfx('star');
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

        // ghost hover
        ghostMesh.position.x += (ghost.x - ghostMesh.position.x) * Math.min(1, dt * 14);
        ghostMesh.position.z += (ghost.z - ghostMesh.position.z) * Math.min(1, dt * 14);
        ghostMesh.position.y = ghostY() + 0.25 + Math.sin(elapsed * 3) * 0.08;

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

        // figure hop + wiggle
        if (hop) {
          hop.t += dt / 0.45;
          const t = Math.min(hop.t, 1);
          figure.position.lerpVectors(hop.from, hop.to, t);
          figure.position.y = hop.from.y + (hop.to.y - hop.from.y) * t + Math.sin(t * Math.PI) * 0.9;
          if (hop.t >= 1) { hop = null; api.sfx('boing'); }
        }
        figure.lookAt(api.camera.position.x, figure.position.y, api.camera.position.z);
        if (hop) figure.rotation.z = Math.sin(hop.t * 18) * 0.18 * (1 - Math.min(hop.t, 1)); // happy wiggle

        // goal cloud bob / happy bounce
        goalObj.position.y = goalY + Math.sin(elapsed * 1.5) * 0.15;
        goalObj.rotation.y = Math.sin(elapsed * 0.7) * 0.2;
        if (winT >= 0) {
          winT += dt;
          const s = 1 + Math.sin(Math.min(winT, 1) * Math.PI) * 0.35;
          goalObj.scale.setScalar((level.night ? 1 : 1.1) * s);
          if (winT > 0.8 && !won) win();
        }

        // ambient: drifting clouds, birds, balloon, stars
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
          balloon.position.y = 3 + Math.sin(elapsed * 0.4) * 1.5 + elapsed * 0.05;
          balloon.position.x = 6 + Math.sin(elapsed * 0.25) * 2;
          balloon.rotation.y += dt * 0.3;
        }
        starMats[0] && (starMats[0].opacity = 0.6 + 0.4 * Math.sin(elapsed * 2));
        starMats[1] && (starMats[1].opacity = 0.6 + 0.4 * Math.sin(elapsed * 2 + Math.PI));

        api.follow(figure, new T.Vector3(0, 4, 9), 0.03);
        api.setHud('🧱 ' + topH + ' / ' + level.goal);
      },

      autoplay() {
        const now = performance.now();
        const out = { x: 0, y: 0, action: botPress };
        botPress = false;
        if (won || winT >= 0) return out;
        // walk the ghost to the goal cell
        if (ghost.x !== level.gx || ghost.z !== level.gz) {
          if (now - botT > 200) {
            botT = now;
            const dx = level.gx - ghost.x, dz = level.gz - ghost.z;
            if (Math.abs(dx) >= Math.abs(dz)) moveGhost(Math.sign(dx), 0);
            else moveGhost(0, Math.sign(dz));
          }
        } else if (now - botLast > 400) {
          botLast = now; botPress = true;   // one-frame press, released next frame
        }
        return out;
      },
    };
  },
});