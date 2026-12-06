import { THREE as T } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';

// ---------- level 9: the room at evening ----------
// Warm lamp light pools: ONE real point light + bright emissive lamp shades + soft glowing floor circles.
// Plus: a sleepy dog snoozing on a blanket, snoring with floating "z" bubbles.
export function buildNight(scene, std, mesh, solid) {
  // two little floor lamps — only the left one carries the real light
  const poleMat = std(0x8a5a33, { roughness: .6 });
  const shadeMat = new T.MeshStandardMaterial({
    color: 0xffe0b0, emissive: 0xffa64d, emissiveIntensity: 1.5,
    roughness: .5, side: T.DoubleSide,
  });
  const poolMat = new T.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: .42, depthWrite: false });
  const lamp = (x, z) => {
    mesh(new T.CylinderGeometry(.06, .09, 3.3, 8), poleMat, x, 1.65, z);
    mesh(new T.CylinderGeometry(.5, .85, .95, 12, 1, true), shadeMat, x, 3.55, z);
    for (const [r, y] of [[2.7, .03], [1.4, .045]]) { // soft glowing floor circle (two-tone pool)
      const c = mesh(new T.CircleGeometry(r, 20), poolMat, x, y, z);
      c.rotation.x = -Math.PI / 2;
    }
  };
  lamp(-8.5, -9.5); lamp(11.3, -2.5);
  const light = new T.PointLight(0xffc070, 75, 30, 1.7);
  light.position.set(-8.5, 3.5, -9.5); scene.add(light);

  // ---------- a dog curled up asleep on a little blanket, front-right corner ----------
  const dog = new T.Group(); dog.position.set(9.6, 0, 9.2); dog.rotation.y = -.6; scene.add(dog);
  mesh(new RoundedBoxGeometry(2.5, .12, 2.3, 2, .06), std(0x9fb6d8, { roughness: .95 }), 0, .06, 0, dog);
  const fur = std(0xd9a066, { roughness: .85 });
  const body = mesh(new T.SphereGeometry(.62, 12, 10), fur, 0, .45, -.15, dog); body.scale.set(1, .72, 1.3);
  mesh(new T.SphereGeometry(.42, 12, 10), fur, 0, .6, .72, dog); // head, resting forward
  const earMat = std(0xb8813f, { roughness: .9 });
  const ears = [-1, 1].map(s => {
    const e = mesh(new T.SphereGeometry(.2, 8, 6), earMat, s * .3, .82, .55, dog);
    e.scale.set(.5, 1, .8); return e;
  });
  const muz = mesh(new T.SphereGeometry(.2, 8, 6), std(0xf0d9b8, { roughness: .85 }), 0, .48, 1.06, dog);
  muz.scale.set(1, .7, .9);
  mesh(new T.SphereGeometry(.07, 6, 5), std(0x4a4038, { roughness: .4 }), 0, .56, 1.22, dog); // nose
  for (const s of [-1, 1]) mesh(new T.BoxGeometry(.12, .03, .02), std(0x4a4038), s * .17, .68, 1.06, dog); // sleepy closed eyes
  const tail = mesh(new T.TorusGeometry(.2, .07, 6, 10, Math.PI * 1.3), fur, 0, .42, -.95, dog);
  tail.rotation.set(.3, 0, 2.1);
  solid(9.6, 9.2, 2.3, 2.3);

  // "z" bubbles: three puffy z's (three tiny bars each) drifting up from the nose — ONE instanced mesh
  const zb = new T.InstancedMesh(new T.BoxGeometry(.17, .055, .04),
    new T.MeshBasicMaterial({ color: 0xfff6e8, transparent: true, opacity: .85, depthWrite: false }), 9);
  zb.frustumCulled = false; dog.add(zb);
  const zm = new T.Matrix4(), zq = new T.Quaternion(), ze = new T.Euler(), zs = new T.Vector3(), zp = new T.Vector3();

  let pokeT = 0;
  return {
    dog,
    poke() { pokeT = 1; }, // tapped: ears twitch, dog stirs without waking
    update(dt, time) {
      // snore: the body slowly inflates and deflates
      const br = 1 + Math.sin(time * 1.5) * .06;
      body.scale.y = .72 * br;
      body.scale.x = 1 + (br - 1) * .4;
      // lamp flicker: warm and alive, never scary
      const fl = 1 + Math.sin(time * 7.3) * .04 + Math.sin(time * 13.1) * .02;
      shadeMat.emissiveIntensity = 1.5 * fl;
      light.intensity = 75 * fl;
      poolMat.opacity = .42 * fl;
      // ear twitch after a tap
      if (pokeT > 0) {
        pokeT -= dt;
        ears.forEach((e, i) => { e.rotation.z = Math.sin(pokeT * 25 + i * 2) * .5 * Math.max(pokeT, 0); });
      } else ears.forEach(e => { e.rotation.z = 0; });
      // z's drift up, wobble, and shrink away (scale = fade, so one shared material works)
      for (let i = 0; i < 3; i++) {
        const k = (time * .3 + i / 3) % 1;
        const s = (.7 + k * 1.2) * Math.max(1 - k * .8, .05);
        for (let j = 0; j < 3; j++) {
          const oy = j === 0 ? .17 : j === 1 ? 0 : -.17; // top bar / diagonal / bottom bar = a little "z"
          ze.set(0, 0, j === 1 ? .8 : 0);
          zq.setFromEuler(ze);
          zp.set(Math.sin(time * 2 + i) * .1 + (j === 1 ? .04 : 0), 1.2 + k * 1.5 + oy * s, 1.1 + k * .35);
          zs.set(s * (j === 1 ? 1.6 : 1), s, s);
          zm.compose(zp, zq, zs);
          zb.setMatrixAt(i * 3 + j, zm);
        }
      }
      zb.instanceMatrix.needsUpdate = true;
    },
  };
}