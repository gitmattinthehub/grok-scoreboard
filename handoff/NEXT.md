# NEXT TASK

Status: READY
Task id: KL-COLOR-R
Written by: Scoreboard Deploy, Dec 31, 2026, 9:20 AM ET

KL-GAME-OPT passed the audit (5 options x phone + TV, no index.html change, no API calls, no classic pieces or names). The 5 game options are with Matt; do NOT build any game option until NEXT.md says so.
Notes for the game refinement later (no action now):
- Option 3 (Buzzer Hex) phone mockup has a large empty band between the board and the cluster tray; fill or tighten it if Matt picks 3.
- Option 5 (Clutch Kick) wind must come only from weather data the board already loaded. If that game's weather isn't loaded, use calm or random wind. No new weather calls.

## Main job: KL-COLOR-R color refinement mockups (mockups only, do not build)
Follow the "KL-COLOR-R" section of `handoff/LOOK-PICKS.md` on the `handoff` branch exactly. Matt, Dec 31: options 4 (edge rails) and 5 (tug-of-war split) are his favorites, and 3 (odds tint) "has some aura". Make exactly 3 mixes:
- **A:** option 5's sliding team-color split (the seam moves with win chance) plus option 4's thick team-color side rails and win-chance bar.
- **B:** option 4's dark card and rails plus option 3's state glow as a soft outer glow or border only: gold for a close game, violet for an upset, green for a heavy favorite. The card body stays dark.
- **C:** option 5's split plus option 3's state glow. This is the bold one.
For each: one phone portrait (390x844) and one 75-inch TV (1920x1080, D3 layout) mockup, using the same example games as KL-COLOR-OPT.
Rules: scores and logos first; scores readable on Dark, OLED and Daylight (report contrast per mix); glow subtle on phones and never flashes; finals go neutral when Spoiler Shield is on; respect the Motion Dial and reduced motion. Fix option 5's empty middle on the TV blowout card in A and C. Vivid, contrasty, no pastel, no overlapping text.
Save to `handoff/mockups/KL-COLOR-R/` on `ag-preview` (names like `mixA-phone.png`). List them under "Options for Matt" in PROGRESS.md with your recommendation.

## Check
No index.html changes. No API calls; odds in the mockups are example data.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` and push to draft pull request #5 (never merge it). Make the final commit `[DROP] KL-COLOR-R`.
