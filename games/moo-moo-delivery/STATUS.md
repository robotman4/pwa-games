# moo-moo-delivery — status
phase: develop
iteration: 1
## Done checklist
- [x] Test PASS, no console errors
- [x] 10+ levels, difficulty ramps
- [ ] Looks bright/toy-like in screenshots
- [ ] Core mechanic feels good (reviewed in screenshots)
- [x] 2+ easter eggs
- [ ] Juice: sounds, bursts, bounces on every action
002.md — HUD bug root cause: `orders` local (array of 3D item meshes) shadowed `h.orders` in the house map, so `allItems` held Groups → `EMOJI[undefined]` → empty HUD. Renamed to `orderMeshes`, return real `orders` types; HUD now also set every frame in update(). Tractor rebuilt: 1.3× bigger, red body + cab with light-blue windows, hood exhaust, big back wheels (r=.7) + small front wheels on the ground, axle-correct spin; starts on the road 6 units from the dairy facing along it. Dairy barn moved off the road to the side. Camera `follow(tractor, (0,18,14), .06)`. Houses 0.6× with chimney + distinct bright colors; order bubbles are white rounded panels, 1.5×, bobbing at y=8.5. World: wide sandy road (0xd9b47a) with lighter middle stripe, edge hills, InstancedMesh flower patches, two ponds. Test PASS.

## Log
003.md — levels 6–10 (mud 30% patches, two streams + bridges, duck families crossing with quack & flutter on bump, narrow double fences, evening level 10 with warm orange sky + glowing windows; pars 75–120). Road corners: sandy + stripe discs at every road point, no more box seams. Cows (2–4 per level, deterministic scatter): honk → jump + moo, tap → moo + spin. Golden chicken easter egg behind the last house → flaps up, lays rainbow egg, melody + big rainbow burst. Delivered families wave 5 s with floating red hearts. Tractor suspension bounce + exhaust puff every 0.3 s. Test PASS, 10 levels, bot 2.5–31.6 s (all ≪ 2.5×par).
001.md — first playable version: full game.js (tractor driving, dirt roads from level data, dairy start, 5 levels with houses/order bubbles/sheep/bridge, deliveries with hop animation + bursts + jumping family, arrow, HUD, horn/moo/baa sounds, smoke, fences/trees/bales/puddles). Bugs fixed: level-5 stream data arity; house wrapper missing pos (added px/pz). Autoplay wins all levels (4.9–25.7s bot time). `node tools/test.mjs moo-moo-delivery --quick` → PASS.

## Log (task 006)
Camera pulled back/up (13 behind, 6.5 up, look 8 ahead) — truck now ~1/6 of screen height, lower-middle like the reference. Fixed the "white tires": wheel meshes were created without a material, so the default white basic material ignored the vertex colors — now VCMAT, dark 0x2b2b2b tires + cream hubcaps. Dust puffs smaller (.15→.5), only while moving, spawn further behind the wheels. Clouds pure white + emissive .3. Road: lighter middle strip + darker wheel ruts + edge pebbles. Big yellow buttercup clusters along the road edge near the start (1 InstancedMesh). Truck rolls toward the outside of turns (max .08 rad) and bobs when leaving the road or getting bumped. Perf: engine's clearScene() disposes all materials on every level load, forcing ~1 s shader-variant recompiles per level on software renderers (shared/engine.js bug — should keep shared materials alive); game-side fix: shadow-casting light off + soft painted blob shadows under truck/cows/sheep. Test PASS, 139 draw calls max.
