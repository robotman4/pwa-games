import { startGame, THREE } from '../../shared/engine.js';
import { makeKitten } from '../../shared/toys.js';
import { RoundedBoxGeometry } from '../../shared/vendor/RoundedBoxGeometry.js';
import { levels, SOFT, BALL_R, KIT_R, POUNCE_LEN, ROOM, HALF, BASKET, HOUSE, DOORS, inHouse, roomOf, mulberry32, hitsBox, resolveCircle, makeYarnBall } from './levels.js';
import { buildRoom, THEMES, ROOM_BG } from './rooms.js';
import { buildWing, WING_THEMES } from './wing.js';
import { buildDecor } from './decor.js';
import { buildNight } from './night.js';
import { buildParty, makePartyHat } from './party.js';
import { startMusic } from '../../shared/music.js';

// gentle background music: ONE instance, started on the first tap, stopped when a level rebuilds
let music = null;
let musicTimers = [];
function stopMusic() {
  for (const t of musicTimers) clearTimeout(t);
  musicTimers = [];
  if (music) { music.stop(); music = null; }
}
// one note now, or a few notes quick-fire after each other (a "melody beat")
function notes(list) {
  if (!music) return;
  let delay = 0;
  for (const v of list) {
    if (delay === 0) music.note(v);
    else musicTimers.push(setTimeout(() => music && music.note(v), delay));
    delay += 140;
  }
}

// soft purring loop (shared across level rebuilds so old nodes never keep playing)
let purr = null;
function stopPurr() {
  if (!purr) return;
  for (const n of purr.nodes) { try { n.stop(); } catch { /* already stopped */ } }
  try { purr.g.disconnect(); } catch { /* ok */ }
  purr = null;
}

startGame({
  id: 'yarn-pounce', title: 'Yarn Pounce', icon: '🐱', action: '🐾', levels,
  build(api, level, index) {
    stopPurr(); // never leave purr nodes running from a previous level
    stopMusic(); // one music instance only
    const { scene } = api;
    const T = THREE;
    const rand = mulberry32(1234 + index * 7717);
    const night = !!level.night; // level 9: the room after dark, lit by the warm lamp
    const theme = THEMES[index] || 'living'; // every level a different cozy place (task 012)
    scene.background = new T.Color(night ? 0x3a2a40 : ROOM_BG[theme]); // evening: warm dark, no ceiling
    // warm afternoon light: replace the engine's cool default lights
    for (const o of [...scene.children]) if (o.isLight) scene.remove(o);
    scene.add(new T.HemisphereLight(night ? 0xffd9b0 : 0xfff6ea, night ? 0x40342c : 0xd8bc98, night ? 1 : 1.35));
    const sun = new T.DirectionalLight(night ? 0xffc080 : 0xffe7c4, night ? .8 : 1.8);
    sun.position.set(-4, 10, 14); sun.castShadow = true; // from the room side, so wall faces get lit
    Object.assign(sun.shadow.camera, { left: -24, right: 42, top: 24, bottom: -24 }); // wide enough to cover the whole home
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const std = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: .6, ...extra });
    const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => {
      const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
    };
    const BASKETP = level.basket || BASKET; // level 1 keeps the basket close by

    // ---------- the room: a different cozy place per pair of levels (task 012) ----------
    const boxes = []; // collision footprints
    const solid = (x, z, w, d) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    const rctx = { scene, std, mesh, solid, rand, night };
    const room = buildRoom(scene, rctx, theme);
    buildWing(scene, rctx, WING_THEMES[index] || 'kitchen'); // task 013: hallway + second room through the doorway
    const underSofa = room.hide; // hiding spot for the peek-a-boo balls: under sofa / table / bed / chair
    const { legPts, plush, plushEyes, tree, pomPivot, pompom, pomWorld } = room;
    let pomSwing = 0; // dangling pompom swing state (batted by the kitten)
    let plushWink = 0; // plush-cat wink timer (tap easter egg)

    // ---------- cozy edge-of-room dressing + ambient fibers/dust ----------
    const decor = buildDecor(scene, std, mesh, solid, rand, night);
    // level 9: glowing lamps + the snoring dog · level 10: garlands, balloons & birthday cake
    const nightFx = night ? buildNight(scene, std, mesh, solid) : null;
    const partyFx = level.party ? buildParty(scene, std, mesh, solid, rand) : null;
    const partyHat = level.party ? makePartyHat(std) : null; // appears on the kitten's head at the big win

    // ---------- big wicker basket (the goal): woven torus rings + paw sign ----------
    const basket = new T.Group(); basket.position.set(BASKETP.x, 0, BASKETP.z); basket.rotation.y = -.4; scene.add(basket);
    const wicker = std(0xd8b071, { roughness: 1 }), wickerDark = std(0xc2985a, { roughness: 1 });
    mesh(new T.CylinderGeometry(1.2, 1.15, .1, 16), wickerDark, 0, .07, 0, basket); // base
    const ringRows = 4;
    const rings = new T.InstancedMesh(new T.TorusGeometry(1, .13, 6, 20), wicker, ringRows);
    const rm = new T.Matrix4();
    for (let i = 0; i < ringRows; i++) {
      const s = 1.16 + i * .17;
      rm.makeRotationX(Math.PI / 2).setPosition(0, .26 + i * .26, 0);
      rm.scale(new T.Vector3(s, s, s));
      rings.setMatrixAt(i, rm);
    }
    rings.castShadow = true; basket.add(rings);
    const ribs = new T.InstancedMesh(new T.CylinderGeometry(.07, .07, 1.05, 5), wickerDark, 12);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      rm.identity().setPosition(Math.cos(a) * 1.42, .58, Math.sin(a) * 1.42);
      ribs.setMatrixAt(i, rm);
    }
    basket.add(ribs);
    const rim = mesh(new T.TorusGeometry(1.82, .16, 7, 22), wickerDark, 0, 1.06, 0, basket);
    rim.rotation.x = Math.PI / 2;
    // paw-print sign hanging on the front
    const sign = new T.Group(); sign.position.set(0, .62, 1.62); sign.rotation.x = -.12; basket.add(sign);
    mesh(new RoundedBoxGeometry(1.15, .8, .12, 2, .05), std(0xfbf3dd), 0, 0, 0, sign);
    const pawMat = std(0xa87c48);
    const pad = mesh(new T.SphereGeometry(.2, 8, 6), pawMat, 0, -.12, .08, sign); pad.scale.set(1.15, .85, .35);
    for (const [tx, ty] of [[-.26, .16], [0, .24], [.26, .16]]) {
      const toe = mesh(new T.SphereGeometry(.1, 7, 6), pawMat, tx, ty, .08, sign); toe.scale.z = .4;
    }
    // soft glowing ring under the basket + bouncing golden paw-print sign above it
    const basketGlow = mesh(new T.TorusGeometry(1.25, .06, 6, 22), new T.MeshBasicMaterial({ color: 0xf5c74a, transparent: true, opacity: .6 }), BASKETP.x, .06, BASKETP.z);
    basketGlow.rotation.x = -Math.PI / 2; basketGlow.visible = false;
    const pawSign = new T.Group(); pawSign.position.set(BASKETP.x, 2.2, BASKETP.z); scene.add(pawSign); pawSign.visible = false;
    const pawGold = std(0xf5c74a, { emissive: 0x8a6510, emissiveIntensity: .45, roughness: .5 });
    const pg = mesh(new T.SphereGeometry(.26, 10, 8), pawGold, 0, -.08, 0, pawSign); pg.scale.set(1.1, .8, .5);
    for (const [tx, ty] of [[-.3, .22], [0, .3], [.3, .22]]) {
      const toe = mesh(new T.SphereGeometry(.12, 8, 6), pawGold, tx, ty, 0, pawSign); toe.scale.z = .6;
    }
    // big friendly golden arrow: points from the kitten to its next goal
    const guide = new T.Group(); scene.add(guide); guide.visible = false;
    const guideMat = std(0xf5c74a, { emissive: 0x8a6510, emissiveIntensity: .35 });
    const shaft = mesh(new T.CylinderGeometry(.09, .09, 1, 8), guideMat, 0, 0, -.25, guide); shaft.rotation.x = Math.PI / 2;
    const tip = mesh(new T.ConeGeometry(.26, .5, 10), guideMat, 0, 0, .55, guide); tip.rotation.x = Math.PI / 2;

    // ---------- the kitten (big + cute, head turns toward the nearest ball) ----------
    const cat = makeKitten();
    cat.object.scale.setScalar(1.6);
    scene.add(cat.object);
    // find the head group inside the toy so we can steer it
    let head = null;
    cat.object.traverse(o => { if (o.isGroup && Math.abs(o.position.y - .66) < .001 && Math.abs(o.position.z - .36) < .001) head = o; });
    const pos = new T.Vector3(0, 0, 5);
    // gentle controls: velocity eases toward the joystick target, turning is rate-limited (task 013)
    const SPEED = 5.5, TURN = 1.8;
    const vel = { x: 0, z: 0 };
    const clampWorld = (r) => {
      pos.x = Math.min(Math.max(pos.x, -HALF + r), HOUSE.wing.x1 - r);
      pos.z = Math.min(Math.max(pos.z, -HALF + r), HALF - r);
    };
    let yaw = Math.PI, moveAmt = 0, pounce = null, cooldown = 0, faceT = 0, idleT = 0, slowT = 0, sampleT = 0, purrWanted = false;
    let napT = 0, napping = 0, wakeT = 0; // sunbeam nap state
    const fwd = new T.Vector3();
    const getFwd = () => fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
    const hist = []; // past positions for the yarn trail (sampled ~7×/s so tubes curve smoothly)

    // soft purring while the kitten rests near the camera; a happy "mrrp" on delivery
    function ensurePurr() {
      const ac = api.audio; if (!ac) return null;
      if (!purr) {
        const g = ac.createGain(); g.gain.value = 0;
        const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = 27;
        const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = 130;
        const g2 = ac.createGain(); g2.gain.value = .12;
        const trem = ac.createOscillator(); trem.frequency.value = 23;
        const tremG = ac.createGain(); tremG.gain.value = .05;
        trem.connect(tremG); tremG.connect(g.gain);
        o.connect(g); o2.connect(g2); g2.connect(g); g.connect(ac.destination);
        o.start(); o2.start(); trem.start();
        purr = { g, nodes: [o, o2, trem] };
      }
      return purr;
    }
    function setPurr(on) {
      const p = ensurePurr(); if (!p) return;
      p.g.gain.setTargetAtTime(on ? .06 : 0, api.audio.currentTime, .25); // quiet, so the music stays cozy
    }
    function mrrp() {
      const ac = api.audio;
      if (!ac) { api.sfx('pick'); return; }
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(620, t);
      o.frequency.exponentialRampToValueAtTime(980, t + .09);
      o.frequency.exponentialRampToValueAtTime(520, t + .3);
      g.gain.setValueAtTime(.08, t); // quiet "mrrp" — a little under the music
      g.gain.exponentialRampToValueAtTime(.001, t + .32);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .34);
    }

    // dust puffs behind the paws
    const puffMat = new T.MeshBasicMaterial({ color: 0xfff6e8, transparent: true, opacity: 0, depthWrite: false });
    const puffs = [];
    for (let i = 0; i < 4; i++) {
      const p = mesh(new T.SphereGeometry(.18, 7, 6), puffMat.clone());
      p.visible = false; p.userData.t = -1; puffs.push(p);
    }
    let puffT = 0;

    // ---------- yarn balls ----------
    const balls = [];
    let hidersLeft = level.hiders || 0;
    let outsideLeft = level.outside || 0; // balls napping in the hallway / the second room (task 013)
    const CLOSE = [[-2.6, 3.6], [2.9, 6.6], [-1, 8]]; // level 1: balls nap close to the kitten
    const spotOutside = () => { // a cozy spot in the hallway or the wing room
      for (let t = 0; t < 50; t++) {
        const r = rand() < .35 ? HOUSE.hall : HOUSE.wing;
        const x = r.x0 + 2 + rand() * (r.x1 - r.x0 - 4), z = r.z0 + 2 + rand() * (r.z1 - r.z0 - 4);
        if (Math.hypot(x - BASKETP.x, z - BASKETP.z) > 3 && !boxes.some(b => hitsBox(x, z, 1.4, b))) return [x, z];
      }
      return [29.5, 3.5];
    };
    for (let i = 0; i < level.balls; i++) {
      const color = SOFT[i % SOFT.length];
      let x, z, tries = 0, hidden = false;
      if (level.close && i < 3) {
        [x, z] = CLOSE[i];
      } else if (outsideLeft > 0 && i % 2 === (level.close ? 1 : 0)) {
        [x, z] = spotOutside(); outsideLeft--;
      } else if (hidersLeft > 0 && i % 2 === 1) {
        hidden = true; hidersLeft--;
        x = underSofa.x0 + .8 + rand() * (underSofa.x1 - underSofa.x0 - 1.6); z = underSofa.z;
      } else {
        do {
          x = (rand() * 2 - 1) * (HALF - 3); z = (rand() * 2 - 1) * (HALF - 4); tries++;
        } while (tries < 60 && (Math.hypot(x - pos.x, z - pos.z) < 5 ||
          Math.hypot(x - BASKETP.x, z - BASKETP.z) < 3 || boxes.some(b => hitsBox(x, z, 1.4, b))));
      }
      const meshBall = makeYarnBall(scene, color);
      const giant = !!level.giant && i === level.balls - 1; // the last ball is the giant rainbow one
      const bR = BALL_R * (giant ? 1.8 : 1);
      if (giant) meshBall.scale.setScalar(1.8);
      if (night) { const cm = meshBall.children[0].material; cm.emissive.setHex(color); cm.emissiveIntensity = .45; } // firefly glow
      meshBall.position.set(x, bR * (hidden ? .72 : 1), z);
      const b = { mesh: meshBall, color, x, z, y: bR * (hidden ? .72 : 1), vy: 0, pop: 0, onHead: 0,
        vx: 0, vz: 0, caught: false, delivered: false, hidden, hideT: 0, catchT: 0, spin: Math.random() * 6, tubes: null, reel: 0,
        giant, nudged: 0, rollT: -1, core: meshBall.children[0], bR };
      balls.push(b);
    }
    const hud = () => api.setHud('🧶'.repeat(balls.filter(b => !b.delivered).length) + '🧺');
    hud();

    // night: a soft pulsing firefly halo under every ball (ONE instanced mesh)
    let fireflies = null, _fm = null, _fq = null;
    if (night) {
      fireflies = new T.InstancedMesh(new T.CircleGeometry(.72, 14),
        new T.MeshBasicMaterial({ color: 0xffe9a3, transparent: true, opacity: .22, depthWrite: false }), balls.length);
      fireflies.frustumCulled = false; scene.add(fireflies);
      _fm = new T.Matrix4(); _fq = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0));
    }

    // ---------- sparkle ring (perfect pounce) ----------
    const sparkles = [];
    function sparkleRing(x, z) {
      const ring = mesh(new T.TorusGeometry(.6, .08, 6, 22), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .95 }), x, .3, z);
      ring.rotation.x = -Math.PI / 2; ring.userData.t = 0; sparkles.push(ring);
      api.melody([784, 1047], .09); api.sfx('star'); // two-tone "mew!" chirp
    }

    // ---------- butterfly easter egg: RARE — visits only ~1 level in 3, flying in through the window ----------
    const butterfly = new T.Group(); butterfly.visible = false; scene.add(butterfly);
    const wingGeo = new T.CircleGeometry(.22, 8);
    const wingMat = new T.MeshBasicMaterial({ color: 0xa98ad6, side: T.DoubleSide, transparent: true, opacity: .9 });
    const wings = [-1, 1].map(s => { const w = mesh(wingGeo, wingMat, s * .2, 0, 0, butterfly); w.scale.y = .7; return w; });
    mesh(new T.CapsuleGeometry(.05, .3, 3, 6), std(0x4a4a55), 0, 0, 0, butterfly).rotation.x = Math.PI / 2;
    let butterflyT = index % 3 === 2 ? 7 : 1e9, butterflyLife = 0; // one guaranteed visit on levels 3 & 6

    // ---------- rare red laser dot (finale level): dances across the floor, chase it for sparkles ----------
    const laser = new T.Group(); laser.visible = false; scene.add(laser);
    const laserDot = mesh(new T.CircleGeometry(.14, 12), new T.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: .9, depthWrite: false }), 0, .05, 0, laser);
    laserDot.rotation.x = -Math.PI / 2;
    const laserHalo = mesh(new T.CircleGeometry(.34, 14), new T.MeshBasicMaterial({ color: 0xff6060, transparent: true, opacity: .3, depthWrite: false }), 0, .04, 0, laser);
    laserHalo.rotation.x = -Math.PI / 2;
    let laserT = index === 7 ? 10 : -1, laserLife = 0, laserGot = false; // one dance on the last level

    // ---------- "z" sleep bubbles for the sunbeam nap (three tiny bars per z, visible only while napping) ----------
    const zbGeo = new T.BoxGeometry(.16, .05, .035);
    const zzz = [];
    for (let i = 0; i < 3; i++) {
      const g = new T.Group();
      const zm = () => new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      mesh(zbGeo, zm(), 0, .09, 0, g);                                   // top bar
      const mid = mesh(zbGeo, zm(), 0, 0, 0, g); mid.rotation.z = .75; mid.scale.x = 1.5; // diagonal
      mesh(zbGeo, zm(), 0, -.09, 0, g);                                  // bottom bar
      g.visible = false; scene.add(g); zzz.push(g);
    }

    // ---------- secret menu surprise: all levels 3-starred → kitten wears a crown on a pile of yarn ----------
    const crown = new T.Group(); crown.visible = false;
    const goldM = std(0xf5c74a, { emissive: 0x8a6510, emissiveIntensity: .3, roughness: .35 });
    mesh(new T.CylinderGeometry(.16, .19, .14, 10), goldM, 0, 0, 0, crown);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      mesh(new T.ConeGeometry(.05, .15, 6), goldM, Math.cos(a) * .15, .13, Math.sin(a) * .15, crown);
    }
    mesh(new T.SphereGeometry(.045, 8, 6), std(0xf27a9a, { roughness: .3 }), 0, .01, .18, crown); // little gem
    if (head) { head.add(crown); crown.position.set(0, .36, 0); crown.scale.setScalar(.9); }
    else { cat.object.add(crown); crown.position.set(0, 1.55, .3); }
    if (partyHat) { // the birthday hat stays hidden until the last ball lands
      if (head) { head.add(partyHat); partyHat.position.set(0, .48, 0); partyHat.rotation.z = .14; }
      else { cat.object.add(partyHat); partyHat.position.set(0, 1.5, .3); }
    }
    const yarnPile = new T.Group(); yarnPile.visible = false; yarnPile.position.set(0, 0, 5); scene.add(yarnPile);
    [[0, .5, 0, 0], [.8, .45, .3, 1], [-.75, .45, -.2, 2], [.25, .45, -.8, 3], [-.3, .45, .75, 4], [0, 1.15, .05, 5]]
      .forEach(([x, y, z, c]) => { const m = makeYarnBall(yarnPile, SOFT[c % SOFT.length]); m.position.set(x, y, z); });
    let crowned = false, wasMenu = false, wiggleT = 0;
    const isCrowned = () => {
      try {
        const s = JSON.parse(localStorage.getItem('pwa-games:yarn-pounce') || '{"stars":[]}').stars || [];
        return levels.length > 0 && levels.every((_, i) => s[i] === 3);
      } catch { return false; }
    };

    // taps: plush cat wink, pompom bat, and — surprise! — the kitten rolls onto its back
    let rollT = -1;
    api.onTap((ray) => {
      const hitPlush = ray.intersectObject(plush, true);
      if (hitPlush.length) { plushWink = .9; api.sfx('pop'); api.burst(plush.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, .5, 0)), [0xffc2cf, 0xffffff], 8); }
      else if (nightFx && ray.intersectObject(nightFx.dog, true).length) {
        nightFx.poke(); api.sfx('pop');
        api.burst(nightFx.dog.position.clone().setY(1.1), [0xfff6e8, 0xd9a066], 10); // ears twitch, dog stirs but stays asleep
      }
      else if (ray.intersectObject(pompom, false).length) batPompom();
      else if (rollT < 0 && !pounce && !won && ray.intersectObject(cat.object, true).length) {
        rollT = 0; cat.happy(1.5); mrrp(); // happy "mrrp!" mid-roll
        api.burst(new T.Vector3(pos.x, .9, pos.z), [0xffc2cf, 0xffffff, 0xa98ad6], 16);
      }
    });
    function batPompom() {
      pomSwing = 1; api.sfx('boing');
      api.burst(pomWorld, [0xf5a8bc, 0xffd23f], 12);
    }

    let perfects = 0, catches = 0, delivered = 0, won = false;

    function catchBall(b, perfect) {
      b.caught = true; b.catchT = 0;
      catches++; if (perfect) perfects++;
      cat.happy(1); api.sfx('pop');
      notes(perfect ? [.8, .9, 1] : [.8]); // catch: one bell · perfect pounce: three rising bells
      api.burst(b.mesh.position, b.color, 20);
      if (perfect) {
        sparkleRing(b.x, b.z);
        slowT = .15;            // slow-motion beat so the perfect feels huge
        faceT = 1.4;            // show the happy face
        b.onHead = 1 + rand() * .4; // the ball perches on the kitten's head for a moment
      }
      // star override: mostly-perfect hunting with ≤1 bump = 3 stars
      if (perfects * 2 >= catches && api.hits <= 1) api.setStars(3);
      hud();
    }

    const PILE = [[.55, .62, .3], [-.55, .62, -.4], [.1, .62, -.65], [-.2, .62, .6],
      [.5, 1.25, -.15], [-.45, 1.25, .2], [0, 1.8, 0], [0, .62, 0]];
    function deliverBall(b) {
      b.delivered = true; delivered++;
      b.slot = PILE[Math.min(delivered - 1, PILE.length - 1)];
      // (pile target is relative to the basket, handled in updateBalls)
      api.burst(b.mesh.position.clone().setY(1), [b.color, 0xffd23f, 0xffffff], 26);
      mrrp(); // happy "mrrp!" on delivery
      notes([.9, .9]); // two quick bells as the yarn tumbles into the basket
      b.reel = 1; // yarn reels in
      hud();
      if (delivered === balls.length && !won) {
        won = true; cat.happy(2); api.win();
        if (level.party) {
          // birthday finale: confetti everywhere, party hat, happy jingle
          if (partyHat) partyHat.visible = true;
          const conf = [0xf27a9a, 0x6aa6e0, 0xf5c74a, 0xa98ad6, 0x5cc2b8];
          api.melody([523, 659, 784, 1047, 1319], .13);
          musicTimers.push(setTimeout(() => api.melody([784, 988, 1175, 1568], .11), 800));
          api.burst(new T.Vector3(BASKETP.x, 2.4, BASKETP.z), conf, 36);
          api.burst(cat.object.position.clone().add(new T.Vector3(0, 2.2, 0)), conf, 36);
          musicTimers.push(setTimeout(() => {
            api.burst(new T.Vector3(0, 3.5, 0), conf, 40);
            api.burst(new T.Vector3(pos.x, 2.5, pos.z), conf, 30);
            cat.happy(1.5);
          }, 500));
        }
      }
    }

    function updateKitten(dt, input) {
      getFwd();
      if (cooldown > 0) cooldown -= dt;
      let moving = Math.hypot(input.x, input.y) > .1;
      if (!pounce && cooldown <= 0 && input.actionPressed && !won) {
        // distance to the closest free ball AT LAUNCH decides PERFECT: press from the golden 2.2–3.8 range
        let d0 = 1e9;
        for (const b of balls) if (!b.caught && !b.delivered) d0 = Math.min(d0, Math.hypot(b.x - pos.x, b.z - pos.z));
        pounce = { phase: 'crouch', t: 0, fx: pos.x, fz: pos.z, d0 };
        vel.x = 0; vel.z = 0;
        cat.wiggle(); cat.setStretch(-1);
      }
      if (pounce) {
        rollT = -1; cat.object.rotation.x = 0; // a pounce cancels any belly-roll
        pounce.t += dt;
        if (pounce.phase === 'crouch') {
          if (pounce.t >= .25) {
            pounce.phase = 'air'; pounce.t = 0;
            const f = getFwd();
            pounce.tx = Math.min(Math.max(pounce.fx + f.x * POUNCE_LEN, -HALF + KIT_R), HOUSE.wing.x1 - KIT_R);
            pounce.tz = Math.min(Math.max(pounce.fz + f.z * POUNCE_LEN, -HALF + KIT_R), HALF - KIT_R);
            // never pounce out of the home: if the landing spot is outside (e.g. over a wing wall),
            // shorten the jump along the same arc until it lands inside
            const lx = pounce.tx, lz = pounce.tz;
            for (let s = 1; s >= 0 && !inHouse(pounce.tx, pounce.tz); s -= .1) {
              pounce.tx = pounce.fx + (lx - pounce.fx) * s;
              pounce.tz = pounce.fz + (lz - pounce.fz) * s;
            }
            if (!inHouse(pounce.tx, pounce.tz)) { pounce.tx = pounce.fx; pounce.tz = pounce.fz; }
            cooldown = .55; api.sfx('whoosh'); cat.setStretch(1);
          }
        } else {
          const k = Math.min(pounce.t / .45, 1);
          pos.x = pounce.fx + (pounce.tx - pounce.fx) * k;
          pos.z = pounce.fz + (pounce.tz - pounce.fz) * k;
          pos.y = Math.sin(k * Math.PI) * 1.15;
          // catch a ball mid-air or on landing; PERFECT if it was a long well-timed pounce
          for (const b of balls) {
            if (b.caught || b.delivered || b.giant) continue; // the giant rainbow ball is bopped, not caught
            if (Math.hypot(b.x - pos.x, b.z - pos.z) < 2.2 && (k > .5 || pos.y < .4)) {
              catchBall(b, pounce.d0 >= 2.2 && pounce.d0 <= 3.8);
            }
          }
          if (Math.hypot(pompom.position.x + tree.position.x - .6 - pos.x, pomWorld.z - pos.z) < 1.4 && pomSwing <= 0) batPompom();
          if (k >= 1) {
            pounce = null; pos.y = 0; cat.setStretch(0);
            resolveCircle(pos, KIT_R, boxes);
            api.burst(new T.Vector3(pos.x, .25, pos.z), 0xfff6e8, 7);
            // level 10: a pounce beside the giant rainbow ball rolls it toward the basket — 3 bops and it's in
            for (const b of balls) {
              if (b.giant && !b.delivered && b.rollT < 0 && Math.hypot(b.x - pos.x, b.z - pos.z) < 3.4) {
                b.nudged++; b.rollT = .9;
                api.sfx('boing'); mrrp(); cat.wiggle();
                api.burst(b.mesh.position.clone(), [b.core.material.color.getHex(), 0xffffff, 0xffd23f], 18 + b.nudged * 6);
                if (b.nudged >= 3) api.melody([784, 988, 1319], .1); // third bop: off it goes!
              }
            }
          }
        }
        moving = true;
      } else {
        // gentle movement: ease velocity toward the joystick target (dt*3 lerp), never snap
        const ease = Math.min(dt * 3, 1);
        const tvx = moving && !won ? input.x * SPEED : 0;
        const tvz = moving && !won ? -input.y * SPEED : 0;
        vel.x += (tvx - vel.x) * ease;
        vel.z += (tvz - vel.z) * ease;
        if (Math.abs(vel.x) < .03) vel.x = 0;
        if (Math.abs(vel.z) < .03) vel.z = 0;
        pos.x += vel.x * dt;
        pos.z += vel.z * dt;
        resolveCircle(pos, KIT_R, boxes);
        clampWorld(KIT_R);
        if (moving && !won) {
          const tYaw = Math.atan2(input.x, -input.y);
          let dy = tYaw - yaw;
          while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
          yaw += Math.max(-TURN, Math.min(TURN, dy * 5)) * dt; // smooth turning, capped at 1.8 rad/s
        }
      }
      moveAmt += ((moving ? 1 : 0) - moveAmt) * Math.min(dt * 8, 1);
      // show the face: turn toward the camera (it sits at +z) when stopping, catching, or winning
      if (faceT > 0) faceT -= dt;
      if (moving || pounce) idleT = 0; else idleT += dt;
      const faceCam = won || faceT > 0 || (!pounce && idleT > .9);
      // soft purr while resting near the camera (custom AudioContext nodes, only after a tap unlocks audio)
      const purrOn = !won && idleT > 1.2 && !pounce && moveAmt < .2;
      if (purrOn !== purrWanted) { purrWanted = purrOn; setPurr(purrOn); }
      if (faceCam) {
        let dy = -yaw;
        while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
        yaw += Math.max(-TURN, Math.min(TURN, dy * 4)) * dt; // also a gentle, rate-limited turn
      }
      cat.object.position.set(pos.x, pos.y, pos.z);
      cat.object.rotation.y = yaw;
      cat.update(dt, moveAmt);
      // belly-roll after a tap: somersault onto the back (paws in the air) and back up
      if (rollT >= 0) {
        if (pounce) { rollT = -1; cat.object.rotation.x = 0; }
        else {
          rollT += dt;
          const k = Math.min(rollT / .9, 1);
          cat.object.rotation.x = Math.sin(k * Math.PI) * Math.PI;
          cat.object.position.y = pos.y + Math.sin(k * Math.PI) * .45;
          if (k >= 1) { rollT = -1; cat.object.rotation.x = 0; cat.happy(.6); }
        }
      }
      // ---------- sunbeam nap: stand still in the warm floor patch for 2 s → curl up, "z" bubbles, stretch awake ----------
      const inBeam = Math.abs(pos.x - room.beam.x) < 2.4 && Math.abs(pos.z - room.beam.z) < 3.2 && pos.y === 0;
      if (napping > 0) {
        napping -= dt;
        if (moving || input.actionPressed) { napping = 0; cat.setStretch(0); cat.object.scale.setScalar(1.6); wakeT = .45; } // any move wakes up
        else if (napping <= 0) {
          cat.setStretch(1); wakeT = .45; api.sfx('boing'); // big stretch when waking
          api.burst(new T.Vector3(pos.x, 1.2, pos.z), [0xfff3c0, 0xffffff], 10);
        }
      } else if (wakeT > 0) {
        wakeT -= dt;
        if (wakeT <= 0) cat.setStretch(0);
      } else if (inBeam && !moving && !pounce && !won && rollT < 0 && idleT > .4) {
        napT += dt;
        if (napT >= 2) { napT = 0; napping = 5; cat.setStretch(-1); cat.object.scale.set(1.6, 1.32, 1.6); } // curled up, squashed cozy
      } else napT = 0;
      zzz.forEach((g, i) => {
        g.visible = napping > 0;
        if (!g.visible) return;
        const k = (api.time * .45 + i / 3) % 1;
        g.position.set(pos.x + .55 + k * .5, 1.5 + k * 1.7, pos.z + .35);
        g.scale.setScalar(.7 + k * .9);
        g.children.forEach(c => { c.material.opacity = .85 * (1 - k); });
      });
      // turn the head toward the nearest ball (or the butterfly) — very cute
      if (head) {
        if (faceCam) {
          head.rotation.y += (0 - head.rotation.y) * Math.min(dt * 6, 1);
          head.rotation.x += (0 - head.rotation.x) * Math.min(dt * 6, 1);
        }
        let lx = null, lz = null, ly = 0, bd2 = 1e9;
        for (const b of balls) {
          if (b.delivered) continue;
          const d = Math.hypot(b.x - pos.x, b.z - pos.z);
          if (d < bd2) { bd2 = d; lx = b.x; lz = b.z; ly = b.mesh.position.y; }
        }
        if (butterflyLife > 0) { lx = butterfly.position.x; lz = butterfly.position.z; ly = butterfly.position.y; }
        if (lx !== null) {
          let a = Math.atan2(lx - pos.x, lz - pos.z) - yaw;
          while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2;
          a = Math.max(-1, Math.min(1, a));
          head.rotation.y += (a - head.rotation.y) * Math.min(dt * 6, 1);
          head.rotation.x += ((ly < .9 ? .22 : 0) - head.rotation.x) * Math.min(dt * 6, 1);
        }
      }
      sampleT -= dt;
      if (sampleT <= 0) { sampleT = .14; hist.push([pos.x, pos.z]); if (hist.length > 62) hist.shift(); }
      // dust puffs behind the paws while running
      puffT -= dt;
      if (moving && pos.y === 0 && moveAmt > .6 && puffT <= 0) {
        puffT = .16;
        const p = puffs.find(p => p.userData.t < 0) || puffs[0];
        p.userData.t = 0; p.visible = true;
        p.position.set(pos.x - Math.sin(yaw) * .8 + (Math.random() - .5) * .3, .15, pos.z - Math.cos(yaw) * .8 + (Math.random() - .5) * .3);
      }
      for (const p of puffs) {
        if (p.userData.t < 0) continue;
        p.userData.t += dt;
        const k = p.userData.t / .5;
        if (k >= 1) { p.userData.t = -1; p.visible = false; continue; }
        p.scale.setScalar(.6 + k * 1.4); p.position.y += dt * .5;
        p.material.opacity = .55 * (1 - k);
      }
    }

    function updateBalls(dt) {
      const spd = level.ballSpeed || 2;
      for (const b of balls) {
        if (b.delivered) {
          // settle into a pile inside the basket, yarn reels in
          const s = b.slot, k = Math.min(dt * 6, 1);
          b.mesh.position.x += (BASKETP.x + s[0] - b.mesh.position.x) * k;
          b.mesh.position.z += (BASKETP.z + s[2] - b.mesh.position.z) * k;
          b.mesh.position.y += (s[1] + (b.giant ? .75 : 0) - b.mesh.position.y) * k;
          if (b.tubes) {
            b.reel -= dt * 2.5;
            for (const t of b.tubes) if (t) t.material.opacity = Math.max(0, b.reel) * t.userData.op;
            if (b.reel <= 0) {
              for (const t of b.tubes) if (t) { scene.remove(t); t.geometry.dispose(); t.material.dispose(); }
              b.tubes = null;
            }
          }
          continue;
        }
        if (b.caught) {
          b.catchT += dt;
          // PERFECT: the ball perches on the kitten's head for a moment, then hops off
          if (b.onHead > 0) {
            b.onHead -= dt;
            b.spin += dt * 8;
            const f = getFwd();
            b.mesh.position.set(pos.x + f.x * .45, 1.92 + Math.sin(b.spin * 2) * .03, pos.z + f.z * .45);
            b.mesh.rotation.y += dt * 6; b.mesh.rotation.z += dt * 3;
            if (b.onHead <= 0) { b.pop = 1; b.vy = 0; b.y = 1.92; }
            continue;
          }
          if (b.pop > 0) { // hopping back down to the floor
            b.vy -= dt * 12; b.y += b.vy * dt; b.spin += dt * 14;
            b.mesh.rotation.x += dt * 10;
            if (b.y <= BALL_R) { b.y = BALL_R; b.pop = 0; b.vy = 0; api.sfx('boing'); api.burst(new T.Vector3(b.x, .3, b.z), 0xffd23f, 8); }
            b.mesh.position.set(pos.x, b.y, pos.z);
            continue;
          }
          const f = getFwd();
          const bx = pos.x - f.x * 1.6, bz = pos.z - f.z * 1.6;
          b.mesh.position.set(bx, BALL_R + .15 + Math.sin(api.time * 3) * .07, bz);
          b.mesh.rotation.x += dt * 5; b.mesh.rotation.z += dt * 2;
          // delivery: drop it into the basket when close to the rim
          if (Math.hypot(pos.x - BASKETP.x, pos.z - BASKETP.z) < 2.7) { deliverBall(b); continue; }
          continue;
        }
        // the giant rainbow ball: bopped by pounces, rolls toward the basket, needs 3 of them
        if (b.giant) {
          b.core.material.color.setHSL((api.time * .12) % 1, .75, .6); // slow rainbow shimmer
          if (b.rollT >= 0) {
            b.rollT -= dt;
            b.spin += dt * 7;
            b.x += (BASKETP.x - b.x) * Math.min(dt * 1.5, 1);
            b.z += (BASKETP.z - b.z) * Math.min(dt * 1.5, 1);
            b.mesh.position.set(b.x, b.bR + Math.abs(Math.sin(b.spin * 2)) * .15, b.z);
            b.mesh.rotation.x += dt * 5; b.mesh.rotation.z -= dt * 4;
            if (b.rollT <= 0) { b.rollT = -1; if (b.nudged >= 3) deliverBall(b); }
          } else {
            b.mesh.position.set(b.x, b.bR + Math.sin(api.time * 2 + b.spin) * .02, b.z);
            b.mesh.rotation.y += dt * .5;
          }
          continue;
        }
        // hidden balls nap under the sofa and peek out when you come close
        if (b.hidden) {
          const sx = Math.min(Math.max(pos.x, underSofa.x0), underSofa.x1);
          const near = Math.hypot(b.x - sx, b.z - pos.z) < 3.6 || Math.hypot(b.x - pos.x, b.z - pos.z) < 4;
          if (!near) { b.mesh.position.y += (BALL_R * .72 - b.mesh.position.y) * dt * 4; continue; }
          b.hidden = false; b.z += 2.6; b.x += (rand() - .5) * 2; // dart out from under
          b.mesh.position.y = BALL_R;
          api.sfx('boing');
        }
        // flee from the kitten, some zig-zag (tangled balls — see the bot watchdog — stay put)
        const dx = b.x - pos.x, dz = b.z - pos.z, d = Math.hypot(dx, dz) || 1;
        if (d < 4.5 && !won && !b.trapped) {
          const z = level.zig ? Math.sin(api.time * 3 + b.spin) * 1.2 : 0;
          let tx = dx / d * spd - dz / d * z, tz = dz / d * spd + dx / d * z;
          // zig-zag keeps its shape but never exceeds the flee speed (otherwise a zig ball could
          // outrun the kitten forever and the chase would never end)
          const tm = Math.hypot(tx, tz) || 1;
          tx = tx / tm * spd; tz = tz / tm * spd;
          b.vx += (tx - b.vx) * Math.min(dt * 5, 1);
          b.vz += (tz - b.vz) * Math.min(dt * 5, 1);
        } else { b.vx *= 1 - Math.min(dt * 4, 1); b.vz *= 1 - Math.min(dt * 4, 1); }
        // perfect-pounce pop: spin in the air
        if (b.pop > 0) {
          b.vy -= dt * 12; b.y += b.vy * dt; b.spin += dt * 14;
          if (b.y <= BALL_R) { b.y = BALL_R; b.pop = 0; b.vy = 0; api.burst(new T.Vector3(b.x, .3, b.z), 0xffd23f, 8); }
        }
        const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
        if (hitsBox(nx, b.z, BALL_R, boxes) || !inHouse(nx, b.z)) b.vx *= -1; else b.x = nx;
        if (hitsBox(b.x, nz, BALL_R, boxes) || !inHouse(b.x, nz)) b.vz *= -1; else b.z = nz;
        // never let a ball end up inside furniture (e.g. the tree/wall slot): push it out the nearest side
        for (const bx of boxes) {
          if (!hitsBox(b.x, b.z, BALL_R, bx)) continue;
          const pl = b.x - (bx.x0 - BALL_R), pr = (bx.x1 + BALL_R) - b.x;
          const pt = b.z - (bx.z0 - BALL_R), pb = (bx.z1 + BALL_R) - b.z;
          const m = Math.min(pl, pr, pt, pb);
          if (m === pl) { b.x = bx.x0 - BALL_R; b.vx = -Math.abs(b.vx); }
          else if (m === pr) { b.x = bx.x1 + BALL_R; b.vx = Math.abs(b.vx); }
          else if (m === pt) { b.z = bx.z0 - BALL_R; b.vz = -Math.abs(b.vz); }
          else { b.z = bx.z1 + BALL_R; b.vz = Math.abs(b.vz); }
        }
        const sp = Math.hypot(b.vx, b.vz);
        b.spin += sp * dt / BALL_R;
        // rolling wobble: a little hop + tilt that grows with speed
        const wob = Math.min(sp / 2.5, 1);
        b.mesh.position.set(b.x, b.y + Math.sin(b.spin * 3) * .02 + Math.abs(Math.sin(b.spin * 2.2)) * .06 * wob, b.z);
        b.mesh.rotation.x += b.vz * dt / BALL_R;
        b.mesh.rotation.z -= b.vx * dt / BALL_R + Math.sin(api.time * 9 + b.spin) * .004 * wob;
        // gentle contact catch
        if (Math.hypot(dx, dz) < KIT_R + BALL_R + .25 && b.pop <= 0) catchBall(b, false);
      }
    }

    // ---------- yarn trails: soft tubes along the kitten's path, oldest parts fade out ----------
    let tubeT = 0;
    const TRAIL_SEGS = [[0, 34, 1], [28, 58, .25]]; // [from, to, opacity] — newest opaque, oldest fades out
    function updateTrails(dt) {
      tubeT -= dt;
      if (tubeT > 0) return;
      tubeT = .12;
      for (const b of balls) {
        if (!b.caught || b.delivered) continue;
        // up to 60 points: the ball first, then the kitten's sampled path (newest first)
        const pts = [b.mesh.position.clone()];
        for (let i = hist.length - 1; i >= 0 && pts.length < 60; i--)
          pts.push(new T.Vector3(hist[i][0], .08, hist[i][1]));
        const soft = new T.Color(b.color).lerp(new T.Color(0xffffff), .18);
        b.tubes = b.tubes || [null, null];
        for (let s = 0; s < 2; s++) {
          const sub = pts.slice(TRAIL_SEGS[s][0], TRAIL_SEGS[s][1] + 1);
          if (sub.length < 3) { if (b.tubes[s]) b.tubes[s].visible = false; continue; }
          const curve = new T.CatmullRomCurve3(sub); // smooth natural curve through the path
          const geo = new T.TubeGeometry(curve, Math.min(sub.length * 3, 42), .06, 6, false);
          if (!b.tubes[s]) {
            b.tubes[s] = new T.Mesh(geo, std(soft.clone(), { roughness: .9, transparent: true }));
            b.tubes[s].userData.op = TRAIL_SEGS[s][2];
            b.tubes[s].material.opacity = TRAIL_SEGS[s][2];
            scene.add(b.tubes[s]);
          } else {
            b.tubes[s].geometry.dispose(); b.tubes[s].geometry = geo;
            b.tubes[s].material.color.copy(soft); b.tubes[s].visible = true;
          }
        }
        // yarn wraps around a chair leg when the trail passes one
        let leg = null;
        for (const lp of legPts)
          if (pts.some(p => Math.hypot(p.x - lp.x, p.z - lp.z) < .8)) { leg = lp; break; }
        if (leg) {
          if (!b.wrap) { b.wrap = mesh(new T.TorusGeometry(.19, .055, 6, 14), std(soft, { roughness: .9 })); b.wrap.rotation.x = Math.PI / 2; }
          b.wrap.position.set(leg.x, .38, leg.z); b.wrap.visible = true;
        } else if (b.wrap) b.wrap.visible = false;
      }
    }

    function updateExtras(dt) {
      // pompom swing
      if (pomSwing > 0) { pomSwing -= dt * .7; pomPivot.rotation.z = Math.sin(pomSwing * 18) * pomSwing * .6; }
      else pomPivot.rotation.z = Math.sin(api.time * .8) * .06;
      // plush wink
      if (plushWink > 0) { plushWink -= dt; plushEyes.forEach(e => e.scale.y = 3.5); }
      else plushEyes.forEach(e => e.scale.y = 1);
      // sparkle rings
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i]; s.userData.t += dt;
        const k = s.userData.t / .6;
        if (k >= 1) { scene.remove(s); s.geometry.dispose(); s.material.dispose(); sparkles.splice(i, 1); continue; }
        s.scale.setScalar(1 + k * 2.5); s.material.opacity = .95 * (1 - k);
      }
      // butterfly visits now and then; the kitten watches it
      decor.update(dt, api.time, balls);
      if (nightFx) nightFx.update(dt, api.time);
      if (partyFx) partyFx.update(dt, api.time);
      if (fireflies) { // firefly halos pulse softly under each ball
        balls.forEach((b, i) => {
          if (b.delivered) { _fm.makeScale(0, 0, 0); fireflies.setMatrixAt(i, _fm); return; }
          const s = 1 + Math.sin(api.time * 2.6 + i * 1.7) * .25;
          _fm.compose(new T.Vector3(b.mesh.position.x, .05, b.mesh.position.z), _fq, new T.Vector3(s, s, s));
          fireflies.setMatrixAt(i, _fm);
        });
        fireflies.instanceMatrix.needsUpdate = true;
      }
      butterflyT -= dt;
      if (butterflyT <= 0 && butterflyLife <= 0) { butterflyLife = 8; butterfly.visible = true; api.melody([880, 1175], .1); } // one gentle chime as it arrives
      // laser dot: dances in on the finale level, chased for a sparkle
      if (laserT > 0) { laserT -= dt; if (laserT <= 0) { laserLife = 12; laser.visible = true; api.sfx('tap'); } }
      if (laserLife > 0) {
        laserLife -= dt;
        laser.position.set(Math.sin(api.time * 1.2) * 6, 0, -2 + Math.sin(api.time * 1.9 + 1.3) * 5);
        laserHalo.scale.setScalar(1 + Math.sin(api.time * 9) * .25);
        if (!laserGot && Math.hypot(laser.position.x - pos.x, laser.position.z - pos.z) < 1.3) {
          laserGot = true; laserLife = 0; laser.visible = false;
          api.burst(new T.Vector3(laser.position.x, .4, laser.position.z), [0xffd23f, 0xff6060, 0xffffff], 24);
          api.sfx('star'); api.melody([784, 988, 1319], .09); cat.happy(1.5);
        } else if (laserLife <= 0) laser.visible = false;
      }
      if (butterflyLife > 0) {
        butterflyLife -= dt;
        const k = 1 - butterflyLife / 8;
        butterfly.position.set(-5 + k * 14, 2.4 + Math.sin(api.time * 2.2) * .5, -HALF + 1 + Math.sin(k * 6) * 3 + k * 6);
        butterfly.rotation.y = Math.atan2(Math.cos(k * 6) * 14, Math.cos(api.time * 2.2) * 2);
        wings[0].rotation.y = Math.sin(api.time * 18) * .9;
        wings[1].rotation.y = -Math.sin(api.time * 18) * .9;
        if (butterflyLife <= 0) butterfly.visible = false;
        else if (!pounce && moveAmt < .1 && !won && faceT <= 0) {
          const tYaw = Math.atan2(butterfly.position.x - pos.x, butterfly.position.z - pos.z);
          let dy = tYaw - yaw;
          while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
          yaw += Math.max(-TURN, Math.min(TURN, dy * 2)) * dt; // gentle, rate-limited turn toward it
        }
      }
      // basket goal hint: glowing ring + bouncing paw sign when carrying yarn
      const carrying = balls.some(b => b.caught && !b.delivered);
      pawSign.visible = basketGlow.visible = carrying;
      if (carrying) {
        pawSign.position.y = 2.2 + Math.sin(api.time * 3.2) * .22;
        pawSign.rotation.y = Math.sin(api.time * 1.6) * .35;
        basketGlow.scale.setScalar(1 + Math.sin(api.time * 4) * .08);
      }
      // big friendly arrow: kitten → nearest ball, or → basket while carrying
      let goal = null;
      if (carrying) goal = { x: BASKETP.x, z: BASKETP.z };
      else {
        let bd = 1e9;
        for (const b of balls) {
          if (b.caught || b.delivered) continue;
          const d = Math.hypot(b.x - pos.x, b.z - pos.z);
          if (d < bd) { bd = d; goal = b; }
        }
      }
      guide.visible = !!goal && !won;
      if (goal) {
        const dx = goal.x - pos.x, dz = goal.z - pos.z, d = Math.hypot(dx, dz) || 1;
        guide.position.set(pos.x + dx / d * 1.9, 1.3 + Math.sin(api.time * 3) * .15, pos.z + dz / d * 1.9);
        guide.rotation.y = Math.atan2(dx, dz);
        guide.scale.setScalar(1 + Math.sin(api.time * 5) * .07);
      }
    }

    // ---------- camera: follow a point a little ahead of the kitten, toward its current goal ----------
    // The kitten stays near screen center (never off-screen); the goal drifts into view as you approach.
    const _focus = new T.Object3D(), camOffset = new T.Vector3(0, 6.5, 9);
    function currentGoal() {
      if (won) return null;
      for (const b of balls) if (b.caught && !b.delivered) return { x: BASKETP.x, z: BASKETP.z };
      let bd = 1e9, gb = null;
      for (const b of balls) {
        if (b.caught || b.delivered) continue;
        const d = Math.hypot(b.x - pos.x, b.z - pos.z);
        if (d < bd) { bd = d; gb = b; }
      }
      return gb ? { x: gb.x, z: gb.z } : null;
    }
    function frameShot() {
      const g = currentGoal();
      let lx = 0, lz = 0;
      if (g) { lx = (g.x - pos.x) * .3; lz = (g.z - pos.z) * .3; const l = Math.hypot(lx, lz); if (l > 2.5) { lx *= 2.5 / l; lz *= 2.5 / l; } }
      _focus.position.set(pos.x + lx, 0, pos.z + lz);
      api.follow(_focus, camOffset, .07);
    }

    let botTarget = null, wp = null, wpUntil = 0, chkX = 0, chkZ = 0, chkT = 0;
    // progress watchdog: a ball the bot can't seem to reach gets skipped for a while (never deadlock)
    let lastTarget = null, progD = 1e9, progT = 0, skipBall = null, skipUntil = 0;
    window.__yarn = { balls, get pos() { return pos; }, get carrying() { return balls.filter(b => b.caught && !b.delivered).length; }, get delivered() { return delivered; }, get perfects() { return perfects; }, get catches() { return catches; }, get dbg() { const cb = balls.find(b => b.caught && !b.delivered); return { botTarget: botTarget ? [botTarget.x | 0, botTarget.z | 0] : null, wp, cb: cb ? [+cb.x.toFixed(1), +cb.z.toFixed(1)] : null, dbasket: cb ? +Math.hypot(pos.x - BASKETP.x, pos.z - BASKETP.z).toFixed(1) : null }; } };
    return {
      update(dt, input) {
        // music starts on the first tap in a level (api.audio is null before that)
        if (!music && api.audio) music = startMusic(api.audio, { mood: 'cozy' });
        if (slowT > 0) { slowT -= dt; dt *= .3; } // slow-motion beat after a PERFECT pounce
        window.__yarn.lastInput = { x: +input.x.toFixed(2), y: +input.y.toFixed(2), a: input.action };
        window.__yarn.trace = window.__yarn.trace || [];
        window.__yarn.trace.push([+api.time.toFixed(2), +pos.x.toFixed(2), +pos.z.toFixed(2), +input.x.toFixed(2), +input.y.toFixed(2), pounce ? pounce.phase : '-', wp ? +wp.x.toFixed(1) : null, wp ? +wp.z.toFixed(1) : null]);
        if (window.__yarn.trace.length > 400) window.__yarn.trace.shift();
        updateKitten(dt, input);
        updateBalls(dt);
        updateTrails(dt);
        updateExtras(dt);
        // menu backdrop: if every level is 3-starred, the kitten poses with a crown on a pile of yarn
        const menuMode = !api.playing;
        if (menuMode !== wasMenu) { wasMenu = menuMode; if (menuMode) crowned = isCrowned(); }
        crown.visible = yarnPile.visible = crowned && menuMode;
        if (crowned && menuMode) {
          cat.object.position.set(0, 1.55, 5);
          cat.object.rotation.set(0, .3 + Math.sin(api.time * .6) * .35, 0);
          wiggleT -= dt;
          if (wiggleT <= 0) { wiggleT = 2.5; cat.wiggle(); cat.happy(1); }
        }
        frameShot(); // chase camera: kitten + current goal kept inside the safe screen area
      },
      autoplay() {
        // stuck watch: if we barely moved in the last second, jump to a random clear waypoint
        if (api.time - chkT > 1) {
          if (Math.hypot(pos.x - chkX, pos.z - chkZ) < .6 && api.time >= wpUntil) {
            for (let i = 0; i < 12; i++) {
              const a = (chkT * 2.3999 + i * 1.7) % (Math.PI * 2); // deterministic golden-angle sweep
              const px = pos.x + Math.sin(a) * 3, pz = pos.z - Math.cos(a) * 3;
              if (inHouse(px, pz) && !boxes.some(bb => hitsBox(px, pz, 1, bb))) {
                wp = { x: px, z: pz }; break;
              }
            }
          }
          chkX = pos.x; chkZ = pos.z; chkT = api.time;
        }
        if (won) return { x: 0, y: 0, action: false };
        // carrying yarn? deliver it to the basket
        const carrying = balls.find(b => b.caught && !b.delivered);
        if (carrying) {
          const dx = BASKETP.x - pos.x, dz = BASKETP.z - pos.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 2.6) return { x: 0, y: 0, action: false }; // stand at the rim, drop it in
          return steer(dx / d, dz / d, BASKETP.x, BASKETP.z);
        }
        // pick the nearest free ball (hysteresis keeps the same target)
        let best = null, bs = 1e9;
        for (const b of balls) {
          if (b.caught || b.delivered) continue;
          if (skipBall === b && api.time < skipUntil) continue;
          const d = Math.hypot(b.x - pos.x, b.z - pos.z);
          const s = d - (b === botTarget ? 4 : 0);
          if (s < bs) { bs = s; best = b; }
        }
        if (!best) { skipBall = null; return { x: 0, y: 0, action: false }; }
        // watchdog: no real progress toward the target for 6 s → skip it for 8 s and try another
        if (best !== lastTarget) { lastTarget = best; progD = 1e9; progT = api.time; }
        const curD = Math.hypot(best.x - pos.x, best.z - pos.z);
        if (curD < progD - .3) { progD = curD; progT = api.time; }
        else if (api.time - progT > 6) {
          skipBall = best; skipUntil = api.time + 8; progD = 1e9; progT = api.time;
          // escalation: a ball that keeps blocking progress gets "tangled" after 3 skips —
          // it stops fleeing and stays put, so the level can always be finished
          best.skips = (best.skips || 0) + 1;
          if (best.skips >= 3) best.trapped = true;
        }
        botTarget = best;
        // hidden balls nap under the sofa: approach the sofa front to make them peek out
        if (best.hidden) return steer(best.x - pos.x, underSofa.frontZ - pos.z, best.x, underSofa.frontZ, best);
        const bd = Math.hypot(best.x - pos.x, best.z - pos.z);
        // close enough: just chase straight in — the contact catch is generous
        if (bd < 2.6) {
          const f = getFwd();
          const aligned = f.x * (best.x - pos.x) / bd + f.z * (best.z - pos.z) / bd > .65;
          // the giant rainbow ball has no contact catch — pounce it from ANY distance to bop it;
          // close + aligned also pounces (a pounce reaches 3.2 ahead, catching balls in tight pockets)
          const action = !pounce && cooldown <= 0 && aligned && (best.giant || bd > 1.3);
          return { x: (best.x - pos.x) / bd, y: -(best.z - pos.z) / bd, action };
        }
        return steer(best.x - pos.x, best.z - pos.z, best.x, best.z, best);
      },
    };

    // is the straight segment clear of furniture (with a little margin)?
    function pathClear(x0, z0, x1, z1) {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.ceil(L / .6));
      for (let i = 1; i <= n; i++) {
        const px = x0 + (x1 - x0) * i / n, pz = z0 + (z1 - z0) * i / n;
        if (!inHouse(px, pz)) return false;
        for (const b of boxes) if (hitsBox(px, pz, .72, b)) return false;
      }
      return true;
    }
    // waypoint navigation: when the direct path is blocked, hop corner-to-corner around the blocker.
    // On arrival at a corner we must pick the NEXT corner at least minLeg away — no tie-flip oscillation.
    function pickCorner(dx, dz, tx, tz, minLeg) {
      const d = Math.hypot(tx - pos.x, tz - pos.z);
      let blocker = null;
      for (let i = 1; i <= Math.ceil(d / .5) && !blocker; i++) {
        const px = pos.x + dx * i * .5, pz = pos.z + dz * i * .5;
        for (const b of boxes) if (hitsBox(px, pz, .72, b)) { blocker = b; break; }
      }
      if (!blocker) return null;
      const corners = (off, leg) => {
        let best2 = null, bs2 = 1e9;
        for (const [cx, cz] of [[blocker.x0 - off, blocker.z0 - off], [blocker.x1 + off, blocker.z0 - off],
          [blocker.x0 - off, blocker.z1 + off], [blocker.x1 + off, blocker.z1 + off]]) {
          if (!inHouse(cx, cz)) continue;
          const legA = Math.hypot(cx - pos.x, cz - pos.z);
          if (legA < leg) continue;
          if (!pathClear(pos.x, pos.z, cx, cz)) continue;
          const back = Math.max(0, .25 - ((cx - pos.x) * dx + (cz - pos.z) * dz) / (legA || 1)) * 10;
          const sc = legA + Math.hypot(tx - cx, tz - cz) + back;
          if (sc < bs2) { bs2 = sc; best2 = { x: cx, z: cz }; }
        }
        return best2;
      };
      // first pass: roomy corners; second pass: hug the blocker (tight pockets between furniture and walls)
      return corners(1.2, minLeg) || corners(1.0, Math.min(minLeg, .8));
    }
    function steer(dx, dz, tx, tz, target = null) {
      const realD = Math.hypot(tx - pos.x, tz - pos.z) || 1;
      // multi-room home (task 013): when the goal is in another room, head for the connecting doorway first
      const rf = roomOf(pos.x), rt = roomOf(tx);
      if (rf !== rt) {
        const door = DOORS[rf < rt ? rf : rf - 1];
        tx = door.x + Math.sign(rt - rf) * 1.6; tz = door.z;
      }
      dx = tx - pos.x; dz = tz - pos.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      const clear = pathClear(pos.x, pos.z, tx, tz);
      if (wp && clear) { wp = null; wpUntil = 0; }
      if (!wp && !clear) { wp = pickCorner(dx, dz, tx, tz, 1.2); wpUntil = api.time + 1.6; }
      else if (wp && !clear && Math.hypot(wp.x - pos.x, wp.z - pos.z) < 1.5 && api.time >= wpUntil) {
        const c = pickCorner(dx, dz, tx, tz, 1.5);
        if (c) { wp = c; wpUntil = api.time + 1.6; }
        else { wp = null; } // no better corner: chase directly — physics slides us around the blocker
      }
      let gx = tx, gz = tz;
      if (wp) { gx = wp.x; gz = wp.z; }
      let mx = gx - pos.x, mz = gz - pos.z;
      const ml = Math.hypot(mx, mz) || 1;
      mx /= ml; mz /= ml;
      const f = getFwd();
      const facing = f.x * mx + f.z * mz;
      // pounce from ~3 units away (perfect range) when lined up; else keep chasing for the contact catch
      const action = target && realD > 2.35 && realD < 3.7 && facing > .7 && !pounce && cooldown <= 0;
      return { x: mx, y: -mz, action };
    }
  },
});