// Level data + piece shapes for Cloud Stacker (split out to keep game.js small)
export const COLS = 10;                 // columns 0..9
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
// the goal island and the kid can walk straight on. par = bot pieces * 6 s (the bot uses
// exactly goalUp pieces: one flat step per hint cell). bag = tray refill pool (varied shapes
// for little hands; the autoplay bot builds the clean staircase itself).
export const levels = [
  { goalUp: 3, par: 18, start: [2, 6], kid: 6, goal: [0, 1], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'I2', 'step', 'I2', 'I3', 'O'] },
  { goalUp: 4, par: 24, start: [2, 7], kid: 7, goal: [0, 1], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'I3', 'I2', 'L'], butterfly: true },
  { goalUp: 5, par: 30, start: [2, 8], kid: 8, goal: [0, 1], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'I3', 'O', 'T'], driftCloud: true },
  { goalUp: 6, par: 36, start: [3, 9], kid: 9, goal: [0, 1], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'L', 'I3', 'T', 'O'], vines: true },
  { goalUp: 5, par: 30, start: [1, 7], kid: 1, goal: [8, 9], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'I3', 'I2', 'step'] },
  { goalUp: 6, par: 36, start: [0, 6], kid: 0, goal: [8, 9], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'I3', 'O', 'L', 'I2'], windmill: true },
  { goalUp: 7, par: 42, start: [0, 7], kid: 0, goal: [9, 9], bag: ['I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'I3', 'step', 'I2', 'T', 'O'], butterfly: true },
  { goalUp: 7, par: 42, start: [2, 9], kid: 9, goal: [0, 0], bag: ['I2', 'I3', 'step', 'L', 'T', 'I2', 'step', 'L', 'I3', 'T', 'I2', 'step', 'I2'], windmill: true },
  { goalUp: 6, par: 36, start: [2, 8], kid: 8, goal: [0, 0], bag: ['I2', 'I3', 'step', 'L', 'T', 'O', 'I2', 'step', 'L', 'I3', 'T', 'O', 'I2', 'step', 'I2'], sunset: true, secret: true },
  { goalUp: 7, par: 42, start: [0, 7], kid: 0, goal: [9, 9], bag: ['I2', 'I3', 'step', 'L', 'T', 'O', 'I2', 'step', 'L', 'I3', 'T', 'O', 'I2', 'step', 'L', 'I3'], castle: true },
  // 11. Sunset bridge: golden-pink dusk, a wide gap crossed on a floating cloud pillar;
  //     a gold checkpoint flag pops up mid-staircase — reach it for a mini celebration, then the goal flag.
  { goalUp: 6, par: 36, start: [6, 9], kid: 9, goal: [0, 1], bag: ['I2', 'I3', 'step', 'I2', 'L', 'T', 'O', 'I2', 'step', 'I3', 'L', 'I2'], dusk: true, checkpoint: 5, pillar: 3 },
  // 12. Rainbow tower finale: starry night, the highest goal yet; every completed row lights up
  //     in rainbow colors, and a big smiling moon waits at the top with fireworks.
  { goalUp: 7, par: 42, start: [6, 9], kid: 9, goal: [0, 0], bag: ['I2', 'I3', 'step', 'I2', 'L', 'T', 'O', 'I2', 'step', 'L', 'T', 'I3', 'O', 'I2', 'step'], night: true, rainbow: true },
];
