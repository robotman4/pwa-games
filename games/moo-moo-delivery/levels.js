// Level data: pars, roads, houses & orders, sheep/mud/stream/duck placements.
// Task 014: worlds are big now — roads are long winding journeys (~360–1150 units, 60–120 s of
// calm driving) with gentle S-curves (min radius ~20, the truck turns slowly). Roads are generated
// from a seeded random walk so the data stays small and every level is deterministic.

// ---------- road generation helpers (also used by game.js for placing scenery) ----------

// A seeded winding road: walks `length` units, steering by up to ±maxTurn rad per step,
// clamped so the turn radius stays ≥ minR (gentle S-curves the slow-turning truck can follow).
function genRoad(seed, length, maxTurn, minR = 20) {
  let s = seed % 2147483646 + 1;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  let a = (rnd() - .5) * .7; // start heading (roughly "up" the screen, ±20°)
  const pts = [[0, 0]];
  let x = 0, z = 0;
  for (let d = 0; d < length;) {
    const step = Math.min(12 + rnd() * 10, length - d);
    let da = (rnd() * 2 - 1) * maxTurn;
    if (Math.abs(da) < maxTurn * .35) da *= .2; // straights between the bends
    const maxDa = step / minR;
    da = Math.max(-maxDa, Math.min(maxDa, da));
    a += da;
    x -= Math.sin(a) * step; z -= Math.cos(a) * step;
    pts.push([+x.toFixed(2), +z.toFixed(2)]);
    d += step;
  }
  return pts;
}

// distance from (x, z) to the road polyline
export function roadDist(road, x, z) {
  let best = 1e9;
  for (let i = 0; i < road.length - 1; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t)));
  }
  return best;
}

// point on the road at distance d + its unit normal
export function roadPoint(road, d) {
  let acc = 0;
  for (let i = 0; i < road.length - 1; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
    if (acc + len >= d) {
      const t = (d - acc) / len;
      return { x: x1 + dx * t, z: z1 + dz * t, nx: -dz / len, nz: dx / len };
    }
    acc += len;
  }
  const [x, z] = road[road.length - 1];
  return { x, z, nx: 0, nz: -1 };
}

// world bounding box for scenery, padded around the whole road
export function roadBounds(road, pad = 36) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  road.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
  return { x0: x0 - pad, x1: x1 + pad, z0: z0 - pad, z1: z1 + pad };
}

// A perpendicular thing (stream, duck crossing) centred on the road at distance d.
function cross(road, d, half) {
  const p = roadPoint(road, d);
  return {
    stream: [[+(p.x + p.nx * half).toFixed(1), +(p.z + p.nz * half).toFixed(1), +(p.x - p.nx * half).toFixed(1), +(p.z - p.nz * half).toFixed(1)]],
    bridge: [[+p.x.toFixed(1), +p.z.toFixed(1)]],
    ducks: [[[+(p.x + p.nx * 6).toFixed(1), +(p.z + p.nz * 6).toFixed(1)], [+(p.x - p.nx * 6).toFixed(1), +(p.z - p.nz * 6).toFixed(1)]]],
    spot: (off, along = 0) => { const q = roadPoint(road, d + along); return [+(q.x + q.nx * off).toFixed(1), +(q.z + q.nz * off).toFixed(1)]; },
  };
}

// Place the level's houses along the road, alternating sides, each with its orders.
function mkHouses(road, dists, orders, side = 9) {
  return dists.map((d, i) => {
    const p = roadPoint(road, d);
    const off = (i % 2 ? side : -side);
    return { pos: [+(p.x + p.nx * off).toFixed(1), +(p.z + p.nz * off).toFixed(1)], orders: [orders[i]] };
  });
}

// ---------- the 12 levels (par ≈ 1.1 × expected bot time, tuned after test runs) ----------

function makeLevel(i, seed, length, maxTurn, cfg) {
  const road = genRoad(seed, length, maxTurn);
  // par ≈ 1.15 × the autoplay bot's measured time (tuned from test runs); cfg.par overrides
  const lv = { par: Math.round(length / 6.2 * 1.15), dairy: [0, 0], road, ...cfg };
  if (cfg.houses) lv.houses = mkHouses(road, cfg.houses[0], cfg.houses[1], cfg.side);
  if (cfg.crossings) cfg.crossings.forEach(([d, kind], k) => {
    const c = cross(road, d, kind === 'stream' ? 16 : 6);
    if (kind === 'stream') { (lv.streams ||= []).push(...c.stream); (lv.bridges ||= []).push(...c.bridge); }
    else (lv.ducks ||= []).push(...c.ducks);
    void k;
  });
  if (cfg.mudAt) lv.mud = cfg.mudAt.map(d => [...cross(road, d, 1.5).spot(1.5), 3.5]);
  if (cfg.iceAt) lv.ice = cfg.iceAt.map(d => [...cross(road, d, 2).spot(2), 3]);
  if (cfg.snowmanAt) lv.snowman = cross(road, cfg.snowmanAt, 0).spot(-5);
  return lv;
}

export const levels = [
  // 1 — golden morning home farm: one long gentle road, no obstacles, 3 milk houses.
  makeLevel(0, 101, 360, .38, { par: 49, houses: [[105, 215, 325], ['milk', 'milk', 'milk']] }),
  // 2 — sunny midday, windmill on a hill
  makeLevel(1, 202, 400, .5, { par: 63, houses: [[115, 235, 360], ['milk', 'eggs', 'hay']] }),
  // 3 — misty morning, duck pond
  makeLevel(2, 303, 440, .55, { par: 63, houses: [[120, 260, 400], ['milk', 'eggs', 'hay']] }),
  // 4 — orchard morning, wandering sheep appear
  makeLevel(3, 404, 480, .6, {
    par: 65,
    houses: [[120, 260, 400], ['milk', 'eggs', 'hay']],
    crossings: [[180, 'duck']],
  }),
  // 5 — lavender afternoon: first stream + bridge
  makeLevel(4, 505, 520, .6, {
    par: 82,
    houses: [[130, 270, 400, 500], ['milk', 'eggs', 'hay', 'milk']],
    crossings: [[200, 'stream'], [360, 'duck']],
  }),
  // 6 — fresh after rain: sticky mud patches
  makeLevel(5, 606, 560, .6, {
    par: 92,
    houses: [[130, 280, 420, 540], ['milk', 'eggs', 'hay', 'milk']],
    mudAt: [100, 270, 440],
    crossings: [[340, 'stream']],
  }),
  // 7 — lakeside: two streams + bridges
  makeLevel(6, 707, 590, .62, {
    par: 93,
    houses: [[140, 280, 420, 560], ['milk', 'eggs', 'hay', 'milk']],
    crossings: [[150, 'stream'], [400, 'stream'], [300, 'duck']],
  }),
  // 8 — sunflower noon: duck families crossing the road
  makeLevel(7, 808, 620, .62, {
    par: 104,
    houses: [[150, 300, 450, 590], ['milk', 'eggs', 'hay', 'milk']],
    crossings: [[100, 'duck'], [320, 'duck'], [520, 'duck']],
  }),
  // 9 — golden hour: narrow road between fences
  makeLevel(8, 909, 650, .52, {
    par: 108,
    houses: [[150, 310, 460, 580, 630], ['milk', 'eggs', 'hay', 'milk', 'eggs']],
    narrow: true,
    crossings: [[240, 'duck'], [500, 'stream']],
  }),
  // 10 — evening: lanterns, glowing windows, everything mixed
  makeLevel(9, 111, 665, .62, {
    par: 98,
    houses: [[160, 320, 480, 620], ['milk', 'eggs', 'hay', 'milk']],
    evening: true,
    mudAt: [200, 520],
    crossings: [[130, 'duck'], [400, 'stream'], [560, 'duck']],
  }),
  // 11 — autumn harvest: orange trees, falling leaves, pumpkins & leaf piles
  makeLevel(10, 121, 685, .62, {
    par: 108,
    season: 'autumn',
    houses: [[160, 330, 500, 670], ['apple', 'pumpkin', 'apple', 'pumpkin']],
    crossings: [[300, 'stream']],
  }),
  // 12 — snowy winter finale: snowfall, pines, icy patches, the snowman, cocoa & presents
  makeLevel(11, 131, 700, .62, {
    par: 117,
    winter: true, finale: true,
    houses: [[160, 330, 500, 690], ['cocoa', 'present', 'cocoa', 'present', 'cocoa']],
    iceAt: [240, 600],
    snowmanAt: 420,
  }),
];

// wandering sheep: scattered along the road from level 4 on
const sheepLevels = { 3: 8, 4: 6, 5: 6, 6: 5, 7: 5, 8: 5, 9: 5, 10: 4, 11: 4 };
for (const [i, n] of Object.entries(sheepLevels)) {
  const road = levels[i].road, arr = [];
  let len = 0;
  for (let k = 1; k < road.length; k++) len += Math.hypot(road[k][0] - road[k - 1][0], road[k][1] - road[k - 1][1]);
  for (let k = 0; k < n; k++) {
    const p = roadPoint(road, (k + .7) / (n + .4) * len);
    arr.push([+(p.x - p.nx * (7 + (k % 3) * 3)).toFixed(1), +(p.z - p.nz * (7 + (k % 3) * 3)).toFixed(1)]);
  }
  levels[i].sheep = arr;
}