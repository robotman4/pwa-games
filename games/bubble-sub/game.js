import { startGame, THREE } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { makeChibi } from '../../shared/toys.js';
import { startMusic } from '../../shared/music.js';
import { addReef } from './reef-lite.js';
import { addKelp, makeShip, makeOctopus, addCave, addLoopCurrent, glowify, addGlowPool, makeWhale, whaleSong, makeClam, makeParade, makeChest, makeHome } from './props.js';
import { TAU, mulberry, geo, mat, basic, light, dark, sandY, instances, buildReef } from './seascape.js';

// ---------- little helpers ----------
const lerpA = (a, b, t) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * t; };
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
let music = null; // one music instance at a time (module level, stopped on rebuild)

// task 009: did the player 3-star every level? then the menu backdrop gets a fish-family parade
function hasAllThree(n) {
  try {
    const s = (JSON.parse(localStorage.getItem('pwa-games:bubble-sub') || '{}').stars) || [];
    for (let i = 0; i < n; i++) if ((s[i] || 0) < 3) return false;
    return n > 0;
  } catch { return false; }
}


// ---------- cute fish (baby & parent share this builder) ----------
function makeFish(color, s = 1) {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const add = (ge, m, p, sc = [1, 1, 1]) => { const me = new THREE.Mesh(ge, m); me.position.set(...p); me.scale.set(...sc); g.add(me); return me; };
  const body = mat(color), belly = mat(light(color, .65), { roughness: .5 }), fin = mat(dark(color, .12));
  add(geo.sph, body, [0, 0, 0], [.3, .27, .42]);
  add(geo.sph, belly, [0, -.09, .05], [.22, .15, .32]);
  const tail = add(geo.cone, fin, [0, .02, -.52], [.2, .4, .2]); tail.rotation.x = -Math.PI / 2 + .35;
  const dors = add(geo.cone, fin, [0, .3, -.06], [.12, .24, .26]); dors.rotation.x = .5;
  [-1, 1].forEach(s2 => { const f = add(geo.sph, fin, [s2 * .27, -.05, .08], [.05, .09, .15]); f.rotation.z = s2 * .5; });
  [-1, 1].forEach(s2 => {
    add(geo.sph, mat(0x1b1b2a, { roughness: .2 }), [s2 * .16, .1, .32], [.11, .125, .06]); // big sparkly eyes
    add(geo.sph, basic(0xffffff), [s2 * .13, .16, .375], [.04, .04, .015]);
    add(geo.sph, basic(0xdff6ff), [s2 * .2, .06, .365], [.02, .02, .012]);
    const ch = add(geo.disc, basic(0xff8fa8, { transparent: true, opacity: .55, depthWrite: false }), [s2 * .21, -.03, .29], [.05, .035, 1]);
    ch.rotation.y = s2 * .55;
  });
  const smile = add(new THREE.TorusGeometry(.045, .013, 6, 10, Math.PI), mat(0x1b1b2a), [0, -.07, .37]);
  smile.rotation.z = Math.PI;
  root.scale.setScalar(s);
  return { root, g, tail, color, s, phase: Math.random() * TAU };
}

// ---------- the submarine ----------
function makeSub(cave = false) {
  const sub = new THREE.Group(), hull = new THREE.Group(); sub.add(hull);
  // in the cave the sub gets its own slightly-glowing yellow so it never turns olive
  const Y = cave ? new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffd23f, emissiveIntensity: .38, roughness: .45 }) : mat(0xffd23f);
  const O = mat(0xff8a3d), metal = mat(0x9fb2bd, { roughness: .35 });
  const add = (ge, m, p, sc = [1, 1, 1], rot) => { const me = new THREE.Mesh(ge, m); me.position.set(...p); me.scale.set(...sc); if (rot) me.rotation.set(...rot); me.castShadow = true; hull.add(me); return me; };
  add(geo.sphHi, Y, [0, 0, 0], [1.15, .9, 1.45]);                          // fat round hull
  add(geo.sphHi, Y, [0, -.06, -1.2], [.72, .58, .62]);                     // nose bump
  add(new RoundedBoxGeometry(.16, .75, 1.1, 2, .07), O, [0, .95, .45]);    // top fin
  [-1, 1].forEach(s => add(geo.sph, O, [s * 1.05, -.12, .45], [.45, .15, .38], [0, 0, -s * .3])); // side fins
  add(geo.cap, metal, [0, 1.15, -.55], [.08, .16, .08]);                   // periscope post
  add(geo.sph, metal, [0, 1.38, -.62], [.11, .11, .16]);                   // periscope head (looks forward)
  const prop = new THREE.Group(); prop.position.set(0, .05, 1.6); hull.add(prop);
  const hub = new THREE.Mesh(geo.sph, metal); hub.scale.setScalar(.13); prop.add(hub);
  [0, Math.PI / 2].forEach(r => { const b = new THREE.Mesh(new RoundedBoxGeometry(.1, .9, .14, 2, .045), metal); b.rotation.z = r; prop.add(b); });
  const glass = new THREE.MeshStandardMaterial({ color: 0xaee6ff, transparent: true, opacity: .42, roughness: .15 });
  add(new THREE.TorusGeometry(.66, .1, 10, 24), O, [0, .74, -.35], [1, 1, 1], [Math.PI / 2, 0, 0]);   // porthole rim
  const dome = new THREE.Mesh(geo.hemi, glass);
  dome.position.set(0, .72, -.35); dome.scale.setScalar(.68); hull.add(dome);
  [-1, 1].forEach(s => { // side portholes on BOTH sides: the pilot stays visible whichever way the sub moves
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.26, .07, 8, 18), O);
    rim.position.set(s * .96, .08, -.1); rim.rotation.y = Math.PI / 2; rim.castShadow = true; hull.add(rim);
    const gl = new THREE.Mesh(geo.hemi, glass);
    gl.scale.setScalar(.3); gl.position.set(s * .93, .08, -.1); gl.rotation.z = -s * Math.PI / 2; hull.add(gl);
  });
  const pilot = makeChibi({ shirt: 0x3d8bff, hat: 0xff5a5f });
  pilot.object.scale.setScalar(.4); pilot.object.position.set(0, .74, -.35); pilot.object.rotation.y = Math.PI;
  pilot.object.traverse(o => o.castShadow = false); // inside the sub: no shadow pass needed
  hull.add(pilot.object);
  return { sub, hull, prop, pilot };
}

// ---------- rising bubbles (one InstancedMesh, recycled) ----------
function buildBubbles(scene, count) {
  const mesh = new THREE.InstancedMesh(geo.sph, basic(0xdffbff, { transparent: true, opacity: .5 }), count);
  const b = Array.from({ length: count }, () => ({ x: 0, y: Math.random() * 12, z: 0, s: .04 + Math.random() * .09, v: .8 + Math.random() * 1.4 }));
  const respawn = (o, cx, cz) => { o.x = cx + (Math.random() - .5) * 40; o.z = cz + (Math.random() - .5) * 40; o.y = Math.random() * 1.5; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  return {
    mesh,
    update(dt, t, cx, cz) {
      b.forEach((o, i) => {
        o.y += o.v * dt; o.x += Math.sin(t * 2 + i) * dt * .3;
        if (o.y > 13) respawn(o, cx, cz);
        P.set(o.x, o.y, o.z); S.setScalar(o.s); M4.compose(P, Q.identity(), S); mesh.setMatrixAt(i, M4);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    respawnNear(o, cx, cz) { respawn(o, cx, cz); },
  };
}

// ---------- hazards & friends ----------
function makeJelly(color = 0xff9ad5) {
  const root = new THREE.Group();
  const bellM = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: .55, roughness: .3, side: THREE.DoubleSide });
  const bell = new THREE.Mesh(geo.hemi, bellM); bell.scale.set(.8, .65, .8); root.add(bell);
  const tents = [];
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(geo.cap, basic(light(color, .3), { transparent: true, opacity: .6 }));
    t.position.set(Math.cos(i * 1.57) * .35, -.55, Math.sin(i * 1.57) * .35);
    t.scale.set(.06, .3, .06); root.add(t); tents.push(t);
  }
  return { root, bell, tents, phase: Math.random() * TAU };
}

function makeTurtle() {
  const root = new THREE.Group();
  const G = mat(0x59c26e), D = mat(0x3f9e56);
  const add = (ge, m, p, sc, rot) => { const me = new THREE.Mesh(ge, m); me.position.set(...p); me.scale.set(...sc); if (rot) me.rotation.set(...rot); root.add(me); return me; };
  add(geo.sphHi, G, [0, 0, 0], [.9, .45, 1.1]);                            // shell
  add(geo.sph, D, [0, -.12, 0], [.85, .3, 1]);                             // belly
  const head = add(geo.sph, G, [0, .1, -1.15], [.32, .3, .32]);            // head (faces -Z)
  [-1, 1].forEach(s => {
    add(geo.sph, mat(0x1b1b2a), [s * .13, .18, -1.4], [.06, .07, .03]);    // eyes
    add(geo.sph, basic(0xffffff), [s * .11, .22, -1.44], [.02, .02, .01]);
    add(geo.sph, D, [s * .8, -.05, -.5], [.45, .1, .22], [0, 0, -s * .4]); // front flippers
    add(geo.sph, D, [s * .55, -.05, .85], [.3, .09, .2], [0, 0, -s * .3]); // back flippers
  });
  add(geo.sph, mat(0x1b1b2a), [0, .12, -1.44], [.03, .02, .02]);           // tiny nose
  return { root, head };
}

// ---------- levels (data; each adds one idea) ----------
// task 010: the reef is ~2.5× wider (play radius 50), babies hide far away in coral/caves/kelp,
// homes are spread to the far rim, so every level takes a calm player 1–2 minutes.
// baby: [color, hideX, hideZ, homeIndex]; home: [color, x, z]
const levels = [
  { par: 70, start: [0, 46],
    babies: [[0xff7aa2, -46, -10, 0], [0xff7aa2, -34, -32, 0], [0x59a7ff, 46, -10, 1], [0x59a7ff, 34, -32, 1]],
    homes: [[0xff7aa2, -40, 26], [0x59a7ff, 40, 26]], jellies: [], urchins: [], currents: [], turtle: false },
  { par: 72, start: [0, 48],
    babies: [[0xff7aa2, -44, 12, 0], [0xff7aa2, -34, -18, 0], [0xff7aa2, -38, -26, 0],
             [0x59a7ff, 34, -18, 1], [0x59a7ff, 44, 12, 1], [0x59a7ff, 36, 28, 1]],
    homes: [[0xff7aa2, -20, -42], [0x59a7ff, 20, -42]], jellies: [], urchins: [], currents: [], turtle: false },
  { par: 96, start: [0, 46], pearl: true,
    babies: [[0xff7aa2, -24, 12, 0], [0xff7aa2, -36, -2, 0], [0xff7aa2, -14, -12, 0],
             [0x59a7ff, 12, 14, 1], [0x59a7ff, 26, 2, 1], [0x59a7ff, 36, -8, 1]],
    homes: [[0xff7aa2, -6, -32], [0x59a7ff, 26, -26]],
    jellies: [[[0, 8], [0, -14]], [[-20, 16], [-10, 6]], [[18, 18], [30, 10]]],
    urchins: [[-10, -18], [12, -14], [4, 4]], currents: [], turtle: false },
  { par: 88, start: [0, 48],
    babies: [[0xff7aa2, -24, 16, 0], [0xff7aa2, -2, 20, 0], [0xff7aa2, 20, 16, 0],
             [0xffa53f, -16, 30, 1], [0xffa53f, 14, 28, 1]],
    homes: [[0xff7aa2, -20, -30], [0xffa53f, 22, -28]], jellies: [],
    urchins: [[-8, 2], [8, 4], [0, -12]],
    currents: [{ at: -2, w: 8, dx: 1, dz: 0 }], turtle: false },
  { par: 111, start: [-12, 44],
    babies: [[0xff7aa2, -24, 12, 0], [0xff7aa2, -34, -6, 0], [0xffa53f, -18, 26, 1], [0xffa53f, -38, 20, 1],
             [0xb98cff, -22, -20, 2], [0xb98cff, -36, -18, 2]],
    homes: [[0xff7aa2, 22, -26], [0xffa53f, 28, 4], [0xb98cff, 20, 22]],
    jellies: [[[14, 12], [14, -4]], [[24, 20], [34, 14]]],
    urchins: [[-16, 2], [20, -18]],
    currents: [], tunnel: { x: 8, gap: [-4, 4] }, turtle: true },
  // 6 — kelp forest maze: tall swaying kelp walls with gaps; babies hide between the stems
  { par: 72, start: [0, 48], pearl: true,
    babies: [[0xff7aa2, -26, -32, 0], [0xff7aa2, -26, 28, 0], [0xffa53f, 26, -32, 1], [0xffa53f, 26, 30, 1], [0xb98cff, 0, -40, 2], [0xb98cff, -4, 16, 2]],
    homes: [[0xff7aa2, -44, -22], [0xffa53f, 44, -22], [0xb98cff, 0, -46]],
    jellies: [], urchins: [], currents: [], turtle: false,
    kelp: [
      { axis: 'z', at: -28, from: -32, to: 32, gaps: [[-8, 0]] },
      { axis: 'z', at: 0, from: -32, to: 24, gaps: [[4, 12]] },
      { axis: 'z', at: 28, from: -32, to: 32, gaps: [[-16, -8]] },
      { axis: 'x', at: -14, from: -28, to: 28, gaps: [[8, 16]] },
      { axis: 'x', at: 14, from: -28, to: 28, gaps: [[-16, -8]] },
    ] },
  // 7 — sunken ship: babies hide inside/around the wreck; a friendly octopus waves
  { par: 84, start: [0, 46],
    babies: [[0xff7aa2, 14, -6, 0], [0xff7aa2, 20, -16, 0], [0xff7aa2, 11, -20, 0],
             [0x59a7ff, -16, 8, 1], [0x59a7ff, -28, -8, 1], [0x59a7ff, -36, 4, 1]],
    homes: [[0xff7aa2, -28, -28], [0x59a7ff, 30, 18]],
    jellies: [[[10, 14], [10, -2]]], urchins: [[-6, -16]], currents: [], turtle: false,
    ship: { x: 16, z: -12, rot: -.6 }, octopus: [-22, 16] },
  // 8 — glowing cave: darker water, emissive coral, glow-in-the-dark babies, rays at the entrance
  { par: 88, start: [0, 46], cave: true,
    babies: [[0xff7aa2, -14, 2, 0], [0xff7aa2, 12, -2, 0], [0x59a7ff, -34, 28, 1], [0x59a7ff, 34, 30, 1], [0x59a7ff, -42, 2, 1]],
    homes: [[0xff7aa2, -4, -20], [0x59a7ff, 18, -40]],
    jellies: [], urchins: [], currents: [], turtle: false },
  // 9 — big current loop: ride the circular current around the reef; crossing it is tricky
  { par: 94, start: [0, 46], pearl: true,
    babies: [[0xff7aa2, 16, 2, 0], [0xff7aa2, -12, -14, 0], [0xffa53f, -32, -18, 1], [0xffa53f, -44, 6, 1],
             [0x59a7ff, 26, 24, 2], [0x59a7ff, -16, 32, 2]],
    homes: [[0xff7aa2, -12, -40], [0xffa53f, 44, -12], [0x59a7ff, -30, 36]],
    jellies: [], urchins: [[6, 6]], currents: [], turtle: false,
    loop: { r: 24, w: 6, s: 5 } },
  // 10 — grand finale: 4 families, jellyfish, a current and the turtle; a big parade when all are home
  { par: 104, start: [0, 48], parade: true,
    babies: [[0xff7aa2, -36, 28, 0], [0xff7aa2, 36, 30, 0], [0x59a7ff, -42, -16, 1], [0x59a7ff, 42, -20, 1],
             [0xffa53f, -16, -36, 2], [0xffa53f, 18, -40, 2], [0xb98cff, -46, 6, 3], [0xb98cff, 46, 4, 3]],
    homes: [[0xff7aa2, -22, -38], [0x59a7ff, 22, -38], [0xffa53f, -40, 16], [0xb98cff, 40, 18]],
    jellies: [[[0, 12], [0, -16]], [[20, 28], [30, 16]], [[-26, 26], [-14, 32]]],
    urchins: [[10, -6], [-14, -2]],
    currents: [{ at: 4, w: 8, dx: 1, dz: 0 }], turtle: true },
];

const FISH_SPACING = 1.2, PICK_R = 2.4, HOME_R = 4.2, CRUISE_Y = 2.3;
const SPEED = 6.0;      // task 010: a gentle cruise (was 8.5 in the small world)
const TURN_RATE = 1.8;  // hard cap on how fast the sub's nose swings (rad/s)
const EDGE_R = 47;      // the sub never swims past the reef rim

startGame({
  id: 'bubble-sub', title: 'Bubble Sub', icon: '🐠', action: null, levels,
  build(api, level, index) {
    if (music) { music.stop(); music = null; }
    const { scene } = api, rng = mulberry(index * 991 + 7);
    scene.background = new THREE.Color(0x5fd3e0);
    scene.fog = new THREE.Fog(0x5fd3e0, 25, 70); // nearby keeps full color, only far distance fades to turquoise
    // bright sunny lagoon: white sky bounce, white sun — never tint the materials
    scene.traverse(o => {
      if (o.isHemisphereLight) { o.color.set(0xffffff); o.groundColor.set(0x9fd8d0); o.intensity = 1.1; }
      if (o.isDirectionalLight) { o.color.set(0xffffff); o.intensity = 1.6; o.position.set(0, 40, 5); }
    });
    if (level.cave) { // the glowing cave: duskier water, but still bright enough that the
      // yellow sub stays yellow and the corals pop (hemi ≈ level 1, emissive corals do the rest)
      scene.background = new THREE.Color(0x2a6187);
      scene.fog = new THREE.Fog(0x2a6187, 28, 72);
      scene.traverse(o => {
        if (o.isHemisphereLight) { o.intensity = .95; o.groundColor.set(0x7f97ad); } // neutral cool bounce: the yellow sub stays yellow
        if (o.isDirectionalLight) o.intensity = .95;
      });
    }

    // ----- actors -----
    const { sub, hull, prop, pilot } = makeSub(level.cave);
    sub.position.set(level.start[0], CRUISE_Y, level.start[1]);
    scene.add(sub);

    const babies = level.babies.map(([c, x, z, h]) => {
      const f = makeFish(c, 1.05); // 1.3× bigger babies with big sparkly eyes
      f.root.position.set(x, 1.1, z); f.root.rotation.y = rng() * TAU;
      f.home = h; f.state = 'hiding'; f.hide = new THREE.Vector3(x, 1.1, z);
      scene.add(f.root); return f;
    });
    const homes = level.homes.map(([c, x, z]) => {
      const home = makeHome(scene, c, x, z, rng);
      const parent = makeFish(c, 2.94); // parents are 1.4× bigger (≈2.8× the babies)
      parent.root.position.copy(home.pos); parent.root.rotation.y = Math.PI;
      scene.add(parent.root); home.parent = parent; home.acceptT = 0;
      return home;
    });
    // little bubbles rising from the glowing home rings (one instanced mesh for all homes)
    const homeBub = new THREE.InstancedMesh(geo.sph, basic(0xdffbff, { transparent: true, opacity: .6 }), homes.length * 5);
    scene.add(homeBub);
    const hbParts = homes.flatMap(h => Array.from({ length: 5 }, () => ({ h, y: .3 + Math.random() * 4, a: Math.random() * TAU, r: 1.3 + Math.random() * 1, v: .6 + Math.random() * .8, s: .05 + Math.random() * .07 })));
    const jellies = (level.jellies || []).map(([a, b]) => {
      const j = makeJelly();
      j.a = new THREE.Vector3(a[0], 2.2, a[1]); j.b = new THREE.Vector3(b[0], 2.2, b[1]); j.t = rng(); j.dir = 1;
      scene.add(j.root); return j;
    });
    // spiky sea urchins: body + instanced spikes
    const urchinPos = (level.urchins || []).map(u => new THREE.Vector3(u[0], .5, u[1]));
    if (urchinPos.length) {
      const spikes = [], cols = [];
      urchinPos.forEach(u => {
        for (let i = 0; i < 14; i++) {
          const a = rng() * TAU, e = rng() * 1.2, d = .55;
          const dir = new THREE.Vector3(Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a));
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          const M4 = new THREE.Matrix4().compose(new THREE.Vector3(u.x + dir.x * d, u.y + dir.y * d, u.z + dir.z * d), q, new THREE.Vector3(.07, .5, .07));
          spikes.push(M4);
        }
      });
      const sm = new THREE.InstancedMesh(geo.cone, mat(0x5b3a8e, { roughness: .4 }), spikes.length);
      spikes.forEach((m, i) => sm.setMatrixAt(i, m)); scene.add(sm);
      const bm = new THREE.InstancedMesh(geo.sph, mat(0x472a73, { roughness: .5 }), urchinPos.length);
      urchinPos.forEach((u, i) => { const M4 = new THREE.Matrix4().compose(u, new THREE.Quaternion(), new THREE.Vector3(.6, .55, .6)); bm.setMatrixAt(i, M4); });
      scene.add(bm);
    }

    // ----- decor -----
    const avoid = [level.start, ...babies.map(b => [b.hide.x, b.hide.z]), ...homes.map(h => [h.x, h.z])];
    const reef = buildReef(scene, rng, level, avoid);
    if (!level.kelp && !level.ship) babies.forEach(c => { // tuck each baby right next to a coral cluster, peeking out from behind it
      let best = null, bd = 1e9;
      reef.centers.forEach(cc => { const d = Math.hypot(cc[0] - c.root.position.x, cc[1] - c.root.position.z); if (d < bd) { bd = d; best = cc; } });
      if (!best) return;
      const bad = (x, z) => urchinPos.some(u => Math.hypot(u.x - x, u.z - z) < 4) // never hide next to a hazard:
        || jellies.some(j => { // … nor along a jelly's patrol line
          const dx = j.b.x - j.a.x, dz = j.b.z - j.a.z, L = dx * dx + dz * dz || 1;
          const s = Math.max(0, Math.min(1, ((x - j.a.x) * dx + (z - j.a.z) * dz) / L));
          return Math.hypot(x - j.a.x - dx * s, z - j.a.z - dz * s) < 4;
        });
      const base = Math.atan2(c.root.position.x - best[0], c.root.position.z - best[1]);
      for (const off of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI * .75, -Math.PI * .75]) {
        const a = base + off, x = best[0] + Math.sin(a) * 2, z = best[1] + Math.cos(a) * 2;
        if (!bad(x, z)) { c.hide.set(x, 1.1, z); c.root.position.copy(c.hide); break; }
      }
    });
    makeChest(scene, (rng() - .5) * 76, (rng() - .5) * 76);
    const bubbles = buildBubbles(scene, 60);
    scene.add(bubbles.mesh);

    // ----- new props (levels 6-10): kelp maze, shipwreck + octopus, glowing cave, current loop -----
    let kelp = null, kelpPos = null, octo = null, octoFx = 0, cave = null, loopVis = null;
    if (level.kelp) {
      const stalks = [];
      level.kelp.forEach(w => {
        const n = Math.max(1, Math.round((w.to - w.from) / 2.4));
        for (let i = 0; i <= n; i++) {
          const s = w.from + i * (w.to - w.from) / n;
          if (w.gaps.some(g => s > g[0] && s < g[1])) continue; // gaps are the maze paths
          stalks.push(w.axis === 'z'
            ? { x: w.at + (rng() - .5) * .8, z: s, h: 5.5 + rng() * 2.5, ph: rng() * TAU }
            : { x: s, z: w.at + (rng() - .5) * .8, h: 5.5 + rng() * 2.5, ph: rng() * TAU });
        }
      });
      kelp = addKelp(scene, stalks);
      kelpPos = stalks.map(s => [s.x, s.z]);
    }
    if (level.ship) makeShip(scene, level.ship.x, level.ship.z, level.ship.rot);
    if (level.octopus) {
      octo = makeOctopus(); octo.root.position.set(level.octopus[0], .3, level.octopus[1]); scene.add(octo.root);
    }
    if (level.cave) {
      cave = addCave(scene, 0, -4, rng, avoid, 24); // the cave grew with the reef
      babies.forEach(f => { glowify(f.root); addGlowPool(scene, f.hide.x, f.hide.z, f.color); }); // glow-in-the-dark babies
    }
    if (level.loop) loopVis = addLoopCurrent(scene, level.loop.r, level.loop.w);

    // narrow coral tunnel (level 5): dense wall of designed coral with a gap
    let tunnelReef = null;
    if (level.tunnel) {
      const { x, gap } = level.tunnel, spots = [];
      for (let z = -46; z <= 46; z += 2) {
        if (z > gap[0] && z < gap[1]) continue;
        for (let k = 0; k < 2; k++) spots.push([x + (rng() - .5) * 2.2, z + (rng() - .5) * 1.2, 1.3 + rng() * .5]);
      }
      tunnelReef = addReef(scene, spots, { rng, groundY: sandY });
    }

    // currents: bubble streams + flat floor arrows showing which way they push
    let curBub = null; const curParts = [];
    if (level.currents?.length) {
      curBub = new THREE.InstancedMesh(geo.sph, basic(0xe8fcff, { transparent: true, opacity: .7 }), 50);
      scene.add(curBub);
      for (let i = 0; i < 50; i++) curParts.push({ t: Math.random(), lane: Math.random() * 2 - 1 });
      const arrows = [];
      level.currents.forEach(c => {
        const rot = c.dx ? (c.dx > 0 ? -Math.PI / 2 : Math.PI / 2) : (c.dz > 0 ? Math.PI : 0);
        for (let i = -46; i <= 46; i += 6) for (let k = -1; k <= 1; k += 2) {
          if (c.dx) arrows.push({ p: [i, .15, c.at + k * c.w * .3], r: [-Math.PI / 2, 0, rot] });
          else arrows.push({ p: [c.at + k * c.w * .3, .15, i], r: [-Math.PI / 2, 0, rot] });
        }
      });
      instances(scene, geo.cone, basic(0xffffff, { transparent: true, opacity: .35, depthWrite: false }), arrows.map(a => ({ ...a, s: [.5, 1.2, .5] })));
    }
    const pushCurrent = (c, p) => {
      const along = c.dx ? p.x : p.z, across = c.dx ? p.z - c.at : p.x - c.at;
      if (Math.abs(across) < c.w / 2 && Math.abs(along) < 46) return true;
      return false;
    };

    // ----- friendly turtle (easter egg: follow it for a ride) -----
    let turtle = null;
    if (level.turtle) {
      turtle = makeTurtle(); turtle.ang = 0; turtle.follow = 0; turtle.ride = 0; turtle.spd = .3;
      scene.add(turtle.root);
    }

    // ----- task 009: a whale sings far away once per level; its shadow glides past -----
    const whale = makeWhale(scene);
    whale.state = 0; whale.at = 5 + rng() * 14; whale.a = rng() * TAU; whale.wdir = rng() < .5 ? 1 : -1; whale.from = 0;

    // ----- task 009: hidden pearl clam (levels 3, 6, 9): find a quiet spot off the routes -----
    let clam = null, gotPearl = false;
    if (level.pearl) {
      const bad = [level.start, ...babies.map(b => [b.hide.x, b.hide.z]), ...homes.map(h => [h.x, h.z]),
        ...urchinPos.map(u => [u.x, u.z])];
      jellies.forEach(j => { bad.push([j.a.x, j.a.z], [j.b.x, j.b.z]); });
      if (kelpPos) kelpPos.forEach(k => bad.push(k));
      let x = 0, z = 0, ok = false;
      for (let k = 0; k < 80; k++) {
        const a = rng() * TAU, r = 8 + rng() * 34;
        x = Math.cos(a) * r; z = Math.sin(a) * r;
        if (level.loop && Math.abs(Math.hypot(x, z) - level.loop.r) < level.loop.w / 2 + 2.5) continue;
        if (level.tunnel && Math.abs(x - level.tunnel.x) < 4.5) continue;
        if (bad.every(b => Math.hypot(b[0] - x, b[1] - z) > 4.5)) { ok = true; break; }
      }
      if (ok) clam = makeClam(scene, x, z, rng() * TAU);
    }

    // ----- task 009: perfect save → all families parade around the sub on the menu -----
    const parade = hasAllThree(levels.length) ? makeParade(scene, [0xff7aa2, 0x59a7ff, 0xffa53f, 0xb98cff]) : null;

    // ----- task 009: tapping the sub — the pilot waves, a happy barrel roll, a ring of bubbles -----
    let rollT = 0;
    api.onTap(ray => {
      if (!ray.intersectObject(hull, true).length) return;
      pilot.wave(); rollT = 1.1; api.sfx('boing'); music?.note();
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, hull.rotation.y, 0));
      const pos = sub.position.clone().addScaledVector(dir, 2.4);
      const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const upv = new THREE.Vector3().crossVectors(side, dir).normalize();
      const m = new THREE.InstancedMesh(geo.sph, basic(0xdffbff, { transparent: true, opacity: .7 }), 14);
      effects.push({ mesh: m, life: 1, ring: { pos, side, upv, angs: Array.from({ length: 14 }, (_, i) => i / 14 * TAU) } });
      scene.add(m);
    });

    // ----- state -----
    const line = [];               // fish following the sub, head first
    let heading = 0, t = 0, deliverT = 0, won = false, hudLast = '', perfect = true, prevLineLen = 0, waveT = 2, winT = -1;
    let paradeT = -1, paradeFx = 0, paradeNote = 0;
    const effects = [];            // golden rings etc.
    const trail = Array.from({ length: 22 }, () => ({ life: 0, p: new THREE.Vector3() }));
    let trailI = 0, trailT = 0;
    const trailMesh = new THREE.InstancedMesh(geo.sph, basic(0xdffbff, { transparent: true, opacity: .65 }), trail.length);
    scene.add(trailMesh);

    const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
    const vel = new THREE.Vector3(); // eased joystick velocity (task 010: gentle acceleration)
    const homeOf = f => homes[f.home];
    const scare = () => { // bump: if we got hurt, the LAST fish in line panics and swims home to hide
      if (!api.hit()) return;
      perfect = false;
      if (line.length) { const last = line.pop(); last.state = 'flee'; api.sfx('whoosh'); }
    };

    function deliver(home, fish) {
      const i = line.indexOf(fish); if (i >= 0) line.splice(i, 1);
      fish.state = 'delivering'; fish.from = fish.root.position.clone(); fish.to = home; fish.k = 0;
      fish.orbit = babies.filter(b => b.state === 'home').length * 1.1;
      api.sfx('pick');
    }

    // ---------- per-frame ----------
    function update(dt, input) {
      t += dt;
      reef.update(t, dt);
      if (kelp) kelp.update(t);
      if (cave) cave.update(dt);
      if (loopVis) loopVis.update(dt, t);
      if (octo) { // the friendly octopus waves and blows bubbles when the sub swims by
        const near = dist2(octo.root.position, sub.position) < 7;
        octo.update(dt, t, near);
        octoFx -= dt;
        if (near && octoFx <= 0) { octoFx = 1.6; api.burst(tmp.set(octo.root.position.x, 2.2, octo.root.position.z), 0xdffbff, 6); }
      }
      if (tunnelReef) tunnelReef.update(dt);
      pilot.update(dt, 0);
      if (!music && api.playing && api.audio) music = startMusic(api.audio, { mood: 'dreamy' });
      // the pilot waves at any fish swimming close by
      waveT -= dt;
      if (waveT <= 0) {
        if (line.some(f => f.root.position.distanceToSquared(sub.position) < 49)) { pilot.wave(); waveT = 3.5; }
        else waveT = 1;
      }

      // --- sub movement (joystick X/Z, gentle auto-height + bobbing) ---
      let riding = false;
      if (turtle && turtle.ride > 0) { riding = true; vel.set(0, 0, 0); }
      if (!riding) {
        // ease the velocity toward the joystick target (dt*3): gentle acceleration, no twitchy snapping
        const kv = Math.min(1, dt * 3);
        vel.x += (input.x * SPEED - vel.x) * kv;
        vel.z += (-input.y * SPEED - vel.z) * kv;
        sub.position.x += vel.x * dt;
        sub.position.z += vel.z * dt;
        if (level.currents) level.currents.forEach(c => { if (pushCurrent(c, sub.position)) { sub.position.x += c.dx * 6 * dt; sub.position.z += c.dz * 6 * dt; } });
        if (level.loop) { // the big circular current: ride it around the reef (crossing it gets you pushed off course)
          const L = level.loop, lx = sub.position.x, lz = sub.position.z, lr = Math.hypot(lx, lz) || 1;
          if (Math.abs(lr - L.r) < L.w / 2) { sub.position.x += -lz / lr * L.s * dt; sub.position.z += lx / lr * L.s * dt; }
        }
        const r = Math.hypot(sub.position.x, sub.position.z);
        if (r > EDGE_R) { sub.position.x *= EDGE_R / r; sub.position.z *= EDGE_R / r; }
      }
      sub.position.y = CRUISE_Y + Math.sin(t * 1.7) * .18;
      const mv = Math.hypot(input.x, input.y);
      if (mv > .15) { // smoothed steering, capped at TURN_RATE rad/s so the nose never snaps
        let d = (Math.atan2(-input.x, input.y) - heading) % TAU;
        if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
        heading += THREE.MathUtils.clamp(d * Math.min(1, dt * 6), -TURN_RATE * dt, TURN_RATE * dt);
      }
      hull.rotation.y = lerpA(hull.rotation.y, heading, Math.min(1, dt * 5)); // model nose points to -Z
      hull.rotation.z += (-input.x * .22 - hull.rotation.z) * Math.min(1, dt * 5);
      hull.rotation.x += (input.y * .1 - hull.rotation.x) * Math.min(1, dt * 5);
      if (rollT > 0) { // task 009: happy barrel roll after a tap
        rollT -= dt;
        const k = 1 - Math.max(0, rollT) / 1.1;
        hull.rotation.z += k * k * (3 - 2 * k) * TAU;
      }
      prop.rotation.z += dt * (10 + mv * 20);

      // --- turtle: swims by in a slow circle; follow it to earn a ride ---
      if (turtle) {
        const T = turtle;
        T.spd += ((T.ride > 0 ? .6 : .3) - T.spd) * dt;
        T.ang += T.spd * dt;
        T.root.position.set(Math.sin(T.ang) * 20, 2.4 + Math.sin(t * 1.3) * .2, Math.cos(T.ang) * 20 + 4);
        T.root.rotation.y = T.ang - Math.PI / 2; T.head.rotation.y = Math.sin(t) * .3; // nose along the path
        const d = dist2(T.root.position, sub.position);
        if (T.ride > 0) {
          T.ride -= dt;
          sub.position.x += (T.root.position.x - Math.cos(T.ang) * 1.8 - sub.position.x) * dt * 4;
          sub.position.z += (T.root.position.z + Math.sin(T.ang) * 1.8 - sub.position.z) * dt * 4;
          sub.position.y += (3.2 - sub.position.y) * dt * 4;
          if (T.ride <= 0) { api.burst(sub.position, 0x7fe3a0, 14); api.melody([392, 523]); }
        } else if (d < 5) {
          T.follow += dt;
          if (T.follow >= 5) { T.ride = 4.5; T.follow = 0; api.burst(sub.position, [0x7fe3a0, 0xffd23f], 20); api.melody([523, 659, 784]); api.sfx('boing'); }
        } else T.follow = Math.max(0, T.follow - dt * 2);
      }

      // --- hazards ---
      jellies.forEach(j => {
        j.t += dt * .12 * j.dir; if (j.t > 1 || j.t < 0) { j.dir *= -1; j.t = THREE.MathUtils.clamp(j.t, 0, 1); }
        j.root.position.lerpVectors(j.a, j.b, j.t);
        j.root.position.y = 2.2 + Math.sin(t * 1.5 + j.phase) * .4;
        const pulse = 1 + Math.sin(t * 2.2 + j.phase) * .12;
        j.bell.scale.set(.8 * pulse, .65 / pulse, .8 * pulse);
        j.tents.forEach((tn, i) => tn.rotation.x = Math.sin(t * 2 + i) * .25);
        if (dist2(j.root.position, sub.position) < 1.7) scare();
      });
      urchinPos.forEach(u => { if (dist2(u, sub.position) < 1.4) scare(); });

      // --- task 009: the whale — one soft "whooo" and a big shadow gliding far overhead ---
      if (whale.state === 0 && t > whale.at) { whale.state = 1; whale.from = whale.a; whale.g.visible = true; whaleSong(api.audio); }
      if (whale.state === 1) {
        whale.a += whale.wdir * .11 * dt;
        whale.g.position.set(Math.cos(whale.a) * 48, 10 + Math.sin(t * .5) * .8, Math.sin(whale.a) * 48);
        const wdx = -Math.sin(whale.a) * whale.wdir, wdz = Math.cos(whale.a) * whale.wdir;
        whale.g.rotation.y = Math.atan2(-wdx, -wdz);
        whale.g.rotation.z = Math.sin(t * .8) * .06;
        whale.tail.rotation.z = Math.sin(t * 1.6) * .3;
        if (Math.abs(whale.a - whale.from) > 2) { whale.state = 2; whale.g.visible = false; }
      }

      // --- task 009: the hidden pearl clam — swim into it while it's open ---
      if (clam) {
        const open = (Math.sin(t * .55 + clam.ph) + 1) / 2;
        clam.pivot.rotation.x = -open;
        clam.pearl.visible = !gotPearl && open > .3;
        if (!gotPearl && open > .55 && dist2(clam, sub.position) < 2.6) {
          gotPearl = true; hudLast = '';
          api.burst(tmp.set(clam.x, clam.group.position.y + 1, clam.z), [0xffd23f, 0xfff6c0, 0xffffff], 22);
          api.burst(sub.position, 0xffd23f, 10);
          api.melody([1047, 1319, 1568]); api.sfx('star'); music?.note();
          trailMesh.material = basic(0xffd97a, { transparent: true, opacity: .8 }); // golden bubble trail for the rest of the level
        }
      }

      // --- the line follows the sub, each behind the one ahead ---
      const tailPt = tmp.set(sub.position.x, sub.position.y - .2, sub.position.z);
      line.forEach((f, i) => {
        const ahead = i ? line[i - 1].root.position : tailPt;
        const p = f.root.position;
        const dx = ahead.x - p.x, dz = ahead.z - p.z, d = Math.hypot(dx, dz);
        if (d > FISH_SPACING) {
          const step = Math.min(d - FISH_SPACING, SPEED * 1.25 * dt);
          p.x += dx / d * step; p.z += dz / d * step;
          f.dir = Math.atan2(dx, dz);
        }
        p.y = ahead.y - .15 + Math.sin(t * 3 + f.phase) * .1;
        f.root.rotation.y = lerpA(f.root.rotation.y, f.dir ?? f.root.rotation.y, Math.min(1, dt * 6));
        f.tail.rotation.y = Math.sin(t * 9 + f.phase) * .55;
        f.g.rotation.z = Math.sin(t * 4 + f.phase) * .08;
      });

      // --- pickups ---
      babies.forEach(f => {
        if (f.state !== 'hiding') return;
        f.root.position.y = f.hide.y + Math.max(0, Math.sin(t * 1.2 + f.phase)) * .25; // peeking out
        f.root.rotation.y += Math.sin(t * .7 + f.phase) * dt * .4;
        if (dist2(f.root.position, sub.position) < PICK_R) {
          if (!line.length) perfect = true; // a fresh line can still be PERFECT
          f.state = 'following'; line.push(f);
          api.burst(f.root.position, [f.color, 0xffffff], 12); api.sfx('pop'); music?.note();
        }
      });

      // --- deliveries at a parent's home ---
      homes.forEach(h => {
        const near = dist2(h.pos, sub.position) < HOME_R;
        h.ring.scale.setScalar(1 + Math.sin(t * 3) * .06);
        h.glow.scale.setScalar(1 + Math.sin(t * 2 + h.x) * .12);
        h.glow.material.opacity = .32 + Math.sin(t * 2 + h.x) * .1;
        if (h.heartT > 0) { // little heart pops above the parent, floats up and fades
          h.heartT -= dt;
          const k = 1 - Math.max(0, h.heartT) / 1.4, pop = Math.min(1, k * 5);
          h.heart.visible = true;
          h.heart.scale.setScalar(pop * (1 + Math.sin(k * 10) * .1) * 1.7);
          h.heart.position.y = h.pos.y + 1.7 + k * 1.1;
          h.heart.lookAt(api.camera.position);
          h.heart.children[0].material.opacity = k > .7 ? (1 - k) / .3 : 1;
          if (h.heartT <= 0) h.heart.visible = false;
        }
        h.parent.root.position.y = h.pos.y + Math.sin(t * 2 + h.x) * .15;
        if (!(h.parent.cheerT > 0)) h.parent.root.lookAt(sub.position.x, h.parent.root.position.y, sub.position.z);
        h.parent.tail.rotation.y = Math.sin(t * 5) * .3;
        if (!near) { h.acceptT = 0; return; }
        // parents prefer their own color; after a few seconds of waiting they accept any
        const mine = line.find(f => f.color === h.color);
        const any = line.find(f => f.state === 'following');
        h.acceptT += dt;
        const target = mine || (h.acceptT > 4 ? any : null);
        deliverT -= dt;
        if (target && deliverT <= 0) { deliver(h, target); deliverT = .55; h.acceptT = 0; }
      });

      // bubbles rising out of the glowing home rings
      {
        const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
        hbParts.forEach((b, i) => {
          b.y += b.v * dt; if (b.y > 4.5) b.y = .3;
          P.set(b.h.x + Math.cos(b.a + t) * b.r, b.y, b.h.z + Math.sin(b.a + t) * b.r);
          S.setScalar(b.s); M4.compose(P, Q.identity(), S); homeBub.setMatrixAt(i, M4);
        });
        homeBub.instanceMatrix.needsUpdate = true;
      }

      // --- fish in flight to home / orbiting the reef as happy family ---
      babies.forEach(f => {
        if (f.state === 'delivering') {
          f.k = Math.min(1, f.k + dt * 1.8);
          const h = f.to;
          f.root.position.lerpVectors(f.from, h.pos, f.k);
          f.root.position.y += Math.sin(f.k * Math.PI) * 1.2;
          if (f.k >= 1) {
            f.state = 'home'; api.burst(h.pos, [f.color, 0xff8fa8, 0xffffff], 14);
            api.melody([523 + babies.filter(b => b.state === 'home').length * 90]);
            h.parent.cheerT = 1; h.heartT = 1.4;
          }
        } else if (f.state === 'home') {
          const h = f.to;
          f.orbit += dt * .9;
          f.root.position.set(h.x + Math.sin(f.orbit) * (2 + f.orbit % 3 * .01), h.pos.y + Math.sin(t * 2 + f.orbit) * .3, h.z + Math.cos(f.orbit) * 2);
          f.root.rotation.y = f.orbit + Math.PI / 2;
          f.tail.rotation.y = Math.sin(t * 8) * .5;
        } else if (f.state === 'flee') {
          const p = f.root.position, dx = f.hide.x - p.x, dz = f.hide.z - p.z, d = Math.hypot(dx, dz);
          if (d > .3) { p.x += dx / d * 7 * dt; p.z += dz / d * 7 * dt; f.dir = Math.atan2(dx, dz); f.root.rotation.y = lerpA(f.root.rotation.y, f.dir, dt * 8); }
          else { f.state = 'hiding'; f.root.position.y = f.hide.y; }
          p.y = 1.6 + Math.sin(t * 6) * .1;
          f.tail.rotation.y = Math.sin(t * 16) * .7;
        }
      });
      homes.forEach(h => {
        if (h.parent.cheerT > 0) { h.parent.cheerT -= dt; h.parent.root.rotation.y += dt * 10; if (h.parent.cheerT <= 0) api.sfx('star'); }
      });

      // --- a whole line that arrived without losing a fish = PERFECT: golden rings + sparkle ---
      if (prevLineLen && !line.length && !perfect) {
        homes.forEach(h => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, .12, 8, 24), basic(0xffd23f, { transparent: true, opacity: 1 }));
          ring.rotation.x = -Math.PI / 2; ring.position.set(h.x, .6, h.z); scene.add(ring);
          effects.push({ mesh: ring, life: 1.5 });
          api.burst(tmp.set(h.x, 2, h.z), [0xffd23f, 0xfff6c0], 16);
        });
        api.melody([784, 988, 1319]);
      }
      prevLineLen = line.length;

      // --- win: every baby home (level 10: a grand parade first) ---
      const left = babies.filter(b => b.state !== 'home').length;
      const hudStr = '🐟'.repeat(left) + (gotPearl ? ' ⚪' : '');
      if (hudStr !== hudLast) { hudLast = hudStr; api.setHud(hudStr); }
      if (!won && left === 0) {
        won = true;
        api.burst(sub.position, [0xffd23f, 0xff7aa2, 0x59a7ff, 0x6fd66f], 30);
        if (level.parade) { paradeT = 5; paradeFx = 0; api.melody([523, 659, 784, 1047]); }
        else winT = .7; // game-time delay: lets the confetti burst play
      }
      if (winT > 0) { winT -= dt; if (winT <= 0) api.win(); }
      if (paradeT > 0) { // every family swims in one big circle, bubbles + confetti everywhere, the pilot waves
        paradeT -= dt; paradeFx -= dt;
        let i = 0;
        babies.forEach(f => {
          if (f.state !== 'home') return; i++;
          const a = t * 1.1 + i * (TAU / babies.length), R2 = 4.5 + (i % 4) * .9;
          tmp2.set(Math.sin(a) * R2, 3 + Math.sin(t * 2 + i) * .4, Math.cos(a) * R2);
          f.root.position.lerp(tmp2, Math.min(1, dt * 2.5));
          f.root.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a));
          f.tail.rotation.y = Math.sin(t * 10) * .6;
        });
        sub.position.x += (0 - sub.position.x) * dt * 1.5;
        sub.position.z += (20 - sub.position.z) * dt * 1.5;
        if (paradeFx <= 0) {
          paradeFx = .5;
          api.burst(tmp.set((Math.random() - .5) * 12, 3 + Math.random() * 4, (Math.random() - .5) * 12), [0xffd23f, 0xff7aa2, 0x59a7ff], 12);
          pilot.wave(); api.melody([[523, 659, 784, 880, 1047][paradeNote++ % 5]]);
        }
        if (paradeT <= 0) api.win();
      }

      // --- bubbles: ambient + sub trail + current streams ---
      bubbles.update(dt, t, sub.position.x, sub.position.z);
      trailT -= dt;
      if (trailT <= 0) {
        trailT = .12;
        const b = trail[trailI = (trailI + 1) % trail.length];
        b.life = 1; b.p.set(sub.position.x + (Math.random() - .5) * .4, sub.position.y + .6, sub.position.z + 1.6);
      }
      const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
      trail.forEach((b, i) => {
        b.life -= dt * .8; b.p.y += dt * 1.6; b.p.z += dt * .5;
        S.setScalar(Math.max(0, b.life) * .12); M4.compose(b.p, Q, S); trailMesh.setMatrixAt(i, M4);
      });
      trailMesh.instanceMatrix.needsUpdate = true;
      if (curBub) {
        const c = level.currents[0];
        curParts.forEach((p, i) => {
          p.t += dt * .25; if (p.t > 1) { p.t = 0; p.lane = Math.random() * 2 - 1; }
          if (c.dx) { p.p = [-46 + p.t * 92, 1 + Math.sin(t * 3 + i) * .2, c.at + p.lane * c.w * .4]; }
          else { p.p = [c.at + p.lane * c.w * .4, 1 + Math.sin(t * 3 + i) * .2, -46 + p.t * 92]; }
          S.setScalar(.09 + (i % 3) * .03); M4.compose(tmp2.set(...p.p), Q, S); curBub.setMatrixAt(i, M4);
        });
        curBub.instanceMatrix.needsUpdate = true;
      }

      // --- golden PERFECT ring when a whole line got home without losing a fish (and bubble rings from taps) ---
      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i]; e.life -= dt;
        if (e.ring) { // a ring of bubbles expanding out of the sub's nose, then fading
          const k = 1 - Math.max(0, e.life), R = .4 + k * 3, s = Math.max(0, e.life);
          e.ring.angs.forEach((a, j) => {
            tmp.copy(e.ring.pos).addScaledVector(e.ring.side, Math.cos(a) * R).addScaledVector(e.ring.upv, Math.sin(a) * R);
            tmp.y += k * 1.2;
            S.setScalar(.11 * s); M4.compose(tmp, Q.identity(), S); e.mesh.setMatrixAt(j, M4);
          });
          e.mesh.instanceMatrix.needsUpdate = true;
        } else {
          e.mesh.scale.setScalar(1 + (1 - e.life) * 2); e.mesh.material.opacity = Math.max(0, e.life);
        }
        if (e.life <= 0) { scene.remove(e.mesh); effects.splice(i, 1); }
      }

      // --- task 009: on the menu with every level 3-starred, all families parade around the sub ---
      if (parade) {
        if (api.playing) parade.visible = false;
        else {
          parade.visible = true;
          parade.update(t, sub.position);
          waveT -= dt;
          if (waveT <= 0) { waveT = 2.5; pilot.wave(); }
        }
      }

      api.follow(sub, new THREE.Vector3(0, 7, 10), .07); // higher and a bit further: see the whole reef
    }

    // ---------- autoplay: grab the nearest baby, deliver when the line is worth it ----------
    function autoplay() {
      let tx = sub.position.x, tz = sub.position.z;
      const hiding = babies.filter(b => b.state === 'hiding');
      const deliverNow = line.length >= 2 || (line.length && hiding.length === 0);
      if (line.length && (deliverNow || hiding.length === 0)) {
        // nearest parent that has one of our colors in the line, else the nearest parent
        let best = null, bestScore = 1e9;
        homes.forEach(h => {
          const has = line.some(f => f.color === h.color);
          const d = dist2(h.pos, sub.position) + (has ? 0 : 1000);
          if (d < bestScore) { bestScore = d; best = h; }
        });
        if (best) { tx = best.x; tz = best.z; }
      } else if (hiding.length) {
        let best = null, bd = 1e9;
        hiding.forEach(f => { const d = dist2(f.root.position, sub.position); if (d < bd) { bd = d; best = f; } });
        if (best) { tx = best.root.position.x; tz = best.root.position.z; }
      }
      // slide-around hazard avoidance: deflect sideways past hazards instead of stopping
      let ax = 0, az = 0;
      const tdx = tx - sub.position.x, tdz = tz - sub.position.z, tl = Math.hypot(tdx, tdz) || 1;
      const ndx = tdx / tl, ndz = tdz / tl;
      const avoid = (hx, hz, R, w) => {
        const rx = hx - sub.position.x, rz = hz - sub.position.z;
        const proj = THREE.MathUtils.clamp(rx * ndx + rz * ndz, 0, tl);
        const cx = sub.position.x + ndx * proj - hx, cz = sub.position.z + ndz * proj - hz;
        let sx = -ndz, sz = ndx;
        if (sx * cx + sz * cz < 0) { sx = -sx; sz = -sz; } // deflect to the side away from the hazard
        const dp = Math.hypot(cx, cz);
        if (dp < R) { const k = (R - dp) / R * w; ax += sx * k; az += sz * k; }
        const d = Math.hypot(rx, rz) || 1;
        if (d < 3.5) { const k = (3.5 - d) / 3.5 * 3; ax -= rx / d * k; az -= rz / d * k; } // very close: push straight away
      };
      jellies.forEach(j => avoid(j.root.position.x, j.root.position.z, 6, 3));
      urchinPos.forEach(u => avoid(u.x, u.z, 5, 3));
      if (kelpPos) kelpPos.forEach(kp => avoid(kp[0], kp[1], 2.4, 1.5)); // weave through the kelp maze
      const dx = tx - sub.position.x + ax, dz = tz - sub.position.z + az, l = Math.hypot(dx, dz) || 1;
      if (l < .5) return { x: 0, y: 0, action: false };
      return { x: dx / l, y: -dz / l, action: false };
    }

    return { update, autoplay };
  },
});
if (typeof window !== 'undefined') window.__bubble = true;
