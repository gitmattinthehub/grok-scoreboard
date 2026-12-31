# NEXT TASK

Status: READY
Task id: KL-GAME-B
Written by: Scoreboard Deploy, Dec 31, 2026, 10:55 AM ET

KL-COLOR-B passed the audit (e5ff071): node --check passes, fetch/setInterval/_orig/_prev counts unchanged, PREVIEW_ONLY 2/2, legal footer + panel intact, colorMixB bolted in via registerFeature, glow only from loaded odds, Spoiler Shield finals neutral. Do not redo it.
Carry-over note for M2 (do not fix now): KL-COLOR-B added ~120 `!important` rules; consolidate them during the M2 cleanup.

## Main job: KL-GAME-B, build Clutch Kick (Matt locked it Dec 31)
Follow the "KL-GAME-B" section of `handoff/LOOK-PICKS.md` on the `handoff` branch exactly (and the KL-GAME-R section it refers to). Short version:
- Replace the Tetris block game everywhere: dock button, modal, labels, saved high score key. Migrate the old best only if it makes sense; otherwise start fresh.
- Look: **C Broadcast** from `handoff/mockups/KL-GAME-R/` (C phone + TV), with **A Stadium Night's team-color accent** on the bottom score bar and end zone. Team = user's first favorite; none set: featured game's home team; else neutral. Use the existing dark-team color lift.
- One button: aim then power (phone tap, Space or click, TV remote OK). Distance goes up after makes. Wind only from weather the board already loaded; calm when none.
- Adaptive difficulty keeps the make rate in 51-75%, adjusted gradually from the last 5-10 kicks. Skill level and best score saved on the device only. Respect Motion Dial and reduced motion. Original name and art.
- Football only, but one sport-agnostic engine plus a football skin so other sports can be added later.
- FEATURES flag, no monkey-patching (`_orig`/`_prev`), no new API calls. Opening/closing the game must not stop or slow the board's existing refresh, and the game loop must stop fully when the modal closes.

## Check
Keep the legal footer, About & Legal panel and all KL-COLOR-B work intact. Preview-only UI inside `PREVIEW_ONLY` markers. `node --check` the inline scripts. Check at 390x844, 360x800 and 1920x1080 with example data, including keyboard-only/TV-remote play; save one screenshot each to `handoff/mockups/KL-GAME-B/`.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` and push to draft pull request #5 (never merge it). Make the final commit `[DROP] KL-GAME-B`.
