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
