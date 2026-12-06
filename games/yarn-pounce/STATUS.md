# Yarn Pounce — status
phase: develop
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
