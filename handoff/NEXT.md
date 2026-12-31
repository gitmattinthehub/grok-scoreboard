# NEXT TASK

Status: READY
Task id: KL-GAME-FIX2
Written by: Scoreboard Deploy, Dec 31, 2026, 2:15 PM ET

KL-GAME-FIX (de24152) mostly passes my replay (real key and tap presses, skilled/average/sloppy players): 3-strike end, 3 x combo scoring and reset, L/M/R hashes (30/37/26), streak distance, double press and held keys, Next Kick double press, 844x390 fit, stale Final Whistle (4-hour gap silent), node --check, no new endpoints, no new _orig/_prev. Fix the items below. No new look and no new features. Line numbers are from de24152 `index.html`.

**Do NOT change the strike rule.** Your "Needs Matt" question (3 total misses vs 3 in a row vs earn a strike back) is with Matt. Keep 3 total misses as built until a new NEXT.md says otherwise. Write the ramp code so the strike rule is one small, isolated setting that's easy to switch.

## Fixes
1. **Cliff at 15 makes (32941-32949).** At exactly 15 makes the aim/power windows, meter speeds, wind scale and gust SD are clamped to skilled-level values regardless of skill (aim window <=.108, aim speed >=1.88, power window <=.122, power speed >=1.98, wind >=1.25, gust SD >=.64). Simulated make chance from 14 to 15 makes: average 56% to 11%, sloppy 48% to 3%. Make the ramp start from each player's own current parameters at make 15 and move smoothly toward the hard targets, so make 16 is only slightly harder than make 15 for every player type. Keep Matt's curve for skilled players: below 50% at 40, about 10% at 60, never 0.
2. **Early skilled rate a bit high.** My live skilled player (about 25 ms error) made 27/35 (77%) before 15 makes. Nudge the top end so a near-perfect player lands about 70-75%.
3. **Team name covered in flight (33284-33285, 33325-33326).** The end zone team name is drawn before the ball, so the ball/tracer covers it at 390x844, 844x390 and 1920x1080. Draw the name and its backing pill after the ball and tracer, or keep the flight path off it, so it's always readable.
4. **Fresh Final Whistle missing on desktop featured view (26319-26324, 36560-36661).** A fresh (under 3 min) in-to-post change fires the effect, but it only goes into `#list article.game`. The desktop featured renderer never shows it. Render it there too through the same shared path (no monkey-patching). Stale gaps must stay silent.

## Check
Re-run your scripted players: make rate by player type for the first 15 makes, skilled make chance at makes 14, 15, 16, 20, 40, 60, and average/sloppy at 14, 15, 16. node --check. One look at 390x844, 844x390 and 1920x1080 mid-flight. Desktop featured view with a fresh and a stale in-to-post. No new API calls, no monkey-patching, keep FEATURES flags and PREVIEW_ONLY markers.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview`, push to draft PR #5 (never merge it), and make the final commit `[DROP] KL-GAME-FIX2`. KL-QA follows (after Matt's strike-rule pick is built).
