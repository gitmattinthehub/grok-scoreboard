# Antigravity Preview Progress (`ag-preview`)

## Options for Matt

### `KL-JUMBO-R` Refinement Mockups (Matt's Picks: `J5` Stadium LED, `Q4` Bold Split, `F1` Card Drive Bar)
Saved in `handoff/mockups/KL-JUMBO-R/` (`12` polished PNGs — **zero changes to `index.html`, `sw.js`, or `CHANGELOG.md`**; **zero live API calls**).

#### 1. `J5` Stadium LED (Jumbotron)
- **Football (`BAY 0 – MIZ 7, Q2 10:08, Red Zone` + fixed NFL/NBA rail):**
  - `J5-phone.png` (`390×844`) — Portrait phone inside the glowing circular stadium bulb bezel, using a crisp **solid digital font fallback** below `400px` (zero blur/moiré), full 10-yd field, box score, win probability, play-by-play crawl, fixed NFL Ravens–Bengals card, and `>=44px` `✕ Close` button.
  - `J5-phone-land.png` (`844×390`) — Phone landscape side-by-side J5 Stadium LED hero + compact NFL Ravens–Bengals rail card with zero overflow or clipped pills.
  - `J5-desk.png` (`1280×800`) & `J5-tv.png` (`1920×1080`) — Full stadium housing with evenly spaced circular team/gold LED bulbs, razor-sharp beveled vector **7-segment stadium LED score digits** (`0 : 7`, zero blur or moiré, couch-readable on a 75" TV), rich Baylor Green vs Missouri Gold floodlight halves, 120-yd labeled football field (`10..50..10` centered dead-on, yellow `2nd & 6` line, possession arrow, legend), linescore + win-probability bar inside the LED frame, bottom play-by-play crawl, fixed colored NFL & NBA rail cards, and big `✕ Close [Esc]` button.
- **Non-Football (`NBA: LAL 98 – BOS 101, Q4 2:18, Crunch Time` + fixed NHL/NFL rail):**
  - `J5-nba-desk.png` (`1280×800`) & `J5-nba-tv.png` (`1920×1080`) — Proves J5 Stadium LED across non-football sports: Lakers Purple/Gold vs Celtics Green floodlight halves & stadium bulbs, crisp 7-segment `98 : 101` LED digits, mini NBA court + `BOS 8–2 RUN` callout, live stat leader chips (`L. James 28 pts, 9 ast`, `J. Tatum 34 pts, 8 reb`), Q1–Q4 linescore + win-probability bar, play-by-play crawl, fixed NHL Bruins–Leafs & NFL Ravens–Bengals rail cards, and `✕ Close [Esc]`.
- **Build behavior notes (locked for implementation once Matt OKs):**
  - Play-by-play crawl pauses automatically on `:hover` / `:focus-within` and renders static under `@media (prefers-reduced-motion: reduce)`.
  - Stadium bulb chase animation is subtle and completely disabled under `@media (prefers-reduced-motion: reduce)`.
  - `✕ Close [Esc]` also closes via `Escape`, outside-content click, and TV-remote Back, returning keyboard focus to the opener card.

#### 2. `Q4` Bold Split (Quad Wall 2×2)
- `Q4-4up-desk.png` (`1280×800`) & `Q4-4up-tv.png` (`1920×1080`) — 4 live games across CFB, NFL, NBA, and NHL; edge-to-edge 50/50 team-color splits, giant logo watermarks, massive glowing scores, authentic black-and-gold NHL Bruins crest, crisp bottom story strips, zero clipped text, and `✕ Close [Esc]`.
- `Q4-3live-desk.png` (`1280×800`) — **3 live games + 4th slot auto-filled with an `UP NEXT` countdown tile (`DEN @ OKC · Tipoff in 22m · TNT`)** — zero empty quadrant.
- `Q4-2live-desk.png` (`1280×800`) — **2 live games + bottom slots auto-filled with `RECENT FINAL` (`KC 31–28 BUF · OT`) and `UP NEXT` (`DEN @ OKC · 22m`)** — zero empty quadrants.

#### 3. `F1` Card-Size Football Drive Bar (Audit Fixes Carried)
- `F1-phone.png` (`390×844`) & `F1-desk.png` (`1060×640`) — True card widths for **CIN ball, 1st & 10 at BAL 16** (plus **BAY @ MIZ** left-attack check on phone).
  - **Audit fix 1 (1-line chips):** `● NFL · Q4 · 1:42`, `🔥 RZ · CIN BALL` / `🔥 RED ZONE · CIN`, and `CBS` stay strictly on **one single row** with zero wrapping on phone and desktop.
  - **Audit fix 2 (legible dimmed yard numbers on phone):** Colliding yard numbers (`20` / `10`) dim to `0.64` opacity with a dark stroke halo and sit cleanly along the bottom edge (`H-6`) below the ball marker (`0.44*H`), staying readable on `390px` phones with zero collision.

---

### Previous Round: `KL-JUMBO-OPT` (Initial 24 Options — Superseded by `KL-JUMBO-R`)
- Static mockups remain archived in `handoff/mockups/KL-JUMBO-OPT/` (`J1`–`J5`, `Q1`–`Q4`, `F1-card`). Matt selected **`J5` + `Q4` + `F1`**.

---

## Completed Tasks

### `KL-JUMBO-B` — Done (2026-12-31)
- **Status:** DONE — **v2.11.2 · Key Lime (`J5` Stadium LED Jumbotron + `Q4` Bold Split Quad Wall + `F1` Card Drive Bar + all 3 audit fixes) built and verified with `node --check`**, ready for Scoreboard Deploy testing and live push.
- **Base:** `ag-preview` at `b04668a` (`KL-JUMBO-R`; live `main` at `c9b1a0a`; `origin/handoff` at `b859ffe`).
- **Final `index.html` Metadata (verified after final edit):**
  - **Preview build (`index.html`):** `2,097,028` bytes · `38,855` lines · SHA-256 `317f491f78ce106e85eb145b2ec78104f959fb2e1c3b572816c905d0918fe36d`
  - **`PREVIEW_ONLY`-stripped build:** `2,094,552` bytes · `38,790` lines · SHA-256 `78b88fa263bf69f07055f2be807238393cc76595ef6092b1ca3df68fddb88f48`
  - **Service Worker (`sw.js`) Cache Key:** **`scoreboard-pwa-v2.11.2`** (bumped from `scoreboard-pwa-v2.11.1`, `node --check` PASS)
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11.2'`, `APP_CODENAME = 'Key Lime'`, `IS_PREVIEW_BUILD = false`
- **What Was Built (Matching `handoff/mockups/KL-JUMBO-R/` + All 3 Audit Fixes):**
  1. **`J5` Stadium LED Jumbotron (`tileHTML`, `jbBulbFrameHTML`, `jbLedDigitsSVG`, `jbSportStripHTML`, `jbCrawlHTML`):**
     - Circular team/gold LED bulb housing bezel with subtle opacity-only chase (disabled under `prefers-reduced-motion` and `data-motion="off"`).
     - Razor-sharp beveled vector 7-segment LED digits (`>400px`) with faint unlit ghost segments, falling back cleanly to a crisp solid bold digital font below `400px` (`@media (max-width: 400px)`).
     - Rich two-half ESPN team-color floodlight backdrop, team logos/records/timeouts, box score (linescore) + win-probability bar inside the LED frame, sport-specific strips for **every sport** (true 120-yd football field, broadcast mini NBA court, NHL rink with power-play tag, MLB bases/count HUD, generic HUD fallback), and GPU `transform`-only Play-by-Play crawl (pauses on `:hover` and `:focus-within`, static under `prefers-reduced-motion`).
     - Fixed vivid right-rail cards (zero empty tall body) and responsive phone landscape (`844×390`) layout.
     - **Audit Fix #1 (J5 phone portrait):** Eliminated dead vertical gap between team row and field (`flex: 0 0 auto` on `.jb-j5-match`), raised phone field height (`viewH: 88`, `min-height: 82px`), and increased yard numbers (`14.5px`) + yellow down-and-distance pill (`11.2px`) for crystal-clear `390px` readability.
     - **Audit Fix #2 (J5 desktop/TV dead-on yard centering):** Centered every 10-yard number (`10 20 30 40 50 40 30 20 10`) exact dead-on its line (`x = 50 + yd * 5`, `text-anchor="middle"`, `letter-spacing="0"`, symmetric sans-serif) on true 120-yd proportions (`10-yd` EZ + `100-yd` field + `10-yd` EZ) with exact ball placement.
  2. **`Q4` Bold Split Quad Wall (`quadTileHTML`, `q4WatermarkHTML`, `collectRecentFinals`):**
     - Edge-to-edge 50/50 ESPN team-color split per quadrant, giant centered glowing scores, team names/records anchored in bottom corners, bottom story bar, and Spoiler Shield support on `FINAL` tiles.
     - **Audit Fix #3 (Real ESPN logo watermarks):** Renders real ESPN team logos from `t.logo` (`espnImg(t.logo, 320)`) as `.jb-q4-wm-img` watermarks, falling back to `.jb-q4-wm-fb` abbreviation ONLY if missing or `onerror`.
     - **Zero empty quadrants:** Auto-fills remaining slots when only 1, 2, or 3 live games match using existing in-memory `Up Next` countdown tiles and `Recent Final` tiles (zero new API calls).
  3. **`F1` Card Drive Bar (`window.__f1FieldSVG`, `window.__v3TurfHTML`, D3 `renderFeaturedHTML` & `renderGroupCardHTML`):**
     - True 120-yd SVG field on every live football card (mobile/C2 and desktop D3), dead-on centered 10-yd lines, legible dimmed colliding yard numbers (`0.66` opacity + dark stroke halo seated below ball), yellow 1st-down line + pill, possession arrow, offense-color drive shading + Red Zone (`≤20`) tint + compact legend, single-row header chips, and 2-line wrapped football `.live-line` play text.
  4. **Always-Visible `✕ Close [Esc]` + Focus Trap:**
     - `>=44px` high-contrast `.jb-close-easy` button in the Jumbotron toolbar plus a floating `.jb-close-float` fallback whenever `.jb-bar-wrap` hides in idle/Bar Clean mode.
     - Closes cleanly on `✕ Close`, `Escape`, TV-remote Back (`BrowserBack`/`GoBack`/`XF86Back`/`461`/`10009`/non-input `Backspace`), and clicking outside Jumbotron content, returning keyboard focus to the opener while keeping the `KL-QA-fix2` focus trap & arrow-key navigation intact.
  5. **Release files:** Bumped `APP_VERSION` to `2.11.2`, `sw.js` to `scoreboard-pwa-v2.11.2`, added `v2.11.2 · Key Lime` to `CHANGELOG.md`, and updated the `PREVIEW_ONLY` badge to `v2.11.2 · Key Lime · KL-JUMBO-B`.
- **Guardrails & Checks:** `node --check` **PASS** on preview (`2/2`), stripped (`2/2`), and `sw.js`; CSS braces balanced (`6606/6606`); `PREVIEW_ONLY` `5/5` (`0` strip leaks); `fetch(` = `5`; `backdrop-filter` = `61`; `_orig`/`_prev` = `2`; zero audio; transform/opacity-only animations.

---

### `KL-JUMBO-R` — Done (2026-12-31)
- **Status:** DONE — **12 refined static offline PNG mockups rendered & visually verified in `handoff/mockups/KL-JUMBO-R/`** (refinement mockups only: `0` edits to `index.html`, `sw.js`, or `CHANGELOG.md`; `0` live API calls).
- **Base:** `ag-preview` at `83b1c6b` (`KL-JUMBO-OPT`; live `main` at `c9b1a0a`; `origin/handoff` at `a79672a`).
- **Deliverables (`12` PNGs):**
  - `J5-phone.png`, `J5-phone-land.png`, `J5-desk.png`, `J5-tv.png` (Football J5 Stadium LED)
  - `J5-nba-desk.png`, `J5-nba-tv.png` (NBA non-football J5 Stadium LED)
  - `Q4-4up-desk.png`, `Q4-4up-tv.png`, `Q4-3live-desk.png`, `Q4-2live-desk.png` (Q4 Bold Split with 4-live, 3-live auto-fill, and 2-live auto-fill)
  - `F1-phone.png`, `F1-desk.png` (F1 Card Drive Bar carrying single-line chip & legible dimmed yard-number audit fixes)
- **Visual QA:** Inspected all 12 PNGs via `view_file`; caught and fixed minor phone portrait/landscape header & team-name spacing on `J5-phone.png` and `J5-phone-land.png`, then re-verified zero clipping, zero overlap, crisp vector 7-segment LED digits (`>=400px`) with clean solid digital fallback (`<400px`), legible dimmed yard numbers on `390px` phone, single-line header chips, and always-visible `>=44px` `✕ Close` button across every viewport.

---

### `KL-JUMBO-OPT` — Done (2026-12-31)
- **Status:** DONE — **24 static offline PNG mockups rendered & visually verified in `handoff/mockups/KL-JUMBO-OPT/`** (OPTIONS-only task: `0` edits to `index.html`, `sw.js`, or `CHANGELOG.md`; `0` live API calls).
- **Base:** `ag-preview` at `89ab4af` (`KL-HOTFIX1`; live `main` at `c9b1a0a`; `origin/handoff` at `1891a22`).
- **Deliverables (`24` PNGs):**
  - `J1`–`J5` × `phone` (`390×844`), `desk` (`1280×800`), `tv` (`1920×1080`) = `15` PNGs.
  - `Q1`–`Q4` × `desk` (`1280×800`), `tv` (`1920×1080`) = `8` PNGs.
  - `F1-card.png` (`980×640`) = `1` PNG.
- **Visual QA:** Inspected rendered PNGs across phone, desktop, TV, and `F1-card.png`; verified zero clipped logos/text, zero label collisions on 120-yd fields, distinct black-and-gold NHL Bruins vs green NBA Celtics crests, always-visible `>=44px` `✕ Close [Esc]` button on all new options (`J2`–`J5`, `Q2`–`Q4`), and non-overlapping option caption footer bar.

---

### `KL-HOTFIX1` — Done (2026-12-31)
- **Status:** DONE — **v2.11.1 · Key Lime desktop D3 layout hotfix ready for Scoreboard Deploy** (no new look, no new features, no new API calls; Clutch Kick & phone C2 layouts untouched; verified offline on the stripped build across `1024×768`, `1280×800`, `1440×900`, `1920×1080`, and `390×844`)
- **Base:** `ag-preview` at `5f44c83` (`KL-QA-fix2`; live `main` at `85817b8`)
- **Final `index.html` Metadata (verified after final edit):**
  - **Preview build (`index.html`):** `2,041,659` bytes · `37,505` lines · SHA-256 `2c0f14ae729be356aa9211ab38559d2dbeecae1308ac7cfba8cff3b457679ed0`
  - **`PREVIEW_ONLY`-stripped build:** `2,039,183` bytes · `37,440` lines · SHA-256 `9deb1b7e98a2081072454dceda2c7a6c2b231eccade61ad19e221412c7daca5b`
  - **Service Worker (`sw.js`) Cache Key:** **`scoreboard-pwa-v2.11.1`** (bumped from `scoreboard-pwa-v2.11`, `node --check` PASS)
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11.1'`, `APP_CODENAME = 'Key Lime'`, `IS_PREVIEW_BUILD = false`
- **All 4 Desktop D3 Fixes + Patch Items Completed:**
  1. **No empty gap under Featured (`900–1399px` & `1440×900` / `1920×1080`):** Replaced the mid-width single-column `.d3-groups` stack and `.d3-feature { align-self: start; }` override with dense balanced D3 grids (`.d3-mid-dense`, `.d3-mid-cols`, `.d3-dense-2`, `.d3-dense-3`, `grid-auto-flow: dense`, trailing odd cards span full width) and moved the portrait-tablet 1-col stack breakpoint from `1023px` down to `899px`. At `1024×768` and `1280×800`, next-most-important games flow directly beside and underneath Featured with `0px` empty space; at `1440×900` and `1920×1080`, Featured + 2 single-game cards align in a balanced 3-col row (or Featured stretched beside multi-game groups).
  2. **Merged single-game sports (`buildD3Plan`, `renderD3HTML`):** Split `rightItems` into `multiGroups` (`items.length >= 2`, keeping `.d3-group` + `.d3-gh` headers) and `singleItems` (`items.length === 1`, merged into one shared normal-card grid with each card's own sport label in `.d3-live`, eliminating wasted 1-game sport sections).
  3. **Slim bottom finals/upcoming strip + zero duplicates (`renderD3HTML`, `paintD3Board`, `pruneDuplicateCardsAndEmptyHeaders`):** Separated `.d3-rail-wrap` from `.d3-board` and appended it at `#list` `beforeend` (after any remaining `Recent results` / `Upcoming` cards, never wedged in the middle). Strengthened `activeIds`/`allKeys` dedupe, added post-render duplicate card + orphaned header pruning, removed orphaned `.jb-empty-next` placeholders when D3 covers all active games, and tightened `.d3-rsrow` tracks so team abbreviations never truncate (`abbrClips = []`).
  4. **Floating sport dock bottom clearance (`--dock-h-full` + desktop `padding-bottom`):** Tracked full untucked floating dock height in `--dock-h-full` inside the `header` ResizeObserver and updated `@media (min-width: 960px)` body `padding-bottom` to `calc(var(--dock-h-full, var(--dock-h, 128px)) + 28px + env(safe-area-inset-bottom))` (with `+ 72px` for pin pill / A2HS) so neither Recent Results, the bottom rail, nor the legal footer ever sits under the dock.
  5. **Release files:** Bumped `sw.js` `VERSION` to `scoreboard-pwa-v2.11.1`, added the `v2.11.1 · Key Lime` patch entry in `CHANGELOG.md`, and updated the `PREVIEW_ONLY` badge to `v2.11.1 · Key Lime · KL-HOTFIX1`.
- **Offline Verification Results (Stripped Build, Saved Fixtures Only — Zero Live API Calls):**
  - **Matt's mix (Featured CFB + 1 NHL + 1 NBA live + finals + upcoming) at `1024×768`, `1280×800`, `1440×900`, `1920×1080`:** `groupHdrs = []` (1-game sports merged), `emptyUnderFeatPx = 0`, `overlaps = 0`, `railAfterRec = true`, `dupes = []`, `dockClearListPx = +99px`, `dockClearFooterPx = +48px`, `hasOrphanNext = false`, `abbrClips = []`, `overflow = 0`, `errors = []`.
  - **3+ live games in one sport (Featured NFL + 3 live NFL + final + upcoming) at `1024×768`, `1280×800`, `1440×900`, `1920×1080`:** `groupHdrs = ["NFL · 3 live games"]`, `emptyUnderFeatPx = 0`, `overlaps = 0`, `railAfterRec = true`, `dupes = []`, `dockClearListPx = +99px`, `dockClearFooterPx = +48px`, `overflow = 0`, `errors = []`.
  - **Phone C2 (`390×844`):** `d3Visible = false`, `cardCount = 5`, `overflow = 0`, `errors = []`.
  - **Guardrails:** `node --check` PASS (preview, stripped, `sw.js`); CSS braces balanced (`6451/6451`); `0` strip leaks; `fetch(` = `5`; `backdrop-filter` = `61`; `_orig`/`_prev` = `2`.

---

### `KL-QA-fix2` — Done (2026-12-31)
- **Status:** DONE — **Jumbotron keyboard focus now survives every re-render** (verified offline on the stripped build across `1920×1080` and `1440×900`, opened via both click and Enter; Clutch Kick tuning untouched, `sw.js` cache key kept at `scoreboard-pwa-v2.11`, zero new features, looks, or API calls)
- **Base:** `ag-preview` at `c556496` (`KL-QA-fix1`)
- **Final `index.html` Metadata (verified after final edit):**
  - **Preview build (`index.html`):** `2,032,480` bytes · `37,285` lines · SHA-256 `a4f0cab5fe2b7c005bb3a4b3e93e93a14cc4b056b1ecd9b090674e5d3fa3e883`
  - **`PREVIEW_ONLY`-stripped build:** `2,030,006` bytes · `37,220` lines · SHA-256 `f5a8807af50e62ec260f92b392d6624b13783564fdd2f29fe2cfa01fc9e87259`
  - **Service Worker (`sw.js`) Cache Key:** **`scoreboard-pwa-v2.11`** (unchanged, `node --check` PASS)
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`, `IS_PREVIEW_BUILD = false`
- **Fix Completed & Verified (Saved Offline Fixtures Only — Zero Live API Calls):**
  - **Root cause:** `openJumbotron()` called `jbFocusFirst()` and then `startJbPoller()` → `jbPollSlot()`, whose async fetch finished ~300 ms later and called `renderJumbotron()`. Replacing `root.innerHTML` inside `renderJumbotron()` disconnected the focused button (`[data-jb-wall="hero-rail"]`), dropping `document.activeElement` to `<body>` across all render paths (`jbPollSlot`, `uiTimer`, `registerPostRenderHook`, `fullscreenchange`, and toolbar clicks).
  - **Fix (`renderJumbotron`, `jbFocusSel`, `jbRestoreFocus`, `keydown`, `focusin`):**
    - Capture the focused control's stable `data-jb-*` selector (`jbFocusSel`) at the start of `renderJumbotron()` (and track `jbLastFocusSel` on `focusin` inside `#jb-root`, cleared on `closeJumbotron()`).
    - Synchronously call `jbRestoreFocus(_focusSel)` right at the end of `renderJumbotron()` (after `root.innerHTML` and `syncJumbotron`): if `document.activeElement` fell back to `<body>` or outside `#jb-root`, restore focus to the matching control or fall back to `jbFocusFirst()`.
    - Added TV-remote `ArrowRight` / `ArrowDown` / `ArrowLeft` / `ArrowUp` focus cycling strictly inside `jbFocusable()` while `S.open` is true, keeping `Tab` / `Shift+Tab` trap and `Escape` close/restore intact.
    - Updated `PREVIEW_ONLY` badge label to `v2.11 · Key Lime · KL-QA-fix2` (`0` leaks on strip).
  - **Verification (stripped build, ~280 ms delayed mock ESPN poll so `jbPollSlot()` re-render fires during the 2.5 s window):**
    - **`1920×1080` (click & Enter) & `1440×900` (click & Enter):** 2.5 s after opening, `document.activeElement` stays inside `#jb-root` (`BUTTON[data-jb-wall="hero-rail"]`), stays inside `#jb-root` through `ArrowRight`/`ArrowDown`/`ArrowLeft`/`ArrowUp` (`3` distinct controls visited), **30 `Tab`s**, and **12 `Shift+Tab`s**; `Escape` closes `#jb-root` and restores focus to `#jb-dock-btn`.
    - **Guardrails:** `node --check` PASS on preview, stripped, and `sw.js`; `strip leaks = 0`; `fetch(` = `5`; `backdrop-filter` = `61`; `_orig`/`_prev` = `2`; `0` console/page errors.

---

### `KL-QA-fix1` — Done (2026-12-31)
- **Status:** DONE — **All 6 release-test polish items fixed and verified offline on the stripped build** (Clutch Kick tuning untouched from final passed `KL-GAME-FIX4` `1a40665`; `sw.js` cache key kept at `scoreboard-pwa-v2.11`; zero new features, looks, or API calls)
- **Base:** `ag-preview` at `5dc116d` (`KL-QA`)
- **Final `index.html` Metadata (verified after final edit):**
  - **Preview build (`index.html`):** `2,029,525` bytes · `37,202` lines · SHA-256 `43a0fbd27b625a947fa4b78500af82bd6c48387e7a6131522547ba38306bdcbd`
  - **`PREVIEW_ONLY`-stripped build:** `2,027,051` bytes · `37,137` lines · SHA-256 `946f3dea41382854174f7684cd3194a369568365b93cb4023f40ece5c789e7b6`
  - **Service Worker (`sw.js`) Cache Key:** **`scoreboard-pwa-v2.11`** (unchanged, `node --check` PASS)
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`, `IS_PREVIEW_BUILD = false`
- **All 6 Items Fixed & Verified (Offline Fixtures Only — Zero Live API Calls):**
  1. **Stale Final Whistle after an offline gap (`_coreRefresh`):** Guarded `_freshSnap`, `updated = new Date()`, and `markSnapshotFresh(updated.getTime())` with `_gotFreshData = replaced > 0`, and moved `markSnapshotFresh` **after** `render()` so an offline refresh (`replaced === 0`) never marks a stale snapshot fresh and the first real reconnect refresh processes post-gap transitions silently (clearing any lingering `laFinal`/`laRuns` state). Verified offline on `390×844` and `1920×1080` (tab hidden → +4h clock shift → visible while offline → reconnect `in → post` → **`fwCount = 0`, `laFinalSize = 0`**; subsequent +15s fresh `in → post` → **`fwCount = 1`, `laFinalSize = 1`**).
  2. **`CLOSE GAME` smart-tab overlap (`390×844`, `360×800`):** Added mobile `@media (max-width: 639px)` spacing rules for `article.game + article.game.has-smart-tab` (`26px`) and `article.game[data-evt] + article.game.has-smart-tab` (including `.live-spotlight` variants, `40px`) so a card's hanging smart tab clears the previous card's bottom `NEW YEAR` `.evt-pill`. Verified at `390×844` and `360×800`: **`gapPx = 34.2px`** (zero overlap), `0px` horizontal overflow.
  3. **D3 rail + Spoiler Shield (`1920×1080`):** Fixed `.d3-logo:has(img) i { display: none; }` (removing ghost monogram overlap over loaded team logos), tuned `.d3-rail` / `.d3-rt` / `.d3-rsrow` column tracks (`minmax(min(100%, 400px), 1fr)` / `minmax(178px, 44%) minmax(0, 1fr)` / `32px minmax(32px, auto) minmax(0, 1fr) auto`), guarded leader chips with `!spHidden` across Featured/Group/Rail tiles, added non-empty matchup/venue fallbacks so no rail tile renders sparse/nearly empty, and wired tap-to-reveal for `.d3-tile[data-jb-spoiler-reveal]` in the capture-phase Spoiler Shield handler + `revealFinal`. Verified at `1920×1080` with `spoilerGlobal: true`: 4 rail tiles (`467px` wide each), `0` logo/abbr/score overlaps, `monoDisplay = 'none'`, `"Final score hidden"` untruncated (`headlineTruncated = false`), minimal final tile displays `"Commanders at Giants"` cleanly, and first tap reveals scores (`27`, `24`) without opening detail modal.
  4. **Pulse clipping (`390×844`, `360×800`):** Added `padding-right: 18px` and a soft right-edge alpha fade (`mask-image` / `-webkit-mask-image`) on `.jb-sp-track` plus `margin-left: 2px` on `.jb-sp-x` so overflowing `.jb-sp-item` pills fade smoothly instead of colliding with the dismiss `×` button (`gapToDismissPx = 10px`, `0px` horizontal overflow).
  5. **Jumbotron keyboard focus (TV remote):** Saved opener element on `openJumbotron`, focused the first visible control inside `#jb-root` via `jbFocusFirst()` on open, preserved focus across 4s re-renders, added `Tab` / `Shift+Tab` focus trap inside `#jb-root` while open, and restored focus to opener on `Escape`/close. Verified at `1920×1080`: open focuses inside `#jb-root`, `Shift+Tab` wraps to last focusable inside `#jb-root`, `Tab` wraps back to first focusable, and `Escape` closes `#jb-root` and returns focus to `#jb-dock-btn`.
  6. **Strip leftovers:** Moved `#util-row .kl-prev-wrap` mobile rule into the `PREVIEW_ONLY` CSS block, wrapped `__klPersonal._triggerCatchupForTest` in `/* PREVIEW_ONLY_START */ ... /* PREVIEW_ONLY_END */`, and updated the preview badge to `v2.11 · Key Lime · KL-QA-fix1`. Verified on stripped build: `PREVIEW_ONLY_START/END` = `5/5` in preview → `0/0` stripped; `0` leaks for `kl-prev-wrap`, `kl-prev-badge`, `_triggerCatchupForTest`, `KL-QA-fix1`, `KL-QA`, `PREVIEW_ONLY`, `_debugKick`, `_simScore`, `tetris`.
- **Guardrails:** `node --check` PASS on preview, stripped, and `sw.js`; CSS braces balanced (`6437/6437`); `fetch(` = `5`; `backdrop-filter` = `61`; `_orig`/`_prev` = `2`; `0` console/page errors; `0px` horizontal overflow on `390×844`, `360×800`, and `1920×1080`.

---

### `KL-QA` — Done (2026-12-31)
- **Status:** DONE — **v2.11 · Key Lime release candidate ready for Scoreboard Deploy final release test** (all 7 QA items verified offline against the stripped build with zero live API calls; Clutch Kick difficulty, strikes, scoring, and post-15 ramp untouched from passed `KL-GAME-FIX4` `1a40665`)
- **Base:** `ag-preview` at `1a40665` (`KL-GAME-FIX4`)
- **Final `index.html` Metadata (verified after final edit):**
  - **Preview build (`index.html`):** `2,025,400` bytes · `37,099` lines · SHA-256 `519840445bf0a64ae39ba152cda2e719ef22b639479dabd417ceae9d56362685`
  - **`PREVIEW_ONLY`-stripped build:** `2,023,345` bytes · `37,043` lines · SHA-256 `4e03c8644c40cfe03ea7eb1f3c4b188238ca30de9333f831870b4fe12410c0b2`
  - **Service Worker (`sw.js`) Cache Key:** **`scoreboard-pwa-v2.11`** (bumped from `scoreboard-pwa-v2`; `activate` cleans up all older `scoreboard-pwa-*` and `grok-scoreboard-*` caches)
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`, `IS_PREVIEW_BUILD = false`
- **All 7 QA Items Verified:**
  1. **Tracer-over-stencil nit:** Moved the remaining Step 3 cyan attempt-line yardage pill (`XX YD · MIDDLE`) into Step 7 alongside the wing LED ribbon labels and end-zone team nameplate (`C H I E F S`), so **100% of stage lettering/stencils draw after the flight tracer and football** with zero overlap from any hash or angle.
  2. **`PREVIEW_ONLY` sweep:** Wrapped Clutch Kick engine & API test helpers (`_setSkill`, `_setRunMakes`, `_setShotForTest`, `_engine`, `_testKick`) inside balanced `/* PREVIEW_ONLY_START */ ... /* PREVIEW_ONLY_END */` blocks (`4/4` total blocks), neutralized two internal `"KL-GAME-FIX"` code comments, and updated the preview badge to `v2.11 · Key Lime · KL-QA`. Verified on stripped copy: `previewOnly = 0`, `klGameFix = 0`, `klQa = 0`, `prevBadge = 0`, `debugHooks = 0`, `hasPrevBadge = false`, `hasPreviewWord = false`, `ckDebugExposed = false`; `node --check` **PASS** on preview (`2/2`), stripped (`2/2`), and `sw.js`.
  3. **Live constants & PWA cache bump:** Confirmed `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`; bumped `sw.js` `VERSION` to `'scoreboard-pwa-v2.11'` and expanded `activate` cleanup to delete any prior `scoreboard-pwa-*` or `grok-scoreboard-*` caches.
  4. **v2.10 → v2.11 upgrade path (offline stripped build):** Pre-seeded `scoreboardSettings-v1` (`oled` + `compact`), `scoreboardFavorites`, `scoreboardWatched-v1`, `sb-notif-prefs-v2`, `sb-jellybean-prefs-v1`, `hiddenSports-v1`, `sportOrder-v1`, and legacy Tetris keys (`sb-tetris-v1`, `sb-tetris-hi`, `tetrisBestScore`). Verified all settings, theme, compact density, favorites, watched games, notification/Jellybean prefs, hidden sports, and sport order carried over intact with `0` errors, while legacy Tetris keys were safely ignored.
  5. **Legal verification (stripped build):** Confirmed `#app-disclaimer` footer visible, `#legal-modal` opens/closes cleanly with all 7 sections (`About & Non-Affiliation`, `Trademarks`, `Data`, `Sources & Credits`, `Odds & Predictions`, `Privacy`, `No Warranty & Takedown Requests`), and audited all 20 external `https://` hosts in `index.html` 1-to-1 against `Sources & Credits` and `handoff/LEGAL.md`.
  6. **`CHANGELOG.md`:** Added concise `v2.11 · Key Lime` release notes (Clutch Kick, Color Mix B, C2 phone tiles, D3 TV layout, About & Legal, stale snapshot freshness fix, PWA cache bump) plus 4 concrete lessons learned from the Clutch Kick tuning rounds (`KL-GAME-B` → `KL-GAME-FIX4`).
  7. **Hygiene & 5-viewport overflow check (stripped build, saved offline fixtures only — zero live ESPN/Open-Meteo/Polymarket/TheSportsDB calls):**
     - Opened & closed **Clutch Kick**, **Settings**, and **About & Legal** **10 times each**: `ckOpenAfter10 = false`, `ckRafActiveAfter10 = false` (and `false` 250 ms later), `ckModalCount = 1`, `settingsModalCount = 1`, `legalModalCount = 1`, `intervalsBefore10 = 1 → intervalsAfter10 = 1` (zero leaked timers/loops/nodes).
     - **0px horizontal overflow** across all 5 viewports on both Board and Clutch Kick modal: `390×844` (`0 / 0`), `360×800` (`0 / 0`), `844×390` (`0 / 0`, `ckBtnBottom = 353 <= 390`), `1440×900` (`0 / 0`), `1920×1080` (`0 / 0`).
     - Guardrails: `node --check` PASS (preview, stripped, `sw.js`); CSS braces `6440/6440`; `fetch(` = `5`; `backdrop-filter` = `61`; `_orig`/`_prev` = `2`; `tetris` = `0`; `registerSport` = `5`; `0` console/page errors.

---

### `KL-GAME-FIX4` — Done (2026-12-31)
- **Status:** DONE (fast early skill convergence + bigger ~20-pt skill gap across `51–75%`, verified offline over 8-run fresh sessions & hot-streak check with zero live API calls)
- **Base:** `ag-preview` at `4cbcf61` (`KL-GAME-FIX3`)
- **Final `index.html` Metadata (verified via final script right before handoff):**
  - **Preview build:** `2,025,256` bytes · `37,094` lines · SHA-256 `df1b8058a3fa3b471b0a88f627292848b7ddcb376134f1ec360b6240f44b9702`
  - **`PREVIEW_ONLY`-stripped build:** `2,023,981` bytes · `37,058` lines · SHA-256 `67821c1f38e11dc32997b870c2c0d3b8171f51e31acb1b765ff6df1ed73ea559`
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`
  - **Strike rule (`3` total misses), post-15 ramp (`t40`/`t60`), pre-15-only history, legal footer/modal, and `KL-COLOR-B` preserved untouched.**
- **Fixes Completed (#1–#2):**
  1. **Fast early convergence + settled stability (`defaultSave`, `loadSave`, `adaptDifficulty`):**
     - Added lifetime pre-15 kick counter `pre15Kicks` to existing `sb-clutch-kick-v1` save (`defaultSave`: `skill: 0.50, pre15Kicks: 0`; old saves missing `pre15Kicks` load as `40`, treated as settled with gentle steps — verified `oldSavePre15 === 40`).
     - During early calibration (`pre15Kicks <= 14`), `adaptDifficulty` engages at `n >= 2` using the last-5 window with fast steps decaying smoothly from `±0.175` down to settled gentle steps (`+0.010` max up / `−0.018` max down outside `51–75%`, `±0.005` inside, `n >= 5`, `HISTORY_MAX = 12`) by `pre15Kicks = 36`. Fresh players enter `51–75%` around **kick 10–15**, while a settled Average player going **13-for-13** only shifts `0.420 → 0.512` and stays inside `51–75%` on the next run.
  2. **Bigger skill gap across the entire `51–75%` band (`getAttemptParams`):**
     - Narrowed pre-15 floor (`0.02`) and cap (`0.98`) toward the middle (`aimWindow 0.370 → 0.149`, `aimSpeed 0.80 → 1.81`, `powerWindow 0.346 → 0.169`, `powerSpeed 0.82 → 1.91`, `windScale 0.34 → 1.16`, `gustSigma 0.155 → 0.568`) so player timing drives a **~19–22 point** spread across `51–75%` once settled (`Skilled ~73–74%`, `Average ~62–68%`, `Sloppy ~52–54%`), with nobody settling below `51%` or above `75%`.

#### Scripted 8-Run Fresh Save, Convergence, Skill Gap & Hot-Streak Results (Real Browser Engine — Offline)

**1. Fresh Save (`skill = 0.50, pre15Kicks = 0`) × 8 Back-to-Back Runs (50 sessions each, pre-15 make rates):**

| Player Type | Weather | Runs 1–2 | Runs 3–4 | Runs 5–8 (Settled) | Avg Settled Skill | Model at Settled Skill | First Rolling-10 Kick in `51–75%` (Med / Avg) |
|---|---|---:|---:|---:|---:|---:|---|
| Skilled (`~25 ms`) | Wind 8 mph | 78.2% | **73.5%** | **74.2%** | `0.969` | 76.0% | **14** / 16.3 |
| Average (`~85 ms`) | Wind 8 mph | **58.7%** | **66.6%** | **67.8%** | `0.420` | **63.5%** | **10** / 11.1 |
| Sloppy (`~190 ms`) | Wind 8 mph | 37.8% | **50.8%** | **51.7%** | `0.026` | **53.9%** | **14** / 16.1 |
| Skilled (`~25 ms`) | Calm 0 mph | 79.3% | **72.5%** | **73.1%** | `0.964` | **72.5%** | **18** / 19.3 |
| Average (`~85 ms`) | Calm 0 mph | **59.9%** | **63.8%** | **69.4%** | `0.423` | **62.1%** | **10** / 10.9 |
| Sloppy (`~190 ms`) | Calm 0 mph | 32.1% | 48.2% | **53.8%** | `0.025` | **57.3%** | **17** / 19.0 |

- **Settled Skill Gap (`Skilled − Sloppy`, Runs 5–8):** **22.5 pts** (Wind 8 mph: `74.2%` vs `51.7%`) · **19.3 pts** (Calm 0 mph: `73.1%` vs `53.8%`).

**2. Model Pre-15 Make Rate at Floor (`0.02`) and Cap (`0.98`) (800 kicks/cell):**

| Player Type | Wind 8 mph — Floor (`0.02`) | Wind 8 mph — Cap (`0.98`) | Calm 0 mph — Floor (`0.02`) | Calm 0 mph — Cap (`0.98`) |
|---|---:|---:|---:|---:|
| Skilled (`~25 ms`) | 100.0% | **70.9%** | 100.0% | **72.9%** |
| Average (`~85 ms`) | 97.5% | 16.3% | 96.8% | 14.8% |
| Sloppy (`~190 ms`) | **55.1%** | 3.1% | **56.0%** | 4.1% |

**3. Settled Average Hot-Streak Case (13-for-13 → Next Run) & Post-15 Tail Check:**
- **Settled Average (`skill = 0.420, pre15Kicks = 45`) after 13-for-13:** `skill = 0.512` → next run model rate **56.0%**, 50 live next runs **51.0%** (stays inside `51–75%`).
- **Post-15 Tail (Skilled at `0.98`, unchanged):**
  - Wind 8 mph: `m14=72.9%`, `m15=69.9%`, `m16=69.4%`, `m20=67.0%`, `m40=32.6%`, `m60=13.5%`, `m75=11.1%`
  - Calm 0 mph: `m14=73.5%`, `m15=70.9%`, `m16=69.1%`, `m20=66.4%`, `m40=31.3%`, `m60=11.6%`, `m75=10.4%`

- **Guardrails & Offline Verification (Zero Live API Calls):**
  - `node --check`: PASS on preview (`2/2`) & stripped (`2/2`); CSS braces balanced (`6440/6440`); `fetch(` = `5`; `backdrop-filter` = `61`; `_orig`/`_prev` = `2`; `tetris` = `0`; `PREVIEW_ONLY` = `2/2` (`0` leaks); `0` console/page errors.

---

### `KL-GAME-FIX3` — Done (2026-12-31)
- **Status:** DONE (adaptive skill floor, cap & gentle step fix verified offline over 10-run settling sessions with zero live API calls)
- **Base:** `ag-preview` at `88b6494` (`KL-GAME-FIX2`)
- **Final `index.html` Metadata (verified via final script right before handoff):**
  - **Preview build:** `2,024,224` bytes · `37,081` lines · SHA-256 `24b2f88ad81fde250c51336057482bcd74116440a62b9121563ed6fbb65708bd`
  - **`PREVIEW_ONLY`-stripped build:** `2,022,949` bytes · `37,045` lines · SHA-256 `438bbdc2d678326e99592b935484525853ca90669e9348bb6a722a5e7cab6374`
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`
  - **Strike rule (`3` total misses), post-15 ramp (`t40`/`t60`), legal footer/modal, and `KL-COLOR-B` preserved untouched.**
- **Fix Completed:**
  - **Bounded pre-15 skill floor & cap (`getAttemptParams`):** Calibrated the pre-15 lerp endpoints (`aimWindow 0.41 → 0.145`, `aimSpeed 0.73 → 1.82`, `powerWindow 0.385 → 0.165`, `powerSpeed 0.75 → 1.92`, `windScale 0.30 → 1.18`, `gustSigma 0.12 → 0.58`) so a skilled (`~25 ms`) player stays around **69.8–72.3%** even at the `0.98` skill cap (never dropping to `48–50%`), and a sloppy (`~190 ms`) player stays at **65.6–66.9%** even at the `0.02` skill floor (never shooting up to `85–91%`).
  - **Gentle `adaptDifficulty` aimed at `63%` (`HISTORY_MAX = 12`, `n >= 5`):** Bounded per-kick steps to `+0.010` max up / `−0.020` max down outside `51–75%` and `±0.005` inside, so one hot or cold run can never throw skill to an extreme (an Average player going 13-for-13 only moves from `0.48 → 0.570`, keeping their pre-15 rate at **51.8%** instead of crashing to `33–36%`).
  - **Post-15 ramp untouched:** Smooth interpolation from each player's own make-15 parameters to `t40` (`~30–32%` at make 40) and `t60` (`~10–13%` at make 60 and `60+`, never `0%`).

#### Scripted Multi-Run & Floor/Cap Playtest Results (Real Browser Engine — Offline)

**1. Back-to-Back 10 Runs — Settled Pre-15 Make Rate (Runs 5–10, 30 sessions each, 800 kicks/model cell):**

| Player Type | Weather | Settled Live Rate (Runs 5–10) | Avg Settled Skill | Model Rate at Settled Skill | Target |
|---|---|---:|---:|---:|---|
| Skilled (`~25 ms`) | Wind 8 mph | **71.7%** | `0.961` | **71.6%** | 51–75% |
| Skilled (`~25 ms`) | Calm 0 mph | **73.8%** | `0.972` | **69.8%** | 51–75% |
| Average (`~85 ms`) | Wind 8 mph | **67.6%** | `0.459` | **65.1%** | 51–75% |
| Average (`~85 ms`) | Calm 0 mph | **66.3%** | `0.459` | **63.8%** | 51–75% |
| Sloppy (`~190 ms`) | Wind 8 mph | **57.3%** | `0.055` | **65.0%** | 51–75% |
| Sloppy (`~190 ms`) | Calm 0 mph | **58.2%** | `0.059` | **62.6%** | 51–75% |

**2. Model Pre-15 Make Rate at Skill Floor (`0.02`) and Skill Cap (`0.98`) (800 kicks/cell):**

| Player Type | Wind 8 mph — Floor (`0.02`) | Wind 8 mph — Cap (`0.98`) | Calm 0 mph — Floor (`0.02`) | Calm 0 mph — Cap (`0.98`) |
|---|---:|---:|---:|---:|
| Skilled (`~25 ms`) | 100.0% | **69.8%** | 100.0% | **72.3%** |
| Average (`~85 ms`) | 99.8% | 15.8% | 99.1% | 16.5% |
| Sloppy (`~190 ms`) | **65.6%** | 2.8% | **66.9%** | 4.9% |

**3. Hot-Streak Resilience & Post-15 Tail Check (800 kicks/cell):**
- **Average player after 13-for-13 hot streak:** `skill = 0.570` → pre-15 make rate **51.8%** (stays inside `51–75%`).
- **Skilled at Cap (`0.98`) post-15 curve:**
  - Wind 8 mph: `m14=71.6%`, `m15=72.9%`, `m16=66.4%`, `m20=66.3%`, `m40=32.4%`, `m60=12.4%`, `m75=13.4%`
  - Calm 0 mph: `m14=70.9%`, `m15=68.9%`, `m16=65.0%`, `m20=59.3%`, `m40=30.5%`, `m60=10.3%`, `m75=10.8%`
- **Make `14 → 15 → 16` zero-cliff check:** Average `69.3% → 62.9% → 63.4%` · Sloppy `62.1% → 64.5% → 58.6%`.

- **Guardrails & Offline Verification (Zero Live API Calls):**
  - `node --check`: PASS on preview (`2/2`) & stripped (`2/2`); CSS braces balanced (`6440/6440`); `fetch(` = `5`; `backdrop-filter` = `61`; `_orig`/`_prev` = `2`; `tetris` = `0`; `PREVIEW_ONLY` = `2/2` (`0` leaks); `0` console/page errors.

---

### `KL-GAME-FIX2` — Done (2026-12-31)
- **Status:** DONE (all 4 audit fixes + dead `spotOpen` fix verified offline with zero live API calls)
- **Base:** `ag-preview` at `3ddbf81` (`KL-GAME-FIX`)
- **Final `index.html` Metadata (verified via final script right before handoff):**
  - **Preview build:** `2,024,153` bytes · `37,078` lines · SHA-256 `e5badc4bba927251d272ce247f002b88cb1fba8e6948896d55a34e669a2696a6`
  - **`PREVIEW_ONLY`-stripped build:** `2,022,878` bytes · `37,042` lines · SHA-256 `91aeec501cfe252bdbc4f4ce52aabfac25616586b69add3b75e2185e24d48254`
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`
  - **Legal footer, About & Legal modal, `KL-COLOR-B`, and 3-total-miss strike rule preserved:** `#app-disclaimer`, `#legal-modal`, Color Mix B, and Matt's locked 3-total-miss rule intact.
- **Fixes Completed (#1–#4 + Bonus Crash Fix):**
  1. **Eliminated make-15 cliff (`getAttemptParams`):** Removed the `Math.min` / `Math.max` skilled-value clamps at `m >= 15`. Now `m > 15 && m <= 40` interpolates smoothly **from each player's own make-15 parameters** (`aimWindow`, `aimSpeed`, `powerWindow`, `powerSpeed`, `windScale`, `gustSigma`, `angleFactor`) toward the make-40 targets (`r1 = (m - 15) / 25`), then `m > 40` tapers smoothly to the make-60 targets (`~10%` floor, never `0%`). Make 16 is only slightly harder than make 15 for every player type (skilled, average, sloppy).
  2. **Nudged early skilled make rate to ~70% (`defaultSave`, `adaptDifficulty`, `getAttemptParams`):** Raised default initial `skill` from `0.38` to `0.48`, enabled early adaptive tuning starting at `n >= 3` (`rate > 0.74` → `+0.095`), and applied a smooth convex `gustSigma` ceiling (`0.73`). A near-perfect (`~25 ms`) skilled player lands right around **69.7%–69.8%** over the first 15 makes across both calm (`0 mph`) and windy (`8 mph`) slates (down from 77%), while Average (`62.4%–62.6%`) and Sloppy (`61.5%–61.7%`) sit comfortably in the `51–75%` band.
  3. **End-zone team name always readable in flight (`drawStage`):** Reordered canvas draw layers so golden goalposts (Step 5) and football (Step 6) draw **before** the wing-aligned LED ribbon labels and end-zone team nameplate + opaque backing pill (Step 7). Verified visually right as the ball passes behind `C H I E F S` at `390×844`, `844×390`, and `1920×1080` — zero pixels covered by ball or tracer.
  4. **Fresh Final Whistle on Desktop Featured View (`D3`) + dead `spotOpen` fix:**
     - Shared `findJumboTiles(key)` inside `triggerJumbo` and `cleanupExpiredJumbos` targets both `#list article.game[data-gid=...]` and `#list .d3-tile[data-d3-key=...]` (skipping spoiler-masked tiles). Same shared selector added to `isCardVisible`.
     - Wired shared `window.__v3JumboHTML(g, sp)` (guarded by `!spHidden`, zero monkey-patching) into `renderFeaturedHTML`, `renderGroupCardHTML`, and `renderRailTileHTML`.
     - Fixed `.d3-tile > :not(.v3-jumbo-fx)` CSS so `.d3-tile > .v3-jumbo-fx` retains `position: absolute; inset: 0; z-index: 9;` (plus compact padding/font sizing for `.d3-rt` rail tiles).
     - Removed dead `if (spotOpen && spotAuto) spotKey = sp + ':' + g.id;` line in `__v3RecordDelta` that threw `ReferenceError: spotOpen is not defined` on `in → post` transitions.
     - Verified on `1920×1080` D3: **fresh (15s)** `in → post` renders `FINAL WHISTLE · Chiefs WIN!` over the D3 tile (`position: absolute`, `z-index: 9`); **stale (4h)** `in → post` stays 100% silent (`0` DOM overlays, empty `__v3JumboHTML`).

#### Scripted Playtest Results (Real Browser Engine — Offline, Zero Live APIs)

**1. First-15 Makes Rate by Player Type (Fresh Start, 35 kicks × 40 trials = 1,400 kicks each):**

| Player Type | Timing Jitter | Wind 8 mph (`Makes / 1400`) | Calm 0 mph (`Makes / 1400`) | Settled Skill (Wind / Calm) |
|---|---:|---:|---:|---|
| Skilled | ~25 ms | **69.8%** (`977/1400`) | **69.7%** (`976/1400`) | `0.876` / `0.793` |
| Average | ~85 ms | **62.6%** (`877/1400`) | **62.4%** (`874/1400`) | `0.517` / `0.486` |
| Sloppy | ~190 ms | **61.5%** (`861/1400`) | **61.7%** (`864/1400`) | `0.339` / `0.384` |

**2. Make Chance Across Makes `14, 15, 16, 20, 40, 60, 75` (800 trials per cell at settled skill — Zero Cliff):**

| Player Type (Skill) | Weather | Make 14 | Make 15 | Make 16 | Make 20 | Make 40 | Make 60 | Make 75 (60+) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Skilled (`0.876`) | Wind 8 mph | **66.4%** | **67.1%** | **67.3%** | **59.3%** | **31.6%** | **13.1%** | **11.4%** |
| Skilled (`0.876`) | Calm 0 mph | **64.9%** | **68.1%** | **68.6%** | **61.0%** | **30.0%** | **8.6%** | **9.4%** |
| Average (`0.517`) | Wind 8 mph | **66.9%** | **68.8%** | **63.3%** | — | — | — | — |
| Average (`0.517`) | Calm 0 mph | **68.6%** | **65.9%** | **64.0%** | — | — | — | — |
| Sloppy (`0.339`) | Wind 8 mph | **47.4%** | **50.5%** | **42.4%** | — | — | — | — |
| Sloppy (`0.339`) | Calm 0 mph | **53.0%** | **46.0%** | **46.9%** | — | — | — | — |

**3. Raw Parameter Continuity (`m = 14 → 15 → 16`, confirming zero cliff):**
- **Skilled (`0.876`):** `aimW: 0.1578 → 0.1578 → 0.1548` · `aimS: 1.789 → 1.789 → 1.804` · `gust: 0.658 → 0.658 → 0.664`
- **Average (`0.517`):** `aimW: 0.3308 → 0.3308 → 0.3209` · `aimS: 1.236 → 1.236 → 1.273` · `gust: 0.379 → 0.379 → 0.397`
- **Sloppy (`0.339`):** `aimW: 0.4166 → 0.4166 → 0.4033` · `aimS: 0.962 → 0.962 → 1.010` · `gust: 0.208 → 0.208 → 0.232`

- **Guardrails & Offline Verification (Zero Live API Calls):**
  - `node --check`: PASS on preview (`2/2`) & stripped (`2/2`); CSS braces balanced (`6440/6440`); `fetch(` = `5`; `backdrop-filter` = `61`; `_orig`/`_prev` = `2`; `tetris` = `0`; `PREVIEW_ONLY` = `2/2` (`0` leaks); `0` console/page errors; `0px` horizontal overflow (`390×844`, `844×390`, `1920×1080`).
  - Verified screenshots saved in `handoff/mockups/KL-GAME-FIX2/`:
    - `390x844-midflight.png` (`115,591` bytes) — Portrait phone mid-flight (`flightT = 0.26`): ball & tracer pass cleanly behind crisp `C H I E F S` nameplate.
    - `844x390-midflight.png` (`108,508` bytes) — Landscape phone mid-flight (`btnBottom: 353 <= 390`, `0px` scroll): `C H I E F S` nameplate 100% uncovered.
    - `1920x1080-midflight.png` (`340,481` bytes) — 75" TV mid-flight: `C H I E F S` nameplate & wing ribbon labels 100% uncovered.
    - `1920x1080-d3-fresh-final.png` (`694,436` bytes) — Desktop D3 view showing fresh (15s) `FINAL WHISTLE · CHIEFS WIN! · BUF 21 – 27 KC` takeover (`position: absolute; z-index: 9`); 4-hour stale gap confirmed silent (`0` overlays).

---

### `KL-GAME-FIX` — Done (2026-12-31)
- **Status:** DONE (all 12 fixes & upgrades built in `index.html`, playtested & verified offline with zero live API calls)
- **Base:** `ag-preview` at `fcf6d88` (`KL-GAME-B`)
- **Final `index.html` Metadata (verified via `ls -l`, `wc -l`, `sha256sum` after final edit):**
  - **Preview build:** `2,022,774` bytes · `37,048` lines · SHA-256 `a774c59236e88d999bf810017409da201b015dc5a6fe32012df9c598bef021f9`
  - **`PREVIEW_ONLY`-stripped build:** `2,021,500` bytes · `37,012` lines · SHA-256 `88b5c0f84111522ecf4f2dae1fdde2cbd41d3d0ef999cd85c30d974ed6da4e32`
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`
  - **Legal footer, About & Legal modal, and `KL-COLOR-B` preserved:** `#app-disclaimer`, `#legal-modal`, and Color Mix B intact
- **Fixes & Upgrades Completed (#1–#12):**
  1. **Widened adaptive difficulty (51–75% across all player types) + smooth distance:** Widened Aim (`10.8%–58%`) & Power (`12.2%–52%`) sweet spots, broadened meter speeds, added real wind compensation + stadium gust variance at high skill so near-perfect timing never auto-succeeds 100%, calmed low-skill wind & shortened early kicks for sloppy players (`~190 ms`). Distance is tracked continuously on the run (`currentDist`), **never drops during a streak** (`distDropsOnStreak = 0`), and eases down gently by only `−3 yds` on a miss (`maxMissDrop = 3`, never crashing from `65 → 37`).
  2. **Double-press & key-repeat protection:** Ignores `event.repeat` on `keydown` and enforces a `300 ms` lockout (`PHASE_LOCKOUT_MS = 300`) after every phase change (`aim → power → flight → result → aim / gameover`) across taps, clicks, `Space`, and TV Remote `OK`/`Enter`.
  3. **Landscape phone (`844×390`) side-by-side layout:** Dedicated `@media (max-height: 520px) and (min-width: 560px)` 2-column layout puts the stadium field on the left and the scorebug, meters, and CTA button on the right — fits cleanly on 1 screen (`btnBottom: 353 <= 390`, `0px` scroll). Moved clearance/wind callouts to the top (`top: 38–48px`) so they never overlap the turf yard-line pill.
  4. **Zero text overlap on LED ribbon & end zone:** Drawn flight tracer underneath ribbon/end-zone typography, moved ribbon labels to left/right wings (`★ CHIEFS`, `37 YD · L HASH`), and backed the end-zone team stencil with a crisp team-colored pill so tracer lines never cross letters at any viewport.
  5. **Honest wind labeling (`EST`) + light aim-meter hint:** Weather-estimated wind is labeled **`EST`** (`6 MPH ↖ · EST`, `EST FROM WX`) instead of `"LOADED WX"`, and `#ck-aim-hint` shows a light cyan compensation tick on the Aim track (`AIM LEFT ↖` / `AIM RIGHT ↗`).
  6. **Football-only team color fallback:** When no favorite is set, checks live NFL → live CFB → any NFL/CFB game on the loaded slate → neutral broadcast blue (`#2563eb`). Verified with live NHL Florida Panthers + upcoming NFL GB (`→ GB`) and live NHL only (`→ neutral`).
  7. **Best Score shows Best Points + Longest Kick subline:** `BEST` displays highest points (`#ck-s-best`) with `LONG XX YD` (`#ck-s-long`) underneath.
  8. **Endless run with 3 strikes + Run Complete screen:** Tracks `0..3` strikes with header pips (`MISSES ○ ○ ○`), ends run on the 3rd miss (`phase = 'gameover'`), shows Run Complete summary (`Points`, `Makes`, `Longest Kick`, `Best Run` saved on device only), and switches the CTA to `"⚡ Kick Again"`.
  9. **Varied kick spots (`Left Hash`, `Middle`, `Right Hash`):** Shuffled spot rotation moves the ball & attempt ring on the field across left/middle/right hashes, applies slightly tighter side-angle windows, and displays the spot in the kick label (`37 YD · LEFT HASH`).
  10. **Post-15 endless difficulty ramp:** First 15 makes stay in the adaptive 51–75% band; makes 16–40 ramp steadily down to `<50%` at make 40; makes 41–60 taper smoothly down to `~10%` at make 60; makes 60+ plateau cleanly around `~10%` (never `0%`).
  11. **Combo multiplier scoring (`3 × combo`):** Replaced old point formula; each make scores `3 × combo` (`+3`, `+6`, `+9`, ...), `combo` starts at `x1` and increments `+1` per consecutive make with no cap (short `.ck-combo-pop` animation respecting Reduced Motion), and resets quietly to `x1` on a miss.
  12. **Board bug fix — no stale "Final Whistle" or Live grace after reopening app:** Added one shared 3-minute snapshot freshness guard (`SNAPSHOT_FRESH_MS = 180000`, `isSnapshotFresh`, `markSnapshotFresh`, `markResumeBaselineNeeded` on `window.__snapshotFresh`) wired cleanly into `refresh()`, `visibilitychange`, `laTrack`, `window.__v3RecordDelta`, `checkFavoriteAlerts`, `ingestPoll`, `detectPinnedScorePops`, and `detectScoreMoments` (zero monkey-patching). Returning after a `>3 min` gap clears stale grace/flash maps and takes 1 quiet baseline poll before firing any moment triggers. Verified offline: 6-hour-old `in → post` produces `isJustFinal = false` & zero `FINAL WHISTLE` popup; fresh 15-second `in → post` triggers normally (`isJustFinal = true`).

#### Scripted Playtest Results (30 Kicks Adaptive · Skilled Segment Curve · 3 Full Runs)

**1. Adaptive Band (30 kicks each, realistic millisecond timing jitter):**

| Player Type | Timing Jitter | Wind Comp | Makes / 30 | Make Rate | End Skill | Streak Dist Drops | Max Miss Drop | Hash Mix (L/M/R) |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Skilled | ~25 ms | 95% | 20 / 30 | **66.7%** | 0.675 | 0 | 3 yd | 8 / 13 / 9 |
| Average | ~85 ms | 55% | 22 / 30 | **73.3%** | 0.764 | 0 | 3 yd | 8 / 13 / 9 |
| Sloppy | ~190 ms | 15% | 21 / 30 | **70.0%** | 0.384 | 0 | 3 yd | 10 / 11 / 9 |

**2. Skilled Player Make Rate by Run Segment (`~25 ms` jitter, `skill = 0.92`):**

| Run Segment | Makes / Trials | Make Rate | Target |
|---|---:|---:|---|
| Makes `1–15` (adaptive band) | 75 / 120 | **62.5%** | 51–75% |
| Makes `16–40` (steady ramp) | 52 / 120 | **43.3%** | Steady ramp down |
| At Make `40` | 24 / 80 | **30.0%** | Below 50% |
| Makes `41–60` (smooth taper) | 22 / 120 | **18.3%** | Taper toward ~10% |
| At Make `60` | 7 / 80 | **8.8%** | ~10% |
| Past `60` (`65 / 75 / 90`) | 17 / 120 | **14.2%** | ~10% floor (never 0%) |

**3. Three Full Endless Skilled Runs to 3 Strikes (`3 × combo` points):**

| Run | Makes Reached | Total Kicks | Strikes | Points (`3×combo`) | Longest Kick |
|---:|---:|---:|---:|---:|---:|
| Run 1 | **5** | 8 | 3 | **33** | 44 yd |
| Run 2 | **5** | 8 | 3 | **27** | 44 yd |
| Run 3 | **13** | 16 | 3 | **207** | 55 yd |

#### Needs Matt — Resolved (2026-12-31)
- **Matt's decision:** **Keep the 3 total misses, no matter how they happen.**
- Matches the built behavior in `index.html` (`strikes = 0..3` total misses ends the run); no code changes needed and ready for Scoreboard Deploy audit / `KL-QA`.

- **Guardrails & Offline Verification (Zero Live API Calls):**
  - `tetris` mentions = `0`; `node --check` PASS on preview (`2/2`) & stripped (`2/2`); CSS braces balanced (`6436/6436`); `fetch(` = `5`; `backdrop-filter` = `61`; `_orig`/`_prev` = `2`; `PREVIEW_ONLY` = `2/2` (`0` leaks); `0` console/page errors; `0px` horizontal overflow.
  - Verified screenshots saved in `handoff/mockups/KL-GAME-FIX/`:
    - `390x844-phone.png` (`126,827` bytes) — Portrait phone (`MISSES ○ ○ ○`, `6 MPH ↖ · EST`, `SCORE 18 / 3 MADE`, `COMBO x4`, `BEST 18 / LONG 37 YD`, clean non-overlapping header & wing ribbon).
    - `844x390-landscape.png` (`124,110` bytes) — Landscape phone side-by-side (`btnBottom: 353 <= 390`, zero scroll, clearance box completely clear of `37 YD · LEFT HASH`).
    - `1920x1080-tv.png` (`349,096` bytes) — 75" TV Broadcast Replay (`37 YD · LEFT HASH`, zero tracer-over-text overlap, crisp combo/strikes/EST wind).

---

### `KL-GAME-B` — Done (2026-12-31)
- **Status:** DONE (replaced Tetris everywhere with **Clutch Kick**, verified offline with zero live API calls)
- **Base:** `ag-preview` at `e5ff071` (`KL-COLOR-B`)
- **Final `index.html` Metadata (verified via `ls -l`, `wc -l`, `sha256sum` after final edit):**
  - **Preview build:** `2,002,698` bytes · `36,539` lines · SHA-256 `d2ad228ff9fcfad4bead8ed2667effd16c205b4070a811f1a83be594c6c12a4d` (net **−8,048 bytes / −67 lines** vs `KL-COLOR-B`!)
  - **`PREVIEW_ONLY`-stripped build:** `2,001,426` bytes · `36,503` lines · SHA-256 `1c83448d0d00e7d5f1327d6cc0b996d1cbd79db088dbd746a64d3fe1ad4b4269`
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`
  - **Legal footer & modal + `KL-COLOR-B` preserved:** `#app-disclaimer`, `#legal-modal`, and Color Mix B intact
- **What Changed (Matt's Locked Look C Broadcast + Look A Team-Color Accent):**
  1. **Complete Tetris removal (`0` remaining matches for `tetris` anywhere in `index.html`):**
     - Replaced `#tetris-dock-btn` with `#ck-dock-btn` (original football-through-uprights SVG icon, `aria-label="Clutch Kick"`, `title="Clutch Kick"`).
     - Removed all legacy Tetris CSS (`#tetris-modal`, `.tt-*`) and the `initScoreboardTetris` IIFE; replaced `FEATURES.tetris` with `FEATURES.clutchKick: true` and registered cleanly via `registerFeature('clutchKick', api)` (`window.__clutchKick`).
     - Fresh on-device storage key `sb-clutch-kick-v1` (stores `{ bestScore, bestStreak, bestDist, skill, history }` locally on device only — old Tetris point totals do not translate meaningfully to kick yards/streaks, so starting fresh).
  2. **Sport-Agnostic 1-Button Engine + Football Skin (`createTimingEngine(skin)` + `footballSkin`):**
     - Shared timing state machine (`aim` → `power` → `flight` → `result`), rolling 5–10 attempt adaptive difficulty controller targeting **51%–75%** make rate (gentle `+0.045` / `−0.05` skill nudges toward `~63%`, never sudden or announced), on-device persistence, and motion-safe timing — cleanly separated from `footballSkin` so basketball/hockey/soccer/baseball skins can plug in later without touching engine internals.
     - **One-button controls everywhere:** phone tap (button or stage canvas), desktop `Space` / click / `Enter`, and **TV remote `OK` (`Enter` / `Select`)** + `Escape`/`Backspace` to close. Opening moves focus directly to `#ck-action-btn`; closing immediately cancels `requestAnimationFrame` (`rafActive === false`), detaches listeners, and restores focus to `#ck-dock-btn` without ever interrupting or slowing the board's existing polling loop.
  3. **Look C Broadcast Replay + Look A Team-Color Accent:**
     - **Team accent priority:** (1) user's first favorite team (`favs`), (2) featured game's home team, (3) neutral broadcast blue (`#2563eb`, `STADIUM`) — always passed through existing dark-team lift (`klVibrantTeamHex`, verified with `PIT` `#101820` → `#ffb612` gold).
     - Applied to the painted end zone + team stencil, stadium LED ribbon, modal top rail, lower-third scorebug side rails, and primary one-button CTA.
     - **Loaded-weather wind only (zero new API calls):** reads explicit mph/direction or loaded outdoor weather from games already in memory; falls back cleanly to **0 mph · Calm (`CALM · NO WX LOADED`)** when no outdoor weather is loaded.
     - Escalating kick distance after makes (`30–65 yds`), curved broadcast dashed flight tracer, post-kick clearance/apex & wind-drift telemetry callouts, and `"✓ IT'S GOOD!"` / miss banner. Honors Motion Dial (`data-motion="off"` / `subtle`) and `prefers-reduced-motion`.
  4. **Preview-only badge updated** inside `PREVIEW_ONLY_START` / `PREVIEW_ONLY_END` to `v2.11 · Key Lime · KL-GAME-B`.
- **Guardrails & Offline Verification (Zero Live API Calls):**
  - `tetris` mentions = `0` (`rg -ni tetris index.html`).
  - `node --check`: PASS on both preview (`2/2` scripts) and stripped (`2/2` scripts) builds; CSS braces balanced (`6374/6374`).
  - `fetch(` = `5` (unchanged), `backdrop-filter` = `61` (unchanged), `_orig`/`_prev` = `2` (unchanged), `PREVIEW_ONLY` = `2/2` (`0` leaks).
  - Offline Playwright verification (`0` console/page errors, `0px` horizontal overflow, adaptive skill rise/ease, team fallback priority, calm wind fallback, keyboard-only / TV-remote `Enter`/`Space`/`Escape` play, and `rAF` cleanup on close):
    - `handoff/mockups/KL-GAME-B/390x844-phone.png` (`131,794` bytes) — `KC` crimson favorite accent, `10 MPH ↗ · WX` loaded wind, `"✓ GOOD! · 34 YDS · +210 PTS"`.
    - `handoff/mockups/KL-GAME-B/360x800-phone.png` (`127,393` bytes) — `PIT` dark-team lifted gold (`#ffb612`) accent, crisp fit at `360px` with zero clipping.
    - `handoff/mockups/KL-GAME-B/1920x1080-tv.png` (`367,343` bytes) — 75" TV Broadcast Replay (`KC` crimson accent, `44 YDS`, full clearance & wind-drift callouts, golden TV-remote focus ring on `⚡ NEXT KICK (46 YD)`).

---

### `KL-COLOR-B` — Done (2026-12-31)
- **Status:** DONE (built directly into `index.html`, verified offline with zero live API calls)
- **Base:** `ag-preview` at `6eb6c21` (`KL-GAME-R`)
- **Final `index.html` Metadata (verified via `ls -l`, `wc -l`, `sha256sum` after final edit):**
  - **Preview build:** `2,010,746` bytes · `36,606` lines · SHA-256 `7f9f8a5addd065f96fd00977b35a53c6a91bcbd7d0a3fcec13650510c5014e90`
  - **`PREVIEW_ONLY`-stripped build:** `2,009,473` bytes · `36,570` lines · SHA-256 `9a73f05472d032de8178c6fe877e4f88625cd7369f6d77b6be2bc112dd006297`
  - **Live version constants preserved after strip:** `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`
  - **Legal footer & modal preserved outside `PREVIEW_ONLY`:** `#app-disclaimer` + `#legal-modal` intact
- **What Changed (Matt's Locked Color Mix B — Clean Replacement of r5 Full-Card Gradients):**
  1. **Replaced r3/r4/r5 full-card gradient backgrounds cleanly** (no stacked layers, legacy `#list .game.rt::before` white glare & continuous `.hz-breath` wash suppressed so card bodies stay jet-dark obsidian in Dark/OLED and crisp white in Daylight, and glow **never flashes**).
  2. **Thick team-color side rails** (`6px` main Cards & C2 top tile, `5px` Board & C2 compact tiles, `7px` D3 TV tiles; left = Away `--a`, right = Home `--b`/`--h`) using existing dark-team lift (`klVibrantTeamHex`, e.g., PIT `#101820` → `#ffb612`, LV `#000000` → `#a5acaf`). Holiday `[data-evt]` specificity guarded so seasonal card borders never overwrite team side rails.
  3. **Sculpted proportional win-chance bar with `50%` center marker** across Cards (`.rt-wpb` / `.mp-bar`), Board view (`.mp-bar`), C2 upcoming tiles, and D3 TV Featured & Group cards (`.d3-wpbar`, hidden automatically when no odds exist or when `Hide Odds` / Spoiler Shield is active).
  4. **Calm outer state border/glow ONLY from already-loaded odds (`FEATURES.colorMixB` + `klColorState(g, sp)` registered via `registerFeature('colorMixB', ...)`):**
     - **Gold (`data-kl-st="close"`)** = close game / crunch time / tight spread.
     - **Violet (`data-kl-st="upset"`)** = live underdog lead (`upsetDogIndex`).
     - **Green (`data-kl-st="heavy"`)** = heavy favorite (`≥72%` win chance).
     - **No odds loaded (`data-kl-st` omitted):** zero glow and no win-chance bar; side rails still show team colors.
     - **Phones (`<640px`):** tighter subtle outer glow spread so adjacent cards never bleed.
     - **Motion Dial (`data-motion="off"`) & `prefers-reduced-motion`:** drops glow blur cleanly to a crisp static border.
  5. **Spoiler Shield neutral finals across Cards, Board, and D3 TV:**
     - Finals under Spoiler Shield flatten immediately (`transition: none`) to neutral slate rails (`#475569` Dark / `#334155` OLED / `#94a3b8` Daylight) with zero team rails and zero state glow.
     - Also exposed `isSpoilerHidden` on `window.__jellybean` (fixing D3 TV's `isSpoiler()` helper so D3 TV finals now honor Spoiler Shield identically to Cards).
  6. **Theme contrast polish (Dark, OLED, Daylight):**
     - Verified high-contrast scores across Dark, OLED, and Daylight on Cards, Board, C2, and D3 TV (including Daylight D3 Featured `.d3-sc-num.lead`, `.d3-lines .d3-cur`, `.d3-sit.football` white-on-turf text, and Daylight trailing record `.rt-row.dim .rt-name small`).
  7. **Preview-only badge updated** inside `PREVIEW_ONLY_START` / `PREVIEW_ONLY_END` to `v2.11 · Key Lime · KL-COLOR-B`.
- **Guardrails & Offline Verification (Zero Live API Calls):**
  - `node --check`: PASS on both preview (`2/2` scripts) and stripped (`2/2` scripts) builds.
  - CSS braces balanced (`6431/6431`).
  - `fetch(` = `5` (unchanged — zero new recurring calls), `backdrop-filter` = `61` (unchanged), `_orig`/`_prev` = `2` (unchanged — zero monkey-patching), `PREVIEW_ONLY` markers = `2/2` (`0` leaks after strip).
  - Offline Playwright verification (all external requests intercepted locally, `0` console/page errors, `0px` horizontal overflow):
    - `handoff/mockups/KL-COLOR-B/390x844-phone.png` (`228,365` bytes) — Dark live Cards (`BUF 21–24 KC` close gold, `CIN 20–17 PIT` upset violet, `LV 14–10 DEN` no-odds zero glow + lifted silver rail); also verified Daylight, OLED, Board, C2, Motion OFF, and Spoiler Shield neutral final (`rgb(71, 85, 105)`).
    - `handoff/mockups/KL-COLOR-B/360x800-phone.png` (`210,651` bytes) — Small phone live Cards (`ov=0`, `0` errors).
    - `handoff/mockups/KL-COLOR-B/1920x1080-tv.png` (`527,550` bytes) — 75" TV D3 layout with close gold Featured (`BUF 21–24 KC`), upset violet (`CIN 20–17 PIT`), no-odds zero-glow (`LV 14–10 DEN`), heavy green (`BOS 112–84 WAS`), close NHL (`NYR 3–2 NYI`), and Spoiler Shield neutral final (`DET–GB` rail tile); also verified TV Daylight & TV Board view.

---

### `KL-GAME-R` — Done (2026-12-31)
- **Status:** DONE (mockups only — zero changes to `index.html`, zero API calls, football only)
- **Base:** `ag-preview` at `b47c42f` (`KL-COLOR-R`)

#### Options for Matt (`handoff/mockups/KL-GAME-R/` — 3 Clutch Kick looks × Phone `390×844` + 75" TV `1920×1080`)
All 6 mockups show the same core **1-button Aim → Power** flow (phone tap anywhere or desktop/TV remote **`OK` / `Space`**), escalating kick distance after makes (`32 → 41 → 48 → 54 → 58+ yds`), local on-device **Streak / Best / Score** saves, wind pulled strictly from weather already loaded by the board (**calm fallback when none — zero new weather calls**), zero empty vertical bands, zero overlapping text, original art/names, and Reduced Motion support:

1. **Variation A — Stadium Night (Featured / Favorite Team Colors)** (`A-phone.png`, `A-tv.png`):
   - *Look:* Under-the-lights night stadium dynamically themed in the featured or favorite team's colors (example: KC crimson painted endzone, gold/crimson uprights, split LED fascia ribbon) topped by a big stadium-scoreboard kick counter and distance-ladder pills.
   - *Feel:* Feels deeply personal and connected to whoever you're rooting for tonight on a 75" living-room TV.

2. **Variation B — Clean Arcade (Flat, Bright & Minimal)** (`B-phone.png`, `B-tv.png`):
   - *Look:* Crisp flat-vector green turf stripes, bold high-contrast yellow uprights with target zone and clean directional wind arrows, giant flat green/amber Aim & Power tracks, and an oversized thumb trigger.
   - *Feel:* Fastest 0.2-second scan on a phone screen with zero visual noise.

3. **Variation C — Broadcast (TV Kick Replay)** (`C-phone.png`, `C-tv.png`):
   - *Look:* Framed like a prime-time network kick replay with an on-field virtual `54 YD ATTEMPT` line, gradient flight tracer sailing through the uprights, on-turf distance/clearance and wind-drift telemetry callouts, a triumphant **`✓ IT'S GOOD! · 54 YARDS`** replay banner, and a sleek lower-third scorebug.
   - *Feel:* Matches the live broadcast identity of the scoreboard itself — feels like a real halftime TV replay graphic you get to play.

- **Adaptive Difficulty Curve (shared across A, B, and C — saved on device only):**
  - Tracks a rolling window of the player's **last 5–10 kicks** and maintains an internal skill index `S ∈ [0, 1]` persisted only in `localStorage` (zero server sync).
  - Target make rate is **51%–75%** (centered around ~63% so players win most kicks while still feeling real clutch tension).
  - If rolling make rate rises **above 75%**, `S` nudges up gently (`+0.04` to `+0.06` per kick); if it falls **below 51%**, `S` eases down gently (`−0.04` to `−0.06`). Never announces difficulty shifts or jumps suddenly.
  - `S` smoothly scales four levers together: **(1) base kick distance** (longer after makes, gentler step-back on miss), **(2) wind sway multiplier** (applied to loaded stadium wind, or gentle baseline breeze if calm), **(3) Aim green-zone width** (narrows gradually as `S` climbs), and **(4) Power-meter sweep speed** (tightens slightly at higher `S`, capped smoothly under Reduced Motion).
- **Shared Sport-Agnostic Engine Note (for `KL-GAME-B` and future releases):**
  - Football (`Clutch Kick`) ships alone in v2.11 Key Lime; no other sports are mocked up here. The build will separate the reusable 1-button `Aim → Power` timing engine, rolling adaptive difficulty controller, and on-device persistence from the football visual/physics skin so future releases can cleanly plug in basketball free throw, hockey shootout, soccer penalty kick, and baseball home run derby skins.
- **Recommendation:** **Variation C (`Broadcast`)** — it fits the scoreboard's live-TV aesthetic better than any generic arcade skin, turns every made kick into a genuinely rewarding `"✓ IT'S GOOD!"` broadcast replay moment on both phone and 75" TV, and can easily adopt **Variation A's** favorite-team accent tint on the lower-third scorebug if Matt wants a subtle team nod! If Matt prefers raw minimal speed on mobile above all else, **Variation B (`Clean Arcade`)** is the cleanest runner-up.

---

### `KL-COLOR-R` — Done (2026-12-31)
- **Status:** DONE (mockups only — zero changes to `index.html`, zero API calls)
- **Base:** `ag-preview` at `41e5c91` (`KL-GAME-OPT`)

#### Options for Matt (`handoff/mockups/KL-COLOR-R/` — 3 mixes × Phone `390×844` + 75" TV D3 `1920×1080`)
All 6 PNGs use the exact `KL-COLOR-OPT` multi-state slate (`BUF 21–24 KC` close live, `CIN 20–17 PIT` live upset, `BOS 112–84 WAS` heavy-favorite blowout, `NYR 3–2 NYI` 1-goal NHL live on TV, `BAL @ MIA` upcoming w/ odds, and `DET 31–20 GB` final) plus a **Spoiler Shield ON** neutral-slate final tile (`SF @ PHI`, zero team tint/glow, masked score) on the TV bottom rail. **Option 5 empty-middle TV blowout fix applied across A, B, and C:** solo-column NBA card fills cleanly with already-loaded Game Leaders and team shooting/run stats (`FG%`, `3PT`, `REB`, `RUN`), zero dead void, zero clipping. All outer glows are static/calm (never flash), subtle on phones, and honor Motion Dial + `prefers-reduced-motion`:

1. **Mix A — Sliding Split + Side Rails & WP Bar (`Opt 5 + Opt 4`)** (`mixA-phone.png`, `mixA-tv.png`):
   - *Look:* Full-bleed win-chance diagonal team split (seam shifts live with win probability) framed by thick `8px` team-color side rails (separated by a thin dark inner bevel so the rails read cleanly) and a sculpted proportional WP score bar; opaque dark score capsule locks scores and logos on top.
   - *Verified Score Contrast (WCAG 2.1):* **Dark `18.9:1` · OLED `19.8:1` · Daylight `18.5:1`** (all AAA).
   - *Strength:* Pure team-color drama + exact odds readout with zero extra hue legend to learn.

2. **Mix B — Dark Card + Side Rails + Soft State Glow (`Opt 4 + Opt 3`)** (`mixB-phone.png`, `mixB-tv.png`):
   - *Look:* Jet-dark obsidian card body and thick `7px` team-color side rails, paired with a calm outer state border/glow **only** (**Gold** = Close game, **Violet** = Upset brewing, **Green** = Heavy favorite; Spoiler Shield finals drop to flat neutral slate). Card body stays dark.
   - *Verified Score Contrast (WCAG 2.1):* **Dark `19.8:1` · OLED `20.4:1` · Daylight `17.9:1`** (highest overall AAA contrast; crisp white Daylight cards with `#0f172a` scores).
   - *Strength:* Highest across-the-room score clarity and cleanest phone scrolling while keeping unmistakable "aura" on big moments.

3. **Mix C — Sliding Split + Soft State Glow — Bold (`Opt 5 + Opt 3`)** (`mixC-phone.png`, `mixC-tv.png`):
   - *Look:* Full-bleed sliding team-color split wrapped in the calm outer state border/glow (**Gold** = Close, **Violet** = Upset, **Green** = Heavy favorite), with the opaque dark score capsule keeping scores/logos crisp over vivid gradients.
   - *Verified Score Contrast (WCAG 2.1):* **Dark `18.8:1` · OLED `19.6:1` · Daylight `18.5:1`** (all AAA).
   - *Strength:* Maximum 75" living-room visual punch — shows *who's winning* (split width), *who's playing* (full team colors), and *why it matters* (outer state aura) in one glance.

- **Recommendation:** **Mix B (Dark Card + Side Rails + Soft State Glow)** for everyday phone + 75" TV balance — it hits the highest verified contrast (`19.8:1` Dark / `20.4:1` OLED / `17.9:1` Daylight), never clashes when two bright team colors meet an upset violet or close gold aura, and looks super sleek on both phones and living-room TVs. If Matt wants maximum bold stadium color wall-to-wall on his 75" TV, **Mix C** (or **Mix A** if he prefers team colors without state-aura hues) delivers full-bleed impact with verified `>18.5:1` score contrast.

---

### `KL-GAME-OPT` — Done (2026-12-31)
- **Status:** DONE (mockups only — zero changes to `index.html`, zero API calls)
- **Base:** `ag-preview` at `332d253` (`KL-COLOR-OPT`)

#### Options for Matt (`handoff/mockups/KL-GAME-OPT/` — 5 options × Phone `390×844` + 75" TV `1920×1080`)
All 10 PNGs use vivid, high-contrast team & stadium palettes with original art/names and zero trademarked names or classic looks (`"Tetris"` removed from all user-facing mockups; rename in `index.html` waits for the build task):

1. **Option 1 — Current Block Game (Baseline — Comparison Only)** (`opt1-baseline-phone.png`, `opt1-baseline-tv.png`):
   - *How it plays:* Existing `10×20` vertical well with classic 4-block falling pieces, Hold, Next queue, and line-clear scoring — included strictly as the before-baseline so Matt can compare against the 4 original sports-native replacements.
   - *Controls:* Touch tap buttons (`◀ ▶ Rotate Drop`) + keyboard (`← →` Move, `↑` Rotate, `Space` Drop).
   - *Fit:* Baseline reference only — uses the classic `10×20` well and 4-block silhouette we are replacing in `KL-GAME-B`.

2. **Option 2 — YARD LINE (9×16 Football Field Formation Stacker)** (`opt2-yard-line-phone.png`, `opt2-yard-line-tv.png`):
   - *How it plays:* Original **`9×16`** striped stadium turf board with a top Red Zone danger line and **3- & 5-block playbook formations** (`Goal-Line Cross`, `Wishbone V`, `Split-End U` — zero classic 4-block pieces) colored from today's teams; clearing lines marches the Drive Meter toward **TOUCHDOWN (+7 PTS)** and multi-line **2-PT CONVERSIONS (+8)**.
   - *Controls:* Touch thumb buttons (`◀ ▶ ↻ Audible ⚡ Snap`) + swipe gestures on phone; keyboard/TV D-pad (`← →` Move, `↑` Audible/Rotate, `Space`/`OK` Snap).
   - *Fit:* Keeps the instant falling-block arcade thrill Matt likes while giving the scoreboard an unmistakable, 100% original football identity tied to today's teams.

3. **Option 3 — BUZZER HEX (61-Cell Honeycomb Court & 24s Shot Clock)** (`opt3-buzzer-hex-phone.png`, `opt3-buzzer-hex-tv.png`):
   - *How it plays:* Original **61-cell hexagonal arena** (zero rectangular grid, zero falling gravity) where you place 2–4 hex team clusters (`3-Line`, `Triangle`, `4-Hex Arc`) to clear full lines across **all 3 axes** (horizontal + both diagonals); every clear resets the **24-second Shot Clock**, and multi-axis clears score **3× SWISH**.
   - *Controls:* Tap or drag hex clusters onto any valid court cells on phone; keyboard/TV remote (`1/2/3` pick cluster, Arrows move target, `Space`/`OK` place).
   - *Fit:* Plays fast and punchy with real basketball shot-clock adrenaline, looks ultra-distinct on a 75" TV, and works cleanly one-handed on phones.

4. **Option 4 — CHALKBOARD 9×9 (Coach's 3×3 Zone Playbook)** (`opt4-chalkboard-9x9-phone.png`, `opt4-chalkboard-9x9-tv.png`):
   - *How it plays:* Calm, zero-timer **`9×9`** tactical playbook split into nine **`3×3` coverage zones**; place 3 route tiles (`Audible 1-tile`, `Blitz T`, `Slant 3`) in any order to clear full rows, columns, or `3×3` zones, with a **`2×` Rivalry Bonus** when rival team colors clear together.
   - *Controls:* Tap or drag tiles straight onto the board on phone; keyboard/TV remote (`Tab` or `1/2/3` pick route, Arrows move cursor, `Space`/`OK` drop).
   - *Fit:* Built specifically for commercial breaks and TV timeouts — no falling timer means Matt can glance up at a live play and drop right back in without losing his run.

5. **Option 5 — CLUTCH KICK (One-Button Stadium Field Goal & Wind Arcade — Non-Block Mini-Game)** (`opt5-clutch-kick-phone.png`, `opt5-clutch-kick-tv.png`):
   - *How it plays:* Completely different sports mini-game (**not a block game**) — step onto the turf behind the tee, read the live stadium crosswind pulled from today's loaded game weather (`12 MPH ↗`), and lock two crisp meters (**1 · Aim** then **2 · Power**) to drill escalating game-winning kicks (`32 → 45 → 54 → 65+ yds`) with **Doink & In** and **Ice in the Veins** streak bonuses.
   - *Controls:* Pure **1-button** gameplay — single thumb tap anywhere on phone, or a single **`Space` / TV Remote `OK`** press on desktop and 75" TV.
   - *Fit:* Uses today's live matchups and stadium weather directly, requires zero D-pad juggling on a living-room TV remote, and feels genuinely native to a sports scoreboard.

- **Recommendation:** **Option 5 (`CLUTCH KICK`)** for maximum sports-native fun and effortless 1-button play on both phones and a 75" TV remote (directly tying into today's matchups and stadium weather with zero extra API calls). If Matt wants to stay in the block-puzzle lane instead, **Option 2 (`YARD LINE`)** is the strongest arcade replacement (original `9×16` turf + 3/5-block formations + TD Drive Meter) and **Option 4 (`CHALKBOARD 9×9`)** is the best relaxed commercial-break puzzle.

---

### `KL-COLOR-OPT` — Done (2026-12-31)
- **Status:** DONE (mockups & `handoff/LEGAL.md` only — zero changes to `index.html`)
- **Base:** `ag-preview` at `7be0344` (`KL-LEGAL`)
- **Carry-over (`handoff/LEGAL.md` on `ag-preview`):** Added the updated `handoff/LEGAL.md` matching the audited live `About & Legal` panel in `index.html` (including UFC & PGA Tour in the non-affiliation league list, full `Sources & credits` hosts, and exact on-device `Privacy` text) ready for Scoreboard Deploy to mirror onto `handoff`.

#### Options for Matt (`handoff/mockups/KL-COLOR-OPT/` — 5 options × Phone `390×844` + 75" TV D3 `1920×1080`)
All 10 PNGs use the same multi-state example slate (live close `BUF 21–24 KC`, live upset `CIN 20–17 PIT`, live blowout `BOS 112–84 WAS`, live 1-goal NHL `NYR 3–2 NYI`, upcoming w/ odds `BAL @ MIA`, and final `DET 31–20 GB`) with verified high-contrast scores/logos across Dark, OLED, and Daylight swatches:
1. **Option 1 — Keep Current (`opt1-keep-current-phone.png`, `opt1-keep-current-tv.png`):** Baseline Key Lime equal diagonal team split with no odds-driven color shift.
2. **Option 2 — Team-Color-Forward (`opt2-team-forward-phone.png`, `opt2-team-forward-tv.png`):** Deeper, richer saturated team-color gradients paired with a crisp `FAV` / `UPSET` / `★ FAV` odds pill and thin proportional top tension bar.
3. **Option 3 — Odds-Driven Tint (`opt3-odds-tint-phone.png`, `opt3-odds-tint-tv.png`):** Card background tint hue & intensity follow win probability (emerald heavy-favorite wash, warm gold/cyan close glow, violet upset border/pulse), keeping pure team colors on logos and score glow only.
4. **Option 4 — Smarter Placement / Edge Rails & Score Bar (`opt4-edge-bar-phone.png`, `opt4-edge-bar-tv.png`):** Jet-dark obsidian card body for maximum bar-distance score contrast (`18.6:1` Dark / `20.1:1` OLED), concentrating all vivid team color and odds proportion into thick 6px left/right edge rails and a sculpted WP score bar.
5. **Option 5 — Bold Full-Bleed Odds Tug-of-War Split (`opt5-live-tug-split-phone.png`, `opt5-live-tug-split-tv.png`):** Vivid full-bleed dual-team split whose diagonal white/gold seam physically shifts with live or pregame win probability (a 99% blowout floods ~84% of the card in the winner's color; a close game holds near center), anchored by an opaque jet-dark score capsule so scores & logos read effortlessly from 15 feet away.

- **Recommendation:** **Option 5 (Full-Bleed Odds Tug-of-War Split)** — it turns loaded win probability into an unmistakable across-the-room visual signal (blowouts vs toss-ups vs upsets read in 0.2 seconds on a 75" TV) while preserving vivid team identity and AAA score contrast (`17.4:1` Dark / `19.0:1` OLED / `16.2:1` Daylight) inside the dark score capsule. If Matt wants a calmer phone scroll with the same contrast, **Option 2** (richer team split + odds accent pill) or **Option 4** (edge rails + score bar) are the cleanest runners-up.

---

### `KL-LEGAL` — Done (2026-12-30)
- **Status:** DONE
- **Base:** `ag-preview` at `1dba00f` (`KL-TV-B`)
- **Final build (`index.html` on `ag-preview`):**
  - Preview: `1,997,419` bytes, `36,263` lines, SHA-256 `b3cdfd22488e9deb49dbaf320e8b87825e568e4f469ad554f3701f9fe0bfeab6`
  - Stripped (`PREVIEW_ONLY` removed): `1,996,148` bytes, `36,227` lines, SHA-256 `b203f8c7f86f3cf6a143a3a61a95bbda53a44dacd0fc4a97eed7283194d58943`
  - `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'`, `<footer id="app-disclaimer">`, `<dialog id="legal-modal">`, and `initKlAboutLegal` all live **outside** `PREVIEW_ONLY` and survive live stripping intact.

#### Main Job — Short Legal Footer Line & About & Legal Panel (`handoff/LEGAL.md` & `RULES.md`)
- **Short Legal Footer Line (`<footer id="app-disclaimer">`):** Replaced the long legacy disclaimer paragraph with the exact short line from `LEGAL.md` (`"Unofficial fan project · Not affiliated with any league, team, or data provider · For entertainment only · About & Legal"`). Always visible at the bottom of every view (Phone C2, Desktop/TV D3, Board view), styled to match Dark, OLED, and Daylight themes, and positioned cleanly above the floating dock (`14px` clear gap above dock at `1920×1080`, clear at `390×844` too, never covering tiles).
- **About & Legal Panel (`<dialog id="legal-modal">`, standalone `initKlAboutLegal` module registered as `aboutLegal`):** Matches `#settings-modal` styling (`.sm-hdr` / `.sm-body` / `.sm-sec` / `.sm-sec-t` with Dark, OLED, and Daylight support and zero new `backdrop-filter`). Opens from both the footer `"About & Legal"` button and a new `"About & Legal"` section in Settings (replacing the old `.sm-disc` paragraph; closes Settings cleanly when launched from Settings and restores `ScrollLock.syncDialogs()` on close).
- **Sources & Credits + Privacy Audit vs Actual Build (`LEGAL.md` reconciliation):**
  - **Every external host in `index.html` audited & verified against CSP + `fetch(` + image/link hosts:**
    - `ESPN` (`site.api.espn.com`, `site.web.api.espn.com`, `sports.core.api.espn.com`, `a.espncdn.com`, `www.espn.com`) — matches `LEGAL.md`.
    - `TheSportsDB` (`www.thesportsdb.com`, `r2.thesportsdb.com` CDN images) — matches `LEGAL.md` (noted fighter & team/league artwork + `r2.thesportsdb.com`).
    - `Open-Meteo` (`api.open-meteo.com`, `archive-api.open-meteo.com`, `geocoding-api.open-meteo.com`) — matches `LEGAL.md` (CC BY 4.0 link preserved; noted stadium geocoding).
    - `Polymarket` (`gamma-api.polymarket.com`) + `Kalshi` (`kalshi.com` outbound links only, zero Kalshi API fetches) — matches `LEGAL.md`.
    - `OpenF1` (`api.openf1.org`) & `Jolpica F1` (`api.jolpi.ca`) — matches `LEGAL.md`.
    - `BoxerBook` (`boxerbook.com`, loaded on demand on the Boxing tab) — matches `LEGAL.md`.
    - `Wikipedia` (`en.wikipedia.org`) & `Wikimedia Commons` (`upload.wikimedia.org`) — matches `LEGAL.md`.
    - `YouTube` (`www.youtube.com` outbound highlight search links) — matches `LEGAL.md`.
    - Zero undocumented external hosts found (`www.w3.org` appears only as inline SVG XML namespace).
  - **2 small `LEGAL.md` vs build refinements reconciled in the live panel:**
    1. Added **UFC** and **PGA Tour** to the non-affiliation league list alongside NFL, NBA, NHL, MLB, NCAA, Formula 1, NASCAR, IndyCar, and MLS (since the build includes active UFC and PGA tabs).
    2. Updated the **Privacy** wording to match what the build actually stores on-device: `sb-kl-learn-v1` / `sb-kl-personal-v1` store sports opened by time-of-day bucket, teams/games/filters/detail tabs opened, and dismissed alert types (14-day decay), plus favorites, watched games, settings, and temporary browser caches (`localStorage`, `sessionStorage`, IndexedDB) — it does **not** track dwell duration ("for how long"). Also noted the in-app **Board Learning** toggle and **Reset Learned Data** button in Settings alongside clearing browser site data.

#### Carry-Over Check from `KL-TV-B`: Phone Landscape (`844×390`, `932×430`)
- Checked `844×390` and `932×430` with both multi-sport live games and no-live slates: D3's `345px` Featured card did not fit cleanly alongside the top bar and floating bottom dock in `390–430px` viewport height.
- Added `(min-height: 600px)` to `isWideD3` (and `@media (max-width: 767px), (max-height: 599px)`) so sideways phones fall back cleanly to the existing compact cards / UP NEXT layout while tablets (`1024×768`, `800×1280`), laptops (`1280×720`), desktops (`1440×900`), and TVs (`1920×1080`) all keep D3.

#### Verification (`KL-LEGAL`, Local Example Data Only — Zero Live API Calls)
- **Guardrails vs live `main` (`500fab18`):** `fetch(` `5 → 5`, `backdrop-filter` `61 → 61`, `AudioContext`/WebGL/SVG lighting `0`, `_orig`/`_prev` `2 → 2`, balanced `PREVIEW_ONLY` markers (`2/2`, `0` leaks on strip; footer & `#legal-modal` intact after strip), CSS braces balanced (`6366/6366`), `node --check` **PASS** on both preview & stripped builds.
- **Playwright checks (`0` page errors, `0px` horizontal overflow):**
  - `390×844` Phone C2 & Board view: exact short legal footer below `#list` and clear of dock, opens `#legal-modal` from both footer & Settings (`0px` modal overflow, all required sections verified), closes cleanly, C2 unchanged (`hasC2: true`, `hasD3: false`).
  - `844×390` & `932×430` Sideways phones (live & no-live): D3 cleanly off (`hasD3: false`), clean Cards / UP NEXT fallback, footer visible below `#list`, `0px` overflow.
  - `1920×1080` TV D3: D3 active (`hasD3: true`), legal footer sits `14px` clear above the floating dock, `#legal-modal` opens cleanly (`526px` wide, crisp opaque surface).

---

### `KL-TV-B` — Done (2026-12-30)
- **Status:** DONE
- **Base:** `ag-preview` at `38884f1` (`KL-UP-B`)
- **Final build (`index.html` on `ag-preview`):**
  - Preview: `1,985,952` bytes, `36,006` lines, SHA-256 `9b3980f128b7d68601563b7971d88156e0d038957f785d719431d0a52d648ad5`
  - Stripped (`PREVIEW_ONLY` removed): `1,984,682` bytes, `35,970` lines, SHA-256 `43cfc4ff4ad264b3fc3f49292ca18958d3c53b7dbe7b079dcb3a7d87419d2822`
  - `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'` preserved outside `PREVIEW_ONLY`.

#### Main Job — 75-Inch TV Layout = D3 (`handoff/LOOK-PICKS.md` & `D3.html`)
- **Standalone Modular Feature (`initKlD3TvBoard`, registered as `d3TvBoard`, zero monkey-patching, zero new API calls):**
  - Active on wide screens (`≥768px`, desktop/TV/tablet) in `Cards` view on default unfiltered `All` + `Smart Sort` + `Any` time window across core team sports (`NFL`, `CFB`, `NBA`, `NHL`, `MLB`). Steps aside cleanly for `Board` view, any filter (`Live`/`Upcoming`/`Results`/`★`), any time window, manual sort (`Closest`/`Soonest`/`High Score`), or search. Leaves phone **C2** (`<640px`) 100% untouched.
  - **Shared Ranking (No Second System):** Reuses exact `compareLiveGames()` for live games (Featured Left + order inside each sport group) and `compareUpcomingGames()` / `upcomingImportanceInfo()` for upcoming games, reading only already-loaded payloads (`games[]`, `window.__allLivePool`, `window.SPORT_MEM`).
  - **D3 Layout & Mockup Fixes:**
    - Featured Left (`.d3-feature`) with `145deg` vivid team-color diagonal split, gold `#ffca3d` border, centered horizontal `.d3-b2cluster` (real team logos + huge tabular scores + clock pill), integrated `.d3-lines` period linescore table, football turf yard-line bar / live situation bar, gold reason box, and top stat leaders.
    - Right Grouped Live Column (`.d3-groups`): live games grouped by sport (`.d3-group`, balanced 2 columns at `≥1400px` or 2-col single-sport grid when one sport owns the right side; clean 1-col stack under `1400px` so `1280×720`, `1024×768`, and `800×1280` never clip team names). Empty sport groups disappear completely and remaining groups fill the space.
    - **Required mockup fixes verified (`0` clips):** Period headers (`Q1–Q4`, `P1–P3`) sit 100% inside `.d3-qtable` / `.d3-lines` with generous column gap (`6px`); 2nd team row and `TOTAL` use `min-height: max-content; overflow: visible` and are never cut off; secondary detail lines (`.d3-submeta`, `.d3-feat-leaders`) drop FIRST on shorter/narrower screens (`max-height: 820px` / `max-width: 1399px`) before shrinking scores.
    - Bottom Strip (`.d3-rail`): Recent Finals & Top Upcoming tiles filling 100% width via responsive `auto-fit` grid. Respects Spoiler Shield (tap-to-reveal blurred finals) and Card Content Toggles (`showOdds`, `showWeather`, `showPbp`).
    - **No-Live-Games Mode:** Top upcoming game (by `compareUpcomingGames`) fills Featured Left with start time, live countdown, and spread-aware win-chance bar; remaining upcoming & finals fill Right groups and Bottom Strip with zero dead space.
    - **Real Team Logos & Click-to-Detail:** Real `<img>` logos with crisp `onerror` monogram fallback; clicking or pressing Enter/Space on any same-sport or cross-sport D3 tile opens `#detail` cleanly (resolving `SPORT_MEM` games too).
    - **Order & Motion Guardrails:** Order is computed before first paint via `window.__klD3ActiveIds`; later order changes defer during scroll/wheel/touch/pointer/keyboard input (`900ms`) and glide calmly (`d3CalmGlide`), honoring Motion Dial (`data-motion="off"`) and `prefers-reduced-motion`.
    - **No-Duplicate Rule (`KL-FIX1`):** `_coreRender` excludes active-sport IDs shown in D3 from cards below and suppresses legacy `.v4-marquee` UP NEXT when D3 is rendered (`0` duplicates).

#### Small Follow-Ups (from `PLAN.md`)
1. **Desktop/TV ear-tab row gap (`~22px`):** Updated `@media (min-width: 640px)` Cards rules so `h2.sec-h.sec-live` / headers preceding `.has-smart-tab` use `margin-bottom: 34px` (`22px` measured clear gap) and multi-row live grids space stacked `.has-smart-tab` rows cleanly (`margin-bottom: 34px` on `article.game.live`, pulling following `h2.sec-h` back `-22px` so rows stay flush top & bottom and stacked ear tabs measure exact **`22px`** clear gap instead of `-12px` overlap).
2. **Board view `Recent results` full width:** Upgraded `activeGridSpec()` to use `window.matchMedia` matching exact CSS breakpoints, skipped hidden articles in `rebalanceListRows()`, wired `applyView()` to call `render(true)` + `rebalanceListRows()` on view switch (so D3 cleanly yields to Board view), and added pure-CSS `1 / -1` fallback for lone `h2.sec-day + article.game.final` rows.
3. **Slightly less desktop bottom padding:** Added `@media (min-width: 960px)` body `padding-bottom: calc(92px + env(safe-area-inset-bottom))` (`116px` with pin pill / A2HS), removing `76px` of empty bottom band on desktop/TV while keeping phones `<960px` at `168px` / `232px`.

#### Verification (`KL-TV-B`, Local Example Data Only — Zero Live API Calls)
- **Guardrails vs live `main` (`500fab18`):** `fetch(` `5 → 5`, `backdrop-filter` `61 → 61`, `AudioContext`/WebGL/SVG lighting `0`, `_orig`/`_prev` `2 → 2`, balanced `PREVIEW_ONLY` markers (`2/2`, `0` leaks on strip), CSS braces balanced (`6332/6332`), `node --check` **PASS** on both preview & stripped builds.
- **Playwright checks (`0` page errors, `0px` horizontal overflow, `0` period-header clips, `0` 2nd-row/total clips, `0` team-name clips):**
  - `1920×1080` Live (NFL + NBA + NHL): Featured Left (`nfl:nfl1`) + multi-sport grouped Right (`nba`, `nhl`, `nfl`) + Bottom Rail (`3` tiles), `0` duplicates, cross-sport NBA tile click opens `#detail` (`open: true`, `hasBOS: true`), Board view hides D3 & `Recent results` spans `1904/1904px` (`span 60`, `rightGap: 0`), manual Sort hides D3, `padBottom: 92px`.
  - `1920×1080` No-Live: Upcoming & Finals fill Featured + Right (`nba`, `nfl`) + Bottom Rail (`4` tiles) with `0` dead space and `0` duplicates.
  - `1280×720` Live & No-Live: Secondary leader/venue rows drop cleanly before shrinking scores, `0` clips, `0px` overflow.
  - `1024×768` Live & No-Live + `800×1280` Tablet Live: Clean responsive layout, `0` clips, `0px` overflow.
  - `1440×900` Live filter Cards view: Non-holiday desktop ear-tab gaps measured exact **`headerToTab: 22px`** and **`row1ToRow2Tab: 22px`**.
  - `390×844` Phone: C2 (`KL-UP-B`) unchanged (`hasD3: false`, `hasC2: true`, `c2Tiles: 3`, `padBottom: 168px`, `0px` overflow).

---

### `KL-UP-B` — Done (2026-12-30)
- **Status:** DONE
- **Base:** `ag-preview` at `83ff903` (`KL-FIX1`)
- **Final build (`index.html` on `ag-preview`):**
  - Preview: `1,919,491` bytes, `34,296` lines, SHA-256 `96a5a305ff6d17c856af6e63180d1b05f4de3eb28a4a6f3f2e538f9369130e21`
  - Stripped (`PREVIEW_ONLY` removed): `1,918,221` bytes, `34,260` lines, SHA-256 `76c0904a21d97ef97d9a23049aa21441a79038cb2ea8cc6ec2326cad613fbc40`
  - `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'` preserved outside `PREVIEW_ONLY`.

#### Main Job — Phone Upcoming Tiles = C2 with Importance Order (`handoff/LOOK-PICKS.md` & `C2.html`)
- **Unified Upcoming Importance Ranking (`upcomingImportanceInfo`, `compareUpcomingGames`):** Extended the board's existing Smart Sort right alongside `compareLiveGames()` (no second ranking system, zero new API calls). Ranks from already-loaded data: favorites (`★`) first → stakes (playoff/clinch/division lead/seed battle from `storyStakes` + game notes, rivalry / same-division, close standings / winning-record matchups, close pregame odds, national TV, capped on-device learning boost) → earlier start time tie-breaker.
- **Phone C2 Layout (`<640px` inside `upTile` / `marqueeHTML` / `window.__v4UpNextIds`):**
  - Oversized gold-rimmed diagonal team-color Hero tile on top + 2-column grid of smaller diagonal face-offs below (up to 5 upcoming games in C2; 1 game = big Hero only; odd grid count = last tile spans both columns via `.c2-span2`).
  - Hero shows sport-specific `"NEXT KICKOFF"` / `"NEXT TIPOFF"` / `"NEXT PUCK DROP"` / `"NEXT FIRST PITCH"` **only** when that game is truly earliest; otherwise shows its featured/top-game tag + TV.
  - All mockup fixes applied: small-tile countdown `12px` at `390px` wide, clean dark text plates (`.c2-tplate`, `.c2-snrow`) so the diagonal slash never runs behind team names or records, real team logos (`<img>` with `onerror` fallback), dark-team lift threshold tuned to `lum < 0.014` so royal blue/purple/navy primaries (BUF, BAL, DAL) stay true while near-black primaries (PIT, LV, BKN) lift cleanly, and long nicknames/venues fit cleanly at `360px` wide.
  - One honest reason label + proof per tile strictly from loaded data (no hype/invented facts). Respects Card Content Toggles (`showOdds`, `showWeather`), Motion Dial, and `prefers-reduced-motion`.
  - Scroll/touch guard prevents C2 reordering while the user is actively scrolling or touching; deferred updates apply a calm glide (`c2CalmGlide`).
  - Kept `KL-FIX1` no-duplicate rule: games in C2 are excluded from the main card list below on default `All` (Smart Sort / Any Time), and every game remains 100% reachable in `Upcoming`, other sorts, time windows, and search.
  - Desktop/TV (`≥640px`) layout left unchanged (pending `KL-TV-B`).

#### Small Follow-Ups from `KL-FIX1` Audit
1. **League label never shrinks + 1 main network fallback + full tooltip:** Locked `#list .game.rt > .rt-top > .rt-lg` to `flex: 0 0 auto; min-width: max-content` (hiding `.rt-wx` under `480px`), added `tvRawNames(c)` → `g.tvRaw` so tooltips always show the full un-shortened network name (e.g. `"NBA League Pass, NBC Sports Bay Area"`), and capped `tvPill` to 1 main network (`NBA LP`) whenever combined text wouldn't fit (`0px` clipping at `360×800`, `390×844`, and `1920×1080`).
2. **Phone `"Live now"` (`h2.sec-live`) → first ear tab gap:** Increased `h2.sec-live` `margin-bottom` to `28px` on phones (removing double `[data-evt]` top margin under `h2.sec-h`) so normal non-holiday days measure an exact **`14px`** clear gap at both `390×844` and `360×800`.
3. **Portrait Jumbotron overlap (`.jb-trec` covering `.jb-ls`):** Added portrait/narrow (`max-width: 760px` portrait / `max-width: 560px`) rules setting `min-height: min-content; overflow: hidden` on `.jb-match` / `.jb-team` with balanced logo/name/score/alert sizing. Verified `97px` clearance at `390×844` and `85px` at `360×800` (`0` overlap).

#### Verification (`KL-UP-B`, Example Data Only — Zero Live API Calls)
- **Guardrails vs live `main` (`500fab18`):** `fetch(` `5 → 5`, `backdrop-filter` `61 → 61`, `AudioContext`/WebGL/SVG lighting `0`, `_orig`/`_prev` `2 → 2`, balanced `PREVIEW_ONLY` markers (`2/2`, `0` leaks on strip), CSS braces balanced, `node --check` **PASS** on both preview & stripped builds.
- **Playwright checks (`0` page errors, `0px` horizontal overflow):**
  - `390×844`: Upcoming C2 Hero `nfl_big` (BUF `#00338d` `12-3 · Away` vs KC `14-1 · Home`, `NFL TOP GAME · CBS`) + 4 small grid tiles (`smallCdPx: 12`), 0 duplicates (`6/6` unique, `6` in Upcoming), 1-game NHL Hero only (`NEXT PUCK DROP · TNT`), 4-game MLB odd grid `.c2-span2` full width; Live NBA `.rt-lg` `"NBA"` unclipped, `"NBA LP"` unclipped with full tooltip `"NBA League Pass, NBC Sports Bay Area"`, non-holiday `tabGap: 14px`; Portrait Jumbotron `97px` gap (`0` overlap).
  - `360×800`: Upcoming C2 `0px` overflow, 0 duplicates, odd grid `.c2-span2` full width; Live NBA `"NBA"` unclipped, `"NBA LP"` unclipped, non-holiday `tabGap: 14px`; Portrait Jumbotron `85px` gap (`0` overlap).
  - `1920×1080`: TV layout untouched (`isC2: false`), 0 duplicates (`6/6` unique), Live NBA `"NBA"` & `"NBA LP"` unclipped with full tooltip.

---

### `KL-FIX1` — Done (2026-12-30)
- **Status:** DONE
- **Base moved in:** `handoff/builds/key-lime-r5.html` (`1,878,372` B, SHA-256 `a4a2827f...`) onto `ag-preview` as `index.html`, then patched for all 7 `KL-FIX1` items.
- **Final build (`index.html` on `ag-preview`):**
  - Preview: `1,888,288` bytes, `33,487` lines, SHA-256 `627107ddb9c41f188252b8e53c9e3f68e38f1033ece94a04bdba0ceb3f201a7c`
  - Stripped (`PREVIEW_ONLY` removed): `1,887,018` bytes, `33,451` lines, SHA-256 `295cb66187177d8bee05fe96708787e6394eef7f456587920468d6d9c0848597`
  - `APP_VERSION = '2.11'`, `APP_CODENAME = 'Key Lime'` stay outside `PREVIEW_ONLY`.

#### What `v2.11 · Key Lime` changed compared with live `v2.10 · Jellybean`
- **Media Browse Bar & Layout:** Moved slate filters (`All / Live / Upcoming / Results / ★`), Time Window pills (`Any / Today / Tonight / Next 48h / Last 24h`), Smart Sort (`Smart / Closest / Soonest / High Score`), and `Cards | Board` view switch into a unified top browse bar; logo-only 32px sport dock; full-width `.time-window` headers; LCM grid row rebalancing (`rebalanceListRows`) to eliminate dead right-hand gutters.
- **On-Device Personalization (`window.__klPersonal`, zero new APIs):** Catch-up line after ≥10 min away (reuses `#jb-slate-pulse`, respects Spoiler Shield), Card Content toggles (Betting / Weather / PBP everywhere including Jumbotron), Per-Team Alerts (`Every score` / `Big moments` / `Quiet`), 14-day decayed Learning Board (capped boost, never outranks pinned `★`), Suggest a Pin, per-sport filter + Detail tab memory (empty-Live fallback to `All`), Usual-time sport startup (only when `startupMode === 'defaultSport'`), Quieter Alerts (single master toggle + reset preserving pins/toggles/alerts).
- **Visual & Interactive Polish:** Redesigned Game Detail screen (`.dp-logo-disc` hero + instant `.kl-dp-snap` Linescore / WP & Odds / Leaders from already-loaded data), matching Jumbotron (`Hero + Rail`, `Quad Wall 2×2`, `Isolate`, `Bar Clean`), GPU-composited Score Moments (honoring Motion Dial), outdoor Q1→Q4 snow/rain/dusk progression FX, dark-primary team color lift (`klVibrantTeamHex`), and expanded 11-shape block game (pending replacement in `KL-GAME`).

#### Fixes Applied in `KL-FIX1`
1. **Header overlap on phones (`h2.sec-live` vs `.smart-tab-row`):** Added `margin-bottom: 16px` on phones (`22px` on `≥640px`) for `h2.sec-live` and section/window headers preceding `.has-smart-tab` cards (scoped off Board view where ear tabs are hidden), plus `margin-top: 22px` between stacked `.has-smart-tab` cards on 1-col phones. Verified exact `14px` clear gap at `390×844` and `360×800` (`22px` at `1440×900` / `1920×1080`).
2. **Same game shown twice (`UP NEXT` strip vs full card below):** Exposed shared pure helper `window.__v4UpNextIds(list, sp)` in the `UP NEXT` module (no monkey-patching). When `filter === 'all' && !q && timeWindow === 'any' && sortMode === 'smart'` and 0 live games exist, `_coreRender` excludes the UP NEXT game IDs from `rest` before section/window headers and `marqueeHTML` renders those exact IDs. Switching to `Upcoming`, `Results`, Search, any Time Window, or any non-Smart Sort hides `UP NEXT` and shows every game as a full sortable/filterable card.
3. **Vivid cards:** Replaced the muted r5 gradients (`L11413–L11430`) with diagonally separated Away (top-left `10% 10%`, `74% → 38%`) and Home (bottom-right `90% 92%`, `72% → 36%`) sweeps over obsidian, crisp 3px team-colored side rails, and luminous team-tinted `.rt-row` sheens (plus OLED & Daylight parity). Kept `klVibrantTeamHex` dark-team lift and capped pure-white alt colors (`#ffffff`, e.g., BKN) to metallic silver `#94a3b8` so white header labels stay crisp.
4. **Merged missing `v2.10.1` fixes (`handoff/builds/v2101-fixes.css`):**
   - Hidden redundant NBA `.v3-court` bar on main cards (`#list .game.rt[data-card-sport="nba"] > .v3-court`).
   - Hidden duplicate `.jb-radar-pill.is-upset` / `.upset-pill` when `.smart-pill.sp-upset` ear tab is shown.
   - Merged Jumbotron `@media (max-width: 760px)` horizontal-scroll toolbar rule and `@media (max-height: 560px)` `overflow: hidden` on `.jb-match` (plus `.jb-team` overflow/alignment and hiding `.jb-field`/`.jb-play` on short landscape).
   - Preserved r5's `28px` single-row `.rt-top` header and larger `.rt-score` sizes (`38.7px` phone / `42.9px` desktop).
5. **Phone network label (`NBA League Pass` cut to `"League P"`):** Shortened `/nba league pass/` → `'NBA LP'` in `shortTv` (full name kept in `title`), hid `.tv-ico` under `480px`, and raised phone `.tv-pill` `max-width` from `72px` to `104px`. Verified `0px` clipping at `390×844` and `360×800`.
6. **Bottom dock clearance & opening visibility:** Removed `52px` empty top padding when `#finals-ticker` is hidden, tightened `#util-row` and `#kl-media-bar` on `<640px`, and raised `body` `padding-bottom` to `calc(168px + env(safe-area-inset-bottom))` (`232px` when `#a2hs.on` or `body.has-pin-pill`). Verified both teams of the first card sit well clear of the bottom dock on opening (`390×844` & `360×800`) and the last card scrolls fully clear of the dock.
7. **Board view diagnosis & fix:**
   - **Real bug fixed:** When 1 or 2 live games are active, `_coreRender` wraps them in `<div class="live-spotlight">` (`display: contents`). The LCM grid CSS rules only targeted `#list > article.game` and missed `#list > .live-spotlight > article.game`, causing 1–2 live cards to collapse to 1 single LCM track (`110px` wide at `1440px` in Board view, `229px` in Cards view). Fixed by adding `#list > .live-spotlight > article.game` across all Cards & Board breakpoints.
   - **Button click check:** Clicking `#kl-view-switch button[data-kl-view="board"]` works reliably across all 4 viewports (`data-kl-view="board"` activates immediately and both cards fill the full row cleanly). Note for automated tests: Playwright substring matching `getByRole('button', { name: 'Board' })` (without `exact: true`) resolves to 3 buttons because `"Scoreboard"` contains `"board"` (`#tetris-dock-btn` `"Halftime Arcade: Scoreboard Tetris"`, `Board`, and `.gp-btn` `"Pin ... to floating scoreboard"`). Using `exact: true` or `button[data-kl-view="board"]` targets the Board toggle unambiguously.

#### Verification (Example Data Only — Zero Live API Calls)
- **Guardrails vs live `main` (`500fab18`):** `fetch(` `5 → 5`, `backdrop-filter` `61 → 61`, `AudioContext`/WebGL/SVG lighting `0`, `_orig`/`_prev` `2 → 2`, balanced `PREVIEW_ONLY` blocks (`2/2`, `0` leaks on strip), CSS braces balanced, `node --check` **PASS** on both preview & stripped scripts.
- **Playwright viewport checks (`0` page errors, `0px` horizontal overflow):**
  - `390×844`: `tabGap: 14px`, first card rows `486/546px` vs dock `706px`, `NBA LP` unclipped (`54/54px`), `.rt-top: 28px`, `.rt-score: 38.72px`, last card clears dock, Board `[183, 183]`, NFL UP NEXT `0` overlap (`4/4` unique, all 4 in Upcoming & Sort).
  - `360×800`: `tabGap: 14px`, first card rows `486/546px` vs dock `662px`, `NBA LP` unclipped (`54/54px`), last card clears dock, Board `[168, 168]`, NFL UP NEXT `0` overlap.
  - `1440×900`: `tabGap: 22px`, Board `[707, 707]` (fixed from `110px`), `.rt-top: 28px`, `.rt-score: 42.88px`, NFL UP NEXT `0` overlap.
  - `1920×1080`: `tabGap: 22px`, Board `[947, 947]`, `0` errors.
  - `667×375` landscape Jumbotron (`All Sports`): `.jb-bar` `display: flex; overflow-x: auto`, `.jb-match` `overflow: hidden`.

## Known Issues / Deferred to Next Tasks (Per `PLAN.md` & `NEXT.md`)
- Legal footer line + About & Legal panel (`handoff/LEGAL.md`) is scheduled as `KL-LEGAL`.
- Long empty TV/desktop upcoming tiles left untouched — scheduled for Matt's `C2` (`KL-UP-B`) and `D3` (`KL-TV-B`) builds.
- Block game ("Tetris") rename/redesign options task is scheduled as `KL-GAME`.

## Needs Matt
- None for `KL-FIX1`.

## Ideas
- None added in this task.
