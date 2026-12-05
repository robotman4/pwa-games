// Shared art helpers: geometries, materials and the vertex-color mesh merger.
import { THREE } from '../../shared/engine.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';

export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const SPH = new THREE.SphereGeometry(1, 10, 7);
export const SPH_LO = new THREE.SphereGeometry(1, 8, 6); // hills & clouds
export const SPH_TINY = new THREE.SphereGeometry(1, 6, 4); // pebbles & flowers
export const DOME = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); // silo caps
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
export const CONE = new THREE.ConeGeometry(1, 1, 4); // pyramid roofs
export const CONE12 = new THREE.ConeGeometry(1, 1, 12);
export const TOR = new THREE.TorusGeometry(1, .13, 8, 20);
export const ARC = new THREE.TorusGeometry(1, .18, 6, 10, Math.PI); // happy closed-eye arc
const MATS = {};
export const mat = c => MATS[c] || (MATS[c] = new THREE.MeshStandardMaterial({ color: c }));
const RBOX_CACHE = new Map();
export function RBOX(w, h, d, r = .12) { // rounded-box geometry cache (toy look)
  const k = `${w},${h},${d},${r}`;
  return RBOX_CACHE.get(k) || RBOX_CACHE.set(k, new RoundedBoxGeometry(w, h, d, 2, r)).get(k);
}
// glowing window material for the evening level
export const GLOW = new THREE.MeshStandardMaterial({ color: 0xffdd66, emissive: 0xffaa22, emissiveIntensity: 1 });
export function put(parent, geo, c, x, y, z, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, typeof c === 'number' ? mat(c) : c);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  parent.add(m); return m; // no shadows by default: only truck, houses & trees cast
}

// ---------- merged static meshes: many parts, ONE draw call (vertex colors) ----------
export const VCMAT = new THREE.MeshStandardMaterial({ vertexColors: true });
export const METALMAT = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .6, roughness: .3 });
export function M4(x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
export function mergeMesh(parts, material = VCMAT) { // parts: {geo, color, mat:Matrix4}
  let vc = 0, ic = 0;
  parts.forEach(p => { vc += p.geo.attributes.position.count; ic += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count; });
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3), idx = new Uint16Array(ic);
  const c = new THREE.Color(), v = new THREE.Vector3(), nrm = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const p of parts) {
    c.set(p.color); nrm.getNormalMatrix(p.mat);
    const gp = p.geo.attributes.position, gn = p.geo.attributes.normal, gi = p.geo.index;
    for (let i = 0; i < gp.count; i++) {
      v.fromBufferAttribute(gp, i).applyMatrix4(p.mat);
      pos[(vo + i) * 3] = v.x; pos[(vo + i) * 3 + 1] = v.y; pos[(vo + i) * 3 + 2] = v.z;
      v.fromBufferAttribute(gn, i).applyMatrix3(nrm).normalize();
      nor[(vo + i) * 3] = v.x; nor[(vo + i) * 3 + 1] = v.y; nor[(vo + i) * 3 + 2] = v.z;
      col[(vo + i) * 3] = c.r; col[(vo + i) * 3 + 1] = c.g; col[(vo + i) * 3 + 2] = c.b;
    }
    if (gi) for (let i = 0; i < gi.count; i++) idx[io + i] = gi.getX(i) + vo;
    else for (let i = 0; i < gp.count; i++) idx[io + i] = i + vo; // RoundedBoxGeometry is non-indexed
    vo += gp.count; io += (gi ? gi.count : gp.count);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return new THREE.Mesh(g, material);
}
// blob: merged static mesh in one draw call; parts are [geo, color, x,y,z, sx,sy,sz, rx,ry,rz]
export function blob(parent, shadow, ...parts) {
  const m = mergeMesh(parts.map(p => ({ geo: p[0], color: p[1], mat: M4(...p.slice(2)) })));
  m.castShadow = shadow; parent.add(m); return m;
}

// ---------- item shapes: milk bottle, egg basket, hay bale ----------
export function itemParts(type) { // local parts [geo, color, x, y, z, sx, sy, sz] — merged into one mesh
  if (type === 'milk') return [
    [CYL, 0xffffff, 0, .5, 0, .32, 1, .32],
    [CYL, 0xffffff, 0, 1.08, 0, .15, .3, .15],
    [CYL, 0x4499ff, 0, 1.25, 0, .17, .1, .17],
  ];
  if (type === 'eggs') return [
    [CYL, 0xc08a4a, 0, .16, 0, .5, .32, .5],
    ...[[-.2, .12], [.2, .12], [0, -.22], [0, .25]].map(([x, z]) => [SPH, 0xfff6e6, x, .38, z, .16, .2, .16]),
  ];
  return [
    [BOX, 0xe8c34a, 0, .4, 0, .95, .75, .6],
    [BOX, 0xc79a2e, 0, .4, 0, .99, .1, .64],
  ];
}
export function makeItem(type) { // one merged mesh per item
  return mergeMesh(itemParts(type).map(([g, c, x, y, z, sx, sy, sz]) => ({ geo: g, color: c, mat: M4(x, y, z, sx, sy, sz) })));
}