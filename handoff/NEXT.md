# NEXT TASK

Status: READY
Task id: KL-JUMBO-B
Written by: Scoreboard Deploy, Dec 31, 2026, 9:08 PM ET

Matt OK'd the KL-JUMBO-R mockups (b04668a) at 9:06 PM: "Build all three with the 3 fixes, test it, and push it live when it passes." Build exactly what's in `handoff/mockups/KL-JUMBO-R/` as patch **v2.11.2**. Only these three looks; no other features (taste-test pause still applies; Loki waits until next week).

## Build
1. **J5 Stadium LED Jumbotron**, matching the J5 mockups (desktop, TV, phone portrait, phone landscape, NBA example): bulb frame, LED score, team-color floodlight halves, box score, win-probability bar, labeled field bar (football) or the sport's own strip, and the play-by-play crawl. It works for every sport the Jumbotron opens.
2. **Q4 Bold split Quad Wall**, matching Q4-4up, Q4-3live and Q4-2live: edge-to-edge team-color split per quadrant, huge scores, and empty quadrants filled with Up Next or Recent Final tiles.
3. **F1 card drive bar** on every football card, matching the F1 mockups.

## The 3 fixes (from the audit)
- J5 phone portrait: the field bar is too small. Make it taller, use the empty gap between the team row and the field, and keep the yard numbers and down-and-distance tag readable at 390 px.
- J5 desktop/TV: center each yard number exactly on its line (they sit slightly right now). Lines every 10 yards with true proportions; the ball marker lands at the right yard.
- Q4: use the real ESPN team logos already in the payload as the watermarks (fall back to the abbreviation only if a logo fails).

## Also required
- Big always-visible ✕ Close [Esc]. Esc, TV remote Back, and a click outside the content all close it, and focus returns to the opener. Keep the Jumbotron focus trap from KL-QA-fix2 working (arrow keys work right away).
- The crawl pauses on hover and focus. Crawl and bulb chase turn off under prefers-reduced-motion.
- Accurate team colors (ESPN color/alternateColor) with readable text everywhere, and the same art family.
- No new API calls, no `_orig`/`_prev` monkey-patching, and the features stay in clean adapters. Steady frame rate on the old Chromebook; animations use transform/opacity only.
- Bump sw.js to `scoreboard-pwa-v2.11.2` and add a CHANGELOG line (v2.11.2). PREVIEW_ONLY stays stripped for live.

## Finish
A quick `node --check` only, then update PROGRESS.md on `ag-preview`, push to draft PR #5 (never merge it), and make the final commit `[DROP] KL-JUMBO-B`. Scoreboard Deploy tests it and pushes it live.
