// Level data: pars, roads, houses & orders, sheep/mud/stream/duck placements.
export const levels = [
  {
    par: 20, dairy: [0, 0],
    road: [[0, 0], [0, -24]],
    houses: [{ pos: [0, -30], orders: ['milk'] }],
  },
  {
    par: 35, dairy: [0, 0],
    road: [[0, 0], [0, -14], [-8, -22], [-8, -32], [0, -40], [10, -40]],
    houses: [
      { pos: [-12, -30], orders: ['milk'] },
      { pos: [15, -44], orders: ['eggs'] },
    ],
  },
  {
    par: 50, dairy: [0, 0],
    road: [[0, 0], [0, -12], [8, -18], [8, -30], [-6, -38], [-14, -48], [-6, -58], [8, -62]],
    houses: [
      { pos: [12, -20], orders: ['milk'] },
      { pos: [-2, -44], orders: ['eggs'] },
      { pos: [13, -68], orders: ['hay'] },
    ],
  },
  {
    par: 55, dairy: [0, 0],
    road: [[0, 0], [0, -10], [-9, -18], [-9, -30], [4, -38], [12, -48], [4, -60]],
    houses: [
      { pos: [-14, -20], orders: ['milk'] },
      { pos: [1, -44], orders: ['eggs'] },
      { pos: [15, -62], orders: ['hay'] },
    ],
    sheep: [[-4, -20], [8, -32], [-2, -50], [8, -55]],
  },
  {
    par: 70, dairy: [0, 0],
    road: [[0, 0], [0, -12], [10, -20], [10, -32], [0, -40], [0, -52], [10, -60], [20, -60], [26, -50]],
    houses: [
      { pos: [-15, -22], orders: ['milk'] },
      { pos: [4, -60], orders: ['eggs'] },
      { pos: [32, -56], orders: ['hay'] },
      { pos: [22, -70], orders: ['milk'] },
    ],
    sheep: [[-6, -18], [14, -28], [4, -58], [16, -66], [-8, -40]],
    streams: [[8, -46, -8, -46]], // little blue stream crossing the road
    bridges: [[0, -46]], // wooden bridge deck over the stream
  },
  {
    par: 75, dairy: [0, 0],
    road: [[0, 0], [0, -12], [10, -20], [10, -34], [2, -42], [-8, -52], [-8, -64], [2, -72], [12, -72]],
    houses: [
      { pos: [15, -22], orders: ['milk'] },
      { pos: [-2, -48], orders: ['eggs'] },
      { pos: [-13, -66], orders: ['hay'] },
      { pos: [17, -76], orders: ['milk'] },
    ],
    sheep: [[5, -26], [-2, -46], [6, -68]],
    mud: [[10, -27, 3.5], [2, -42, 4], [-8, -58, 3.5]], // sticky mud: slow
  },
  {
    par: 85, dairy: [0, 0],
    road: [[0, 0], [0, -14], [-10, -22], [-10, -36], [-2, -46], [-2, -60], [8, -68], [18, -76], [28, -76]],
    houses: [
      { pos: [-15, -24], orders: ['milk'] },
      { pos: [-14, -50], orders: ['eggs'] },
      { pos: [4, -62], orders: ['hay'] },
      { pos: [20, -82], orders: ['milk'] },
      { pos: [34, -72], orders: ['eggs'] },
    ],
    sheep: [[-5, -28], [-14, -42], [2, -66], [22, -72]],
    streams: [[-18, -29, -2, -29], [-10, -53, 6, -53]],
    bridges: [[-10, -29], [-2, -53]],
  },
  {
    par: 90, dairy: [0, 0],
    road: [[0, 0], [0, -12], [12, -20], [12, -34], [2, -42], [2, -56], [12, -64], [24, -64], [30, -52]],
    houses: [
      { pos: [17, -22], orders: ['milk'] },
      { pos: [-4, -44], orders: ['eggs'] },
      { pos: [-2, -60], orders: ['hay'] },
      { pos: [16, -70], orders: ['milk'] },
      { pos: [36, -50], orders: ['eggs'] },
    ],
    // duck families crossing the road, back and forth (bump one → it quacks & flutters)
    ducks: [[[8, -27], [16, -27]], [[-2, -49], [6, -49]]],
  },
  {
    par: 100, dairy: [0, 0],
    road: [[0, 0], [0, -10], [8, -16], [8, -28], [0, -34], [0, -46], [8, -52], [8, -66], [-2, -74], [-2, -88], [8, -94]],
    houses: [
      { pos: [13, -18], orders: ['milk'] },
      { pos: [-6, -30], orders: ['eggs'] },
      { pos: [-6, -42], orders: ['hay'] },
      { pos: [14, -58], orders: ['milk'] },
      { pos: [-8, -80], orders: ['eggs'] },
      { pos: [14, -96], orders: ['hay'] },
    ],
    sheep: [[3, -22], [3, -40], [3, -58], [-7, -68], [3, -86]],
    narrow: true, // fences hug both sides of the road
  },
  {
    par: 120, dairy: [0, 0], evening: true, // warm sunset sky, glowing house windows
    road: [[0, 0], [0, -14], [10, -22], [10, -36], [0, -44], [-10, -52], [-10, -66], [0, -74], [10, -82], [22, -88], [32, -88]],
    houses: [
      { pos: [15, -24], orders: ['milk'] },
      { pos: [5, -50], orders: ['eggs'] },
      { pos: [-17, -50], orders: ['hay'] },
      { pos: [-4, -70], orders: ['milk'] },
      { pos: [16, -84], orders: ['eggs'] },
      { pos: [28, -94], orders: ['hay'] },
      { pos: [38, -82], orders: ['milk'] },
    ],
    sheep: [[5, -28], [5, -40], [-14, -44], [-6, -80], [16, -78]],
    mud: [[10, -29, 3.5], [-10, -64, 3]],
    streams: [[-16, -57, -4, -57]],
    bridges: [[-10, -57]],
    ducks: [[[-5, -8], [5, -8]], [[-15, -63], [-5, -63]]],
  },
  {
    // 11 — autumn harvest: orange trees, falling leaves, pumpkins & leaf piles
    par: 120, dairy: [0, 0], season: 'autumn',
    road: [[0, 0], [0, -12], [10, -20], [10, -34], [2, -42], [-6, -52], [-6, -64], [4, -72], [14, -74]],
    houses: [
      { pos: [15, -22], orders: ['apple'] },
      { pos: [-2, -48], orders: ['pumpkin'] },
      { pos: [-12, -56], orders: ['apple'] },
      { pos: [1, -68], orders: ['pumpkin'] },
      { pos: [18, -80], orders: ['apple'] },
      { pos: [20, -66], orders: ['pumpkin'] },
    ],
    sheep: [[5, -26], [-2, -46], [2, -58]],
  },
  {
    // 12 — snowy winter finale: snowfall, pines, icy patches, the snowman, cocoa & presents
    par: 120, dairy: [0, 0], winter: true, finale: true,
    road: [[0, 0], [0, -12], [8, -18], [8, -32], [0, -40], [-8, -48], [-8, -62], [0, -70], [10, -78], [22, -78]],
    houses: [
      { pos: [13, -20], orders: ['cocoa'] },
      { pos: [-3, -34], orders: ['present'] },
      { pos: [-14, -52], orders: ['cocoa'] },
      { pos: [-2, -66], orders: ['present'] },
      { pos: [14, -84], orders: ['cocoa'] },
      { pos: [28, -72], orders: ['present'] },
    ],
    ice: [[8, -25, 3], [-8, -55, 3]],
    snowman: [3, -44],
    sheep: [[3, -24], [-4, -44], [4, -66]],
  },
];
