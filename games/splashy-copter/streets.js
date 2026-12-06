// Decorative street life: toy cars cruising the roads and birds circling the town.
// Wheels and bird parts are instanced to keep draw calls low.
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';

// Street builder for the harbor town (level 11): the same toy-town street style as the
// town levels — asphalt road with white dashes, light grey cobble sidewalks — plus a
// seaside promenade along the beach with lamp posts and benches facing the water, and
// little flower gardens. The sea lies at −z; everything instanced to keep draw calls low.
export function buildHarborStreets(THREE, scene, { S }) {
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const set = (im, i, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => {
    dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
  };

  // asphalt main road between the two rows of houses (z = −1)
  const road = new THREE.Mesh(new THREE.PlaneGeometry(44, 2.6).rotateX(-Math.PI / 2), S(0x8f9096));
  road.position.set(0, .02, -1); road.receiveShadow = true; scene.add(road);
  // white dashed centre line
  const NX = 16;
  const dashIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.3, .28).rotateX(-Math.PI / 2),
    S(0xffffff, { emissive: 0x444444 }), NX);
  dashIM.frustumCulled = false;
  for (let i = 0; i < NX; i++) set(dashIM, i, -20 + i * (40 / (NX - 1)), .035, -1);
  scene.add(dashIM);
  // light grey cobble sidewalks along both edges of the road (+ thin darker cobble lines)
  const sideIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .1, 1), S(0xd9d4c7), 2);
  sideIM.receiveShadow = true; sideIM.frustumCulled = false;
  set(sideIM, 0, 0, .05, -2.85, 44, 1, .9);
  set(sideIM, 1, 0, .05, .55, 44, 1, .9);
  scene.add(sideIM);
  const cobIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(44, .07).rotateX(-Math.PI / 2), S(0xb9b3a4), 4);
  cobIM.frustumCulled = false;
  [[-2.85, -.33], [-2.85, .33], [.55, -.33], [.55, .33]].forEach(([z, o], i) => set(cobIM, i, 0, .105, z + o));
  scene.add(cobIM);

  // seaside promenade: a warm paved walk along the beach
  const prom = new THREE.Mesh(new THREE.BoxGeometry(44, .1, 3.2), S(0xefe3c8));
  prom.position.set(0, .05, -8.7); prom.receiveShadow = true; scene.add(prom);

  // lamp posts with warm glowing bulbs along the promenade
  const LAMPX = [-16, -8, 0, 8, 16];
  const poleIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .1, 2.3, 8), S(0x3c3c46), LAMPX.length);
  const bulbIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.2, 10, 8),
    S(0xfff0b0, { emissive: 0xffc94d, emissiveIntensity: 1.4 }), LAMPX.length);
  poleIM.frustumCulled = bulbIM.frustumCulled = false;
  LAMPX.forEach((x, i) => { set(poleIM, i, x, 1.15, -9.8); set(bulbIM, i, x, 2.4, -9.8); });
  scene.add(poleIM, bulbIM);

  // benches facing the sea (backs on the landward side)
  const BENCHX = [-12.5, -4.5, 3.5, 11.5];
  const seatIM = new THREE.InstancedMesh(new RoundedBoxGeometry(1.8, .16, .6, 2, .06), S(0xb98a5a), BENCHX.length);
  const backIM = new THREE.InstancedMesh(new RoundedBoxGeometry(1.8, .5, .12, 2, .05), S(0xb98a5a), BENCHX.length);
  seatIM.frustumCulled = backIM.frustumCulled = false;
  BENCHX.forEach((x, i) => { set(seatIM, i, x, .5, -9.4); set(backIM, i, x, .82, -9.14); });
  scene.add(seatIM, backIM);

  // little flower gardens in the park strip behind the second row of houses
  const GARDENS = [[-12, 6.6], [-4, 6.6], [4, 6.6], [12, 6.6]];
  const garIM = new THREE.InstancedMesh(new RoundedBoxGeometry(3.4, .12, 2.2, 2, .05), S(0x6cc04a, { roughness: .8 }), GARDENS.length);
  garIM.frustumCulled = false;
  GARDENS.forEach(([x, z], i) => set(garIM, i, x, .05, z));
  scene.add(garIM);
  const FLOWERS = [0xff8fb8, 0xffffff, 0xff5566, 0xffd23f];
  const flIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.14, 6, 5), S(0xffffff), GARDENS.length * 4);
  flIM.frustumCulled = false;
  GARDENS.forEach(([x, z], i) => {
    for (let k = 0; k < 4; k++) {
      set(flIM, i * 4 + k, x + (k - 1.5) * .7, .22, z + (k % 2 ? .4 : -.4));
      flIM.setColorAt(i * 4 + k, col.setHex(FLOWERS[(i + k) % FLOWERS.length]));
    }
  });
  flIM.instanceColor.needsUpdate = true;
  scene.add(flIM);
}

export function makeCars(THREE, scene, { N, PITCH, HALF, rand, S }) {
  const cars = [];
  const carBodyGeo = new THREE.BoxGeometry(1.3, .45, .7);
  const wheelGeo = new THREE.CylinderGeometry(.16, .16, .12, 10).rotateZ(Math.PI / 2);
  const wheelMat = S(0x333333);
  const CAR_COLS = [0xff8a80, 0x82b3ff, 0xfff176, 0xa5d6a7, 0xffcc80];
  const wheelIM = new THREE.InstancedMesh(wheelGeo, wheelMat, 20);
  wheelIM.frustumCulled = false; scene.add(wheelIM);
  const OFFS = [[-.4, .38], [.4, .38], [-.4, -.38], [.4, -.38]];
  const dm = new THREE.Object3D(), wm = new THREE.Matrix4();
  const setWheels = () => {
    cars.forEach((car, ci) => {
      dm.position.copy(car.g.position); dm.rotation.set(0, car.g.rotation.y, 0); dm.scale.setScalar(1);
      dm.updateMatrix();
      OFFS.forEach(([wx, wz], wi) => {
        wm.makeTranslation(wx, .16, wz).premultiply(dm.matrix);
        wheelIM.setMatrixAt(ci * 4 + wi, wm);
      });
    });
    wheelIM.instanceMatrix.needsUpdate = true;
  };
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(carBodyGeo, S(CAR_COLS[i])); body.castShadow = true; body.position.y = .35;
    g.add(body);
    const vert = i % 2 === 0;
    const line = (Math.floor(rand(0, N + 1)) - N / 2) * PITCH + rand(-.6, .6);
    const dir = Math.random() < .5 ? 1 : -1;
    g.position.set(vert ? line : rand(-HALF, HALF), 0, vert ? rand(-HALF, HALF) : line);
    if (!vert) g.rotation.y = Math.PI / 2;
    scene.add(g);
    cars.push({ g, vert, dir, sp: rand(1.5, 2.5) });
  }
  setWheels();
  return dt => {
    for (const car of cars) {
      const a = car.vert ? 'z' : 'x';
      car.g.position[a] += car.dir * car.sp * dt;
      if (car.g.position[a] > HALF + 4) car.g.position[a] = -HALF - 4;
      if (car.g.position[a] < -HALF - 4) car.g.position[a] = HALF + 4;
    }
    setWheels();
  };
}

export function makeBirds(THREE, scene, count, { rand, S, FLY_H }) {
  const birdGeo = new THREE.SphereGeometry(.45, 10, 8);
  const wingGeo = new THREE.BoxGeometry(1.1, .08, .5);
  const wingMat = S(0xffffff);
  const n = Math.max(1, count);
  const bodyIM = new THREE.InstancedMesh(birdGeo, wingMat, n);
  const wlIM = new THREE.InstancedMesh(wingGeo, wingMat, n);
  const wrIM = new THREE.InstancedMesh(wingGeo, wingMat, n);
  for (const im of [bodyIM, wlIM, wrIM]) {
    im.castShadow = true; im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(im);
  }
  const birds = [];
  for (let i = 0; i < count; i++) {
    birds.push({ a: (i / count) * Math.PI * 2, r: rand(8, 14), sp: rand(.25, .45) * (i % 2 ? 1 : -1), cx: rand(-6, 6), cz: rand(-6, 6) });
  }
  const dm = new THREE.Object3D(), wd = new THREE.Object3D(), mw = new THREE.Matrix4();
  return (dt, time, copterPos, onHit, onBump) => {
    birds.forEach((b, i) => {
      b.a += b.sp * dt;
      const x = b.cx + Math.cos(b.a) * b.r, z = b.cz + Math.sin(b.a) * b.r;
      const yaw = -b.a - Math.PI / 2 * Math.sign(b.sp);
      dm.position.set(x, FLY_H, z); dm.rotation.set(0, yaw, 0); dm.scale.setScalar(1);
      dm.updateMatrix(); bodyIM.setMatrixAt(i, dm.matrix);
      const flap = Math.sin(time * 10 + b.a) * .6;
      wd.position.set(-.75, 0, 0); wd.rotation.set(0, 0, flap); wd.updateMatrix();
      mw.multiplyMatrices(dm.matrix, wd.matrix); wlIM.setMatrixAt(i, mw);
      wd.position.set(.75, 0, 0); wd.rotation.set(0, 0, -flap); wd.updateMatrix();
      mw.multiplyMatrices(dm.matrix, wd.matrix); wrIM.setMatrixAt(i, mw);
      const d = Math.hypot(x - copterPos.x, FLY_H - copterPos.y, z - copterPos.z);
      if (d < 1.8 && onHit()) onBump(copterPos);
    });
    bodyIM.instanceMatrix.needsUpdate = wlIM.instanceMatrix.needsUpdate = wrIM.instanceMatrix.needsUpdate = true;
  };
}