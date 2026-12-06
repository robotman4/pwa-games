// Shared coral reef kit: hand-designed coral prefabs, each merged into ONE geometry and drawn with ONE InstancedMesh.
// The whole reef costs ~6 draw calls regardless of how many corals you place. Gentle sway is done in the vertex shader.
//
//   import { addReef } from '../../shared/reef.js';
//   const reef = addReef(scene, spots, { rng: Math.random, groundY: (x, z) => 0 });   // spots: [[x, z, size?], ...]
//   ...in update(dt): reef.update(dt);
//
// Each spot gets a random prefab, rotation, size (default .8–1.3 × size) and a color from the palette.
import * as THREE from './vendor/three.module.js';

export const REEF_COLORS = [0xff5fa2, 0xff7f50, 0xa35cff, 0xffd84a, 0x2ed1c5, 0xff8fc7, 0x6fa8ff];

// ---- tiny merge helper: parts = [{ g: BufferGeometry, m: Matrix4, shade: 0..1 }] → one geometry with vertex colors ----
function merge(parts) {
  const pos = [], nor = [], col = [];
  const nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const { g, m, shade } of parts) {
    const src = g.index ? g.toNonIndexed() : g;
    const p = src.attributes.position, n = src.attributes.normal;
    nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      col.push(shade, shade, shade);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

const SPH = new THREE.SphereGeometry(1, 16, 12);
const CAP = new THREE.CapsuleGeometry(1, 1, 4, 10);       // radius 1, body 1 → total height 3
const TUBE = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
const RIM = new THREE.TorusGeometry(1, .22, 8, 18);

// Staghorn: a recursive tree of capsules with bright round tips.
function staghorn(seed) {
  const parts = []; let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const grow = (base, dir, len, rad, depth) => {
    const mid = base.clone().addScaledVector(dir, len / 2);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    parts.push({ g: CAP, m: new THREE.Matrix4().compose(mid, q, new THREE.Vector3(rad, len / 3, rad)), shade: .78 + depth * .05 });
    const tip = base.clone().addScaledVector(dir, len);
    if (depth >= 3) { parts.push({ g: SPH, m: M(tip.x, tip.y, tip.z, 0, 0, 0, rad * 1.5), shade: 1 }); return; }
    const kids = depth === 0 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const a = (k / kids) * Math.PI * 2 + r() * 1.2;
      const d = new THREE.Vector3(Math.cos(a) * .9, 1, Math.sin(a) * .9).lerp(dir, .25).normalize();
      grow(tip, d, len * (.72 + r() * .15), rad * .8, depth + 1);
    }
  };
  grow(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), .55, .075, 0);
  return merge(parts);
}
// Brain coral: a squashed dome with darker grooves (rings) and a lighter crown.
function brain() {
  const parts = [{ g: SPH, m: M(0, .25, 0, 0, 0, 0, .62, .5, .62), shade: .85 }];
  for (let i = 0; i < 9; i++) {           // round bumps over the dome
    const a = i * 2.4, up = .35 + (i % 3) * .25;
    const x = Math.cos(a) * .5 * Math.cos(up), z = Math.sin(a) * .5 * Math.cos(up), y = .25 + .42 * Math.sin(up);
    parts.push({ g: SPH, m: M(x, y, z, 0, 0, 0, .2 + (i % 2) * .06), shade: i % 2 ? 1 : .92 });
  }
  return merge(parts);
}
// Sea fan: a flat lattice of thin branches in a fan shape, with dots where they end.
function seaFan() {
  const parts = [], SPAN = 1.15, ribs = 9;
  for (let i = 0; i < ribs; i++) {
    const a = (i / (ribs - 1) - .5) * 2 * SPAN, len = 1.2 - Math.abs(a) * .15;
    const dir = new THREE.Vector3(Math.sin(a), Math.cos(a), 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    parts.push({ g: CAP, m: new THREE.Matrix4().compose(dir.clone().multiplyScalar(len / 2), q, new THREE.Vector3(.028, len / 3, .028)), shade: .82 });
    const t = dir.clone().multiplyScalar(len);
    parts.push({ g: SPH, m: M(t.x, t.y, t.z, 0, 0, 0, .06), shade: 1 });
  }
  for (let j = 1; j <= 3; j++) {           // thin cross arcs that make the lattice
    const rr = j * .3, arc = new THREE.TorusGeometry(rr, .022, 5, 18, SPAN * 2);
    parts.push({ g: arc, m: M(0, 0, 0, 0, 0, Math.PI / 2 - SPAN), shade: .9 });
  }
  parts.push({ g: CAP, m: M(0, .1, 0, 0, 0, 0, .05, .07, .05), shade: .75 });   // little stem
  return merge(parts);
}
// Tube coral: a bundle of open tubes with lighter rims.
function tubes(seed) {
  const parts = []; let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, d = i ? .16 + r() * .14 : 0, h = .45 + r() * .7, rad = .09 + r() * .05;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, lean = d * .9;
    parts.push({ g: TUBE, m: M(x, h / 2, z, Math.sin(a) * lean, 0, -Math.cos(a) * lean, rad, h, rad), shade: .8 });
    parts.push({ g: RIM, m: M(x + Math.cos(a) * lean * h * .5, h, z + Math.sin(a) * lean * h * .5, Math.PI / 2 + Math.sin(a) * lean, 0, -Math.cos(a) * lean, rad, rad, rad * 1.4), shade: 1 });
  }
  return merge(parts);
}
// Anemone: a soft base with a ring of fat tentacles curling outward.
function anemone() {
  const parts = [{ g: SPH, m: M(0, .18, 0, 0, 0, 0, .32, .26, .32), shade: .7 }];
  for (let ring = 0; ring < 2; ring++) {
    const n = ring ? 8 : 12, rr = ring ? .12 : .24, tilt = ring ? .35 : .7;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + ring * .3;
      parts.push({ g: CAP, m: M(Math.cos(a) * rr, .42, Math.sin(a) * rr, Math.sin(a) * tilt, 0, -Math.cos(a) * tilt, .05, .1, .05), shade: 1 });
    }
  }
  return merge(parts);
}
// Pillar coral with round knobs: chunky and toy-like.
function knobs() {
  const parts = [];
  [[0, 0, .9], [.22, .1, .6], [-.18, .15, .5], [.05, -.22, .45]].forEach(([x, z, h], i) => {
    parts.push({ g: CAP, m: M(x, h / 2, z, 0, 0, 0, .11, h / 3, .11), shade: .8 });
    parts.push({ g: SPH, m: M(x, h + .02, z, 0, 0, 0, .15), shade: 1 });
    if (i === 0) parts.push({ g: SPH, m: M(x + .1, h * .6, z, 0, 0, 0, .1), shade: .95 });
  });
  return merge(parts);
}

let KIT = null;
const kit = () => KIT || (KIT = [staghorn(7), staghorn(4242), brain(), seaFan(), tubes(99), anemone(), knobs()]);

export function addReef(scene, spots, { rng = Math.random, groundY = () => 0, colors = REEF_COLORS, sway = true } = {}) {
  const prefabs = kit();
  const uTime = { value: 0 };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: 0 });
  if (sway) material.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5;
        float k = max(position.y, 0.) * max(position.y, 0.);
        transformed.x += sin(uTime * 1.1 + ph) * .07 * k;
        transformed.z += cos(uTime * .9 + ph) * .05 * k;
      #endif`);
  };
  const buckets = prefabs.map(() => []);
  for (const [x, z, size = 1] of spots) buckets[Math.floor(rng() * prefabs.length)].push([x, z, size]);
  const meshes = [];
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  buckets.forEach((list, i) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(prefabs[i], material, list.length);
    list.forEach(([x, z, size], j) => {
      const s = size * (.8 + rng() * .5);
      im.setMatrixAt(j, M(x, groundY(x, z) - .03, z, (rng() - .5) * .15, rng() * Math.PI * 2, (rng() - .5) * .15, s));
      im.setColorAt(j, c.setHex(colors[Math.floor(rng() * colors.length)]));
    });
    im.receiveShadow = true; im.castShadow = false;
    im.computeBoundingSphere();
    scene.add(im); meshes.push(im);
  });
  return { meshes, update(dt) { uTime.value += dt; } };
}
