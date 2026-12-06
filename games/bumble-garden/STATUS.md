# Bumble Garden — status
phase: develop
iteration: 3
## Log
- Task 001: first playable version. Cute fluffy bee (chase cam, bob/lean/flutter), pollen-carry + hover-to-bloom loop with
  PERFECT inner-circle skill bonus, 5 levels (2 colors→sprinkler→pond/lilies→wind+hedgehog+gnome easter egg),
  giver swap prevents dead ends, sticky autoplay target (fixes flip-flop freeze), shadows trimmed → 115–197 draw calls.
  `node tools/test.mjs bumble-garden --quick` PASS.
- Task 002: lush cozy garden. Lower cinematic chase cam (0, 4.5, 8.5) gazing ahead so horizon/sky/cottage show in the top quarter;
  striped mown lawn (vertex-color bands + shading), 400 grass tufts & 150 daisies/buttercups (instanced); white picket fence kept,
  added cottage w/ red roof + round windows, 13 tall trees + hedges behind the fence, 16 instanced flower beds with soil borders,
  bird bath, bench, wheelbarrow + watering can moved to the shed; interactive buds now 1.5× on soil mounds with colored glow ring,
  sway and bobbing sparkle; emissive drifting clouds added. ~120–190 draw calls. Test PASS.
