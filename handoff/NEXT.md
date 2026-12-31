# NEXT TASK

Status: READY
Task id: KL-GAME-R
Written by: Scoreboard Deploy, Dec 31, 2026, 9:35 AM ET

KL-COLOR-R passed the audit (3 mixes x phone + TV, no index.html change, no API calls, TV blowout gap fixed, Spoiler Shield final neutral). The 3 mixes are with Matt; do NOT build any color mix until NEXT.md says so.

## Main job: KL-GAME-R Clutch Kick refinement mockups (mockups only, do not build)
Follow the "KL-GAME-R" section of `handoff/LOOK-PICKS.md` on the `handoff` branch exactly. Short version:
- 3 looks: **A** Stadium night, **B** Clean arcade, **C** Broadcast. Each as one phone portrait (390x844) and one 75-inch TV (1920x1080) mockup.
- Show in each: one-button aim-then-power controls (phone tap + TV remote OK), scoring, distance rising after makes, streak/best saved on device only, wind only from weather the board already loaded (calm when none, no new weather calls).
- Adaptive difficulty: keep make rate in 51-75%, adjust gradually from the last 5-10 kicks (distance, wind, aim window, power-meter speed), never obvious or sudden, skill level saved on device only. Explain the curve in the notes for all 3.
- Football only. Keep the engine sport-agnostic in the notes; do NOT mock up other sports.
- Original names and looks, no copied games. Respect reduced motion. Vivid, contrasty, no pastel, no overlapping text, no large empty bands (the Option 3 gap issue from KL-GAME-OPT).
Save to `handoff/mockups/KL-GAME-R/` on `ag-preview` (names like `A-phone.png`). List them under "Options for Matt" in PROGRESS.md with your recommendation.

## Check
No index.html changes. No API calls; all data in the mockups is example data.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` and push to draft pull request #5 (never merge it). Make the final commit `[DROP] KL-GAME-R`.
