// Cute chibi characters shared by all games. Hand-tuned proportions: big head, low big eyes, blush, stubby limbs.
import * as THREE from './vendor/three.module.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .45, metalness: 0, ...extra });
const BLACK = new THREE.MeshStandardMaterial({ color: 0x1b1b2a, roughness: .2 });
const WHITE = new THREE.MeshBasicMaterial({ color: 0xffffff });
const BLUSH = new THREE.MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: .55, depthWrite: false });
const SPH = new THREE.SphereGeometry(1, 24, 16);
const CAP = new THREE.CapsuleGeometry(1, 1, 6, 12);
const DISC = new THREE.CircleGeometry(1, 20);

function part(geo, material, parent, [x, y, z] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m;
}

// A little builder kid. ~1.6 tall, feet at y=0, faces +Z.
// opts: { skin, shirt, pants, hat (color or null), hair }
export function makeChibi(opts = {}) {
  const { skin = 0xffd9b8, shirt = 0xff7aa2, pants = 0x5aa9ff, hat = 0xffd23f, hair = 0x6b3e26 } = opts;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skinM = mat(skin), shirtM = mat(shirt), pantsM = mat(pants);

  // legs + shoes (stubby)
  const legs = [-1, 1].map(s => {
    const pivot = new THREE.Group(); pivot.position.set(s * .13, .32, 0); body.add(pivot);
    part(CAP, pantsM, pivot, [0, -.12, 0], [.1, .08, .1]);
    part(SPH, mat(0x5b4636), pivot, [0, -.27, .04], [.12, .07, .15]);
    return pivot;
  });
  // round body
  const torso = part(SPH, shirtM, body, [0, .5, 0], [.27, .25, .22]);
  part(SPH, pantsM, body, [0, .38, 0], [.26, .14, .21]);
  // arms on shoulder pivots, with round hands
  const arms = [-1, 1].map(s => {
    const pivot = new THREE.Group(); pivot.position.set(s * .27, .62, 0); body.add(pivot);
    part(CAP, shirtM, pivot, [s * .03, -.12, 0], [.07, .07, .07]);
    part(SPH, skinM, pivot, [s * .04, -.25, 0], [.08, .08, .08]);
    pivot.rotation.z = s * .25; return pivot;
  });
  // big head (~55% of height)
  const head = new THREE.Group(); head.position.y = 1.08; body.add(head);
  part(SPH, skinM, head, [0, 0, 0], [.46, .43, .42]);
  part(SPH, mat(hair), head, [0, .1, -.06], [.47, .38, .42]);               // hair cap (back/top)
  const eyes = [-1, 1].map(s => {
    const e = new THREE.Group(); e.position.set(s * .16, -.06, .38); head.add(e);
    part(SPH, BLACK, e, [0, 0, 0], [.075, .095, .04]);
    part(SPH, WHITE, e, [-.022, .035, .03], [.026, .026, .01]);
    part(SPH, WHITE, e, [.02, -.025, .03], [.012, .012, .006]);
    return e;
  });
  [-1, 1].forEach(s => { const b = part(DISC, BLUSH, head, [s * .27, -.17, .335], [.075, .05, 1]); b.rotation.y = s * .45; b.castShadow = false; });
  const smile = part(new THREE.TorusGeometry(.05, .014, 6, 14, Math.PI), BLACK, head, [0, -.2, .405]);
  smile.rotation.z = Math.PI;
  if (hat !== null) { // round hard hat with brim
    part(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(hat, { roughness: .3 }), head, [0, .14, -.02], [.47, .4, .45]);
    part(new THREE.CylinderGeometry(1, 1, 1, 24), mat(hat, { roughness: .3 }), head, [0, .15, .05], [.5, .025, .5]);
  }

  // ---- animation state ----
  let t = Math.random() * 10, blinkT = 2, act = null, actT = 0, walk = 0, lean = 0;
  const look = new THREE.Vector3(), tmp = new THREE.Vector3();
  let lookTarget = null;

  const api = {
    object: root,
    /** Call every frame. speed = how fast it's walking (0..1) to swing legs/arms. */
    update(dt, speed = 0) {
      t += dt; actT += dt;
      // breathing + idle sway
      torso.scale.y = .25 * (1 + Math.sin(t * 2.4) * .03);
      head.position.y = 1.08 + Math.sin(t * 2.4) * .008;
      // blink
      blinkT -= dt; const closed = blinkT < .12;
      eyes.forEach(e => e.scale.y = closed ? .12 : 1);
      if (blinkT < 0) blinkT = 2 + Math.random() * 2.5;
      // walking
      walk += dt * speed * 12;
      const sw = Math.sin(walk) * .6 * Math.min(1, speed * 2);
      legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
      body.position.y = Math.abs(Math.sin(walk)) * .05 * Math.min(1, speed * 2);
      let armL = -sw * .7, armR = sw * .7, armZ = .25;
      // balance lean (arms out when leaning)
      body.rotation.z += (lean - body.rotation.z) * Math.min(1, dt * 6);
      if (Math.abs(lean) > .05) armZ = .25 + Math.min(1.2, Math.abs(lean) * 6);
      // actions
      if (act === 'cheer') { const k = Math.min(1, actT / .15); armZ = .25 + k * 2.3; body.position.y += Math.max(0, Math.sin(actT * 9)) * .25; if (actT > 1.1) act = null; }
      if (act === 'wave') { arms[1].rotation.x = 0; armR = 0; arms[1].rotation.z = 2.4 + Math.sin(actT * 14) * .4; if (actT > 1.4) act = null; }
      if (act === 'wobble') { body.rotation.z = Math.sin(actT * 25) * .25 * (1 - actT / .6); if (actT > .6) act = null; }
      if (act === 'hop') { body.position.y += Math.sin(Math.min(1, actT / .4) * Math.PI) * .45; armZ = 1.2; if (actT > .4) act = null; }
      arms[0].rotation.x = armL; if (act !== 'wave') { arms[1].rotation.x = armR; arms[1].rotation.z = -armZ; }
      arms[0].rotation.z = armZ;
      // look at target (head turns, limited)
      if (lookTarget) {
        root.worldToLocal(tmp.copy(lookTarget));
        look.set(THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -.8, .8), THREE.MathUtils.clamp(-Math.atan2(tmp.y - 1.1, Math.hypot(tmp.x, tmp.z)) * .6, -.4, .4), 0);
      } else look.set(Math.sin(t * .5) * .15, 0, 0);
      head.rotation.y += (look.x - head.rotation.y) * Math.min(1, dt * 5);
      head.rotation.x += (look.y - head.rotation.x) * Math.min(1, dt * 5);
    },
    cheer() { act = 'cheer'; actT = 0; },
    wave() { act = 'wave'; actT = 0; },
    wobble() { act = 'wobble'; actT = 0; },
    hop() { act = 'hop'; actT = 0; },
    /** Lean sideways (radians, e.g. when the tower tilts). Arms go out to balance. */
    setLean(r) { lean = r; },
    /** World-space Vector3 to look at, or null for idle looking around. */
    lookAt(v) { lookTarget = v; },
  };
  return api;
}

// A cute kitten (gray tabby by default). ~0.95 tall, paws at y=0, faces +Z.
// opts: { fur, stripe, belly, eye }
export function makeKitten(opts = {}) {
  const { fur = 0x9c9ca6, stripe = 0x55555f, belly = 0xffffff, eye = 0x8a9a3a } = opts;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const furM = mat(fur, { roughness: .8 }), stripeM = mat(stripe, { roughness: .8 }), bellyM = mat(belly, { roughness: .8 });
  const pink = mat(0xff9fb0);

  const torso = part(SPH, furM, body, [0, .36, 0], [.27, .25, .4]);
  part(SPH, bellyM, body, [0, .33, .2], [.2, .2, .2]);                       // white chest
  [-.18, -.02, .14].forEach(z => {                                            // back stripes
    const s = part(new THREE.TorusGeometry(1, .12, 6, 16, Math.PI), stripeM, body, [0, .37, z], [.27, .26, .25]);
    s.rotation.y = Math.PI / 2; s.rotation.z = 0; s.rotation.x = 0; s.rotation.set(0, Math.PI / 2, 0);
  });
  // legs with white paws
  const legs = [[-.14, .24], [.14, .24], [-.14, -.24], [.14, -.24]].map(([x, z]) => {
    const p = new THREE.Group(); p.position.set(x, .22, z); body.add(p);
    part(CAP, furM, p, [0, -.08, 0], [.075, .06, .075]);
    part(SPH, bellyM, p, [0, -.19, .02], [.085, .05, .1]);
    return p;
  });
  // tail: chain of spheres, sways
  const tail = []; let prev = body;
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group(); g.position.set(0, i ? .085 : .45, i ? 0 : -.36); prev.add(g);
    part(SPH, i === 6 || i % 2 ? stripeM : furM, g, [0, .04, 0], [.07 - i * .004, .07, .07 - i * .004]);
    g.rotation.x = i ? -.12 : -.5; tail.push(g); prev = g;
  }
  // big head
  const head = new THREE.Group(); head.position.set(0, .66, .36); body.add(head);
  part(SPH, furM, head, [0, 0, 0], [.34, .29, .29]);
  part(SPH, bellyM, head, [0, -.1, .2], [.16, .1, .1]);                       // muzzle
  [-1, 1].forEach(s => part(SPH, bellyM, head, [s * .065, -.1, .23], [.075, .065, .06]));
  part(SPH, pink, head, [0, -.055, .285], [.035, .025, .02]);                 // nose
  const mouth = part(new THREE.TorusGeometry(.03, .008, 5, 10, Math.PI), BLACK, head, [0, -.12, .29]); mouth.rotation.z = Math.PI;
  [-.07, 0, .07].forEach(x => part(SPH, stripeM, head, [x, .2, .13], [.022, .07, .03]));   // forehead stripes
  const ears = [-1, 1].map(s => {
    const e = new THREE.Group(); e.position.set(s * .18, .2, .02); e.rotation.z = -s * .35; head.add(e);
    part(new THREE.ConeGeometry(1, 1, 4), furM, e, [0, .08, 0], [.1, .17, .06]);
    part(new THREE.ConeGeometry(1, 1, 4), pink, e, [0, .07, .025], [.06, .12, .03]);
    return e;
  });
  const eyes = [-1, 1].map(s => {
    const e = new THREE.Group(); e.position.set(s * .13, .01, .245); head.add(e);
    part(SPH, mat(eye, { roughness: .2 }), e, [0, 0, 0], [.075, .085, .04]);
    part(SPH, BLACK, e, [0, -.005, .018], [.055, .068, .03]);
    part(SPH, WHITE, e, [-.02, .03, .04], [.024, .024, .01]);
    part(SPH, WHITE, e, [.022, -.025, .04], [.011, .011, .005]);
    return e;
  });
  [-1, 1].forEach(s => { const b = part(DISC, BLUSH, head, [s * .2, -.08, .2], [.045, .03, 1]); b.rotation.y = s * .6; b.castShadow = false; });
  // whiskers
  const wPts = [];
  [-1, 1].forEach(s => [-.02, .015].forEach(dy => wPts.push(new THREE.Vector3(s * .1, -.09 + dy, .27), new THREE.Vector3(s * .32, -.07 + dy * 3, .22))));
  head.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wPts), new THREE.LineBasicMaterial({ color: 0xffffff })));

  let t = Math.random() * 10, blinkT = 2, walk = 0, act = null, actT = 0, stretch = 0, happyT = 0;
  return {
    object: root,
    /** Call every frame; speed 0..1 animates the trot. */
    update(dt, speed = 0) {
      t += dt; actT += dt; happyT -= dt;
      torso.scale.y = .25 * (1 + Math.sin(t * 3) * .03);
      blinkT -= dt; const closed = blinkT < .1 || happyT > 0;
      eyes.forEach(e => e.scale.y = closed ? .15 : 1);
      if (blinkT < 0) blinkT = 2 + Math.random() * 3;
      walk += dt * speed * 14;
      const sw = Math.sin(walk) * .7 * Math.min(1, speed * 2);
      legs[0].rotation.x = sw; legs[3].rotation.x = sw; legs[1].rotation.x = -sw; legs[2].rotation.x = -sw;
      body.position.y = Math.abs(Math.sin(walk)) * .03 * Math.min(1, speed * 2);
      tail.forEach((g, i) => { g.rotation.z = Math.sin(t * 3 - i * .6) * (.12 + speed * .1); });
      ears.forEach((e, i) => { e.rotation.x = Math.max(0, Math.sin(t * 1.3 + i * 2) - .96) * 8; });
      head.rotation.y = Math.sin(t * .7) * .12 * (1 - speed);
      // pounce stretch: crouch (k<0) or stretch (k>0)
      body.scale.set(1 - stretch * .08, 1 - Math.abs(stretch) * .12, 1 + stretch * .35);
      if (act === 'wiggle') { body.rotation.z = Math.sin(actT * 30) * .08; if (actT > .5) { act = null; body.rotation.z = 0; } }
    },
    /** -1 = crouched (about to pounce), 0 = normal, 1 = fully stretched mid-air. */
    setStretch(k) { stretch = k; legs.forEach((l, i) => l.rotation.x = k > 0 ? (i < 2 ? -1.1 : 1.1) * k : l.rotation.x); },
    wiggle() { act = 'wiggle'; actT = 0; },          // butt wiggle before a pounce
    happy(sec = 1) { happyT = sec; },               // ^^ closed happy eyes
    object3d: root,
  };
}
