// The cute vintage milk truck: cream rounded body, navy roof & fenders, wooden crate bed
// with silver milk cans, chunky tires with cream hubcaps, cow-face door logo.
import { THREE } from '../../shared/engine.js';
import { BOX, SPH, CYL, TOR, RBOX, M4, mergeMesh, blob, METALMAT, VCMAT } from './art.js';

const CREAM = 0xf3e3c3, NAVY = 0x3d5a99, WOOD = 0x9a6a3e, TIRE = 0x2b2b2b, GLASS = 0xbfe6ff;

function wheelGeo(r, w, side) { // tire + cream hubcap baked into one geometry, axle along X
  return mergeMesh([
    { geo: CYL, color: TIRE, mat: M4(0, 0, 0, r, w, r, 0, 0, Math.PI / 2) },
    { geo: CYL, color: CREAM, mat: M4(side * (w / 2 + .02), 0, 0, r * .55, .08, r * .55, 0, 0, Math.PI / 2) },
    { geo: CYL, color: 0xd8c9a8, mat: M4(side * (w / 2 + .05), 0, 0, r * .22, .06, r * .22, 0, 0, Math.PI / 2) },
  ]).geometry;
}

export function makeTruck() {
  const g = new THREE.Group();
  blob(g, true, // cab, hood, bed & trim — one merged draw call
    [RBOX(2.3, .95, 4.0, .3), CREAM, 0, 1.0, 0], // lower body
    [RBOX(1.9, .8, 1.15, .28), CREAM, 0, 1.55, -1.5], // hood
    [RBOX(2.1, 1.2, 1.5, .32), CREAM, 0, 2.0, -.55], // cab
    [RBOX(2.2, .42, 1.66, .2), NAVY, 0, 2.66, -.55], // navy roof
    [BOX, GLASS, 0, 2.1, -1.31, 1.55, .72, .1], // windshield
    [BOX, GLASS, -1.06, 2.1, -.55, .08, .66, .95], // side windows
    [BOX, GLASS, 1.06, 2.1, -.55, .08, .66, .95],
    [RBOX(.42, .5, 1.3, .2), NAVY, -1.06, .78, -1.35], // front fenders
    [RBOX(.42, .5, 1.3, .2), NAVY, 1.06, .78, -1.35],
    [RBOX(.5, .55, 1.4, .22), NAVY, -1.06, .8, 1.25], // rear fenders
    [RBOX(.5, .55, 1.4, .22), NAVY, 1.06, .8, 1.25],
    [SPH, 0xfff3b8, -.68, 1.55, -2.08, .2], // big round headlights
    [SPH, 0xfff3b8, .68, 1.55, -2.08, .2],
    [BOX, 0xe8e2d2, 0, .95, -2.06, 1.7, .28, .14], // bumper
    [SPH, 0xff5544, -.8, 1.4, 2.02, .13], [SPH, 0xff5544, .8, 1.4, 2.02, .13], // tail lights
    // wooden crate bed at the back
    [BOX, WOOD, 0, 1.56, .95, 2.05, .14, 1.95],
    [BOX, WOOD, 0, 1.9, 1.88, 2.05, .6, .12],
    [BOX, WOOD, -.99, 1.9, .95, .12, .6, 1.95],
    [BOX, WOOD, .99, 1.9, .95, .12, .6, 1.95],
    [BOX, WOOD, 0, 1.9, .02, 2.05, .6, .12],
    [BOX, 0x8a5c34, 0, 1.72, .95, 2.08, .1, 1.97], // slat line
  );
  // silver milk cans in the bed: body + lid + handle torus, metallic — one merged draw call
  const cans = [];
  [-.6, 0, .6].forEach(cx => cans.push(
    { geo: CYL, color: 0xd9dee4, mat: M4(cx, 2.05, 1.35, .3, .95, .3) },
    { geo: CYL, color: 0xc2c9d1, mat: M4(cx, 2.58, 1.35, .13, .2, .13) },
    { geo: TOR, color: 0xb0b7bf, mat: M4(cx, 2.78, 1.35, .15, .15, .15) },
  ));
  const cansMesh = mergeMesh(cans, METALMAT); g.add(cansMesh);
  // cute cow-face logo on both doors: white circle + black spots + pink nose
  const logo = [];
  [-1, 1].forEach(s => {
    const x = s * 1.17;
    logo.push({ geo: SPH, color: 0xffffff, mat: M4(x, 2.05, -.55, .05, .44, .44) });
    logo.push({ geo: SPH, color: 0x2a2a2a, mat: M4(x + s * .02, 2.28, -.4, .03, .13, .11) });
    logo.push({ geo: SPH, color: 0x2a2a2a, mat: M4(x + s * .02, 2.2, -.75, .03, .1, .13) });
    logo.push({ geo: SPH, color: 0x2a2a2a, mat: M4(x + s * .03, 1.93, -.55, .03, .09, .16) });
    logo.push({ geo: SPH, color: 0xf5a8b8, mat: M4(x + s * .03, 1.82, -.55, .02, .06, .1) });
  });
  g.add(mergeMesh(logo));
  // wheels (front r=.5, rear r=.62); spin is applied to rotation.x
  const wheels = [];
  [[-1.04, -1.35, .5, .36], [1.04, -1.35, .5, .36], [-1.07, 1.25, .62, .44], [1.07, 1.25, .62, .44]]
    .forEach(([wx, wz, r, w]) => {
      const m = new THREE.Mesh(wheelGeo(r, w, Math.sign(wx)), VCMAT); // vertex-colored: dark tire + cream hubcap
      m.position.set(wx, r, wz); m.castShadow = true; g.add(m); wheels.push({ w: m, r });
    });
  // bed group where the delivery crates ride (floor top at y≈1.63)
  const bed = new THREE.Group(); bed.position.set(0, 1.63, .95); g.add(bed);
  return { group: g, wheels, bed, cans: cansMesh };
}