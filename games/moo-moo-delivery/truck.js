// The milk truck: the real 3D model (models/truck.glb, a cute vintage milk truck with a
// loaded crate bed). The model is cloned, measured with Box3 and fitted to the size of the
// old shape-built truck. The model's wheels are part of the mesh (they don't spin), so the
// returned `wheels` array stays empty — the game code that spins them keeps working.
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
  m.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(m);
  const size = box.getSize(new THREE.Vector3());
  m.scale.multiplyScalar(TRUCK_LEN / size.z); // model length runs along z
  m.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(m);
  m.position.x -= (box.min.x + box.max.x) / 2; // center it
  m.position.z -= (box.min.z + box.max.z) / 2;
  m.position.y -= box.min.y;                   // wheels rest on the ground
  g.add(m);
  // bed group where the delivery crates ride: on top of the model's loaded crate bed
  const f = TRUCK_LEN / size.z;
  const bed = new THREE.Group();
  bed.position.set(0, BED_TOP * f - box.min.y, BED_MID_Z * f - (box.min.z + box.max.z) / 2);
  g.add(bed);
  // the model's wheels don't spin: keep `wheels` as an empty array so the game loop still works
  const wheels = [];
  // the milk cans are baked into the model: dummy object so the slosh sway in game.js still runs
  const cans = new THREE.Object3D(); g.add(cans);
  return { group: g, wheels, bed, cans };
}