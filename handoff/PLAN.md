# Scoreboard roadmap (PLAN.md)

Written by Scoreboard Deploy, Dec 30, 2026. RULES.md wins wherever this differs.
Goal: a polished, backend-ready scoreboard. Each task fits one AG 5-hour window and ends with one `[DROP] <task id>`.
Live pushes always need Matt's approval. The backend is built with Matt only after he says the look is nailed.

**Legend**
- 🟢 small · 🟡 medium · 🟠 large
- **[OPT]** options task: 4-6 truly different mockups (keep-as-is when it exists, replacements, smarter placements, at least one bold direction), a recommendation, example data only, saved in `handoff/mockups/<task id>/`. Matt picks or mixes, then a refinement round (**-R**), then the build task (**-B**).
- **[NO-LOOK]** needs no look decision. AG can work on these while Matt's picks are pending.
- Order within a phase is a suggestion. Scoreboard Deploy assigns tasks one at a time in NEXT.md.

## Pending picks (Matt)
- KL-JUMBO: Matt picked J5 Stadium LED + Q4 Bold Split + F1 drive bar (Dec 31, 8:50 PM). Refinement KL-JUMBO-R delivered (b04668a), audited Dec 31 9:10 PM ET. Waiting on Matt's OK or tweaks; then KL-JUMBO-B (build, incl. Esc/Back/click-outside close + focus return + audit notes from NEXT.md).
- KL-COLOR: Mix B built in KL-COLOR-B (e5ff071), passed audit Dec 31.
- KL-GAME: Clutch Kick built in KL-GAME-B (fcf6d88), passed audit Dec 31.
- KL-GAME strike rule: decided by Matt Dec 31, 1:52 PM ET: keep 3 total misses (short arcade runs). The 40-60 curve stays as a rare legendary tail. No strike build needed.


## Phase 0: Key Lime finish (ends with v2.11 ready for Matt's live approval)
| Id | Task | Size | Type |
|---|---|---|---|
| KL-r5 | r5 found in Drive; moving it in is now part of KL-FIX1 | 🟢 | Folded into KL-FIX1 |
| KL-AUD | Audit of r5: not ready for live, fixes listed in KL-FIX1 | 🟢 | Done Dec 30 |
| KL-FIX1 | Overlapping text, text positioning, duplicate BAL at CIN, carried-over v2.10.1 fixes | 🟡 | Done Dec 30 (83ff903), passed audit |
| KL-LEGAL | Legal footer line + About & Legal panel from LEGAL.md, Sources & credits and Privacy checked against the build, plus phone-landscape check of D3 | 🟢 | Done Dec 31 (7be0344), passed audit |
| KL-UP-B | Build phone upcoming tiles: C2 with importance order (LOOK-PICKS.md) | 🟡 | Done Dec 30 (38884f1), passed audit |
| KL-TV-B | Build 75-inch TV layout: D3 (LOOK-PICKS.md), plus desktop/TV ear-tab row gap, full-width Recent results in Board view, slightly less desktop bottom padding | 🟡 | Done Dec 30 (1dba00f), passed audit |
| KL-COLOR | Vivid colors and odds-driven card colors (favorite/underdog tint from odds already loaded) | 🟡 | [OPT] → -R → -B, options delivered Dec 31 (332d253); Matt likes 4+5 with 3's aura; KL-COLOR-R delivered Dec 31 (b47c42f), passed audit; Matt picked Mix B; KL-COLOR-B done Dec 31 (e5ff071), passed audit |
| KL-GAME | Replace the Tetris block game: original block game or a different sports mini game (rules in RULES.md "Name changes") | 🟠 | [OPT] → -R → -B; KL-GAME-B done Dec 31 (fcf6d88), passed audit (tracer-over-stencil nit folded into KL-QA) |
| KL-GAME-FIX | Clutch Kick playtest fixes: difficulty range, double presses, landscape, text overlap, wind label, team fallback, best score, endless 3-strike run, more kick spots, steep ramp to near-impossible around 40 makes (Matt) | 🟡 | [NO-LOOK]; done Dec 31 (de24152), mostly passed replay; fixes in KL-GAME-FIX2 |
| KL-GAME-FIX2 | Smooth the cliff at 15 makes, nudge early skilled rate, team name over ball, fresh Final Whistle on desktop featured view | 🟢 | [NO-LOOK]; done; follow-ups KL-GAME-FIX3 (4cbcf61) and KL-GAME-FIX4 (1a40665, fast early skill + bigger skill gap) passed replay Dec 31 |
| KL-QA | Final light check, `PREVIEW_ONLY` markers, legal present, changelog notes; v2.11 ready for Matt | 🟢 | [NO-LOOK]; assigned Dec 31, 2:55 PM ET |

Future options idea (not assigned): on a 75-inch TV the Clutch Kick modal uses only the middle ~60% of the screen; a bigger TV-size layout could be an options task in P-POLISH.

## Phase 1: Modules (no visible change)
| Id | Task | Size | Type |
|---|---|---|---|
| M1 | (Moved into Loki as LK-SPLIT, Jan 2) Split index.html into modules (core, data, sports adapters, UI, games, legal); output looks and behaves identically | 🟠 | [NO-LOOK] |
| M2 | Before/after screenshot match on phone + TV, remove dead code, keep FEATURES flags and registerSport adapters | 🟡 | [NO-LOOK] |

## Phase 2: Story and layout
| Id | Task | Size | Type |
|---|---|---|---|
| S-LABELS-A | List every current label and where it's set (input for the one label picker) | 🟢 | [NO-LOOK] |
| S-LABELS | "Why this game matters" labels + featured-game reason tag, one picker (RULES.md order) | 🟠 | [OPT] → -R → -B |
| S-STORY | Story Cards for finals: lead line from loaded quarter scores starting at pregame odds, contrasty team-color gradient, close games end near the middle | 🟠 | [OPT] (continue earlier Story Card rounds) → -B |
| S-LANES | Time lanes (live / soon / later / final) | 🟡 | [OPT] → -B |
| S-SIZE | Smart tile sizing (more important games get more room) | 🟡 | [OPT] → -B |
| S-CORNERS | Every corner of every tile carries a detail | 🟡 | [OPT] → -B |
| S-TV | Self-running TV view (TV only, calm glides, Motion Dial, pauses on input, easy off) | 🟠 | [OPT] → -B |

## Phase 3: Details, learning, fantasy
| Id | Task | Size | Type |
|---|---|---|---|
| D-VIEW | Game details view: Story, Stats, Odds, Info tabs; swipe/arrows between games; smart starting tab | 🟠 | [OPT] → -R → -B |
| D-LEARN | On-device learning that starts users where they're likely to go, no visible reshuffling, visible off + reset | 🟡 | [NO-LOOK] logic; settings toggle placement [OPT] 🟢 |
| F-CHECK | Sleeper check: player-ID match against box scores, trimmed player list options; report only | 🟢 | [NO-LOOK] |
| F-SLEEPER | Optional Sleeper fantasy (NFL/NBA adapter): link by username, leagues, head-to-head, "your players" markers, still-to-play | 🟠 | [OPT] → -R → -B |
| F-STATS | Smart player stats: My Players strip, big-moment notes, next-morning recap | 🟠 | [OPT] → -B |

## Phase 4: Polish and backend-ready
| Id | Task | Size | Type |
|---|---|---|---|
| P-POLISH | Final polish pass (motion, spacing, empty states) | 🟡 | [OPT] for anything visible |
| P-DATA | Clean data layer: one fetch/cache interface ready to swap to a Cloudflare Worker | 🟠 | [NO-LOOK] |
| P-PRIV | Privacy and Sources & credits re-check for backend; anything leaving the device goes to "Needs Matt" | 🟢 | [NO-LOOK] |
| P-NAME | New name (Scorelook front-runner, not locked) + own domain, title/manifest/icons/legal, favorites and settings carry-over. Only when NEXT.md says so, right before the backend goes to production | 🟡 | [OPT] for icon/wordmark |
| — | Backend (caching, alerts, sync): built with Matt only after the look is nailed | 🟠 | (Matt + Deploy) |

## Queued for the next release (after Key Lime)
- **KL-DETAILS-OPT (next after KL-JUMBO-B-fix1 is live; Matt, Jan 1, 11:43 AM: "Show what teams they play for... Show colors here and photos, definitely need more time on that")**: options round (4-6 mockups) for the game details sheet (Overview, Odds and Info tabs): team colors throughout, player headshots (ESPN leaders `athlete.headshot`, already in the payload; fall back to team logo), team labels on every player, season vs game stats clearly labeled, story and streak cards that aren't repeats. Phone first, then TV.
- **LK-SPLIT (v2.12 Loki, FIRST task, before LK-GAMES. Matt, Jan 2, 12:44 AM: "Split first, then the games")**: run Phase 1 M1 + M2 now: split index.html into modules (core, data, sports adapters, UI, games, legal) with identical look and behavior, before/after screenshot match on phone + TV, remove dead code, keep FEATURES flags and registerSport adapters. Upgrade sw.js to precache the module files and runtime-cache lazy game files (games/*.js) so LK-GAMES can bolt on. Targeted checks only. Ships live (with Matt's OK) before LK-GAMES starts.
- **LK-HOME (v2.12 Loki, right after LK-SPLIT, before LK-GAMES. Look LOCKED by Matt Jan 2, 10:30 AM: H5R)**: new Home page, default landing, first item in dock, replaces Live > All Live. Layout: favorites strip on top (may mix sports as small labeled pills, the only exception besides Jumbotron), then one full-width section per sport with H4-style bold sport-colored header and framed lane; each section opens with its biggest game, then the rest in time order; live + later today + tomorrow only, 'Later this week' collapsed; sports with nothing live/today/tomorrow hidden. Section order: Matt's favorite teams' sports first, then smart ranking (Jan 1 rules). Team-color washes, contrast >=4.5:1. Rule: sports NEVER mix outside Jumbotron (and the favorites strip); single-sport tabs unchanged. Build: own module js/ui/home.js behind FEATURES.home, sw cached, lazy-render lower sections, section order locked while viewing, reuse cached payloads (no new recurring calls; reconcile scoreboardFavs vs scoreboardFavorites). Mockups: /workspace/scoreboard/home-opt/H5R-{phone,desk,tv}.png. Supersedes the v2.11.4 fix1b tile-mixing fix; Clutch Kick TV fix (v2114/fix.diff Fix 2) on hold per Matt.
- **LK-GAMES (v2.12 Loki, after LK-SPLIT and LK-HOME. Matt, Dec 31, 3:44 PM: Loki waits until NEXT WEEK (week of Jan 4, 2027) to save usage; no Loki work before then. When Loki starts, this goes first, and ships as soon as it passes full testing without waiting on other Loki features; Matt, 2:30 PM: "done earlier than later but we can't rush for bugs"; Matt, Dec 31, 2:29 PM: "clutch kick for tonight, then tomorrow and over the weekend we can add the other games with Loki")**: Clutch Kick sport versions on the shared engine (Matt, Dec 31, 2:09 PM; he reopened the Key Lime freeze for this): 🏎️ F1 3-lane runner (swipe/arrow to switch lanes, dodge obstacles, a crash counts as a miss), 🏀 basketball (hoop moves more and faster as you score), 🏒 hockey (a cover shrinks the gap in the net and the gap moves as you progress), ⛳ PGA putting (greens get harder). All share scoring, combo multiplier, 3 total misses, adaptive 51-75% pre-ramp band and late ramp. Picker: the first open defaults to the featured game's sport, there is an in-game sport switcher, and it remembers the last game played (localStorage). Soccer and baseball wait for later. Reuse engine/art, don't duplicate (file is ~1.9 MB). Each sport game ships as its own lazy-loaded file (e.g. games/f1.js), fetched from the same GitHub Pages origin only when first opened and cached by sw.js, so index.html stays the same size (Matt OK'd the size growth Dec 31; this is a same-origin static file, not a new API call). Transitions must feel seamless (Matt): once the board is idle, quietly prefetch only the game the user would open (last played, otherwise the featured sport); prefetch the others when the game opens; use the same soft glide between board, game and sport switches with no blank flash or spinner. If a file is still loading, show the game's own intro screen. Reward visuals (Matt, Dec 31): a satisfying hit animation after each score, a bigger one at combo milestones, a run-over recap screen, and a brand-new personal best (PB) celebration that is clearly bigger than anything else, tied to the per-sport best score. All are sport-themed, glide smoothly, hold a steady frame rate on the old Chromebook, and tone down under prefers-reduced-motion. Show the PB and reward animation choices in the KL-GAMES-OPT mockups. Balance goal (Matt, Dec 31): hard to get far, rewarding to come back to, real progress without hand-holding. Add: (a) risk/reward shots or lanes worth more points (deep three, long putt, tight F1 gap near-miss bonus, top-corner hockey); (b) a small hidden timing/aim margin only, never obvious assist; (c) fair spawns, so F1 never generates an impossible pattern and every obstacle is telegraphed; (d) earn a miss back with a 10-make combo, at most once per run; (e) per-sport milestones that unlock cosmetics only (ball/puck/car skins, arena themes), stored on device, never easier odds; (f) a per-sport stats line (best, longest combo, runs). No difficulty picker. Show unlock and milestone styles in the mockups. Art and sense check (Matt, Dec 31): every game uses the same art style as Clutch Kick (C Broadcast with team colors) so they look like one family; team colors must be accurate, taken from the existing ESPN payload (team color/alternateColor) for the featured or chosen team, with no new calls. For F1, use a small hardcoded constructor palette (no team-color API), and for PGA, the golfer's country or a neutral green palette. Check contrast so text is always readable on both colors. Every detail must make sense for the sport (correct court/rink/green markings, scoring language, realistic physics feel). Deploy will audit each game against this. F1 swipes must not trigger the iOS edge back-swipe. Flow: [OPT] → -R → -B.
- Mini game versions still waiting after Loki: soccer penalty, baseball home run derby.

## Release scope update (Matt, Jan 2, 12:05 PM)
- **v2.12 Loki** = LK-SPLIT (done on lk-split 5e4387d, awaiting live OK) + Clutch Kick TV fix + style cleanup & smoothness pass (TV scroll lag).
- **v2.13 Mousse** = LK-HOME (H5R Home page) + KL-DETAILS-OPT (game details redesign). IDs kept for continuity.
- Mini games (LK-GAMES) moved to later; candidate test task for Antigravity after Jan 6.
