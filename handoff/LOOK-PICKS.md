# Look picks (locked by Matt, Dec 30, 2026)

These are final picks. Don't make new options for them. Build them in the KL-UP-B and KL-TV-B tasks when NEXT.md assigns them.
Reference pages (example data only, never copy the data): `handoff/mockups/KL-UP/C2.html` and `handoff/mockups/KL-TV/D3.html`.

## KL-UP-B: phone upcoming tiles = C2
- One oversized diagonal team-color face-off on top, then a two-column grid of smaller face-offs. Start time sits in the center circle.
- **Importance decides the order.** The most important upcoming game gets the big tile, even if another game starts sooner. The rest follow by importance, left to right, top to bottom.
- Rank from data already loaded: favorite teams first, then stakes (playoff or clinch, rivalry, close standings, close odds). Earlier start time breaks ties. Reuse the board's existing importance or smart sort if it has one; don't add a second one. No new API calls.
- Show "Next kickoff" on the big tile only when that game really is next (use the right word for the sport). Otherwise show its reason label.
- Set the order before first paint. Later changes glide, never jump, and never happen while the user is scrolling or touching. Respect the user's filters, any manual sort, and the reduced motion setting.
- One reason label per tile, using only facts the board has. If there is no strong reason, use a true simple fact.
- Fix from the mockup: small-tile countdown text must be clearly larger (at least 12px at 390px wide); the diagonal line must not run behind records or names; use real team logos, not letter badges; long names and labels must fit at 360px wide.
- One game: big tile only. An odd number in the grid: the last tile spans both columns.

## KL-TV-B: 75-inch TV = D3
- Featured game on the left, live games grouped by sport on the right, finals and upcoming in the bottom strip. Logos, score, and period scores sit together in every live tile.
- The featured game and the order inside each sport group use the same importance ranking.
- Fix from the mockup: period headers (Q1-Q4, P1-P3) must sit fully inside the score panel, and the second team's row and total must not be cut off at the bottom. Drop a detail line before shrinking scores.
- Use real team logos. Empty sport groups disappear and the others fill the space. With no live games, upcoming and final games fill the layout with no dead space.
- Check at 1920x1080 and 1280x720, plus a tablet-size window.

## Both
- Vivid colors, no overlaps or clipped text, scores and logos first. Follow RULES.md for everything else.

## KL-COLOR-R: color refinement mockups (queued after KL-GAME-OPT)
Matt, Dec 31: options 4 (edge rails) and 5 (tug-of-war split) are his favorites, and 3 (odds tint) "has some aura". Make exactly 3 mixes, each as a phone and a TV mockup in `handoff/mockups/KL-COLOR-R/`, using the same example games as KL-COLOR-OPT:
- **A:** option 5's sliding team-color split (the seam moves with win chance) plus option 4's thick team-color side rails and win-chance bar.
- **B:** option 4's dark card and rails plus option 3's state glow as a soft outer glow or border only: gold for a close game, violet for an upset, green for a heavy favorite. The card body stays dark.
- **C:** option 5's split plus option 3's state glow. This is the bold one.
Rules: scores stay readable on Dark, OLED and Daylight (report contrast); the glow is subtle on phones and never flashes; finals go neutral when Spoiler Shield is on; respect the Motion Dial and reduced motion. Fix option 5's empty middle on the TV blowout card in A and C. Mockups only, with no index.html change. List them under "Options for Matt" in PROGRESS.md with a recommendation.

## KL-GAME-R: Clutch Kick refinement mockups (queued after KL-COLOR-R)
Matt picked option 5, Clutch Kick, on Dec 31 to replace the Tetris block game. Make 3 variations, each as a phone and a TV mockup in `handoff/mockups/KL-GAME-R/`:
- **A, Stadium night:** the field and posts in the featured or favorite team's colors, with a big scoreboard-style kick counter.
- **B, Clean arcade:** a flat, bright, minimal look that's fastest to read on a phone.
- **C, Broadcast:** framed like a TV kick replay, with a distance and wind graphic and a "Good!" banner.
Each one shows: the one-button controls (aim, then power) on phone tap and TV remote OK; scoring and difficulty, with distance going up after makes and a streak or best score saved on the device only; and wind taken from weather the board already loaded, falling back to calm when there's none (no new weather calls). **Adaptive difficulty (Matt, Dec 31):** the game adjusts to the player. When they keep making kicks it gets harder, and when they keep missing it gets easier. Keep players making between 51% and 75% of their shots, aiming for the middle: they should win most of the time, but not every time. Adjust gradually using the last 5-10 kicks, with longer distance, stronger wind, a smaller aim window and a faster power meter as the controls. Never make it obvious or let it swing suddenly. Save the skill level on the device only. In all 3 variations, show how the difficulty curve works in the notes.
Keep it original, with no copied game names or looks. Respect reduced motion. Mockups only, with no index.html change. Put a recommendation under "Options for Matt" in PROGRESS.md.

**Sport versions (Matt, Dec 31):** build one shared game engine with the same one-button aim-then-power controls, adaptive difficulty and on-device saves, plus a sport skin for each version. Football (Clutch Kick) ships in v2.11 Key Lime. These versions are planned so the engine supports them, but they're designed and built in a later release because of the feature freeze: basketball free throw, hockey shootout (pick a corner past the goalie), soccer penalty kick, and baseball home run derby (timing the swing). Matt, Dec 31: nail the football look first and expand to the other sports later. Do NOT mock up the other sports in KL-GAME-R; just keep the engine sport-agnostic.

## KL-COLOR-B: build color Mix B (locked by Matt, Dec 31; queued after KL-GAME-R)
Build Mix B from `handoff/mockups/KL-COLOR-R/` (mixB phone and TV) into the real board: dark card body, thick team-color side rails, a win-chance bar, and a soft outer glow showing the game's state (gold = close game, violet = upset, green = big favorite) from odds already loaded. When no odds are loaded there's no glow, and the rails still show team colors.
- Same rules as KL-COLOR-R: scores readable on Dark, OLED and Daylight; the glow is subtle on phones and never flashes; finals go neutral under Spoiler Shield; respect the Motion Dial and reduced motion; dark teams use the existing color lift.
- Replace r5's gradient card background cleanly; don't layer a new one on top. Works with the C2 phone tiles, the D3 TV layout and Board view.
- No new API calls. Check at 390x844, 360x800 and 1920x1080 with saved or example data. Finish with `[DROP] KL-COLOR-B`.

## KL-GAME-B: build Clutch Kick (locked by Matt, Dec 31; queued after KL-COLOR-B)
Replace the Tetris block game everywhere: the dock button, modal, labels and saved high score key. Migrate the old best score only if it makes sense; otherwise start fresh. Use look **C Broadcast** from `handoff/mockups/KL-GAME-R/` (C phone and TV), with **A Stadium Night's team-color accent** on the bottom score bar and end zone. The team is the user's first favorite; with none set, use the featured game's home team, and fall back to neutral.
- Everything in the KL-GAME-R section above still applies: one-button aim then power (phone tap, space or click, TV remote OK); distance goes up after makes; wind only from weather the board already loaded, calm when there's none; adaptive difficulty keeping the make rate in 51-75%, adjusted gradually from the last 5-10 kicks; skill level and best score saved on the device only; respect reduced motion; original name and look.
- Football only. Keep the engine sport-agnostic, as one engine plus a sport skin, so the other sports can be added in a later release.
- Mark it with a FEATURES flag, and don't monkey-patch. No new API calls. Check at 390x844, 360x800 and 1920x1080, including that a TV remote can play it. Finish with `[DROP] KL-GAME-B`.

