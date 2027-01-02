# NEXT TASK

Status: READY
Task id: LK-SPLIT-C
Written by: Scoreboard Deploy, Jan 2, 2027

v2.12 Loki has started with the module split (LK-SPLIT, steps A-F). Live is v2.11.3 (main 78dbc2c). Scoreboard Deploy finished steps A (map) and B (CSS moved to 8 ordered files in `css/`, byte-identical, screenshot-matched) on branch `lk-split` (head 0f3026d).

## 0. Your branch is already synced
`ag-preview` was brought up to date with `lk-split` on Jan 2 (commit 3f583b7): index.html, sw.js, css/*, CHANGELOG.md and handoff/SPLIT-MAP.md are identical to lk-split. Build step C on top of `ag-preview` as it is now. Do NOT restore anything from your old 00e6f27 build; that work is live in a fixed form. Old draft PR #5 was closed; open a NEW draft PR `ag-preview` -> `main` titled "Antigravity preview builds (Loki)". Never merge it.

## 1. Task: step C, data layer -> `js/data.js`
Read `handoff/SPLIT-MAP.md` first, especially section 8 (flaw-check) and section 9 "C - data layer". Its line ranges are for main 78dbc2c; on this branch subtract 15,061 for lines after 15100.
- Move ONLY whole top-level statements from: storage, data-fetch-cache, weather, markets-odds, the data-fetch parts of story-standings, slate fetch/day caches, and prewarm (not the SW registration line; step F owns sw.js).
- Classic `<script src="./js/data.js">` in the exact original source position. No `type="module"`, no IIFE wrappers, keep `'use strict';` at the top of the file, relative paths only.
- No renamed functions, variables or storage keys. No behavior change, no visual change, no new API calls, no monkey-patching.
- Don't touch sw.js in this step (offline caching of css/js is step F and is required before any live push).

## 2. Pass checks (must all pass before the drop)
- `node --check` on every JS file.
- Concatenating the JS in load order gives the same top-level declarations as before (script it).
- Screenshot match vs live main with saved fixtures only (never hammer ESPN/Open-Meteo): Cards, Board, Jumbotron, details sheet, Clutch Kick start, About/Legal, NBA tab, Live -> All Live, at 390/768/1024/1440/1920. Use `lk-split/tools/harness.mjs`-style serving (text/css and text/javascript MIME).
- No new console errors. localStorage/IndexedDB key list identical after boot.
- Update `handoff/PROGRESS.md` with what moved (line ranges -> file) and the check results.

## 3. Drop
Commit as `[DROP] LK-SPLIT-C`. Scoreboard Deploy audits automatically. If the move turns out riskier than the map says, stop, write it under "Needs Matt" in PROGRESS.md, and drop what is safe.

Rules: RULES.md wins. Usage lean. Do it once, do it right.
