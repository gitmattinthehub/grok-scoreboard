# LK-SPLIT map — v2.12 Loki module split, steps A + B

Branch: `lk-split`, created from `main` 78dbc2c (v2.11.3, sw cache `scoreboard-pwa-v2.11.3`). Branch only. Nothing here is live.

**Line numbers** are from `main` 78dbc2c `index.html` (39,758 lines, 2,143,008 bytes). Step B removed the inline `<style>` block, so in the `lk-split` `index.html` every line after old line 15100 moved up by **15,061**. To convert: new line = old line − 15,061 (only for old lines > 15100). Example: the main script tag was at 15229 and is now at 168; KL-LEGAL was at 39663 and is now at 24602.

Step A changed no code. Step B moved the CSS only (see "Step B result").

## 1. File structure (main 78dbc2c)

| Lines | Part | Purpose |
|---|---|---|
| 1–30 | `<head>` meta, icons, manifest | CSP (line 8), PWA meta, iOS splash links, manifest |
| 31 | Inline theme boot script | Reads `scoreboardSettings-v1` before first paint and sets `data-theme` / `data-rm`. Must stay inline and before the CSS. |
| 32–15100 | One `<style>` block (15,067 CSS lines, 826,527 bytes) | All CSS. **Moved to `css/` in step B.** |
| 15101 | `</head>` | |
| 15102–15228 | `<body>` shell | Splash (15103–15186, inline SVG), top bar, header with sport nav and filters (15189–15209), panels, `#list`, legal footer (15223), dialogs `#legal-modal`, `#detail`, `#settings-modal`, `#notif-prompt` (15224–15227) |
| 15229–39756 | One inline `<script>` (24,526 lines, ~1.30 MB) | All JS, classic script, `'use strict'` |
| 39757–39758 | `</body></html>` | |

Other repo files: `sw.js` (63 lines), `manifest.json`, icons, `splash/`. `/workspace/scoreboard/build.mjs` + `src/` is an old Apple Pie era source split. It is **not** the source of the live file and is stale. Do not build from it.

## 2. CSS blocks (main lines, all inside 33–15099)

Each boundary below is at CSS top level (brace depth 0), which is why the step B files could be cut there without splitting a rule.

| Lines | Block |
|---|---|
| 33–2672 | Base: reset, tokens, header, sport nav, filters, cards, detail dialog, dock, themes basics |
| 2673–2773 | v2.0 cleanup: racing pills, offline pill, HUD clipping fixes |
| 2774–3387 | v3.1 Live Pulse: studio themes, moment strips, jumbotron takeover FX, daylight theme |
| 3388–4476 | v3.2 Apex: racing pit wall, mini turf, parlay builder, daylight polish |
| 4477–4812 | v2.1 / v2.1.1 Brownie: playoff matchups, matchup sheet, bracket, fav bar |
| 4813–5042 | v2.2 Brownie: box score, odds trends, flip clock, UFC countdown |
| 5043–5672 | v2.3 Cheesecake: Up Next, splash remix, compact mode, smart pills, odds bar |
| 5673–5689 | SD-104 playoff bracket round tabs |
| 5690–6133 | v2.4 Donut: holiday frames, win % scrubber, stats tab |
| 6134–6319 | v2.5 Eclair: boxing tab |
| 6320–6620 | v2.6 Fudge: Jumbotron mode |
| 6621–7206 | v2.7 Gelato: tactile elevation, team schedule popup |
| 7207–7642 | v2.8 Hazelnut: living motion |
| 7643–8700 | v2.9 Ice Cream: widescreen TV grid, spotlight, filters |
| 8701–9473 | v2.10 Jellybean + r2: new feel, spoiler shield |
| 9474–10876 | v2.11 Key Lime r3: vivid colors, side-by-side tiles, Clutch Kick, weather |
| 10877–11470 | v2.11 Key Lime r4: spacing, grid rebalancer, detail screen, settings |
| 11471–11818 | KL-COLOR-B Mix B (locked by Matt) |
| 11819–11968 | KL-FIX1 header gap, dock clearance |
| 11969–12465 | KL-UP-B, phone upcoming tiles C2 |
| 12466–13530 | KL-TV-B D3 75-inch TV layout, featured card, sport groups, bottom rail |
| 13531–13690 | KL-LEGAL footer line and About & Legal panel |
| 13691–14603 | v2.11.2 J5 Stadium LED Jumbotron, Q4 Bold Split Quad Wall, F1 drive bar |
| 14604–15039 | v2.11.2 KL-JUMBO-B-fix1 and SD phone/desktop fixes |
| 15040–15099 | v2.11.3 sport group fix, `.al-sec[hidden]` |

`!important` count: **2,118** occurrences (the "~120" figure in the task is out of date). All 2,118 are preserved byte for byte. `url()` appears only as inline `data:` SVGs, and there is no `@import`, so moving CSS into `css/` breaks no relative paths.

## 3. JS sections (main lines)

The script has 905 top-level statements: 572 function declarations, 323 top-level `const`/`let`/`var`, and about 40 IIFEs that are self-contained feature modules. Sections below follow those boundaries. Every top-level statement falls in exactly one section (checked).

| Lines | Section | Purpose |
|---|---|---|
| 15230–15442 | core | `IS_PREVIEW_BUILD`, `APP_VERSION` 2.11.3, `APP_CODENAME`, `FEATURES` (15236–15258), `registerSport` / `registerFeature` / `registerPostRenderHook`, snapshot freshness guard, `render`/`refresh`/`show` router, `ScrollLock`, `ICONS`, `API`, `SPORTS` |
| 15443–15463 | season | Season and playoff window helpers (`window.__v26Season`) |
| 15464–15689 | storage | `$`, `esc`, quota-safe localStorage (`save`/`load`, protected keys, eviction), TTL cache, IndexedDB mirror (`grok-scoreboard-cache-v1`), `SPORT_MEM` hot cache, boot hydration |
| 15690–15768 | format | Date/time formatters, Key Lime time/bowl/day-bucket helpers |
| 15769–15856 | settings | `favs`, `SETTINGS_KEY`, `DEFAULT_SETTINGS`, `getSettings`/`saveSettings`/`applySettings`, haptics |
| 15857–15882 | launch | URL launch params (`?sport=`, `?filter=`), `sport`, `filter`, `games`, `timer` state |
| 15883–16031 | data-fetch-cache | Rate limiting, `NetHealth`, `UnifiedCache`, `apiFetch`, `getJSON` (ESPN and others) |
| 16032–16347 | story-standings | Game story, standings, playoff picture data, injuries, milestones |
| 16348–16688 | sentient | Sweat index, alerts, story lines, key matchup |
| 16689–16926 | paint | `paintList`, surgical card patching, scroll-safe paint deferral |
| 16927–17812 | playoffs | Playoff picture bar, matchup sheet, CFP rounds, bracket availability |
| 17813–18050 | slate-refresh | Slate windows, day caches, `_coreRefresh`, poll delay |
| 18051–18281 | weather | Open-Meteo queue/cache (`om-cache-v1`), geocoding, `weatherAll` |
| 18282–18709 | markets-odds | Polymarket, odds legs, odds tracker, popup news |
| 18710–19084 | pins-ranking | Pinned teams, live/upcoming importance ranking, rivalries |
| 19085–19748 | cards-render | `_coreRender`, filters, sport badges, summary/leaders, Kalshi links |
| 19749–20350 | header-gestures | Header search, compact toggle, sheet swipe, pull to refresh, detail open/close bubble, swipe between sports, `_coreShow` |
| 20351–21812 | hud-livefx | Win probability bars, clocks, live situation HUDs, live animations, Mix B color state |
| 21813–22147 | card | `card()` HTML, event/holiday wraps, smart state pills |
| 22148–22645 | ufc | UFC cards, rankings, event summaries |
| 22646–23645 | details | `details()`, detail tabs, box score, stats, plays, win-prob chart, recap, UFC detail |
| 23646–23757 | prewarm-sw | Background prewarm of other sports, **service worker registration (23753)** |
| 23758–23779 | header-hide | Hide header on scroll down |
| 23780–23864 | calendar | Add to calendar / ICS |
| 23865–23938 | loading-splash | Loading state, skeletons, splash hide |
| 23939–23987 | a2hs | Install / Add to Home Screen banner |
| 23988–24190 | look-dock | Look upgrade, dock clearance |
| 24191–24684 | lafx | Live animation FX engine, intro, preview demo (preview gated) |
| 24685–24976 | dock | Sport dock, reorder, hidden sports |
| 24977–25315 | pinned-pill | Floating pinned game pill, PiP hooks |
| 25316–25549 | pass2 | Pass 2 module (settings additions, hooks) |
| 25550–25720 | finals-ticker | Top finals ticker and conveyor hooks |
| 25721–26102 | rope-motion | Rope/elastic motion, ticker engine |
| 26103–27360 | racing | Racing v3 module, **`registerSport('racing')` at 27353** |
| 27361–27557 | pga | PGA module, **`registerSport('pga')` at 27551** |
| 27558–27806 | notifications | Notifications and sentient alerts |
| 27807–27919 | settings-ui | Grouped settings modal and boot |
| 27920–29287 | livepulse-v3 | Themes, TV mode, pulse bar, moment strips |
| 29288–29744 | bracket | Elevated playoff bracket |
| 29745–30456 | brownie-v22 | Box score, odds tab, UFC/racing RC, PiP mini pill |
| 30457–30603 | cheesecake | Up Next, detail polish |
| 30604–30830 | donut-scrubber | Win % scrubber |
| 30831–32001 | boxing | Boxing module, **`registerSport('boxing')` at 31983** |
| 32002–34052 | jumbotron | Jumbotron mode incl. **Q4 Quad Wall** (`quadTileHTML` 32766, `q4WatermarkHTML` 32749), `window.__jumbotron` |
| 34053–34775 | living-motion | Living motion |
| 34776–34939 | playoff-live-refresh | Playoff live refresh |
| 34940–36320 | clutch-kick | **Clutch Kick game**, `window.__clutchKick`, `sb-clutch-kick-v1` |
| 36321–36405 | tidy-utility | Utility bar tidy-up |
| 36406–37450 | jellybean | Jellybean module |
| 37451–37746 | keylime | Key Lime r3: view switch (Cards/Board), sort, time window |
| 37747–38633 | keylime-r4 | Grid rebalancer, detail snapshot, score moments, personalization |
| 38634–39662 | d3-tv-board | KL-TV-B D3 TV board, All Live sport groups (v2.11.3) |
| 39663–39755 | legal | **About & Legal panel**, text built as JS strings, `window.__klLegal` |

Sport adapters: only racing, PGA and boxing register through `registerSport`. NFL, CFB, NBA, NHL, MLB and UFC run through the core path (`_coreRender`/`_coreRefresh`/`_coreShow`) with sport branches inside shared functions. Step D should not assume one adapter per sport exists today.

## 4. Dependency graph (summary)

Full per-section lists are in Appendix A. The shape:

- **Bottom layer (no or few deps):** core, storage, format, season, settings, launch.
- **Data layer:** data-fetch-cache → storage; weather → data-fetch-cache, storage; markets-odds → weather, data; story-standings → data; slate-refresh → storage, data, sentient, markets, loading-splash.
- **Render layer:** cards-render → card, hud-livefx, pins-ranking, markets, paint, ufc; card → hud-livefx, ufc, sentient; details → cards-render, story-standings, hud-livefx.
- **Feature modules (IIFEs) read core globals directly** rather than through `registerFeature`: jumbotron, jellybean, keylime, keylime-r4, d3-tv-board, clutch-kick all read `sport`, `games`, `SPORT_MEM`, `favs`, `esc`, `render`.
- **Cycles exist** between sections, e.g. core's `render` calls `_coreRender` (cards-render), `_coreRefresh` (slate-refresh) and `_coreShow` (header-gestures), which are declared later. This works only because those calls happen after the whole script has run. Splitting into classic scripts keeps that guarantee only if load order puts every declaration before the first call. ES modules would too, but they break the inline `onerror` globals (see flaw-check).
- **Cross-section writes** (assignment to a `let`/`var` declared in another section): header-gestures writes 18 (sport, filter, games, timer, expanded flags, liveSub…), slate-refresh writes 9, look-dock 8, rope-motion 8, pass2 5, pinned-pill 4. Across files these assignments fail silently or throw if the variable becomes module-scoped. They need a shared state object or setters.
- **`window.*` API surface:** 96 properties assigned, e.g. `ScrollLock`, `SPORT_MEM`, `NetHealth`, `UnifiedCache`, `apiFetch`, `__jumbotron`, `__clutchKick`, `__klLegal`, `__klD3`. Later modules and the test harnesses use these.

## 5. Storage keys

User state (protected from eviction, see `PROTECTED_KEYS` 15468):
`scoreboardSettings-v1`, `scoreboardFavorites`, `scoreboardFavs`, `scoreboardWatched-v1`, `scoreboardLockedTickets-v1`, `scoreboardPinnedGame-v1`, `scoreboardPinnedGame`, `scoreboardDockOrder`, `scoreboardDockHidden`, `scoreboardTrack-v1`, `sport`, `compact`, `scoreboardCompact`, `racingSeries`, `racingNascarSub`, `sportPins-v1`, `hiddenSports-v1`, `sportOrder-v1`, `allLiveOrder-v1`, `sb-notif-prefs-v2`, `sb-notif-prompted-v2`, `a2hs-dismissed`, `sb_a2hs_dismissed_v2`, `sb-last-synced-v1`.

Other user prefs: `sb-jellybean-prefs-v1`, `jb-prefs-v1` (Jumbotron), `sb-clutch-kick-v1`, `sb-auto-theme-v3`, `sb-keylime-view-v1`, `sb-keylime-sort-v1`, `sb-keylime-time-v1`, `sb-kl-personal-v1`, `sb-kl-learn-v1`, `sb-kl-snap-v1`, `sb-later-week-open`, `ufcExpanded`, `boxingExpanded`, `odds-track-v1`.

Caches (evictable): `games-<sport>`, `scoreboardDays-v1-<sport>`, `st-v2-<sport>`, `pm-v1-<series>`, `livecount-v1-<sport>`, `rp-cache-racing`, `rp-cache-pga`, `rp-cache-jol-res`, `rp-cache-of1-stints-*`, `rp-cache-<sport>`, `om-cache-v1`, `ttl-cache-*`, `ufcRankingsCache`, `bxk-schedule-v1`, `bxk-results-v1`, `bxk-rank-v1-*`, `bxk-img-v2:*`.

sessionStorage: `hz-runs-v29`, `sb-pulse-dismissed-v1`. IndexedDB: `grok-scoreboard-cache-v1`.

The split must not rename or drop any key. Learning stays on the device.

## 6. Dead-code candidates (list only; step F decides)

Top-level declarations with no reference anywhere in the file (checked by scope analysis and by text search):
`idbGet` (15554), `SLIP_FMT` (15693), `lastMeetingHTML` (16504), `streaksHTML` (16537), `ppConfIdx` (17065, written never), `weather` (18207, wrapper never called; `weatherAll` is used), `mlDecimal` (18491), `fmtAm` (18492), `legOdds` (18493), `legResult` (18498), `lineMoveHTML` (19477), `ufcResultBox` (19727), `HL_SERIES` (19842), `hlYear` (19847), `gameClockBarHTML` (20376), `laScores` (20964), `laPopKind` (21041), `fieldMarkerHTML` (21415), `winTugHTML` (21427), `hudDDPillHTML` (21595), `hudFirstDownHTML` (21599).

Not dead, even though nothing calls them from JS: `rtImgFail`, `fmFail`, `tugFail`, `segFail` are called only from inline `onerror="..."` attributes in generated HTML.

Feature flags never read: `FEATURES.racingV3`, `silentPolling`, `lockedTopTicker`, `themePresets`, `tvCommandCenter` (false), `watchSlip`. `liveSimulator` is read only through `IS_PREVIEW_BUILD`. Check before removing a flag; a flag can be documentation.

Legacy path still reachable: `ppMatchupsLegacyHTML` (17307) is called from 17305 and 29658.

## 7. Proposed final layout and load order

Keep **classic scripts** (`<script src>`, no `type="module"`) loaded in order. They share the global scope exactly like today's single inline script, so top-level `function`/`var` stay global and inline `onerror` handlers keep working. `const`/`let` top-level bindings are shared across classic scripts too.

```
index.html                 shell: head (meta, theme boot, css links), body markup, script tags
css/01..08-*.css           done in B (later: optionally regroup per feature, same order)
js/core.js                 core, season, format, settings, launch, storage
js/data.js                 data-fetch-cache, weather, markets-odds, story-standings, slate-refresh, prewarm
js/sports/racing.js        racing adapter
js/sports/pga.js           pga adapter
js/sports/boxing.js        boxing adapter
js/sports/ufc.js           ufc cards
js/ui/cards.js             paint, cards-render, card, hud-livefx, pins-ranking, sentient
js/ui/details.js           details sheet + detail modules (brownie-v22, donut-scrubber)
js/ui/playoffs.js          playoffs, bracket, playoff-live-refresh
js/ui/chrome.js            header-gestures, dock, pinned-pill, finals-ticker, rope-motion, a2hs, splash, calendar, header-hide, tidy-utility, look-dock, lafx, pass2
js/ui/jumbotron.js         jumbotron + Quad Wall, living-motion, livepulse-v3
js/ui/jellybean.js, js/ui/keylime.js (r3, r4, d3-tv-board)
js/notifications.js        notifications
games/clutch-kick.js       Clutch Kick (lazy in LK-GAMES; eager until then to keep behavior identical)
legal/about-legal.js       About & Legal panel
sw.js                      F: precache all of the above
```

Load order = today's source order, so behavior stays identical:
core → data → (paint/cards/hud/pins/sentient) → ufc → details → prewarm/sw → chrome pieces → racing → pga → notifications → settings-ui → livepulse-v3 → bracket → brownie-v22 → cheesecake → donut → boxing → jumbotron → living-motion → playoff-live-refresh → clutch-kick → tidy → jellybean → keylime → keylime-r4 → d3-tv-board → legal.

Scripts must be **parser-blocking** (plain `src`, no `defer`/`async`) only if any code relies on running before `DOMContentLoaded`. Today the inline script runs at the end of `<body>`, so classic scripts at the same place in the same order behave the same. Do not add `defer` unless tested: deferred scripts run after document parse, which changes timing relative to `DOMContentLoaded`.

## 8. Adversarial flaw-check

| Risk | Why it can break | How the steps avoid it |
|---|---|---|
| Load order | Later modules call functions declared earlier; core `render` calls `_coreRender` declared later, which is fine only after full load. A wrong order gives `ReferenceError` or `undefined`. | Keep source order exactly. After each step, compare the list of top-level declarations and run the screenshot matrix plus console check. |
| Globals defined later / TDZ | `const`/`let` are in the temporal dead zone until evaluated. Code that runs at load time and touches a later `const` throws. | Do not reorder. Do not convert to `type="module"`. Check for load-time calls across the cut line before each move. |
| Cross-section writes | 60+ assignments to `let`/`var` declared in another section (Appendix A). Works across classic scripts; breaks if a file becomes a module or wraps in a function. | Classic scripts only. If a shared state object is ever introduced, do it as its own step with its own match. |
| Inline handlers | `onerror="rtImgFail(this,…)"`, `fmFail`, `tugFail`, `segFail`, `onclick="event.stopPropagation()"` need those names on `window`. ES modules do not put declarations on `window`. | Classic scripts only. Never wrap files in IIFEs. |
| Top-level `this`/`'use strict'` | The inline script starts with `'use strict'`. External classic scripts are not strict unless they start with their own `'use strict'`. Sloppy-mode changes can alter behavior (e.g. assignments to undeclared vars). | Put `'use strict';` at the top of every JS file. |
| PREVIEW_ONLY stripping | `build.mjs` strips `/* PREVIEW_ONLY_START */…END` and `<!-- … -->` pairs and flips `IS_PREVIEW_BUILD`. It works on one concatenated HTML string. Live index currently has 0 PREVIEW_ONLY blocks. | If preview blocks come back, the live strip must run on **each** file (html, css, js) separately, and a block must never span two files. Grep every shipped file for `PREVIEW_ONLY`. |
| sw.js caching and stale mixes | Today `sw.js` is network-first for pages and sends other same-origin GETs (so `css/*` and future `js/*`) straight to the network, never caching them. Online that is fine. **Offline it is not**: tested, see below. Also, a new `index.html` with old cached modules (or the reverse) would mix versions once F caches modules. | B leaves sw.js unchanged (branch only). F must precache every css/js file into the versioned cache, bump `VERSION`, and serve modules cache-first **from the same versioned cache** so index and modules always come from one version. Test upgrade from v2.11.3 and offline reload. |
| GitHub Pages paths | Project site lives under `/grok-scoreboard/`. | Use relative paths only (`./css/...`, `./js/...`). Done in B. |
| iOS home-screen PWA | Standalone mode uses the SW cache and splash links; offline launch must still be styled. | F offline test. Do not change manifest or splash links. |
| file:// previews | Some preview copies are opened from disk. | Tested in B: external CSS loads over file:// in Chrome and renders identically. Keep relative paths. |
| CSS cascade | Splitting CSS changes nothing only if order and bytes are identical. `<link>` stylesheets are render-blocking like `<style>`, and the theme boot script stays before them. | B cut only at depth-0 lines and verified concatenation equals the original bytes. |
| CSP | `style-src 'self' 'unsafe-inline'`, `script-src 'self' 'unsafe-inline'`. | Same-origin files are allowed. No change needed. |
| FOUC / extra requests | 8 CSS files = 8 requests instead of 0. On HTTP/2 this is cheap, but a slow first load could flash unstyled content if a file is slow. | Links are in `<head>` before `<body>`, so rendering waits for them. Optional later: merge back into fewer files. |
| Test harnesses | `release-v2113/harness.mjs` serves `.css` as `application/octet-stream`. | `lk-split/tools/harness.mjs` adds `text/css`. Update any older harness before using it on split builds. |

### Offline finding (measured in B)
Local HTTP server, service worker allowed. Installed v2.11.3 first, then swapped the served files to the split build, reloaded twice, then went offline and reloaded.
- Online upgrade: all 8 CSS files load (200), 5,475 CSS rules total, same as the 5,475 in the old inline block. Styled correctly.
- Offline reload of the split build: the cached page loads, but the CSS files are not cached, so the page renders **unstyled** (body background transparent).
- Offline reload of v2.11.3: styled, because CSS is inside the cached HTML.
- So the split build must not go live until F makes `sw.js` cache the CSS (and later JS) files. Screens: `shots/sw-offline-before-1024.png`, `shots/sw-offline-after-1024.png`.

## 9. Steps C–F: scope, ranges, risks, pass checks

Line ranges are main 78dbc2c. On `lk-split` subtract 15,061 for lines after 15100.

### C — data layer → `js/data.js` (Antigravity next)
- **Scope:** storage (15464–15689), data-fetch-cache (15883–16031), weather (18051–18281), markets-odds (18282–18709), story-standings data fetch parts (16032–16347), slate fetch/day caches (17813–18050), prewarm (23646–23752). Move whole top-level statements only. Do not move the SW registration line 23753 (F owns sw). Do not rename storage keys.
- **Before moving:** list every top-level name in the moved ranges and every outside reference to it (Appendix A). Any `let` written from outside the data layer (e.g. `slateReady`, `upcomingAt` written by header-gestures) must stay reachable: classic script keeps it reachable.
- **Risks:** boot order. `idbBootP` hydration and `memSeedFromLocalStorage` run at boot (23754 area); moving code must not change when they run relative to first render. Load-time reads of `const` declared later. `SPORT_MEM` is read by racing, PGA, boxing, D3, Jumbotron.
- **Pass checks:** `node --check` on each file. Concatenating the JS files in load order gives the same top-level declarations as before (script). Screenshot matrix match (Cards, Board, Jumbotron, details, Clutch Kick, About, NBA tab, All Live at 390/768/1024/1440/1920). No new console errors. Saved fixtures only. localStorage/IndexedDB keys unchanged after boot (compare key list before vs after).

### D — sports adapters and cards/UI
- **Scope:** racing (26103–27360), pga (27361–27557), boxing (30831–32001), ufc (22148–22645) → `js/sports/`. paint, sentient, pins-ranking, cards-render, hud-livefx, card → `js/ui/cards.js`. details + brownie-v22 + donut-scrubber + cheesecake → `js/ui/details.js`. playoffs + bracket + playoff-live-refresh → `js/ui/playoffs.js`. header/dock/ticker/motion/splash/a2hs/calendar → `js/ui/chrome.js`. jumbotron/Quad Wall + living-motion + livepulse-v3 → `js/ui/jumbotron.js`. jellybean, keylime r3/r4, d3-tv-board, notifications, settings-ui → their files.
- **Risks:** biggest step. `registerPostRenderHook` order is registration order; moving a module can change hook order if script order changes. Keep order. `card()` is wrapped by later modules? Check for reassignment of `card` before moving (standing rule: no monkey-patching, but verify). Inline `onerror` globals live in hud-livefx/ufc.
- **Pass checks:** same matrix, plus one sport tab per sport (NFL, CFB, NBA, NHL, UFC, boxing, MLB, racing, PGA) and Live → All Live. Hook order dump (`POST_RENDER_HOOKS.length` and names) identical.

### E — games
- **Scope:** clutch-kick (34940–36320) → `games/clutch-kick.js`, still loaded eagerly in the same order. Lazy loading waits for LK-GAMES.
- **Risks:** Clutch Kick reads `favs`, `SPORT_MEM`, `games`, team color helpers. Canvas drawing must be unchanged.
- **Pass checks:** Clutch Kick start screen match at all widths, open/close, one kick, saved `sb-clutch-kick-v1` round trip.

### F — finish
- **Scope:** legal (39663–39755) → `legal/about-legal.js` (text is JS strings, so it moves with its module). sw.js: precache all css/js/games/legal files in the versioned cache, bump `VERSION` with the release. Remove dead code from section 6 after confirming. Final before/after match. Live push only with Matt's OK.
- **Also in F:** legal/About text and static content that B left in place (see below). PREVIEW_ONLY strip across files if any markers exist.
- **Pass checks:** upgrade from v2.11.3 online, offline reload styled, iOS standalone smoke check, full matrix match, storage keys unchanged.

## 10. Step B result

- Moved the single `<style>` block (main lines 33–15099) into 8 files in `css/`, linked in the same order right after the theme boot script:

| File | Main lines | Bytes | `!important` |
|---|---|---|---|
| css/01-base.css | 33–2773 | 288,983 | 324 |
| css/02-live-pulse-apex.css | 2774–4476 | 72,749 | 195 |
| css/03-brownie-cheesecake.css | 4477–5689 | 98,834 | 63 |
| css/04-donut-eclair-fudge.css | 5690–6620 | 65,130 | 38 |
| css/05-gelato-hazelnut-icecream.css | 6621–8700 | 76,946 | 131 |
| css/06-jellybean-keylime.css | 8701–11818 | 123,701 | 854 |
| css/07-keylime-layout-legal.css | 11819–13690 | 55,341 | 159 |
| css/08-jumbotron-quad-wall.css | 13691–15099 | 44,843 | 354 |

- Concatenating the 8 files in order reproduces the original CSS **byte for byte** (826,527 bytes, sha256 prefix 70a2d74c749046d6). Total `!important`: 2,118.
- The browser reports 5,475 CSS rules before and 5,475 after (sum over the 8 sheets).
- Everything from `<body>` to `</html>` is byte-identical to main, so all JS is unchanged. The head before the old `<style>` is unchanged, including the inline theme boot script.
- `sw.js` unchanged.
- **Not moved: legal/About text and static content.** The About & Legal text is built as JavaScript strings inside `initKlAboutLegal` (39663–39755), and the footer line is markup inside `<body>`. Moving the legal text means moving JS, which B keeps in `index.html`. Moving the footer into a separate file would need a runtime fetch or JS injection, which changes load behavior. Both are left for F (legal) and are safe there as part of the JS split. The splash SVG is static but is shown before any script runs, so it stays inline.
- Version not bumped (preview only).

## Appendix A — Cross-section global reads and writes (generated)

Generated by `tools/deps.mjs` (acorn scope analysis) on main 78dbc2c. Format: `sourceSection{names}` = top-level names declared in that section and referenced here. `writes` = assignments to a top-level `let`/`var` declared in another section (these become cross-file assignments in later steps and need a setter or shared state object). Line numbers are main 78dbc2c.

### core (15230–15442)
- reads: launch{sport}; cards-render{_coreRender}; slate-refresh{_coreRefresh}; header-gestures{_coreShow}
- window.* assigned: window.__snapshotFresh, window.ScrollLock

### season (15443–15463)
- reads: core{SPORTS}; header-gestures{sportLiveCount}
- window.* assigned: window.__v26Season

### storage (15464–15689)
- reads: slate-refresh{slateReady, upcomingAt}; core{SPORTS, ICONS}; story-standings{stMem}; weather{markIndoor}
- window.* assigned: window.SPORT_MEM

### format (15690–15768)
- reads: launch{sport}

### settings (15769–15856)
- reads: storage{load, save, $}; core{SPORTS}

### launch (15857–15882)
- reads: core{SPORTS}; storage{load}; settings{getSettings}

### data-fetch-cache (15883–16031)
- reads: storage{load, ttlKey, ttlGet, ttlSet, SPORT_MEM, $, save, memTtlCache, idbMirror, idbPending, PROTECTED_KEYS, EVICTABLE_RE, savedRaw, idbReq, IDB_NAME, longTtlForUrl}; weather{memo}; cards-render{summaryMemo}; core{refresh}
- writes: idbDbP (declared in storage)
- window.* assigned: window.NetHealth, window.UnifiedCache, window.apiFetch

### story-standings (16032–16347)
- reads: launch{sport, games}; data-fetch-cache{getJSON}; cards-render{summaryMemo}; storage{load, save}; core{API, render}

### sentient (16348–16688)
- reads: storage{esc, load, save, espnImg, $}; launch{sport, games}; story-standings{readableTeamColor, byTeams, summaryInactive, inInactive, msFrom, stRec, athStamp, storyStakes, cardMilestone, cardStreak, ST_PATH, stNow, stFind, streakOf, injOutIR, ensureStandings, injInactiveMS, athleteInactiveMS}; details{stSec, storyHTML}; hud-livefx{rtElapsed, isRedZoneGame, fbImpactState, rtWP, liveSitLine, dpWPSync}; markets-odds{mlNum}; settings{getSettings, triggerHaptic}; data-fetch-cache{getJSON}; cards-render{summaryMemo, leaderHref, detailGameId, getSummary}; core{API, render}
- window.* assigned: window.__wpHistory, window.__recordWinProbSwings

### paint (16689–16926)
- reads: storage{$}; header-gestures{reduceMotion}; markets-odds{fitParlayPills}; lafx{siSyncLive}
- window.* assigned: window.__v23ForceNextPaint, window.__klLaterWeekBound

### playoffs (16927–17812)
- reads: storage{esc, espnImg, $}; launch{sport, games}; story-standings{stNow, confShort, isElim, ST_PATH, recOf, stFind, clText, nhlFormat, ensureStandings, slOf}; core{ScrollLock, SPORTS, API, FEATURES}; markets-odds{isFav}; settings{favs, triggerHaptic}; details{details}; hud-livefx{rtHex, tvNames, tvRawNames}; bracket{ebMatchupsHTML}; pins-ranking{pinSched}; weather{cached}

### slate-refresh (17813–18050)
- reads: launch{sport, updated, request, games, timer}; loading-splash{loadCount, refreshManual, loadBegin, sportLoading, loadEnd}; storage{$, save, runBatched, load, memPutSport}; data-fetch-cache{getJSON}; sentient{recordWinProbSwings, watchedGames, computeSweatIndex}; core{render, API, SPORTS, isSnapshotFresh, markSnapshotFresh, refresh, FEATURES}; markets-odds{extrasKey, flashMap, buildUfcEventMap, carryClosingLines, recordOdds, addExtras, isFav}; settings{getSettings}; pins-ranking{isClosingMinutes}; hud-livefx{isGameBreak, laTrack, laSitDetect, laFinal, laFwKey, laRuns, isRedZoneGame, isCrunchGame, fbImpactState}; playoffs{ppRender, parse}; prewarm-sw{sportFetchInflight, prewarmKick}; cards-render{updatedNoteText}; header-gestures{saveLiveCount}; details{refreshOpenDetail}
- writes: loadCount (declared in loading-splash), ppStConfSport (declared in playoffs), ppStConfIdx (declared in playoffs), refreshManual (declared in loading-splash), request (declared in launch), games (declared in launch), updated (declared in launch), sportLoading (declared in loading-splash), timer (declared in launch)
- window.* assigned: window.__pollCadenceMs

### weather (18051–18281)
- reads: core{ICONS}; launch{sport}; storage{load, save}; data-fetch-cache{getJSON, apiFetch}

### markets-odds (18282–18709)
- reads: launch{sport, games, offset, ymd}; storage{esc, save, load, $}; cards-render{lineMoveText, detailGameId, summaryMemo, injTag}; weather{weatherAll, indoorSport, markIndoor}; settings{favs}; data-fetch-cache{getJSON}; core{SPORTS, render}; format{dayText}; story-standings{readableTeamColor}
- writes: offset (declared in launch)

### pins-ranking (18710–19084)
- reads: launch{sport, games}; storage{esc, espnImg, $}; playoffs{stRow, parse}; format{klPostseasonInfo, klTimeUnknown, klDayBucket, clockText}; story-standings{stFind, stNow, ST_PATH, storyStakes}; settings{favs}; hud-livefx{isRedZoneGame, isCrunchGame, clockSecs, laIsLive}; markets-odds{klTeamIsFav, CLOSE_MARGIN}; core{render, API, SPORTS}; sentient{computeSweatIndex}; data-fetch-cache{getJSON}; card{card}

### cards-render (19085–19748)
- reads: launch{sport, filter, games, ymd, MLB_CAP, resultsExpanded, upcomingExpanded, recentExpanded, updated, mlbExpanded, timer}; storage{esc, $, FILTERS, espnImg}; hud-livefx{laIsLive, isJustFinal, rtHex, wpNoteSummary}; settings{liveSub}; card{card}; format{klTimeUnknown, clockText, klDayBucket, dayText}; markets-odds{isFav, dayName, mlFmt, refreshPopupNews, carryClosingLines, oddsLegHTML, oddsTeamColor, oddsPriceCls, ufcChampLabel, ufcGlow}; sentient{sweatSort, computeSweatIndex, checkCrunchTimeAlerts, renderBestGameBanner}; header-gestures{moveSegIndicator, paintSportBadges, paintMini, openFromCard}; pins-ranking{liveSecsRemaining, isCloseGame, pickBestLiveGame, compareLiveGames, compareUpcomingChronoThenImportance, filterCounts, pinnedTeamsHTML}; core{SPORTS, refresh, API}; paint{paintList}; story-standings{readableTeamColor, verifyCardMilestones, byTeams}; ufc{ufGroupedHTML, ufViewBarHTML}; loading-splash{sportLoading, skeletonHTML}; details{dpLive}; data-fetch-cache{getJSON}; weather{cached}
- writes: timer (declared in launch), filter (declared in launch)
- window.* assigned: window.__klActiveD3Ids, window.__v4ActiveUpNextIds

### header-gestures (19749–20350)
- reads: storage{$, SPORT_MEM, save, load, esc, memFresh, idbBootDone, idbBootP}; launch{sport, games, filter, updated, timer, mlbExpanded, recentExpanded, pinnedExpanded, upcomingExpanded, resultsExpanded}; card{card}; core{render, refresh, ScrollLock, show, SPORTS, _hiddenSinceAt, SNAPSHOT_FRESH_MS, markResumeBaselineNeeded, _resumeBaselinePending}; settings{triggerHaptic, favs, liveSub, getSettings}; details{details, openDetailBetsTab, syncDetailFavs}; playoffs{ppOpen, ppRender, ppToggle}; pins-ranking{pinMoreOpen, pinKey, pinNextGames, pinLoadSchedule}; hud-livefx{laIsLive, laFinal, laEvents, laSit}; weather{markIndoor, inflight}; story-standings{standingsReady, ensureStandings}; slate-refresh{nextPollDelay}; ufc{ufEvKey, ufEvCollapsed, ufOpenSummary}; cards-render{updatedNoteText, showTeamSchedule}; prewarm-sw{prewarmKick, sportFetchInflight}; markets-odds{flashMap}
- writes: sport (declared in launch), recentExpanded (declared in launch), pinnedExpanded (declared in launch), upcomingExpanded (declared in launch), resultsExpanded (declared in launch), refreshManual (declared in loading-splash), sportLoading (declared in loading-splash), games (declared in launch), slateReady (declared in slate-refresh), upcomingAt (declared in slate-refresh), updated (declared in launch), ppOpen (declared in playoffs), timer (declared in launch), mlbExpanded (declared in launch), filter (declared in launch), _hiddenSinceAt (declared in core), ticketSort (declared in settings), liveSub (declared in settings)
- window.* assigned: window.__paintMini, window.__dsNative

### hud-livefx (20351–21812)
- reads: storage{esc}; launch{sport, updated}; markets-odds{oddsTeamColor, teamPct, mlNum, isFav, carryClosingLines, spreadVal, ufcGlow, ufcCardType}; format{klOddsEmpty5050, klTimeUnknown, klDaysOnlyLabel, dayText, clockText}; core{FEATURES, render, registerFeature, isSnapshotFresh}; details{playBadgesHTML, playKind, playCleanText, playKindCls}

### card (21813–22147)
- reads: storage{esc, espnImg}; launch{sport}; markets-odds{isFav, flashInfo, pctMove, oddsLegHTML, spreadMove}; hud-livefx{klVibrantTeamHex, laTheme, laEvent, laIsSlam, laTagText, rtAccent, klColorState, laDecor, rtLost, fbTimeoutsHTML, laPlusKind, laPopColor, laScoreSwapHTML, rtWP, rtWPInfo, marketPulseHTML, rtWPBarHTML, liveSitLine, hotLabel, upsetLabel, rtElapsed, fbSpecialState, fbBreakInfo, fbImpactState, tvPill, rtBadge, hudDupCls, laPing, enrichmentTagsHTML, finalSummaryStyleAHTML, hudTrayHTML}; core{SPORTS, registerPostRenderHook}; settings{getSettings}; ufc{ufcCard, smartTabRowHTML, smartStatePills}; cards-render{kalshiHref}; weather{indoorSport}; sentient{computeSweatIndex, watchedGames, storyLineHTML}; header-gestures{hlFootHTML}

### ufc (22148–22645)
- reads: storage{esc, espnPhoto, load, ttlGet, ttlSet, save, $}; launch{sport, games, filter}; format{clockText, dayText}; markets-odds{isFav, mlNum, oddsPriceCls, mlFmt, dayName, flashInfo, ufcChampLabel, ufcCardType, ufcGlow}; hud-livefx{rtIni, isGameBreak, rtElapsed, laTheme, laIsOT, isRedZoneGame, laIsLive, laFinalFx, liveSitLine, isJustFinal, laFinalAt, LA_FW_TAKE, LA_RM, laFwWinner, ufSubFxHTML, laFwOverlay, rtHex, rtBadge, ufcHudHTML}; cards-render{ufcMethodFromDetails, kalshiHref}; weather{cached}; core{render, ICONS}; header-gestures{hlPillHTML, hlEventHighlights, highlightsLink, hlStripHTML, openFromCard, hlFootHTML}; data-fetch-cache{apiFetch}

### details (22646–23645)
- reads: storage{esc, $, espnImg}; launch{sport, games}; story-standings{readableTeamColor, byTeams, stFind, streakOf, ST_PATH, stNow, msFrom, storyStakes, msPlayerBlocked, msNeedsCheck, cardStreak, cardMilestone}; cards-render{detailGameId, getSummary, oddsBarHTML, espnGameHref, loadInjuries, pickTeamLeaders, leaderHref, summaryMemo, ufcResultHTML, loadUfcResult, kalshiHref}; hud-livefx{rtA, rtHex, klVibrantTeamHex, rtBadge, HS_PATH, rtLost, rtSitParts, RT_REG, rtAccent, rtIni, upsetLabel, dpWPSync}; markets-odds{isFav, popupNewsHTML, trackerHTML, refreshPopupNews, ufcGlow, ufcChampLabel}; format{klGameClockText, dayText, clockText, klTimeUnknown, whenText}; core{SPORTS, API}; header-gestures{reduceMotion, hlStripHTML, openFromCard, closeToCard}; data-fetch-cache{getJSON}; playoffs{teamStreakPill}; weather{indoorSport, cached}; sentient{dpScoringOnly, loadStory, summaryLeaderList, keyMatchupHTML}; ufc{ufPhoto}; settings{triggerHaptic}
- writes: detailGameId (declared in cards-render)
- window.* assigned: window.__detailGameRef

### prewarm-sw (23646–23757)
- reads: storage{SPORT_MEM, load, memPutSport, save, memFresh, smartInterval, memSeedFromLocalStorage}; core{SPORTS}; launch{sport}; slate-refresh{etShift, UPCOMING_MS, slateWindow, gamesByDay, settledDay, slateDay, loadSlate, flattenDays, saveDayCache}; weather{markIndoor}; header-gestures{saveLiveCount, paintSportBadges}; story-standings{ensureStandings}; hud-livefx{tickCountdowns}
- window.* assigned: window.__prewarmState

### header-hide (23758–23779)
- reads: none

### calendar (23780–23864)
- reads: launch{sport, games}; storage{$, esc}; core{SPORTS}

### loading-splash (23865–23938)
- reads: storage{$}; launch{updated, sport, games}; cards-render{updatedNoteText, paintUpdatedNote}; core{render}; header-gestures{reduceMotion}

### a2hs (23939–23987)
- reads: core{show, IS_PREVIEW_BUILD}

### look-dock (23988–24190)
- reads: storage{$, esc, save}; launch{sport, games}; playoffs{ppOpen, isInPlayoffWindow, ppMode, ppRender}; core{SPORTS, refresh, show}; header-gestures{reduceMotion, lastCard}; details{dpSwitch, dpTabsVisible, details}; cards-render{detailGameId}
- writes: ppOpen (declared in playoffs), refreshManual (declared in loading-splash), touchStartX (declared in header-gestures), recentExpanded (declared in launch), upcomingExpanded (declared in launch), resultsExpanded (declared in launch), pinnedExpanded (declared in launch), sport (declared in launch)
- window.* assigned: window.__onAfterPpRender, window.upgUntuck

### lafx (24191–24684)
- reads: card{card}; hud-livefx{LA_RM}; core{IS_PREVIEW_BUILD, render}; launch{sport}; storage{$}
- window.* assigned: window.__laDemo

### dock (24685–24976)
- reads: core{SPORTS, registerPostRenderHook}; storage{save, load, $}; season{isSportInSeason}; settings{triggerHaptic}; launch{sport}; header-gestures{reduceMotion, sportLiveCount}
- window.* assigned: window.__dockHidden, window.__dockOrder, window.__dockRestore

### pinned-pill (24977–25315)
- reads: storage{esc, $, save, load, espnImg}; launch{sport, games, updated}; core{SPORTS, API, show, registerPostRenderHook}; cards-render{detailGameId}; format{clockText, dayText, klTimeUnknown}; hud-livefx{rtA, rtHex}; slate-refresh{etYmd, CFB_DAY_LIMIT, SCORE_MONTH_LIMIT, bucketGames}; data-fetch-cache{getJSON}; details{details}
- writes: sport (declared in launch), recentExpanded (declared in launch), upcomingExpanded (declared in launch), resultsExpanded (declared in launch)
- window.* assigned: window.__v24GetPinned, window.__pinGame

### pass2 (25316–25549)
- reads: core{SPORTS, render, show}; settings{triggerHaptic, applySettings, liveSub}; launch{sport, games, filter}; storage{load, esc, $, save, runBatched}; hud-livefx{laIsLive}; slate-refresh{etShift, loadSlate}; sentient{computeSweatIndex, sweatSort, toggleWatchGame, dpScoringOnly}; ufc{ufcRankOpen, loadUfcRankings, ufcDivOpen, ufcRankState}; markets-odds{isFav}; card{card}; details{renderDpPlaysList, moveDpTabIndicator}; header-gestures{moveSegIndicator}
- writes: sport (declared in launch), liveSub (declared in settings), sweatSort (declared in sentient), ufcRankOpen (declared in ufc), dpScoringOnly (declared in sentient)
- window.* assigned: window.__allLivePool, window.__allLiveTotal, window.__loadAllLive, window.__renderAllLiveHTML

### finals-ticker (25550–25720)
- reads: launch{sport, games, filter}; storage{esc, load}; card{EVT_ICONS, classifyEventTheme}; settings{getSettings, triggerHaptic, liveSub}; details{details}; core{SPORTS}; hud-livefx{rtHex, rtA}; header-gestures{reduceMotion}
- writes: sport (declared in launch)
- window.* assigned: window.__renderFinalsTicker, window.__cvSportOrder, window.__cvSportDir, window.__cvFilterDir, window.__cvArm, window.__cvBeforePaint, window.__cvAfterPaint, window.__cvDrag, window.__cvDragEnd

### rope-motion (25721–26102)
- reads: launch{sport}; header-gestures{reduceMotion, moveSegIndicator}; core{SPORTS, show}; settings{triggerHaptic}; storage{save}; details{moveDpTabIndicator}
- writes: touchStartX (declared in header-gestures), recentExpanded (declared in launch), upcomingExpanded (declared in launch), resultsExpanded (declared in launch), pinnedExpanded (declared in launch), sport (declared in launch), moveSegIndicator (declared in header-gestures), moveDpTabIndicator (declared in details)
- window.* assigned: window.__ropeState, window.__ropeDir, window.__ropeRunning, window.__ropeVisibleCount, window.__pillSpring, window.__ftRebuilt, window.__ftState

### racing (26103–27360)
- reads: storage{esc, $, save, load, FILTERS}; launch{sport, filter}; settings{favs, triggerHaptic, getSettings, liveSub}; core{API, FEATURES, ScrollLock, registerSport}; paint{paintList}; header-gestures{openFromCard, paintSportBadges, moveSegIndicator, paintMini}; data-fetch-cache{apiFetch}
- writes: games (declared in launch), ppOpen (declared in playoffs)
- window.* assigned: window.__pollCadenceMs, window.__rpPrewarm, window.__racingBridge, window.__rpSwipeSeries

### pga (27361–27557)
- reads: storage{esc, $, save, load}; settings{favs, triggerHaptic}; launch{filter, sport}; core{ScrollLock, API, registerSport}; data-fetch-cache{apiFetch}; paint{paintList}
- writes: games (declared in launch), ppOpen (declared in playoffs)
- window.* assigned: window.__pgaPrewarm, window.__openPgaSheet, window.__pgaLiveEvents

### notifications (27558–27806)
- reads: launch{sport, games}; storage{esc, $, save, load}; core{FEATURES, ScrollLock, SPORTS, show, isSnapshotFresh, IS_PREVIEW_BUILD, registerPostRenderHook}; details{details}; format{klTimeUnknown}; pins-ranking{isCloseGame}; cards-render{detailGameId}; settings{getSettings, favs}
- writes: sport (declared in launch)
- window.* assigned: window.getNotifPrefs, window.saveNotifPrefs, window.pushScoreboardAlert, window.downloadRemindIcs

### settings-ui (27807–27919)
- reads: core{ScrollLock, SPORTS, IS_PREVIEW_BUILD, refresh, APP_VERSION, APP_CODENAME, FEATURES, render, show}; settings{saveSettings, getSettings}; storage{$, esc, load}; slate-refresh{nextPollDelay}; launch{timer, games, sport}
- writes: timer (declared in launch)
- window.* assigned: window.__syncSettingsHidden

### livepulse-v3 (27920–29287)
- reads: storage{esc, $, save, espnImg, load}; hud-livefx{rtHex, hudFieldPos, fbDriveContext, hudDDInfo, klVibrantTeamHex, isGameBreak, rtWP, isKickoffState, laClockSec, laRun, rtElapsed, liveSitLine, isRedZoneGame, laIsOT, isCrunchGame, clockSecs, upsetLabel}; launch{sport, games}; settings{favs, getSettings, triggerHaptic, saveSettings}; core{SPORTS, isSnapshotFresh, show, render, registerPostRenderHook}; header-gestures{reduceMotion}; sentient{computeSweatIndex, sentientAlertLine}; format{klOddsEmpty5050, klTimeUnknown, dayText, whenText}; markets-odds{trackerHTML, mlFmt, isFav}; cards-render{kalshiHref}; ufc{ufFinishKind}; details{details}
- writes: sport (declared in launch), filter (declared in launch), liveSub (declared in settings)
- window.* assigned: window.__liveHaptic, window.__v3JumboHTML, window.__v3MomentStripHTML, window.__v3SparklineHTML, window.__f1FieldSVG, window.__v3TurfHTML, window.__v3CourtHTML, window.__v3VegasReport, window.__v3OddsTabHTML, window.__v3VegasDetailHTML, window.__v3DigestCount, window.__v3RecordDelta, window.__isLateCrunchFav, window.__v3RenderPulseBar, window.__v3Core, window.__v3Launch

### bracket (29288–29744)
- reads: storage{esc}; playoffs{muRegistry, muH2HCache, muH2HKey, muStreakScore, ppRender, muTeamColor, muLogoHTML, muFindSlateGame, muCardHTML, muByeCardHTML, ppCfbMatchupsHTML, ppMatchupsLegacyHTML, muLoadH2H, ppViewMode, muRoundBarHTML, openMatchupSheet}; markets-odds{isFav}; story-standings{stNow, confShort, isElim}; details{details}; launch{games}; settings{triggerHaptic}

### brownie-v22 (29745–30456)
- reads: storage{esc, espnImg}; format{klTimeUnknown, dayText, klOddsEmpty5050, clockText, klDaysOnlyLabel, klPostseasonInfo, klShortBowlName, klDayBucket, klTeamKeys, whenText}; hud-livefx{rtHex, rtA, klVibrantTeamHex, klColorState}; launch{sport, games, filter}; cards-render{detailGameId, summaryMemo, getSummary}; pins-ranking{compareFeaturedUpcoming, compareUpcomingChronoThenImportance, compareUpcomingGames, upcomingImportanceInfo}; core{SPORTS, render, registerPostRenderHook}; story-standings{byTeams}; settings{triggerHaptic}; details{dpSync, dpPlaysExpanded, renderDpPlaysList}; markets-odds{isFav}
- writes: dpPlaysExpanded (declared in details)
- window.* assigned: window.__v4UpNextIds

### cheesecake (30457–30603)
- reads: storage{esc, $}; launch{_urlLaunch, games, sport}; hud-livefx{rtHex}; settings{triggerHaptic, getSettings, saveSettings}; header-gestures{moveSegIndicator}; core{registerPostRenderHook, SPORTS, render}
- writes: liveSub (declared in settings)
- window.* assigned: window.__v24SyncPiP, window.__v24OpenPiP, window.__v24SyncWakeLock

### donut-scrubber (30604–30830)
- reads: none
- window.* assigned: window.__donutRegisterScrub, window.__donutInitScrubCard

### boxing (30831–32001)
- reads: storage{esc, idbBootDone, $, ttlGet, idbBootP, ttlSet, load, save}; launch{sport, filter, timer}; core{ICONS, ScrollLock, registerSport}; markets-odds{isFav}; paint{paintList}
- writes: timer (declared in launch), games (declared in launch), ppOpen (declared in playoffs)
- window.* assigned: window.__boxingState, window.__bxkSyncHero

### jumbotron (32002–34052)
- reads: storage{esc, SPORT_MEM, $, espnImg, load, save}; hud-livefx{rtHex, klVibrantTeamHex, isRedZoneGame, fbImpactState, isCrunchGame, fbDriveContext, hudFieldPos}; launch{sport, games, filter}; format{klTimeUnknown, klDaysOnlyLabel, dayText, klPostseasonInfo}; core{ScrollLock, SPORTS, FEATURES, registerPostRenderHook}; settings{favs, liveSub}; prewarm-sw{sportFetchInflight, fetchSportIsolated}
- window.* assigned: window.__jbWakeActive, window.__syncJumbotronButtonVisibility, window.__jumbotron

### living-motion (34053–34775)
- reads: launch{sport, games, updated}; core{FEATURES, registerPostRenderHook, isSnapshotFresh}; header-gestures{reduceMotion}; hud-livefx{isRedZoneGame, isCrunchGame, fbImpactState, isGameBreak, clockSecs}
- window.* assigned: window.__livingMotion

### playoff-live-refresh (34776–34939)
- reads: launch{sport, games}; storage{SPORT_MEM}; core{FEATURES, registerPostRenderHook, registerFeature}; story-standings{stNow, ensureStandings}; playoffs{ppRender}
- window.* assigned: window.__ppLiveRefresh

### clutch-kick (34940–36320)
- reads: settings{favs, getSettings}; storage{SPORT_MEM}; core{FEATURES, registerFeature}; hud-livefx{klVibrantTeamHex, rtHex}; launch{games, sport}
- window.* assigned: window.__clutchKick

### tidy-utility (36321–36405)
- reads: none

### jellybean (36406–37450)
- reads: launch{sport, games}; settings{favs, getSettings}; storage{esc, SPORT_MEM, save}; core{render, FEATURES, registerPostRenderHook, registerFeature, SPORTS, isSnapshotFresh}; hud-livefx{upsetDogIndex, isRedZoneGame, isCrunchGame, isGameBreak}; card{card}
- window.* assigned: window.__jbPrefs, window.__jellybean

### keylime (37451–37746)
- reads: core{render, FEATURES, registerFeature}; launch{filter}; weather{indoorSport}; hud-livefx{rtElapsed}; storage{FILTERS}
- window.* assigned: window.__klGameProg, window.__keyLime

### keylime-r4 (37747–38633)
- reads: storage{esc, SPORT_MEM, espnImg, save, FILTERS}; settings{favs}; launch{sport, games}; core{render, FEATURES, SPORTS, registerPostRenderHook, registerFeature, isSnapshotFresh}; details{dpLineScore}; hud-livefx{marketPulseHTML, rtHex}
- window.* assigned: window.__klDetailSnapHTML, window.__klPersonal

### d3-tv-board (38634–39662)
- reads: storage{esc, SPORT_MEM, espnImg}; format{klTimeUnknown, clockText, klTeamKeys, klDaysOnlyLabel, klPostseasonInfo}; launch{sport, filter, games}; hud-livefx{klColorState, klVibrantTeamHex, rtHex, tvShort, laIsLive, isRedZoneGame}; core{SPORTS, render, registerPostRenderHook, registerFeature}; pins-ranking{klParseRecPct, compareLiveGames, compareFeaturedUpcoming, compareUpcomingGames, compareUpcomingChronoThenImportance, upcomingImportanceInfo, klIsRivalryPair}; details{details}; settings{favs, liveSub}; markets-odds{dayName}
- writes: sport (declared in launch)
- window.* assigned: window.__klD3ActiveIds, window.__klD3

### legal (39663–39755)
- reads: core{ScrollLock, registerFeature}
- window.* assigned: window.__klLegal
