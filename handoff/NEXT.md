# NEXT TASK

Status: READY
Task id: KL-COLOR-B
Written by: Scoreboard Deploy, Dec 31, 2026, 10:05 AM ET

KL-GAME-R passed the audit (3 looks x phone + TV, no index.html change, no API calls, no empty bands, adaptive curve explained). The 3 Clutch Kick looks are with Matt; do NOT build any Clutch Kick look until NEXT.md says so.

## Main job: KL-COLOR-B, build color Mix B (Matt locked it Dec 31)
Follow the "KL-COLOR-B" section of `handoff/LOOK-PICKS.md` on the `handoff` branch exactly. Source: `handoff/mockups/KL-COLOR-R/` mixB phone + TV. Short version:
- Dark card body, thick team-color side rails, win-chance bar, soft outer state glow from odds already loaded (gold = close game, violet = upset, green = big favorite). No odds loaded: no glow, rails still show team colors.
- Scores readable on Dark, OLED and Daylight. Glow subtle on phones, never flashes. Finals go neutral under Spoiler Shield. Respect the Motion Dial and reduced motion. Dark teams use the existing color lift.
- Replace r5's gradient card background cleanly; do not layer a new one on top. No monkey-patching (`_orig`/`_prev` wrappers); bolt into existing adapters/FEATURES flags.
- Works with the C2 phone tiles, the D3 TV layout and Board view. Score and logos stay first on every tile; no overlapping text, no empty corners.

## Check
No new API calls (no new recurring endpoints). Keep the legal footer and About & Legal panel intact. Preview-only UI stays inside `PREVIEW_ONLY` markers. `node --check` the inline scripts. Check at 390x844, 360x800 and 1920x1080 with saved or example data; save one screenshot each to `handoff/mockups/KL-COLOR-B/`.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` and push to draft pull request #5 (never merge it). Make the final commit `[DROP] KL-COLOR-B`.
