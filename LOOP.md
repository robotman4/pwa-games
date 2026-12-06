# The build loop (orchestrator playbook — Claude reads this every iteration)

Roles: **Claude** = planner, tester, reviewer, git. **pi + local LLM** (`tools/coder.sh`) = writes game code.

## One iteration
1. Pick the active game: the first `games/*/STATUS.md` whose phase isn't `done`. If all are done, start a new game from IDEAS below.
2. Read its STATUS.md and the latest `.loop/<game>-*.log`.
3. Run `node tools/test.mjs <game>` and look at `shots/` (menu, 2–3 levels, a result screen).
4. Decide the next task according to the phase cycle. Write `games/<game>/tasks/NNN.md`: small, concrete, with acceptance criteria.
   One focus per task. Bugs first, always.
5. Run `tools/coder.sh <game> games/<game>/tasks/NNN.md` (in the background, ≤ 40 min).
6. Review: test PASS? screenshots look right? diff sane (`git diff --stat`), only the game folder touched?
   - Good → `node tools/index.mjs`, commit, push to master (that deploys to Pages).
   - Bad → `git checkout -- games/<game>` and re-plan **smaller**. If the same thing fails 3×, Claude fixes it directly.
7. Update STATUS.md (phase, iteration, checklist, one log line).

## Phase cycle
develop → test → fix bugs → add levels/features → add fun/easter eggs → (back to test) …
A game is `done` when the STATUS checklist is all ticked and 2 consecutive review passes find nothing important.
**Publish gate (Claude answers in STATUS.md before unhiding):** What is the skill/finesse moment? What is the
satisfying reward for doing it perfectly? What decision does the player make? What new idea does each level add?
Is the character genuinely cute (chibi rules in AGENTS.md)? Any weak answer → not ready, write tasks to fix it.
(User rejected Cloud Stacker v1 for being plain with a non-cute figure — tests + checklist are NOT enough.)
Then set `hidden: false` in game.json (it's already on the index if hidden is absent) and notify the user.

## Limits
- **Keep the LLM busy:** the moment a coder run finishes, start the next task for that game (or another game) BEFORE doing a long review. The user watches GPU load; idle GPU = wasted time. My own Playwright tests load the Mac CPU, not the LLM.
- The LLM endpoint handles 3 parallel requests: run up to 3 games at once (one coder.sh per game, never two on the same game). Commit only that game's folder.
- Max 40 iterations per game per run. Shared code (`shared/`, `tools/`) is changed only by Claude.
- Notify the user only when: a game is published/done, or something blocks (git push fails, LLM endpoint down > 30 min).

## IDEAS (next games, in order)
1. splashy-copter — fire helicopter
1b. cloud-stacker — zen block building, figure climbs (user idea)
2. moo-moo-delivery — tractor/milk truck delivering orders to farms over bumpy, twisty roads
3. yarn-pounce — a cat chasing and tangling yarn balls around a cozy house
4. bubble-sub — submarine guiding lost baby fish home (started)
5. bumble-garden — bee pollinating a garden (started)
6. snow-buddies — snowplow clearing paths so animals get home (started)
7. (Claude invents more)
