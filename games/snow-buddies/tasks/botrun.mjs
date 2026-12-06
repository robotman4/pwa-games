// Quick bot-time harness: node games/snow-buddies/tasks/botrun.mjs [lvl,lvl,...]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../../..');
const slug = 'snow-buddies';
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : null;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/webmanifest' };
const server = createServer(async (req, res) => {
  let p = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }).end(b); }
  catch { res.writeHead(404).end(); }
}).listen(0);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/games/${slug}/`);
await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
const n = await page.evaluate(() => window.__game.levels);
for (let i = 0; i < n; i++) {
  if (only && !only.includes(i + 1)) continue;
  await page.evaluate(i => window.__game.load(i), i);
  await page.waitForTimeout(300);
  const ok = await page.evaluate(() => window.__game.autoplay(true));
  let b = { screen: 'play', time: 0, hits: 0, won: false, par: 1 };
  const t0 = Date.now();
  while (ok && !b.won && b.screen === 'play' && b.time < 300) { b = await page.evaluate(() => window.__game.simulate(2)); }
  if (b.won) await page.waitForTimeout(800); // let the engine's showResult timeout fire before loading the next level
  const calls = await page.evaluate(() => window.__game.state());
  console.log(`level ${i + 1}: won=${b.won} time=${b.time.toFixed(1)} par=${b.par} hits=${b.hits} calls=${calls.calls} tris=${calls.tris} (wall ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  await page.evaluate(() => window.__game.autoplay(false));
}
await browser.close(); server.close();