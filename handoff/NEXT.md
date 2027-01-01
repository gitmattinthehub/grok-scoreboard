# NEXT TASK

Status: READY
Task id: KL-JUMBO-OPT
Written by: Scoreboard Deploy, Dec 31, 2026, 8:25 PM ET

v2.11.1 is live (main c9b1a0a). Taste-test pause still applies for features; this is a bug Matt reported ("jumbotron isnt very jumbo") and he asked to **see mockups first**. This is an OPTIONS task only: no changes to index.html.

What Matt saw (desktop window about 667 px wide, Jumbotron open on CFB Baylor 0 - Missouri 7, Q2 10:08, red zone): logos (~70 px) and score (~40 px) sit in the middle of a huge empty card; about half the Jumbotron height is blank above and below the teams. Box score, win-probability bar and drive/field bar below look fine. Under it, the NFL Ravens-Bengals card renders as a tall empty card with the two team rows squeezed at the bottom.

## Deliver
Render 5 static mockups (same real data as above, Color Mix B dark, team-color rails) at **phone 390x844, desktop 1280x800 and TV 1920x1080** to `handoff/mockups/KL-JUMBO-OPT/` on `ag-preview` as PNGs (named J1-phone.png, J1-desk.png, J1-tv.png, etc.):
- **J1 Keep as-is** (current build, for comparison).
- **J2 Scale-to-fill:** same layout, but score and logos size to the available height (clamp/vw/vh), so the score is the biggest thing on screen; no dead space.
- **J3 Broadcast bug:** full-width score bar across the top like a TV broadcast (logo, abbrev, huge score, clock), with the field/drive bar as a big hero below and stats underneath.
- **J4 Split arena:** the card split in half by team color, a giant logo watermark on each side, and a huge centered score.
- **J5 Bold stadium:** an actual stadium-jumbotron frame (LED-style dot matrix or bulb border), giant score, play-by-play ticker crawling along the bottom.
**More color and fill (Matt, 8:33 PM: "more colors and fill the space more").** Every new J option (J2-J5) should use a lot more color: each team's color as a real background or gradient on its half (not only a thin rail), colored score digits or glows, and colored status chips (red zone, possession, clock). No big dark empty areas; the content fills the Jumbotron at every size. Colors must stay accurate to the teams (ESPN color/alternateColor) and text must always stay readable. Each must also show the fixed NFL second card (no empty tall body; team rows sized normally). Keep it readable from a couch on the 75-inch TV.

## Also (Matt, 8:27 PM)
**Easy exit on PC.** Matt couldn't find an easy way to leave the Jumbotron on PC. Every J option must show a large, always-visible close button (top-right, at least 44 px, high contrast, with a "Close" / Esc label on desktop and TV). In the build this will also close on Escape, on a click outside the content, and on the TV remote Back key, then return focus to the card that opened it. Show the close button in the mockups.

**Football field labels (Matt, 8:28 PM: "label the football graphic lines better").** The field/drive bar only labels 20, 50 and 20, so it's hard to read. In every J option (and the Q3 mini field), label every 10-yard line (10 20 30 40 50 40 30 20 10) with readable numbers, put team abbreviations in the end zones, add a clear line-of-scrimmage marker (ball icon) and a yellow first-down line labeled with the down and distance (for example "3rd & Goal" or "1st & 10"), and make the possession direction arrow obvious. It must stay readable at phone size (shrink to 20/50/20 labels only below about 360 px wide if needed).

**Card-size field bar too (Matt, 8:28 PM, screenshot of the card drive bar for CIN ball, 1st & 10 at BAL 16).** Problems seen: the ball marker sits on top of the "20" label so both are hard to read; the red shaded zone (drive start to ball? red zone?) has no label; no first-down line is visible; and the play-by-play text is cut off with "...". Apply the same labeling rules at card size: yard numbers never collide with the marker (shift or fade the label under the ball), a yellow first-down line, a small legend or tint meaning that's obvious (for example, drive so far in the offense's team color and the red zone only inside the 20), and let the play text wrap to 2 lines before truncating. Also (Matt, 8:29 PM): the yard numbers don't sit on the lines they label (the "20" floats between lines and reads like a position). Each number must be centered exactly on its yard line, the lines must be evenly spaced with true proportions (each end zone is 10 yards and the field is 100 yards, so lines are every 10 yards), and the ball marker must land at the correct yard (BAL 16 is 6 yards outside the BAL 10 line). Include one mockup of the fixed card bar (F1-card.png) alongside the J options.

**Quad Wall can be more full.** Render 4 Quad Wall options at desktop 1280x800 and TV 1920x1080 (Q1-desk.png, Q1-tv.png, etc.) with 4 live games (use real-looking data across CFB/NFL/NBA/NHL):
- **Q1 Keep as-is.**
- **Q2 Scale-to-fill:** each quadrant's score and logos size to the quadrant, with no dead space.
- **Q3 Story quadrants:** a big score plus a mini field, court, or rink strip and a one-line story in each quadrant.
- **Q4 Bold:** an edge-to-edge team-color split per quadrant with giant logo watermarks and huge scores.
Each quad option also needs the same easy close button.

List them under "Options for Matt" in PROGRESS.md with one line each and your recommendation. Final commit: `[DROP] KL-JUMBO-OPT` (covers both the J and Q options). Keep it lean: static mockups only, no build.
