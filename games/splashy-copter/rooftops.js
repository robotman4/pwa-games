// Rooftop dressing for the flat roofs seen from above: pitched pavilion caps for
// silhouette variety, AC boxes, solar panels, little roof gardens, water tanks and
// brick chimneys — everything instanced so it costs a handful of draw calls.
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';

export function buildRooftopDetails(THREE, scene, spots, { rand, pick }) {
  if (!spots.length) return;
  const S = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, ...o });
  const ob = new THREE.Object3D(), tmpC = new THREE.Color();
  const IM = (geo, mat, n) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    im.frustumCulled = false; scene.add(im); return im;
  };
  const ROOF_COLS = [0xe0663a, 0x3fa7a0, 0xd9463b, 0x5b7fb5];
  const PASTELS = [0xffb3ba, 0xb5ead7, 0xa0e7ff, 0xfdffb6, 0xd9c9ff, 0xffd6a5];
  const GARDEN_COLS = [0xff8fb8, 0xffffff, 0xff5566, 0xffd23f];

  // ---- pitched pavilion caps: up to 2 per column, for a varied skyline ----
  const byCol = {};
  for (const s of spots) (byCol[s.c] = byCol[s.c] || []).push(s);
  const capped = new Set(), caps = [];
  for (const col of Object.keys(byCol)) {
    const list = byCol[col].slice().sort(() => rand(0, 1) - .5);
    for (const s of list.slice(0, 2)) if (rand(0, 1) < .8) { capped.add(s); caps.push(s); }
  }
  const capGeo = new THREE.CylinderGeometry(.75, .75, 1, 3, 1, false, Math.PI).rotateX(Math.PI / 2);
  const capIM = IM(capGeo, S(0xffffff), caps.length);
  capIM.castShadow = true;
  const capChIM = IM(new THREE.BoxGeometry(.4, .7, .4), S(0xffffff), caps.length);
  caps.forEach((s, i) => {
    const sy = rand(.5, .72), sx = rand(1.15, 1.5), sz = rand(1.9, 2.7);
    ob.rotation.set(0, 0, 0); ob.scale.set(sx, sy, sz);
    ob.position.set(s.x, s.h + .375 * sy + .04, s.z); ob.updateMatrix();
    capIM.setMatrixAt(i, ob.matrix); capIM.setColorAt(i, tmpC.setHex(pick(ROOF_COLS)));
    ob.position.set(s.x + rand(-.4, .4), s.h + .45 * sy + .45, s.z + rand(-.4, .4)); ob.updateMatrix();
    capChIM.setMatrixAt(i, ob.matrix); capChIM.setColorAt(i, tmpC.setHex(pick([0xc9501e, 0xa86a4a])));
  });

  // ---- details on every flat roof ----
  const ac = [], solar = [], planter = [], plants = [], gflow = [], tank = [], chim = [];
  for (const s of spots) {
    const y = s.h;
    const px = () => s.x + rand(-s.w * .28, s.w * .28);
    const pz = () => s.z + rand(-s.d * .28, s.d * .28);
    if (!capped.has(s)) {
      if (rand(0, 1) < .8) {                                   // AC box(es)
        const n = rand(0, 1) < .35 ? 2 : 1;
        for (let k = 0; k < n; k++) ac.push([px(), y + .26, pz(), rand(0, Math.PI)]);
      }
      if (rand(0, 1) < .45) solar.push([px(), y + .3, pz(), rand(-.45, .45)]);
      if (rand(0, 1) < .3) tank.push([px(), y + .42, pz()]);
      if (rand(0, 1) < .35) chim.push([px(), y + .35, pz()]);
      if (rand(0, 1) < .38) {                                  // roof garden strip
        const gx = px(), gz = pz(), gy = rand(0, Math.PI);
        planter.push([gx, y + .18, gz, gy]);
        for (let k = 0; k < 5; k++) {
          const t = (k - 2) * .28;
          plants.push([gx + Math.cos(gy) * t, y + .45 + rand(0, .08), gz - Math.sin(gy) * t, rand(.16, .24)]);
        }
        for (let k = 0; k < 4; k++)
          gflow.push([gx + Math.cos(gy) * rand(-.55, .55), y + .62 + rand(0, .1), gz - Math.sin(gy) * rand(-.55, .55)]);
      }
    }
  }

  const acIM = IM(new RoundedBoxGeometry(.62, .5, .55, 2, .06), S(0xffffff), ac.length);
  ac.forEach(([x, y, z, ry], i) => {
    ob.rotation.set(0, ry, 0); ob.scale.setScalar(1); ob.position.set(x, y, z); ob.updateMatrix();
    acIM.setMatrixAt(i, ob.matrix); acIM.setColorAt(i, tmpC.setHex(i % 3 ? 0xe8e8ee : 0xcfd4da));
  });
  const solIM = IM(new THREE.BoxGeometry(1.15, .07, .85),
    S(0x1a4d8f, { roughness: .25, metalness: .35, emissive: 0x0a2450 }), solar.length);
  solar.forEach(([x, y, z, ry], i) => {
    ob.rotation.set(-.42, ry, 0); ob.scale.setScalar(1); ob.position.set(x, y, z); ob.updateMatrix();
    solIM.setMatrixAt(i, ob.matrix);
  });
  const tnkIM = IM(new THREE.CylinderGeometry(.5, .5, .75, 12), S(0xffffff), tank.length);
  tank.forEach(([x, y, z], i) => {
    ob.rotation.set(0, 0, 0); ob.scale.setScalar(1); ob.position.set(x, y, z); ob.updateMatrix();
    tnkIM.setMatrixAt(i, ob.matrix); tnkIM.setColorAt(i, tmpC.setHex(pick(PASTELS)));
  });
  const chIM = IM(new THREE.BoxGeometry(.45, .7, .45), S(0xffffff), chim.length);
  const chCapIM = IM(new THREE.BoxGeometry(.6, .14, .6), S(0x8d6e63), chim.length);
  chim.forEach(([x, y, z], i) => {
    ob.rotation.set(0, rand(0, Math.PI), 0); ob.scale.setScalar(1);
    ob.position.set(x, y, z); ob.updateMatrix();
    chIM.setMatrixAt(i, ob.matrix); chIM.setColorAt(i, tmpC.setHex(pick([0xc9501e, 0xa86a4a, 0x8d6e63])));
    ob.position.set(x, y + .42, z); ob.updateMatrix(); chCapIM.setMatrixAt(i, ob.matrix);
  });
  const plIM = IM(new RoundedBoxGeometry(1.5, .34, .55, 2, .08), S(0x9c6b45), planter.length);
  planter.forEach(([x, y, z, ry], i) => {
    ob.rotation.set(0, ry, 0); ob.scale.setScalar(1); ob.position.set(x, y, z); ob.updateMatrix();
    plIM.setMatrixAt(i, ob.matrix);
  });
  const plantIM = IM(new THREE.SphereGeometry(1, 8, 6), S(0x4faf4a), plants.length);
  plants.forEach(([x, y, z, r], i) => {
    ob.rotation.set(0, rand(0, 3), 0); ob.scale.set(r, r * .9, r); ob.position.set(x, y, z); ob.updateMatrix();
    plantIM.setMatrixAt(i, ob.matrix);
    plantIM.setColorAt(i, tmpC.setHex(rand(0, 1) < .5 ? 0x58b04a : 0x74c655));
  });
  const gfIM = IM(new THREE.SphereGeometry(.09, 6, 5), S(0xffffff), gflow.length);
  gflow.forEach(([x, y, z], i) => {
    ob.rotation.set(0, 0, 0); ob.scale.setScalar(1); ob.position.set(x, y, z); ob.updateMatrix();
    gfIM.setMatrixAt(i, ob.matrix); gfIM.setColorAt(i, tmpC.setHex(GARDEN_COLS[i % GARDEN_COLS.length]));
  });
}