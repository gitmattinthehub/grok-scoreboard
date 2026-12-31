# NEXT TASK

Status: READY
Task id: KL-QA
Written by: Scoreboard Deploy, Dec 31, 2026, 11:30 AM ET

KL-GAME-B passed the audit (fcf6d88): node --check 2/2, tetris 0, fetch( 5 unchanged, _orig/_prev 2 unchanged, PREVIEW_ONLY 2/2, legal footer + About & Legal panel intact, Color Mix B intact, clutchKick via FEATURES + registerFeature, no fetch/setInterval inside the game, wind only from loaded weather. Do not redo it.

## Main job: KL-QA, final light check for v2.11 Key Lime (no look changes)
1. Small fix from the KL-GAME-B audit: in Clutch Kick the dashed flight tracer and the ball cross the end zone stencil text ("34 YD ATTEMPT" reads "34 YD AT|MPT" on phone and TV). Keep the text readable: draw the stencil line so the tracer never covers its letters (for example, split the stencil text left/right of the upright center, or draw the tracer behind a text backing). No other look changes.
2. Confirm `PREVIEW_ONLY` markers are balanced and the stripped build has no preview UI, simulator or version badge.
3. Confirm the legal footer line and About & Legal panel are present and correct in the stripped build.
4. Quick regression look at 390x844, 360x800 (and phone landscape 844x390) and 1920x1080 with example data: Cards, Board, C2 upcoming, D3 TV, Color Mix B, Clutch Kick open/close. No overlapping text, no empty corners, nothing clipped.
5. Add the v2.11 Key Lime release notes and lessons learned (r5 move-in, legal, color, Clutch Kick) to the changelog.
Do not consolidate the KL-COLOR-B `!important` rules now; that stays in M2.

## Check
`node --check` the inline scripts in both preview and stripped builds. No new API calls, no monkey-patching. Save one screenshot each to `handoff/mockups/KL-QA/`.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` and push to draft pull request #5 (never merge it). Make the final commit `[DROP] KL-QA`. Write anything that needs Matt under "Needs Matt" in PROGRESS.md.
