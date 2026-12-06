import { THREE as T } from '../../shared/engine.js';
import { HALF } from './levels.js';

const CONF = [0xf27a9a, 0x6aa6e0, 0xf5c74a, 0xa98ad6, 0x5cc2b8, 0xf2955a];

// ---------- level 10: birthday finale dressing ----------
// Paper garlands (instanced pennants + a thin string), bobbing balloon clusters, and a cake on the coffee table.
export function buildParty(scene, std, mesh, solid, rand) {
  const m = new T.Matrix4(), col = new T.Color();

  // ---------- two strings of paper pennants: back wall + right wall ----------
  const runs = [
    t => new T.Vector3(-12 + 24 * t, 4.8 - Math.sin(Math.PI * t) * 1.15, -HALF + .55),
    t => new T.Vector3(HALF - .55, 4.8 - Math.sin(Math.PI * t) * 1.15, -12 + 8.5 * t), // stops before the doorway
  ];
  const pennantPts = [];
  for (const run of runs) {
    const line = [];
    for (let i = 0; i <= 12; i++) line.push(run(i / 12));
    scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(line), 16, .025, 5), std(0xfbf3dd, { roughness: .9 })));
    for (let i = 1; i < 12; i++) pennantPts.push(line[i]);
  }
  const pennants = new T.InstancedMesh(new T.ConeGeometry(.3, .62, 4), std(0xffffff, { roughness: .8 }), pennantPts.length);
  pennantPts.forEach((p, i) => {
    m.makeRotationX(Math.PI).setPosition(p.x, p.y - .38, p.z); // point down, hang below the string
    pennants.setMatrixAt(i, m);
    pennants.setColorAt(i, col.setHex(CONF[i % CONF.length]));
  });
  scene.add(pennants);

  // ---------- balloon clusters tucked in the four corners ----------
  const clusters = [[-12, -11.3], [12.2, -11.3], [12.2, 10.8], [-12, 11.2]];
  const n = clusters.length * 3;
  const balloons = new T.InstancedMesh(new T.SphereGeometry(.5, 12, 10), std(0xffffff, { roughness: .35 }), n);
  const strings = new T.InstancedMesh(new T.CylinderGeometry(.015, .015, 1.6, 4), std(0xfff6e8, { roughness: .9 }), n);
  balloons.frustumCulled = strings.frustumCulled = false;
  const bseeds = [];
  for (const [cx, cz] of clusters) for (let i = 0; i < 3; i++) {
    bseeds.push([cx + (rand() - .5) * 1.7, 2.7 + rand() * 1.1, cz + (rand() - .5) * 1.7, rand() * 9]);
    balloons.setColorAt(bseeds.length - 1, col.setHex(CONF[bseeds.length % CONF.length]));
  }
  scene.add(balloons, strings);

  // ---------- birthday cake on the coffee table ----------
  const cakeX = -4.45, cakeZ = -6.9;
  mesh(new T.CylinderGeometry(.55, .55, .05, 16), std(0xfbf3dd, { roughness: .4 }), cakeX, 1.22, cakeZ); // plate
  mesh(new T.CylinderGeometry(.42, .45, .34, 16), std(0xf5a8bc, { roughness: .6 }), cakeX, 1.42, cakeZ); // sponge
  mesh(new T.CylinderGeometry(.44, .44, .09, 16), std(0xfffdf2, { roughness: .5 }), cakeX, 1.62, cakeZ); // frosting
  const candlePos = [0, 1, 2].map(i => [cakeX + Math.cos(i / 3 * Math.PI * 2) * .16, cakeZ + Math.sin(i / 3 * Math.PI * 2) * .16]);
  const candles = new T.InstancedMesh(new T.CylinderGeometry(.035, .035, .32, 6), std(0xffffff, { roughness: .5 }), 3);
  candlePos.forEach(([x, z], i) => { m.identity().setPosition(x, 1.82, z); candles.setMatrixAt(i, m); });
  scene.add(candles);
  const flames = new T.InstancedMesh(new T.SphereGeometry(.05, 6, 5), new T.MeshBasicMaterial({ color: 0xffc14d }), 3);
  flames.frustumCulled = false; scene.add(flames);

  return {
    update(dt, time) {
      // balloons bob gently on their strings
      bseeds.forEach(([bx, by, bz, ph], i) => {
        const y = by + Math.sin(time * 1.4 + ph) * .12, x = bx + Math.sin(time + ph) * .07;
        m.makeScale(1, 1.15, 1).setPosition(x, y, bz);
        balloons.setMatrixAt(i, m);
        m.identity().setPosition(x, y - 1.38, bz);
        strings.setMatrixAt(i, m);
      });
      balloons.instanceMatrix.needsUpdate = true;
      strings.instanceMatrix.needsUpdate = true;
      // candle flames dance
      candlePos.forEach(([x, z], i) => {
        const s = .8 + Math.sin(time * 11 + i * 2.1) * .3;
        m.makeScale(s, s * 1.4, s).setPosition(x, 2.02 + Math.sin(time * 9 + i) * .015, z);
        flames.setMatrixAt(i, m);
      });
      flames.instanceMatrix.needsUpdate = true;
    },
  };
}

// a little party hat for the kitten's head (shown on the big win)
export function makePartyHat(std) {
  const g = new T.Group();
  g.add(new T.Mesh(new T.ConeGeometry(.3, .72, 12), std(0xa98ad6, { roughness: .5 })));
  g.children[0].position.y = .36;
  const pom = new T.Mesh(new T.SphereGeometry(.11, 8, 6), std(0xf5c74a, { roughness: .4 }));
  pom.position.y = .76; g.add(pom);
  const band = new T.Mesh(new T.TorusGeometry(.27, .045, 6, 14), std(0xf27a9a, { roughness: .5 }));
  band.rotation.x = Math.PI / 2; band.position.y = .05; g.add(band);
  g.visible = false;
  return g;
}