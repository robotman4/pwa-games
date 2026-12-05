// Decorative street life: toy cars cruising the roads and birds circling the town.
export function makeCars(THREE, scene, { N, PITCH, HALF, rand, S }) {
  const cars = [];
  const carBodyGeo = new THREE.BoxGeometry(1.3, .45, .7);
  const wheelGeo = new THREE.CylinderGeometry(.16, .16, .12, 10);
  const wheelMat = S(0x333333);
  const CAR_COLS = [0xff8a80, 0x82b3ff, 0xfff176, 0xa5d6a7, 0xffcc80];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(carBodyGeo, S(CAR_COLS[i])); body.castShadow = true; body.position.y = .35;
    g.add(body);
    for (const [wx, wz] of [[-.4, .38], [.4, .38], [-.4, -.38], [.4, -.38]]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.x = Math.PI / 2; w.position.set(wx, .16, wz); g.add(w);
    }
    const vert = i % 2 === 0;
    const line = (Math.floor(rand(0, N + 1)) - N / 2) * PITCH + rand(-.6, .6);
    const dir = Math.random() < .5 ? 1 : -1;
    g.position.set(vert ? line : rand(-HALF, HALF), 0, vert ? rand(-HALF, HALF) : line);
    if (!vert) g.rotation.y = Math.PI / 2;
    scene.add(g);
    cars.push({ g, vert, dir, sp: rand(1.5, 2.5) });
  }
  return dt => {
    for (const car of cars) {
      const ax = car.vert ? 'z' : 'x';
      car.g.position[ax] += car.dir * car.sp * dt;
      if (car.g.position[ax] > HALF + 4) car.g.position[ax] = -HALF - 4;
      if (car.g.position[ax] < -HALF - 4) car.g.position[ax] = HALF + 4;
    }
  };
}

export function makeBirds(THREE, scene, count, { rand, S, FLY_H }) {
  const birdGeo = new THREE.SphereGeometry(.45, 10, 8);
  const wingGeo = new THREE.BoxGeometry(1.1, .08, .5);
  const wingMat = S(0xffffff);
  const birds = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(birdGeo, wingMat); b.castShadow = true; g.add(b);
    const wl = new THREE.Mesh(wingGeo, wingMat); wl.position.x = -.75;
    const wr = new THREE.Mesh(wingGeo, wingMat); wr.position.x = .75;
    g.add(wl, wr); scene.add(g);
    birds.push({ g, wl, wr, a: (i / Math.max(1, count)) * Math.PI * 2, r: rand(8, 14), sp: rand(.25, .45) * (i % 2 ? 1 : -1), cx: rand(-6, 6), cz: rand(-6, 6) });
  }
  return (dt, time, copterPos, onHit, onBump) => {
    for (const b of birds) {
      b.a += b.sp * dt;
      b.g.position.set(b.cx + Math.cos(b.a) * b.r, FLY_H, b.cz + Math.sin(b.a) * b.r);
      b.g.rotation.y = -b.a - Math.PI / 2 * Math.sign(b.sp);
      const flap = Math.sin(time * 10 + b.a) * .6;
      b.wl.rotation.z = flap; b.wr.rotation.z = -flap;
      if (b.g.position.distanceTo(copterPos) < 1.8 && onHit()) onBump(copterPos);
    }
  };
}