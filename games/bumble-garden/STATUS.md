# Bumble Garden — status
phase: published (10 levels)
iteration: 6
## Log
- Task 006: every level feels like a new place (seeded by level index; mechanics + level data untouched).
  Path shape varies (loop around a tree, straight to a white gate, S-curves, a wooden plank bridge over the
  level-4 pond); shed/watering can/wheelbarrow, cottage corner, bench + bird bath (placed beside the path)
  and 3–6 flower beds (round discs or long staked borders) get seeded spots that avoid all gameplay objects;
  a hero feature sits near the start each level: level 1 beehive home (the bee takes off from it), apple tree
  with falling apples, rope swing, pond ducks, rose arch over the path, washing line with swaying laundry;
  level 7 starts on the path facing the greenhouse so it's in view from the first frame. Scenery builders
  (path/beds/fence/trees/bushes/cottage/clouds/heroes) live in props.js; game.js back under ~870 lines.
  Test PASS (10 levels), 120–250 draw calls.
- Task 001: first playable version. Cute fluffy bee (chase cam, bob/lean/flutter), pollen-carry + hover-to-bloom loop with
  PERFECT inner-circle skill bonus, 5 levels (2 colors→sprinkler→pond/lilies→wind+hedgehog+gnome easter egg),
  giver swap prevents dead ends, sticky autoplay target (fixes flip-flop freeze), shadows trimmed → 115–197 draw calls.
  `node tools/test.mjs bumble-garden --quick` PASS.
- Task 002: lush cozy garden. Lower cinematic chase cam (0, 4.5, 8.5) gazing ahead so horizon/sky/cottage show in the top quarter;
  striped mown lawn (vertex-color bands + shading), 400 grass tufts & 150 daisies/buttercups (instanced); white picket fence kept,
  added cottage w/ red roof + round windows, 13 tall trees + hedges behind the fence, 16 instanced flower beds with soil borders,
  bird bath, bench, wheelbarrow + watering can moved to the shed; interactive buds now 1.5× on soil mounds with colored glow ring,
  sway and bobbing sparkle; emissive drifting clouds added. ~120–190 draw calls. Test PASS.
- Task 003: lead-follow camera (gaze 30% toward current goal, capped 2.5, offset 0/4.5/8.5) puts the bee at screen center;
  flower beds rebuilt with dark soil 0x6b4a32, instanced wooden stakes, and real tiny instanced flowers (merged stem + 5-petal
  head geometry, instanceColor petals, random tilt/height, gentle sway); flight feel: bank-into-turns from yaw rate, eased
  take-off, dotted pollen-colored sparkle trail (ring-buffer instanced), loop-the-loop after PERFECT blooms; level 1 has a
  bouncing gold arrow bee→giver→nearest bud. ~110–165 draw calls. Test PASS.
- Task 005: levels 6–10 + surprises (levels 1–5 untouched). 6 vegetable patch (instanced cabbages/carrots/pumpkin rows,
  waving scarecrow, par 75); 7 glass greenhouse with open door + potted flowers on shelves, buds inside (par 80);
  8 sunset garden (golden-pink sky + tinted lights, drifting fireflies, white night-blooming flowers get a glowing halo,
  par 85); 9 windy sunflower-ring level where every PERFECT bloom makes a butterfly friend orbit the bee (par 85);
  10 flower-show finale (perimeter party bunting, gnome, and on the last bloom every bed flower pops open in a wave from
  the bee with bursts, a jingle and a 5 s gnome dance, par 110). Surprises: tapping the bee → happy spin + giggle buzz;
  flying near the bird bath → splash, a bird lands, chirps and flies off (12 s cooldown). New scenery lives in props.js
  (game.js stays slim). 156–213 draw calls, ≤175k tris. Autoplay wins level 10 in 78 s. Test PASS.

## Publish gate (Claude, 2026-12-06)
- Skill: steady hover inside the inner circle for a PERFECT bloom (bigger flower, golden sparkle, loop-the-loop).
- Reward: buds pop open with chimes in harmony, the garden fills with color; stars from time/hits.
- Decision: which giver first, route, when to reload (one load = 3 buds); sprinkler arcs wash pollen off.
- New per level: 2 colors → sprinkler → 3 colors + pond → wind + hedgehog + dancing gnome easter egg.
- Cute: fluffy round bee with big shiny eyes and fluttering wings. Look: lush cottage garden, 145k tris.
