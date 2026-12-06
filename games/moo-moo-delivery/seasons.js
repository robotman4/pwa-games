// Seasons for the last two levels: autumn harvest (falling leaves, roadside pumpkins,
// drive-through leaf piles) and the snowy winter finale (snowfall, snowy pines, icy
// patches, the snowman easter egg). Everything here is cosmetic — nothing blocks winning.
import { THREE } from '../../shared/engine.js';
import { BOX, SPH, SPH_TINY, CYL, CONE12, mat, mergeMesh, M4, blob, put, VCMAT } from './art.js';

const AUTUMN = [0xe87820, 0xd4431f, 0xe8b820, 0xc9581f];
const LEAF_GROUND = [0xc96a1e, 0xa8562a, 0xb8801e, 0x8a5a28]; // fallen leaves: orange & browns

const distToRoad = (x, z, road) => {
  let best = 1e9;
  for (let i = 0; i < road.length - 1; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t)));
  }
  return best;
};

// ---------- autumn: small orange/brown fallen leaves scattered on the ground (1 draw call) ----------
function makeGroundLeaves(scene, road, rnd, B) {
  const N = 130;
  const im = new THREE.InstancedMesh(BOX, new THREE.MeshStandardMaterial({ roughness: .85 }), N);
  const dum = new THREE.Object3D(), col = new THREE.Color();
  let n = 0;
  for (let i = 0; i < N * 3 && n < N; i++) { // keep them off the dirt road
    const x = B.x0 + rnd() * (B.x1 - B.x0), z = B.z0 + rnd() * (B.z1 - B.z0);
    if (distToRoad(x, z, road) < 4.2) continue;
    dum.position.set(x, .05, z);
    dum.rotation.set(0, rnd() * 3.14, 0);
    dum.scale.set(.2 + rnd() * .12, .03, .15 + rnd() * .08);
    dum.updateMatrix(); im.setMatrixAt(n, dum.matrix);
    im.setColorAt(n, col.set(LEAF_GROUND[(rnd() * LEAF_GROUND.length) | 0]));
    n++;
  }
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  scene.add(im);
}

// ---------- autumn: gentle falling leaves that recycle around the truck (1 draw call) ----------
function makeFallingLeaves(scene, truck) {
  const N = 64;
  const im = new THREE.InstancedMesh(BOX, new THREE.MeshStandardMaterial({ roughness: .7 }), N);
  const dum = new THREE.Object3D(), col = new THREE.Color();
  const leaves = [];
  const respawn = l => {
    l.x = truck.position.x + (Math.random() - .5) * 60;
    l.z = truck.position.z + (Math.random() - .5) * 60;
    l.y = 6 + Math.random() * 6;
  };
  for (let i = 0; i < N; i++) {
    const l = { y: Math.random() * 10, fall: .7 + Math.random() * .8, ph: Math.random() * 6.28, sp: .5 + Math.random() };
    respawn(l); l.y = Math.random() * 10;
    leaves.push(l);
    im.setColorAt(i, col.set(AUTUMN[i % AUTUMN.length]));
  }
  im.frustumCulled = false; scene.add(im);
  return {
    update(dt, time) {
      leaves.forEach((l, i) => {
        l.y -= l.fall * dt;
        if (l.y < .1) respawn(l);
        dum.position.set(l.x + Math.sin(time * l.sp + l.ph) * 1.3, l.y, l.z + Math.cos(time * l.sp * .8 + l.ph) * .9);
        dum.rotation.set(time * 2 + l.ph, l.ph, time * 1.5);
        dum.scale.set(.24, .03, .17);
        dum.updateMatrix(); im.setMatrixAt(i, dum.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- autumn: plump pumpkins hugging the road edges (body IM + stem IM) ----------
function makePumpkins(scene, road, rnd, B) {
  const spots = [];
  for (let i = 0; i < road.length - 1 && spots.length < 15; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
    for (let k = 0; k < 3; k++) {
      const t = rnd(), s = (rnd() < .5 ? -1 : 1) * (3.3 + rnd() * .8);
      spots.push([x1 + dx * t - dz / len * s, z1 + dz * t + dx / len * s, .4 + rnd() * .35, rnd() * 3]);
    }
  }
  for (let i = 0; i < 200 && spots.length < 23; i++) { // a few plump pumpkins out in the open fields
    const x = B.x0 + rnd() * (B.x1 - B.x0), z = B.z0 + rnd() * (B.z1 - B.z0);
    if (distToRoad(x, z, road) < 6) continue;
    spots.push([x, z, .45 + rnd() * .4, rnd() * 3]);
  }
  const dum = new THREE.Object3D();
  const bodyIM = new THREE.InstancedMesh(SPH, new THREE.MeshStandardMaterial({ roughness: .55 }), spots.length);
  const stemIM = new THREE.InstancedMesh(CYL, mat(0x4a7a2e), spots.length);
  spots.forEach(([x, z, r, a], i) => {
    dum.rotation.set(0, a, 0);
    dum.position.set(x, r * .55, z); dum.scale.set(r, r * .8, r); dum.updateMatrix();
    bodyIM.setMatrixAt(i, dum.matrix);
    dum.position.set(x, r * 1.05, z); dum.scale.set(.05, .22, .05); dum.updateMatrix();
    stemIM.setMatrixAt(i, dum.matrix);
  });
  scene.add(bodyIM, stemIM);
}

// ---------- autumn: leaf piles at the roadside — drive through one and it PUFFS flat ----------
function makeLeafPiles(scene, road, rnd) {
  const piles = [];
  for (let i = 0; i < road.length - 1 && piles.length < 6; i++) {
    const [x1, z1] = road[i], [x2, z2] = road[i + 1];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
    const t = .25 + rnd() * .55, s = (rnd() < .5 ? -1 : 1) * (1.4 + rnd() * 1.2);
    piles.push({ x: x1 + dx * t - dz / len * s, z: z1 + dz * t + dx / len * s, done: false });
  }
  const per = 5;
  const im = new THREE.InstancedMesh(SPH, new THREE.MeshStandardMaterial({ roughness: .9 }), piles.length * per);
  const dum = new THREE.Object3D(), col = new THREE.Color();
  piles.forEach((p, pi) => {
    for (let k = 0; k < per; k++) {
      const a = rnd() * 6.28, r = rnd() * .9;
      dum.rotation.set(0, rnd() * 3, 0);
      dum.position.set(p.x + Math.cos(a) * r, .22 + rnd() * .3, p.z + Math.sin(a) * r);
      dum.scale.set(.65 + rnd() * .5, .4 + rnd() * .25, .65 + rnd() * .5);
      dum.updateMatrix(); im.setMatrixAt(pi * per + k, dum.matrix);
      im.setColorAt(pi * per + k, col.set(AUTUMN[(rnd() * AUTUMN.length) | 0]));
    }
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  scene.add(im);
  return {
    update(truck, api) {
      piles.forEach((p, pi) => {
        if (p.done) return;
        if (Math.hypot(truck.position.x - p.x, truck.position.z - p.z) < 2.4) {
          p.done = true; // pure fun: leaves scatter flat, no penalty
          api.burst(new THREE.Vector3(p.x, 1, p.z), AUTUMN, 40);
          api.sfx('whoosh'); api.melody([392, 494, 587], .07);
          for (let k = 0; k < per; k++) {
            dum.rotation.set(0, rnd() * 3, 0);
            dum.position.set(p.x + (rnd() - .5) * 3.4, .06, p.z + (rnd() - .5) * 3.4);
            dum.scale.set(.5, .05, .35); dum.updateMatrix();
            im.setMatrixAt(pi * per + k, dum.matrix);
          }
          im.instanceMatrix.needsUpdate = true;
        }
      });
    },
  };
}

// ---------- winter: gentle snowfall that follows the truck (1 draw call) ----------
function makeSnowfall(scene, truck) {
  const N = 90;
  const im = new THREE.InstancedMesh(SPH_TINY, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 }), N);
  im.frustumCulled = false; scene.add(im);
  const dum = new THREE.Object3D();
  const flakes = Array.from({ length: N }, () => ({
    ox: (Math.random() - .5) * 46, oz: (Math.random() - .5) * 46,
    y: Math.random() * 12, fall: .8 + Math.random() * .9, ph: Math.random() * 6.28,
    s: .06 + Math.random() * .06,
  }));
  return {
    update(dt, time) {
      flakes.forEach((f, i) => {
        f.y -= f.fall * dt;
        if (f.y < 0) { f.y = 10 + Math.random() * 3; f.ox = (Math.random() - .5) * 46; f.oz = (Math.random() - .5) * 46; }
        dum.position.set(truck.position.x + f.ox + Math.sin(time * .8 + f.ph) * .8, f.y, truck.position.z + f.oz);
        dum.rotation.set(0, 0, 0); dum.scale.setScalar(f.s); dum.updateMatrix();
        im.setMatrixAt(i, dum.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- winter: snowy pine trees — trunk IM + 3 cone layers IM + snow-shelf IM ----------
export function makePines(scene, treePos, rnd, groundH, fade) {
  const GREENS = [0x2e6e46, 0x357a4e, 0x2a5f40];
  const dum = new THREE.Object3D(), col = new THREE.Color();
  const trunkIM = new THREE.InstancedMesh(CYL, mat(0x6b4a2e), treePos.length);
  const folIM = new THREE.InstancedMesh(CONE12, new THREE.MeshStandardMaterial({ roughness: .8 }), treePos.length * 3);
  const snowIM = new THREE.InstancedMesh(CONE12, mat(0xf4f8ff), treePos.length * 3);
  let fi = 0;
  treePos.forEach(([x, z], i) => {
    const h = 1 + rnd() * .5;
    const Y = groundH ? groundH(x, z) : 0; // pines stand on the rolling hills too
    dum.rotation.set(0, 0, 0);
    dum.position.set(x, Y + .6 * h, z); dum.scale.set(.24, 1.2 * h, .24); dum.updateMatrix();
    trunkIM.setMatrixAt(i, dum.matrix);
    if (fade) fade.add(trunkIM, i, x, z, dum.matrix);
    [[1.5, 2.2, 1.0], [1.15, 1.8, 2.4], [.8, 1.5, 3.6]].forEach(([r, ch, y], k) => { // stacked cones
      dum.position.set(x, Y + y * h, z); dum.scale.set(r, ch * h, r); dum.updateMatrix();
      folIM.setMatrixAt(fi, dum.matrix);
      folIM.setColorAt(fi, col.set(GREENS[(i + k) % 3]));
      if (fade) fade.add(folIM, fi, x, z, dum.matrix);
      dum.position.set(x, Y + (y - ch * .32) * h, z); dum.scale.set(r * 1.14, ch * .5 * h, r * 1.14); dum.updateMatrix();
      snowIM.setMatrixAt(fi, dum.matrix); // snow shelf under each layer
      if (fade) fade.add(snowIM, fi, x, z, dum.matrix);
      fi++;
    });
  });
  [trunkIM, folIM, snowIM].forEach(m => { m.castShadow = false; scene.add(m); });
}

// ---------- winter: shiny icy patches (static, 1 draw call) ----------
function makeIce(scene, ice) {
  if (!ice || !ice.length) return;
  const parts = ice.map(([x, z, r]) => [CYL, 0xbfe4f4, x, .06, z, r, .1, r]);
  ice.forEach(([x, z, r]) => { // a few white sparkle streaks on the ice
    parts.push([BOX, 0xeaf7ff, x + r * .3, .13, z - r * .2, r * .8, .02, .12, 0, .6, 0]);
    parts.push([BOX, 0xeaf7ff, x - r * .25, .13, z + r * .3, r * .6, .02, .1, 0, -.4, 0]);
  });
  blob(scene, false, ...parts);
}

// ---------- winter easter egg: the snowman. Honk near it → it waves + its hat pops up ----------
function makeSnowman(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = .5; scene.add(g);
  blob(g, false, // snow balls, face, carrot, buttons — one draw call (face looks +Z)
    [SPH, 0xf2f7ff, 0, .75, 0, .85, .8, .85],
    [SPH, 0xf8fbff, 0, 1.85, 0, .55],
    [SPH, 0x2b2b2b, -.17, 2.0, .47, .055], [SPH, 0x2b2b2b, .17, 2.0, .47, .055], // eyes
    [SPH, 0x2b2b2b, 0, 1.62, .5, .05], [SPH, 0x2b2b2b, 0, 1.42, .48, .05], // smile + button
    [SPH, 0x2b2b2b, -.13, 1.75, .52, .04], [SPH, 0x2b2b2b, .13, 1.75, .52, .04],
    [CONE12, 0xff8820, 0, 1.88, .68, .09, .34, .09, Math.PI / 2, 0, 0], // carrot nose
    [SPH, 0xf5a8b8, -.3, 1.9, .38, .07], [SPH, 0xf5a8b8, .3, 1.9, .38, .07]); // blush cheeks
  // twig arms on shoulder pivots so they can wave
  const mkArm = s => {
    const piv = new THREE.Group(); piv.position.set(s * .45, 2.0, 0); g.add(piv);
    put(piv, CYL, 0x6b4a2e, 0, .5, 0, .05, .95, .05);
    put(piv, CYL, 0x6b4a2e, 0, .95, 0, .035, .25, .035, 0, 0, s * .5); // little twig hand
    piv.rotation.z = s * (Math.PI / 2 - .45);
    return piv;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  // top hat (its own mesh so it can pop off)
  const hat = new THREE.Group(); hat.position.set(0, 2.32, 0); g.add(hat);
  hat.add(mergeMesh([
    { geo: CYL, color: 0x2b2b2b, mat: M4(0, .03, 0, .45, .06, .45) },
    { geo: CYL, color: 0x2b2b2b, mat: M4(0, .28, 0, .27, .45, .27) },
    { geo: CYL, color: 0xcc3344, mat: M4(0, .12, 0, .28, .1, .28) }, // red band
  ], VCMAT));
  let waveT = 0, hatT = 0;
  return {
    pos: g.position,
    honk() { waveT = 1.8; hatT = 1.3; },
    update(dt, time) {
      g.rotation.z = Math.sin(time * 1.2) * .03; // gentle idle sway
      if (waveT > 0) { // wave BOTH arms, hello hello!
        waveT -= dt;
        const w = Math.sin(time * 12) * .5;
        armL.rotation.z = -(Math.PI / 2 - .45) - w;
        armR.rotation.z = (Math.PI / 2 - .45) + w;
      } else { armL.rotation.z = -(Math.PI / 2 - .45); armR.rotation.z = Math.PI / 2 - .45; }
      if (hatT > 0) { // hat pops up, spins, and lands back on his head
        hatT -= dt;
        const k = Math.min(1, 1 - hatT / 1.3);
        hat.position.y = 2.32 + Math.sin(k * Math.PI) * .9;
        hat.rotation.y += dt * 10;
        if (hatT <= 0) { hat.position.y = 2.32; hat.rotation.y = 0; }
      }
    },
  };
}

// ---------- master builder: only what the level's season asks for ----------
// makeSeason(scene, level, road, rnd, B) → { update(dt, api, truck), onHonk(truck, api) } | null
export function makeSeason(scene, level, road, rnd, B) {
  if (level.season === 'autumn') {
    makePumpkins(scene, road, rnd, B);
    makeGroundLeaves(scene, road, rnd, B);
    const piles = makeLeafPiles(scene, road, rnd);
    let fall = null; // falling leaves follow the truck (lazy, needs it)
    return { update(dt, api, truck) { if (!fall) fall = makeFallingLeaves(scene, truck); fall.update(dt, api.time); piles.update(truck, api); } };
  }
  if (level.winter) {
    makeIce(scene, level.ice);
    const snowman = makeSnowman(scene, level.snowman[0], level.snowman[1]);
    let fall = null; // snowfall needs the truck, created lazily on the first update
    return {
      update(dt, api, truck) {
        if (!fall) fall = makeSnowfall(scene, truck);
        fall.update(dt, api.time);
        snowman.update(dt, api.time);
      },
      onHonk(truck, api) { // honking near the snowman makes it wave & pop its hat
        if (truck.position.distanceTo(snowman.pos) < 8) {
          snowman.honk();
          api.burst(snowman.pos.clone().setY(2.6), [0xffffff, 0xbfe4f4, 0xffee88], 20);
          api.melody([523, 659, 784], .08); api.sfx('boing');
          return true;
        }
        return false;
      },
    };
  }
  return null;
}