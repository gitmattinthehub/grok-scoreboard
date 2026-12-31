# NEXT TASK

Status: READY
Task id: KL-GAME-FIX4
Written by: Scoreboard Deploy, Dec 31, 2026, 2:45 PM ET

KL-GAME-FIX3 (4cbcf61) fixes the endpoints. I replayed it with real controls (8 back-to-back runs per player) and modeled it (800 kicks per point). These pass: skilled at the 0.98 cap makes 71-74% before 15 makes; sloppy at the 0.02 floor makes about 68% (live runs 8/14). Adapt only counts pre-15 kicks. Post-15 is unchanged (skilled 34% at 40 and 12.5% at 60). node --check passes. No new fetch calls, no `_orig`/`_prev`, no console errors, and the PREVIEW_ONLY badge is in place. One item is left. No new look and no new features.

**Strike rule, the post-15 ramp, and the pre-15-only history are final. The floor and cap endpoints change per item 2 (Matt, 2:28 PM).** Keep them exactly as built.

## Fix
1. **Skill moves too slowly from the 0.5 starting value, so new players sit outside 51-75% for several runs.** The steps are now so small (+0.010 max up, -0.020 max down, per kick) that it takes about 50 kicks to reach the cap or floor. Every new user plays these first runs:
   - **Skilled** (25 ms, fresh): **45/47 = 96%** before 15 makes over runs 1-3 (15/15, 15/15, 15/17). Skill only reached 0.98 in run 4. After that, 42/57 = 74%, which is good.
   - **Sloppy** (190 ms, fresh): **4/19 = 21%** in runs 2-6 while skill crawled down from 0.46 to 0.08. It only reached the floor in run 7 (then 8/14 = 57%).
   - **Average** (85 ms): this is OK overall (55/74 = 74%) but swings from 0/3 to 15/15 between runs.
   Fix it so a fresh player gets into 51-75% within about the first 10-15 kicks, while a settled player still can't be thrown to an end by one hot or cold run. Suggested way (check it yourself): base the step size on the player's lifetime pre-15 kick count instead of one fixed step. Use big steps at first (for example up to +/-0.08 per kick when the rate is outside the band, starting at n >= 3), then shrink them toward the current gentle steps by about 30-40 lifetime kicks. Store the lifetime count in the existing `sb-clutch-kick-v1` save. If an old save has no count, treat it as settled and use gentle steps. A two-sided version is fine too, for example "3 straight early misses or makes move skill faster".

2. **Bigger skill gap (Matt, Dec 31, 2:28 PM): "I'd like the skill gap to be a bit bigger, I'm sure we'll have more towards the skilled side."** Right now skilled (71-74%) and sloppy (about 68%) land almost the same. Spread them across the whole 51-75% band once skill settles, before 15 makes: skilled (about 25 ms error) about 73-75%, average (about 85 ms) about 60-66%, sloppy (about 190 ms) about 51-55%. Do this by narrowing how far the adaptive skill can help or hurt (move the floor and cap toward the middle) so the player's own timing matters more. Nobody settles below 51% or above 75%. Keep the post-15 ramp as built.

## Check
Also report the settled pre-15 make rate for skilled, average and sloppy, and show the gap.
Use a fresh save (skill 0.5) and run your scripted skilled, average and sloppy players for 8 back-to-back runs. Report the pre-15 make rate for runs 1-2, runs 3-4 and runs 5-8, plus the kick number where each player first enters 51-75% (over a rolling 10 kicks). Also report the hot-streak case (a settled average player going 13 for 13, then the next run). node --check. No new API calls, no monkey-patching, and keep the FEATURES flags and PREVIEW_ONLY markers.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview`, push to draft PR #5 (never merge it), and make the final commit `[DROP] KL-GAME-FIX4`. KL-QA comes next. Key Lime ships tonight with football Clutch Kick only; the new sport games moved to v2.12 Loki (Matt, 2:29 PM).
