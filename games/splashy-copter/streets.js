// Decorative street life: toy cars cruising the roads and birds circling the town.
// Wheels and bird parts are instanced to keep draw calls low.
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