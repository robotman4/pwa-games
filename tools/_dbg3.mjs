import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
const root = resolve('.');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+webmanifest' };
const server = createServer(async (req, res) => {
  let p = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { if (!res.headersSent) res.writeHead(404); res.end(); }
}).listen(0);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/games/cloud-stacker/`);
await page.waitForFunction(() => window.__game);
await page.evaluate(() => window.__game.load(0)); await page.waitForTimeout(2500);
await page.screenshot({ path: 'games/cloud-stacker/shots/_kid.png' });
// place a few pieces via autoplay-ish taps: move ghost and tap
await page.evaluate(() => window.__game.autoplay(true));
await page.waitForTimeout(4000);
await page.screenshot({ path: 'games/cloud-stacker/shots/_built.png' });
await page.waitForTimeout(4000);
await page.screenshot({ path: 'games/cloud-stacker/shots/_built2.png' });
await browser.close(); server.close();
