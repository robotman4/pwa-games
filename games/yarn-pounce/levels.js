import { THREE } from '../../shared/engine.js';

export const SOFT = [0xf27a9a, 0x6aa6e0, 0xf5c74a, 0xa98ad6, 0x5cc2b8, 0xf2955a];
export const BALL_R = .55, KIT_R = .62, POUNCE_LEN = 3.2, ROOM = 27, HALF = ROOM / 2;
export const BASKET = { x: -3, z: 6.5 }; // left/center of the room — out from behind the action button
export const BASKET_WING = { x: 29.5, z: 6.5 }; // some levels: the basket waits in the second room

// ---------- the home (task 013): main room → open doorway → hallway → open doorway → wing room ----------
export const DOOR_W = 5; // width of both doorway openings
export const DOORS = [{ x: HALF, z: 0 }, { x: 22, z: 0 }]; // doorway centers (door i connects room i and i+1)
export const HOUSE = {
  main: { x0: -HALF, x1: HALF, z0: -HALF, z1: HALF },
  hall: { x0: HALF - .4, x1: 22.6, z0: -5.3, z1: 5.3 },
  wing: { x0: 21.6, x1: 36.6, z0: -11.6, z1: 11.6 },
};
export const inHouse = (x, z) =>
  (x > HOUSE.main.x0 && x < HOUSE.main.x1 && z > HOUSE.main.z0 && z < HOUSE.main.z1) ||
  (x > HOUSE.hall.x0 && x < HOUSE.hall.x1 && z > HOUSE.hall.z0 && z < HOUSE.hall.z1) ||
  (x > HOUSE.wing.x0 && x < HOUSE.wing.x1 && z > HOUSE.wing.z0 && z < HOUSE.wing.z1);
export const roomOf = (x) => (x < HALF ? 0 : x < 22 ? 1 : 2);

// ---------- levels (pure data) ----------
// ballSpeed: flee speed · zig: zig-zag · hiders: balls nap under the sofa
// outside: how many balls nap in the hallway / the second room (task 013: the kitten explores the whole home)
export const levels = [
  // level 1 for a 4-year-old: balls close to the kitten, basket nearby, no hiding spots
  // level 1: the basket waits in the hallway — the kitten learns the doorway on day one
  { par: 50, balls: 7, ballSpeed: 1.8, close: true, outside: 2, basket: { x: 19.5, z: 0 } },
  { par: 55, balls: 6, ballSpeed: 2.2, outside: 2 },
  { par: 74, balls: 7, ballSpeed: 2.6, zig: true, outside: 3 },
  { par: 82, balls: 8, ballSpeed: 2.8, outside: 3 },
  { par: 84, balls: 8, ballSpeed: 3.0, hiders: 1, outside: 3 },
  { par: 98, balls: 9, ballSpeed: 3.2, zig: true, outside: 4 },
  { par: 105, balls: 10, ballSpeed: 3.4, hiders: 2, outside: 4 },
  { par: 112, balls: 10, ballSpeed: 3.6, zig: true, hiders: 2, outside: 5 },
  // level 9: evening in the home — lamps, glowing balls, a snoring dog; basket waits in the second room
  { par: 125, balls: 10, ballSpeed: 3.6, hiders: 2, outside: 4, night: true, basket: BASKET_WING },
  // level 10: birthday finale — 12 balls, one giant rainbow that needs 3 pounces
  { par: 140, balls: 12, ballSpeed: 3.2, party: true, giant: true, outside: 6 },
];

// deterministic per-level RNG so every level plays out the same way each time
export function mulberry32(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ---------- collision helpers ----------
export const hitsBox = (x, z, r, b) => {
  const cx = Math.min(Math.max(x, b.x0), b.x1), cz = Math.min(Math.max(z, b.z0), b.z1);
  const dx = x - cx, dz = z - cz;
  return dx * dx + dz * dz < r * r;
};
export function resolveCircle(pos, r, boxes) {
  for (const b of boxes) {
    const cx = Math.min(Math.max(pos.x, b.x0), b.x1), cz = Math.min(Math.max(pos.z, b.z0), b.z1);
    let dx = pos.x - cx, dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-9) { const d = Math.sqrt(d2); pos.x = cx + dx / d * r; pos.z = cz + dz / d * r; }
      else {
        const pl = pos.x - b.x0 + r, pr = b.x1 - pos.x + r, pt = pos.z - b.z0 + r, pb = b.z1 - pos.z + r;
        const m = Math.min(pl, pr, pt, pb);
        if (m === pl) pos.x = b.x0 - r; else if (m === pr) pos.x = b.x1 + r;
        else if (m === pt) pos.z = b.z0 - r; else pos.z = b.z1 + r;
      }
    }
  }
}

// yarn ball: sphere + thin darker wraps (wraps are one InstancedMesh — cheap draw calls)
const ballGeo = new THREE.SphereGeometry(BALL_R, 16, 12);
const wrapGeo = new THREE.TorusGeometry(BALL_R * .97, .05, 5, 18);
export function makeYarnBall(scene, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: .85 });
  const wrap = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(.72), roughness: .9 });
  const core = new THREE.Mesh(ballGeo, mat); core.castShadow = true; g.add(core);
  const n = 6 + (Math.random() * 2 | 0);
  const wraps = new THREE.InstancedMesh(wrapGeo, wrap, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) {
    e.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    m.compose(new THREE.Vector3(), q.setFromEuler(e), s);
    wraps.setMatrixAt(i, m);
  }
  g.add(wraps);
  g.position.y = BALL_R;
  scene.add(g);
  return g;
}