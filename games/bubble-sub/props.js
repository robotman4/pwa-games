// Bubble Sub props (task 006): kelp forest, toy shipwreck + friendly octopus,
// glowing cave, circular current loop. Everything is instanced or tiny — a few draw calls each.
import { THREE } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { TAU, geo, mat, basic, light, sandY, instances } from './seascape.js';

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return glowTex = new THREE.CanvasTexture(cv);
}

// ---------- tall kelp forest: leafy swaying stems, 2 draw calls total ----------
// stalks: [{ x, z, h, ph }]
export function addKelp(scene, stalks) {
  const SEG = 4, LEAVES = 5;
  const stemMesh = instances(scene, geo.cap, mat(0x3f9e56, { roughness: .5 }),
    stalks.flatMap(() => Array.from({ length: SEG }, () => ({ p: [0, -9, 0], s: [.07, .4, .07] }))));
  const leafMesh = instances(scene, geo.sphLo, mat(0xffffff, { roughness: .45 }),
    stalks.flatMap(() => Array.from({ length: LEAVES }, () => ({ p: [0, -9, 0], s: [.26, .09, .42] }))),
    stalks.flatMap((_, i) => Array.from({ length: LEAVES }, () => new THREE.Color(i % 2 ? 0x5ecb72 : 0x9fd44a))));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  return {
    update(t) {
      stalks.forEach((w, i) => {
        const gy = sandY(w.x, w.z);
        let px = w.x, py = gy, pz = w.z;
        for (let k = 0; k <= SEG; k++) {
          const f = k / SEG, sway = Math.sin(t * .8 + w.ph + f * 1.6) * .7 * f * f;
          const nx = w.x + Math.sin(w.ph + f * 2.2) * .4 + sway, nz = w.z + Math.cos(w.ph * 1.3 + f * 2) * .3 + sway * .5, ny = gy + f * w.h;
          if (k) { // stem segment between the last node and this one
            D.set(nx - px, ny - py, nz - pz); const len = D.length();
            Q.setFromUnitVectors(UP, D.normalize());
            M4.compose(P.set((nx + px) / 2, (ny + py) / 2, (nz + pz) / 2), Q, S.set(.07, len / 3 + .03, .07));
            stemMesh.setMatrixAt(i * SEG + k - 1, M4);
            const ls = 1 - f * .35; // leaf at the node, tapering toward the tip
            E.set(Math.sin(t * 1.1 + k + w.ph) * .3, w.ph + k, Math.sin(t * 1.3 + k) * .35); Q.setFromEuler(E);
            M4.compose(P.set(nx, ny, nz), Q, S.set(.26 * ls, .09 * ls, .42 * ls)); leafMesh.setMatrixAt(i * LEAVES + k - 1, M4);
          }
          px = nx; py = ny; pz = nz;
        }
      });
      stemMesh.instanceMatrix.needsUpdate = true; leafMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- cute toy shipwreck: rounded tilted hull, broken mast, glowing portholes ----------
export function makeShip(scene, x, z, rotY) {
  const g = new THREE.Group(); g.position.set(x, -.25, z); g.rotation.y = rotY;
  const wood = mat(0xb0713c, { roughness: .7 }), wood2 = mat(0x8a5530, { roughness: .75 });
  const hullG = new THREE.Group(); hullG.rotation.z = .26; hullG.rotation.x = -.05; g.add(hullG);
  const add = (mesh, p) => { mesh.position.set(...p); mesh.castShadow = true; hullG.add(mesh); return mesh; };
  add(new THREE.Mesh(new RoundedBoxGeometry(3, 2.2, 8.5, 3, .9), wood), [0, 1.2, 0]);           // fat rounded hull
  add(new THREE.Mesh(new RoundedBoxGeometry(2.6, 2.4, 2.8, 3, 1), wood2), [0, 1.7, 3.2]);       // stern castle
  const bow = add(new THREE.Mesh(geo.cone, wood), [0, 1.2, -5.2]); bow.rotation.x = -Math.PI / 2; bow.scale.set(1.45, 2.6, 1.45);
  const mast = add(new THREE.Mesh(new RoundedBoxGeometry(.35, 5, .35, 2, .12), wood2), [-.7, 4.4, .6]); mast.rotation.z = .55;   // broken, leaning mast
  const yard = add(new THREE.Mesh(new RoundedBoxGeometry(2.6, .28, .28, 2, .1), wood2), [-2, 5.6, .6]); yard.rotation.z = .9;
  const flag = add(new THREE.Mesh(geo.cone, mat(0xff5a5f, { roughness: .5 })), [-1.4, 6.6, .6]); flag.rotation.set(0, 0, -2.2); flag.scale.set(.35, .8, .08);
  const rimM = mat(0xffd23f, { roughness: .4, metalness: .2 }), glM = basic(0xfff3b0);
  [-2.4, 0, 2.4].forEach(pz => { // warm glowing portholes on the near side
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.4, .12, 8, 16), rimM);
    rim.position.set(1.52, 1.3, pz); rim.rotation.y = Math.PI / 2; hullG.add(rim);
    const gl = new THREE.Mesh(geo.sph, glM); gl.scale.set(.08, .3, .3); gl.position.set(1.5, 1.3, pz); hullG.add(gl);
  });
  scene.add(g);
  return g;
}

// ---------- friendly octopus: waves its arms when the sub swims by ----------
export function makeOctopus(color = 0xff8fc7) {
  const root = new THREE.Group();
  const M = mat(color, { roughness: .4 });
  const head = new THREE.Mesh(geo.sphHi, M); head.scale.set(.95, .85, .9); head.position.y = 1.25; head.castShadow = true; root.add(head);
  [-1, 1].forEach(s => {
    const e = new THREE.Mesh(geo.sph, mat(0x1b1b2a, { roughness: .2 })); e.scale.set(.14, .16, .07); e.position.set(s * .3, 1.32, .82); root.add(e);
    const h = new THREE.Mesh(geo.sph, basic(0xffffff)); h.scale.set(.05, .05, .02); h.position.set(s * .26, 1.4, .88); root.add(h);
    const ch = new THREE.Mesh(geo.disc, basic(0xff6f91, { transparent: true, opacity: .5, depthWrite: false }));
    ch.scale.set(.09, .06, 1); ch.position.set(s * .5, 1.1, .74); ch.rotation.y = s * .6; root.add(ch);
  });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(.09, .025, 6, 10, Math.PI), mat(0x1b1b2a));
  smile.position.set(0, 1.08, .88); smile.rotation.z = Math.PI; root.add(smile);
  const tents = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + .2;
    const tn = new THREE.Mesh(geo.cap, M);
    tn.position.set(Math.cos(a) * .55, .5, Math.sin(a) * .5);
    tn.scale.set(.14, .42, .14);
    root.add(tn); tents.push({ m: tn, a, ph: i * .9 });
  }
  let waveT = 0;
  return {
    root, head,
    update(dt, t, near) { // near = sub within waving distance
      waveT += ((near ? 1 : 0) - waveT) * Math.min(1, dt * 3);
      head.position.y = 1.25 + Math.sin(t * 1.6) * .07;
      head.scale.y = .85 + Math.sin(t * 1.6) * .02;
      tents.forEach(tn => {
        const wig = Math.sin(t * 2.2 + tn.ph) * .22, big = Math.sin(t * 6 + tn.ph) * .6 * waveT;
        const lift = (tn.a > .5 && tn.a < 2.6) ? waveT : 0; // two arms raise up to wave
        tn.m.rotation.x = Math.sin(tn.a) * .5 + wig + lift * 1.2 + big * .4;
        tn.m.rotation.z = -Math.cos(tn.a) * .5 - wig - lift * .8;
        tn.m.position.y = .5 + lift * .5 + Math.sin(t * 2 + tn.ph) * .05;
      });
    },
  };
}

// ---------- glowing cave: dark rock ring, emissive coral, light pools, entrance rays ----------
export function addCave(scene, cx, cz, rng, avoid, R = 15) {
  // warm purple-grey rocks with lighter tops (never black), all rounded spheres
  const rockM = mat(0x6f6a8a, { roughness: .9 }), capM = mat(0x928cb2, { roughness: .85 });
  const rocks = [], caps = [];
  const addRock = (x, z, s, sy) => {
    rocks.push({ p: [x, s * .35, z], s: [s, sy, s], r: [0, rng() * TAU, 0] });
    const o = rng() * TAU; // a lighter rounded cap peeking over the top
    caps.push({ p: [x + Math.cos(o) * s * .25, sy * 1.18, z + Math.sin(o) * s * .25], s: [s * .55, sy * .42, s * .55], r: [0, rng() * TAU, 0] });
  };
  // rock ring with a gap at the entrance (facing +Z). Tall rocks stay on the FAR side (z < center)
  // and the left/right edges; anything on the camera side (+Z) stays low (< 2.5 high) so it
  // never sits between the chase camera and the play area.
  const ringN = Math.round(R * .95);
  for (let i = 0; i < ringN; i++) {
    const a = i / ringN * TAU;
    if (Math.abs(((a - Math.PI / 2 + Math.PI * 3) % TAU) - Math.PI) < .6) continue; // entrance gap (facing +Z)
    const dx = Math.cos(a), dz = Math.sin(a), d = R + rng() * 2;
    const nearCam = dz > .15; // between the camera and the cave: keep it a low pebble
    const s = nearCam ? 1.2 + rng() * .7 : 2.6 + rng() * 2.2;
    addRock(cx + dx * d, cz + dz * d, s, nearCam ? s * .55 : s * .8);
  }
  for (let i = 0; i < 6; i++) { // a few small boulders inside
    const a = rng() * TAU, d = 4 + rng() * 8, s = .8 + rng() * 1.2;
    const bx = cx + Math.cos(a) * d, bz = cz + Math.sin(a) * d;
    if (avoid.every(p => Math.hypot(p[0] - bx, p[1] - bz) > 3.5)) addRock(bx, bz, s, s * .75);
  }
  instances(scene, geo.sph, rockM, rocks);
  instances(scene, geo.sph, capM, caps);

  // glowing coral: stalks (emissive standard) + bright tips (basic) per color, floor glow pools
  const cols = [0x35f0d0, 0xff5fd0, 0x9dff5f];
  const spots = [];
  for (let i = 0; i < Math.round(R * 1.4); i++) {
    for (let k = 0; k < 20; k++) {
      const a = rng() * TAU, d = 3 + rng() * (R - 5);
      const sx = cx + Math.cos(a) * d, sz = cz + Math.sin(a) * d;
      if (avoid.every(p => Math.hypot(p[0] - sx, p[1] - sz) > 3.5)) { spots.push([sx, sz]); break; }
    }
  }
  const tips = [], pools = [], stalkLists = cols.map(() => []);
  spots.forEach(([sx, sz], i) => {
    const c = i % 3, h = 1.4 + rng() * 1.4, gy = sandY(sx, sz);
    stalkLists[c].push({ p: [sx, gy + h / 2, sz], s: [.09, h / 3, .09], r: [(rng() - .5) * .3, 0, (rng() - .5) * .3] });
    tips.push({ p: [sx, gy + h + .1, sz], s: [.17, .17, .17] });
    pools.push({ p: [sx, gy + .12, sz], s: [2.2 + rng(), 2.2 + rng(), 1], c: new THREE.Color(cols[c]) });
  });
  cols.forEach((c, i) => {
    if (!stalkLists[i].length) return;
    instances(scene, geo.cap, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .8, roughness: .5 }), stalkLists[i]);
    instances(scene, geo.sph, basic(light(c, .25)), tips.filter((_, j) => j % 3 === i));
  });
  instances(scene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending }),
    pools, pools.map(p => p.c));

  // light rays at the entrance
  const rays = [];
  for (let i = 0; i < 3; i++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(1.8 + rng(), 30, 10, 1, true),
      basic(0xd8fbff, { transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide }));
    ray.position.set(cx - 3 + i * 3 + rng(), 14, cz + R + 1 + rng() * 2);
    scene.add(ray); rays.push(ray);
  }
  let t = 0;
  return { update(dt) { t += dt; rays.forEach((r, i) => { r.rotation.z = Math.sin(t * .3 + i * 2) * .07; }); } };
}

// ---------- circular current: floor arrows + a stream of bubbles riding the loop ----------
export function addLoopCurrent(scene, r, w) {
  const arrows = [];
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * TAU;
    arrows.push({ p: [Math.cos(a) * r, .18, Math.sin(a) * r], r: [-Math.PI / 2, 0, Math.PI - a], s: [.6, 1.7, .6] });
  }
  instances(scene, geo.cone, basic(0xffffff, { transparent: true, opacity: .55, depthWrite: false }), arrows);
  const bub = new THREE.InstancedMesh(geo.sph, basic(0xe8fcff, { transparent: true, opacity: .75 }), 36);
  scene.add(bub);
  const parts = Array.from({ length: 36 }, () => ({ a: Math.random() * TAU, lane: Math.random() * 2 - 1, s: .12 + Math.random() * .08, v: .25 + Math.random() * .2 }));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  return {
    update(dt, t) {
      parts.forEach((p, i) => {
        p.a += p.v * dt;
        P.set(Math.cos(p.a) * (r + p.lane * w * .4), .9 + Math.sin(t * 2.5 + i) * .25, Math.sin(p.a) * (r + p.lane * w * .4));
        S.setScalar(p.s); M4.compose(P, Q.identity(), S); bub.setMatrixAt(i, M4);
      });
      bub.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- task 009 helpers live below; these two moved here to keep game.js small ----------
export function makeChest(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, .3, z); g.rotation.y = .7;
  const wood = mat(0x9a6a3f, { roughness: .7 }), gold = mat(0xffd23f, { roughness: .3, metalness: .3 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(1.7, .8, 1.1, 2, .12), wood); g.add(base);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(1.7, .45, 1.1, 2, .18), wood);
  lid.position.set(0, .55, -.55); lid.rotation.x = -1.1; g.add(lid);
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(geo.sph, gold); c.scale.setScalar(.13); c.position.set((Math.random() - .5) * 1.2, .45 + Math.random() * .15, (Math.random() - .5) * .6); g.add(c); }
  scene.add(g); return g;
}

// glowing coral home for a fish family (ring, beam, coral arch, glow pool, pop-up heart)
export function makeHome(scene, color, x, z, rng) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, .16, 8, 28), basic(color, { transparent: true, opacity: .85 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, .25, z); scene.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.4, 7, 14, 1, true),
    basic(light(color, .5), { transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(x, 3.5, z); scene.add(beam);
  const list = [], cols = [];
  for (let i = 0; i < 9; i++) {
    const a = .6 + i / 8 * (TAU - 1.2), h = 1 + rng() * 1.2;
    list.push({ p: [x + Math.sin(a) * 2.6, h * .4, z + Math.cos(a) * 2.6], r: [Math.cos(a) * .25, 0, -Math.sin(a) * .25], s: [.15, h * .5, .15] });
    cols.push(new THREE.Color(i % 2 ? color : light(color, .3)));
  }
  instances(scene, geo.cap, mat(0xffffff, { roughness: .5 }), list, cols);
  const glow = addGlowPool(scene, x, z, color, 4.6); glow.position.y = .14;
  const heart = new THREE.Group(), hm = new THREE.MeshBasicMaterial({ color: 0xff4f88, transparent: true });
  [-.1, .1].forEach(px => { const s = new THREE.Mesh(geo.sph, hm); s.position.set(px, .07, 0); s.scale.set(.13, .13, .09); heart.add(s); });
  const tip = new THREE.Mesh(geo.cone, hm); tip.position.y = -.1; tip.rotation.x = Math.PI; tip.scale.set(.16, .24, .1); heart.add(tip);
  heart.position.set(x, 3.9, z); heart.visible = false; scene.add(heart);
  return { x, z, color, ring, beam, glow, heart, heartT: 0, pos: new THREE.Vector3(x, 2.3, z) };
}

// ---------- task 009: a whale singing far away (soft 120→80 Hz "whooo") ----------
export function whaleSong(ac) {
  if (!ac) return;
  const t0 = ac.currentTime + .05;
  const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
  o.type = 'sine';
  o.frequency.setValueAtTime(120, t0);
  o.frequency.exponentialRampToValueAtTime(80, t0 + 3);
  lp.type = 'lowpass'; lp.frequency.value = 260;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(.13, t0 + .8);
  g.gain.setValueAtTime(.13, t0 + 2);
  g.gain.exponentialRampToValueAtTime(.001, t0 + 3.4);
  o.connect(lp); lp.connect(g); g.connect(ac.destination);
  o.start(t0); o.stop(t0 + 3.6);
}

// a big soft-shadow whale that glides far above the reef, once per level
export function makeWhale(scene) {
  const g = new THREE.Group();
  const M = mat(0x35618f, { roughness: .7 });
  const body = new THREE.Mesh(geo.sphHi, M); body.scale.set(3, 2, 6.2); g.add(body);
  const mouth = new THREE.Mesh(geo.sph, mat(0x9fc4dd, { roughness: .6 }));
  mouth.scale.set(2.4, 1.1, 3.2); mouth.position.set(0, -.9, -2.4); g.add(mouth);
  const tail = new THREE.Mesh(geo.cone, M);
  tail.scale.set(2, 2.6, .7); tail.position.set(0, .4, 6.8); tail.rotation.x = Math.PI / 2; g.add(tail);
  [-1, 1].forEach(s => {
    const f = new THREE.Mesh(geo.sph, M); f.scale.set(1.5, .35, .7);
    f.position.set(s * 2.7, -.5, .8); f.rotation.z = -s * .35; g.add(f);
  });
  g.visible = false; scene.add(g);
  return { g, tail };
}

// ---------- task 009: hidden pearl — a clam that slowly opens and closes ----------
export function makeClam(scene, x, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, sandY(x, z) + .05, z); g.rotation.y = ry;
  const shell = mat(0xffa8c5, { roughness: .5 }), inner = mat(0xfff0f5, { roughness: .35 });
  const bottom = new THREE.Mesh(geo.sphHi, shell); bottom.scale.set(1.15, .45, 1); bottom.position.y = .2; g.add(bottom);
  const pivot = new THREE.Group(); pivot.position.set(0, .35, -.85); g.add(pivot);
  const top = new THREE.Mesh(geo.sphHi, shell); top.scale.set(1.15, .5, 1); top.position.set(0, .05, .85); pivot.add(top);
  const topIn = new THREE.Mesh(geo.sph, inner); topIn.scale.set(.9, .3, .8); topIn.position.set(0, -.14, .85); pivot.add(topIn);
  const pearl = new THREE.Mesh(geo.sphHi, mat(0xffffff, { roughness: .12 }));
  pearl.scale.setScalar(.3); pearl.position.set(0, .5, .1); g.add(pearl);
  scene.add(g);
  return { group: g, pivot, pearl, x, z, ph: Math.random() * TAU };
}

// ---------- task 009: menu parade — all fish families circling the sub (2 draw calls) ----------
export function makeParade(scene, colors) {
  const N = colors.length * 4;
  const body = new THREE.InstancedMesh(geo.sph, mat(0xffffff, { roughness: .4 }), N);
  const tail = new THREE.InstancedMesh(geo.cone, mat(0xffffff, { roughness: .4 }), N);
  for (let i = 0; i < N; i++) {
    const c = new THREE.Color(colors[Math.floor(i / 4)]);
    body.setColorAt(i, c);
    tail.setColorAt(i, new THREE.Color(c).lerp(new THREE.Color(0x223344), .2));
  }
  body.instanceColor.needsUpdate = true; tail.instanceColor.needsUpdate = true;
  scene.add(body, tail);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  return {
    update(t, c) {
      for (let i = 0; i < N; i++) {
        const a = t * .9 + i / N * TAU, r = 4.6 + (i % 4) * .55;
        const yaw = Math.atan2(Math.cos(a), -Math.sin(a)); // tangent of the circle
        const x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, y = c.y + Math.sin(t * 2.4 + i) * .3;
        E.set(0, yaw, Math.sin(t * 3 + i) * .12); Q.setFromEuler(E);
        M4.compose(P.set(x, y, z), Q, S.set(.34, .3, .5)); body.setMatrixAt(i, M4);
        E.set(-Math.PI / 2 + .4, yaw, 0, 'YXZ'); Q.setFromEuler(E);
        M4.compose(P.set(x - Math.sin(yaw) * .5, y, z - Math.cos(yaw) * .5), Q, S.set(.16, .3, .16));
        tail.setMatrixAt(i, M4);
      }
      body.instanceMatrix.needsUpdate = true; tail.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- soft additive glow pool on the sand (used under glow-in-the-dark babies) ----------
export function addGlowPool(scene, x, z, color, size = 2.6) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color, transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, .15, z); scene.add(m); return m;
}

// ---------- glow-in-the-dark babies: emissive clones of the fish materials ----------
const glowCache = new Map();
export function glowify(root) {
  root.traverse(o => {
    if (!o.isMesh || !o.material || !o.material.isMeshStandardMaterial) return;
    let g = glowCache.get(o.material);
    if (!g) { g = o.material.clone(); g.emissive = o.material.color.clone(); g.emissiveIntensity = .55; glowCache.set(o.material, g); }
    o.material = g;
  });
}
