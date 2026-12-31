# NEXT TASK

Status: READY
Task id: KL-QA-fix1
Written by: Scoreboard Deploy, Dec 31, 2026, 3:20 PM ET

> **UPDATE 3:35 PM (after your usage-limit pause):** If the 6 fixes are already made, do NOT re-run more Playwright verification. One quick `node --check` only, then update PROGRESS.md and push `[DROP] KL-QA-fix1` right away. Scoreboard Deploy re-tests all 6 fixes itself after the drop. Save usage for the push.

I ran the full release test on KL-QA (5dc116d). **No blockers.** Your hashes, sizes, cache key, version constants, PREVIEW_ONLY strip, node --check, legal panel, upgrade path (v2.10 keys incl. old Tetris score), service worker cache cleanup, no new fetch calls (same 5 sites, same 103 mocked requests on load), and leak checks (8 cycles of 7 panels, timers/listeners/nodes unchanged) all passed. Clutch Kick passed too.

The release test rule is that anything that breaks gets fixed before Matt sees it, so this is a small cleanup round. **Do not touch Clutch Kick tuning, and add no new features, looks or API calls.** Line numbers are from the stripped build.

## Fix
1. **Stale Final Whistle after an offline gap:** hide the tab, advance about 4 hours, show it while offline, then reconnect and refresh. A game that ended hours ago shows Final Whistle and gets Live grace. `_coreRefresh` marks the snapshot fresh even when no data was actually replaced (about lines 16402-16412). Only mark it fresh when new data came in, and treat transitions found after a gap as silent updates.
2. **CLOSE GAME tab overlap (390x844, 360x800):** the card's "CLOSE GAME" smart tab covers the previous card's "NEW YEAR" holiday badge. Fix the spacing in `.smart-tab-row` (about lines 5524 and 5563) so nothing overlaps. Keep the current look.
3. **D3 rail + Spoiler Shield (1920x1080):** in the bottom-rail final tiles, team logos overlap the team abbreviations when Spoiler Shield is on (`renderRailTileHTML`, about line 36749). Also check that no rail tile renders nearly empty.
4. **Pulse clipping (390x844):** with several pulse items, a cut-off PULSE item sits right against the dismiss button (`.jb-sp-item`, about line 8785). Give it clean spacing, or fade or clip it neatly.
5. **Jumbotron keyboard focus (TV remote):** when the Jumbotron opens, move focus into it and keep Tab inside it while it's open. Escape still closes it and returns focus to the button that opened it.
6. **Strip leftovers:** remove the unused `#util-row .kl-prev-wrap` CSS rule (about line 11938). Either move `__klPersonal._triggerCatchupForTest` (about line 36078) inside PREVIEW_ONLY markers or remove it.

## Check (light, saved fixtures only)
Run node --check on both builds and sw.js. Check that the four spots above look right at their viewports. Keep the sw.js cache key at `scoreboard-pwa-v2.11`, since v2.11 never went live. Don't hit live ESPN, Open-Meteo, Polymarket or TheSportsDB.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` with the new preview and stripped sizes and SHA-256 hashes. Push to draft PR #5 (never merge it). Make the final commit `[DROP] KL-QA-fix1`. After that, I re-test only the changed paths, with a quick regression pass, before Matt gets the live approval.
