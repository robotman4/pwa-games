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
