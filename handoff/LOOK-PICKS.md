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
