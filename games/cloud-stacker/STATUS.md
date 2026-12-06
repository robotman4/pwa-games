# cloud-stacker — status
phase: published (polish from feedback)
iteration: 6
## Done checklist
- [x] Test PASS, no console errors
- [x] 10 levels, difficulty ramps
- [x] Looks bright/toy-like in screenshots
- [x] Core mechanic feels good (reviewed in screenshots)
- [x] Gentle star rating: 3 sparkle stars per level, collect by building into their cells
- [x] 2+ easter eggs
- [x] Juice: sounds, bursts, bounces on every action
## Log
- iter 6 (task 010): levels 11 & 12 added (1–10 untouched). 11 "Sunset bridge": golden-pink dusk sky with a low sun, wide gap, a floating cloud pillar the last bridge pieces rest on (grid `top` pre-filled), and a gold checkpoint flag that pops up mid-staircase — reaching it triggers a mini celebration (cheer, wave, burst, arpeggio, pause) before the goal flag. 12 "Rainbow tower finale": starry night (1 instanced star mesh), big smiling blushing moon at the top, every completed tread row relights in a soft rainbow color + rising pentatonic note, fireworks and a waving builder on win. Decor split into `decor.js` (makeFlag/addStars/addSmileMoon); gold hint after 6 s idle applies to both. Test PASS, 12 levels, 96–101 draw calls
- iter 5 (task 007): fixed the real "invisible kid" bug — after the last step of a stroll, `K.path[0]` was undefined and poisoned `rotation.y` with NaN, making the whole kid vanish (matrix NaN → culled). Kid now ~1.7 bricks tall with a pulsing white glow ring; camera projects the kid each frame and nudges its target to keep him inside the UI safe area (goal flag still framed, kid has priority); action button removed (`action: null`, Space/Enter place via own key listener); build hint cell gets a pulsing gold wireframe outline + bouncing gold down-arrow; win sequence: kid plants a little gold flag, cheers twice, camera zooms onto the happy face ~1 s. Level data split into `data.js` to keep game.js < 800 lines. Test PASS, films of levels 1+3 show the kid in every frame
- iter 4 (task 005): tray moved into api.ui (hides on menu/result); candy-palette bricks (cream = rare accent); kid scaled to ~1.4 bricks + closer chase camera; rounded grass slabs (r .15, 0x7bd36a) with tiny flowers; glowing light-blue ghost floats above landing spot with dash-box drop line + bouncing down-chevrons; heart-leaf vines grow slowly on settled bricks; kid hops in a happy arc with white dust puffs and a 0.35 s pause per step. Test PASS, 59–75 draw calls
- iter 3 (task 003): candy colors + shiny plastic materials, bright green baseplate, glowing white clouds, ghost moved to the landing spot with pulsing outline; figure got arms — tap dance "yay!", idle cycle (wave / look around / sit & swing), star jump on sparkle layers; easter eggs: every 7th block is flower/window/tree with a special chime, visiting butterfly, night moon wink + shooting star
- iter 2 (task 002): sparkle-star rating + setStars, figure moved to block corner & ghost floats clear of it, bright pastel skies, night stars/moon, levels 6–10 (balloon, rainbow, nest+chicks, snow, space+rocket)

## Publish gate (Claude, 2026-12-06) — redesign "Step Builder" after user rejected v1
- Thought: pick piece + rotation + column so the kid can climb (max 1 step up); fewer pieces = more stars.
- Reward: colorful staircase grows, kid hops up with dust puffs, +1 height pops with rising notes, flag celebration close-up.
- New per level: gaps → L/T/O pieces → moving cloud step → build leftward → wind → limited bag → castle finale.
- Help for 4-year-olds: gold "build here" outline on levels 1–4, later only after 6 s idle. Cute: big chibi builder.
