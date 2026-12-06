import { THREE as T } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { HALF } from './levels.js';

// Everything cozy around the edges of the room + small ambient effects.
// Call inside build() before the balls spawn (it adds collision footprints via solid()).
// Returns { update(dt, time, balls) } — call every frame.
export function buildDecor(scene, std, mesh, solid, rand, night = false) {
  // soft warm fills from both sides so neither side wall looks grey-brown and gloomy
  // (at night: dim cool moonlight instead)
  for (const sx of [-9, 9]) {
    const fill = new T.DirectionalLight(night ? 0x8a93c9 : 0xfff1de, night ? .75 : 2.6);
    fill.position.set(sx, 2.5, 2); scene.add(fill);
  }

  // ---------- framed cat picture on the left wall ----------
  const woodMat = std(0x8a5a33, { roughness: .5 });
  const pic = new T.Group(); pic.position.set(-HALF + .12, 3.1, -3.5); pic.rotation.y = Math.PI / 2; scene.add(pic);
  mesh(new RoundedBoxGeometry(1.7, 2.1, .12, 2, .05), woodMat, 0, 0, 0, pic);
  mesh(new T.BoxGeometry(1.4, 1.8, .06), std(0xfdf6e3, { roughness: .9 }), 0, 0, .05, pic);
  const paint = std(0xe8963a, { roughness: .9 });
  const painted = mesh(new T.SphereGeometry(.5, 12, 10), paint, 0, -.12, .1, pic); painted.scale.z = .15;
  for (const s of [-1, 1]) {
    const ear = mesh(new T.ConeGeometry(.18, .32, 4), paint, s * .32, .4, .1, pic); ear.scale.z = .4;
    const eye = mesh(new T.SphereGeometry(.05, 6, 5), std(0x4a4038), s * .18, -.02, .18, pic); eye.scale.z = .4;
  }

  // ---------- floating shelf with a plant + colorful books (left wall) ----------
  const shelf = new T.Group(); shelf.position.set(-HALF + .5, 0, -7.2); scene.add(shelf);
  mesh(new T.BoxGeometry(.95, .12, 2.6), woodMat, 0, 2.5, 0, shelf);
  mesh(new T.CylinderGeometry(.3, .24, .42, 10), std(0xd96c3f), 0, 2.77, -.8, shelf);
  const leafMat = std(0x5f9e4f, { roughness: .7 });
  for (const [ox, oy, oz, s] of [[0, .12, 0, .3], [.2, -.02, .12, .2], [-.17, 0, -.1, .19]])
    mesh(new T.SphereGeometry(s, 8, 6), leafMat, ox, 3.02 + oy, -.8 + oz, shelf);
  const shelfBooks = new T.InstancedMesh(new T.BoxGeometry(.5, .7, .16), std(0xffffff), 3);
  const sbm = new T.Matrix4(), sbc = new T.Color();
  [0x4d9de0, 0xe2574c, 0xf5c74a].forEach((c, i) => {
    sbm.identity().setPosition(0, 2.91, .45 + i * .2);
    shelfBooks.setMatrixAt(i, sbm); shelfBooks.setColorAt(i, sbc.setHex(c));
  });
  shelf.add(shelfBooks);

  // ---------- small round floor cushions tucked near the back/side walls (never in front of the camera) ----------
  const cushGeo = new T.SphereGeometry(.72, 14, 10);
  for (const [cx, cz, col] of [[-10.8, -11.2, 0xf2a0b5], [.6, -12.4, 0xf5c74a], [12.2, -4.5, 0xf2a0b5]]) {
    const c = mesh(cushGeo, std(col, { roughness: .95 }), cx, .28, cz);
    c.scale.y = .42; // squashed disc = little round floor cushion
    mesh(new T.SphereGeometry(.09, 6, 5), std(0xffffff, { roughness: .9 }), cx, .56, cz); // button tuft
    solid(cx, cz, 1.3, 1.3);
  }

  // ---------- toy mouse (not solid — the kitten can nudge past it) ----------
  const mouse = new T.Group(); mouse.position.set(4.6, 0, 8.4); mouse.rotation.y = -1.2; scene.add(mouse);
  const mm = std(0xb9b2c9, { roughness: .9 });
  const mbody = mesh(new T.SphereGeometry(.3, 10, 8), mm, 0, .24, 0, mouse); mbody.scale.set(1, .85, 1.35);
  for (const s of [-1, 1]) mesh(new T.SphereGeometry(.13, 8, 6), std(0xe9c9d4), s * .16, .44, -.1, mouse);
  const mtail = mesh(new T.TorusGeometry(.22, .025, 5, 10, Math.PI), std(0xe9c9d4), 0, .26, -.42, mouse);
  mtail.rotation.set(0, Math.PI / 2, -.4);

  // ---------- sunbeam patch on the front floor + dust sparkles floating in it ----------
  const patchMat = new T.MeshBasicMaterial({ color: 0xfff3c0, transparent: true, opacity: .5, depthWrite: false });
  const patch = mesh(new T.PlaneGeometry(5.5, 7), patchMat, 4.5, .018, 8);
  patch.rotation.x = -Math.PI / 2; patch.rotation.z = .35;
  patch.visible = !night; // no sunbeam after dark — the dust motes become fireflies instead
  const dust = new T.InstancedMesh(new T.SphereGeometry(.05, 5, 4),
    new T.MeshBasicMaterial({ color: night ? 0xffdf6e : 0xfffbe0, transparent: true, opacity: .85, depthWrite: false }), 16);
  dust.frustumCulled = false; scene.add(dust);
  const dseed = [];
  for (let i = 0; i < 16; i++) dseed.push(night
    ? [(rand() - .5) * 22, .5 + rand() * 2.6, (rand() - .5) * 22, rand() * 10] // fireflies all over the room
    : [4.5 + (rand() - .5) * 4.5, .7 + rand() * 2.6, 8 + (rand() - .5) * 5.5, rand() * 10]);
  const dm = new T.Matrix4();

  // ---------- fluffy fiber trail: tiny particles shed by fast-rolling balls ----------
  const fibers = new T.InstancedMesh(new T.SphereGeometry(.06, 5, 4), std(0xfff8ee, { roughness: 1 }), 72);
  fibers.frustumCulled = false; scene.add(fibers);
  const fib = Array.from({ length: 72 }, () => ({ life: -1, x: 0, y: 0, z: 0 }));
  const fm = new T.Matrix4();
  for (let i = 0; i < 72; i++) { fm.makeScale(0, 0, 0); fibers.setMatrixAt(i, fm); }

  return {
    update(dt, time, balls) {
      // dust motes drift and twinkle inside the sunbeam
      for (let i = 0; i < 16; i++) {
        const [bx, by, bz, ph] = dseed[i];
        const s = .7 + Math.sin(time * 3 + ph * 2) * .35;
        dm.makeScale(s, s, s).setPosition(
          bx + Math.sin(time * .5 + ph) * .4, by + Math.sin(time * .7 + ph * 2) * .5, bz + Math.cos(time * .4 + ph) * .4);
        dust.setMatrixAt(i, dm);
      }
      dust.instanceMatrix.needsUpdate = true;
      // fibers: shed behind fast balls, float up a bit, shrink away
      for (const b of balls) {
        if (b.caught || b.delivered || b.hidden) continue;
        if (Math.hypot(b.vx, b.vz) > 2.2 && Math.random() < dt * 18) {
          const f = fib.find(f => f.life < 0);
          if (f) { f.life = .45; f.x = b.x + (Math.random() - .5) * .6; f.y = .1 + Math.random() * .25; f.z = b.z + (Math.random() - .5) * .6; }
        }
      }
      for (let i = 0; i < 72; i++) {
        const f = fib[i];
        if (f.life > 0) {
          f.life -= dt; f.y += dt * .35;
          const s = Math.max(f.life / .45, 0);
          fm.makeScale(s, s, s).setPosition(f.x, f.y, f.z);
        } else fm.makeScale(0, 0, 0);
        fibers.setMatrixAt(i, fm);
      }
      fibers.instanceMatrix.needsUpdate = true;
    },
  };
}