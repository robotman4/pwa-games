# Splashy Copter — status
phase: published (polish from feedback)
iteration: 1
## Done checklist
- [ ] Test PASS, no console errors
- [ ] 10+ levels, difficulty ramps
- [ ] Looks bright/toy-like in screenshots
- [ ] Water tank + refill lake mechanic (from level 3)
- [ ] 2+ easter eggs
- [ ] Juice: sounds, bursts, bounces on every action
## Log

## 016 — levels are long enough: every level ≥ 50 s of bot flight
- Every level got more fire waves spread across the whole map so flying between them is a real trip: town levels now 5–7 waves of 3 fires (L1: 7 small adjacent clusters corner-hopping the town, no tank, big arrow); harbor 7 waves / 27 fires (12 flat-roof houses, 8 boats, 7 pier spots — all inside the flyable clamp), snow 7 waves of 4 campfires each spanning opposite corners of the valley.
- Harbor refill is now buoy-only (the buoy marker moved to the far sea corner, tank 5→3): before, the bot refilled for free every time it crossed the sea and never ran dry — now every refill is a trip, like the town's far lakes. Also fixed: a pier fire at z=-28 sat outside the copter's clamp (z≥-27) and the bot could never win.
- Finale fires got the town's `grow` rule (bigger after 20 s burning) via `grow: true` on both finale levels.
- par = 1.2× measured bot time. Bot times: 58 / 77 / 75 / 83 / 79 / 88 / 83 / 71 / 98 / 115 / 106 / 87 s (targets: ≥50, ≥60×3, ≥70×5, ≥85×3 — all met). Test PASS, 12 levels.

## 015 — bigger town, fire waves, 1–2 min per level
- Town grown 5×5 → 7×7 blocks (2–3× the area): park plaza + fountain moved to the SW district corner, river + bridge pushed east (x=36), more trees/bushes/lamps/zebras, wider countryside (30 fields, 30 trees, 14 hills), fire-truck patrol loop enlarged to the mid-town roads.
- Fires now come in WAVES (2–4 per level, spread across districts): a fresh group ignites (whoosh + ignition pops) when the previous wave is out, so every level is a real tour; dormant waves stay hidden. Lakes for tank refills are now auto-placed on the cells FARTHEST from the fires.
- Both finale levels got a 4th wave (harbor: 13 fires incl. 7 flat-roof houses + 4 boat decks; snow: 12 campfires in the wide-open corners).
- Controls: nose turn rate capped at 1.8 rad/s in game.js + finale.js (movement was already eased, never snapped). Fixed a pre-existing buildings-index transpose (c*N+r vs r*N+c) so fires/lakes/cats land on their intended cells.
- par ≈ 1.1× bot time: bot 17–74 s on town levels (par 19–82), 32 s on finales; calm human ≈ 60–120 s. Draw calls 121–181, tris ≤ 185k. Test PASS, 12 levels.

## 014 — level 11: start AT the harbor + a real town
- Harbor world mirrored so the sea lies at −z: the copter now starts over the pier (near SEA_Z) and the first screen shows beach, pier, boats and the lighthouse; first fires sit on the pier + the two close boats, lighthouse moved to the east harbor mouth so it's in the opening shot.
- New `buildHarborStreets()` in `streets.js` (same toy-town street style as levels 1–10): asphalt road with dashes + cobble sidewalks between the house rows, seaside promenade with lamp posts and benches, flower gardens; a paved cobble base removes all bare grass.
- Two rows of narrow pastel houses (pink/mint/butter/sky) with pointed roofs face the promenade/road. Levels 1–10 + 12 untouched; ~120 draw calls, ~69k tris. Test PASS, 12 levels.

## 012 — finale levels 11 & 12 (levels 1–10 untouched)
- New `finale.js` module with two themed worlds sharing the copter/spray/tank core: harbor town (lighthouse, bobbing boats, seagulls, fires on boat decks + pier, refill anywhere on the sea, par 120) and snowy mountain village (snow-capped chalets, pines, ski lift, campfires, water freezes into snowflake bursts, villagers build a snowman in the pilot's hat at the end, par 130).
- `game.js`: 2 new level entries + early dispatch on `level.theme`; `stopFinaleMusic()` hook so only one music instance is ever alive.
- Bot wins both in ~21 s (2.5×par limit 300/325 s); 85 / 131 draw calls, ~51k / ~68k triangles. Test PASS, 12 levels.

## 009 — final polish
- Countryside ring around the town (fields, hedges, hills, farm houses, trees) + 400-long river: no world edge visible.
- Level 1: copter starts facing the two close fires, 1.4× bouncing arrow, extra-big first-PERFECT celebration.
- Sidewalks now light grey cobble (0xd9d4c7) with thin darker lines; soft looping spray "shhh" + fire crackle sounds.
- Test PASS, ~160–190 draw calls.

## Publish gate (Claude, 2026-12-06)
- Skill: steady aim — keep the fire in the bright inner circle for a 2x PERFECT douse; steer around birds, cranes, balloons.
- Reward: gold burst + chime + rainbow in the spray, pilot cheers, rescued chibis wave; stars from perfect ratio.
- Decision: water tank from level 3 — when to fly to the far lake, which fire first.
- New per level: tank → birds → growing fires → crane → 2 lakes → balloons → evening finale with fireworks.
- Cute: chibi pilot in a glass bubble, rescued people, rubber-duck easter egg, cats on roofs. Look: varied toy town + countryside.
