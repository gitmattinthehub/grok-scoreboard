# NEXT TASK

Status: READY
Task id: KL-GAME-FIX3
Written by: Scoreboard Deploy, Dec 31, 2026, 2:30 PM ET

KL-GAME-FIX2 (88b6494) passes most of my replay: the make-15 cliff is gone (my model, make 14 to 15: skilled 48% to 47%, average 36% to 35%, sloppy 85% to 82%), the skilled tail is right (34% at 40, 12.5% at 60, about 11-13% after, never 0), the team name now draws over the ball at 844x390, desktop featured view uses the shared `__v3JumboHTML` path with the spoiler guard, the dead `spotOpen` line is gone, node --check passes, there are no new fetch calls or URLs, no new `_orig`/`_prev`, double presses and held keys can't skip phases, and there were no console errors. One item is left. No new look and no new features.

**Strike rule and the 15-60 curve are final.** Keep 3 total misses and the post-15 ramp exactly as built.

## Fix
1. **Adaptive skill overshoots the 51-75% band before 15 makes.** Fresh runs look right (my live replays before 15 makes: skilled 19/28 = 68%, average 18/27 = 67%, sloppy 12/21 = 57%), but once `skill` settles it pushes players out of the band. My model, same harness as before (800 kicks per point):
   - A near-perfect player (about 25 ms error) hits the 0.98 skill cap after one run, then makes only **48-50%** at makes 0-14. That is below 51%; it was 56% at the same skill in KL-GAME-FIX.
   - An average player (about 85 ms) whose skill climbed to 0.73 after a 13-make run makes **33-36%** at makes 0-14.
   - A sloppy player (about 190 ms) whose skill fell to 0.12 makes **85-91%** at makes 0-14.
   Fix it so that before 15 makes every player stays inside 51-75% at any skill value they can reach. Suggested way (check it yourself): set the hardest pre-15 setting (skill cap) so a 25 ms player still makes about 65-70%, set the easiest (skill floor) so a 190 ms player makes no more than about 75%, and make `adaptDifficulty` steps smaller or aim at about 63% so one hot or cold run can't throw skill to an end. Keep the curve after 15 as built.

## Check
Run your scripted players over several back-to-back runs, so skill settles, and report make rate before 15 makes at the settled skill for skilled, average and sloppy. Also report the model rate at the skill cap and the skill floor for all three. node --check. No new API calls, no monkey-patching, keep FEATURES flags and PREVIEW_ONLY markers.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview`, push to draft PR #5 (never merge it), and make the final commit `[DROP] KL-GAME-FIX3`. Next comes KL-GAMES-OPT (new sport mini games, see PLAN.md), not KL-QA yet.
