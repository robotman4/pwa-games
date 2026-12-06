// Regenerates the root index.html from games/*/game.json. Run after any game changes.
import { readdir, readFile, writeFile, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cards = [];
for (const slug of (await readdir(join(root, 'games'))).sort()) {
  if (slug.startsWith('_')) continue;
  const meta = JSON.parse(await readFile(join(root, 'games', slug, 'game.json'), 'utf8').catch(() => 'null'));
  if (!meta || meta.hidden) continue;
  const cover = await access(join(root, 'games', slug, 'cover.png')).then(() => `games/${slug}/cover.png`, () => '');
  cards.push(`<a class="card" href="games/${slug}/" data-id="${esc(slug)}">${cover ? `<img src="${cover}" alt="" loading="lazy">` : '<div class="ph"></div>'}
  <h2>${esc(meta.icon || '')} ${esc(meta.title)} <span class="stars"></span></h2><p>${esc(meta.blurb || '')}</p></a>`);
}
await writeFile(join(root, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<title>PWA Games</title>
<style>
body{margin:0;font-family:ui-rounded,"SF Pro Rounded",system-ui,sans-serif;background:linear-gradient(#9fd8ff,#c9f0c0);min-height:100vh;
  padding:max(1.5rem,env(safe-area-inset-top)) 1.5rem 3rem}
h1{text-align:center;color:#fff;font-size:clamp(2.2rem,6vw,3.5rem);text-shadow:0 .3rem 0 rgba(0,0,0,.2);margin:.5rem 0 1.5rem}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(18rem,1fr));gap:1.5rem;max-width:72rem;margin:auto}
.card{background:#fff;border-radius:1.5rem;overflow:hidden;text-decoration:none;color:#234;box-shadow:0 .5rem 0 rgba(0,0,0,.12);transition:transform .15s}
.card:active,.card:hover{transform:scale(1.03)}
.card img,.ph{width:100%;aspect-ratio:8/5;object-fit:cover;display:block;background:#bde}
.card h2{margin:.8rem 1rem .2rem;font-size:1.6rem}.stars{float:right;color:#f5b400;font-size:1.2rem;margin-top:.3rem}.card p{margin:0 1rem 1rem;color:#567}
</style></head><body><h1>🎮 PWA Games</h1><div class="grid">
${cards.join('\n') || '<p>Games are being built…</p>'}
</div>
<script>
// show each game's saved stars (same origin as the games, saved by shared/engine.js)
document.querySelectorAll('.card').forEach(c => {
  try { const s = JSON.parse(localStorage.getItem('pwa-games:' + c.dataset.id) || 'null');
    const n = s ? s.stars.reduce((a, b) => a + (b || 0), 0) : 0;
    if (n) c.querySelector('.stars').textContent = '★ ' + n; } catch {}
});
</script></body></html>
`);
console.log(`index.html: ${cards.length} games`);
