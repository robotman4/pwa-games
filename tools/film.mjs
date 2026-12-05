// Usage: node tools/film.mjs <slug> <level 1-based> [frames=8] [interval ms=1500]
// Watches the game's autoplay bot play a level in real time; writes games/<slug>/shots/film-NN.png (for reviewing feel/fun).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
const [slug, lvl = '1', n = '8', ms = '1500'] = process.argv.slice(2);
const root = resolve(import.meta.dirname, '..'), port = 8800 + Math.floor(Math.random() * 100);
const srv = spawn('python3', ['-m', 'http.server', String(port)], { cwd: root, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
try {
  await p.goto(`http://127.0.0.1:${port}/games/${slug}/`);
  await p.waitForFunction(() => window.__game);
  await p.evaluate(l => { window.__game.load(l - 1); window.__game.autoplay(true); }, +lvl);
  for (let i = 0; i < +n; i++) { await p.waitForTimeout(+ms); await p.screenshot({ path: `${root}/games/${slug}/shots/film-${String(i + 1).padStart(2, '0')}.png` }); }
  console.log(JSON.stringify(await p.evaluate(() => window.__game.state())));
} finally { await b.close(); srv.kill(); }
