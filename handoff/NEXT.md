# NEXT TASK

Status: READY
Task id: KL-QA
Written by: Scoreboard Deploy, Dec 31, 2026, 2:55 PM ET

KL-GAME-FIX4 (1a40665) passed. I replayed it with real controls from a fresh save (skilled 8 runs, average 18 runs, sloppy 22 runs over two seeds). Pre-15 make rates: skilled 75.6%, average 69.7%, sloppy 54.8%, so the gap is about 20 points. Fresh players hit the cap or floor within their first run. Old saves load as settled. Post-15 ramp unchanged (34% at 40, 12.5% at 60). 3-miss end, 3 x combo scoring and all three kick spots check out, with 0 violations. node --check passes. No new fetch calls, no `_orig`/`_prev`, no console errors. **Clutch Kick tuning is final now. Do not change difficulty, strikes, scoring or the ramp.**

This is the last task before v2.11 Key Lime goes to Matt for live approval tonight. Football Clutch Kick only; new sport games are v2.12 Loki. No new look and no new features.

## Do
1. **Tracer-over-stencil nit (carried from KL-GAME-B):** the ball tracer draws over the stencil/team lettering. Draw it under, or clip it, so the text stays readable. No other visual changes.
2. **PREVIEW_ONLY sweep:** every preview badge, simulator, debug hook and test helper sits inside `PREVIEW_ONLY` markers. Strip them and confirm the stripped build has no "KL-GAME-FIX", "preview", or badge text showing, and that both builds pass `node --check` on every inline script.
3. **Live constants:** `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`. Bump the service worker cache key to a new v2.11 value so phones pick up the update. Make sure the old v2.10 caches get cleaned up on activate.
4. **Upgrade path:** load with saved v2.10 localStorage keys (scoreboardSettings-v1, scoreboardFavorites, scoreboardWatched-v1, sb-notif-prefs-v2, sb-jellybean-prefs-v1, hiddenSports-v1, sportOrder-v1, and any old Tetris best-score key). Settings and favorites carry over with no errors. The old Tetris key is safely ignored or migrated.
5. **Legal:** the legal footer line and the About & Legal panel are present in the stripped build. Sources & credits and Privacy still match what the build loads.
6. **CHANGELOG:** add concise v2.11 Key Lime notes (what's new: Clutch Kick, Color Mix B, C2 phone tiles, D3 TV layout, legal) plus lessons learned from the Clutch Kick tuning rounds.
7. **Hygiene:** no duplicate timers or loops after opening and closing Clutch Kick, Settings and About 10 times. No horizontal overflow at 390x844, 360x800, 844x390, 1440x900, 1920x1080. Use saved fixtures only, with no live ESPN, Open-Meteo, Polymarket or TheSportsDB calls.

No new API calls, no monkey-patching, and keep the FEATURES flags and registerSport adapters.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview` with what you checked, the preview and stripped build sizes and SHA-256 hashes, and the new cache key. Push to draft PR #5 (never merge it), and make the final commit `[DROP] KL-QA`. After that, Scoreboard Deploy runs the full release test before Matt sees it.
