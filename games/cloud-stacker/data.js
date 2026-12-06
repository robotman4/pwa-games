// Level data + piece shapes for Cloud Stacker (split out to keep game.js small)
export const COLS = 22;                 // columns 0..21 (big sky: tall staircases need room)
export const H = 0.6;                   // brick height
export const colX = c => c - (COLS - 1) / 2;   // column -> world x
export const rowY = r => (r + .5) * H;         // row -> world y of cell center
export const PASTELS = [0xffd6e7, 0xfff3c4, 0xd4f0ff, 0xe2ffd9, 0xe9dcff];
export const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0]; // C major pentatonic

export const CANDY = { red: 0xff5a5f, blue: 0x4f8df5, yellow: 0xffc93c, green: 0x5cc85c, orange: 0xff9a3c, purple: 0x9b6bff, cream: 0xf7ead0 };
export const BRICK_COLORS = [CANDY.red, CANDY.blue, CANDY.yellow, CANDY.green, CANDY.orange, CANDY.purple, CANDY.cream];

// piece shapes: cells [dx, dy], anchored at min corner
export const SHAPES = {
  I2: [[0, 0], [1, 0]],
  I3: [[0, 0], [1, 0], [2, 0]],
  O: [[0, 0], [1, 0], [0, 1], [1, 1]],
  L: [[0, 0], [0, 1], [0, 2], [1, 0]],
  T: [[0, 0], [1, 0], [2, 0], [1, 1]],
  step: [[0, 0], [1, 0], [2, 0], [2, 1]],
};
export const SHAPE_COLOR = { I2: CANDY.yellow, I3: CANDY.blue, O: CANDY.green, L: CANDY.orange, T: CANDY.purple, step: CANDY.red };

const norm = cells => {
  const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
export const ROTS = {}; // shape name -> unique 90° rotations
for (const k in SHAPES) {
  const list = []; let c = SHAPES[k];
  for (let i = 0; i < 4; i++) {
    const n = norm(c);
    if (!list.some(l => l.join() === n.join())) list.push(n);
    c = c.map(([x, y]) => [y, -x]);
  }
  ROTS[k] = list;
}
export const shapeW = cells => Math.max(...cells.map(c => c[0])) + 1;

// ---------------- levels ----------------
// Staircase levels: the kid waits at the island edge and climbs the staircase you build.
// Design invariant: |kid - goalEdge| === goalUp + 2, so the last step lands right next to
// the goal island and the kid can walk straight on. Left-goal levels: kid = goalUp + 3;
// right-goal levels: kid = 18 - goalUp. `rests` are the columns of mid-staircase rest
// islands (a small cloud island + gold flag: reach it for a mini celebration, then carry on).
// Stars are piece-count based (level.goalUp = the perfect build); par is just a generous
// calm-human clock (~60 s on level 1 up to ~120 s on the finale). bag = tray refill pool.
export const levels = [
  // 1. Gentle first climb: a short staircase with one rest island halfway up.
  { goalUp: 6, par: 60, start: [9, 12], kid: 9, goal: [0, 1], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'I2', 'step', 'I2', 'I3', 'O'], rests: [6] },
  { goalUp: 7, par: 66, start: [8, 11], kid: 11, goal: [20, 21], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'I3', 'I2', 'L'], butterfly: true, rests: [14, 16] },
  { goalUp: 8, par: 72, start: [11, 14], kid: 11, goal: [0, 1], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'I3', 'O', 'T'], driftCloud: true, rests: [7, 4] },
  { goalUp: 9, par: 78, start: [6, 9], kid: 9, goal: [20, 21], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'L', 'I3', 'T', 'O'], vines: true, rests: [13, 16] },
  { goalUp: 10, par: 82, start: [13, 16], kid: 13, goal: [0, 1], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'I3', 'I2', 'step'], rests: [9, 6] },
  { goalUp: 11, par: 86, start: [4, 7], kid: 7, goal: [20, 21], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'I3', 'O', 'L', 'I2'], windmill: true, rests: [11, 15] },
  { goalUp: 11, par: 90, start: [14, 17], kid: 14, goal: [0, 1], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'T', 'O'], butterfly: true, rests: [10, 6] },
  { goalUp: 12, par: 95, start: [3, 6], kid: 6, goal: [20, 21], bag: ['I2', 'I3', 'step', 'L', 'T', 'I2', 'step', 'L', 'I3', 'T', 'I2', 'step', 'I2'], windmill: true, rests: [10, 15] },
  { goalUp: 13, par: 100, start: [15, 18], kid: 15, goal: [0, 0], bag: ['I2', 'I3', 'step', 'L', 'T', 'O', 'I2', 'step', 'L', 'I3', 'T', 'O', 'I2', 'step', 'I2'], sunset: true, secret: true, rests: [10, 6] },
  { goalUp: 13, par: 105, start: [2, 5], kid: 5, goal: [20, 21], bag: ['I2', 'I3', 'step', 'L', 'T', 'O', 'I2', 'step', 'L', 'I3', 'T', 'O', 'I2', 'step', 'L', 'I3'], castle: true, rests: [10, 15] },
  // 11. Sunset bridge: golden-pink dusk, a tall cloud pillar mid-gap; two gold rest flags —
  //      reach each for a mini celebration, then the goal flag.
  { goalUp: 14, par: 112, start: [17, 20], kid: 17, goal: [0, 1], bag: ['I2', 'I3', 'step', 'I2', 'L', 'T', 'O', 'I2', 'step', 'I3', 'L', 'I2'], dusk: true, rests: [10, 5], pillar: 3 },
  // 12. Rainbow tower finale: starry night, the highest goal yet (15 rows); every completed
  //     row lights up in rainbow colors, rest islands on the way, a big smiling moon at the top.
  { goalUp: 15, par: 120, start: [17, 20], kid: 17, goal: [0, 0], bag: ['I2', 'I3', 'step', 'I2', 'L', 'T', 'O', 'I2', 'step', 'L', 'T', 'I3', 'O', 'I2', 'step'], night: true, rainbow: true, rests: [12, 7] },
];
