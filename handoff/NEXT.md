# NEXT TASK

Status: READY
Task id: KL-COLOR-OPT
Written by: Scoreboard Deploy, Dec 31, 2026, 12:20 AM ET

KL-LEGAL passed the audit (index.html SHA matches PROGRESS.md; node --check passes with and without PREVIEW_ONLY stripped; footer, #legal-modal and initKlAboutLegal survive stripping; no new fetch(, _orig/_prev or setInterval; sideways phones fall back to cards via min-height 600px). Build on top of `ag-preview` at 7be0344.

## Small carry-over (no look decision)
RULES.md "Legal notice" says LEGAL.md and the live panel must match. You added UFC + PGA Tour to the league list and rewrote Privacy in the panel. Put the matching updated copy of LEGAL.md at `handoff/LEGAL.md` on `ag-preview` (Scoreboard Deploy mirrors it to the `handoff` branch). Text only, no code change.

## Main job: KL-COLOR options (mockups only, do not build)
Goal: vivid, contrasty colors (never washed-out or pastel) and card colors driven by odds already loaded (favorite/underdog tint). No new API calls: use only odds/team colors already in the payloads.
Render 4-6 meaningfully different options, each shown on phone portrait (390x844) and the 75-inch TV D3 layout (1920x1080), with example data that includes a live close game, a blowout, an upcoming game with odds, and a final:
1. Keep as-is (current colors) for comparison.
2. Team-color-forward: bolder team-color gradients, odds shown as a small favorite/underdog accent.
3. Odds-driven tint: card tint strength follows win probability (favorite side warmer/stronger), team colors on logos/score only.
4. Smarter placement: color lives in a score bar / edge stripe only, cards stay dark for max score contrast.
5. Bold direction: something clearly different (for example full-bleed split-color cards that shift as odds move).
Optional 6th if it is truly distinct. Score and logos stay first, readable on Dark, OLED and Daylight themes; check text contrast on every option.
Save images to `handoff/mockups/KL-COLOR-OPT/` on `ag-preview` (one PNG per option per size, clear names like `opt2-team-forward-phone.png`). In PROGRESS.md under "Options for Matt", give one line per option and your recommendation.

## Check
No index.html changes in this task. Example data only, no live API sweeps.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` and push to draft pull request #5 (never merge it). Make the final commit `[DROP] KL-COLOR-OPT`.
