// steering sanity check: ArrowRight 1.5s must move plow ≥3 units toward +x; ArrowUp must move toward -z.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
const slug = 'snow-buddies';
const dir = join(root, 'games', slug);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  let p = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (p.endsWith('/')) p += 'index.html';
  try { const body = await readFile(p); res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }).end(body); }
  catch { try { res.writeHead(404).end(); } catch {} }
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/games/${slug}/`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true });
page.on('pageerror', e => console.log('pageerror:', e.message));
await page.goto(url);
await page.waitForFunction(() => window.__game, null, { timeout: 15000 });
await page.waitForTimeout(500);

async function hold(key, ms) {
  await page.evaluate(() => window.__game.load(0));
  await page.waitForTimeout(300);
  const p0 = await page.evaluate(() => ({ x: window.__plowPos.x, z: window.__plowPos.z, t: window.__game.state().time }));
  await page.keyboard.down(key);
  // hold until 1.5 s of GAME time has passed (headless rendering is slower than wall clock)
  await page.waitForFunction(t0 => window.__game.state().time - t0 >= 1.5, p0.t, { timeout: 20000 });
  await page.keyboard.up(key);
  const p1 = await page.evaluate(() => ({ x: window.__plowPos.x, z: window.__plowPos.z }));
  return { dx: p1.x - p0.x, dz: p1.z - p0.z };
}

const right = await hold('ArrowRight', 1500);
console.log(`ArrowRight 1.5s: dx=${right.dx.toFixed(2)} dz=${right.dz.toFixed(2)}  → ${right.dx >= 3 ? 'OK (≥3 toward +x)' : 'FAIL'}`);
const up = await hold('ArrowUp', 1500);
console.log(`ArrowUp   1.5s: dx=${up.dx.toFixed(2)} dz=${up.dz.toFixed(2)}  → ${up.dz < 0 ? 'OK (toward -z)' : 'FAIL'}`);

await browser.close(); server.close();
process.exit(right.dx >= 3 && up.dz < 0 ? 0 : 1);
