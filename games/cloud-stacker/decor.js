// Scenery bits for the finale levels (night sky, smiling moon, flags) — kept out of game.js.
import { THREE } from '../../shared/engine.js';

const sph = new THREE.SphereGeometry(1, 14, 10);

// A little flag: pole + cloth + golden knob. Returns a Group with userData.cloth (for waving).
export function makeFlag(cloth = 0xff4d5a, knob = 0xffc93c, s = 1) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.7, 8), new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: .4 }));
  pole.position.y = .85; g.add(pole);
  const clothM = new THREE.Mesh(new THREE.BoxGeometry(.8, .45, .06), new THREE.MeshStandardMaterial({ color: cloth, roughness: .5 }));
  clothM.position.set(.42, 1.45, 0); g.add(clothM);
  const k = new THREE.Mesh(sph, new THREE.MeshStandardMaterial({ color: knob, roughness: .3 }));
  k.scale.setScalar(.09); k.position.y = 1.75; g.add(k);
  g.scale.setScalar(s);
  g.userData.cloth = clothM;
  return g;
}

// A sky full of tiny twinkling stars (one instanced mesh = one draw call).
export function addStars(scene, n = 70) {
  const m = new THREE.MeshBasicMaterial({ color: 0xfff7d9, transparent: true, opacity: .9 });
  const mesh = new THREE.InstancedMesh(sph, m, n);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.set(-20 + Math.random() * 40, 1 + Math.random() * 17, -12 - Math.random() * 14);
    s.setScalar(.03 + Math.random() * .06);
    mesh.setMatrixAt(i, M.compose(p, q, s));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { update(t) { m.opacity = .68 + Math.sin(t * 1.7) * .25; } };
}

// A big smiling moon with blush cheeks — the finale's best friend. Faces the camera (+Z).
export function addSmileMoon(scene, x, y, z = -4) {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(sph, new THREE.MeshBasicMaterial({ color: 0xfff3c9 }));
  ball.scale.setScalar(.95); g.add(ball);
  const dark = new THREE.MeshBasicMaterial({ color: 0x6b5a3e });
  const blushM = new THREE.MeshBasicMaterial({ color: 0xffb3c1 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(sph, dark); eye.scale.set(.07, .11, .05); eye.position.set(s * .3, .14, .9); g.add(eye);
    const blush = new THREE.Mesh(sph, blushM); blush.scale.set(.13, .07, .04); blush.position.set(s * .5, -.1, .82); g.add(blush);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(.22, .045, 8, 16, Math.PI), dark);
  smile.position.set(0, -.16, .9); smile.rotation.z = Math.PI; g.add(smile);
  g.position.set(x, y, z); scene.add(g);
  return { group: g, update(t) { g.position.y = y + Math.sin(t * .8) * .12; g.rotation.z = Math.sin(t * .5) * .06; } };
}