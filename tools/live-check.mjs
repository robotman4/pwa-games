// Usage: node tools/live-check.mjs <slug>  — loads the deployed game on GitHub Pages and screenshots it
import { chromium } from 'playwright';
const slug = process.argv[2], url = process.argv[3] || `https://robotman4.github.io/pwa-games/games/${slug}/`;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: process.env.PORTRAIT ? { width: 768, height: 1024 } : { width: 1024, height: 768 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('response', r => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
await p.goto(url); await p.waitForFunction(() => window.__game || window.ready, null, { timeout: 20000 }); await p.waitForTimeout(1500);
await p.screenshot({ path: `/tmp/live-${slug}.png` });
const sw = await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => !!r));
console.log(JSON.stringify({ url, errors: errs, serviceWorker: sw, manifest: await p.evaluate(() => fetch('manifest.webmanifest').then(r => r.ok)) }));
await b.close();
