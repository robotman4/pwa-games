# Yarn Pounce — status
phase: published (polish from feedback)
iteration: 1
## Done checklist
- [x] Test PASS, no console errors
- [x] 10 levels, difficulty ramps
- [x] Looks bright/toy-like in screenshots
- [x] Core mechanic feels good (reviewed in screenshots)
- [x] Gentle star rating: 3 sparkle stars per level, collect by building into their cells
- [x] 2+ easter eggs
- [x] Juice: sounds, bursts, bounces on every action
## Task 004 log
- Split levels/helpers into `levels.js`, room dressing + fiber/dust particles into `decor.js`.
- Left wall: cream wallpaper (fill lights both sides now), framed cat picture, plant/book shelf.
- Foreground life: pouf (solid), floor cushions, toy mouse, sunbeam patch with twinkling dust.
- Kitten turns to camera when idle/catching/won (happy face); floor desaturated to 0xd8b48a.
- PERFECT pounce: 0.15 s slow-mo, golden ring + two-tone mew, ball perches on the head then hops off
  (launch-distance 2.2–3.8 decides perfect; pounce catch radius widened to 2.2 so fleeing balls are catchable).
- Balls wobble when rolling and shed a fluffy fiber trail; yarn wraps around chair legs when the trail passes.
- Test PASS; draw calls 174–242 (< 250).
## Log

## Task 014 log — pacing finish
- Level 1: 7 balls + basket moved to x 19.5 (deep in the hallway) — bot time ~45–60 s (was < 40).
- Sunroom: wicker table moved from z −7.2 to −6.0 — no more narrow pocket between table & wicker chairs where a fleeing ball deadlocked the bot (levels 7–8).
- Bot/physics robustness: pounce landing is pulled back inside the home (was: pouncing over a wing wall stranded the kitten outside forever); zig-zag flee speed normalized to ≤ ballSpeed (was ~1.56×, faster than the kitten → uncatchable); watchdog escalation — a ball that blocks progress 3× gets "tangled" (stops fleeing) so a level can always be finished.

## Task 013 log — 1–2 minute levels, gentle controls
- The home grows: every level now has a **hallway + second themed room** behind an open doorway in the main room's right
  wall (new `wing.js`, `WING_THEMES` per level). Wing walls are ONE instanced mesh with collision footprints; striped
  runner rug leads through the hallway; corner plants, poufs and a themed prop (fruit table / bookshelf+portrait /
  toy box / wicker chair) fill the space. Party garlands shortened so they stop before the doorway.
- Balls spread across the whole home: `outside` per level (1–6) places yarn in the hallway/wing room; level 1 has 2 so the
  kitten still explores, basket on levels 4→9 varies (9 waits in the second room). Ball counts 5→12, walls now collide so
  loose balls stay inside the house (`inHouse`).
- Gentle controls: joystick eases velocity toward the target (dt*3 lerp, no snapping), turning is rate-limited to 1.8 rad/s
  everywhere (steer, camera turn, butterfly). Bot routes through doorways (`roomOf`/`DOORS` waypointing) + corner-hop.
- Pars retuned to measured autoplay (~1.1×, with margin for run variance): 40 → 140 s; bot wins every level within 2.5×par.
- Test PASS; draw calls 181–237 (< 250), tris 69k–82k. Filmed levels 1 and 6 — world feels full, doorways read clearly.

## Publish gate (Claude, 2026-12-06)
- Skill: PERFECT pounce from 2.5–3.5 units (timing the long jump) — slow-mo, gold ring, ball bounces on the kitten's head.
- Reward: yarn trails tangle around the room, balls pile up in the basket, happy mrrp; stars from perfect ratio.
- Decision: which ball first, carry several or deliver; route around the sleeping dog and the robot vacuum.
- New per level: more balls → dog → bigger room → vacuum → zig-zag balls → balls hiding under the sofa.
- Cute: shared kitten (big eyes, whiskers, wiggle before pounce), plush cat that winks, pompom to bat. Look: sunny cozy room.

## Task 008 log — easter eggs & surprises
- Tap the kitten → happy somersault onto its back (paws in the air) + mrrp + pink/white burst. A pounce cancels the roll.
- Sunbeam nap: stand still 2 s in the warm floor patch (3, −7.5) → kitten curls up, floating "z" bubbles, then a big
  stretch + boing on waking. Any movement cancels.
- Rare events (~once per 3 levels): guaranteed butterfly visit through the window on levels 3 & 6 (chime + head-follow);
  a dancing red laser dot on the finale level (level 8) that sparkles + melody when chased.
- Secret menu: all levels 3-starred → menu backdrop shows the kitten wearing a golden crown on a pile of yarn.
- All surprises are invisible (0 draw calls) during normal play; nothing blocks winning or the autoplay bot.

## Task 012 log — every level a different room
- New `rooms.js`: `THEMES` maps the 10 levels to rooms — 1–2 living, 3–4 kitchen (checkered tile floor, round table + chairs,
  fridge with magnets, fruit bowl, counter), 5–6 kid's bedroom (bed with patchwork quilt, toy box, rocket lamp, star rug),
  7–8 sunroom (big windows, potted plants, wicker chairs + table), 9 living at night, 10 party. Per-room wall/floor colors and
  background tint (`ROOM_BG`).
- New `furniture.js`: shared builders (sofa, round table, chair with leg-wrap points, cat tree, bookshelf, pouf, rug, plants)
  reused across rooms with new colors/layouts; `game.js` now just calls `buildRoom(scene, ctx, theme)` and uses the returned
  hide-spot, chair legs, plush, pompom and sun-beam data. Mechanics, level data and `frameShot` untouched.
- Fixed a rare autoplay deadlock (found on level 9): a ball cornered between furniture and the wall made the bot's corner-hop
  pick a waypoint it was already standing on, flipping its steering every frame. `pickCorner` now never picks a corner it's on
  (minLeg 1.2), has a second tight-corner pass for wall pockets, and falls back to a direct chase when no better corner exists.
- Test PASS; draw calls 171–222, tris 61k–84k. Filmed levels 3/5/7 — kitchen, bedroom and sunroom all look distinct.
