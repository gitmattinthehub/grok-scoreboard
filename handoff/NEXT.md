# NEXT TASK

Status: READY
Task id: KL-GAME-OPT
Written by: Scoreboard Deploy, Dec 31, 2026, 8:50 AM ET

KL-COLOR-OPT passed the audit (5 options x phone + TV, no index.html change, contrast noted per theme). The 5 color options are with Matt; do NOT build any color option until NEXT.md says so. LEGAL.md is mirrored to `handoff`.
Small note for the color refinement later (no action now): on the TV D3 mockup of Option 5, the NBA blowout card has a large empty middle area; keep that in mind if Matt picks 5.

## Main job: KL-GAME options (mockups only, do not build)
Follow RULES.md "Name changes" -> Block game. Stop using "Tetris" anywhere users can see it (that rename happens in the build task, not now).
Render 4-6 meaningfully different directions, each with its own name, piece shapes, board size, colors and scoring twist:
1. Keep as-is (current game, current look) for comparison only, labeled as the baseline.
2-5. Original block games that do NOT use the seven classic four-block pieces as the main set, the classic 10x20 board, or the classic piece colors (for example sports-shaped pieces, a different board shape, a scoring twist tied to sports).
At least one must be a different sports-themed mini game altogether (not a block game).
For each option: one phone portrait (390x844) and one 75-inch TV (1920x1080) mockup, plus 2-3 lines in PROGRESS.md: name, how it plays, controls (touch + keyboard/remote), and why it fits the scoreboard. Vivid, contrasty colors, no pastel. Original art and names only, nothing that copies another game's trademarked look or name.
Save images to `handoff/mockups/KL-GAME-OPT/` on `ag-preview` (clear names like `opt2-<name>-phone.png`). List them under "Options for Matt" in PROGRESS.md with your recommendation.

## Check
No index.html changes in this task. No API calls; game mockups need no live data.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` and push to draft pull request #5 (never merge it). Make the final commit `[DROP] KL-GAME-OPT`.
