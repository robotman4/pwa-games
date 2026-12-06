// Usage: node tools/test.mjs <game-folder> [--quick]
// Loads every level in headless Chromium, drives it with inputs, screenshots it, forces a win,
// and writes games/<game>/.report.json + games/<game>/shots/*.png + icon.png + cover.png.
// Exit code 1 if anything is broken.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, access } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const slug = process.argv[2];
if (!slug) { console.error('usage: node tools/test.mjs <game-folder>'); process.exit(2); }
const dir = join(root, 'games', slug);
await access(join(dir, 'game.js')).catch(() => { console.error('no games/' + slug + '/game.js'); process.exit(2); });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  let p = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(root)) return res.writeHead(403).end();
  if (p.endsWith('/')) p += 'index.html';
  try { res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }).end(await readFile(p)); }
  catch { res.writeHead(404).end(); }
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/games/${slug}/`;

// one headless browser test at a time (they render WebGL on the CPU; parallel runs starve each other)
import { mkdirSync, rmSync, statSync } from 'node:fs';
const lock = join(root, '.loop', 'test.lock');
mkdirSync(join(root, '.loop'), { recursive: true });
for (;;) {
  try { mkdirSync(lock); break; } catch {
    try { if (Date.now() - statSync(lock).mtimeMs > 10 * 60e3) rmSync(lock, { recursive: true }); } catch {}
    await new Promise(r => setTimeout(r, 2000));
  }
}
const unlock = () => { try { rmSync(lock, { recursive: true }); } catch {} };
process.on('exit', unlock); process.on('SIGINT', () => process.exit(130)); process.on('SIGTERM', () => process.exit(143));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true }); // iPad-ish
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => m.type() === 'error' && errors.push('console: ' + m.text()));
page.on('requestfailed', r => errors.push('404/failed: ' + r.url()));
page.on('response', r => r.status() >= 400 && errors.push(`HTTP ${r.status()}: ${r.url()}`));

const shots = join(dir, 'shots'); await mkdir(shots, { recursive: true });
const report = { game: slug, ok: false, levels: [], errors, checks: [] };
const check = (name, ok, info = '') => { report.checks.push({ name, ok, info }); if (!ok) console.log('FAIL', name, info); };
const wait = ms => page.waitForTimeout(ms);

try {
  await page.goto(url);
  await page.waitForFunction(() => window.__game, null, { timeout: 15000 });
  await wait(800);
  await page.screenshot({ path: join(shots, 'menu.png') });
  const n = await page.evaluate(() => window.__game.levels);
  check('has at least 5 levels', n >= 5, `levels=${n}`);
  const pars = await page.evaluate(() => document.title);
  check('title set', pars && pars !== 'GAME TITLE', pars);
  for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'game.json']) check('file ' + f, await access(join(dir, f)).then(() => true, () => false));

  const quick = process.argv.includes('--quick');
  for (let i = 0; i < n; i++) {
    const before = errors.length;
    await page.evaluate(i => window.__game.load(i), i);
    await wait(500);
    const s0 = await page.evaluate(() => window.__game.state());
    // drive around: each direction, plus action presses
    for (const k of ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) {
      await page.keyboard.down(k); await page.keyboard.press('Space'); await wait(quick ? 150 : 400); await page.keyboard.up(k);
    }
    if (!quick || i % 3 === 0) await page.screenshot({ path: join(shots, `level-${String(i + 1).padStart(2, '0')}.png`) });
    const s1 = await page.evaluate(() => window.__game.state());
    await page.evaluate(() => window.__game.win());
    await wait(1800);
    const s2 = await page.evaluate(() => window.__game.state());
    if (i === n - 1 || i === 0) await page.screenshot({ path: join(shots, `result-${i + 1}.png`) });
    // bot run: the game's own autoplay() must finish the level naturally
    await page.evaluate(i => window.__game.load(i), i); await wait(200);
    const hasBot = await page.evaluate(() => window.__game.autoplay(true));
    // simulate game logic in 1 s chunks (no rendering), letting timers (setTimeout in games) fire between chunks
    let b = { screen: 'play', time: 0, par: 1, won: false };
    while (hasBot && !b.won && b.screen === 'play' && b.time < b.par * 2.5) { b = await page.evaluate(() => window.__game.simulate(1)); await wait(20); }
    if (b.won) { await wait(700); b = { ...b, ...(await page.evaluate(() => window.__game.state())) }; }
    await page.evaluate(() => window.__game.autoplay(false));
    if (i === 2) await page.screenshot({ path: join(shots, 'bot-level-3.png') });
    check(`level ${i + 1} beatable by autoplay`, hasBot && (b.won || b.screen !== 'play'), hasBot ? `screen=${b.screen} gameTime=${b.time.toFixed(1)} par=${b.par} hits=${b.hits}` : 'no autoplay() returned from build()');
    // pacing (player feedback: 1–2 min per level). The bot is faster than a child, so ≥ 40 s of bot time ≈ 60+ s for a kid.
    if (hasBot && b.won && !process.env.NO_PACING) check(`level ${i + 1} lasts ≥ 40 s (bot time)`, b.time >= 40, `botTime=${b.time.toFixed(1)}`);
    const lv = { botTime: +b.time.toFixed(1), botHits: b.hits,
      level: i + 1, startObjects: s0.objects, timeAdvanced: s1.time > s0.time, hitsDuringDrive: s1.hits,
      resultScreen: s2.screen === 'result', calls: s1.calls, tris: s1.tris, fps: Math.round(s1.fps), newErrors: errors.slice(before),
    };
    report.levels.push(lv);
    check(`level ${i + 1} draw calls < 400 (iPad)`, s1.calls < 400, `calls=${s1.calls} tris=${s1.tris}`);
    check(`level ${i + 1} triangles < 400k (iPad)`, s1.tris < 400000, `tris=${s1.tris}`);
    check(`level ${i + 1} plays`, lv.timeAdvanced && Number.isFinite(s1.time), JSON.stringify(s1));
    check(`level ${i + 1} win -> result`, lv.resultScreen, s2.screen);
    check(`level ${i + 1} no errors`, lv.newErrors.length === 0, lv.newErrors.join(' | '));
  }
  // second visit: progress saved, level 2 unlocked
  await page.evaluate(() => window.__game.menu()); await wait(300);
  const unlocked = await page.$$eval('.level:not(.locked)', b => b.length);
  check('progress saved/unlocked', unlocked >= Math.min(2, n), `unlocked=${unlocked}`);

  // touch joystick works (iPad)
  await page.evaluate(() => window.__game.load(0)); await wait(300);
  const cdp = await page.context().newCDPSession(page);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await tp('touchStart', 300, 500); await tp('touchMove', 360, 440); await wait(200);
  const stickShown = await page.$eval('.stick', e => !e.classList.contains('hidden'));
  await tp('touchEnd'); check('touch joystick appears', stickShown);

  // icon + cover from level 1
  await page.evaluate(() => window.__game.load(0)); await wait(1500);
  await page.evaluate(() => document.querySelectorAll('.hud,.action,.fs').forEach(e => e.style.visibility = 'hidden'));
  await page.screenshot({ path: join(dir, 'cover.png'), clip: { x: 112, y: 134, width: 800, height: 500 } });
  await page.screenshot({ path: join(dir, 'icon.png'), clip: { x: 256, y: 128, width: 512, height: 512 } });
} catch (e) {
  check('harness', false, e.message);
}

check('no errors overall', errors.length === 0, errors.slice(0, 10).join(' | '));
report.ok = report.checks.every(c => c.ok);
await writeFile(join(dir, '.report.json'), JSON.stringify(report, null, 2));
console.log(report.ok ? `PASS ${slug}: ${report.levels.length} levels` : `FAILED ${slug} (see games/${slug}/.report.json)`);
console.log(`screenshots: games/${slug}/shots/`);
await browser.close(); server.close();
process.exit(report.ok ? 0 : 1);
