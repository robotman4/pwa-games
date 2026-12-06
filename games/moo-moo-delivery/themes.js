// Task 013 — every level a different time of day & place (levels 1–10; 11–12 keep autumn/winter).
// themeFor(): sky / sun / hemisphere / ground tint (and optional dense fog) per level.
// addMood(): a hero landmark near the start of each level + tiny animated touches.
// Purely cosmetic — routes, difficulty and the win condition are untouched.
import { THREE } from '../../shared/engine.js';
import { BOX, SPH, SPH_LO, SPH_TINY, CYL, CONE12, TOR, RBOX, mat, M4, mergeMesh, blob } from './art.js';
import { makeTrees } from './scenery.js';

// ---------- per-level light & palette ----------
// sky, sun (color/intensity/position), hemi (sky/ground), ground tint, fog {near, far} | null
// Task 016: warmer, lighter storybook palette — grass toward 0x8cc63f, warm hemi bounce,
// `horizon` is the warm haze color the sky dome & fog fade into (like the reference picture).
const THEMES = [
  { sky: 0x9fd4f2, horizon: 0xffe7c2, sun: 0xffe2b0, sunI: 2.4, sunPos: [-34, 8, 26], hemi: 0xcfe6ff, hemiGround: 0x8a9a55, ground: 0x8cc63f }, // 1 golden-hour home farm (like the reference)
  { sky: 0x8ecdf4, horizon: 0xffeecf, sun: 0xfff0d8, sunI: 2.3, sunPos: [-26, 22, 24], hemi: 0xcfe6ff, hemiGround: 0x92a860, ground: 0x88c84a }, // 2 sunny midday, high sun
  { sky: 0xdde8ee, horizon: 0xf4ece0, sun: 0xfff2dc, sunI: 1.7, sunPos: [-22, 16, 24], hemi: 0xdfe9f0, hemiGround: 0x9cc078, ground: 0x8cc860, fog: { near: 30, far: 140 } }, // 3 misty morning
  { sky: 0x93d3f6, horizon: 0xffe9c6, sun: 0xffe9bc, sunI: 2.3, sunPos: [-28, 14, 24], hemi: 0xcfe6ff, hemiGround: 0x8fa65c, ground: 0x8cc63f }, // 4 orchard morning
  { sky: 0xa0d4f0, horizon: 0xffe9c8, sun: 0xffe6a8, sunI: 2.3, sunPos: [-30, 14, 22], hemi: 0xc8e2fa, hemiGround: 0x94a860, ground: 0x8ac84e }, // 5 lavender afternoon
  { sky: 0x9bd4f0, horizon: 0xffecd0, sun: 0xffeed0, sunI: 2.3, sunPos: [-24, 20, 20], hemi: 0xd2ecff, hemiGround: 0x8cae5e, ground: 0x86c84a }, // 6 fresh after rain
  { sky: 0x8ccdf4, horizon: 0xffe9c4, sun: 0xffe6b4, sunI: 2.3, sunPos: [-28, 16, 22], hemi: 0xcfe6ff, hemiGround: 0x8fa65c, ground: 0x8cc63f }, // 7 lakeside
  { sky: 0x8dd2f6, horizon: 0xffe9c2, sun: 0xffecac, sunI: 2.35, sunPos: [-26, 18, 20], hemi: 0xcde4fc, hemiGround: 0x92a65e, ground: 0x8cc84c }, // 8 sunflower noon
  { sky: 0xff8e60, horizon: 0xffd9a0, sun: 0xff9a48, sunI: 2.1, sunPos: [-38, 6, 20], hemi: 0xffc090, hemiGround: 0xa89a50, ground: 0x9ab84e }, // 9 golden-hour sunset
  { sky: 0xff9950, horizon: 0xffcf98, sun: 0xffa050, sunI: 2, sunPos: [-30, 9, 22], hemi: 0xffc890, hemiGround: 0x96a45c, ground: 0x88c250 }, // 10 evening (lanterns & stars)
];

export function themeFor(level, index) {
  if (level.winter) return { sky: 0xa8ccec, horizon: 0xeef3fa, sun: 0xeef2ff, sunI: 2.2, sunPos: [-30, 14, 22], hemi: 0xdfe9ff, hemiGround: 0xdfe8f2, ground: 0xeef3fa };
  if (level.season === 'autumn') return { sky: 0xa8d0ea, horizon: 0xf7e2b4, sun: 0xffe0a8, sunI: 2.2, sunPos: [-30, 14, 22], hemi: 0xcfe6ff, hemiGround: 0xb0a058, ground: 0xa0bc52 };
  return THEMES[Math.min(index, THEMES.length - 1)];
}

// ---------- landmark helpers ----------
// Soft radial-glow sun textures (cached per color): a warm core fading to transparent.
const SUN_TEX = {};
function sunTex(color) {
  if (SUN_TEX[color]) return SUN_TEX[color];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), col = new THREE.Color(color);
  const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb},1)`); grad.addColorStop(.18, `rgba(${rgb},.9)`);
  grad.addColorStop(.45, `rgba(${rgb},.28)`); grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (SUN_TEX[color] = t);
}
function sunDisc(scene, x, y, z, r, color) { // soft glowing sun sprite near the horizon
  // A sky object: keeps its direction and apparent size from the camera, so the truck can never drive up to it.
  const m = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTex(color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  const len = Math.hypot(x, y, z), dir = new THREE.Vector3(x, y, z).divideScalar(len);
  m.renderOrder = -1; m.frustumCulled = false; scene.add(m);
  m.onBeforeRender = (_r, _s, cam) => {
    const d = cam.far * .8;
    m.position.copy(cam.position).addScaledVector(dir, d); m.scale.setScalar(r * d / len * 2.2);
  };
}

// ---------- gradient sky dome (Task 016): light blue zenith → warm cream horizon ----------
// A big inverted sphere with a vertical CanvasTexture gradient, camera-relative (can't be reached).
export function makeSkyDome(top, horizon) {
  const c = document.createElement('canvas'); c.width = 2; c.height = 128;
  const g = c.getContext('2d');
  const hx = (n, f = 1) => '#' + new THREE.Color(n).multiplyScalar(f).getHexString();
  const grad = g.createLinearGradient(0, 0, 0, 128);
  // NOTE: with a low chase camera only ~10° of sky is visible, so the blue has to reach almost
  // to the horizon: blue until ~40% down, warm blend at the horizon line (50%).
  grad.addColorStop(0, hx(top)); grad.addColorStop(.30, hx(top, 1.04));
  grad.addColorStop(.40, hx(new THREE.Color(top).lerp(new THREE.Color(horizon), .45).getHex()));
  grad.addColorStop(.48, hx(horizon)); grad.addColorStop(.60, hx(horizon, .97)); grad.addColorStop(1, hx(horizon, .9));
  g.fillStyle = grad; g.fillRect(0, 0, 2, 128);
  const skyTex = new THREE.CanvasTexture(c); skyTex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 12),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }));
  mesh.renderOrder = -2; mesh.frustumCulled = false;
  mesh.onBeforeRender = (_r, _s, cam) => { mesh.position.copy(cam.position); mesh.scale.setScalar(cam.far * .4); };
  return mesh;
}

// ---------- addMood: hero landmark near the start + gentle animation ----------
// index 0..9 themes; 10 (autumn) & 11 (winter) are handled by seasons.js and get no landmark.
export function addMood(scene, index, level, curve, rnd, nearRoad, B) {
  const updaters = [];
  const side = -1; // landmark side: left of the road leaving the dairy
  const at = (d, off) => { // point d units along the road, offset sideways
    const p = curve.getPointAt(Math.min(1, d / curve.getLength()));
    const t = curve.getTangentAt(Math.min(1, d / curve.getLength()));
    return [p.x - t.z * off * side, p.z + t.x * off * side];
  };
  const ahead = (d, off) => { // point d units ALONG the road from the start, offset sideways
    const p = curve.getPointAt(0), t = curve.getTangentAt(0);
    return [p.x + t.x * d - t.z * off, p.z + t.z * d + t.x * off];
  };

  if (index === 0) { // ----- 1: golden morning at the home farm — veggie garden + water pump -----
    const [gx, gz] = at(10, 8);
    blob(scene, false,
      [BOX, 0x8a5c34, gx, .08, gz, 7, .16, 4.5],                                   // tilled plot
      ...Array.from({ length: 4 }, (_, k) => [BOX, k % 2 ? 0x55bb44 : 0x77cc55, gx, .3, gz - 1.5 + k, 6.4, .5, .8]), // green rows
      [CYL, 0x557799, gx - 4.6, 1.1, gz, .5, 2.2, .5],                            // pump column
      [CYL, 0x446688, gx - 4.6, 2.3, gz, .7, .5, .7],
      [CYL, 0x446688, gx - 3.8, 2.1, gz, .12, 1.4, .12, 0, 0, -1],                // spout
      [BOX, 0x8a5c34, gx - 5.4, 2.7, gz, 1.2, .14, .14, 0, 0, .35]);              // handle
    sunDisc(scene, ...(() => { const [ax, az] = ahead(160, 50); return [ax, 16, az]; })(), 14, 0xffd9a0); // low morning sun over the field
  } else if (index === 1) { // ----- 2: sunny midday — windmill on a hill -----
    const [mx, mz] = at(14, 13);
    blob(scene, false, [SPH_LO, 0x7cc84e, mx, 0, mz, 10, 3.2, 9]);                // the hill
    blob(scene, false,
      [CYL, 0xf2e3c8, mx, 6.2, mz, 2, 6.5, 1.7],                                  // tapered tower
      [CONE12, 0xcc4433, mx, 10.2, mz, 2.1, 2, 2.1],                             // red cap
      [CYL, 0x8a5c34, mx, 5.4, mz + 1.9, .35, .6, .35, Math.PI / 2, 0, 0]);      // axle
    const blades = mergeMesh([                                              // 4 sails + hub, ONE mesh, spins
      ...Array.from({ length: 4 }, (_, k) => ({ geo: BOX, color: k % 2 ? 0xf7f3e8 : 0xffee99, mat: M4(0, 0, 0, .55, 4.6, .12, 0, 0, k * Math.PI / 2 + .4) })),
      { geo: SPH, color: 0x8a5c34, mat: M4(0, 0, 0, .45) },
    ]);
    blades.position.set(mx, 9.4, mz + 2.2); scene.add(blades);
    updaters.push(dt => { blades.rotation.z += dt * 1.4; });
  } else if (index === 2) { // ----- 3: misty morning — duck pond, reeds & dew sparkles -----
    const [px, pz] = at(12, 9);
    blob(scene, false,
      [SPH_LO, 0x5ab4e8, px, .02, pz, 7, .06, 5.5],                             // the pond
      ...Array.from({ length: 2 }, (_, k) => [                                  // two ducks paddling
        [SPH, 0xffdd44, px - 2 + k * 3.4, .35, pz + (k ? 1.2 : -1), .45, .38, .58],
        [SPH, 0xffdd44, px - 2 + k * 3.4, .75, pz + (k ? 1.5 : -.7), .24],
        [CONE12, 0xff8820, px - 2 + k * 3.4, .72, pz + (k ? 1.85 : -.35), .09, .24, .09, -Math.PI / 2, k ? .3 : -.3, 0],
      ]).flat(),
      ...Array.from({ length: 7 }, (_, k) => {                                 // reeds by the shore
        const a = k / 7 * Math.PI * 2;
        return [CONE12, 0x4a9a3a, px + Math.cos(a) * 6.6, .9, pz + Math.sin(a) * 5.2, .08, 1.8, .08];
      }));
    // dew sparkles: one pulsing InstancedMesh of tiny white spheres
    const N = 26, dew = new THREE.InstancedMesh(SPH_TINY, new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
    const dum = new THREE.Object3D(), dewSpots = [];
    for (let i = 0; i < N; i++) {
      let x, z, tries = 0;
      do { x = B.x0 + rnd() * (B.x1 - B.x0); z = B.z0 + rnd() * (B.z1 - B.z0); } while (nearRoad(x, z) && ++tries < 20);
      dewSpots.push([x, .3 + rnd() * 1.4, z, rnd() * 6.28]);
    }
    scene.add(dew);
    updaters.push((dt, t) => {
      dewSpots.forEach(([x, y, z, ph], i) => {
        dum.position.set(x, y, z); dum.scale.setScalar(.05 + Math.abs(Math.sin(t * 2 + ph)) * .07);
        dum.updateMatrix(); dew.setMatrixAt(i, dum.matrix);
      });
      dew.instanceMatrix.needsUpdate = true;
    });
  } else if (index === 3) { // ----- 4: orchard — neat rows of apple trees -----
    const rows = [];
    for (let rx = 7; rx <= 17; rx += 5) for (let z = -8; z >= -34; z -= 5) {
      if (!nearRoad(rx, z)) rows.push([rx + rnd(), z + rnd()]);
    }
    makeTrees(scene, rows, rnd, null); // rows of apple trees (3 instanced meshes)
    blob(scene, false, // wooden sign-post with a red apple (no text!)
      [CYL, 0x8a5c34, 5.5, 1.1, -5, .14, 2.2, .14],
      [BOX, 0xb8834a, 5.5, 2.1, -5, 1.6, .9, .18],
      [SPH, 0xdd3322, 5.5, 2.1, -4.85, .3, .28, .12]);
  } else if (index === 4) { // ----- 5: lavender field with beehives -----
    const bushes = [];
    for (let rx = -6; rx >= -18; rx -= 3) for (let z = -12; z >= -34; z -= 1.4) {
      if (!nearRoad(rx, z)) bushes.push([rx + (rnd() - .5) * .4, z]);
    }
    const lavIM = new THREE.InstancedMesh(SPH_LO, new THREE.MeshStandardMaterial({ roughness: .8 }), bushes.length);
    const dum = new THREE.Object3D(), col = new THREE.Color();
    const LAV = [0xa86ee0, 0x9258cc, 0xbb88ee];
    bushes.forEach(([x, z], i) => {
      dum.position.set(x, .32, z); dum.scale.set(.38, .55 + rnd() * .22, .38); dum.updateMatrix();
      lavIM.setMatrixAt(i, dum.matrix); lavIM.setColorAt(i, col.set(LAV[i % 3]));
    });
    lavIM.castShadow = false; scene.add(lavIM);
    const [hx, hz] = at(7, 6);
    blob(scene, false, // three striped beehives with little landing boards
      ...[0, 1, 2].flatMap(k => [
        [BOX, 0xf2d24a, hx + k * 1.7, .55, hz, 1.3, 1.1, 1.1],
        [BOX, 0xffffff, hx + k * 1.7, 1.2, hz, 1.4, .22, 1.2],
        [BOX, 0x8a5c34, hx + k * 1.7, .1, hz + .8, 1, .12, .5],
      ]));
  } else if (index === 5) { // ----- 6: after rain — a big rainbow & shiny puddles -----
    const RAIN = [0xff2244, 0xff8800, 0xffee00, 0x22cc44, 0x2288ff, 0x8844ff];
    const bow = mergeMesh(RAIN.map((c, k) => ({ geo: TOR, color: c, mat: M4(0, 0, 0, 26 - k * 1.15, 26 - k * 1.15, 1) })),
      new THREE.MeshBasicMaterial({ vertexColors: true }));
    bow.scale.y = .8;
    const mid = curve.getPointAt(.45); // the rainbow hangs over the middle of the long drive
    bow.position.set(mid.x, 1, mid.z); bow.rotation.z = .06; scene.add(bow);
    // glistening puddles right beside the first stretch (drive near them for splashes)
    const wet = [];
    for (let d = 6; d < 26; d += 5) {
      const p = curve.getPointAt(d / curve.getLength());
      wet.push([SPH, 0x7cc4ee, p.x + (rnd() < .5 ? -4.4 : 4.4), .03, p.z + rnd() * 2, 1.6, .05, 1.2]);
    }
    blob(scene, false, ...wet);
    updaters.push((dt, t) => { bow.position.y = 1 + Math.sin(t * .7) * .4; }); // the rainbow breathes gently
  } else if (index === 6) { // ----- 7: lakeside — the lake, a little sailboat & jetty (by the first bridge) -----
    const br = (level.bridges && level.bridges[0]) || [12, -28]; // the stream flows into the lake west of the bridge
    const lx = br[0] - 14, lz = br[1] - 4;
    blob(scene, false, [SPH_LO, 0x4aa8e8, lx, .02, lz, 8, .06, 6]);             // the lake (east shore clear of the road)
    const boat = new THREE.Group(); boat.position.set(lx - 2, 0, lz - 1.5); scene.add(boat);
    blob(boat, false,
      [RBOX(2.6, .9, 1.2, .3), 0xc8402e, 0, .45, 0],                            // red hull
      [CYL, 0x8a5c34, 0, 2, 0, .07, 3, .07],                                    // mast
      [BOX, 0xf7f3e8, .75, 2, 0, 1.5, 2.4, .06, 0, 0, -.12],                   // white sail
      [BOX, 0xffcc44, -.6, 2.6, 0, .9, .6, .05]);                              // yellow jib
    blob(scene, false, // little wooden jetty reaching into the lake from the east shore
      ...[0, 1, 2, 3, 4].flatMap(k => [[BOX, 0x9a6a3a, lx + 8 - k * 1.1, .45, lz, 1, .18, 1.6]]));
    updaters.push((dt, t) => { boat.rotation.z = Math.sin(t * 1.3) * .06; boat.position.y = Math.sin(t * 1.7) * .08; });
  } else if (index === 7) { // ----- 8: sunflower fields & a parked red tractor -----
    const stems = [], heads = [];
    for (let rx = 7; rx <= 19; rx += 3) for (let z = -6; z >= -26; z -= 1.6) {
      if (!nearRoad(rx, z)) { stems.push([rx, z]); heads.push([rx, 1.5 + rnd() * .4, z]); }
    }
    const dum = new THREE.Object3D();
    const stemIM = new THREE.InstancedMesh(CYL, mat(0x3f9a3a), stems.length);
    stems.forEach(([x, z], i) => { dum.rotation.set(0, 0, 0); dum.position.set(x, .8, z); dum.scale.set(.05, 1.6, .05); dum.updateMatrix(); stemIM.setMatrixAt(i, dum.matrix); });
    const headGeo = mergeMesh([ // one sunflower head template: 6 golden petals + brown center
      ...Array.from({ length: 6 }, (_, k) => ({ geo: SPH_TINY, color: 0xffcc22, mat: M4(Math.cos(k / 6 * Math.PI * 2) * .3, Math.sin(k / 6 * Math.PI * 2) * .3, 0, .2, .2, .1) })),
      { geo: SPH_TINY, color: 0x7a4a1e, mat: M4(0, 0, .06, .22, .22, .14) },
    ]).geometry;
    const headIM = new THREE.InstancedMesh(headGeo, mat(0xffffff), heads.length);
    heads.forEach(([x, y, z], i) => { dum.position.set(x, y, z); dum.scale.setScalar(1); dum.updateMatrix(); headIM.setMatrixAt(i, dum.matrix); });
    stemIM.castShadow = headIM.castShadow = false; scene.add(stemIM, headIM);
    const [tx, tz] = at(9, 7);
    blob(scene, false, // parked red tractor: body, cab, big back wheels, small front wheels
      [RBOX(2.4, 1, 3.4, .2), 0xd8382a, tx, 1, tz],
      [RBOX(1.6, 1, 1.4, .2), 0xd8382a, tx, 1.9, tz + .7],
      [BOX, 0xaaddff, tx, 2, tz + 1.45, 1.2, .7, .1],
      ...[[-1.2, -.9, .8], [1.2, -.9, .8]].map(([wx, wz, r]) => [CYL, 0x2b2b2b, tx + wx, r, tz + wz, r, .35, r, 0, 0, Math.PI / 2]),
      ...[[-.9, 1.2, .45], [.9, 1.2, .45]].map(([wx, wz, r]) => [CYL, 0x2b2b2b, tx + wx, r, tz - wz, r, .25, r, 0, 0, Math.PI / 2]));
  } else if (index === 8) { // ----- 9: golden-hour sunset — a big low sun like the reference -----
    sunDisc(scene, ...(() => { const [ax, az] = ahead(190, 25); return [ax, 13, az]; })(), 18, 0xffb040);
    sunDisc(scene, ...(() => { const [ax, az] = ahead(191, 25); return [ax, 13, az]; })(), 26, 0xff8848); // soft halo behind it
    const [wx, wz] = at(12, 9);
    blob(scene, false, // a lone windpump silhouette catching the sunset
      [CYL, 0x6a4a3a, wx, 2.2, wz, .16, 4.4, .16],
      [BOX, 0x8a5c34, wx, 4.3, wz, 2.6, .5, .1],
      [BOX, 0x8a5c34, wx, 3.4, wz, .12, 2, .12, 0, 0, .5]);
  } else if (index === 9) { // ----- 10: evening — lanterns along the road & first stars -----
    const n = Math.floor(curve.getLength() / 9);
    const postIM = new THREE.InstancedMesh(CYL, mat(0x5a3a26), n);
    const lampIM = new THREE.InstancedMesh(SPH, new THREE.MeshStandardMaterial({ color: 0xffdd77, emissive: 0xffaa33, emissiveIntensity: 1.2 }), n);
    const dum = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const s = (i + .5) / n, p = curve.getPointAt(s), t = curve.getTangentAt(s);
      const px = p.x - t.z * 4.6, pz = p.z + t.x * 4.6;
      dum.rotation.set(0, 0, 0);
      dum.position.set(px, 1.3, pz); dum.scale.set(.09, 2.6, .09); dum.updateMatrix(); postIM.setMatrixAt(i, dum.matrix);
      dum.position.set(px, 2.75, pz); dum.scale.setScalar(.28); dum.updateMatrix(); lampIM.setMatrixAt(i, dum.matrix);
    }
    postIM.castShadow = lampIM.castShadow = false; scene.add(postIM, lampIM);
    // first stars: tiny white spheres scattered on the evening sky dome
    const S = 36, stars = new THREE.InstancedMesh(SPH_TINY, new THREE.MeshBasicMaterial({ color: 0xfffbe8 }), S);
    for (let i = 0; i < S; i++) {
      const a = rnd() * Math.PI * 2, e = .35 + rnd() * .9, r = 150;
      dum.position.set(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
      dum.scale.setScalar(.5 + rnd() * .7); dum.updateMatrix(); stars.setMatrixAt(i, dum.matrix);
    }
    stars.frustumCulled = false; scene.add(stars);
    updaters.push((dt, t) => { // lamps twinkle a little
      lampIM.material.emissiveIntensity = 1.1 + Math.sin(t * 3.1) * .25;
      stars.rotation.y = t * .005;
    });
  }

  return updaters.length ? { update(dt, t) { updaters.forEach(u => u(dt, t)); } } : null;
}