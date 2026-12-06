// Cute chibi families waiting by each house: a parent + a little kid.
// They look at the truck when it approaches, wave when it's near, and cheer on delivery.
import { makeChibi } from '../../shared/toys.js';
import { THREE } from '../../shared/engine.js';

const SKINS = [0xffd9b8, 0xf5c08a, 0xc98d5e, 0x9a6242, 0xffe3c8];
const SHIRTS = [0xff7aa2, 0x66aaff, 0xffcc44, 0x55ddaa, 0xcc77ee, 0xff8844, 0x88dd33];
const PANTS = [0x5aa9ff, 0x8a6238, 0x445566, 0xcc8855, 0x6677aa];
const HAIRS = [0x6b3e26, 0x2f2620, 0xc9a24a, 0x8a4a2a, 0x4a3626, 0x7a3030];
const pick = (rnd, a) => a[(rnd() * a.length) | 0];

/** makeFamily(scene, x, z, facingY, rnd) → { group, members, cheer(), update(dt, truckPos|null) } */
export function makeFamily(scene, x, z, facingY, rnd) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = facingY; scene.add(g);
  const mk = (px, pz, s) => {
    const c = makeChibi({
      skin: pick(rnd, SKINS), shirt: pick(rnd, SHIRTS), pants: pick(rnd, PANTS),
      hat: null, hair: pick(rnd, HAIRS),
    });
    c.object.position.set(px, 0, pz); c.object.scale.setScalar(s);
    g.add(c.object); return c;
  };
  const parent = mk(-.95, 0, 1), kid = mk(.8, .45, .7);
  const members = [parent, kid];
  const wp = new THREE.Vector3();
  let waveT = 0;
  return {
    group: g, members,
    cheer() { members.forEach(m => m.cheer()); },
    update(dt, truckPos) {
      waveT -= dt;
      let near = false;
      if (truckPos) {
        g.getWorldPosition(wp);
        const d = Math.hypot(truckPos.x - wp.x, truckPos.z - wp.z);
        near = d < 9;
        members.forEach(m => m.lookAt(near || d < 14 ? truckPos : null));
        if (near && waveT <= 0) { members.forEach(m => m.wave()); waveT = 2.2; }
      } else members.forEach(m => m.lookAt(null));
      members.forEach(m => m.update(dt));
    },
  };
}