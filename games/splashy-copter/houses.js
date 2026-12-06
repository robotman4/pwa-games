// House detailing: white-framed windows, flower boxes, striped awnings, doors and
// roof clutter — all instanced to keep draw calls low.
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';

export function buildHouseDetails(THREE, scene, level, { wins, fboxes, awns, doors, tanks, ants, parapets = [], chimneys = [] }) {
  const S = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, ...o });
  const ob = new THREE.Object3D(), tmpC = new THREE.Color();
  const faceRY = face => [0, Math.PI, Math.PI / 2, -Math.PI / 2][face];
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const PASTELS = [0xffb3ba, 0xb5ead7, 0xa0e7ff, 0xfdffb6, 0xd9c9ff, 0xffd6a5];
    const frameIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.84, 1.04, .1), S(0xffffff), wins.length);
    const glassIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.6, .8, .16),
      level.evening ? S(0xffe08a, { emissive: 0xff9922, emissiveIntensity: 1.4 }) : S(0x9fd4ff, { emissive: 0x274a66, roughness: .2 }), wins.length);
    frameIM.frustumCulled = glassIM.frustumCulled = false;
    wins.forEach(([p, face], i) => {
      const ry = faceRY(face), nx = Math.sin(ry), nz = Math.cos(ry);
      ob.rotation.set(0, ry, 0); ob.scale.setScalar(1);
      ob.position.set(p[0] - nx * .04, p[1], p[2] - nz * .04); ob.updateMatrix(); frameIM.setMatrixAt(i, ob.matrix);
      ob.position.set(p[0] + nx * .03, p[1], p[2] + nz * .03); ob.updateMatrix(); glassIM.setMatrixAt(i, ob.matrix);
    });
    scene.add(frameIM, glassIM);
    const fbIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.9, .24, .32), S(0x4a9c3f), fboxes.length);
    const flIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.1, 5, 3), S(0xffffff), fboxes.length * 3);
    fbIM.frustumCulled = flIM.frustumCulled = false;
    const FB_COLS = [0xff8fb8, 0xffffff, 0xff5566, 0xffd23f];
    fboxes.forEach(([p, face], i) => {
      const r2 = faceRY(face), nx = Math.sin(r2), nz = Math.cos(r2);
      ob.rotation.set(0, r2, 0); ob.scale.setScalar(1);
      ob.position.set(p[0] + nx * .12, p[1] - .7, p[2] + nz * .12); ob.updateMatrix(); fbIM.setMatrixAt(i, ob.matrix);
      for (let k = 0; k < 3; k++) {
        const t = (k - 1) * .28, ax = face < 2 ? t : 0, az = face < 2 ? 0 : t;
        ob.rotation.set(0, 0, 0);
        ob.position.set(p[0] + ax + nx * .12, p[1] - .52, p[2] + az + nz * .12);
        ob.updateMatrix(); flIM.setMatrixAt(i * 3 + k, ob.matrix);
        flIM.setColorAt(i * 3 + k, tmpC.setHex(FB_COLS[(i + k) % 4]));
      }
    });
    scene.add(fbIM, flIM);
    // striped awnings (vertex-color stripes, sloped) over the shop doors
    const awnGeo = new THREE.BoxGeometry(1.7, .09, 1.05, 6, 1, 1);
    {
      const pos = awnGeo.attributes.position, cols = [];
      const cA = new THREE.Color(0xe8433f), cB = new THREE.Color(0xfff6e8);
      for (let i = 0; i < pos.count; i++) {
        const cc = Math.floor((pos.getX(i) + .85) / .283) % 2 ? cA : cB;
        cols.push(cc.r, cc.g, cc.b);
      }
      awnGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      awnGeo.rotateX(.3);
    }
    const awnIM = new THREE.InstancedMesh(awnGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), awns.length);
    awns.forEach(([p, face], i) => {
      ob.rotation.set(0, faceRY(face), 0); ob.scale.setScalar(1); ob.position.set(...p); ob.updateMatrix();
      awnIM.setMatrixAt(i, ob.matrix);
    });
    scene.add(awnIM);
    const doorIM = new THREE.InstancedMesh(new RoundedBoxGeometry(.95, 1.6, .14, 2, .05), S(0xffffff), doors.length);
    const DOOR_COLS = [0x8d6e63, 0x4a7fb5, 0xe8e2d5, 0xc9501e];
    doors.forEach(([p, face], i) => {
      ob.rotation.set(0, faceRY(face), 0); ob.scale.setScalar(1); ob.position.set(...p); ob.updateMatrix();
      doorIM.setMatrixAt(i, ob.matrix); doorIM.setColorAt(i, tmpC.setHex(DOOR_COLS[i % 4]));
    });
    scene.add(doorIM);
    // water tanks + antennas on the roofs (instanced)
    const tankIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.55, .55, .8, 12), S(0xffffff), tanks.length);
    tankIM.frustumCulled = false;
    tanks.forEach(([x, y, z], i) => {
      ob.rotation.set(0, 0, 0); ob.scale.setScalar(1); ob.position.set(x, y, z); ob.updateMatrix();
      tankIM.setMatrixAt(i, ob.matrix); tankIM.setColorAt(i, tmpC.setHex(pick(PASTELS)));
    });
    const antIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .05, 1.6, 6), S(0xffffff), ants.length);
    const knobIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.14, 8, 6), S(0xff5566, { emissive: 0x551122 }), ants.length);
    antIM.frustumCulled = knobIM.frustumCulled = false;
    ants.forEach(([x, y, z], i) => {
      ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
      ob.position.set(x, y, z); ob.updateMatrix(); antIM.setMatrixAt(i, ob.matrix);
      ob.position.set(x, y + .8, z); ob.updateMatrix(); knobIM.setMatrixAt(i, ob.matrix);
    });
    scene.add(tankIM, antIM, knobIM);
    // parapet rims around flat-roof shops (tinted like the shop's trim color)
    if (parapets.length) {
      const parIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .42, .18), S(0xffffff), parapets.length);
      parIM.castShadow = true; parIM.frustumCulled = false;
      parapets.forEach(([x, y, z, ry, sx, tint], i) => {
        ob.rotation.set(0, ry, 0); ob.scale.set(sx, 1, 1); ob.position.set(x, y, z); ob.updateMatrix();
        parIM.setMatrixAt(i, ob.matrix); parIM.setColorAt(i, tmpC.setHex(tint));
      });
      scene.add(parIM);
    }
    // brick chimneys with a little cap on the pitched roofs
    if (chimneys.length) {
      const chIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .95, .5), S(0xffffff), chimneys.length);
      const capIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.66, .16, .66), S(0x8d6e63), chimneys.length);
      chIM.castShadow = true; chIM.frustumCulled = capIM.frustumCulled = false;
      chimneys.forEach(([x, y, z, tint], i) => {
        ob.rotation.set(0, 0, 0); ob.scale.setScalar(1);
        ob.position.set(x, y, z); ob.updateMatrix(); chIM.setMatrixAt(i, ob.matrix);
        chIM.setColorAt(i, tmpC.setHex(tint));
        ob.position.set(x, y + .55, z); ob.updateMatrix(); capIM.setMatrixAt(i, ob.matrix);
      });
      scene.add(chIM, capIM);
    }
}
