// finale.js — the two special finale levels of Splashy Copter (levels 11 & 12).
// 11 "Harbor town": a seaside town with a lighthouse, bobbing boats and seagulls.
//    Fires burn on boat decks and the pier; you refill from the sea ANYWHERE on the water.
// 12 "Snowy mountain village": snowy chalets, pine trees, a ski lift. Little campfires
//    got out of hand; water freezes into sparkly snowflake bursts on the snow, and at the
//    end the villagers build a snowman wearing the pilot's hat.
// Kept separate from game.js so levels 1–10 stay untouched.
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { makeCopter } from './copter.js';
import { buildHarborStreets } from './streets.js';
import { makeChibi } from '../../shared/toys.js';
import { startMusic } from '../../shared/music.js';

// Proper little seagulls: white body, grey flapping wings, orange beak — instanced, 4 draw calls.
function makeSeagulls(THREE, scene, count, { rand, S, FLY_H }) {
  const n = Math.max(1, count);
  const bodyGeo = new THREE.SphereGeometry(.26, 10, 8);
  bodyGeo.scale(1.3, .75, .8);                                // stretched into a little bird
  const bodyIM = new THREE.InstancedMesh(bodyGeo, S(0xffffff, { roughness: .5 }), n);
  const wingIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.8, .05, .32).translate(.4, 0, 0), S(0xb9c6d2), n * 2);
  const tipIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.22, .045, .26).translate(.11, 0, 0), S(0x6b7683), n * 2);
  const beakIM = new THREE.InstancedMesh(new THREE.ConeGeometry(.07, .22, 6).rotateX(Math.PI / 2), S(0xff8c1a), n);
  for (const im of [bodyIM, wingIM, tipIM, beakIM]) {
    im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(im);
  }
  const birds = [];
  for (let i = 0; i < count; i++) {
    birds.push({
      a: rand(0, 6.3), r: rand(7, 15), sp: rand(.22, .4) * (i % 2 ? 1 : -1),
      cx: rand(-8, 8), cz: rand(-20, -6), ph: rand(0, 6), y: FLY_H + rand(-.6, .6),
    });
  }
  const dm = new THREE.Object3D(), wd = new THREE.Object3D(), td = new THREE.Object3D(), bd = new THREE.Object3D(), mw = new THREE.Matrix4();
  return (dt, time, copterPos, onHit, onBump) => {
    birds.forEach((b, i) => {
      b.a += b.sp * dt;
      const x = b.cx + Math.cos(b.a) * b.r, z = b.cz + Math.sin(b.a) * b.r;
      const yaw = -b.a - Math.PI / 2 * Math.sign(b.sp);
      const y = b.y + Math.sin(time * 1.3 + b.ph) * .3;
      dm.position.set(x, y, z); dm.rotation.set(0, yaw, Math.sign(b.sp) * .12); dm.scale.setScalar(1);
      dm.updateMatrix(); bodyIM.setMatrixAt(i, dm.matrix);
      bd.position.set(0, .03, .32); bd.rotation.set(0, 0, 0); bd.scale.setScalar(1); bd.updateMatrix();
      mw.multiplyMatrices(dm.matrix, bd.matrix); beakIM.setMatrixAt(i, mw);
      const flap = Math.sin(time * 7 + b.ph) * .5;
      for (const s of [1, -1]) {
        const k = i * 2 + (s > 0 ? 0 : 1);
        // right wing: flap around z; left wing: same flap, then mirrored with a Y-turn
        wd.position.set(0, .06, 0); wd.rotation.set(0, s > 0 ? 0 : Math.PI, flap); wd.scale.setScalar(1);
        wd.updateMatrix();
        mw.multiplyMatrices(dm.matrix, wd.matrix); wingIM.setMatrixAt(k, mw);
        td.position.set(.76, 0, 0); td.rotation.set(0, 0, 0); td.scale.setScalar(1); td.updateMatrix();
        mw.multiplyMatrices(wd.matrix, td.matrix); mw.premultiply(dm.matrix); tipIM.setMatrixAt(k, mw);
      }
      const d = Math.hypot(x - copterPos.x, b.y - copterPos.y, z - copterPos.z);
      if (d < 1.8 && onHit()) onBump(copterPos);
    });
    for (const im of [bodyIM, wingIM, tipIM, beakIM]) im.instanceMatrix.needsUpdate = true;
  };
}

let music = null;
export function stopFinaleMusic() { if (music) { music.stop(); music = null; } }

const RING_R = 2.5, INNER_R = 1, FIRE_TIME = 1.5;
const FLY_H = 8, SPEED = 9;
const TANK_MAX = 3, TANK_USE = TANK_MAX / 4;     // small tank: the buoy run is the real cost, like the town's far lakes
const RAINBOW = [0xff3355, 0xff9500, 0xffee00, 0x66dd44, 0x2299ff, 0x9955ff];
const mulberry32 = s => () => {
  s |= 0; s = s + 0x6D2B79F5 | 0;
  let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

export function buildFinale(api, level, levelIndex) {
  stopFinaleMusic();
  const { scene, THREE } = api;
  const snow = level.theme === 'snow';
  const startBg = () => {
    if (!music && api.playing && api.audio) music = startMusic(api.audio, { mood: snow ? 'cozy' : 'happy' });
  };
  const S = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, ...o });
  // little synthesized slides/glides (the engine's api.audio, null until first tap)
  const blip = (f0, f1, dur, type = 'sine', vol = .12, when = 0) => {
    const ac = api.audio; if (!ac) return;
    const t0 = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(Math.min(vol, .1), t0);
    g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t0); o.stop(t0 + dur + .02);
  };
  const srnd = mulberry32(levelIndex * 7919 + 707);
  const rand = (a, b) => a + srnd() * (b - a);
  const pick = arr => arr[Math.floor(srnd() * arr.length)];

  scene.background = new THREE.Color(snow ? 0xd6ebff : 0xa8dcff);
  scene.traverse(o => {                                              // warm sunny light
    if (o.isDirectionalLight) { o.color.set(0xfff0d0); o.intensity = 2.0; }
    else if (o.isHemisphereLight) { o.intensity = 1.15; o.groundColor.set(snow ? 0xb9cde6 : 0x9fb97e); }
  });

  // flyable area (the sea and the hills are decoration beyond it)
  const BX = 19, BZ0 = snow ? -17 : -27, BZ1 = 17;
  const SEA_Z = -15.6;                                              // water starts here (harbor: the sea lies at −z)

  const dummy = new THREE.Object3D();
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const pads = [];                                                  // surfaces the ring can sit on
  const addPad = (x, z, hw, hd, y) => pads.push({ x, z, hw, hd, y });
  const surfaceY = (x, z) => {
    for (const p of pads) if (Math.abs(x - p.x) < p.hw && Math.abs(z - p.z) < p.hd) return p.y;
    return .06;
  };

  // ================= world =================
  let updateWorld = () => {};
  const BUOY = { x: -16.5, z: -26 };                                 // harbor refill marker (anywhere on water refills)
  let boats = [];
  let houses = [];                                  // harbor town houses (fires sit on some)
  let PIER_X = 0, DECK_Y = 0;                      // harbor pier (fires sit on the deck)

  if (snow) {
    // ---- snowy ground ----
    const g = new THREE.Mesh(new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2), S(0xf3f8ff, { roughness: .8 }));
    g.receiveShadow = true; scene.add(g);

    // ---- chalets: wood bodies + pitched roofs + thick white snow caps ----
    const CHALETS = [[-12, -9], [0, -11], [11, -8], [-8, 1], [7, 2], [-15, 7], [14, 9]];
    const WALLS = [0x9c6b45, 0xb98a5a, 0x8d5a3a, 0xc9a06a];
    const ROOFS = [0x7a4a30, 0x8d6e63, 0x6d4331];
    const cBody = new RoundedBoxGeometry(1, 1, 1, 2, .06);
    const cRoofGeo = new THREE.CylinderGeometry(.75, .75, 1, 3, 1, false, Math.PI).rotateX(Math.PI / 2);
    const bodyIM = new THREE.InstancedMesh(cBody, S(0xffffff), CHALETS.length);
    const roofIM = new THREE.InstancedMesh(cRoofGeo, S(0xffffff), CHALETS.length);
    const snowIM = new THREE.InstancedMesh(cRoofGeo, S(0xffffff, { roughness: .9 }), CHALETS.length);
    bodyIM.castShadow = bodyIM.receiveShadow = roofIM.castShadow = true;
    for (const im of [bodyIM, roofIM, snowIM]) { im.frustumCulled = false; scene.add(im); }
    const wins = [], doors = [];
    CHALETS.forEach(([cx, cz], i) => {
      const w = 4.4 + rand(0, .5), d = 4 + rand(0, .4), h = 2.6 + rand(0, .6), roofH = rand(.9, 1.1);
      const yaw = rand(-.15, .15);
      dummy.rotation.set(0, yaw, 0); dummy.scale.set(w, h, d);
      dummy.position.set(cx, h / 2, cz); dummy.updateMatrix();
      bodyIM.setMatrixAt(i, dummy.matrix); bodyIM.setColorAt(i, new THREE.Color(WALLS[i % WALLS.length]));
      const rs = roofH / 1.125;
      dummy.position.set(cx, h - .1 + .375 * rs, cz); dummy.scale.set((w + .3) / 1.3, rs, d + .3); dummy.updateMatrix();
      roofIM.setMatrixAt(i, dummy.matrix); roofIM.setColorAt(i, new THREE.Color(ROOFS[i % ROOFS.length]));
      // the snow cap: a slightly bigger white prism hugging the roof
      dummy.position.y += .14; dummy.scale.multiplyScalar(1.04); dummy.updateMatrix();
      snowIM.setMatrixAt(i, dummy.matrix); snowIM.setColorAt(i, new THREE.Color(0xffffff));
      addPad(cx, cz, w / 2 + .4, d / 2 + .4, h + .5);
      wins.push([cx - .9, 1.5, cz + d / 2 + .03], [cx + .9, 1.5, cz + d / 2 + .03]);
      doors.push([cx, .75, cz + d / 2 + .05]);
    });
    bodyIM.instanceColor.needsUpdate = roofIM.instanceColor.needsUpdate = snowIM.instanceColor.needsUpdate = true;
    const winIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.7, .8, .12),
      S(0xffe08a, { emissive: 0xff9922, emissiveIntensity: 1.2 }), wins.length);
    const doorIM = new THREE.InstancedMesh(new RoundedBoxGeometry(.9, 1.5, .14, 2, .05), S(0x5a3a26), doors.length);
    winIM.frustumCulled = doorIM.frustumCulled = false;
    wins.forEach((p, i) => { dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.position.set(...p); dummy.updateMatrix(); winIM.setMatrixAt(i, dummy.matrix); });
    doors.forEach((p, i) => { dummy.position.set(...p); dummy.updateMatrix(); doorIM.setMatrixAt(i, dummy.matrix); });
    scene.add(winIM, doorIM);

    // ---- pine trees: trunk + 3 stacked cones, all instanced ----
    const PINES = 20;
    const pineSpots = [];
    while (pineSpots.length < PINES) {
      const x = rand(-BX - 2, BX + 2), z = rand(-20, 15);
      if (CHALETS.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 5)) continue;
      if (pineSpots.some(([px, pz]) => Math.hypot(px - x, pz - z) < 3.4)) continue;
      pineSpots.push([x, z]);
    }
    const trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .22, .9, 6), S(0x6d4331), PINES);
    const coneIM = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1.5, 7), S(0x2f7d4f, { roughness: .8 }), PINES * 3);
    trunkIM.frustumCulled = coneIM.frustumCulled = false;
    coneIM.castShadow = true;
    pineSpots.forEach(([x, z], i) => {
      const s = rand(.85, 1.35);
      dummy.rotation.set(0, 0, 0); dummy.scale.set(s, s, s);
      dummy.position.set(x, .45 * s, z); dummy.updateMatrix(); trunkIM.setMatrixAt(i, dummy.matrix);
      [[1.5, 1.9], [1.15, 2.9], [.8, 3.8]].forEach(([r, y], k) => {
        dummy.scale.set(r * s, s, r * s);
        dummy.position.set(x, y * s, z); dummy.updateMatrix(); coneIM.setMatrixAt(i * 3 + k, dummy.matrix);
      });
    });
    scene.add(trunkIM, coneIM);

    // ---- ski lift: two towers, a cable, and four cabins gliding along it ----
    const LA = [-17, -14], LB = [17, -13], CABLE_Y = 6.6;
    const towerIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, CABLE_Y, .5), S(0x4a5568), 2);
    const armIM = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, .22, .22), S(0x4a5568), 2);
    towerIM.frustumCulled = armIM.frustumCulled = false;
    [LA, LB].forEach(([x, z], i) => {
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
      dummy.position.set(x, CABLE_Y / 2, z); dummy.updateMatrix(); towerIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, CABLE_Y, z); dummy.updateMatrix(); armIM.setMatrixAt(i, dummy.matrix);
    });
    scene.add(towerIM, armIM);
    const cableLen = Math.hypot(LB[0] - LA[0], LB[1] - LA[1]);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, cableLen, 4), S(0x333c4a));
    cable.position.set((LA[0] + LB[0]) / 2, CABLE_Y, (LA[1] + LB[1]) / 2);
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(LB[0] - LA[0], 0, LB[1] - LA[1]).normalize());
    scene.add(cable);
    const cabIM = new THREE.InstancedMesh(new RoundedBoxGeometry(.85, .75, .75, 2, .14), S(0xffffff), 4);
    const hangIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .03, .5, 4), S(0x333c4a), 4);
    cabIM.frustumCulled = hangIM.frustumCulled = false;
    for (let i = 0; i < 4; i++) cabIM.setColorAt(i, new THREE.Color(RAINBOW[(i + 2) % RAINBOW.length]));
    cabIM.instanceColor.needsUpdate = true;
    scene.add(cabIM, hangIM);

    // ---- gentle falling snow (instanced flakes drifting around the village) ----
    const FLK = 80;
    const flkIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.07, 5, 4),
      new THREE.MeshBasicMaterial({ color: 0xffffff }), FLK);
    flkIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    flkIM.frustumCulled = false; scene.add(flkIM);
    const flakes = [];
    for (let i = 0; i < FLK; i++) flakes.push({ x: rand(-26, 26), y: rand(0, 14), z: rand(-24, 20), sp: rand(.5, 1.1), ph: rand(0, 6) });

    updateWorld = (dt, time) => {
      for (let i = 0; i < 4; i++) {                        // cabins glide up and down the cable
        const t = (time * .05 + i / 4) % 1;
        const x = LA[0] + (LB[0] - LA[0]) * t, z = LA[1] + (LB[1] - LA[1]) * t;
        dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
        dummy.position.set(x, CABLE_Y - .85, z); dummy.updateMatrix(); cabIM.setMatrixAt(i, dummy.matrix);
        dummy.position.set(x, CABLE_Y - .28, z); dummy.updateMatrix(); hangIM.setMatrixAt(i, dummy.matrix);
      }
      cabIM.instanceMatrix.needsUpdate = hangIM.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < FLK; i++) {                     // snowflakes fall + sway, wrap around
        const f = flakes[i];
        f.y -= f.sp * dt;
        if (f.y < 0) { f.y = 14; f.x = rand(-26, 26); f.z = rand(-24, 20); }
        dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
        dummy.position.set(f.x + Math.sin(time * 1.2 + f.ph) * .6, f.y, f.z);
        dummy.updateMatrix(); flkIM.setMatrixAt(i, dummy.matrix);
      }
      flkIM.instanceMatrix.needsUpdate = true;
    };
  } else {
    // ================= HARBOR TOWN =================
    // the sea lies at −z (so the default camera looks out over the water), land at z > −15
    const land = new THREE.Mesh(new THREE.PlaneGeometry(320, 200).rotateX(-Math.PI / 2), S(0x7ccf5a));
    land.position.z = 85; land.receiveShadow = true; scene.add(land);
    // far flat sea to the horizon + a near sea with gentle vertex-displaced waves
    const farSea = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2),
      S(0x3aa8e0, { roughness: .3 }));
    farSea.position.set(0, .01, -335); scene.add(farSea);
    const SEA_SX = 48, SEA_SZ = 18;
    const seaGeo = new THREE.PlaneGeometry(220, 70, SEA_SX, SEA_SZ).rotateX(-Math.PI / 2);
    seaGeo.translate(0, 0, -50);                                          // covers z −85..−15
    const seaMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .1 });
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.position.y = .04; scene.add(sea);
    const seaPos = seaGeo.attributes.position;
    const seaCol = new THREE.BufferAttribute(new Float32Array(seaPos.count * 3), 3);
    seaGeo.setAttribute('color', seaCol);
    const baseC = new THREE.Color(0x3aa8e0), crestC = new THREE.Color(0x8fd6f5), tmpCol = new THREE.Color();
    const waveH = (x, z, t) => Math.sin(x * .32 + t * 1.1) * .13 + Math.sin(z * .45 - t * .8) * .1
      + Math.sin((x + z) * .18 + t * .55) * .07;
    const writeSea = t => {
      for (let i = 0; i < seaPos.count; i++) {
        const h = waveH(seaPos.getX(i), seaPos.getZ(i), t);
        seaPos.setY(i, h);
        tmpCol.copy(baseC).lerp(crestC, Math.max(0, Math.min(1, h / .22 + .15)));
        seaCol.setXYZ(i, tmpCol.r, tmpCol.g, tmpCol.b);
      }
      seaPos.needsUpdate = true; seaCol.needsUpdate = true;
      seaGeo.computeVertexNormals();
    };
    // white foam dots lapping along the beach
    const FOAM = 30;
    const foamIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.5, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 }), FOAM);
    foamIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    foamIM.frustumCulled = false; scene.add(foamIM);
    const foamSpots = [];
    for (let i = 0; i < FOAM; i++) foamSpots.push({
      x: -50 + i * (100 / (FOAM - 1)) + rand(-1.2, 1.2), z: -15.35 + rand(-.25, .45), ph: rand(0, 6), s: rand(.7, 1.4),
    });
    const writeFoam = t => {
      foamSpots.forEach((f, i) => {
        const p = 1 + Math.sin(t * 1.6 + f.ph) * .3;
        dummy.rotation.set(0, 0, 0);
        dummy.position.set(f.x, .1, f.z + Math.sin(t * 1.1 + f.ph) * .18);
        dummy.scale.set(f.s * p, .16, f.s * .7);
        dummy.updateMatrix(); foamIM.setMatrixAt(i, dummy.matrix);
      });
      foamIM.instanceMatrix.needsUpdate = true;
    };
    // sun sparkles twinkling on the water
    const SPARK = 18;
    const sparkIM = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.14),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), SPARK);
    sparkIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sparkIM.frustumCulled = false; scene.add(sparkIM);
    const sparks = [];
    for (let i = 0; i < SPARK; i++) sparks.push({ x: rand(-28, 28), z: rand(-40, -17), ph: rand(0, 6) });
    const writeSparkles = t => {
      sparks.forEach((s, i) => {
        const tw = Math.pow(Math.max(0, Math.sin(t * 2.2 + s.ph)), 6);
        dummy.rotation.set(0, t + s.ph, 0);
        dummy.position.set(s.x, .3 + waveH(s.x, s.z, t), s.z);
        dummy.scale.setScalar(Math.max(.001, tw));
        dummy.updateMatrix(); sparkIM.setMatrixAt(i, dummy.matrix);
      });
      sparkIM.instanceMatrix.needsUpdate = true;
    };
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(320, 4.6).rotateX(-Math.PI / 2), S(0xf2dc9e));
    sand.position.set(0, .02, -12.8); sand.receiveShadow = true; scene.add(sand);

    // ---- paved town base + streets/promenade (same toy-town street style, see streets.js) ----
    // light grey cobble under the whole town: no bare green grass between the houses
    const pave = new THREE.Mesh(new THREE.PlaneGeometry(46, 25).rotateX(-Math.PI / 2), S(0xd9d4c7));
    pave.position.set(0, .012, 1.2); pave.receiveShadow = true; scene.add(pave);
    buildHarborStreets(THREE, scene, { S });        // road + sidewalks + promenade + lamps + benches + gardens

    // ---- narrow pastel seaside houses with pointed roofs: a row along the promenade
    //      (facing the sea) + a row across the road (facing the road) ----
    const HOUSE_COLS = [0xffc9d3, 0xbfe8d0, 0xfdffb6, 0xbfe3ff];        // pink, mint, butter yellow, sky blue
    const ROOF_COLS = [0xe0663a, 0x3fa7a0, 0xd9463b, 0x5b7fb5];
    houses = [];
    let hi = 0;
    for (const x of [-16, -12, -8, -4, 0, 4, 8, 12, 16]) houses.push({ x, z: -4.9, fire: false, i: hi++ });
    for (const x of [-14, -10, -6, -2, 2, 6, 10, 14]) houses.push({ x, z: 3.2, fire: false, i: hi++ });
    // twelve houses burn: they get flat roofs so the fire sits on top, never inside a pitch
    const fireHouses = new Set([1, 2, 3, 4, 6, 8, 9, 10, 11, 13, 15, 16]);
    for (const h of houses) {
      h.fire = fireHouses.has(h.i);
      h.w = h.fire ? rand(3.4, 3.8) : rand(2.6, 3.0); h.d = rand(3.0, 3.4);
      h.h = h.fire ? 3.1 : rand(2.8, 4.2);
      h.col = pick(HOUSE_COLS); h.roofCol = pick(ROOF_COLS);
      h.roofH = h.fire ? 0 : rand(.8, 1.15);
      addPad(h.x, h.z, h.w / 2 + .3, h.d / 2 + .3, h.h + .45);
    }
    const hBody = new RoundedBoxGeometry(1, 1, 1, 2, .05);
    const hRoofGeo = new THREE.CylinderGeometry(.75, .75, 1, 3, 1, false, Math.PI).rotateX(Math.PI / 2);
    const nPitch = houses.filter(h => !h.fire).length;
    const bodyIM = new THREE.InstancedMesh(hBody, S(0xffffff), houses.length);
    const roofIM = new THREE.InstancedMesh(hRoofGeo, S(0xffffff), houses.length);
    bodyIM.castShadow = bodyIM.receiveShadow = roofIM.castShadow = true;
    for (const im of [bodyIM, roofIM]) { im.frustumCulled = false; scene.add(im); }
    const wins = [], doors = [];
    houses.forEach(h => {
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(h.x, h.h / 2, h.z); dummy.scale.set(h.w, h.h, h.d); dummy.updateMatrix();
      bodyIM.setMatrixAt(h.i, dummy.matrix); bodyIM.setColorAt(h.i, new THREE.Color(h.col));
      if (h.roofH > 0) {
        const rs = h.roofH / 1.125;
        dummy.position.set(h.x, h.h - .1 + .375 * rs, h.z);
        dummy.scale.set((h.w + .2) / 1.3, rs, h.d + .2); dummy.updateMatrix();
        roofIM.setMatrixAt(h.i, dummy.matrix); roofIM.setColorAt(h.i, new THREE.Color(h.roofCol));
      } else roofIM.setMatrixAt(h.i, zeroM);
      for (const side of [-h.w / 4, h.w / 4]) wins.push([h.x + side, h.fire ? 2 : 2.3, h.z - h.d / 2 - .03]);   // fronts face the sea / road (−z)
      if (!h.fire) wins.push([h.x, h.h - .7, h.z - h.d / 2 - .03]);                                            // loft window under the point
      doors.push([h.x, .75, h.z - h.d / 2 - .05]);
    });
    bodyIM.instanceColor.needsUpdate = roofIM.instanceColor.needsUpdate = true;
    const winIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.66, .84, .12),
      S(0x9fd4ff, { emissive: 0x274a66, roughness: .2 }), wins.length);
    const doorIM = new THREE.InstancedMesh(new RoundedBoxGeometry(.9, 1.5, .14, 2, .05), S(0x8d6e63), doors.length);
    winIM.frustumCulled = doorIM.frustumCulled = false;
    wins.forEach((p, i) => { dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.position.set(...p); dummy.updateMatrix(); winIM.setMatrixAt(i, dummy.matrix); });
    doors.forEach((p, i) => { dummy.position.set(...p); dummy.updateMatrix(); doorIM.setMatrixAt(i, dummy.matrix); });
    scene.add(winIM, doorIM);

    // ---- a few fluffy trees in the park strip behind the town ----
    const TREES = 6;
    const trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.17, .24, 1, 7), S(0x8d6e63), TREES);
    const crownIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), S(0x6cc04a, { roughness: .8 }), TREES * 4);
    trunkIM.frustumCulled = crownIM.frustumCulled = false;
    for (let i = 0; i < TREES; i++) {
      const x = -18 + i * 7 + rand(-1, 1), z = 10 + rand(-1, 1), s = rand(.9, 1.3);
      dummy.rotation.set(0, 0, 0); dummy.scale.set(s, s, s);
      dummy.position.set(x, .5 * s, z); dummy.updateMatrix(); trunkIM.setMatrixAt(i, dummy.matrix);
      for (let k = 0; k < 4; k++) {
        const a = k / 3 * Math.PI * 2, top = k === 3;
        dummy.position.set(x + (top ? 0 : Math.cos(a) * .55 * s), (1.35 + (top ? .55 : 0)) * s, z + (top ? 0 : Math.sin(a) * .55 * s));
        dummy.scale.setScalar((top ? .75 : .55) * s); dummy.updateMatrix();
        crownIM.setMatrixAt(i * 4 + k, dummy.matrix);
      }
    }
    scene.add(trunkIM, crownIM);

    // ---- the pier: planks + posts running out into the sea ----
    PIER_X = 6; DECK_Y = .85;
    const PIER_Z0 = -29, PIER_Z1 = -12;
    const planks = Math.floor((PIER_Z1 - PIER_Z0) / .85);
    const plankIM = new THREE.InstancedMesh(new THREE.BoxGeometry(3, .14, .72), S(0xb98a5a), planks);
    const postIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.12, .12, 1.4, 6), S(0x8d6e63), Math.ceil(planks / 5) * 2);
    plankIM.frustumCulled = postIM.frustumCulled = false;
    plankIM.receiveShadow = true;
    for (let i = 0; i < planks; i++) {
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
      dummy.position.set(PIER_X, DECK_Y, PIER_Z0 + .4 + i * .85); dummy.updateMatrix();
      plankIM.setMatrixAt(i, dummy.matrix);
    }
    let pi = 0;
    for (let z = PIER_Z0 + 2; z < PIER_Z1; z += 4.2) for (const s of [-1.3, 1.3]) {
      dummy.position.set(PIER_X + s, DECK_Y / 2 + .05, z); dummy.updateMatrix();
      postIM.setMatrixAt(pi++, dummy.matrix);
    }
    postIM.count = pi;
    scene.add(plankIM, postIM);
    addPad(PIER_X, (PIER_Z0 + PIER_Z1) / 2, 1.6, (PIER_Z1 - PIER_Z0) / 2, DECK_Y + .1);

    // ---- bunting: little colorful flags strung along the pier between tall posts ----
    const BZ_A = PIER_Z0 + 1.5, BZ_B = PIER_Z1 - 2, BUNT_N = 7;
    const poleIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .09, 2.6, 6), S(0xfff6e8), 4);
    const knobIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 8, 6), S(0xe8433f), 4);
    poleIM.frustumCulled = knobIM.frustumCulled = false;
    let ki = 0;
    for (const z of [BZ_A, BZ_B]) for (const s of [-1.35, 1.35]) {
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
      dummy.position.set(PIER_X + s, DECK_Y + 1.3, z); dummy.updateMatrix(); poleIM.setMatrixAt(ki, dummy.matrix);
      dummy.position.set(PIER_X + s, DECK_Y + 2.65, z); dummy.updateMatrix(); knobIM.setMatrixAt(ki++, dummy.matrix);
    }
    scene.add(poleIM, knobIM);
    const bunting = new THREE.InstancedMesh(new THREE.PlaneGeometry(.36, .44).translate(0, -.22, 0),
      S(0xffffff, { side: THREE.DoubleSide }), BUNT_N * 2);
    bunting.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    bunting.frustumCulled = false; scene.add(bunting);
    const buntSpots = [];
    for (const s of [-1.35, 1.35]) for (let k = 0; k < BUNT_N; k++) {
      const p = k / (BUNT_N - 1);
      buntSpots.push({ x: PIER_X + s, z: BZ_A + (BZ_B - BZ_A) * p, y: DECK_Y + 2.55 - Math.sin(p * Math.PI) * .55, ph: rand(0, 6) });
    }
    buntSpots.forEach((b, i) => bunting.setColorAt(i, new THREE.Color(RAINBOW[i % RAINBOW.length])));
    bunting.instanceColor.needsUpdate = true;
    const writeBunting = t => {
      buntSpots.forEach((b, i) => {
        dummy.rotation.set(0, Math.PI / 2, Math.sin(t * 2.5 + b.ph) * .2);
        dummy.scale.setScalar(1);
        dummy.position.set(b.x, b.y, b.z);
        dummy.updateMatrix(); bunting.setMatrixAt(i, dummy.matrix);
      });
      bunting.instanceMatrix.needsUpdate = true;
    };
    writeBunting(0);

    // ---- stacked crates + barrels by the pier head ----
    const CRATE_COLS = [0xd9a05a, 0xbf8a52, 0xe0b070];
    const BARREL_COLS = [0x8d6e63, 0xe8433f, 0x3f6fd8];
    const crateIM = new THREE.InstancedMesh(new RoundedBoxGeometry(.78, .78, .78, 2, .08), S(0xffffff), 7);
    const barrelIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.3, .36, .85, 10), S(0xffffff), 5);
    crateIM.castShadow = barrelIM.castShadow = true;
    crateIM.frustumCulled = barrelIM.frustumCulled = false;
    const CRATES = [[-.85, .42, -13.4], [-.85, 1.22, -13.5], [-.1, .42, -13.9], [.75, .42, -13.3], [-.8, .42, -14.5], [.6, .42, -14.7], [.55, 1.22, -14.65]];
    CRATES.forEach(([cx, cy, cz], i) => {
      dummy.rotation.set(0, rand(-.4, .4), 0); dummy.scale.setScalar(1);
      dummy.position.set(PIER_X + cx, DECK_Y + cy, cz); dummy.updateMatrix();
      crateIM.setMatrixAt(i, dummy.matrix);
      crateIM.setColorAt(i, new THREE.Color(CRATE_COLS[i % CRATE_COLS.length]));
    });
    [[-1.0, -15.6], [1.0, -15.4], [1.05, -12.9], [-.35, -15.2], [.2, -12.85]].forEach(([bx, bz], i) => {
      dummy.rotation.set(0, rand(0, 3), 0); dummy.scale.setScalar(1);
      dummy.position.set(PIER_X + bx, DECK_Y + .45, bz); dummy.updateMatrix();
      barrelIM.setMatrixAt(i, dummy.matrix);
      barrelIM.setColorAt(i, new THREE.Color(BARREL_COLS[i % BARREL_COLS.length]));
    });
    crateIM.instanceColor.needsUpdate = barrelIM.instanceColor.needsUpdate = true;
    scene.add(crateIM, barrelIM);

    // ---- cute toy boats bobbing in the harbor (hull + white trim + cabin + portholes + mast + flag) ----
    const BOAT_POS = [[-4, -19.5], [-11, -24.5], [12.5, -18], [2, -26], [-16.5, -21], [16.5, -19.5], [-6, -26], [8, -23]];
    const BOAT_COLS = [0xe8433f, 0xf7f4ee, 0x3f6fd8, 0xe8433f];
    const NBT = BOAT_POS.length;
    const hullIM = new THREE.InstancedMesh(new RoundedBoxGeometry(3.2, .95, 1.7, 2, .32), S(0xffffff), NBT);
    const trimIM = new THREE.InstancedMesh(new THREE.BoxGeometry(3.3, .16, 1.78), S(0xf7f4ee), NBT);
    const cabinIM = new THREE.InstancedMesh(new RoundedBoxGeometry(1.2, .85, 1.25, 2, .2), S(0xfff6e8), NBT);
    const portIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.15, .15, .1, 10).rotateZ(Math.PI / 2),
      S(0x9fd4ff, { emissive: 0x223a55, roughness: .2 }), NBT * 2);
    const mastIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .07, 2.4, 6), S(0x8d6e63), NBT);
    const flagIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .3, .04), S(0xffffff), NBT);
    for (const im of [hullIM, trimIM, cabinIM, portIM, mastIM, flagIM]) {
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false; scene.add(im);
    }
    boats = BOAT_POS.map(([x, z], i) => ({ x, z, ry: rand(-.5, .5) + (i % 2 ? .3 : -.2), ph: rand(0, 6), y: .05 }));
    boats.forEach((b, i) => hullIM.setColorAt(i, new THREE.Color(BOAT_COLS[i])));
    boats.forEach((b, i) => flagIM.setColorAt(i, new THREE.Color(RAINBOW[i % RAINBOW.length])));
    hullIM.instanceColor.needsUpdate = flagIM.instanceColor.needsUpdate = true;
    const bp = new THREE.Object3D();                          // boat parent: bobs + rolls on the waves
    const bpd = new THREE.Object3D(), bpm = new THREE.Matrix4();
    const part = (im, idx, x, y, z, ry = 0) => {
      bpd.position.set(x, y, z); bpd.rotation.set(0, ry, 0); bpd.scale.setScalar(1); bpd.updateMatrix();
      bpm.multiplyMatrices(bp.matrix, bpd.matrix); im.setMatrixAt(idx, bpm);
    };
    const writeBoats = time => {
      for (let i = 0; i < boats.length; i++) {
        const b = boats[i];
        b.y = .05 + Math.sin(time * 1.4 + b.ph) * .07;
        bp.position.set(b.x, b.y, b.z);
        bp.rotation.set(Math.sin(time * 1.1 + b.ph) * .04, b.ry, Math.sin(time * 1.7 + b.ph) * .05);
        bp.updateMatrix();
        part(hullIM, i, 0, .48, 0);
        part(trimIM, i, 0, .78, 0);
        part(cabinIM, i, -.8, 1.35, 0);
        part(portIM, i * 2, -.17, 1.42, -.3);                 // round windows on the cabin front
        part(portIM, i * 2 + 1, -.17, 1.42, .3);
        part(mastIM, i, .9, 2.1, 0);
        part(flagIM, i, 1.17, 3.0, 0, Math.sin(time * 5 + b.ph) * .5);   // little flag flapping
      }
      for (const im of [hullIM, trimIM, cabinIM, portIM, mastIM, flagIM]) im.instanceMatrix.needsUpdate = true;
    };
    writeBoats(0);

    // ---- red-and-white striped lighthouse on its rocky point (near the start, lamp sweeping) ----
    const LX = 16, LZ = -25;
    const rockIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), S(0x9a958c), 5);
    rockIM.frustumCulled = false;
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      dummy.rotation.set(0, a, 0); dummy.scale.set(rand(1.4, 2), rand(.6, .9), rand(1.4, 2));
      dummy.position.set(LX + Math.cos(a) * 1.8, .2, LZ + Math.sin(a) * 1.6);
      dummy.updateMatrix(); rockIM.setMatrixAt(i, dummy.matrix);
    }
    scene.add(rockIM);
    const lhParts = [
      [new THREE.CylinderGeometry(.95, 1.35, 2.2, 12), S(0xffffff), 1.5],
      [new THREE.CylinderGeometry(.82, .95, 1.1, 12), S(0xe8433f), 3.15],   // red stripe
      [new THREE.CylinderGeometry(.7, .82, 1.1, 12), S(0xffffff), 4.25],
      [new THREE.CylinderGeometry(.92, .78, .28, 12), S(0x51606e), 4.95],   // gallery
      [new THREE.SphereGeometry(.45, 10, 8), S(0xfff0a0, { emissive: 0xffc94d, emissiveIntensity: 2 }), 5.45],
      [new THREE.ConeGeometry(.68, .75, 8), S(0xe8433f), 6.15],
    ];
    for (const [geo, mat, y] of lhParts) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(LX, y, LZ); m.castShadow = true; scene.add(m);
    }
    // two soft beams sweeping slowly from the lamp
    const beamG = new THREE.Group();
    beamG.position.set(LX, 5.45, LZ); scene.add(beamG);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3b0, transparent: true, opacity: .16, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    for (const dir of [1, -1]) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, .06, 9, 10, 1, true), beamMat);
      beam.rotation.z = dir * -Math.PI / 2;
      beam.position.x = dir * 4.6;
      beamG.add(beam);
    }

    // ---- the refill buoy (marker only — any water refills) ----
    const buoyBody = new THREE.Mesh(new THREE.CylinderGeometry(.35, .45, .9, 8), S(0xe8433f));
    const buoyTop = new THREE.Mesh(new THREE.SphereGeometry(.28, 8, 6), S(0xffffff));
    buoyBody.position.set(BUOY.x, .5, BUOY.z); buoyTop.position.set(BUOY.x, 1.05, BUOY.z);
    scene.add(buoyBody, buoyTop);

    // ---- seagulls gliding over the harbor (proper little birds, see makeSeagulls below) ----
    const updateBirds = makeSeagulls(THREE, scene, level.birds || 4, { rand, S, FLY_H });

    updateWorld = (dt, time, copterPos, onHit, onBump) => {
      writeSea(time);
      writeFoam(time);
      writeSparkles(time);
      writeBoats(time);
      writeBunting(time);
      beamG.rotation.y = time * .5;                           // the lighthouse lamp sweeps
      buoyBody.position.y = .5 + Math.sin(time * 1.6) * .08;
      buoyTop.position.y = 1.05 + Math.sin(time * 1.6) * .08;
      updateBirds(dt, time, copterPos, onHit, onBump);
    };
  }

  // ================= fires =================
  // waves: a fresh group lights up when the previous one is out, so each finale is a
  // full 1–2 minute tour. Harbor = boat decks / pier / flat rooftops; snow = campfires.
  const snowWaves = [
    // 7 widely spread waves of 4 campfires — each wave spans the whole valley,
    // so every flight between them is a real trip
    [[2, 9], [-16, 13], [16, 13], [12, 4]],
    [[-18, 2], [17, -2], [-8, -13], [8, 10]],
    [[-16, -3], [15, -12], [-4, -7], [-2, 15]],
    [[18, 5], [-11, -2], [6, -14], [-6, 12]],
    [[-18, -9], [18, -8], [0, -15], [4, 15]],
    [[-16, 0], [16, -5], [-4, -15], [10, 12]],
    [[-14, -14], [14, -14], [0, 15], [-9, 5]],
  ];
  const harborWaves = snow ? [] : [
    // 7 waves across pier + 8 boats + 12 rooftops, spread so every leg takes time
    [{ x: PIER_X, z: -13.5, y: DECK_Y + .1 },                 // pier gate, right by the start
      { x: boats[0].x + Math.cos(boats[0].ry), z: boats[0].z - Math.sin(boats[0].ry), y: 1.05, boat: 0 },
      ...houses.filter(h => h.fire && [4, 3].includes(h.i)).map(h => ({ x: h.x, z: h.z, y: h.h + .02 }))],
    [{ x: boats[2].x + Math.cos(boats[2].ry), z: boats[2].z - Math.sin(boats[2].ry), y: 1.05, boat: 2 },
      { x: boats[7].x + Math.cos(boats[7].ry), z: boats[7].z - Math.sin(boats[7].ry), y: 1.05, boat: 7 },
      ...houses.filter(h => h.fire && [6, 8].includes(h.i)).map(h => ({ x: h.x, z: h.z, y: h.h + .02 }))],
    [{ x: boats[1].x + Math.cos(boats[1].ry), z: boats[1].z - Math.sin(boats[1].ry), y: 1.05, boat: 1 },
      { x: boats[4].x + Math.cos(boats[4].ry), z: boats[4].z - Math.sin(boats[4].ry), y: 1.05, boat: 4 },
      ...houses.filter(h => h.fire && [1, 2].includes(h.i)).map(h => ({ x: h.x, z: h.z, y: h.h + .02 }))],
    [{ x: boats[3].x + Math.cos(boats[3].ry), z: boats[3].z - Math.sin(boats[3].ry), y: 1.05, boat: 3 },
      { x: boats[6].x + Math.cos(boats[6].ry), z: boats[6].z - Math.sin(boats[6].ry), y: 1.05, boat: 6 },
      ...houses.filter(h => h.fire && [9, 11].includes(h.i)).map(h => ({ x: h.x, z: h.z, y: h.h + .02 }))],
    [{ x: boats[5].x + Math.cos(boats[5].ry), z: boats[5].z - Math.sin(boats[5].ry), y: 1.05, boat: 5 },
      { x: PIER_X, z: -18, y: DECK_Y + .1 },
      ...houses.filter(h => h.fire && [13, 10].includes(h.i)).map(h => ({ x: h.x, z: h.z, y: h.h + .02 }))],
    [...houses.filter(h => h.fire && [15, 16].includes(h.i)).map(h => ({ x: h.x, z: h.z, y: h.h + .02 })),
      { x: PIER_X, z: -23, y: DECK_Y + .1 }, { x: PIER_X, z: -25, y: DECK_Y + .1 }],
    [{ x: PIER_X, z: -15.5, y: DECK_Y + .1 }, { x: PIER_X, z: -20.5, y: DECK_Y + .1 },
      { x: PIER_X, z: -26, y: DECK_Y + .1 }],
  ];
  const fireWaves = (snow ? snowWaves : harborWaves).map(w =>
    w.map(sp => snow ? { x: sp[0], z: sp[1], y: .3 } : sp));
  const fireSpots = [];
  fireWaves.forEach((w, wi) => w.forEach(sp => fireSpots.push({ ...sp, wave: wi })));

  const NF = fireSpots.length;
  // teardrop profile: round belly, pinched tip — a rounded cartoon flame
  const flamePts = [[.02, 0], [.3, .02], [.44, .2], [.4, .45], [.26, .72], [.11, .95], [.02, 1.12]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const flameGeo = new THREE.LatheGeometry(flamePts, 10);
  // unlit + toneMapped off: the flames stay vivid cartoon orange/yellow in the bright light
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false });
  const flameOuter = new THREE.InstancedMesh(flameGeo, flameOuterMat, NF * 3);
  const flameInner = new THREE.InstancedMesh(flameGeo, flameInnerMat, NF * 2);
  const SMOKE_PER = 4;
  const smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(.5, 10, 8),
    S(0x8f8f8f, { transparent: true, opacity: .45 }), NF * SMOKE_PER);
  for (const im of [flameOuter, flameInner, smoke]) {
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false;
    for (let i = 0; i < im.count; i++) im.setMatrixAt(i, zeroM);   // dormant fires stay hidden
  }
  scene.add(flameOuter, flameInner, smoke);
  const m4 = new THREE.Matrix4();
  let waveIdx = 0;                                                  // the wave that is burning now
  const fires = fireSpots.map((sp, i) => {
    const slots = [];
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * Math.PI * 2 + .4;
      slots.push({ mesh: flameOuter, idx: i * 3 + k, x: Math.cos(a) * .6, z: Math.sin(a) * .6, base: 1.6, seed: rand(0, 10) });
    }
    for (let k = 0; k < 2; k++)
      slots.push({ mesh: flameInner, idx: i * 2 + k, x: rand(-.35, .35), z: rand(-.35, .35), base: 1, seed: rand(0, 10) });
    return {
      ...sp, slots, health: 1, out: false, t: rand(0, 10), age: 0, grow: 1, dormant: sp.wave > 0,
      puffIdx: [i * SMOKE_PER, i * SMOKE_PER + 1, i * SMOKE_PER + 2, i * SMOKE_PER + 3],
      fade: 0, dmgIn: 0, dmgOut: 0, sparkT: 0,
    };
  });
  const greyC = new THREE.Color(0x888888), whiteC = new THREE.Color(0xffffff);
  for (let i = 0; i < NF * SMOKE_PER; i++) smoke.setColorAt(i, greyC);
  smoke.instanceColor.needsUpdate = true;

  // ================= copter =================
  const { copter, rollG, rotorG, tailRotor, pilot, nozzle } = makeCopter(THREE);
  copter.position.set(snow ? 0 : PIER_X, FLY_H, snow ? 13 : -15);   // harbor: start AT the pier, sea + boats ahead
  copter.scale.setScalar(1.05); scene.add(copter);
  {
    const w0 = fires.filter(f => f.wave === 0);
    const fx = w0.reduce((s, f) => s + f.x, 0) / w0.length, fz = w0.reduce((s, f) => s + f.z, 0) / w0.length;
    copter.rotation.y = Math.atan2(fx - copter.position.x, fz - copter.position.z);
  }
  // tapping the copter → barrel roll + pilot waves + "whee!"
  let rollT = 0;
  const ROLL_DUR = .8;
  api.onTap(ray => {
    startBg();
    if (rollT <= 0 && ray.intersectObject(copter, true).length) {
      rollT = ROLL_DUR;
      pilot.wave();
      blip(300, 1400, .7, 'sine', .1);
      api.sfx('whoosh');
      api.burst(copter.position.clone().add(new THREE.Vector3(0, 1.5, 0)), [0xffd700, 0xff8fb8, 0xffffff], 12);
      if (music) music.note(.9);
    }
  });

  // water landing ring + bright inner "perfect" circle + goal arrow
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, .18, 10, 40),
    new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: .85, depthTest: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .06; ring.renderOrder = 5; scene.add(ring);
  const innerCircle = new THREE.Mesh(new THREE.CircleGeometry(INNER_R, 24),
    new THREE.MeshBasicMaterial({ color: 0xf2ffff, transparent: true, opacity: .8, depthTest: false, toneMapped: false }));
  innerCircle.position.z = .01; innerCircle.renderOrder = 6; ring.add(innerCircle);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(.9, 1.8, 12), S(0xffdd00, { emissive: 0x775500 }));
  arrow.rotation.x = Math.PI; scene.add(arrow);

  // arcing water stream: tube along a bezier from nozzle to the ring
  const jet = new THREE.Mesh(new THREE.BufferGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xa8e4ff, transparent: true, opacity: .7, roughness: .15, emissive: 0x1a3a55 }));
  jet.visible = false; jet.frustumCulled = false; scene.add(jet);
  const jA = new THREE.Vector3(), jB = new THREE.Vector3(), jC = new THREE.Vector3();
  const drawJet = () => {
    nozzle.getWorldPosition(jA);
    jB.set(ring.position.x, ring.position.y + .12, ring.position.z);
    jC.lerpVectors(jA, jB, .5); jC.y += 1.7;
    const curve = new THREE.QuadraticBezierCurve3(jA.clone(), jC.clone(), jB.clone());
    jet.geometry.dispose();
    jet.geometry = new THREE.TubeGeometry(curve, 12, .2 + Math.sin(api.time * 22) * .045, 6);
    jet.visible = true;
  };

  // splash droplets at the stream end (one instanced mesh, sparkly)
  const dropIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 8, 6),
    S(0xffffff, { emissive: 0x336699 }), 14);
  dropIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dropIM.frustumCulled = false; scene.add(dropIM);
  const drops = [];
  for (let i = 0; i < 14; i++) {
    drops.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), alive: false, ph: i * 1.7, ty: .06 });
    dropIM.setColorAt(i, new THREE.Color(i % 2 ? 0xffffff : 0x66bbff));
    dropIM.setMatrixAt(i, zeroM);
  }
  dropIM.instanceColor.needsUpdate = true;
  let dropCount = 0;
  const spawnDrop = () => {
    const d = drops.find(x => !x.alive); if (!d) return;
    d.alive = true;
    d.p.set(ring.position.x + rand(-.7, .7), ring.position.y + rand(.05, .4), ring.position.z + rand(-.7, .7));
    d.v.set(rand(-1.4, 1.4), rand(1.5, 3.2), rand(-1.4, 1.4));
    d.ty = surfaceY(d.p.x, d.p.z);
  };

  // ================= sounds: soft "shhh" spray loop + crackling fires when close ======
  let noiseBuf = null, sprayNodes = null;
  const getNoise = () => {
    const ac = api.audio; if (!ac) return null;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  };
  const spraySound = on => {
    const ac = api.audio;
    if (on && !sprayNodes && ac) {
      const src = ac.createBufferSource(); src.buffer = getNoise(); src.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .7;
      const g = ac.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
      sprayNodes = { g, ac };
    }
    if (!sprayNodes) return;
    sprayNodes.g.gain.setTargetAtTime(on ? .05 : 0, sprayNodes.ac.currentTime, .06);
  };
  const crackle = () => {
    const ac = api.audio; if (!ac) return;
    const src = ac.createBufferSource(); src.buffer = getNoise();
    src.playbackRate.value = .5 + Math.random();
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800;
    const g = ac.createGain(); const t0 = ac.currentTime;
    g.gain.setValueAtTime(.03 + Math.random() * .015, t0);
    g.gain.exponentialRampToValueAtTime(.001, t0 + .06);
    src.connect(f); f.connect(g); g.connect(ac.destination);
    src.start(t0, Math.random() * .5, .07);
  };
  const honk = when => { blip(370, 370, .2, 'square', .1, when); blip(466, 466, .2, 'square', .08, when + .02); };

  // ================= snowman finale (snow level): villagers + a snowman in the pilot's hat ======
  const SN = { x: 0, z: 9 };
  let snowman = null, villagers = [];
  let snowT = 0;
  const SN_BUILD = 2.0;
  if (snow) {
    snowman = new THREE.Group();
    snowman.position.set(SN.x, -3.2, SN.z);          // starts buried in the snow
    const snowM = S(0xffffff, { roughness: .85 });
    const ball = (r, y) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), snowM);
      m.position.y = y; m.castShadow = true; snowman.add(m); return m;
    };
    ball(1.15, 1.0); ball(.82, 2.35); ball(.55, 3.3);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(.11, .5, 6), S(0xff8c1a));
    nose.rotation.x = Math.PI / 2; nose.position.set(0, 3.28, .72); snowman.add(nose);
    const eyeGeo = new THREE.SphereGeometry(.06, 6, 5), eyeM = S(0x1b1b2a);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(eyeGeo, eyeM);
      e.position.set(s * .17, 3.45, .47); snowman.add(e);
    }
    const armGeo = new THREE.CylinderGeometry(.035, .05, .95, 5), armM = S(0x6d4331);
    for (const s of [-1, 1]) {
      const a = new THREE.Mesh(armGeo, armM);
      a.position.set(s * 1.0, 2.55, 0); a.rotation.z = s * -1.15; snowman.add(a);
    }
    // THE PILOT'S HAT: the same yellow as the copter pilot's cap
    const hatM = S(0xffc83d, { roughness: .3 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(.52, .52, .06, 14), hatM);
    brim.position.y = 3.78; snowman.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(.3, .34, .42, 12), hatM);
    crown.position.y = 4.0; snowman.add(crown);
    snowman.scale.setScalar(.001);
    scene.add(snowman);
    // two delighted villagers to build it (chibis, no shadows to save draw calls)
    const LOOKS = [
      { shirt: 0x82b3ff, pants: 0x5b7fb5, hat: 0xe8433f, hair: 0x2a2a30 },
      { shirt: 0xa5d6a7, pants: 0x8d6e63, hat: null, hair: 0xb9824a },
    ];
    villagers = LOOKS.map((look, i) => {
      const kid = makeChibi(look);
      kid.object.traverse(o => { o.castShadow = false; });
      kid.object.position.set(SN.x + (i ? 1.9 : -1.9), 0, SN.z + 1.1);
      kid.object.scale.setScalar(.001);
      kid.lookAt(copter.position);
      scene.add(kid.object);
      return { kid, waveT: rand(.3, 1) };
    });
  }

  // ================= state =================
  const vel = new THREE.Vector3(), tmpTarget = new THREE.Vector3();
  let won = false, celebrate = 0, fwT = 0;
  let perfects = 0;
  let loopT = 0;
  const LOOP_DUR = 1.8;
  const loopStart = new THREE.Vector3(), loopDir = new THREE.Vector3(0, 0, 1);
  let tank = snow ? Infinity : TANK_MAX;
  let glugT = 0, hudDrops = TANK_MAX, pilotWaveT = 2;
  const ringBase = new THREE.Color(0x66ccff), ringBright = new THREE.Color(0xeaffff);

  function updateHud() {
    const left = fires.filter(f => !f.out).length;
    let hud = left > 6 ? '🔥 ' + left : left ? '🔥'.repeat(left) : '🎉'; // compact count when many fires
    if (!snow) {
      const d = Math.ceil(tank);
      if (d > 0) hud += ' ' + '💧'.repeat(d);
    }
    api.setHud(hud);
  }
  updateHud();

  return {
    update(dt, input) {
      if (input.actionPressed || input.action || Math.abs(input.x) + Math.abs(input.y) > .01) startBg();
      if (loopT > 0) {
        // happy victory loop: a little vertical circle, nose pitching all the way round
        loopT = Math.max(0, loopT - dt);
        const a = (1 - loopT / LOOP_DUR) * Math.PI * 2, R = 2.6;
        copter.position.x = loopStart.x + loopDir.x * Math.sin(a) * R;
        copter.position.z = loopStart.z + loopDir.z * Math.sin(a) * R;
        copter.position.y = FLY_H + (1 - Math.cos(a)) * R * .85;
        copter.rotation.x = -a;
        if (loopT === 0) copter.rotation.x = 0;
        vel.set(0, 0, 0);
      } else {
        // --- movement: gentle easing, smooth turn, tilt ---
        tmpTarget.set(input.x * SPEED, 0, -input.y * SPEED);
        vel.lerp(tmpTarget, 1 - Math.pow(.02, dt));
        copter.position.addScaledVector(vel, dt);
        copter.position.y = FLY_H + Math.sin(api.time * 2.2) * .15;
        // soft clamp to the flyable area
        for (const [ax, lo, hi] of [['x', -BX, BX], ['z', BZ0, BZ1]]) {
          if (copter.position[ax] < lo || copter.position[ax] > hi) {
            copter.position[ax] = THREE.MathUtils.clamp(copter.position[ax], lo, hi);
            vel[ax] *= .2;
          }
        }
        if (vel.lengthSq() > .5) {
          const want = Math.atan2(vel.x, vel.z);
          let d = want - copter.rotation.y;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          copter.rotation.y += THREE.MathUtils.clamp(d * 5 * dt, -1.8 * dt, 1.8 * dt);   // gentle, capped turn rate
        }
        copter.rotation.z = THREE.MathUtils.lerp(copter.rotation.z, -vel.x * .02, 6 * dt);
        copter.rotation.x = THREE.MathUtils.lerp(copter.rotation.x, vel.z * .02, 6 * dt);
      }
      if (rollT > 0) {
        rollT = Math.max(0, rollT - dt);
        rollG.rotation.z = (1 - rollT / ROLL_DUR) * Math.PI * 2;
        if (rollT === 0) rollG.rotation.z = 0;
      }
      rotorG.rotation.y += dt * 26;
      tailRotor.rotation.x += dt * 40;
      pilot.update(dt);
      updateWorld(dt, api.time, copter.position, () => api.hit(), p => api.burst(p, [0xffffff, 0xffcccc]));

      // boat fires bob with their boat
      for (const f of fires) if (f.boat !== undefined) f.y = boats[f.boat].y + 1.0;

      // ring follows the copter, sitting on roof / pier / ground / water
      ring.position.x = copter.position.x; ring.position.z = copter.position.z;
      ring.position.y = THREE.MathUtils.lerp(ring.position.y, surfaceY(ring.position.x, ring.position.z), 8 * dt);
      const pulse = 1 + Math.sin(api.time * 5) * .03;
      ring.scale.set(pulse, pulse, 1);

      // --- water tank: spray usage + refill at the BUOY only (the harbor's "lake",
      // parked far out at the corner so every refill run is a real trip) ---
      let overWater = false;
      if (!snow) {
        overWater = copter.position.z < SEA_Z;
        const nearBuoy = Math.hypot(copter.position.x - BUOY.x, copter.position.z - BUOY.z) < 5;
        if (tank < TANK_MAX && nearBuoy && overWater) {
          tank = Math.min(TANK_MAX, tank + dt * TANK_MAX);   // full refill in ~1 s
          glugT += dt;
          if (glugT > .2) { glugT = 0; api.sfx('pick'); }
        }
      }
      const hudWater = Math.ceil(tank);
      if (!snow && hudWater !== hudDrops) { hudDrops = hudWater; updateHud(); }
      ring.material.color.lerp(overWater ? ringBright : ringBase, Math.min(1, 10 * dt));

      // --- arrow: over the buoy when the tank is empty, else over the nearest fire ---
      const lit = fires.filter(f => !f.out && !f.dormant);
      pilotWaveT -= dt;
      if (lit.length && pilotWaveT <= 0) {
        let nd = Infinity;
        for (const f of lit) nd = Math.min(nd, Math.hypot(f.x - copter.position.x, f.z - copter.position.z));
        if (nd < 8) { pilot.wave(); pilotWaveT = 2.4; }
      }
      const tankEmpty = !snow && tank <= 0;
      if (tankEmpty) {
        arrow.visible = true;
        arrow.position.set(BUOY.x, 4.5 + Math.sin(api.time * 4) * .5, BUOY.z);
        arrow.rotation.y += dt * 3;
      } else if (lit.length) {
        let best = lit[0], bd = Infinity;
        for (const f of lit) {
          const d = (f.x - copter.position.x) ** 2 + (f.z - copter.position.z) ** 2;
          if (d < bd) { bd = d; best = f; }
        }
        arrow.visible = true;
        arrow.position.set(best.x, best.y + 4.6 + Math.sin(api.time * 4) * .4, best.z);
        arrow.rotation.y += dt * 3;
      } else arrow.visible = false;
      if (lit.length && api.audio) {
        let nd2 = Infinity;
        for (const f of lit) nd2 = Math.min(nd2, (f.x - copter.position.x) ** 2 + (f.z - copter.position.z) ** 2);
        if (nd2 < 100 && Math.random() < dt * 2.5) crackle();
      }

      // --- spraying water ---
      const spraying = loopT <= 0 && input.action && (snow || tank > 0);
      if (!snow && spraying) tank = Math.max(0, tank - dt * TANK_USE);
      spraySound(spraying);
      if (spraying) { spawnDrop(); drawJet(); } else jet.visible = false;
      for (let di = 0; di < drops.length; di++) {
        const d = drops[di];
        if (!d.alive) continue;
        d.v.y -= 14 * dt;
        d.p.addScaledVector(d.v, dt);
        dummy.rotation.set(0, 0, 0);
        dummy.position.copy(d.p);
        dummy.scale.setScalar(.7 + Math.sin(api.time * 25 + d.ph) * .35);
        dummy.updateMatrix();
        dropIM.setMatrixAt(di, dummy.matrix);
        dropIM.instanceMatrix.needsUpdate = true;
        if (d.p.y < d.ty + .1) {
          d.alive = false;
          dropIM.setMatrixAt(di, zeroM);
          dropIM.instanceMatrix.needsUpdate = true;
          if (++dropCount % 5 === 0) {
            if (snow) {
              // water freezing into a sparkly snowflake burst on the snow (cosmetic)
              api.burst(d.p, [0xffffff, 0xd8f4ff, 0xbfe8ff], 4);
              if (dropCount % 15 === 5) blip(1500 + srnd() * 400, 2300, .09, 'sine', .04);
            } else api.burst(d.p, [0xffffff, 0xbfefff], 3);
          }
        }
      }

      // --- fires ---
      for (const f of fires) {
        f.t += dt;
        if (f.dormant) continue;                     // the next wave hasn't been lit yet
        if (f.out) {
          f.fade += dt;
          const s = Math.max(0, 1.4 * (1 - f.fade / 2.2));
          for (let k = 0; k < SMOKE_PER; k++) {
            const i = f.puffIdx[k];
            smoke.getMatrixAt(i, m4);
            const p = new THREE.Vector3().setFromMatrixPosition(m4);
            p.y += dt * 1.5;
            dummy.position.copy(p); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(s);
            dummy.updateMatrix(); smoke.setMatrixAt(i, dummy.matrix);
            if (f.fade > 2.2) smoke.setMatrixAt(i, zeroM);
          }
          continue;
        }
        // flicker + growth via instance matrices (teardrops stretch and sway)
        f.age += dt;
        // campfires/boat fires grow a little bigger after 20 s (same rule as the town's level 6)
        f.grow = level.grow ? 1 + Math.min(.6, Math.max(0, f.age - 20) * .025) : 1;
        for (const s of f.slots) {
          const sc = Math.max(.06, f.health) * s.base * f.grow * (1 + Math.sin(f.t * 12 + s.seed) * .14);
          const sy = sc * (1 + Math.sin(f.t * 17 + s.seed * 2) * .2);
          dummy.position.set(f.x + s.x, f.y, f.z + s.z);
          dummy.rotation.set(0, 0, Math.sin(f.t * 9 + s.seed) * .12);
          dummy.scale.set(sc, sy, sc);
          dummy.updateMatrix();
          s.mesh.setMatrixAt(s.idx, dummy.matrix);
        }
        // smoke puffs rising in a loop
        for (let k = 0; k < SMOKE_PER; k++) {
          const ph = (f.t * .4 + k / SMOKE_PER) % 1;
          const sc = (.55 + ph * 1.5) * (ph < .75 ? 1 : (1 - ph) * 4);
          dummy.position.set(f.x + Math.sin(f.t * 1.5 + k * 2.4) * .35, f.y + 2.1 + ph * 2.6, f.z + Math.cos(f.t * 1.2 + k * 1.7) * .35);
          dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          smoke.setMatrixAt(f.puffIdx[k], dummy.matrix);
        }
        // damage under the ring — 2× faster + gold sparkles in the bright inner circle
        const fdx = f.x - copter.position.x, fdz = f.z - copter.position.z;
        const fd2 = fdx * fdx + fdz * fdz;
        if (spraying && fd2 < RING_R * RING_R) {
          const inner = fd2 < INNER_R * INNER_R;
          const dmg = dt * (inner ? 2 : 1) / (FIRE_TIME * f.grow);
          f.health -= dmg;
          if (inner) {
            f.dmgIn += dmg;
            f.sparkT -= dt;
            if (f.sparkT <= 0) {
              f.sparkT = .3;
              api.burst(new THREE.Vector3(f.x, f.y + 1, f.z), [0xffd700, 0xfff6b0], 5);
              blip(1100 + srnd() * 400, 1900, .1, 'sine', .05);
            }
          } else f.dmgOut += dmg;
          if (f.health <= 0) {
            f.out = true;
            if (f.dmgIn > f.dmgOut) {
              perfects++;
              api.burst(new THREE.Vector3(f.x, f.y + 1.2, f.z), [0xffd700, 0xfff3a0, 0xffffff], 34);
              api.sfx('star');
              api.melody([880, 1175, 1568], .08);
              if (music) { music.note(.9); setTimeout(() => music && music.note(.9), 140); }
            } else {
              api.burst(new THREE.Vector3(f.x, f.y + 1.2, f.z), snow ? [0xffffff, 0xbfe8ff] : [0x66ccff, 0xffffff], 26);
              api.sfx('splash');
            }
            if (snow) api.burst(new THREE.Vector3(f.x, f.y + .6, f.z), [0xffffff, 0xd8f4ff], 14);   // snowflake puff
            pilot.cheer();
            for (let k = 0; k < SMOKE_PER; k++) smoke.setColorAt(f.puffIdx[k], whiteC);
            smoke.instanceColor.needsUpdate = true;
            for (const s of f.slots) s.mesh.setMatrixAt(s.idx, zeroM);
            updateHud();
          }
        }
      }
      flameOuter.instanceMatrix.needsUpdate = flameInner.instanceMatrix.needsUpdate = smoke.instanceMatrix.needsUpdate = true;

      // wave progression: a fresh group of fires lights up when the current wave is out
      if (waveIdx < fireWaves.length - 1 && !fires.some(f => f.wave === waveIdx && !f.out)) {
        waveIdx++;
        for (const f of fires) if (f.wave === waveIdx) f.dormant = false;
        api.sfx('whoosh');
        api.melody([523, 659, 784], .09);
        for (const f of fires) if (f.wave === waveIdx)
          api.burst(new THREE.Vector3(f.x, f.y + 1, f.z), [0xffd23a, 0xff7a1a], 8);
      }

      // --- snowman finale: villagers raise the snowman (in the pilot's hat) ---
      if (snowT > 0) {
        snowT = Math.max(0, snowT - dt);
        const p = 1 - snowT / SN_BUILD;
        const pop = p < 1 ? 1.25 * p - .25 * p * p : 1;                 // springy overshoot
        snowman.scale.setScalar(Math.max(.001, pop));
        snowman.position.y = -3.2 * (1 - Math.min(1, p * 1.4)) + (p >= 1 ? Math.abs(Math.sin(api.time * 3)) * .06 : 0);
        snowman.rotation.y = Math.sin(api.time * .8) * .1;
        for (const v of villagers) {
          v.kid.object.scale.setScalar(Math.max(.001, Math.min(1, p * 2)));
          v.kid.lookAt(copter.position);
          v.kid.update(dt, 0);
          v.waveT -= dt;
          if (v.waveT <= 0) { v.kid.wave(); v.waveT = rand(1.2, 2.4); }
        }
      }

      // --- finale celebration, then win ---
      if (celebrate > 0) {
        celebrate -= dt; fwT -= dt;
        if (fwT <= 0) {
          fwT = .24;
          if (snow) {
            api.burst(new THREE.Vector3(rand(-14, 14), rand(9, 15), rand(-12, 6)), [0xffffff, 0xbfe8ff, 0xfff6b0], 16);
          } else {
            api.burst(new THREE.Vector3(rand(-14, 14), rand(10, 16), rand(-20, 4)), pick(RAINBOW), 18);
          }
          api.sfx('whoosh');
        }
        if (celebrate <= 0) api.win();
      }

      api.follow(copter, new THREE.Vector3(0, 16, 14), .06);
      if (!fires.some(f => !f.out) && fires.length && !won) {
        won = true;
        // steady-aim rating: 3★ if most fires were put out PERFECTLY with few bumps
        const pRatio = NF ? perfects / NF : 0, bumps = api.hits;
        api.setStars(pRatio >= .6 && bumps <= 1 ? 3 : (pRatio >= .3 || bumps <= 3) ? 2 : 1);
        loopT = LOOP_DUR;
        loopStart.copy(copter.position);
        loopDir.set(Math.sin(copter.rotation.y), 0, Math.cos(copter.rotation.y));
        celebrate = snow ? 3.8 : 2.4; fwT = 0;
        pilot.cheer();
        if (snow) {
          // the villagers build the snowman while the flakes sparkle in the sky
          snowT = SN_BUILD;
          api.melody([523, 659, 784, 1047, 1319, 1047, 1319, 1568], .12);
          api.burst(new THREE.Vector3(SN.x, 1.5, SN.z), [0xffffff, 0xd8f4ff, 0xbfe8ff], 24);
          for (const v of villagers) v.kid.cheer();
        } else {
          honk(0); honk(.5);                                   // the harbor horn celebrates!
        }
        if (music) [0, 160, 320].forEach(d => setTimeout(() => music && music.note(.9), d));
      }
    },

    autoplay() {
      const cx = copter.position.x, cz = copter.position.z;
      const lit = fires.filter(f => !f.out && !f.dormant);
      if (!lit.length) return { x: 0, y: 0, action: false };
      const steer = (tx, tz) => {
        const dx = tx - cx, dz = tz - cz, len = Math.hypot(dx, dz);
        if (len < .04) return { x: 0, y: 0 };
        const s = Math.min(1, len / 1.4);
        return { x: dx / len * s, y: -dz / len * s };
      };
      // tank empty → fly to the buoy over the sea and refill (harbor)
      if (!snow && tank <= 0) {
        const len = Math.hypot(BUOY.x - cx, BUOY.z - cz);
        return len < .4 ? { x: 0, y: 0, action: false } : { ...steer(BUOY.x, BUOY.z), action: false };
      }
      let best = lit[0], bd = Infinity;
      for (const f of lit) {
        const d = (f.x - cx) ** 2 + (f.z - cz) ** 2;
        if (d < bd) { bd = d; best = f; }
      }
      const len = Math.hypot(best.x - cx, best.z - cz);
      const action = len < .9;
      return len < .08 ? { x: 0, y: 0, action } : { ...steer(best.x, best.z), action };
    },
  };
}
