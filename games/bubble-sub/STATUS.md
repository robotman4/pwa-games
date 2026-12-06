# Bubble Sub — status
phase: published (levels 6-10 added)
iteration: 4
## Log
- 010: pacing + gentle controls — reef widened ~2.5× (play radius 30→50, WORLD_R exported; sand/sparkle/
  caustic/edge-coral rings, rocks, starfish, shells, light rays all rescaled), cave radius parameterized
  (cave levels use R=24). Every level re-laid-out over the bigger reef: babies hide far out in coral/caves/
  kelp, homes spread to the rim — bot times now 58-92 s (par = bot×1.2, 70-111). Controls: joystick target is
  eased into velocity (lerp dt*3), heading smoothed then clamped to TURN_RATE 1.8 rad/s, SPEED 6, edge clamp
  follows WORLD_R. Level 6 kelp maze widened (walls ±28) + 6th baby; level 9 current loop r24/s5 so the bot
  can cross it; level 8 split cave + outside hiding spots; level 5 homes pulled in. Test: PASS, 10 levels,
  57-68 draw calls, 221-314k tris.
- 009: surprises — tap the sub (pilot waves, barrel roll, ring of bubbles); one distant whale per level
  (120→80 Hz "whooo" sweep + big shadow gliding far overhead); hidden pearl clam in levels 3/6/9 (swim in
  while open → confetti + golden bubble trail + ⚪ HUD); 3-star-all save makes the menu backdrop parade all
  4 fish families around the sub (2 instanced draw calls); dreamy music verified one-instance (start on tap,
  stop on rebuild). makeChest/makeHome moved to props.js. Test: PASS, 10 levels.
- 006: levels 6-10 (props.js): kelp-forest maze (swaying instanced kelp, bot weaves gaps), sunken toy shipwreck
  + waving octopus friend, dark glowing cave (emissive coral, glow-in-the-dark babies, entrance rays), big circular
  current loop (ride it, arrows + bubble stream), grand finale (4 families + jellyfish + current + turtle, fish
  parade + confetti + waving pilot on win). Levels 1-5 untouched; all 10 beatable by autoplay, 76-122 draw calls.
- 002: underwater look — teal hemisphere/sun lights, fog 8→45 (0x3cbfd0), blue-beige sand, water surface +
  sparkles, drifting additive caustics, lush instanced reef (branching/brain/fan/tube coral, swaying anemones,
  starfish, shells), fewer-but-thicker swaying seaweed ribbons, camera (0,7,10), side portholes + pilot waving
  at fish, bigger sparkly-eyed babies (spacing 1.2) and 2× parents with rising home bubbles, dreamy music.
- 001: first playable version — cute yellow sub with dome pilot, baby-fish line escorting to glowing coral
  homes, jellyfish/urchin bumps that scatter the last fish, currents (L4), coral tunnel + turtle ride (L5),
  perfect-delivery golden rings, 5 levels, autoplay wins all (90–129 draw calls).

## Publish gate (Claude, 2026-12-06)
- Skill: steer a growing, wiggling line of baby fish through coral gaps without bumping jellyfish (the last fish swims back home).
- Reward: babies swim into their parent one by one with chimes and hearts; PERFECT line = golden ring; parent spins happily.
- Decision: which family first, carry a short safe line or a long risky one; ride or cross currents.
- New per level: 2 colors → jellyfish → currents → tunnel + turtle ride easter egg.
- Cute: yellow sub with chibi pilot, big-eyed candy fish peeking from coral. Look: designed toy reef (shared kit), sunny lagoon.
