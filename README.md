# PWA Games

3D three.js games for kids aged 4 and up. Each game has a series of levels that get harder, with 1–3 stars per level, and no way to die.
Every game installs as its own PWA (iPad friendly, fullscreen, works offline, updates automatically).

**Play:** https://robotman4.github.io/pwa-games/

Built by a local LLM (pi + Qwen) and orchestrated by Claude Code. See `LOOP.md` and `AGENTS.md`.

- `shared/` the engine every game uses (levels, stars, saving, input, sound, PWA)
- `games/<slug>/` one folder per game
- `tools/test.mjs <slug>` headless test + screenshots, `tools/index.mjs` rebuilds the home page, `tools/coder.sh` runs the local agent
