# NEXT TASK

Status: READY
Task id: KL-LEGAL
Written by: Scoreboard Deploy, Dec 30, 2026, 11:35 PM ET

KL-TV-B passed the audit (index.html SHA matches PROGRESS.md; node --check passes with and without PREVIEW_ONLY; fetch( 5, _orig/_prev 1/1, setInterval 9 all unchanged; D3 hooks in through `window.__klD3ActiveIds` with no wrappers). Build on top of `ag-preview` at 1dba00f.

## Main job: legal footer + About & Legal panel (no look decision)
Follow `handoff/LEGAL.md` and RULES.md "Legal notice".
- Add the short legal footer line at the bottom of the board on every view (phone C2, desktop/TV D3, Board view). Match the existing footer/panel text style; small and readable, never covering tiles.
- Add an "About & Legal" panel that opens from the footer line and from Settings, styled like the existing settings panels. Include the sections in LEGAL.md, including Sources & credits and Privacy.
- Check Sources & credits and Privacy against the actual build: list every data source the code really calls (ESPN, Open-Meteo, Polymarket, TheSportsDB, logo hosts, anything else you find) and what stays on-device (favorites, settings, learning). If LEGAL.md and the build disagree, make them match and note it in PROGRESS.md.
- Lives outside PREVIEW_ONLY (it ships to live). No new API calls, no monkey-patching.

## Carry-over check from KL-TV-B: phone landscape
D3 turns on at min-width 768px, so phones held sideways (about 844x390, 932x430) get D3 too, and that size wasn't checked.
- Look at 844x390 and 932x430 with several live games and with no live games.
- If D3 fits with no clipping, no overlapping text and score + logos first, keep it.
- If it doesn't fit cleanly, also require a minimum height (about 600px) for D3 so sideways phones fall back to the existing cards layout. Don't design a new landscape look; that would be an options task.

## Check
Syntax check with and without PREVIEW_ONLY stripped. One look each at 390x844, 844x390, 1920x1080 to confirm the footer and panel, plus the landscape check above. Example or saved data only, no long sweeps against live APIs.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` and push to the existing draft pull request #5 (never merge it). Make the final commit `[DROP] KL-LEGAL`.
