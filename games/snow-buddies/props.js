// Snow Buddies — reusable props & critters (split out of game.js to keep it small).
import * as THREE from '../../shared/vendor/three.module.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { makeChibi } from '../../shared/toys.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- critters (bunny / fox / penguin / deer) ----------
export function makeCritter(type) {
  const P = {
    bunny: { body: 0xfdfdfd, belly: 0xffffff, ear: 'long', nose: 0xff9fb0, foot: 0xf3e9ee },
    fox: { body: 0xff8a3d, belly: 0xfff3e0, ear: 'point', nose: 0x33272a, foot: 0x5a4038 },
    penguin: { body: 0x3a4664, belly: 0xf7fafc, ear: 'none', nose: 0xffa63d, foot: 0xffa63d },
    deer: { body: 0xc98d54, belly: 0xf5e3c8, ear: 'point', nose: 0x4a3a30, foot: 0x8a5a3a, antler: true },
  }[type];
  const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .5 });
  const mb = M(P.body), mbelly = M(P.belly), mfoot = M(P.foot);
  const mBlack = new THREE.MeshStandardMaterial({ color: 0x1b1b2a, roughness: .2 });
  const mWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mBlush = new THREE.MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: .5, depthWrite: false });
  const G = {
    sph: new THREE.SphereGeometry(1, 12, 10), cap: new THREE.CapsuleGeometry(1, 1, 3, 8),
    cone: new THREE.ConeGeometry(1, 1, 7), disc: new THREE.CircleGeometry(1, 12),
  };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const add = (geo, m, [x, y, z], [sx, sy, sz] = [1, 1, 1], parent = body) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); return o;
  };
  add(G.sph, mb, [0, .34, 0], [.3, .28, .28]);                       // round body
  add(G.sph, mbelly, [0, .3, .14], [.2, .19, .16]);                  // belly
  add(G.sph, mb, [0, .82, 0], [.27, .25, .25]);                      // big head
  if (type === 'penguin') add(G.sph, mbelly, [0, .78, .12], [.2, .19, .18]);
  add(G.sph, mBlack, [-.1, .86, .21], [.05, .065, .03]);             // eyes, low on the face
  add(G.sph, mBlack, [.1, .86, .21], [.05, .065, .03]);
  add(G.sph, mWhite, [-.115, .885, .235], [.018, .018, .01]);
  add(G.sph, mWhite, [.085, .845, .235], [.009, .009, .006]);
  const b1 = add(G.disc, mBlush, [-.19, .76, .17], [.05, .035, 1]); b1.rotation.y = -.5;
  const b2 = add(G.disc, mBlush, [.19, .76, .17], [.05, .035, 1]); b2.rotation.y = .5;
  add(G.sph, new THREE.MeshStandardMaterial({ color: P.nose, roughness: .4 }), [0, .78, .26], [.035, .028, .02]);
  if (P.ear === 'long') { add(G.cap, mb, [-.09, 1.16, 0], [.06, .16, .06]).rotation.z = .15; add(G.cap, mb, [.09, 1.16, 0], [.06, .16, .06]).rotation.z = -.15; }
  if (P.ear === 'point') { add(G.cone, mb, [-.15, 1.05, 0], [.09, .16, .07]).rotation.z = .3; add(G.cone, mb, [.15, 1.05, 0], [.09, .16, .07]).rotation.z = -.3; }
  if (P.antler) { add(G.cone, mfoot, [-.13, 1.12, 0], [.035, .16, .035]).rotation.z = .35; add(G.cone, mfoot, [.13, 1.12, 0], [.035, .16, .035]).rotation.z = -.35; }
  add(G.sph, mfoot, [-.12, .07, .05], [.08, .06, .1]);               // stubby feet
  add(G.sph, mfoot, [.12, .07, .05], [.08, .06, .1]);
  if (type === 'penguin') { // flippers
    const f1 = add(G.sph, mb, [-.28, .42, 0], [.05, .16, .09]); f1.rotation.z = .35;
    const f2 = add(G.sph, mb, [.28, .42, 0], [.05, .16, .09]); f2.rotation.z = -.35;
  } else {
    add(G.sph, type === 'fox' ? mbelly : mb, [0, .3, -.3], [.09, .09, .12]); // tail
  }
  let t = Math.random() * 9, blink = 2;
  return {
    object: root,
    /** dt + speed(0..1): idle breathing/blinks; hopY is added by the mover. */
    update(dt, speed = 0) {
      t += dt; blink -= dt;
      const closed = blink < .12;
      body.scale.y = 1 + Math.sin(t * 2.6) * .025 + (speed ? Math.sin(t * 10) * .04 * speed : 0);
      body.rotation.z = Math.sin(t * 1.4) * .03;
      root.traverse(o => { if (o.material === mBlack && o.geometry === G.sph && o.scale.y < .08) o.scale.y = closed ? .012 : .065; });
      if (blink < 0) blink = 2 + Math.random() * 2.5;
    },
    face(dx, dz) { root.rotation.y = Math.atan2(dx, dz); },
  };
}

// ---------- the snowplow ----------
export function makePlow() {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const morange = new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: .35 });
  const mbody = new THREE.Mesh(new RoundedBoxGeometry(1.25, .55, 1.7, 3, .16), morange);
  mbody.position.y = .5; mbody.castShadow = true; tilt.add(mbody);
  // open cab: low side panels + back + seat, driver clearly visible (no roof, no front)
  const mcab = new THREE.MeshStandardMaterial({ color: 0xffd9a8, roughness: .4 });
  const panelG = new RoundedBoxGeometry(.12, .5, .8, 2, .05);
  [-1, 1].forEach(s => { const p = new THREE.Mesh(panelG, mcab); p.position.set(s * .55, .95, .3); tilt.add(p); });
  const back = new THREE.Mesh(new RoundedBoxGeometry(1.2, .5, .14, 2, .05), mcab);
  back.position.set(0, .95, .78); tilt.add(back);
  const seat = new THREE.Mesh(new RoundedBoxGeometry(.6, .18, .4, 2, .06), new THREE.MeshStandardMaterial({ color: 0x3d5a80, roughness: .5 }));
  seat.position.set(0, .86, .5); tilt.add(seat);
  // curved yellow blade: a compact open-cylinder scoop facing forward, darker cutting edge
  const bladeG = new THREE.Group(); bladeG.position.set(0, .42, -1); tilt.add(bladeG);
  const mblade = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: .3, side: THREE.DoubleSide });
  const mEdge = new THREE.MeshStandardMaterial({ color: 0xc7941c, roughness: .35 });
  const bladeGeo = new THREE.CylinderGeometry(.62, .62, 1.5, 10, 1, true, Math.PI * .7, Math.PI * .6);
  bladeGeo.rotateZ(Math.PI / 2); bladeGeo.rotateX(.35);
  const blade = new THREE.Mesh(bladeGeo, mblade); blade.castShadow = true; bladeG.add(blade);
  const lip = new THREE.Mesh(new RoundedBoxGeometry(1.62, .13, .13, 2, .05), mEdge);
  lip.position.set(0, -.46, -.28); bladeG.add(lip);
  [-1, 1].forEach(s => { // side wings + darker end caps
    const w = new THREE.Mesh(new RoundedBoxGeometry(.14, .55, .6, 2, .05), mblade);
    w.position.set(s * .78, .02, .35); w.rotation.y = s * .4; bladeG.add(w);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(.12, .5, .12, 2, .04), mEdge);
    cap.position.set(s * .78, 0, .12); cap.rotation.y = s * .4; bladeG.add(cap);
  });
  // chunky round wheels (one instanced mesh) + tread bumps (another)
  const wheelG = new THREE.CylinderGeometry(.34, .34, .26, 10); wheelG.rotateZ(Math.PI / 2);
  const wheels = new THREE.InstancedMesh(wheelG, new THREE.MeshStandardMaterial({ color: 0x4a5568, roughness: .6 }), 4);
  const wm = new THREE.Object3D();
  const WHEELS = [[-.66, .34, -.5], [.66, .34, -.5], [-.66, .34, .55], [.66, .34, .55]];
  WHEELS.forEach((p, i) => { wm.position.set(...p); wm.updateMatrix(); wheels.setMatrixAt(i, wm.matrix); });
  wheels.castShadow = true; tilt.add(wheels);
  const TREADS = 6;
  const treads = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 6, 5), new THREE.MeshStandardMaterial({ color: 0x39424f, roughness: .7 }), 4 * TREADS);
  tilt.add(treads);
  // flashing amber light on a little pole behind the driver
  const beaconM = new THREE.MeshStandardMaterial({ color: 0xffb52e, emissive: 0xff9500, emissiveIntensity: 1, roughness: .3 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), beaconM);
  beacon.position.set(0, 2, .6); tilt.add(beacon);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .35, 5), mEdge);
  pole.position.set(0, 1.78, .6); tilt.add(pole);
  // headlight pair (bright lamps on the cab front) — lit up at night, casts a warm pool
  const mLamp = new THREE.MeshStandardMaterial({ color: 0xfff3c8, emissive: 0x000000, roughness: .3 });
  [-1, 1].forEach(s => { const h = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), mLamp); h.position.set(s * .45, 1.22, -.72); tilt.add(h); });
  const head = new THREE.PointLight(0xffe9b0, 0, 11, 1.8); head.position.set(0, 1, -2.2); tilt.add(head);
  // soft light cone on the snow in front of the blade
  const coneG = new THREE.ConeGeometry(1.15, 3.4, 10, 1, true);
  coneG.rotateX(-Math.PI / 2);
  const coneM = new THREE.MeshBasicMaterial({ color: 0xffeeb8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(coneG, coneM); cone.position.set(0, .5, -2.9); cone.scale.set(1, .35, 1); tilt.add(cone);
  const kid = makeChibi({ skin: 0xffd9b8, shirt: 0xff8a3d, pants: 0x3d5a80, hat: 0x3d8bff });
  kid.object.scale.setScalar(.7); kid.object.position.set(0, .82, .38); kid.object.rotation.y = Math.PI;
  tilt.add(kid.object);
  return { root, tilt, bladeG, beaconM, mLamp, head, cone, coneM, kid, wheels, treads, WHEELS, TREADS };
}

// ---------- scenery pieces ----------
const SHUTTER_COLORS = [0x4f9dd8, 0x3fb8a5, 0xe878a8, 0x8f7fe8];
let shutterI = 0;
export function addCottage(scene, x, z, rot, chimneys, icicles, fadeMats) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const mat = (c, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .65, transparent: true, ...o }); fadeMats.push(m); return m; };
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.7, 2.2, 3, .12), mat(0xb0713e, { roughness: .7 }));
  body.position.y = .85; body.castShadow = true; g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.3, 4), mat(0x8a4a2e, { roughness: .6 }));
  roof.position.y = 2.3; roof.rotation.y = Math.PI / 4; g.add(roof);
  const snowCap = new THREE.Mesh(new THREE.ConeGeometry(1.8, .9, 4), mat(0xf4f8ff, { roughness: .6 }));
  snowCap.position.y = 2.6; snowCap.rotation.y = Math.PI / 4; g.add(snowCap);
  // round windows with colored shutters
  const winM = mat(0xffc46b, { emissive: 0xffa030, emissiveIntensity: .8, roughness: .4 });
  const frameM = mat(0xf6f2e8);
  const shutM = mat(SHUTTER_COLORS[shutterI++ % SHUTTER_COLORS.length], { roughness: .55 });
  const winG = new THREE.CylinderGeometry(.24, .24, .1, 12); winG.rotateX(Math.PI / 2);
  const shutG = new RoundedBoxGeometry(.2, .62, .08, 2, .04);
  [-.65, .65].forEach(wx => {
    const w = new THREE.Mesh(winG, winM); w.position.set(wx, 1, 1.12); g.add(w);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.25, .045, 6, 14), frameM); rim.position.set(wx, 1, 1.12); g.add(rim);
    [-1, 1].forEach(s => { const sh = new THREE.Mesh(shutG, shutM); sh.position.set(wx + s * .36, 1, 1.12); sh.rotation.y = s * .25; g.add(sh); });
  });
  // wooden door with a wreath
  const door = new THREE.Mesh(new RoundedBoxGeometry(.6, 1, .1, 2, .05), mat(0x6b3e26, { roughness: .7 }));
  door.position.set(0, .5, 1.11); g.add(door);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(.17, .055, 6, 12), mat(0x2f8f5b, { roughness: .7 }));
  wreath.position.set(0, .62, 1.2); g.add(wreath);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(.055, 6, 5), mat(0xe45d5d));
  bow.position.set(0, .46, 1.22); g.add(bow);
  // chimney
  const chim = new THREE.Mesh(new RoundedBoxGeometry(.4, .8, .4, 2, .06), mat(0x9a5a3a, { roughness: .7 }));
  chim.position.set(.8, 2.7, -.4); g.add(chim);
  const tip = new THREE.Vector3(.8, 3.2, -.4).applyAxisAngle(V3(0, 1, 0), rot).add(V3(x, 0, z));
  chimneys.push(tip);
  // icicles hanging from the front eave (world space, one instanced mesh)
  for (let k = -1; k <= 1; k++) {
    const p = new THREE.Vector3(k * .8 + (k === 0 ? .15 : 0), 1.62 - Math.abs(k) * .06, 1.5).applyAxisAngle(V3(0, 1, 0), rot).add(V3(x, 0, z));
    icicles.push(p);
  }
}
export function addBarn(scene, x, z, rot, icicles) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.7, 2, 3, .12), new THREE.MeshStandardMaterial({ color: 0xf0e0c8, roughness: .7 }));
  body.position.y = .85; body.castShadow = true; g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.1, 4), new THREE.MeshStandardMaterial({ color: 0xd94f4f, roughness: .55 }));
  roof.position.y = 2.2; roof.rotation.y = Math.PI / 4; g.add(roof);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.7, .6, 4), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 }));
  cap.position.y = 2.55; cap.rotation.y = Math.PI / 4; g.add(cap);
  const door = new THREE.Mesh(new RoundedBoxGeometry(1.1, 1.25, .1, 2, .05), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: .7 }));
  door.position.set(0, .63, 1.02); g.add(door);
  const trim = new THREE.Mesh(new RoundedBoxGeometry(1.3, .14, .08, 2, .04), new THREE.MeshStandardMaterial({ color: 0xfdf6e8 }));
  trim.position.set(0, 1.35, 1.05); g.add(trim);
  const win = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .1, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xffa030, emissiveIntensity: .7 }));
  win.position.set(0, 1.75, .8); g.add(win);
  // little silo
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, 1.9, 10), new THREE.MeshStandardMaterial({ color: 0xc8d4de, roughness: .5 }));
  silo.position.set(1.7, .95, -.2); g.add(silo);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd94f4f, roughness: .5 }));
  dome.position.set(1.7, 1.9, -.2); g.add(dome);
  for (let k = -1; k <= 1; k++) {
    const p = new THREE.Vector3(k * .9, 1.62, 1.45).applyAxisAngle(V3(0, 1, 0), rot).add(V3(x, 0, z));
    icicles.push(p);
  }
}
// snow-capped fence posts + rails along straight segments.
// One set of instanced meshes per segment (few segments) so each can fade on its own;
// posts on path cells are skipped. Returns [{x, z, r, mats}] for the occluder-fade system.
export function addFences(scene, segs, cells, m4, segInfos) {
  const postG = new RoundedBoxGeometry(.12, .72, .12, 2, .05);
  const capG = new THREE.SphereGeometry(.1, 7, 5);
  const railG = new THREE.BoxGeometry(1, .07, .07);
  for (const [x1, z1, x2, z2] of segs) {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / 1.1));
    const line = [];
    for (let i = 0; i <= n; i++) {
      const x = x1 + dx * i / n, z = z1 + dz * i / n;
      line.push(cells.has(Math.round(x) + ',' + Math.round(z)) ? null : { x, z });
    }
    const pts = line.filter(Boolean);
    if (!pts.length) continue;
    const mats = [];
    const mat = (c) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .72, transparent: true }); mats.push(m); return m; };
    const postM = new THREE.InstancedMesh(postG, mat(0x9a7248), pts.length);
    const capM = new THREE.InstancedMesh(capG, mat(0xffffff), pts.length);
    pts.forEach((p, i) => {
      m4.position.set(p.x, .36, p.z); m4.rotation.set(0, 0, 0); m4.scale.set(1, 1, 1); m4.updateMatrix(); postM.setMatrixAt(i, m4.matrix);
      m4.position.set(p.x, .74, p.z); m4.scale.set(1.2, .55, 1.2); m4.updateMatrix(); capM.setMatrixAt(i, m4.matrix);
    });
    scene.add(postM, capM);
    let rn = 0; for (let i = 0; i < line.length - 1; i++) if (line[i] && line[i + 1]) rn += 2;
    const railM = new THREE.InstancedMesh(railG, mat(0xa87e52), rn);
    let ri = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1];
      if (!a || !b) continue;
      for (const y of [.28, .55]) {
        m4.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
        m4.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, 0);
        m4.scale.set(Math.hypot(b.x - a.x, b.z - a.z), 1, 1); m4.updateMatrix(); railM.setMatrixAt(ri++, m4.matrix);
      }
    }
    scene.add(railM);
    m4.rotation.set(0, 0, 0); m4.scale.set(1, 1, 1);
    if (segInfos) segInfos.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, r: len / 2 + .6, mats });
  }
}
// floating speech bubble with a tiny 3D icon of the animal's home (no text!)
export function makeBubble(kind) {
  const g = new THREE.Group();
  const mw = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .35, transparent: true, opacity: .96 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 10), mw);
  ball.scale.set(1.15, 1, .55); g.add(ball);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.09, .16, 6), mw);
  tail.position.set(0, -.34, 0); tail.rotation.x = Math.PI; g.add(tail);
  const mi = { carrot: 0xff7f3f, leaf: 0x4fae6a, den: 0x8a5a3a, dark: 0x241a14, igloo: 0xcfe2f6, barn: 0xd94f4f };
  if (kind === 'burrow') { // carrot
    const c = new THREE.Mesh(new THREE.ConeGeometry(.1, .3, 7), new THREE.MeshStandardMaterial({ color: mi.carrot }));
    c.position.set(0, -.05, .16); c.rotation.x = Math.PI; g.add(c);
    const l = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 5), new THREE.MeshStandardMaterial({ color: mi.leaf }));
    l.position.set(0, .13, .16); g.add(l);
  } else if (kind === 'den') { // little den
    const d = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: mi.den }));
    d.position.set(0, -.1, .16); g.add(d);
    const h = new THREE.Mesh(new THREE.CircleGeometry(.07, 8), new THREE.MeshBasicMaterial({ color: mi.dark }));
    h.position.set(0, -.04, .26); g.add(h);
  } else if (kind === 'igloo') { // igloo dome
    const d = new THREE.Mesh(new THREE.SphereGeometry(.17, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: mi.igloo }));
    d.position.set(0, -.11, .14); g.add(d);
    const h = new THREE.Mesh(new THREE.CircleGeometry(.07, 8), new THREE.MeshBasicMaterial({ color: 0x5a7aa8 }));
    h.position.set(0, -.05, .26); g.add(h);
  } else { // barn
    const b = new THREE.Mesh(new RoundedBoxGeometry(.24, .2, .1, 2, .03), new THREE.MeshStandardMaterial({ color: mi.barn }));
    b.position.set(0, -.04, .16); g.add(b);
    const r = new THREE.Mesh(new THREE.ConeGeometry(.18, .12, 4), new THREE.MeshStandardMaterial({ color: 0x8a2e2a }));
    r.position.set(0, .12, .16); r.rotation.y = Math.PI / 4; g.add(r);
  }
  return g;
}
export function makeSnowman(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const wm = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: .55 });
  const add = (r, y) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), wm); m.position.y = y; g.add(m); return m; };
  add(.42, .38); add(.3, .85);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.06, .3, 6), new THREE.MeshStandardMaterial({ color: 0xff8a3d }));
  nose.position.set(0, .87, .32); nose.rotation.x = Math.PI / 2; g.add(nose);
  const mm = new THREE.MeshStandardMaterial({ color: 0x222233 });
  [-.09, .09].forEach(ex => { const e = new THREE.Mesh(new THREE.SphereGeometry(.035, 6, 5), mm); e.position.set(ex, .95, .26); g.add(e); });
  [-1, 1].forEach(s => { const arm = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .5, 5), new THREE.MeshStandardMaterial({ color: 0x6b4a2e })); arm.position.set(s * .35, .9, 0); arm.rotation.z = s * 1.1; g.add(arm); });
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(.24, .06, 6, 12), new THREE.MeshStandardMaterial({ color: 0xe45d5d, roughness: .6 }));
  scarf.position.y = .68; scarf.rotation.x = Math.PI / 2; g.add(scarf);
  return { g, hi: 0 };
}
// little owl on a snowy stump (level 6) — hoots when the plow rolls by
export function makeOwl(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(.28, .34, .8, 7), new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: .8 }));
  stump.position.y = .4; g.add(stump);
  const snow = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .08, 7), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 }));
  snow.position.y = .82; g.add(snow);
  const owl = new THREE.Group(); owl.position.y = .86; g.add(owl);
  const mb = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: .6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mb);
  body.scale.set(.22, .27, .2); body.position.y = .27; owl.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd9c4a0, roughness: .6 }));
  belly.scale.set(.15, .18, .12); belly.position.set(0, .22, .1); owl.add(belly);
  const mEyeW = new THREE.MeshBasicMaterial({ color: 0xfff8e8 });
  const mEyeB = new THREE.MeshStandardMaterial({ color: 0x1b1b2a, roughness: .2 });
  [-1, 1].forEach(s => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), mEyeW); e.position.set(s * .09, .34, .16); owl.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(.035, 6, 5), mEyeB); p.position.set(s * .09, .34, .22); owl.add(p);
    const t = new THREE.Mesh(new THREE.ConeGeometry(.05, .12, 5), mb); t.position.set(s * .13, .52, 0); t.rotation.z = s * -.3; owl.add(t); // ear tufts
    const w = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 5), mb); w.scale.set(.05, .16, .1); w.position.set(s * .2, .28, 0); owl.add(w); // wings
  });
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.035, .09, 5), new THREE.MeshStandardMaterial({ color: 0xffa63d, roughness: .4 }));
  beak.position.set(0, .27, .21); beak.rotation.x = Math.PI / 2; owl.add(beak);
  return { g, owl, cd: 0 };
}
// market stall with hot cocoa or gingerbread (level 9)
export function makeStall(scene, x, z, rot, kind) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a42, roughness: .75 });
  const postG = new THREE.CylinderGeometry(.05, .05, 1.9, 6);
  [[-.7, -.45], [.7, -.45], [-.7, .45], [.7, .45]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(postG, wood); p.position.set(px, .95, pz); g.add(p);
  });
  const counter = new THREE.Mesh(new RoundedBoxGeometry(1.7, .5, 1.1, 2, .06), new THREE.MeshStandardMaterial({ color: 0xb98a5a, roughness: .7 }));
  counter.position.y = .55; g.add(counter);
  const snowTop = new THREE.Mesh(new RoundedBoxGeometry(1.75, .1, 1.15, 2, .05), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 }));
  snowTop.position.y = .84; g.add(snowTop);
  // striped awning (red/white for cocoa, green/white for gingerbread)
  const c1 = kind === 'cocoa' ? 0xe45d5d : 0x3aa06a;
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(.6, .08, 1.4), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xfdf6e8 : c1, roughness: .6 }));
    s.position.set(-.58 + i * .58, 1.98, 0); s.rotation.x = .18; g.add(s);
  }
  if (kind === 'cocoa') { // giant cocoa mug + sign
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(.2, .17, .34, 10), new THREE.MeshStandardMaterial({ color: 0xe45d5d, roughness: .5 }));
    mug.position.set(-.3, 1.06, 0); g.add(mug);
    const cocoa = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .04, 10), new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: .4 }));
    cocoa.position.set(-.3, 1.23, 0); g.add(cocoa);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(.1, .03, 6, 10), new THREE.MeshStandardMaterial({ color: 0xe45d5d, roughness: .5 }));
    handle.position.set(-.52, 1.06, 0); g.add(handle);
    const sign = new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 6), new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: .5 }));
    sign.position.set(.45, 1.02, 0); sign.scale.y = .8; g.add(sign);
  } else { // gingerbread man on a plate
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .05, 10), new THREE.MeshStandardMaterial({ color: 0xfdf6e8, roughness: .5 }));
    plate.position.set(0, .9, 0); g.add(plate);
    const gb = new THREE.MeshStandardMaterial({ color: 0xa86a3a, roughness: .6 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), gb); body.scale.set(.14, .17, .06); body.position.set(0, 1.12, 0); g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), gb); head.position.set(0, 1.36, 0); g.add(head);
    [-1, 1].forEach(s => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.035, .12, 2, 5), gb); arm.position.set(s * .18, 1.16, 0); arm.rotation.z = s * 1.1; g.add(arm);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.04, .1, 2, 5), gb); leg.position.set(s * .07, .95, 0); g.add(leg);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.02, 5, 4), new THREE.MeshBasicMaterial({ color: 0x1b1b2a })); eye.position.set(s * .04, 1.38, .1); g.add(eye);
    });
  }
  return g;
}
// the big festival tree (level 10) — instanced baubles + garland lights + a star on top.
// lightsOn(false) keeps the baubles dark; lightsOn(true) makes them glow.
export function makeFestivalTree(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const GREENS = [0x2f8f5b, 0x3aa06a, 0x2a7f52];
  [[2.3, 1.5, 1.1], [1.85, 1.4, 2.3], [1.4, 1.3, 3.4], [.95, 1.2, 4.3]].forEach(([w, h, y], i) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(w, h, 9), new THREE.MeshStandardMaterial({ color: GREENS[i % 3], roughness: .6 }));
    c.position.y = y; c.castShadow = true; g.add(c);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * .55, h * .4, 7), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .6 }));
    cap.position.y = y + h * .32; g.add(cap);
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.3, .36, 1, 7), new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: .8 }));
  trunk.position.y = .5; g.add(trunk);
  const BAULBS = 26;
  const baM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .3, emissive: 0x000000, emissiveIntensity: 1 });
  const baubles = new THREE.InstancedMesh(new THREE.SphereGeometry(.11, 8, 6), baM, BAULBS);
  const COLORS = [0xff5a7a, 0xffd23f, 0x4fc3ff, 0x9dff70, 0xff9a3d, 0xd07aff];
  const b4 = new THREE.Object3D();
  for (let i = 0; i < BAULBS; i++) {
    const y = 1.2 + (i / BAULBS) * 3.6;
    const r = 2.1 * (1 - (i / BAULBS) * .72) + .15;
    const a = i * 2.39996; // golden angle spiral
    b4.position.set(Math.cos(a) * r, y, Math.sin(a) * r); b4.updateMatrix();
    baubles.setMatrixAt(i, b4.matrix);
    baubles.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length]).multiplyScalar(.45));
  }
  g.add(baubles);
  const starM = new THREE.MeshStandardMaterial({ color: 0xffe98a, emissive: 0x000000, roughness: .3 });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(.34), starM);
  star.position.y = 5.15; g.add(star);
  // gifts under the tree
  const giftG = new RoundedBoxGeometry(.5, .42, .5, 2, .06);
  [[1.3, .6, 0xe45d5d, 0xffd23f], [-1.2, .8, 0x4f9dd8, 0xfdf6e8], [.4, -1.4, 0x3aa06a, 0xff6699], [-.9, -1, 0xffd23f, 0x4f9dd8], [1.1, -.9, 0xd07aff, 0xfff8f0]].forEach(([gx, gz, gc, gr]) => {
    const b = new THREE.Mesh(giftG, new THREE.MeshStandardMaterial({ color: gc, roughness: .55 }));
    b.position.set(gx, .21, gz); b.rotation.y = gx * 1.7; g.add(b);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(.52, .44, .1), new THREE.MeshStandardMaterial({ color: gr, roughness: .5 }));
    rib.position.copy(b.position); rib.rotation.y = b.rotation.y; g.add(rib);
  });
  const glow = new THREE.PointLight(0xffd9a0, 0, 14, 1.6); glow.position.set(0, 2.5, 0); g.add(glow);
  let on = false;
  return {
    g,
    get on() { return on; },
    setOn(v) {
      on = v;
      for (let i = 0; i < BAULBS; i++) baubles.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length]).multiplyScalar(v ? 1 : .45));
      baubles.instanceColor.needsUpdate = true;
      baM.emissive.setHex(v ? 0xffffff : 0x000000); baM.emissiveIntensity = v ? .55 : 0;
      starM.emissive.setHex(v ? 0xffd23f : 0x000000); starM.emissiveIntensity = v ? 1.2 : 0;
      glow.intensity = v ? 20 : 0;
    },
    update(dt, t) { star.rotation.y += dt * (on ? 1.6 : .3); },
  };
}
// a little red sled with runners (level 7 bunny family)
export function makeSled(scene) {
  const g = new THREE.Group(); scene.add(g);
  const deck = new THREE.Mesh(new RoundedBoxGeometry(.7, .14, 1.15, 2, .06), new THREE.MeshStandardMaterial({ color: 0xe45d5d, roughness: .5 }));
  deck.position.y = .22; g.add(deck);
  const runnerG = new RoundedBoxGeometry(.08, .1, 1.2, 2, .04);
  [-1, 1].forEach(s => { const r = new THREE.Mesh(runnerG, new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: .4 })); r.position.set(s * .26, .1, 0); g.add(r); });
  const back = new THREE.Mesh(new RoundedBoxGeometry(.7, .3, .1, 2, .04), new THREE.MeshStandardMaterial({ color: 0xc94848, roughness: .5 }));
  back.position.set(0, .4, -.52); g.add(back);
  return g;
}