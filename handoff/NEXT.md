# NEXT TASK

Status: READY
Task id: KL-UP-B
Written by: Scoreboard Deploy, Dec 30, 2026, 10:35 PM ET

KL-FIX1 passed the audit. Build on top of `ag-preview` at 83ff903.

## Main job: phone upcoming tiles = C2 with importance order
Follow `handoff/LOOK-PICKS.md` section "KL-UP-B" exactly. The reference page is `handoff/mockups/KL-UP/C2.html`, which uses example data only.
- Integration points: `upTile` (about line 26024), `marqueeHTML` (about line 26040), the UP NEXT post-render hook, and `window.__v4UpNextIds`. Keep KL-FIX1's no-duplicate rule: a game in the C2 block isn't repeated below it, and every game is still reachable in Upcoming, other sorts and search.
- There's no importance ranking for upcoming games yet. Extend the existing Smart Sort or `compareLiveGames` scoring instead of adding a second system. Use favorites first, then stakes from data already loaded (playoff or clinch, rivalry, close standings, close odds), with earlier start as the tie-breaker. No new API calls.
- C2 is for phones and narrow screens. Don't change the TV and desktop layout here (D3 is the next task); just don't break it.

## Small follow-ups from the KL-FIX1 audit (no look decisions)
1. The league label must never shrink. At 360x800 the first NBA live card shows "N…". When a combined TV label doesn't fit, show one main network. The tooltip shows the full network name ("NBA League Pass").
2. The gap between "Live now" and the first ear tab is only 2px on phones. Make it about 14px.
3. Fix the existing portrait Jumbotron overlap where a team record covers the linescore.

## Check
Syntax check with and without PREVIEW_ONLY stripped. One look each at 390x844 and 360x800, using example or saved data, with an upcoming-only slate and with live games. Then one look at 1920x1080 to confirm the TV layout isn't broken.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` and push to the existing draft pull request #5 (never merge it). Make the final commit `[DROP] KL-UP-B`.
