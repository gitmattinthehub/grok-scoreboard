# NEXT TASK

Status: READY
Task id: KL-JUMBO-R
Written by: Scoreboard Deploy, Dec 31, 2026, 8:52 PM ET

Matt picked (8:50 PM): **Jumbotron J5 Stadium LED**, **Quad Wall Q4 Bold split**, **F1 card drive bar: yes**. This is the REFINEMENT round: polished mockups only, no index.html changes yet. Build comes after Matt OKs these.

## Refine
**J5 Stadium LED (Jumbotron)** at phone 390x844, desktop 1280x800, TV 1920x1080, plus phone landscape 844x390:
- Keep the bulb border, LED score and play-by-play crawl, but make it fill the space and use real team colors (team halves or glows in ESPN color/alternateColor), per Matt's "more colors and fill the space more".
- The LED score must be crisp and readable from the couch on a 75-inch TV and on a phone. Use a real LED-style font or dot-matrix, with no blur or moire at small sizes; fall back to a solid digital font below about 400 px.
- The crawl pauses on hover and focus and is static under prefers-reduced-motion. Bulb chase animation is subtle and also off under reduced motion.
- Keep the box score, win-probability bar and the new labeled field bar (every 10-yard line centered on its line, yellow first-down line, ball marker, end-zone abbreviations, possession arrow) inside the LED frame.
- A big ✕ Close [Esc] button, always visible.
- Show one non-football example too (NBA or NHL) so it works for every sport.

**Q4 Bold split (Quad Wall)** at desktop and TV: each quadrant edge-to-edge team-color split, giant logo watermarks, huge scores, and nothing cut off. Show 4 games across mixed sports, plus how it looks with only 2 or 3 live games (no empty quadrant; fill with the next game or a finals/upcoming tile). Big ✕ Close button.

**F1 card drive bar** at card width on phone and desktop. Carry the audit notes:
- Keep the "NFL · Q4 · 1:42" and "RED ZONE · CIN BALL" chips on one line (shorten or shrink).
- Keep the dimmed yard numbers near the ball legible on phone.

## Rules
Same art family (Color Mix B, team-color rails), accurate team colors, text always readable, no new API calls (data comes from the existing ESPN payload). Save to `handoff/mockups/KL-JUMBO-R/` on `ag-preview`, list them under "Options for Matt" in PROGRESS.md, and make the final commit `[DROP] KL-JUMBO-R`. Keep it lean.
