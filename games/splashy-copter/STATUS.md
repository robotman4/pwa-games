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
