// Shared base for every game: levels, stars, saving, HUD, touch/keyboard input, sound, PWA.
// Games only call startGame({...}). See AGENTS.md for the contract.
import * as THREE from './vendor/three.module.js';
export { THREE };

const el = (tag, cls, parent = document.body, html = '') => {
  const e = document.createElement(tag);
  e.className = cls; e.innerHTML = html; parent.appendChild(e); return e;
};

// ---------- sound (synthesized, no files) ----------
let ac;
const TONES = {
  tap: [660, .06, 'sine'], pop: [700, .12, 'triangle', 1400], hit: [220, .3, 'sawtooth', 80],
  pick: [740, .1, 'square', 1100], star: [988, .15, 'triangle', 1480], whoosh: [300, .25, 'sine', 900],
  boing: [200, .3, 'sine', 600], splash: [900, .3, 'triangle', 200],
};
// iPad/iPhone audio: start the AudioContext inside a real user gesture, ask Safari for a 'playback' session, and play a
// silent <audio> loop once. Without the last two, iOS mutes Web Audio whenever the device is in silent mode.
const SILENT_WAV = 'data:audio/wav;base64,UklGRvQHAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YdAHAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
let silentEl = null;
function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  ac ??= new AudioContext();
  if (ac.state !== 'running') ac.resume();
  if (!silentEl) {
    silentEl = new Audio(SILENT_WAV); silentEl.loop = true; silentEl.setAttribute('playsinline', '');
    silentEl.play().catch(() => { silentEl = null; });   // retry on the next gesture if Safari refused
    const b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, 22050); b.connect(ac.destination); b.start(0);
  }
}
for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, unlockAudio, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && ac && ac.state !== 'running') ac.resume(); });
function tone(f, d, type = 'sine', f2 = f, delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
export function sfx(name) { const s = TONES[name] || TONES.tap; tone(...s); }
export function melody(notes, step = .12, type = 'triangle') { notes.forEach((f, i) => tone(f, step * 1.5, type, f, i * step)); }

// ---------- stars ----------
// 3 stars: no hits OR finished within par time. 2: few hits OR within double par. 1: finished.
export function starsFor(time, hits, par) {
  if (hits === 0 || time <= par) return 3;
  if (hits <= 3 || time <= par * 2) return 2;
  return 1;
}

// ---------- input ----------
const input = { x: 0, y: 0, action: false, actionPressed: false };
const IDLE = Object.freeze({ x: 0, y: 0, action: false, actionPressed: false });
const keys = new Set();
addEventListener('keydown', e => { keys.add(e.code); unlockAudio(); });
addEventListener('keyup', e => keys.delete(e.code));
let stick = null, actionTouch = false, actionWas = false;
let bot = null; // set by tests: a function returning {x, y, action}
function readInput() {
  if (bot) { const b = bot() || {}; Object.assign(input, { x: b.x || 0, y: b.y || 0, action: !!b.action, actionPressed: !!b.action && !actionWas }); actionWas = !!b.action; return; }
  let x = 0, y = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) y += 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) y -= 1;
  if (stick) { x = stick.x; y = stick.y; }
  const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
  const action = actionTouch || keys.has('Space') || keys.has('Enter');
  Object.assign(input, { x, y, action, actionPressed: action && !actionWas });
  actionWas = action;
}

// ---------- PWA: offline + auto update + fullscreen ----------
let updateReady = false;
if ('serviceWorker' in navigator && location.hostname !== 'localhost' && !navigator.webdriver) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update());
    setInterval(() => reg.update(), 30 * 60e3);
  });
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) updateReady = true; had = true; });
}
const fsEl = document.documentElement;
const canFullscreen = !!(fsEl.requestFullscreen || fsEl.webkitRequestFullscreen) && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
const toggleFullscreen = () => {
  if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen).call(fsEl);
};

// ---------- main ----------
const SEG = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter() : null;
function compactHud(text) {
  if (!SEG || text.includes('<')) return text;            // leave real HTML alone
  const g = [...SEG.segment(text)].map(x => x.segment), out = [];
  for (let i = 0; i < g.length;) {
    let j = i; while (j < g.length && g[j] === g[i]) j++;
    out.push(j - i > 4 && g[i].trim() ? g[i] + '×' + (j - i) : g.slice(i, j).join('')); i = j;
  }
  return out.join('');
}
export function startGame(cfg) {
  const { id, title, icon = '⭐', action = null, joystick = true, levels, build } = cfg;
  const tapHandlers = [];
  const saveKey = 'pwa-games:' + id;
  const save = JSON.parse(localStorage.getItem(saveKey) || '{"stars":[]}');
  const persist = () => localStorage.setItem(saveKey, JSON.stringify(save));

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!navigator.webdriver });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps candy colors, softens harsh highlights
  renderer.toneMappingExposure = 1.05;
  document.body.appendChild(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(55, 1, .1, 1000);
  let scene = new THREE.Scene();
  // Portrait (iPad held upright): widen the vertical FOV so the horizontal view matches a 4:3 landscape screen.
  const BASE_FOV = 55, BASE_ASPECT = 4 / 3;
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect >= BASE_ASPECT ? BASE_FOV
      : Math.min(90, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * BASE_ASPECT / camera.aspect)));
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  // touch joystick (left/anywhere) + action button (right)
  const knobBase = el('div', 'stick hidden'), knob = el('div', 'knob', knobBase);
  const actBtn = action ? el('button', 'action hidden', document.body, action) : null;
  if (actBtn) {
    actBtn.addEventListener('pointerdown', e => { e.preventDefault(); unlockAudio(); actionTouch = true; actBtn.classList.add('down'); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) actBtn.addEventListener(ev, () => { actionTouch = false; actBtn.classList.remove('down'); });
  }
  let stickId = null, ox = 0, oy = 0;
  renderer.domElement.addEventListener('pointerdown', e => {
    unlockAudio(); if (screen !== 'play') return;
    if (tapHandlers.length) {
      const ndc = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1);
      const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
      tapHandlers.forEach(fn => fn(ray, e));
    }
    if (!joystick || stickId !== null) return;
    stickId = e.pointerId; ox = e.clientX; oy = e.clientY; stick = { x: 0, y: 0 };
    knobBase.style.left = ox + 'px'; knobBase.style.top = oy + 'px'; knobBase.classList.remove('hidden');
  });
  addEventListener('pointermove', e => {
    if (e.pointerId !== stickId) return;
    let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy), m = 60;
    if (l > m) { dx *= m / l; dy *= m / l; }
    stick = { x: dx / m, y: -dy / m }; knob.style.transform = `translate(${dx}px,${dy}px)`;
  });
  const endStick = e => { if (e.pointerId !== stickId) return; stickId = null; stick = null; knobBase.classList.add('hidden'); knob.style.transform = ''; };
  addEventListener('pointerup', endStick); addEventListener('pointercancel', endStick);

  // UI
  const hud = el('div', 'hud hidden');
  el('button', 'btn small', hud, '🏠').onclick = () => showMenu();
  const hudStars = el('div', 'hud-stars', hud);
  const hudExtra = el('div', 'hud-extra', hud);
  const ui = el('div', 'game-ui hidden'); // games put their own DOM controls here; visible only while playing
  const menu = el('div', 'screen');
  const result = el('div', 'screen hidden');
  if (canFullscreen) el('button', 'btn small fs', document.body, '⛶').onclick = toggleFullscreen;

  let starsOverride = null, screen = 'menu', levelIndex = 0, game = null, time = 0, hits = 0, grace = 0, shake = 0, won = false;
  const particles = [];

  const api = {
    THREE, camera, renderer, sfx, melody, input,
    get scene() { return scene; },
    ui, // container for game DOM (trays, buttons): shown only during play, emptied on every level load
    get playing() { return screen === 'play'; },
    get time() { return time; },
    get hits() { return hits; },
    // Register a bump. Never kills. Returns false during the 1s grace period.
    hit() { if (grace > 0 || screen !== 'play') return false; hits++; grace = 1; shake = .4; sfx('hit'); navigator.vibrate?.(80); return true; },
    win() { if (screen === 'play' && !won) { won = true; setTimeout(showResult, 600); melody([523, 659, 784, 1047]); } },
    // Colorful particle burst at a Vector3 — use for every fun moment.
    burst(pos, color = 0xffcc00, count = 24) {
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(.15, .15, .15), new THREE.MeshBasicMaterial({ color: Array.isArray(color) ? color[i % color.length] : color }));
        m.position.copy(pos);
        m.userData.v = new THREE.Vector3((Math.random() - .5) * 6, Math.random() * 6 + 2, (Math.random() - .5) * 6);
        m.userData.life = 1; scene.add(m); particles.push(m);
      }
    },
    // Tap/click on the 3D view during play: fn(raycaster, event). Use with joystick:false for tap-only games.
    onTap(fn) { tapHandlers.push(fn); },
    // Raw WebAudio context for custom music (null until the first user tap/key).
    get audio() { return ac || null; },
    // Games with their own rating (e.g. sparkles collected) set 1–3 here; replaces the time/hits rule.
    setStars(n) { starsOverride = Math.max(1, Math.min(3, Math.round(n))); },
    // Icons/emoji shown in the top bar, e.g. api.setHud('🔥🔥🔥'). Cheap to call every frame.
    // Runs of more than 4 identical icons are shown compactly ("🧶×12") so the bar never overflows on an iPad.
    setHud(html) { if (hudExtra._h !== html) { hudExtra._h = html; hudExtra.innerHTML = compactHud(html); } },
    // Smooth third-person camera. Call every frame from update().
    follow(target, offset = new THREE.Vector3(0, 8, 10), lerp = .08) {
      camera.position.lerp(target.position.clone().add(offset), lerp);
      camera.lookAt(target.position);
    },
  };

  // Soft vertical gradient sky, derived automatically from scene.background (games just set a Color).
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = smoothstep(-.15, .7, vP.y); gl_FragColor = vec4(mix(bottom, top, h), 1.); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), skyMat);
  sky.renderOrder = -1; sky.frustumCulled = false;
  let skyFrom = null;
  function syncSky() {
    const bg = scene.background;
    if (!bg || !bg.isColor) { sky.visible = false; return; }
    sky.visible = true; sky.position.copy(camera.position);
    if (skyFrom && skyFrom.equals(bg)) return;
    skyFrom = bg.clone();
    const hsl = {}; bg.getHSL(hsl);
    skyMat.uniforms.top.value.setHSL(hsl.h, Math.min(1, hsl.s * 1.1), Math.max(0, hsl.l * .8));
    skyMat.uniforms.bottom.value.setHSL(hsl.h, hsl.s * .7, Math.min(.97, hsl.l + (1 - hsl.l) * .55));
    if (scene.fog?.isFog && scene.fog.auto) scene.fog.color.copy(skyMat.uniforms.bottom.value);
  }

  function clearScene() {
    scene.remove(sky);
    // Only geometries are freed: games reuse module-level materials, and disposing them forces a shader
    // recompile on every level (a visible hitch on iPad). three.js shares compiled programs across materials.
    scene.traverse(o => { if (o !== sky) o.geometry?.dispose(); });
    scene = new THREE.Scene(); particles.length = 0;
    scene.background = new THREE.Color(0x9fd8ff); skyFrom = null; scene.add(sky);
    scene.fog = new THREE.Fog(0xdff3ff, 70, 220); scene.fog.auto = true; // depth haze; games may replace/remove
    scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(20, 40, 15); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40 });
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);
  }

  function loadLevel(i) {
    api.setHud(''); ui.innerHTML = ''; starsOverride = null; tapHandlers.length = 0; levelIndex = i; time = 0; hits = 0; grace = 0; won = false;
    clearScene();
    camera.position.set(0, 10, 12); camera.lookAt(0, 0, 0);
    game = build(api, levels[i], i) || {};
    screen = 'play';
    menu.classList.add('hidden'); result.classList.add('hidden'); hud.classList.remove('hidden'); ui.classList.remove('hidden');
    // first-time hint on level 1: an animated hand shows how to steer (drag) or tap; gone on the first touch/key
    if (i === 0 && !save.stars[0]) {
      const h = el('div', 'hint-hand ' + (joystick ? 'drag' : 'tap'), ui, '👆');
      const gone = () => { h.remove(); removeEventListener('pointerdown', gone); removeEventListener('keydown', gone); };
      addEventListener('pointerdown', gone); addEventListener('keydown', gone);
    }
    actBtn?.classList.remove('hidden');
  }

  function starRow(n) { return [1, 2, 3].map(s => `<span class="${s <= n ? 'on' : 'off'}">★</span>`).join(''); }

  function showMenu() {
    if (updateReady) return location.reload();
    screen = 'menu';
    hud.classList.add('hidden'); ui.classList.add('hidden'); result.classList.add('hidden'); actBtn?.classList.add('hidden');
    menu.classList.remove('hidden');
    const total = save.stars.reduce((a, b) => a + (b || 0), 0);
    menu.innerHTML = `<h1>${icon} ${title}</h1><div class="total">★ ${total} / ${levels.length * 3}</div><div class="grid"></div>
      <a class="btn small home" href="../../">⬅</a>`;
    const grid = menu.querySelector('.grid');
    levels.forEach((_, i) => {
      const unlocked = i === 0 || save.stars[i - 1] > 0;
      const b = el('button', 'btn level' + (unlocked ? '' : ' locked'), grid, unlocked ? `<b>${i + 1}</b><div class="stars">${starRow(save.stars[i] || 0)}</div>` : '🔒');
      if (unlocked) b.onclick = () => { sfx('tap'); loadLevel(i); };
    });
  }

  function showResult() {
    screen = 'result';
    const n = starsOverride ?? starsFor(time, hits, levels[levelIndex].par);
    save.stars[levelIndex] = Math.max(save.stars[levelIndex] || 0, n); persist();
    hud.classList.add('hidden'); ui.classList.add('hidden'); actBtn?.classList.add('hidden');
    result.classList.remove('hidden');
    const hasNext = levelIndex + 1 < levels.length;
    result.innerHTML = `<div class="big-stars">${starRow(n)}</div><div class="row">
      <button class="btn" data-a="menu">🏠</button><button class="btn" data-a="again">🔁</button>
      ${hasNext ? '<button class="btn go" data-a="next">▶️</button>' : '<div class="trophy">🏆</div>'}</div>`;
    result.querySelectorAll('.big-stars span.on').forEach((s, i) => setTimeout(() => { s.classList.add('pop'); sfx('star'); }, 300 + i * 350));
    result.querySelector('[data-a=menu]').onclick = () => showMenu();
    result.querySelector('[data-a=again]').onclick = () => loadLevel(levelIndex);
    result.querySelector('[data-a=next]')?.addEventListener('click', () => loadLevel(levelIndex + 1));
    api.burst(camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(6)), [0xff4466, 0xffcc00, 0x44ddff, 0x66ff66], 60);
  }

  let last = performance.now(), frames = 0, fpsT = 0, fps = 0;
  function step(dt) {
    readInput();
    if (screen === 'play') {
      if (!won) time += dt;
      grace = Math.max(0, grace - dt);
      game.update?.(dt, input);
      hudStars.innerHTML = starRow(starsOverride ?? starsFor(time, hits, levels[levelIndex].par));
    } else if (screen === 'menu') game.update?.(dt, IDLE); // animated backdrop (hit/win are ignored outside play)

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.userData.life -= dt; p.userData.v.y -= 12 * dt;
      p.position.addScaledVector(p.userData.v, dt); p.rotation.x += dt * 5; p.scale.setScalar(Math.max(p.userData.life, .01));
      if (p.userData.life <= 0) { scene.remove(p); p.geometry.dispose(); p.material.dispose(); particles.splice(i, 1); }
    }
    if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; }
  }
  let simulating = false;
  renderer.setAnimationLoop(now => {
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (simulating) return;
    frames++; fpsT += dt; if (fpsT > 1) { fps = frames / fpsT; frames = 0; fpsT = 0; }
    step(dt);
    syncSky();
    renderer.render(scene, camera);
  });

  // test hooks for tools/test.mjs
  window.__game = {
    levels: levels.length, load: loadLevel, win: () => api.win(), menu: showMenu,
    state: () => ({ screen, level: levelIndex, time, hits, fps, objects: scene.children.length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, par: levels[levelIndex].par }),
    // Run game logic for `sec` game-seconds at a fixed 30 fps step without rendering (fast, CPU-independent).
    simulate(sec) { simulating = true; try { for (let t = 0; t < sec && screen === 'play' && !won; t += 1 / 30) step(1 / 30); } finally { simulating = false; } return { screen, time, hits, won, par: levels[levelIndex].par }; },
    autoplay(on) { bot = on && game.autoplay ? () => game.autoplay() : null; return !!bot; },
  };

  clearScene(); game = build(api, levels[0], 0) || {}; // menu backdrop
  showMenu();
}
