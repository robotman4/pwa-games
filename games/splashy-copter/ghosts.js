// Buildings that stand between the camera and the copter turn into semi-transparent
// ghosts (opacity .35), so the copter is always visible from the diorama camera.
// Every frame a ray from the camera to the copter is cast against the instanced
// building meshes; blocking instances are swapped to ghost copies.
export function makeBuildingGhosts(THREE, { scene, bodyGeo, roofGeo, bCount, buildings, S }) {
  const byIdx = [];
  for (const b of buildings) if (b) byIdx[b.idx] = b;
  const zM = new THREE.Matrix4().makeScale(0, 0, 0);
  const tmpC = new THREE.Color();
  const ghostMat = () => S(0xffffff, { transparent: true, opacity: .35, depthWrite: false });
  const ghostBody = new THREE.InstancedMesh(bodyGeo, ghostMat(), bCount);
  const ghostRoof = new THREE.InstancedMesh(roofGeo, ghostMat(), bCount);
  for (const im of [ghostBody, ghostRoof]) {
    im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < bCount; i++) im.setMatrixAt(i, zM);
    scene.add(im);
  }
  for (const b of buildings) if (b) {
    ghostBody.setColorAt(b.idx, tmpC.setHex(b.col)); ghostRoof.setColorAt(b.idx, tmpC.setHex(b.roofCol));
  }
  const ray = new THREE.Raycaster(), dir = new THREE.Vector3();
  let prev = '';
  return (copterPos, camera, bodyIM, roofIM) => {
    dir.copy(copterPos).sub(camera.position);
    const dist = dir.length();
    ray.set(camera.position, dir.normalize());
    ray.far = Math.max(0, dist - 2);
    const now = ray.intersectObjects([bodyIM, roofIM], false)
      .map(h => (h.object === bodyIM ? 'b' : 'r') + h.instanceId).sort().join(',');
    if (now === prev) return;
    for (const k of prev ? prev.split(',') : []) {
      const b = byIdx[+k.slice(1)]; if (!b) continue;
      (k[0] === 'b' ? bodyIM : roofIM).setMatrixAt(b.idx, k[0] === 'b' ? b.bodyM : b.roofM);
      (k[0] === 'b' ? ghostBody : ghostRoof).setMatrixAt(b.idx, zM);
    }
    for (const k of now ? now.split(',') : []) {
      const b = byIdx[+k.slice(1)]; if (!b) continue;
      (k[0] === 'b' ? bodyIM : roofIM).setMatrixAt(b.idx, zM);
      (k[0] === 'b' ? ghostBody : ghostRoof).setMatrixAt(b.idx, k[0] === 'b' ? b.bodyM : b.roofM);
    }
    prev = now;
    bodyIM.instanceMatrix.needsUpdate = roofIM.instanceMatrix.needsUpdate = true;
    ghostBody.instanceMatrix.needsUpdate = ghostRoof.instanceMatrix.needsUpdate = true;
  };
}