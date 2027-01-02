# Changelog

## v2.11.3 · Key Lime (2027-01-01)

- **Quad Wall sport grouping and sport-tab filtering:** Each sport now stays together under its own label. A single-sport tab, including its featured games and Jumbotron, shows only that sport; mixed sports remain available in Live → All Live and Jumbotron's All filter. Cache key bumped to scoreboard-pwa-v2.11.3.
- **Bug:** The v2.11.1 dense mid-width grid split a sport group and placed its leftover games under the featured game of another sport. The board and Jumbotron also collected games from every cached sport regardless of the selected tab.
- **Lesson:** Fill empty space by stretching intact sport groups, never by moving a game out of its sport group. Filter games by the selected sport at data collection, before choosing featured games or fillers, and test both mixed All views and switching between single-sport tabs.

## v2.11.2 · Key Lime (2027-01-01)

- **Jumbotron / Quad Wall / F1 review fixes + phone board fixes (`KL-JUMBO-B-fix1`):** Unclipped the F1 card drive bar, wrapped football play text to two lines, filled the J5 phone-portrait field, kept `✕ Close` on-screen, stopped logo/score overlap, preserved crawl position across re-renders, and let Quad Wall pick up live games as they load. Phone C2 cards now fit kickoff times, rank CFP games above regular bowls, show TBD instead of fake midnights, keep time windows chronological, label playoff games on phone cards, D3, and Jumbotron, tighten card spacing, add team color wash, and fix Game Leaders / streak / milestone text. Featured and bubbled games prefer live and today, with one appearance per team up top. Cache key bumped to `scoreboard-pwa-v2.11.2`.

## v2.11.1 · Key Lime (2026-12-31)

- **Desktop D3 Layout Hotfix (`KL-HOTFIX1`):** Filled the empty gap beneath the Featured card at mid desktop widths (`900–1399px`) with a dense balanced grid, merged single-game sports into a shared card grid while keeping sport section headers for 2+ live games, moved the slim finals/upcoming rail strip cleanly to the bottom of the board with zero duplicate finals, raised desktop bottom padding to full measured dock height (`--dock-h-full`) + safe-area so the floating sport dock never covers content, and bumped the PWA cache key to `scoreboard-pwa-v2.11.1`.

## v2.11 · Key Lime (2026-12-31)

### What's New
- **Clutch Kick Mini-Game (replaces Tetris):** Original 1-button stadium field goal game (`Aim → Power`) built on a reusable sport-agnostic timing engine (`FEATURES.clutchKick`, `registerFeature('clutchKick', api)`). Features endless 3-strike runs, uncapped `3 × combo` scoring, varied Left/Middle/Right hash spots, football-only favorite/featured team accents, honest weather-estimated wind (`EST`) with a light aim-meter hint, 300 ms phase lockout & key-repeat guard, portrait/landscape phone (`844×390`) & 75" TV layouts, full keyboard/TV-remote `OK`/`Space` play, and on-device save persistence (`sb-clutch-kick-v1`).
- **Color Mix B Visual Identity:** Dark obsidian cards (crisp white in Daylight) framed by bold team-colored side rails, sculpted proportional win-chance bars, and calm odds-driven outer state auras (Gold = close/crunch, Violet = live upset, Green = heavy favorite; zero glow when no odds are loaded). Spoiler Shield finals flatten immediately to neutral slate rails across Cards, Board, and D3 TV.
- **Phone Upcoming Tiles (C2):** Compact 2-column upcoming grid topped by an oversized diagonal hero face-off, ranked by unified game importance with honest plain-language reasons and zero duplicate cards.
- **75-Inch TV Stadium Layout (D3):** Full-viewport widescreen board pairing a Featured Hero card with balanced sport-grouped columns and a bottom rail, using shared live/upcoming ranking, smooth non-disruptive updates, and fresh Final Whistle overlays.
- **About & Legal Panel:** Always-visible footer notice (`#app-disclaimer`) and full `About & Legal` modal (`#legal-modal`, accessible from footer and Settings) covering non-affiliation, trademarks, audited Sources & Credits, odds notice, and on-device Privacy.
- **Live Snapshot Freshness & Stability:** Shared 3-minute snapshot freshness guard (`window.__snapshotFresh`) stops stale "Final Whistle" popups and 60s Live grace after reopening the app hours later, while fresh `< 3 min` `in → post` transitions now render cleanly on both `#list` cards and D3 desktop tiles (and removed a dead `spotOpen` reference in `__v3RecordDelta`).
- **PWA Cache Update:** Bumped service worker cache key to `scoreboard-pwa-v2.11` with automatic cleanup of older `v2.10` / `v2` caches on activate.

### Lessons Learned from Clutch Kick Tuning (`KL-GAME-B` → `KL-GAME-FIX4`)
1. **Bound the adaptive floor & cap before tuning step size:** Leaving the adaptive range too wide let skilled players (`~25 ms`) overshoot into sub-50% difficulty at the cap while sloppy players (`~190 ms`) drifted above 85% at the floor. Narrowing the pre-15 floor (`0.02`) and cap (`0.98`) toward the middle locked every player inside **51–75%** at all reachable skill values and opened a clean **~20-point skill gap** (`~73–75%` skilled, `~60–66%` average, `~51–55%` sloppy).
2. **Decay step size by lifetime pre-15 kicks:** A single fixed step size is either too slow for fresh players (50+ kicks to settle) or too twitchy for settled players (a lucky 13-make streak throwing an average player out of band). Persisting `pre15Kicks` in `sb-clutch-kick-v1` (defaulting legacy saves to `40`) gave fast convergence in the first ~10–15 kicks while keeping settled runs calm against hot/cold streaks.
3. **Ramp post-15 difficulty from each player's own make-15 parameters:** Clamping to skilled-level targets at `m >= 15` created a harsh cliff for average/sloppy players. Interpolating smoothly from each player's current make-15 parameters toward the make-40 (`<50%` skilled) and make-60 (`~10%` floor, never `0%`) targets removed the cliff while preserving the rare late-run tail.
4. **Input hygiene & canvas layer order matter on real devices:** Enforcing a 300 ms phase lockout and ignoring `event.repeat` prevented accidental phase skips on touch and TV remotes, and drawing all stage typography (end-zone stencil, wing ribbon labels, attempt-line pill) *after* the flight tracer and football guarantees text stays 100% readable mid-flight across `390×844`, `844×390`, and `1920×1080`.
