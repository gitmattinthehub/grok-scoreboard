# NEXT TASK

Status: READY
Task id: KL-JUMBO-B-fix1
Written by: Scoreboard Deploy, Dec 31, 2026

The v2.11.2 audit of KL-JUMBO-B (00e6f278) failed. Keep all other requirements from KL-JUMBO-B (J5 Stadium LED, Q4 Bold Split, F1 card drive bar, approved KL-JUMBO-R mockups). Fix only the following, then drop as `[DROP] KL-JUMBO-B-fix1`.

## Fixes
1. **F1 card field is collapsed on every viewport.** The card wrapper uses `v3-turf f1-card-wrap`; the old `.v3-turf` fixed 28px height (22px compact) clips the field. Measured SVG height was 2px at 390, 360, 844 landscape, 1440 and 1920. Override the legacy height/overflow so the full field, readable yard numbers, ball, yellow first-down line and legend show without clipping or overlap.
2. **F1 card play text does not wrap to 2 lines.** At 390px the red-zone line was still a single truncated line. Apply the two-line wrap to the markup actually rendered on football cards (including red-zone cards).
3. **J5 phone portrait field (fix #1) is still not done.** At 390px the field container grows to ~283–319px, but the actual field SVG stays centered at ~43px tall of drawing (82px box), with ~100px+ empty space above and below. Make the drawn field itself use that space, place it directly under the team row, and make yard numbers (~6–7px now) and the down-and-distance pill (~5–5.5px now) readable at 390px and 360px.
4. **Always-visible ✕ Close is off-screen on portrait phones.** At 390px and 360px the button sits at about x=585 (x=648 in Quad Wall). Keep a tappable ≥44px ✕ Close fully inside the viewport in Hero, Quad Wall, Isolate, Bar Clean and idle modes.
5. **Overlapping team names and logos.** At 390px NBA Jumbotron, both teams' logos are clipped and team names/stats overlap around the three-digit score. At 844×390 Quad Wall, the central score boxes cover team names (LOUISVILLE, PELICANS, RAVENS). Keep scores, logos and names separate and readable.
6. **Crawl resets on every periodic render.** `renderJumbotron()` replaces the markup every ~4s, restarting the 26s crawl from the beginning. Focused `.jb-crawl` is not restored because `jbFocusSel()` has no selector for it, so keyboard pause ends. Preserve crawl position and focus/hover pause across renders.
7. **Quad Wall can stay stuck on early auto-fill.** Opening Quad Wall right after opening Jumbotron saved the first available live game in `S.isoKeys`; when NBA and NHL loaded, those tiles stayed auto-filled instead of showing 3 live games. Auto-selected Quad slots should pick up live games as they arrive (without overriding games the user chose manually).

Run a quick `node --check`, update `handoff/PROGRESS.md` on `ag-preview`, and keep this on draft PR #5. Never merge it.
