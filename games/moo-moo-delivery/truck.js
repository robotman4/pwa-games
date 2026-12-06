// The milk truck: the real 3D model (models/truck.glb, a cute vintage milk truck with a
// loaded crate bed). The model is cloned, measured with Box3 and fitted to the size of the
// old shape-built truck. Task 018: the baked-in wheels blur into the body at game size, so
// four chunky cartoon tires (dark rubber + cream hubcap + dark center) are added on top of
// the model's 4 wheel spots; they spin with speed and the fronts turn with the steering.
import { THREE } from '../../shared/engine.js';

const TRUCK_LEN = 4.4;    // length of the old shape-built truck (local units); the model is fitted to it
const BED_TOP = 0.10;     // top of the loaded bed in model space (measured from the glb)
const BED_MID_Z = 0.35;   // middle of the bed in model space

export function makeTruck(model) {
  const g = new THREE.Group();
  const m = model.clone(true); // shares geometry & material with the cached model
  m.rotation.y = Math.PI; // the model's cab points at +z; the truck drives forward at -z
  m.traverse(o => { // the glb has no metallicRoughness factors (metalness defaults to 1 → renders black); toys are matte
    if (o.isMesh) { o.material.metalness = 0; o.material.roughness = 0.75; }
  });
  // task 017 fix: the model carries a tangle of dark drivetrain/shadow shapes hanging under the
  // chassis that rendered as broken jagged bits. Drop every triangle whose verts all sit below
  // raw y = -0.14 (the glb's positions are quantized int16 normalized to [-1, 1]; the node scale
  // ~0.5 makes that world y ≈ -0.07). Wheels, fenders and body all reach higher up and survive;
  // the truck is re-grounded on its filtered bbox right after. Attributes are interleaved
  // (quantized int16, stride ≠ itemSize), so the mesh has to be rebuilt, not filtered in place.
  m.traverse(o => {
    if (!o.isMesh) return;
    const geo = o.geometry, pos = geo.attributes.position, idx = geo.index;
    const triCount = (idx ? idx.count : pos.count) / 3;
    const keep = [];
    for (let t = 0; t < triCount; t++) {
      const tri = idx ? [idx.getX(t * 3), idx.getX(t * 3 + 1), idx.getX(t * 3 + 2)] : [t * 3, t * 3 + 1, t * 3 + 2];
      if (tri.every(v => pos.getY(v) < -.14)) continue; // hanging junk under the chassis
      keep.push(...tri);
    }
    if (keep.length === triCount * 3) return; // nothing to remove
    const ng = new THREE.BufferGeometry();
    for (const k of Object.keys(geo.attributes)) {
      const a = geo.attributes[k];
      const inter = a.isInterleavedBufferAttribute;
      const src = inter ? a.data.array : a.array;
      const stride = inter ? a.data.stride : a.itemSize;
      const off = inter ? a.offset : 0;
      const dst = new src.constructor(keep.length * a.itemSize);
      keep.forEach((v, n) => { for (let c = 0; c < a.itemSize; c++) dst[n * a.itemSize + c] = src[v * stride + off + c]; });
      const attr = new THREE.BufferAttribute(dst, a.itemSize);
      attr.normalized = a.normalized;
      ng.setAttribute(k, attr);
    }
    ng.computeVertexNormals();
    o.geometry = ng; // replace on the clone: the cached model stays untouched
  });
  m.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(m);
  const size = box.getSize(new THREE.Vector3());
  m.scale.multiplyScalar(TRUCK_LEN / size.z); // model length runs along z
  m.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(m);
  m.position.x -= (box.min.x + box.max.x) / 2; // center it
  m.position.z -= (box.min.z + box.max.z) / 2;
  m.position.y -= box.min.y;                   // (filtered) underside rests on the ground
  g.add(m);
  // bed group where the delivery crates ride: on top of the model's loaded crate bed
  const f = TRUCK_LEN / size.z;
  const bed = new THREE.Group();
  bed.position.set(0, BED_TOP * f - box.min.y, BED_MID_Z * f - (box.min.z + box.max.z) / 2);
  g.add(bed);
  // ---- task 018: four real tires over the model's baked wheels (front axle ≈ z -1.45,
  // rear axle ≈ z +1.05, measured from the model's Box3 after grounding) ----
  const TIRE = new THREE.CylinderGeometry(.47, .47, .4, 16);          // chunky, few segments
  const HUB = new THREE.CylinderGeometry(.2, .2, .07, 12);
  const HUBC = new THREE.CylinderGeometry(.07, .07, .1, 8);
  const RUBBER = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: .9 });
  const CREAM = new THREE.MeshStandardMaterial({ color: 0xf1e4c4, roughness: .5 });
  const DARK = new THREE.MeshStandardMaterial({ color: 0x17171b, roughness: .6 });
  const wheels = [], steer = [];
  function tire(side, z, front) {
    const steerG = new THREE.Group();
    steerG.position.set(side * 1.03, .47, z); // slightly wider than the baked wheels → sticks out a bit
    const w = new THREE.Group(); // spins with speed (w.rotation.x)
    const t = new THREE.Mesh(TIRE, RUBBER); t.rotation.z = Math.PI / 2;
    const h = new THREE.Mesh(HUB, CREAM); h.rotation.z = Math.PI / 2; h.position.x = side * .2;
    const c = new THREE.Mesh(HUBC, DARK); c.rotation.z = Math.PI / 2; c.position.x = side * .21;
    w.add(t, h, c); steerG.add(w); g.add(steerG);
    wheels.push({ w, r: .47 });
    if (front) steer.push(steerG); // game.js turns these with steerS
  }
  for (const s of [-1, 1]) { tire(s, -1.45, true); tire(s, 1.05, false); }
  // the milk cans are baked into the model: dummy object so the slosh sway in game.js still runs
  const cans = new THREE.Object3D(); g.add(cans);
  return { group: g, wheels, steer, bed, cans };
}