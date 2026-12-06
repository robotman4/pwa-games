// Hidden surprises & rare moments: tap-the-truck dance, a rare sky event
// (hot-air balloon or shooting star, ~once per 3 levels), the secret golden
// star with its sparkle trail, and the all-3-stars menu party.
// Everything here is cosmetic: it never blocks winning or slows the bot.
import { THREE } from '../../shared/engine.js';
import { SPH, SPH_TINY, CYL, TOR, CONE, CONE12, mergeMesh, M4, VCMAT, mat } from './art.js';

const RAINBOW = [0xff2244, 0xff8800, 0xffee00, 0x22cc44, 0x2288ff, 0x8844ff];
const GOLD = [0xffd700, 0xffee88, 0xffffff];
const GLOWMAT = new THREE.MeshBasicMaterial({ color: 0xffee66 }); // shooting star (module-level: no shader recompile)

// ---------- cute hot-air balloon: striped envelope + wicker basket, ONE draw call ----------
export function makeBalloon() {
  const g = new THREE.Group();
  g.add(mergeMesh([
    { geo: SPH, color: 0xff6699, mat: M4(0, 3.4, 0, 1.7, 2, 1.7) },                      // envelope
    { geo: TOR, color: 0xffdd33, mat: M4(0, 3.3, 0, 1.68, 1.68, 1.68, Math.PI / 2) },    // yellow equator band
    { geo: TOR, color: 0x44aaff, mat: M4(0, 4.7, 0, 1.15, 1.15, 1.15, Math.PI / 2) },    // blue upper band
    { geo: CYL, color: 0x8a5c34, mat: M4(0, .5, 0, .42, .5, .42) },                      // basket
    { geo: CYL, color: 0xc9a86a, mat: M4(0, .78, 0, .5, .07, .5) },                      // basket rim
    { geo: CYL, color: 0x664422, mat: M4(-.28, 1.5, 0, .03, 1.5, .03, 0, 0, .12) },      // ropes
    { geo: CYL, color: 0x664422, mat: M4(.28, 1.5, 0, .03, 1.5, .03, 0, 0, -.12) },
  ], VCMAT));
  return g;
}

// ---------- rare sky event: rolls ~1 level in 3, then a balloon floats by or a star streaks ----------
export function makeSkyEvent() {
  if (Math.random() > .34) return null; // most levels stay quiet: about once per 3 levels
  const kind = Math.random() < .5 ? 'balloon' : 'star';
  let delay = 4 + Math.random() * 8; // happens a few seconds into the level
  let t = -1, obj = null;
  const sparkles = [];
  const kill = (m) => { if (m) { obj.parent?.remove(obj); obj = null; } };
  return {
    update(dt, api, truck) {
      // fade the shooting-star trail regardless of phase
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i]; s.life -= dt * 1.2;
        s.mesh.scale.setScalar(Math.max(.01, .14 * s.life));
        if (s.life <= 0) { api.scene.remove(s.mesh); sparkles.splice(i, 1); }
      }
      if (t < 0) { // waiting for the moment
        delay -= dt;
        if (delay > 0) return;
        t = 0;
        if (kind === 'balloon') {
          obj = makeBalloon();
          obj.position.set(truck.position.x - 45, 15, truck.position.z - 10);
          api.scene.add(obj);
          api.sfx('whoosh'); api.melody([523, 659, 784], .12); // gentle rising "surprise!"
        } else {
          obj = new THREE.Mesh(SPH_TINY, GLOWMAT);
          obj.scale.setScalar(.3);
          obj.position.set(truck.position.x + 50, 30, truck.position.z - 25);
          api.scene.add(obj);
          api.sfx('whoosh'); api.melody([1568, 2093], .08); // high twinkle
        }
        return;
      }
      t += dt;
      if (!obj) return;
      if (kind === 'balloon') {
        obj.position.x += dt * 4.5; // lazy drift across the sky
        obj.position.y += Math.sin(t * 1.4) * dt * .6;
        obj.rotation.y = Math.sin(t * .7) * .2;
        if (t > 16) { kill(); }
      } else { // shooting star: fast streak with a fading sparkle trail
        obj.position.x -= dt * 26; obj.position.y -= dt * 11;
        if (t < 1.6 && Math.random() < dt * 30) {
          const m = new THREE.Mesh(SPH_TINY, GLOWMAT);
          m.position.copy(obj.position); m.scale.setScalar(.14);
          api.scene.add(m); sparkles.push({ mesh: m, life: 1 });
        }
        if (t > 2.4) { kill(); }
      }
    },
  };
}

// ---------- secret golden star (later levels): tap or drive into it for a big surprise ----------
export function makeSecretStar() {
  const g = new THREE.Group(); // two cones = one chunky 3D sparkle star + bright core
  g.add(mergeMesh([
    { geo: CONE, color: 0xffd700, mat: M4(0, 0, 0, .42, .68, .42) },
    { geo: CONE, color: 0xffd700, mat: M4(0, 0, 0, .42, .68, .42, Math.PI) },
    { geo: SPH, color: 0xfff2a8, mat: M4(0, 0, 0, .18) },
  ]));
  return g;
}

// ---------- golden sparkle trail behind the truck for the rest of the level ----------
export function makeGoldenTrail(api) {
  let on = false, acc = 0;
  const sparks = [];
  const TRAILMAT = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: .9 });
  return {
    lightUp() { on = true; },
    update(dt, truck) {
      if (on && sparks.length < 8) { // trail one tiny gold star per ~.12 s from the truck bed
        acc -= dt;
        if (acc <= 0) {
          acc = .12;
          const m = new THREE.Mesh(SPH_TINY, TRAILMAT);
          m.position.copy(truck.localToWorld(new THREE.Vector3((Math.random() - .5) * 1.6, 2.2 + Math.random(), 1 + Math.random())));
          api.scene.add(m); sparks.push({ mesh: m, life: 1 });
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.life -= dt * 1.1;
        s.mesh.position.y += dt * 1.2;
        s.mesh.material.opacity = Math.max(0, s.life) * .9;
        s.mesh.scale.setScalar(Math.max(.01, .12 * s.life));
        if (s.life <= 0) { api.scene.remove(s.mesh); sparks.splice(i, 1); }
      }
    },
  };
}

// ---------- party hat for the menu celebration: clipped onto the truck's cab ----------
export function makePartyHat(truck) {
  const hat = new THREE.Group(); hat.position.set(.35, 2.95, -.55); hat.rotation.z = -.25;
  hat.add(mergeMesh([
    { geo: CONE12, color: 0xff5599, mat: M4(0, .35, 0, .32, .7, .32) },
    { geo: TOR, color: 0xffdd33, mat: M4(0, .12, 0, .26, .26, .26, Math.PI / 2) },
    { geo: SPH, color: 0xffdd33, mat: M4(0, .74, 0, .13) },
  ], VCMAT));
  hat.visible = false; truck.add(hat);
  return hat;
}

export { RAINBOW, GOLD };