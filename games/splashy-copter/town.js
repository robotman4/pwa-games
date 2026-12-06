// Cozy toy-town dressing: asphalt streets with dashes + zebra crossings, cobble sidewalks,
// lamp posts, a round plaza with a bobbing fountain and benches, a river with rocks and a
// stone arch bridge, fluffy instanced trees, flower bushes, and a little fire truck that
// patrols the streets. Everything instanced to keep draw calls low.
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';

export function buildTown(THREE, scene, level, { N, PITCH, HALF }) {
  const S = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .55, ...o });
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const evening = !!level.evening;
  const LINE = i => (i - N / 2) * PITCH;                       // road center lines

  // ---------- roads ----------
  const roadGeo = new THREE.PlaneGeometry(PITCH, PITCH * N + PITCH).rotateX(-Math.PI / 2);
  const roadIM = new THREE.InstancedMesh(roadGeo, S(evening ? 0x6f6f7e : 0x8f9096), (N + 1) * 2);
  roadIM.receiveShadow = true; roadIM.frustumCulled = false;
  let ri = 0;
  for (let i = 0; i <= N; i++) for (const vert of [false, true]) {
    dummy.position.set(vert ? 0 : LINE(i), .01, vert ? LINE(i) : 0);
    dummy.rotation.set(0, vert ? Math.PI / 2 : 0, 0); dummy.scale.setScalar(1);
    dummy.updateMatrix(); roadIM.setMatrixAt(ri++, dummy.matrix);
  }
  scene.add(roadIM);

  // white dashed center lines (skipped near intersections, so they never form a "+")
  const dashGeo = new THREE.PlaneGeometry(.28, 1.3).rotateX(-Math.PI / 2);
  const CROSS = [...Array(N + 1)].map((_, i) => LINE(i));
  const nearCross = t => CROSS.some(L => Math.abs(t - L) < 4.4);
  const dashes = [];
  for (let i = 0; i <= N; i++) for (let t = -HALF - 2; t <= HALF + 2; t += 2.6) {
    if (nearCross(t)) continue;
    dashes.push([LINE(i), t, 0], [t, LINE(i), 1]);
  }
  const dashIM = new THREE.InstancedMesh(dashGeo, S(0xffffff, { emissive: 0x444444 }), dashes.length);
  dashIM.frustumCulled = false;
  dashes.forEach(([a, b, vert], i) => {
    dummy.position.set(vert ? a : b, .03, vert ? b : a);
    dummy.rotation.set(0, vert ? 0 : Math.PI / 2, 0); dummy.scale.setScalar(1);
    dummy.updateMatrix(); dashIM.setMatrixAt(i, dummy.matrix);
  });
  scene.add(dashIM);

  // zebra crossings at a few intersections
  const zGeo = new THREE.PlaneGeometry(2.4, .42).rotateX(-Math.PI / 2);
  const zebras = [];
  for (const [zx, zz] of [[4, 4], [-4, -4], [4, -12], [-12, 4], [12, 12], [-20, -4], [-4, 20]]) {
    for (let k = -2; k <= 2; k++) {
      zebras.push([zx + k * .62, zz + 2.4, 0], [zx + k * .62, zz - 2.4, 0],
        [zx + 2.4, zz + k * .62, 1], [zx - 2.4, zz + k * .62, 1]);
    }
  }
  const zebIM = new THREE.InstancedMesh(zGeo, S(0xffffff, { emissive: 0x444444 }), zebras.length);
  zebIM.frustumCulled = false;
  zebras.forEach(([x, z, rot], i) => {
    dummy.position.set(x, .035, z);
    dummy.rotation.set(0, rot ? Math.PI / 2 : 0, 0); dummy.scale.setScalar(1);
    dummy.updateMatrix(); zebIM.setMatrixAt(i, dummy.matrix);
  });
  scene.add(zebIM);

  // light grey cobble sidewalks along both building edges of every street,
  // with thin darker cobble lines running down the middle of each strip
  const sideGeo = new THREE.BoxGeometry(1.3, .12, PITCH * N + PITCH);
  const sides = [];
  for (let i = 0; i <= N; i++) for (const s of [-3.05, 3.05]) sides.push([LINE(i) + s, 0, 1], [0, LINE(i) + s, 0]);
  const sideIM = new THREE.InstancedMesh(sideGeo, S(0xd9d4c7), sides.length);
  sideIM.receiveShadow = true; sideIM.frustumCulled = false;
  sides.forEach(([x, z, alongZ], i) => {
    dummy.position.set(x, .06, z);
    dummy.rotation.set(0, alongZ ? Math.PI / 2 : 0, 0); dummy.scale.setScalar(1);
    dummy.updateMatrix(); sideIM.setMatrixAt(i, dummy.matrix);
  });
  scene.add(sideIM);
  const cobGeo = new THREE.PlaneGeometry(.07, PITCH * N + PITCH).rotateX(-Math.PI / 2);
  const cobIM = new THREE.InstancedMesh(cobGeo, S(0xb9b3a4), sides.length * 2);
  cobIM.frustumCulled = false;
  let ci = 0;
  for (const [x, z, alongZ] of sides) for (const o of [-.33, .33]) {
    dummy.position.set(alongZ ? x + o : x, .125, alongZ ? z : x + o);
    dummy.rotation.set(0, alongZ ? Math.PI / 2 : 0, 0); dummy.scale.setScalar(1);
    dummy.updateMatrix(); cobIM.setMatrixAt(ci++, dummy.matrix);
  }
  scene.add(cobIM);

  // ---------- lamp posts with warm glowing bulbs ----------
  const LAMPS = [[3.1, 3.1], [-3.1, -3.1], [3.1, -12.9], [-12.9, 3.1], [11.9, 3.1], [-3.1, 11.9], [-20.9, -3.1], [3.1, 20.9],
    [-11.9, -20.9], [20.9, -11.9], [20.9, 20.9], [-20.9, 11.9]];
  const poleIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .1, 2.3, 8), S(0x3c3c46), LAMPS.length);
  const bulbIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.2, 10, 8),
    S(0xfff0b0, { emissive: 0xffc94d, emissiveIntensity: evening ? 2.2 : 1.2 }), LAMPS.length);
  poleIM.frustumCulled = bulbIM.frustumCulled = false;
  LAMPS.forEach(([x, z], i) => {
    dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
    dummy.position.set(x, 1.15, z); dummy.updateMatrix(); poleIM.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 2.4, z); dummy.updateMatrix(); bulbIM.setMatrixAt(i, dummy.matrix);
  });
  scene.add(poleIM, bulbIM);

  // ---------- round plaza with fountain + benches (park district, south-west outside the town) ----------
  const PX = -31.5, PZ = -31.5;
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(4.2, 28).rotateX(-Math.PI / 2), S(0xefe3c8));
  plaza.position.set(PX, .04, PZ); plaza.receiveShadow = true; scene.add(plaza);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.2, .18, 8, 28), S(0xd9c9a8));
  rim.rotation.x = Math.PI / 2; rim.position.set(PX, .06, PZ); scene.add(rim);
  // fountain: basin, water disc, column, top bowl + bobbing water spheres
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, .55, 20), S(0xcfc4ae));
  basin.position.set(PX, .3, PZ); basin.castShadow = true; scene.add(basin);
  const fw = new THREE.Mesh(new THREE.CircleGeometry(1.55, 20).rotateX(-Math.PI / 2),
    S(0x55b8ff, { roughness: .15, emissive: 0x113355 }));
  fw.position.set(PX, .5, PZ); scene.add(fw);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, 1.2, 10), S(0xcfc4ae));
  column.position.set(PX, 1, PZ); scene.add(column);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.7, .45, .3, 14), S(0xcfc4ae));
  bowl.position.set(PX, 1.65, PZ); scene.add(bowl);
  const fwDrops = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 6, 4),
    S(0x9fdcff, { transparent: true, opacity: .85 }), 10);
  fwDrops.frustumCulled = false; scene.add(fwDrops);
  // benches facing the fountain
  const benchSeat = new RoundedBoxGeometry(1.8, .16, .6, 2, .06);
  const benchBack = new RoundedBoxGeometry(1.8, .5, .12, 2, .05);
  const seatIM = new THREE.InstancedMesh(benchSeat, S(0xb98a5a), 4);
  const backIM = new THREE.InstancedMesh(benchBack, S(0xb98a5a), 4);
  seatIM.frustumCulled = backIM.frustumCulled = false;
  let bi = 0;
  for (const a of [.6, 2.4, 3.9, 5.6]) {
    const bx = PX + Math.cos(a) * 3.2, bz = PZ + Math.sin(a) * 3.2;
    dummy.rotation.set(0, -a - Math.PI / 2, 0);
    dummy.position.set(bx, .5, bz); dummy.updateMatrix(); seatIM.setMatrixAt(bi, dummy.matrix);
    dummy.position.set(bx + Math.cos(a) * .26, .82, bz + Math.sin(a) * .26); dummy.updateMatrix();
    backIM.setMatrixAt(bi++, dummy.matrix);
  }
  scene.add(seatIM, backIM);

  // ---------- river along the east edge, with rocks + stone arch bridge ----------
  // long enough that it runs off-screen in both directions — no visible end
  const river = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 400).rotateX(-Math.PI / 2),
    S(0x4fb3ff, { roughness: .15, metalness: .1 }));
  river.position.set(36, .02, 0); scene.add(river);
  const ROCKS = 18;
  const rockIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.45, 8, 6), S(0xa8a29a), ROCKS);
  rockIM.frustumCulled = false;
  for (let i = 0; i < ROCKS; i++) {
    const bank = i % 2 ? 33.8 : 37.9;
    dummy.position.set(bank + Math.random() * .6, .12, -26 + (i / ROCKS) * 52 + Math.random());
    dummy.rotation.set(0, Math.random() * 3, 0);
    dummy.scale.set(1, .6 + Math.random() * .4, 1);
    dummy.updateMatrix(); rockIM.setMatrixAt(i, dummy.matrix);
  }
  scene.add(rockIM);
  // arch bridge at z = 8
  const BRZ = 8;
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, .38, 8, 16, Math.PI), S(0xc9c2b4));
  arch.position.set(36, .1, BRZ); scene.add(arch);
  const deck = new THREE.Mesh(new RoundedBoxGeometry(5.6, .3, 2.2, 2, .1), S(0xd8d1c2));
  deck.position.set(36, 1.75, BRZ); deck.castShadow = true; scene.add(deck);
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(5.6, .35, .14), S(0xbdb6a8));
    rail.position.set(36, 2.1, BRZ + s * 1); scene.add(rail);
  }

  // ---------- fluffy round trees (crowns of 6 overlapping spheres, instanced) ----------
  const TREES = 26;
  const spots = [];
  while (spots.length < TREES) {
    const vert = Math.random() < .5;
    const line = LINE(Math.floor(Math.random() * (N + 1)));
    const along = -HALF - 3 + Math.random() * (HALF + 3) * 2;
    const side = (Math.random() < .5 ? -1 : 1) * (3.1 + Math.random() * .8);
    const x = vert ? line + side : along, z = vert ? along : line + side;
    if (x > 32 || (x < -27 && z < -27)) continue;               // keep off the river + plaza
    if (spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 4)) continue;
    spots.push([x, z]);
  }
  const trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.17, .24, 1, 8), S(0x8d6e63), TREES);
  const crownIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), S(0x6cc04a, { roughness: .8 }), TREES * 6);
  trunkIM.frustumCulled = crownIM.frustumCulled = false;
  const treeScales = [];
  spots.forEach(([x, z], i) => {
    const s = .85 + Math.random() * .5;
    treeScales.push(s);
    dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
    dummy.position.set(x, .5 * s, z); dummy.scale.set(s, s, s); dummy.updateMatrix();
    trunkIM.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 6; k++) {
      const a = k / 5 * Math.PI * 2, top = k === 5;
      dummy.position.set(x + (top ? 0 : Math.cos(a) * .55 * s), (1.35 + (top ? .55 : Math.sin(a * 1.7) * .18)) * s,
        z + (top ? 0 : Math.sin(a) * .55 * s));
      dummy.scale.setScalar((top ? .78 : .55 + Math.random() * .15) * s);
      dummy.updateMatrix(); crownIM.setMatrixAt(i * 6 + k, dummy.matrix);
    }
  });
  scene.add(trunkIM, crownIM);

  // ---------- surprise blossoms: a sprayed tree bursts into flowers (1 instanced mesh, hidden until used) ----------
  const BLOOM_PER = 6;
  const BLOOM_COLS = [0xff8fb8, 0xffffff, 0xff5566, 0xffd23f, 0xd9c9ff];
  const bloomIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.14, 6, 5), S(0xffffff), TREES * BLOOM_PER);
  bloomIM.frustumCulled = false; bloomIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < TREES * BLOOM_PER; i++) {
    dummy.rotation.set(0, 0, 0); dummy.position.set(0, -10, 0); dummy.scale.setScalar(0); dummy.updateMatrix();
    bloomIM.setMatrixAt(i, dummy.matrix);
    bloomIM.setColorAt(i, col.setHex(BLOOM_COLS[i % BLOOM_COLS.length]));
  }
  bloomIM.instanceColor.needsUpdate = true;
  scene.add(bloomIM);
  // fixed flower spots on each crown
  const bloomOff = spots.map(([x, z], i) => {
    const s = treeScales[i], out = [];
    for (let k = 0; k < BLOOM_PER; k++) {
      const a = k / BLOOM_PER * Math.PI * 2 + i * 1.7, rr = (.5 + Math.random() * .4) * s;
      out.push([Math.cos(a) * rr, (1.4 + Math.sin(k * 2.3 + i) * .3) * s + .35, Math.sin(a) * rr]);
    }
    return out;
  });
  const blooms = new Array(TREES).fill(0);          // 0 = no flowers, otherwise 0→1 pop animation
  const treeAt = (x, z) => {
    for (let i = 0; i < spots.length; i++) if (Math.hypot(spots[i][0] - x, spots[i][1] - z) < 2) return i;
    return -1;
  };
  const bloomTree = i => {
    if (i < 0 || i >= TREES || blooms[i] > 0) return false;
    blooms[i] = .0001;
    return true;
  };

  // ---------- flower bushes ----------
  const BUSHES = 16;
  const bushIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.5, 10, 8), S(0x58b04a), BUSHES);
  const flowerIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.1, 6, 5), S(0xffffff), BUSHES * 3);
  bushIM.frustumCulled = flowerIM.frustumCulled = false;
  const FLOWERS = [0xff8fb8, 0xffffff, 0xff5566, 0xffd23f];
  for (let i = 0; i < BUSHES; i++) {
    const vert = Math.random() < .5;
    const line = LINE(Math.floor(Math.random() * (N + 1)));
    const along = -HALF + Math.random() * HALF * 2;
    const x = vert ? line + 2.9 : along, z = vert ? along : line + 2.9;
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, .28, z); dummy.scale.set(1.2, .75, 1.2); dummy.updateMatrix();
    bushIM.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 3; k++) {
      dummy.position.set(x + (Math.random() - .5) * .8, .5 + Math.random() * .15, z + (Math.random() - .5) * .8);
      dummy.scale.setScalar(1); dummy.updateMatrix(); flowerIM.setMatrixAt(i * 3 + k, dummy.matrix);
      flowerIM.setColorAt(i * 3 + k, col.setHex(FLOWERS[(i + k) % FLOWERS.length]));
    }
  }
  flowerIM.instanceColor.needsUpdate = true;
  scene.add(bushIM, flowerIM);

  // ---------- countryside ring: fields, hedges, hills, farm houses, trees ----------
  // nothing beyond the town is play space, so everything is seeded placement, fully instanced
  let cs = 991;                                   // tiny stable PRNG for the countryside layout
  const crnd = () => { cs = (cs * 16807) % 2147483647; return cs / 2147483647; };
  const inTown = (x, z) => Math.abs(x) < 32 && Math.abs(z) < 32;
  const onRiver = x => x > 33 && x < 39;
  const FIELD_COLS = [0x86d663, 0x7ccf5a, 0xa8dd7a, 0xd9d26a, 0x6cc04a];
  // big base field under everything so no void is ever visible
  const far = new THREE.Mesh(new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2),
    S(evening ? 0x55913f : 0x7ccf5a));
  far.position.y = -.03; scene.add(far);
  // patchwork field colours, kept out of the town + the river strip
  const fields = [];
  while (fields.length < 30) {
    const x = (crnd() * 2 - 1) * 85, z = (crnd() * 2 - 1) * 85;
    if (inTown(x, z) || onRiver(x)) continue;
    if (fields.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < 22)) continue;
    fields.push([x, z, 16 + crnd() * 18, 12 + crnd() * 16, FIELD_COLS[Math.floor(crnd() * FIELD_COLS.length)]]);
  }
  const fieldIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), S(0xffffff), fields.length);
  fieldIM.frustumCulled = false;
  fields.forEach(([x, z, w, d, c], i) => {
    dummy.rotation.set(0, 0, 0); dummy.scale.set(w, 1, d);
    dummy.position.set(x, -.015, z); dummy.updateMatrix(); fieldIM.setMatrixAt(i, dummy.matrix);
    fieldIM.setColorAt(i, col.setHex(c));
  });
  fieldIM.instanceColor.needsUpdate = true;
  scene.add(fieldIM);
  // hedges: rows of squished green spheres outlining some fields
  const hedgeSpots = [];
  for (const [x, z, w, d] of fields) {
    if (crnd() < .45) continue;
    const vert = crnd() < .5, n = 10 + Math.floor(crnd() * 8);
    const len = (vert ? d : w) * 1.1;
    for (let k = 0; k <= n; k++) {
      const t = -len / 2 + len * k / n;
      const hx = x + (vert ? w / 2 + 1 : t), hz = z + (vert ? t : d / 2 + 1);
      if (!onRiver(hx)) hedgeSpots.push([hx, hz, crnd()]);
    }
  }
  const hedgeIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.7, 8, 6), S(0x4a9e3f, { roughness: .8 }), hedgeSpots.length);
  hedgeIM.frustumCulled = false;
  hedgeSpots.forEach(([x, z, r], i) => {
    dummy.rotation.set(0, r * 3, 0); dummy.scale.set(1.1, .75, .8);
    dummy.position.set(x, .3, z); dummy.updateMatrix(); hedgeIM.setMatrixAt(i, dummy.matrix);
  });
  scene.add(hedgeIM);
  // rolling hills: big flattened green spheres on the horizon
  const HILLS = 14;
  const hillIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 10), S(0x66b84a, { roughness: .85 }), HILLS);
  hillIM.frustumCulled = false;
  for (let i = 0; i < HILLS; i++) {
    const a = crnd() * Math.PI * 2, r = 62 + crnd() * 40;
    let hx = Math.cos(a) * r, hz = Math.sin(a) * r;
    if (onRiver(hx)) hx += 20;
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(16 + crnd() * 16, 4 + crnd() * 5, 13 + crnd() * 12);
    dummy.position.set(hx, -1, hz); dummy.updateMatrix(); hillIM.setMatrixAt(i, dummy.matrix);
  }
  scene.add(hillIM);
  // a few farm houses with red/teal roofs + barn-red walls
  const FARMS = 4;
  const farmBodyIM = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, .06), S(0xffffff), FARMS);
  const farmRoofIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.75, .75, 1, 3, 1, false, Math.PI).rotateX(Math.PI / 2), S(0xffffff), FARMS);
  farmBodyIM.frustumCulled = farmRoofIM.frustumCulled = false;
  const FARM_WALLS = [0xfdf3e3, 0xffd9b0, 0xd94f3a, 0xf6e0c0];
  const FARM_ROOFS = [0xc9501e, 0x3fa7a0, 0x8d5a3a];
  for (let i = 0; i < FARMS; i++) {
    let fx, fz, tries = 0;
    do {
      const a = crnd() * Math.PI * 2, r = 40 + crnd() * 38;
      fx = Math.cos(a) * r; fz = Math.sin(a) * r;
    } while ((inTown(fx, fz) || onRiver(fx) || fields.some(([x, z]) => Math.hypot(x - fx, z - fz) < 12)) && ++tries < 20);
    const yaw = crnd() * Math.PI * 2, w = 4 + crnd() * 1.5, h = 2.4 + crnd() * .8;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    dummy.scale.set(w, h, 3.4); dummy.position.set(fx, h / 2, fz);
    dummy.rotation.set(0, yaw, 0); dummy.updateMatrix(); farmBodyIM.setMatrixAt(i, dummy.matrix);
    farmBodyIM.setColorAt(i, col.setHex(FARM_WALLS[i % FARM_WALLS.length]));
    dummy.scale.set((w + .3) / 1.3, (w + .3) / 1.5, 3.8); dummy.position.set(fx, h + w * .17, fz);
    dummy.updateMatrix(); farmRoofIM.setMatrixAt(i, dummy.matrix);
    farmRoofIM.setColorAt(i, col.setHex(FARM_ROOFS[i % FARM_ROOFS.length]));
  }
  farmBodyIM.instanceColor.needsUpdate = farmRoofIM.instanceColor.needsUpdate = true;
  scene.add(farmBodyIM, farmRoofIM);
  // countryside trees (3-sphere crowns) dotted between the fields
  const CTREES = 30;
  const ctTrunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.17, .24, 1, 7), S(0x8d6e63), CTREES);
  const ctCrownIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), S(0x6cc04a, { roughness: .8 }), CTREES * 3);
  ctTrunkIM.frustumCulled = ctCrownIM.frustumCulled = false;
  for (let i = 0; i < CTREES; i++) {
    let x, z, tries = 0;
    do {
      const a = crnd() * Math.PI * 2, r = 30 + crnd() * 55;
      x = Math.cos(a) * r; z = Math.sin(a) * r;
    } while ((inTown(x, z) || onRiver(x)) && ++tries < 20);
    const s = 1 + crnd() * .9;
    dummy.rotation.set(0, 0, 0); dummy.scale.set(s, s, s); dummy.position.set(x, .5 * s, z);
    dummy.updateMatrix(); ctTrunkIM.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 3; k++) {
      const a2 = k / 3 * Math.PI * 2;
      dummy.position.set(x + (k ? Math.cos(a2) * .5 * s : 0), (1.3 + (k ? Math.sin(a2 * 1.7) * .2 : .5)) * s,
        z + (k ? Math.sin(a2) * .5 * s : 0));
      dummy.scale.setScalar((k ? .6 + crnd() * .2 : .8) * s);
      dummy.updateMatrix(); ctCrownIM.setMatrixAt(i * 3 + k, dummy.matrix);
    }
  }
  scene.add(ctTrunkIM, ctCrownIM);

  // ---------- little red fire truck patrolling the inner streets ----------
  const truck = new THREE.Group();
  const tBody = new THREE.Mesh(new RoundedBoxGeometry(2.5, .85, 1.3, 3, .25), S(0xd9342b));
  tBody.position.y = .75; tBody.castShadow = true; truck.add(tBody);
  const tTop = new THREE.Mesh(new RoundedBoxGeometry(1.1, .55, 1.15, 2, .18), S(0xbfe8ff));
  tTop.position.set(-.55, 1.35, 0); truck.add(tTop);
  const tBar = new THREE.Mesh(new THREE.BoxGeometry(.3, .16, .5), S(0x3388ff, { emissive: 0x1144aa }));
  tBar.position.set(-.55, 1.7, 0); truck.add(tBar);
  const tLadder = new THREE.Mesh(new THREE.BoxGeometry(1.5, .1, .3), S(0xcccccc));
  tLadder.position.set(.5, 1.25, 0); truck.add(tLadder);
  const wheelGeo = new THREE.CylinderGeometry(.24, .24, .18, 10).rotateX(Math.PI / 2);
  const WHEELS = [[.8, .68], [-.8, .68], [.8, -.68], [-.8, -.68]];
  const wheelIM = new THREE.InstancedMesh(wheelGeo, S(0x2a2a30), 4);
  wheelIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wheelIM.frustumCulled = false; scene.add(wheelIM);
  const tw = new THREE.Object3D(), twm = new THREE.Matrix4();
  const setWheels = () => {
    tw.position.copy(truck.position); tw.rotation.set(0, truck.rotation.y, 0); tw.scale.setScalar(1);
    tw.updateMatrix();
    WHEELS.forEach(([wx, wz], i) => {
      twm.makeTranslation(wx, .26, wz).premultiply(tw.matrix);
      wheelIM.setMatrixAt(i, twm);
    });
    wheelIM.instanceMatrix.needsUpdate = true;
  };
  scene.add(truck);
  // rectangular patrol loop along the mid-town roads at x=±20, z=±20
  const LOOP = [[20, 20], [20, -20], [-20, -20], [-20, 20]];
  const SEG = 40, PER = SEG * 4;
  let tt = 0;
  const truckPos = d => {
    d = ((d % PER) + PER) % PER;
    const seg = Math.floor(d / SEG), f = d % SEG;
    const [ax, az] = LOOP[seg], [bx, bz] = LOOP[(seg + 1) % 4];
    return [ax + (bx - ax) * f / SEG, az + (bz - az) * f / SEG, Math.atan2(bx - ax, bz - az)];
  };
  const [tx, tz, tr] = truckPos(0);
  truck.position.set(tx, 0, tz); truck.rotation.y = tr;

  // fountain blast: sprayed from below → the fountain shoots way up for a moment
  let blastT = 0;
  const fountainBlast = () => { blastT = 1.8; };

  return {
    fountain: { x: PX, z: PZ },
    treeSpots: spots,
    treeAt, bloomTree, fountainBlast,
    update(dt, time) {
      tt += dt * 1.1;
      const [x, z, r] = truckPos(tt);
      truck.position.set(x, Math.sin(time * 8) * .02, z);
      truck.rotation.y = r;
      setWheels();
      // fountain water spheres bob up and down (and shoot up when blasted)
      blastT = Math.max(0, blastT - dt);
      const boost = blastT > 0 ? 1 + blastT * 1.3 : 1;
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2;
        const ph = (time * 1.4 + i * .37) % 1;
        dummy.rotation.set(0, 0, 0);
        dummy.position.set(PX + Math.cos(a) * (.5 + ph * 1) * boost, .7 + Math.sin(ph * Math.PI) * .9 * boost, PZ + Math.sin(a) * (.5 + ph * 1) * boost);
        dummy.scale.setScalar((1 - ph * .4) * (blastT > 0 ? 1.3 : 1));
        dummy.updateMatrix(); fwDrops.setMatrixAt(i, dummy.matrix);
      }
      fwDrops.instanceMatrix.needsUpdate = true;
      // blossoming trees: flowers pop on with a springy overshoot, then gently breathe
      let bloomDirty = false;
      for (let i = 0; i < TREES; i++) {
        if (blooms[i] <= 0) continue;
        blooms[i] = Math.min(1, blooms[i] + dt * 2.2);
        const t = blooms[i];
        const s = t < 1 ? Math.max(.05, 1.7 * t - .7 * t * t) * (1 + Math.sin(t * 9) * .12)
          : 1 + Math.sin(time * 3 + i) * .1;
        const [tx, tz] = spots[i];
        for (let k = 0; k < BLOOM_PER; k++) {
          const [ox, oy, oz] = bloomOff[i][k];
          dummy.rotation.set(0, 0, 0);
          dummy.position.set(tx + ox, oy + Math.sin(time * 2.5 + k) * .04, tz + oz);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          bloomIM.setMatrixAt(i * BLOOM_PER + k, dummy.matrix);
        }
        bloomDirty = true;
      }
      if (bloomDirty) bloomIM.instanceMatrix.needsUpdate = true;
    },
  };
}