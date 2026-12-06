import { startGame, THREE } from '../../shared/engine.js';
import { makeChibi } from '../../shared/toys.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';

// ================= Step Builder =================
// Side view: a cute builder kid on a floating island. You drop toy-brick pieces
// (Tetris-style, straight down) to build a staircase; the kid climbs it by itself
// (max 1 row up per column, can't cross gaps). Fewer pieces = more stars.

import { COLS, H, colX, rowY, CANDY, BRICK_COLORS, SHAPES, ROTS, shapeW, SHAPE_COLOR, levels, PASTELS, PENTA } from './data.js';
import { makeFlag, addStars, addSmileMoon } from './decor.js';
import { startMusic } from '../../shared/music.js';

// ---------------- soft audio helpers (it's a zen game: everything quiet, sine only) ----------------
let music = null;                                            // one shared music instance; stopped on every level rebuild
const musicMoodFor = i => (i <= 4 || i === 9 || i === 11) ? 'dreamy' : 'calm';   // dreamy 1-5, 10, 12 · calm 6-9, 11
// one soft sine tone (optionally gliding f0 -> f1). No square/sawtooth — ever.
function soft(ac, { f0, f1 = 0, t = .08, v = .05, when = 0 }) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + when;
  o.type = 'sine'; o.frequency.setValueAtTime(f0, s);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, s + t);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .012);
  g.gain.exponentialRampToValueAtTime(.001, s + t + .06);
  o.connect(g).connect(ac.destination); o.start(s); o.stop(s + t + .1);
}
const tock = ac => soft(ac, { f0: 180, t: .06, v: .09 });               // brick lands: soft low "tock"
const giggle = ac => [880, 1050, 920, 1180].forEach((f, i) => soft(ac, { f0: f, f1: f * 1.25, t: .05, v: .026, when: i * .065 })); // tap-the-kid giggle
const softBoing = ac => soft(ac, { f0: 400, f1: 700, t: .12, v: .08 }); // the kid's tiny hop
function riseNotes() {   // new height reached: a little two-note rise, in harmony with the music
  const m = music;
  if (!m) return;
  m.note(.9); setTimeout(() => m.note(.9), 170);
}
function winArpeggio(ac) {   // soft five-note celebration bell — then the music carries on
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
    soft(ac, { f0: f, t: .35, v: .05, when: i * .14 });
    soft(ac, { f0: f * 2, t: .18, v: .012, when: i * .14 });   // barely-there shimmer
  });
}


// ---------------- shared geometry & materials ----------------
const sphGeo = new THREE.SphereGeometry(1, 14, 10);
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const brickGeo = new RoundedBoxGeometry(.98, .58, .98, 3, .08);
const studGeo = new THREE.CylinderGeometry(.27, .27, .14, 14);
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .35, metalness: 0, ...extra });
const brickMat = mat(0xffffff);                       // instanced bricks use instanceColor
console.log("BUILD-VERSION", 8);

// keyboard Space/Enter places the piece (the big action button is hidden — tap-to-place on touch)
let activePlace = null;
window.addEventListener('keydown', e => {
  if ((e.code === 'Space' || e.code === 'Enter') && activePlace && !e.repeat) { e.preventDefault(); activePlace(); }
});
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .35, roughness: .9 });
const rockMat = mat(0xa9744f, { roughness: .8 });
const grassMat = mat(0x7bd36a, { roughness: .7 });   // lighter candy-grass top
const leafMat = mat(0x4db84d, { roughness: .6 });
const trunkMat = mat(0x8a5a2b, { roughness: .8 });

// heart-shaped leaf for the vines (small, flat, faces +Z)
const heartGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(.25, .25);
  s.bezierCurveTo(.25, .25, .2, 0, 0, 0);
  s.bezierCurveTo(-.3, 0, -.3, .35, -.3, .35);
  s.bezierCurveTo(-.3, .55, -.1, .77, .25, .95);
  s.bezierCurveTo(.6, .77, .8, .55, .8, .35);
  s.bezierCurveTo(.8, .35, .8, 0, .5, 0);
  s.bezierCurveTo(.35, 0, .25, .25, .25, .25);
  const g = new THREE.ShapeGeometry(s, 8);
  g.translate(-.25, -.45, 0); g.scale(.16, .16, .16);
  return g;
})();

// instanced scenery (keeps draw calls tiny)
class Instances {
  constructor(geo, material, max, { shadow = false } = {}) {
    this.mesh = new THREE.InstancedMesh(geo, material, max);
    this.mesh.count = 0; this.mesh.castShadow = shadow; this.mesh.frustumCulled = false;
    this.max = max; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion();
    this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  add(x, y, z, sx, sy = sx, sz = sx, ry = 0, color = null) {
    if (this.mesh.count >= this.max) return this.mesh.count;
    const i = this.mesh.count++;
    this.e.set(0, ry, 0); this.q.setFromEuler(this.e);
    this.p.set(x, y, z); this.s.set(sx, sy, sz);
    this.m.compose(this.p, this.q, this.s);
    this.mesh.setMatrixAt(i, this.m);
    if (color !== null) this.mesh.setColorAt(i, new THREE.Color(color));
    return i;
  }
  done(parent) { this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; parent.add(this.mesh); return this.mesh; }
}

// little tree: trunk + puffy sphere cluster
function tree(inst, x, y, z, s = 1) {
  inst.trunk.add(x, y + .3 * s, z, .09 * s, .6 * s, .09 * s);
  const puffs = [[0, .75, 0, .34], [.22, .6, .1, .24], [-.2, .62, -.08, .22], [0, .95, .05, .22], [.1, .7, -.2, .2]];
  for (const [px, py, pz, r] of puffs) inst.leaf.add(x + px * s, y + py * s, z + pz * s, r * s);
}

// fluffy cloud puff cluster
function cloudPuffs(inst, x, y, z, s, rec = null) {
  const puffs = [[0, 0, 0, 1], [.9, -.1, .2, .72], [-.9, -.12, -.1, .68], [.4, .35, -.3, .55], [-.45, .3, .3, .5], [1.5, -.25, 0, .45], [-1.5, -.2, .1, .42]];
  for (const [px, py, pz, r] of puffs) {
    if (rec) rec.push({ i: inst.add(x + px * s, y + py * s, z + pz * s, r * s), x: x + px * s, y: y + py * s, z: z + pz * s, s: r * s });
    else inst.add(x + px * s, y + py * s, z + pz * s, r * s);
  }
}

// rocky sphere underside for islands
function rocksUnder(inst, x1, x2, yTop, depth = 1) {
  const w = x2 - x1;
  for (const [fw, dy, fr] of [[.85, .8, .9], [.55, 1.3, .75], [.3, 1.8, .55], [.12, 2.2, .4]]) {
    const n = Math.max(2, Math.round(w * fw * 2));
    for (let i = 0; i < n; i++) {
      inst.rock.add(x1 + .3 + (n === 1 ? .5 : i / (n - 1)) * (w - .6), yTop - dy * depth - Math.random() * .25, (Math.random() - .5) * .7, fr * (.7 + Math.random() * .5) * depth);
    }
  }
}

// ================= main build =================
function build(api, level, index) {
  const { scene } = api;
  if (music) { music.stop(); music = null; }   // one music instance at a time
  scene.background = new THREE.Color(level.night ? 0x171f4a : level.dusk ? 0xffa98c : level.sunset ? 0xffb06e : 0x8fcfff);

  // ---- grid state ----
  const top = new Array(COLS).fill(-1);          // highest occupied row per column
  const goalStand = 1 + level.goalUp;
  const goalCols = [level.goal[0], level.goal[1]];
  const dir = goalCols[0] > level.kid ? 1 : -1;  // build direction
  let used = 0;

  // terrain: start island (grass cells at row 0) + goal island
  for (let c = level.start[0]; c <= level.start[1]; c++) top[c] = 0;
  for (let c = goalCols[0]; c <= goalCols[1]; c++) top[c] = goalStand - 1;
  const standOf = c => top[c] + 1;               // feet row; empty column = 0 (soft floor)

  // ---- instanced scenery ----
  const inst = {
    cloud: new Instances(sphGeo, cloudMat, 700),
    rock: new Instances(sphGeo, rockMat, 450),
    grass: new Instances(boxGeo, grassMat, 40),
    leaf: new Instances(sphGeo, leafMat, 220),
    trunk: new Instances(new THREE.CylinderGeometry(1, 1.2, 1, 8), trunkMat, 45),
    house: new Instances(boxGeo, mat(0xffffff, { roughness: .6 }), 10),
    roof: new Instances(new THREE.ConeGeometry(1, 1, 4), mat(0xffffff, { roughness: .6 }), 10),
    vine: new Instances(heartGeo, leafMat, 150),   // heart leaves, grow slowly on old bricks
    flower: new Instances(sphGeo, mat(0xffffff), 40),
  };
  // big soft cloud sea below + puffs around (spans the whole 22-column sky)
  for (let i = 0; i < 20; i++) cloudPuffs(inst.cloud, -22 + i * 2.3 + Math.random(), -3.5 - Math.random() * 2, -4 - Math.random() * 8, 1.4 + Math.random() * 1.4);
  // background clouds drift gently across the sky (animated in driftClouds())
  const bgPuffs = [], bgClusters = [];
  for (let i = 0; i < 8; i++) {
    const before = bgPuffs.length;
    cloudPuffs(inst.cloud, -14 + Math.random() * 28, 2 + Math.random() * 14, -10 - Math.random() * 10, .8 + Math.random() * 1.2, bgPuffs);
    bgClusters.push({ x0: bgPuffs[before].x });
  }
  const DRIFT_LO = -24, DRIFT_SPAN = 48;
  function driftClouds(t) {
    for (let k = 0; k < bgPuffs.length; k++) {
      const p = bgPuffs[k], cl = bgClusters[Math.floor(k / 7)];
      const cx = ((cl.x0 - DRIFT_LO + t * .55) % DRIFT_SPAN + DRIFT_SPAN) % DRIFT_SPAN + DRIFT_LO;
      _p.set(cx + (p.x - cl.x0), p.y, p.z); _s.setScalar(p.s);
      inst.cloud.mesh.setMatrixAt(k + bgPuffs[0].i, _m.compose(_p, _q.identity(), _s));
    }
    inst.cloud.mesh.instanceMatrix.needsUpdate = true;
  }
  // distant islands for depth
  const farIsland = (c1, c2, r, opts) => {
    const x1 = colX(c1) - .5, x2 = colX(c2) + .5, w = x2 - x1;
    inst.grass.add((x1 + x2) / 2, rowY(r - 1), -6, w, H * .9, 1.6);
    for (const [fw, dy, fr] of [[.8, .5, .9], [.5, 1, .7], [.25, 1.4, .5]]) {
      const n = Math.max(2, Math.round(w * fw * 2));
      for (let i = 0; i < n; i++) inst.rock.add(x1 + .3 + i / (n - 1) * (w - .6), rowY(r - 1) - dy, -6 + (Math.random() - .5) * .6, fr * (.7 + Math.random() * .5));
    }
    for (let i = 0; i < (opts.trees || 1); i++) tree(inst, x1 + w * (i + .5) / (opts.trees || 1), rowY(r) - .5, -6.2, .8 + Math.random() * .4);
    if (opts.house) {
      inst.house.add(x1 + w * .7, rowY(r) + .1, -6, .7, .6, .7, .3, 0xf7ead0);
      inst.roof.add(x1 + w * .7, rowY(r) + .55, -6, .95, .8, .95, Math.PI / 4, 0xe2574c);
    }
  };
  farIsland(-15, -13, 1, { trees: 2, house: true });
  farIsland(13, 15, 4, { trees: 1 });
  farIsland(-9, -8, 8, { trees: 1 });
  farIsland(16, 17, 10, { trees: 2 });
  farIsland(-6, -5, 12, { trees: 1, house: true });
  farIsland(6, 7, 13, { trees: 1 });
  // warm sun glow
  const sunBall = new THREE.Mesh(sphGeo, new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
  sunBall.position.set(-14, 16, -30); sunBall.scale.setScalar(2.2); scene.add(sunBall);

  // ---- start island (main): rounded grass slab + tiny flowers ----
  const flowers = (x1, x2, y, n) => {
    const fc = [0xff8fb3, 0xffd23f, 0xffffff, 0xff6b6b, 0xc79bff];
    for (let i = 0; i < n; i++) { const s = .055 + Math.random() * .02; inst.flower.add(x1 + .35 + Math.random() * (x2 - x1 - .7), y + H / 2 + .04, (Math.random() - .5) * 1.1, s, s, s, 0, fc[i % fc.length]); }
  };
  {
    const x1 = colX(level.start[0]) - .5, x2 = colX(level.start[1]) + .5, w = x2 - x1;
    const slab = new THREE.Mesh(new RoundedBoxGeometry(w, H, 1.5, 3, .15), grassMat);
    slab.position.set((x1 + x2) / 2, rowY(0), 0); slab.receiveShadow = true; scene.add(slab);
    rocksUnder(inst, x1, x2, 0);
    tree(inst, x1 + w * .1, rowY(0) + .3, -.45, .9);
    tree(inst, x2 - w * .12, rowY(0) + .3, -.5, .7);
    flowers(x1, x2, rowY(0), 5);
  }
  // ---- goal island + flag + bouncing arrow ----
  const gx1 = colX(goalCols[0]) - .5, gx2 = colX(goalCols[1]) + .5, gcx = (gx1 + gx2) / 2;
  {
    const slab = new THREE.Mesh(new RoundedBoxGeometry(gx2 - gx1, H, 1.5, 3, .15), grassMat);
    slab.position.set(gcx, rowY(goalStand - 1), 0); slab.receiveShadow = true; scene.add(slab);
    flowers(gx1, gx2, rowY(goalStand - 1), 4);
  }
  rocksUnder(inst, gx1, gx2, rowY(goalStand - 1), .8);
  const flag = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.7, 8), mat(0xf0f0f0));
  pole.position.y = .85; flag.add(pole);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(.8, .45, .06), mat(0xff4d5a, { roughness: .5 }));
  cloth.position.set(.42, 1.45, 0); flag.add(cloth);
  const knob = new THREE.Mesh(sphGeo, mat(0xffc93c)); knob.scale.setScalar(.09); knob.position.y = 1.75; flag.add(knob);
  flag.position.set(colX(dir > 0 ? goalCols[0] : goalCols[1]) + (dir > 0 ? .3 : -.3), rowY(goalStand - 1) + H / 2, 0);
  scene.add(flag);
  const arrow = new THREE.Group();
  const aM = mat(0xffc93c, { emissive: 0xffc93c, emissiveIntensity: .5 });
  const aCone = new THREE.Mesh(new THREE.ConeGeometry(.28, .5, 12), aM); aCone.rotation.x = Math.PI; arrow.add(aCone);
  const aStem = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .5, 8), aM); aStem.position.y = .45; arrow.add(aStem);
  arrow.position.set(gcx, rowY(goalStand) + 1.6, 0); scene.add(arrow);

  // ---- level 11 & 12 dressing: dusk sun / night sky + smiley moon / cloud pillar / rest islands ----
  let nightFx = null, moonFx = null;
  if (level.dusk) {
    // golden-pink sunset: the sun sits low on the horizon, big and warm
    sunBall.position.set(-15, 3.5, -30); sunBall.scale.setScalar(3.4);
    sunBall.material.color.set(0xffe3a6);
  }
  if (level.night) {
    sunBall.visible = false;
    nightFx = addStars(scene, 70);
    moonFx = addSmileMoon(scene, gcx + 2.4, rowY(goalStand) + 2.2, -4);   // the big smiling moon up top
  }
  if (level.pillar !== undefined) {
    // a floating cloud pillar in the middle of the gap: bridge pieces really rest on it
    const pt = Math.max(4, level.goalUp - 3);
    top[level.pillar] = pt;
    const px = colX(level.pillar);
    for (let y = rowY(pt) - .5; y > -3.2; y -= .85) cloudPuffs(inst.cloud, px + (Math.random() - .5) * .3, y, 0, .5 + Math.random() * .2);
  }
  // rest islands: small cloud islands + gold flags part-way up the staircase.
  // Each pops up when its first brick lands, and the builder celebrates on reaching it.
  const rests = (level.rests || []).map(col => {
    const row = dir > 0 ? col - level.kid : level.kid - col;   // staircase row at this column
    cloudPuffs(inst.cloud, colX(col), rowY(row) - .35, 0, .6);
    const flag = makeFlag(0xffc93c, 0xff4d5a, .8);
    flag.visible = false;
    scene.add(flag);
    return { col, flag, done: false };
  });

  for (const k of ['cloud', 'rock', 'grass', 'leaf', 'trunk', 'house', 'roof', 'vine', 'flower']) inst[k].done(scene);

  // ---- the builder kid ----
  const kid = makeChibi({ hat: 0xffc93c, pants: 0x4f8df5, shirt: 0xff8a5c });
  kid.object.scale.setScalar(1.1);   // ~1.7 bricks tall — the star of the show
  scene.add(kid.object);
  // soft white glow ring under the feet so the kid pops against the bricks
  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(.3, .62, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide }));
  glowRing.rotation.x = -Math.PI / 2; scene.add(glowRing);
  const K = { col: level.kid, col0: level.kid, x: colX(level.kid), row: 1, target: level.kid, path: [], best: 1, idleT: 0, pause: 0 };

  // ---- easter egg 1: tapping the kid makes a happy little dance + giggle ----
  let danceT = 0;
  function tapKid() {
    if (won) return;
    danceT = 1.3; kid.cheer(); kid.wave();
    giggle(api.audio); api.sfx('pop');
    api.burst(new THREE.Vector3(kid.object.position.x, kid.object.position.y + 1.6, .4), PASTELS, 10);
  }
  kid.object.position.set(K.x, K.row * H, .35);
  kid.object.rotation.y = dir > 0 ? .35 : -.35;

  // ---- bricks: one InstancedMesh + studs ----
  const MAXB = 160;
  const brickMesh = new THREE.InstancedMesh(brickGeo, brickMat, MAXB);
  brickMesh.count = 0; brickMesh.castShadow = true; brickMesh.frustumCulled = false; scene.add(brickMesh);
  const studMesh = new THREE.InstancedMesh(studGeo, brickMat, MAXB * 3);
  studMesh.count = 0; studMesh.frustumCulled = false; scene.add(studMesh);
  const bricks = [];   // {c, r, color, drop, squash}
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  const _camT = new THREE.Vector3(), _camP = new THREE.Vector3(), _v3 = new THREE.Vector3();
  function refreshBricks() {
    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i], sq = b.squash;
      _p.set(colX(b.c), rowY(b.r) + b.drop, 0);
      _s.set(1 + sq * .22, 1 - sq * .3, 1 + sq * .22);
      _m.compose(_p, _q.identity(), _s);
      brickMesh.setMatrixAt(i, _m);
      brickMesh.setColorAt(i, _c.set(b.color));
      studMesh.setColorAt(i, _c.set(b.color));
      _p.y += .36; _s.set(1, 1, 1);
      studMesh.setMatrixAt(i, _m.compose(_p, _q.identity(), _s));
    }
    brickMesh.count = bricks.length; studMesh.count = bricks.length;
    brickMesh.instanceMatrix.needsUpdate = true; if (brickMesh.instanceColor) brickMesh.instanceColor.needsUpdate = true;
    studMesh.instanceMatrix.needsUpdate = true; if (studMesh.instanceColor) studMesh.instanceColor.needsUpdate = true;
  }

  // ---- ghost piece (glowing light-blue, floats above the landing spot) ----
  const GHOST_LIFT = 1.0;
  const ghostMat = new THREE.MeshStandardMaterial({ color: 0x9fe3ff, transparent: true, opacity: .45, emissive: 0x9fe3ff, emissiveIntensity: .6, roughness: .2, depthWrite: false });
  const ghostBadMat = new THREE.MeshStandardMaterial({ color: 0xff5a5f, transparent: true, opacity: .4, emissive: 0xff2233, emissiveIntensity: .4, roughness: .2, depthWrite: false });
  const ghostGroup = new THREE.Group(); scene.add(ghostGroup);
  const ghostCells = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(brickGeo, ghostMat); ghostGroup.add(m); ghostCells.push(m); }
  const ghost = { col: 3, rot: 0, slot: 0, ok: false, row: 0, ax: 0 };
  // green-gold ghost glow: used when the ghost would fill the hint cell
  const ghostGoodMat = new THREE.MeshStandardMaterial({ color: 0xb9ff5e, transparent: true, opacity: .55, emissive: 0x9dff3c, emissiveIntensity: .85, roughness: .2, depthWrite: false });

  // ---- build hint: soft glowing white-gold outline cell at the "good next step" ----
  // The staircase plan: tread j (j = 1..goalUp) covers columns K.col0 + j·dir and +1 more,
  // row j. The hint is the first tread cell that isn't built yet — for a kid standing on a
  // tread that's exactly "the column next to the kid toward the goal, one row up".
  const hintMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, transparent: true, opacity: .35, emissive: 0xffe9a3, emissiveIntensity: .8, roughness: .2, depthWrite: false });
  const hintMesh = new THREE.Mesh(new RoundedBoxGeometry(.94, .56, .94, 2, .09), hintMat);
  hintMesh.visible = false; scene.add(hintMesh);
  // pulsing bright gold outline frame around the hint cell
  const hintFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, .66, 1.06),
    new THREE.MeshBasicMaterial({ color: 0xffd23f, wireframe: true, transparent: true, opacity: .95, depthWrite: false }));
  hintFrame.visible = false; scene.add(hintFrame);
  // small bouncing gold down-arrow above the hint cell
  const hArrow = new THREE.Group();
  const hAm = mat(0xffd23f, { emissive: 0xffd23f, emissiveIntensity: .9 });
  const hCone = new THREE.Mesh(new THREE.ConeGeometry(.17, .3, 12), hAm); hCone.rotation.x = Math.PI; hArrow.add(hCone);
  const hStem = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .28, 8), hAm); hStem.position.y = .26; hArrow.add(hStem);
  hArrow.visible = false; scene.add(hArrow);
  let lastPlaceT = 0, colorCycle = 0;
  function nextHint() {
    for (let j = 1; j <= level.goalUp; j++) {
      const c = K.col0 + j * dir;
      if (c < 0 || c >= COLS || goalCols.includes(c)) return null;   // staircase done
      if (top[c] < j) return { c, r: j };
    }
    return null;
  }

  // ---- golden star pop (a tiny "+1" above the kid — a star, never text) ----
  const starGeo = (() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? .2 : .48, a = i / 10 * Math.PI * 2 - Math.PI / 2;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    return new THREE.ShapeGeometry(s, 2);
  })();
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const starPops = [];
  function starPop(x, y) {
    const m = new THREE.Mesh(starGeo, starMat.clone());
    m.position.set(x, y, .55); m.scale.setScalar(.01);
    scene.add(m); starPops.push({ m, t: 0 });
  }
  function updateStarPops(dt) {
    for (let i = starPops.length - 1; i >= 0; i--) {
      const s = starPops[i]; s.t += dt;
      const k = s.t / .9;
      if (k >= 1) { scene.remove(s.m); s.m.material.dispose(); starPops.splice(i, 1); continue; }
      s.m.position.y += dt * 1.1;
      s.m.rotation.z += dt * 3;
      s.m.scale.setScalar(Math.sin(Math.min(1, k * 1.6) * Math.PI * .5) * (1.15 - k * .35));
      s.m.material.opacity = k > .6 ? (1 - k) / .4 : 1;
    }
  }
  // dashed drop line (little dash boxes, always visible) + bouncing down-chevrons
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: .95 });
  const dashGeo = new THREE.BoxGeometry(.08, .14, .08);
  const dashes = [];
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(dashGeo, dashMat); scene.add(m); dashes.push(m); }
  const chevMat = mat(0x6fd2ff, { emissive: 0x4fc3ff, emissiveIntensity: .6 });
  const chevGeo = new THREE.ConeGeometry(.2, .28, 4);
  const chevrons = [];
  for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(chevGeo, chevMat); m.rotation.set(Math.PI, Math.PI / 4, 0); scene.add(m); chevrons.push(m); }

  // ---- tray (DOM, lives in api.ui so it hides on menu/result): tap = select, tap again = rotate ----
  const tray = document.createElement('div');
  tray.style.cssText = 'position:fixed;left:50%;bottom:max(.8rem,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:.7rem;padding:.6rem .8rem;background:rgba(255,255,255,.78);border-radius:1.3rem;z-index:2;box-shadow:0 .3rem 1rem rgba(40,80,160,.25);';
  api.ui.appendChild(tray);
  let bag = [], traySlots = [null, null, null, null];
  function drawTray() {
    tray.innerHTML = '';
    traySlots.forEach((name, i) => {
      const btn = document.createElement('button');
      const sel = i === ghost.slot;
      btn.style.cssText = `border:0;border-radius:.9rem;cursor:pointer;padding:.5rem .55rem;background:${sel ? '#fff' : 'rgba(230,240,255,.6)'};box-shadow:${sel ? '0 0 0 .2rem #ffc93c,0 0 1rem #ffc93c' : '0 .12rem 0 rgba(0,0,0,.12)'};transform:scale(${sel ? 1.12 : 1});transition:transform .15s;touch-action:manipulation;`;
      if (name) {
        const cells = SHAPES[name], w = shapeW(cells), h = Math.max(...cells.map(c => c[1])) + 1;
        const grid = document.createElement('div');
        grid.style.cssText = `position:relative;width:${w * .95}rem;height:${h * .95 + .2}rem;`;
        const colHex = '#' + SHAPE_COLOR[name].toString(16).padStart(6, '0');
        for (const [x, y] of cells) {
          const d = document.createElement('div');
          d.style.cssText = `position:absolute;left:${x * .95}rem;bottom:${y * .95}rem;width:.88rem;height:.88rem;background:${colHex};border-radius:.2rem;box-shadow:inset 0 -.16rem 0 rgba(0,0,0,.15);`;
          const st = document.createElement('div');
          st.style.cssText = `position:absolute;left:.24rem;top:-.16rem;width:.4rem;height:.2rem;border-radius:.08rem;background:${colHex};`;
          d.appendChild(st); grid.appendChild(d);
        }
        btn.appendChild(grid);
      }
      btn.onclick = () => {
        if (!traySlots[i]) return;
        if (i === ghost.slot) { ghost.rot = (ghost.rot + 1) % ROTS[traySlots[i]].length; api.sfx('pop'); }
        else { ghost.slot = i; ghost.rot = 0; api.sfx('pick'); }
        drawTray(); refreshGhost();
      };
      tray.appendChild(btn);
    });
  }
  function refillBag() {
    while (traySlots.some(s => !s)) {
      if (!bag.length) bag = level.bag.slice();
      traySlots[traySlots.indexOf(null)] = bag.pop();
    }
    if (!traySlots[ghost.slot]) { const f = traySlots.findIndex(Boolean); ghost.slot = f < 0 ? 0 : f; ghost.rot = 0; }
  }
  refillBag(); drawTray();

  // ---- placement rules ----
  const cellsOf = (name, rot, anchor) => ROTS[name][rot % ROTS[name].length].map(([x, y]) => [anchor + x, y]);
  function landingRow(cells) {
    let r = -1;
    for (const [c, y] of cells) { if (c < 0 || c >= COLS) return -1; r = Math.max(r, top[c] + 1 - y); }
    return r < 0 ? -1 : r;
  }
  function validPlacement(name, rot, anchor, kidCol = K.col, kidTarget = K.target) {
    const cells = cellsOf(name, rot, anchor);
    if (!cells.length || cells.some(([c]) => c < 0 || c >= COLS)) return null;
    const row = landingRow(cells);
    if (row < 0) return null;
    for (const [c, y] of cells) {
      if ((c === kidCol || c === kidTarget) && y + row >= K.row - 1 && y + row <= K.row + 2) return null; // never overlap the kid
    }
    return { row, cells: cells.map(([c, y]) => [c, y + row]) };
  }

  function refreshGhost() {
    const name = traySlots[ghost.slot];
    if (!name) { ghostGroup.visible = false; ghost.ok = false; return; }
    ghostGroup.visible = true;
    const cells = ROTS[name][ghost.rot % ROTS[name].length];
    const vp = validPlacement(name, ghost.rot, ghost.col);
    ghost.ok = !!vp;
    ghost.row = vp ? vp.row : Math.max(0, ...cells.map(([x, y]) => top[ghost.col + x] + 1 - y));
    const h = nextHint();
    const fillsHint = !!(vp && h && vp.cells.some(([c, r]) => c === h.c && r === h.r));
    ghostCells.forEach((m, i) => {
      if (i < cells.length) {
        m.visible = true; m.material = !ghost.ok ? ghostBadMat : fillsHint ? ghostGoodMat : ghostMat;
        m.position.set(colX(ghost.col + cells[i][0]), rowY(ghost.row + cells[i][1]), 0);
      } else m.visible = false;
    });
    // x of the drop line = middle of the lowest cells
    const minY = Math.min(...cells.map(c => c[1]));
    const lows = cells.filter(c => c[1] === minY);
    ghost.ax = colX(ghost.col + lows.reduce((s, c) => s + c[0], 0) / lows.length);
  }
  function updateDrop(t) {
    const vis = ghostGroup.visible && ghost.ok;
    chevrons.forEach(m => m.visible = vis);
    dashes.forEach(m => m.visible = vis);
    if (!vis) return;
    const y2 = ghost.row * H + .04, y1 = y2 + GHOST_LIFT - .35;   // stack top -> ghost bottom
    dashes.forEach((m, i) => m.position.set(ghost.ax, y2 + (i + .5) * (y1 - y2) / dashes.length, .1));
    chevrons.forEach((m, i) => {
      m.position.set(ghost.ax, y1 - .18 - Math.abs(Math.sin(t * 4 + i * .8)) * .22, .1);
    });
  }

  // ---- vines: heart leaves grow slowly on bricks that have settled for a while ----
  let vineCount = 0;
  function growVines(dt) {
    if (vineCount >= 66) return;
    let dirty = false;
    for (const b of bricks) {
      b.age += dt;
      if (b.wantsVine && b.vines < 3 && b.age > 3 + b.vines * 1.6 && b.drop === 0) {
        inst.vine.add(colX(b.c) + (Math.random() - .5) * .7, rowY(b.r) + .1 + Math.random() * .3, .53, .9 + Math.random() * .5);
        b.vines++; vineCount++; dirty = true;
      }
    }
    if (dirty) inst.vine.mesh.instanceMatrix.needsUpdate = true;
  }

  // ---- rainbow rows (level 12): a tread row that is fully built lights up in its rainbow color ----
  const RAINBOW = [CANDY.red, CANDY.orange, CANDY.yellow, CANDY.green, CANDY.blue, CANDY.purple, 0xff8fb3];
  const litRows = new Set();
  function lightRows(cells) {
    if (!level.rainbow) return;
    for (const [, r] of cells) {
      if (litRows.has(r)) continue;
      const c1 = K.col0 + r * dir, c2 = K.col0 + (r + 1) * dir;   // the two columns of tread row r
      if (c1 < 0 || c1 >= COLS || c2 < 0 || c2 >= COLS) continue;
      if (top[c1] >= r && top[c2] >= r) {
        litRows.add(r);
        const col = RAINBOW[r % RAINBOW.length];
        for (const b of bricks) if (b.r === r && !b.lit) { b.color = col; b.lit = true; }
        refreshBricks();
        api.burst(new THREE.Vector3((colX(c1) + colX(c2)) / 2, rowY(r) + .6, .4), [col, 0xffffff], 10);
        soft(api.audio, { f0: PENTA[r % PENTA.length], t: .3, v: .035 });   // a rising pentatonic note
        if (music) music.note(.6);
      }
    }
  }

  // ---- place a piece ----
  let placing = 0;
  function placeCells(name, rot, anchor) {
    const vp = validPlacement(name, rot, anchor);
    if (!vp) return false;
    placing = .3;
    // candy palette cycle: every brick takes the next bright color -> a rainbow staircase
    for (const [c, r] of vp.cells) {
      if (bricks.length < MAXB) bricks.push({ c, r, color: BRICK_COLORS[colorCycle++ % 6], drop: 2.4, squash: 0, age: 0, vines: 0, wantsVine: Math.random() < .5 });
    }
    for (const [c, r] of vp.cells) top[c] = Math.max(top[c], r);
    used++; lastPlaceT = api.time;
    lightRows(vp.cells);
    // juice: a gentle bell in harmony with the music + a soft low "tock", pastel burst
    if (!music && api.audio) music = startMusic(api.audio, { mood: musicMoodFor(index) });
    if (music) music.note(.7);
    tock(api.audio);
    api.burst(new THREE.Vector3(colX(vp.cells[0][0]), rowY(vp.row) + .8, .6), PASTELS, 8);
    updateStars(); planWalk();
    return true;
  }
  function place() {
    if (placing > 0 || won) return;
    const name = traySlots[ghost.slot];
    if (!name) return;
    if (!placeCells(name, ghost.rot, ghost.col)) { api.sfx('boing'); kid.wobble(); return; }
    traySlots[ghost.slot] = null;
    refillBag(); drawTray(); refreshGhost();
  }
  activePlace = place;   // Space/Enter on the keyboard places the piece
  function updateStars() {
    // fewer pieces = more stars: the perfect build is exactly goalUp flat steps
    api.setStars(used <= level.goalUp ? 3 : used <= level.goalUp + 3 ? 2 : 1);
  }
  updateStars();

  // ---- kid walking: BFS over columns, step up <= 1, down any ----
  let won = false, winT = 0;
  function reach(fromCol) {
    const seen = new Map([[fromCol, { stand: standOf(fromCol), parent: -1 }]]);
    const q = [fromCol];
    while (q.length) {
      const c = q.shift();
      for (const d of [-1, 1]) {
        const n = c + d;
        if (n < 0 || n >= COLS || seen.has(n)) continue;
        if (Math.abs(standOf(n) - seen.get(c).stand) <= 1) { seen.set(n, { stand: standOf(n), parent: c }); q.push(n); }
      }
    }
    return seen;
  }
  function pathTo(seen, target) {
    const path = []; let c = target;
    while (c !== -1) { path.unshift(c); c = seen.get(c).parent; }
    return path.slice(1);
  }
  function planWalk() {
    if (won) return;
    const seen = reach(K.col);
    let goalCol = -1;
    for (const c of goalCols) if (seen.has(c) && seen.get(c).stand >= goalStand) { goalCol = c; break; }
    if (goalCol >= 0) { K.path = pathTo(seen, goalCol); K.target = goalCol; return; }
    // gated stroll: the kid only steps onto columns the staircase has reached, toward the goal.
    // It never runs ahead of the build and never stands where the next brick will go.
    const h = nextHint();
    let n = K.col;
    while (true) {
      const nx = n + dir;
      if (nx < 0 || nx >= COLS) break;
      if (h && nx === h.c) break;                                // that cell is about to become a brick
      const s = standOf(n);
      if (Math.abs(standOf(nx) - s) > 1) break;
      if (!goalCols.includes(nx) && top[nx] < s - 1) break;      // wait for the build (flat or one up)
      n = nx;
    }
    if (n !== K.col) {
      K.path = [];
      for (let c = K.col + dir; ; c += dir) { K.path.push(c); if (c === n) break; }
      K.target = n;
    } else { K.path = []; K.target = K.col; K.idleT = 0; }
  }
  planWalk();

  let jump = null, dustT = 0;
  const puff = (n, y) => api.burst(new THREE.Vector3(kid.object.position.x, y, .45), [0xffffff, 0xeef6ff, 0xdfeeff], n);
  function kidStep(dt) {
    let walking = 0;
    if (K.pause > 0) K.pause -= dt;   // little pause between steps so a child can follow
    else if (K.path.length) {
      const tx = colX(K.path[0]);
      const dx = tx - K.x;
      K.x += Math.sign(dx) * Math.min(Math.abs(dx), 2.6 * dt); walking = 1;
      if (Math.abs(tx - K.x) < .02) {
        K.x = tx; K.col = K.path.shift();
        const r = standOf(K.col);
        if (r > K.row) { jump = { t: 0, from: K.row * H, to: r * H }; kid.hop(); puff(5, K.row * H + .05); softBoing(api.audio); }
        K.row = r;
        K.pause = .35;
        if (K.row > K.best) {
          K.best = K.row; kid.cheer();
          api.burst(new THREE.Vector3(K.x, K.row * H + 1.2, .4), [0xffd23f, 0xfff7c0], 10);
          api.sfx('star'); starPop(K.x, K.row * H + 1.5);
          riseNotes();   // a little two-note rise, in harmony with the music
        }
        // rest island: a small celebration when the builder reaches a rest column mid-climb
        for (const r of rests) {
          if (!r.done && K.col === r.col) {
            r.done = true; kid.cheer(); kid.wave(); api.sfx('star');
            api.burst(new THREE.Vector3(K.x, K.row * H + 1, .5), [0xffd23f, 0xfff3c4].concat(PASTELS), 16);
            starPop(K.x, K.row * H + 1.5);
            winArpeggio(api.audio);
            inst.flower.add(K.x, K.row * H + .06, .35, .07, .07, .07, 0, 0xffd23f);
            inst.flower.mesh.instanceMatrix.needsUpdate = true;
            K.pause = Math.max(K.pause, .6);   // a moment to enjoy it, then on to the next flag
          }
        }
        if (!K.path.length) planWalk();
      }
    }
    kid.object.position.x += (K.x - kid.object.position.x) * Math.min(1, dt * 14);
    if (danceT > 0) danceT -= dt;
    if (jump) {   // happy arc, not a teleport
      jump.t += dt * 2.2;
      if (jump.t >= 1) { jump = null; puff(4, K.row * H + .05); }
      else kid.object.position.y = jump.from + (jump.to - jump.from) * jump.t + Math.sin(Math.PI * jump.t) * .55;
    } else if (danceT > 0) {
      kid.object.position.y = K.row * H + Math.abs(Math.sin(api.time * 9)) * .14;   // party bounce
    } else {
      kid.object.position.y += (K.row * H - kid.object.position.y) * Math.min(1, dt * 10);
    }
    if (walking) { dustT += dt; if (dustT > .25) { dustT = 0; puff(2, kid.object.position.y + .05); } }
    kid.update(dt, walking * .8);
    // face the walking direction while walking; turn back to the camera when idle/cheering
    // (guard: the last step may have emptied K.path — colX(undefined) would poison rotation with NaN)
    if (danceT > 0) {
      kid.object.rotation.y += dt * 7;   // spin while dancing (no look-at, no face-lerp)
      return;
    }
    const face = walking && K.path.length ? Math.sign(colX(K.path[0]) - K.x) * 1.2 : 0;
    kid.object.rotation.y += (face - kid.object.rotation.y) * Math.min(1, dt * 6);
    if (walking) kid.lookAt(null);
    else if (!won) {
      K.idleT += dt;
      kid.lookAt(api.camera.position);   // say hi to the player
      if (K.idleT > 5 && Math.random() < dt * .4) kid.wave();
    }
  }

  // ---- input: pointer ghost + tap to place; keyboard/joystick ----
  const ray3 = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hitP = new THREE.Vector3();
  const ndc2 = new THREE.Vector2();
  function colFromPointer(cx, cy) {
    ndc2.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray3.setFromCamera(ndc2, api.camera);
    if (ray3.ray.intersectPlane(plane, hitP)) return Math.round(hitP.x + (COLS - 1) / 2);
    return null;
  }
  const clampGhost = c => { const w = shapeW(ROTS[traySlots[ghost.slot]][ghost.rot]); ghost.col = THREE.MathUtils.clamp(c, 0, COLS - w); refreshGhost(); };
  let downAt = null;
  const cnv = api.renderer.domElement;
  cnv.addEventListener('pointermove', e => {
    if ((e.pointerType === 'mouse' || downAt) && traySlots[ghost.slot]) {
      const c = colFromPointer(e.clientX, e.clientY);
      if (c !== null) clampGhost(c);
    }
  });
  cnv.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
  cnv.addEventListener('pointerup', e => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
    downAt = null;
    if (moved > 12 || !traySlots[ghost.slot]) return;   // joystick drag, not a tap
    ndc2.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray3.setFromCamera(ndc2, api.camera);
    if (ray3.intersectObject(kid.object, true).length) { tapKid(); return; }
    if (secret && ray3.intersectObject(secret, true).length) { findSecret(); return; }
    const c = colFromPointer(e.clientX, e.clientY);
    if (c !== null) { clampGhost(c); place(); }
  });
  let keyDir = 0, keyT = 0;
  function ghostInput(dt, input) {
    if (!traySlots[ghost.slot]) return;
    const d = Math.abs(input.x) > .4 ? Math.sign(input.x) : 0;
    if (d !== keyDir) { keyDir = d; keyT = 0; if (d) clampGhost(ghost.col + d); }
    else if (d) { keyT += dt; if (keyT > .22) { keyT = 0; clampGhost(ghost.col + d); } }
    // (placing via Space/Enter is handled by the module-level key listener -> activePlace)
  }

  // ---- level extras ----
  let butterfly = null;
  if (level.butterfly) {
    butterfly = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.05, .22, 4, 8), mat(0x5b4636));
    body.rotation.z = Math.PI / 2; butterfly.add(body);
    const wingGeo = new THREE.CircleGeometry(.22, 10);
    const wm = mat(0xff9ad5, { side: THREE.DoubleSide, emissive: 0xff9ad5, emissiveIntensity: .2 });
    const w1 = new THREE.Mesh(wingGeo, wm), w2 = new THREE.Mesh(wingGeo, wm);
    w1.position.z = .07; w2.position.z = -.07;
    butterfly.add(w1, w2); butterfly.userData = { w1, w2, t: 0, landed: false };
    butterfly.position.set(-8, 6, 1); scene.add(butterfly);
  }
  let driftCloud = null;
  if (level.driftCloud) {
    driftCloud = new THREE.Group();
    for (const [x, y, z, s] of [[0, 0, 0, .8], [.7, -.1, .1, .55], [-.7, -.05, 0, .5], [.3, .3, -.1, .45]]) {
      const m = new THREE.Mesh(sphGeo, cloudMat); m.position.set(x, y, z); m.scale.setScalar(s); driftCloud.add(m);
    }
    driftCloud.position.set(0, rowY(4), -1.6); scene.add(driftCloud);
  }
  let windmill = null;
  if (level.windmill) {
    windmill = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(.25, .45, 1.6, 10), mat(0xf7ead0)); tower.position.y = .8; windmill.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.4, .5, 10), mat(0xe2574c)); cap.position.y = 1.8; windmill.add(cap);
    const blades = new THREE.Group(); blades.position.set(0, 1.55, .4);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(boxGeo, mat(0xffffff)); b.scale.set(.14, .9, .05);
      b.position.set(Math.sin(i * Math.PI / 2) * .45, Math.cos(i * Math.PI / 2) * .45, 0);
      b.rotation.z = -i * Math.PI / 2; blades.add(b);
    }
    windmill.add(blades); windmill.userData = { blades };
    windmill.position.set(colX(13), rowY(9), -5); scene.add(windmill);
    inst.grass.add(colX(13), rowY(8.4), -5, 2.4, H, 1.6);
    inst.rock.add(colX(13), rowY(8) - .6, -5, 1); inst.rock.add(colX(13) + .7, rowY(8) - 1.1, -5, .6);
    inst.grass.mesh.instanceMatrix.needsUpdate = true; inst.rock.mesh.instanceMatrix.needsUpdate = true;
  }
  if (level.castle) {
    const castle = new THREE.Group();
    const wallM = mat(0xf7ead0, { roughness: .5 });
    const keep = new THREE.Mesh(new RoundedBoxGeometry(1.1, .9, .9, 2, .06), wallM); keep.position.y = .45; castle.add(keep);
    for (const s of [-1, 1]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(.22, .26, 1.2, 10), wallM); t.position.set(s * .7, .6, 0); castle.add(t);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(.3, .5, 10), mat(0x9b6bff)); rf.position.set(s * .7, 1.4, 0); castle.add(rf);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(.55, .6, 4), mat(0xff5a5f)); roof.position.y = 1.2; roof.rotation.y = Math.PI / 4; castle.add(roof);
    castle.position.set(gcx, rowY(goalStand - 1) + H / 2, 0); scene.add(castle);
    flag.position.y += .9;
  }

  // ---- birds: rare, quiet gliders with soft chirps ----
  const bird = new THREE.Group();
  const bBody = new THREE.Mesh(sphGeo, mat(0x8fa8c8)); bBody.scale.set(.16, .12, .26); bird.add(bBody);
  const bWingGeo = new THREE.BoxGeometry(.5, .03, .16);
  const bwm = mat(0xa8c0dd);
  const bW1 = new THREE.Mesh(bWingGeo, bwm), bW2 = new THREE.Mesh(bWingGeo, bwm);
  bW1.position.x = -.28; bW2.position.x = .28; bird.add(bW1, bW2);
  bird.visible = false; scene.add(bird);
  let birdT = 6 + Math.random() * 10, birdX = 0, birdDir = 1, birdY = 8, chirpT = 0;
  function birds(dt) {
    if (!bird.visible) {
      birdT -= dt;
      if (birdT < 0) {   // a bird sets off across the sky
        birdT = 14 + Math.random() * 18;
        birdDir = Math.random() < .5 ? 1 : -1;
        birdX = birdDir > 0 ? -20 : 20; birdY = 8 + Math.random() * 8;
        bird.position.set(birdX, birdY, -7); bird.visible = true; chirpT = .3;
      }
    } else {
      birdX += birdDir * 2.2 * dt;
      bird.position.x = birdX;
      bird.position.y = birdY + Math.sin(api.time * 1.4) * .35;
      bird.scale.x = birdDir;
      const flap = Math.sin(api.time * 6) * .45;
      bW1.rotation.z = flap; bW2.rotation.z = -flap;
      chirpT -= dt;
      if (chirpT < 0) { chirpT = 2.5 + Math.random() * 2.5; soft(api.audio, { f0: 2300, f1: 3100, t: .07, v: .015 }); }
      if ((birdDir > 0 && birdX > 21) || (birdDir < 0 && birdX < -21)) bird.visible = false;
    }
  }

  // ---- easter egg 2: a rare friendly hot-air balloon drifts by (~once per 3 levels) ----
  let balloon = null, balloonT = Math.random() < 1 / 3 ? 7 + Math.random() * 12 : Infinity, balloonChime = 0;
  function makeBalloon() {
    balloon = new THREE.Group();
    const env = new THREE.Mesh(sphGeo, mat(0xff8fb3, { roughness: .3 })); env.scale.set(.9, 1.05, .9); env.position.y = 1.1; balloon.add(env);
    const stripe = new THREE.Mesh(sphGeo, mat(0xffd23f, { roughness: .3 })); stripe.scale.set(.92, .5, .92); stripe.position.y = .95; balloon.add(stripe);
    const basket = new THREE.Mesh(new RoundedBoxGeometry(.4, .32, .4, 2, .06), mat(0x8a5a2b, { roughness: .7 })); balloon.add(basket);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .55, 6), mat(0xf0f0f0)); rope.position.y = .42; balloon.add(rope);
    balloon.visible = true; scene.add(balloon);
  }
  function balloonTick(dt) {
    if (!balloon) {
      balloonT -= dt;
      if (balloonT >= 0) return;
      const d = Math.random() < .5 ? 1 : -1;
      makeBalloon();
      balloon.position.set(d * -18, 8.5 + Math.random() * 4, -8);
      balloon.userData.d = d;
      api.sfx('whoosh'); balloonChime = .5;
    }
    const u = balloon.userData;
    balloon.position.x += u.d * 1.4 * dt;
    balloon.position.y += dt * .12;
    balloon.rotation.y = Math.sin(api.time * .5) * .3;
    balloonChime -= dt;
    if (balloonChime < 0) { balloonChime = 1.8; soft(api.audio, { f0: 660, f1: 880, t: .25, v: .02 }); }
    if ((u.d > 0 && balloon.position.x > 19) || (u.d < 0 && balloon.position.x < -19)) {
      api.burst(new THREE.Vector3(balloon.position.x, balloon.position.y + 1, balloon.position.z), PASTELS, 8);
      scene.remove(balloon); balloon = null; balloonT = Infinity;
    }
  }

  // ---- easter egg 3: a hidden golden star on level 9 — tap it (or walk into it) for a
  // big confetti burst and a golden sparkle trail around the kid for the rest of the level ----
  let secret = null, secretFound = false, sparkleT = 0;
  if (level.secret) {
    secret = new THREE.Mesh(starGeo, new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffc93c, emissiveIntensity: .6, side: THREE.DoubleSide, roughness: .3 }));
    secret.scale.setScalar(.3);
    secret.position.set(colX(level.start[0]) - .35, rowY(0) + H / 2 + .28, .55);
    scene.add(secret);
  }
  function findSecret() {
    if (!secret || secretFound) return;
    secretFound = true; sparkleT = .4;
    api.burst(secret.position.clone(), [0xffd23f, 0xfff3c4, 0xffe066].concat(PASTELS), 30);
    api.sfx('star'); winArpeggio(api.audio);
    kid.cheer(); starPop(secret.position.x, secret.position.y + .5);
    scene.remove(secret); secret = null;
  }
  function sparkleTrail(dt) {
    if (!secretFound) return;
    sparkleT -= dt;
    if (sparkleT < 0) {
      sparkleT = .8;
      api.burst(new THREE.Vector3(kid.object.position.x + (Math.random() - .5) * .5, kid.object.position.y + .4 + Math.random() * .9, kid.object.position.z), [0xffd23f, 0xfff3c4], 3);
      soft(api.audio, { f0: 1320, t: .07, v: .014 });
    }
  }

  // ---- easter egg 4: every level finished with 3 stars -> the menu world celebrates ----
  let party = false, partyT = 1;
  try {
    const sv = JSON.parse(localStorage.getItem('pwa-games:cloud-stacker'));
    party = index === 0 && !!sv && Array.isArray(sv.stars) && sv.stars.length >= levels.length && sv.stars.every(s => s >= 3);
  } catch (e) { party = false; }
  if (party) {   // party hat on the kid (menu backdrop)
    const hat = new THREE.Mesh(new THREE.ConeGeometry(.22, .5, 12), mat(0x9b6bff, { roughness: .3 }));
    hat.position.set(0, 1.7, 0); hat.rotation.z = .18; kid.object.add(hat);
    const pom = new THREE.Mesh(sphGeo, mat(0xffd23f)); pom.scale.setScalar(.09); pom.position.set(-.05, 1.96, 0); kid.object.add(pom);
  }
  function partyTick(dt) {
    if (!party) return;
    partyT -= dt;
    if (partyT < 0) {
      partyT = 1.4;
      api.burst(new THREE.Vector3(-4 + Math.random() * 8, 5 + Math.random() * 4, -2), [0xff5a5f, 0xffc93c, 0x4f8df5, 0x9b6bff, 0x5cc85c], 14);
      api.sfx('pop');
    }
  }

  // ---- wind (level 8): gently nudges the ghost one column ----
  let windT = 6;
  function wind(dt) {
    if (!level.windmill || won) return;
    windT -= dt;
    if (windT < 0) {
      windT = 6 + Math.random() * 4;
      ghost.col = THREE.MathUtils.clamp(ghost.col + (Math.random() < .5 ? 1 : -1), 0, COLS - 1);
      refreshGhost(); api.sfx('whoosh');
    }
  }

  // ---- autoplay: the calm-builder bot ----
  // Fills only the hint cell with one flat 2-brick step toward the goal: a clean,
  // colorful staircase in exactly goalUp pieces. It builds at a gentle, human-ish
  // cadence (par / 1.1 / goalUp seconds per piece) and never lays a step more than
  // two rows ahead of the climbing kid, so the staircase grows with the climb.
  const botGap = THREE.MathUtils.clamp(level.par / 1.1 / level.goalUp, 2, 12);
  let botT = -1;
  function botTick() {
    if (won || api.time - botT < botGap) return;
    const h = nextHint();
    if (!h) return;
    if (h.r > K.row + 2) return;   // wait for the climber — the stairs grow with the kid
    if (placeCells('I2', 0, dir > 0 ? h.c : h.c - 1)) botT = api.time;
    else botT = api.time - .3;   // blocked (shouldn't happen) — retry soon
  }

  // ---- win celebration: second flag planted, two cheers, face zoom ----
  let winFlag = null, cheer2 = false, waveT = 0;
  function startWin() {
    won = true; winT = 0; kid.cheer(); api.sfx('star');
    activePlace = null;
    winFlag = new THREE.Group();
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .8, 8), mat(0xf0f0f0)); fp.position.y = .4; winFlag.add(fp);
    const fc = new THREE.Mesh(new THREE.BoxGeometry(.4, .24, .04), mat(0xffc93c, { roughness: .5 })); fc.position.set(.21, .66, 0); winFlag.add(fc);
    const fk = new THREE.Mesh(sphGeo, mat(0xff4d5a)); fk.scale.setScalar(.06); fk.position.y = .82; winFlag.add(fk);
    winFlag.position.set(kid.object.position.x + .4, K.row * H, .15);
    winFlag.scale.setScalar(.01); scene.add(winFlag);
    api.burst(new THREE.Vector3(K.x, K.row * H + 1, .5), [0xffd23f, 0xff5a5f, 0x4f8df5, 0x5cc85c], 24);
    winArpeggio(api.audio);   // soft five-note bell — the music carries on after it
  }

  // ---- fireworks ----
  let fwT = 0;
  function fireworks(dt, n) {
    fwT -= dt;
    if (fwT < 0) {
      fwT = .45;
      for (let i = 0; i < n; i++) api.burst(new THREE.Vector3(gcx + (Math.random() - .5) * 7, rowY(goalStand) + 1 + Math.random() * 3, -1), [0xff5a5f, 0xffc93c, 0x4f8df5, 0x9b6bff, 0x5cc85c], 16);
      api.sfx('pop');
    }
  }

  refreshGhost();

  return {
    update(dt, input) {
      const t = api.time;
      // calm background music: starts on the first tap of a level (api.audio appears then)
      if (!music && api.playing && api.audio) music = startMusic(api.audio, { mood: musicMoodFor(index) });
      placing = Math.max(0, placing - dt);
      updateStarPops(dt);
      // brick drop / squash animation
      let anim = false;
      for (const b of bricks) {
        if (b.drop > 0) { b.drop = Math.max(0, b.drop - dt * 10); b.squash = b.drop === 0 ? .8 : 0; anim = true; }
        else if (b.squash > 0) { b.squash = Math.max(0, b.squash - dt * 4); anim = true; }
      }
      if (anim) refreshBricks();
      growVines(dt);
      ghostGroup.position.y = GHOST_LIFT + Math.sin(t * 3) * .07;
      updateDrop(t);
      arrow.position.y = rowY(goalStand) + 1.6 + Math.sin(t * 4) * .15;
      arrow.rotation.y = t * 2;
      cloth.rotation.y = Math.sin(t * 3) * .25;
      // glow ring follows the kid's feet, soft pulse
      glowRing.position.set(kid.object.position.x, kid.object.position.y + .04, kid.object.position.z);
      const gp = 1 + Math.sin(t * 3) * .12;
      glowRing.scale.set(gp, gp, 1);
      glowRing.material.opacity = .4 + Math.sin(t * 3) * .15;
      // kid
      if (!won) {
        kidStep(dt); ghostInput(dt, input);
        if (goalCols.includes(K.col) && K.row >= goalStand) startWin();
      } else {
        kid.update(dt, 0); winT += dt;
        kid.object.position.y = K.row * H + Math.abs(Math.sin(winT * 6)) * .12;
        kid.object.rotation.y += (0 - kid.object.rotation.y) * Math.min(1, dt * 4);   // cheer at the camera
        if (winFlag) winFlag.scale.setScalar(Math.min(1, winT * 2.5));   // flag plants itself with a pop
        if (winT > .9 && !cheer2) { cheer2 = true; kid.cheer(); api.sfx('pop'); }
        if (level.night) { waveT -= dt; if (waveT < 0) { waveT = 1.2; kid.wave(); } }   // the builder waves at the moon
        fireworks(dt, level.castle ? 2 : 1);
        if (winT > 2.8) api.win();
      }
      // build hint: levels 1-4 always; level 5+ only after 6 s without placing (gentle help)
      const h = nextHint();
      const showHint = !!h && !won && (index < 4 || t - lastPlaceT > 6);
      hintMesh.visible = showHint;
      hintFrame.visible = showHint;
      hArrow.visible = showHint;
      if (showHint) {
        hintMesh.position.set(colX(h.c), rowY(h.r), 0);
        const p = 1 + Math.sin(t * 3.2) * .06;
        hintMesh.scale.set(p, p, p);
        hintMat.opacity = .3 + Math.sin(t * 3.2) * .12;
        hintFrame.position.copy(hintMesh.position); hintFrame.scale.set(p, p, p);
        hintFrame.material.opacity = .55 + Math.sin(t * 3.2) * .4;
        hArrow.position.set(colX(h.c), rowY(h.r) + .62 + Math.abs(Math.sin(t * 3.6)) * .22, 0);
      }
      // extras (surprises — none of them ever block the build or the bot)
      wind(dt);
      driftClouds(t);
      birds(dt);
      balloonTick(dt);
      sparkleTrail(dt);
      partyTick(dt);
      if (secret) {
        secret.position.y = rowY(0) + H / 2 + .28 + Math.sin(t * 2.5) * .06;
        secret.rotation.y = t * 1.5;
        if (Math.hypot(K.x - secret.position.x, K.row * H - secret.position.y) < 1.1) findSecret();
      }
      if (driftCloud) driftCloud.position.x = Math.sin(t * .35) * 3;
      if (nightFx) nightFx.update(t);
      if (moonFx) moonFx.update(t);
      if (windmill) windmill.userData.blades.rotation.z -= dt * 2;
      for (const r of rests) {
        // the rest flag pops up with the first brick on its column and rides the staircase up
        if (!r.flag.visible && top[r.col] >= 0) r.flag.visible = true;
        if (r.flag.visible) {
          r.flag.position.set(colX(r.col) + .28, rowY(top[r.col]) + H / 2 - .06, .5);
          r.flag.userData.cloth.rotation.y = Math.sin(t * 3) * .3;
        }
      }
      if (butterfly) {
        const u = butterfly.userData; u.t += dt;
        u.w1.rotation.y = Math.sin(u.t * 18) * .7; u.w2.rotation.y = -Math.sin(u.t * 18) * .7;
        if (!u.landed) {
          const tgt = new THREE.Vector3(colX(THREE.MathUtils.clamp(K.col + dir, 0, COLS - 1)) + .4, K.row * H + 1.3, .8);
          butterfly.position.lerp(tgt, dt * 1.5);
          butterfly.position.y += Math.sin(u.t * 8) * .015;
          if (butterfly.position.distanceTo(tgt) < .3) u.landed = true;
        }
      }
      // camera: keep the kid AND the goal flag island in frame — look at their midpoint,
      // distance grows with their separation (clamped). Then nudge the camera target until the
      // kid projects inside the UI safe area (x 15–75 %, y 20–70 % of the screen, measured
      // from the bottom) — the tray and HUD live there, and the kid is the star.
      {
        const sep = Math.abs(K.x - gcx);
        _camT.set((K.x + gcx) / 2, (K.row * H + .7 + rowY(goalStand) + 1.3) / 2 + .3, 0);
        _camP.set(_camT.x, _camT.y + 1 + sep * .1, THREE.MathUtils.clamp(7.2 + sep * .45, 8.6, 13));
        api.camera.position.lerp(_camP, .06);
        api.camera.lookAt(_camT);
        // safe-area nudge (kid has priority; goal is only softly preferred by the base framing)
        _v3.copy(kid.object.position); _v3.y += .5;
        _v3.project(api.camera);
        const dist = api.camera.position.distanceTo(_camT);
        const vh = 2 * dist * Math.tan(api.camera.fov * Math.PI / 360), vw = vh * api.camera.aspect;
        const SX0 = -.7, SX1 = .5, SY0 = -.6, SY1 = .4;   // ndc bounds of the safe area
        if (_v3.x < SX0) { const d = (SX0 - _v3.x) * vw / 2; _camT.x -= d; api.camera.position.x -= d; }
        else if (_v3.x > SX1) { const d = (_v3.x - SX1) * vw / 2; _camT.x += d; api.camera.position.x += d; }
        if (_v3.y < SY0) { const d = (SY0 - _v3.y) * vh / 2; _camT.y -= d; api.camera.position.y -= d; }
        else if (_v3.y > SY1) { const d = (_v3.y - SY1) * vh / 2; _camT.y += d; api.camera.position.y += d; }
        api.camera.lookAt(_camT);
        // win: zoom in on the happy face for the last second
        if (won && winT > 1.8) {
          const head = _v3.copy(kid.object.position); head.y += 1.15;
          _camT.copy(head);
          _camP.set(head.x, head.y + .1, head.z + 3);
          api.camera.position.lerp(_camP, .1);
          api.camera.lookAt(_camT);
        }
      }
      api.setHud('⛰️ ' + Math.min(level.goalUp, Math.max(0, K.row - 1)) + ' / ' + level.goalUp + '   🧱 ' + used);
    },
    autoplay() {
      botTick();
      return { x: 0, y: 0, action: false };
    },
  };
}

startGame({
  id: 'cloud-stacker', title: 'Cloud Stacker', icon: '🧱', action: null, joystick: true, levels, build,
});
