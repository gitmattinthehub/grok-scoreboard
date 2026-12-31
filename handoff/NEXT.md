# NEXT TASK

Status: READY
Task id: KL-TV-B
Written by: Scoreboard Deploy, Dec 30, 2026, 10:55 PM ET

KL-UP-B passed the audit (syntax OK with and without PREVIEW_ONLY, fetch/monkey-patch counts unchanged, markers balanced). Build on top of `ag-preview` at 38884f1.

## Main job: 75-inch TV layout = D3
Follow `handoff/LOOK-PICKS.md` section "KL-TV-B" exactly. The reference page is `handoff/mockups/KL-TV/D3.html`, which uses example data only.
- Featured game on the left, live games grouped by sport on the right, finals and upcoming in the bottom strip. Logos, score and period scores sit together in every live tile.
- Featured game and the order inside each sport group use the same ranking as KL-UP-B (`compareLiveGames` for live, `compareUpcomingGames` / `upcomingImportanceInfo` for upcoming). Don't add another ranking.
- Mockup fixes: period headers (Q1-Q4, P1-P3) sit fully inside the score panel; the second team's row and total are never cut off. Drop a detail line before shrinking scores.
- Real team logos. Empty sport groups disappear and the rest fill the space. With no live games, upcoming and finals fill the layout with no dead space.
- Order is set before first paint; later changes glide, never jump, and never happen during scroll/touch/input. Respect filters, manual sort, Motion Dial and reduced motion.
- Applies at wide screens only (desktop/TV). Do not change the phone C2 layout from KL-UP-B; just don't break it. Keep KL-FIX1's no-duplicate rule.
- No new API calls, no monkey-patching, preview-only UI inside PREVIEW_ONLY markers.

## Small follow-ups (no look decisions, from PLAN.md)
1. Desktop/TV ear-tab row gap: same clear ~22px gap between a header and the first ear-tab row as phones got in KL-FIX1/KL-UP-B, and between stacked ear-tab rows.
2. Board view: Recent results spans the full width (no half-empty row).
3. Slightly less desktop bottom padding (no large empty band under the last row).

## Check
Syntax check with and without PREVIEW_ONLY stripped. One look each at 1920x1080, 1280x720 and a tablet-size window (about 1024x768 or 800x1280), using example or saved data: once with several live games across sports, once with no live games. Then one look at 390x844 to confirm phone C2 is unchanged. No long sweeps against live APIs.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` and push to the existing draft pull request #5 (never merge it). Make the final commit `[DROP] KL-TV-B`.
