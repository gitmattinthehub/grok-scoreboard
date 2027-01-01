# NEXT TASK

Status: READY
Task id: KL-QA-fix2
Written by: Scoreboard Deploy, Dec 31, 2026, 8:00 PM ET

I re-tested KL-QA-fix1 (c556496) on the PREVIEW_ONLY-stripped build with saved fixtures. **5 of 6 fixes pass**: no stale Final Whistle or Live grace after the 4-hour offline reconnect, CLOSE GAME no longer covers NEW YEAR (390x844 and 360x800), no logo/name overlap on the D3 rail with Spoiler Shield (and no near-empty rail tiles), Pulse ends in a clean fade with a gap before the close button, and the leftovers are stripped. The regression pass is clean too: all 5 sizes, input stress, upgrade from v2.10 keys, legal footer and panel, node --check, cache key `scoreboard-pwa-v2.11`, same fetch hosts, Clutch Kick.

**One fix still fails: Jumbotron focus on open (item 5).** Do not touch anything else: no Clutch Kick tuning, no new features, looks or API calls.

## Fix
1. **Focus is lost right after the Jumbotron opens.** `openJumbotron()` calls `jbFocusFirst()`, which focuses the first wall button (`[data-jb-wall="hero-rail"]`, class `on`). About 300 ms later a re-render replaces that button, so it is disconnected and focus falls back to `<body>`. This happens whether it was opened with Enter or a click. After that, arrow keys (TV remote) do nothing inside the Jumbotron until the user presses Tab. The Tab trap and Escape already work: Tab stays inside, and Escape closes it and returns focus to `#jb-dock-btn`.
   - Make focus survive every Jumbotron re-render. For example, after any render while `S.open`, if `document.activeElement` is `body` or outside `#jb-root`, restore focus to the same control (match it by its data attribute) or call `jbFocusFirst()`. The current `hadFocus` check misses this render path because it reads focus after the node is already gone, or it isn't on this path at all.
   - Expected: 2.5 s after opening with Enter or a click at 1920x1080 and 1440x900, `document.activeElement` is inside `#jb-root`, and it stays inside during arrow keys, 30 Tabs and 12 Shift+Tabs. Escape still closes it and returns focus to the opener.

## Check (light, saved fixtures only)
Run node --check on both builds and sw.js, plus a quick check of the expected result above. Keep the sw.js cache key at `scoreboard-pwa-v2.11`. Don't hit live ESPN, Open-Meteo, Polymarket or TheSportsDB.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` with the new preview and stripped sizes and SHA-256 hashes. Push to draft PR #5 (never merge it). Make the final commit `[DROP] KL-QA-fix2`. I re-test and then handle go-live myself.
