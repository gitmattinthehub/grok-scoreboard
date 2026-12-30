# Scoreboard handoff rules (Antigravity <-> Scoreboard Deploy)

## Branches
- `handoff` branch: Scoreboard Deploy writes `handoff/NEXT.md` (your current task). Antigravity only reads this branch.
- `ag-preview` branch: Antigravity builds here. Keep `handoff/PROGRESS.md` updated on this branch.
- Keep one open pull request from `ag-preview` into `main`, marked as a draft. Never merge it.
- Never push to `main`. Only Scoreboard Deploy pushes live, and only after Matt approves.

## Drops
- Commit as often as you like, but when a task is finished, make a final commit whose message starts with `[DROP]` plus the task id, e.g. `[DROP] KL-r5`.
- Only `[DROP]` commits get audited. Each audit uses Matt's usage, so drop once per finished task, not per small fix.
- Update `handoff/PROGRESS.md` on `ag-preview` before each drop: task id, what changed, what you checked, anything you could not do.

## Working rules
- Read `NEXT.md` fully. Status `READY` means start the task. Status `WAIT` means do nothing.
- Do only what `NEXT.md` asks. Write new ideas under "Ideas" in PROGRESS.md instead of building them.
- No new recurring live API calls. No monkey-patching (`_orig`/`_prev` wrappers). Keep all existing features working.
- Wrap preview-only UI and the version badge in `PREVIEW_ONLY` markers.
- Keep testing light. Don't hammer ESPN, Open-Meteo, Polymarket, or TheSportsDB with long automated sweeps.
- If something would go well beyond the task or outside the scoreboard's purpose, stop and write the question in PROGRESS.md under "Needs Matt", then drop.

## North star (from Matt, Dec 30, 2026)
- The user is the most important client. Their visits are short; the goal is everyday revisits that slowly get longer.
- Every game has a story to tell, so sell it. Each tile should make you want to look.
- The page must be unique, colorful and interesting. No empty corner: every corner of a tile or panel carries a useful detail.
- Inputs are abundant for exploring at first, then fewer over time as the board feeds users what they used to look up by hand.
- Still a scoreboard above all: score and logos first, and the board starts users where they're most likely to go, without visibly reshuffling.
- Destination: features and polish done, then a backend (caching, alerts, sync) installed with Matt.

## Usage pacing
- Antigravity has a 5-hour reset and a weekly reset; Scoreboard Deploy has a weekly reset. Size each task to fit in one 5-hour window, and drop at most once per window.
- If you're near your weekly limit, finish the current task cleanly, note it in PROGRESS.md, and drop rather than leaving half-done work.

## Options before building (from Matt, Dec 30, 2026)
- Every look or placement decision is shown to Matt as mockups with options before it's built, even when the current version already looks good. If something could improve, offer the improvement.
- For each decision, give 4-6 options that differ in a real way, like the Story Card rounds for finished games (ribbon, lead strip, logo split, logos on the line, full-bleed, full-card, market line). Include keep-as-is (when it exists), replacements, smarter placements, and at least one bold, unexpected direction. Say which one you recommend and why.
- Matt picks or mixes favorites, and the next options round refines that direction (shape it, then polish it) before anything is built.
- Options tasks: render each option as a screenshot (phone and widescreen when it matters), save them in `handoff/mockups/<task id>/` on `ag-preview`, list them in PROGRESS.md under "Options for Matt", then make your `[DROP]` commit. Don't build the chosen version until a later NEXT.md tells you which option Matt picked.
- Use clearly labeled example data in mockups, and don't hit live APIs for them.

## Legal notice (from Matt, Dec 30, 2026)
- Every live version must include the legal footer line and the About & Legal panel from `handoff/LEGAL.md`. A build without them is never ready for live.
- Keep the "Sources & credits" section in LEGAL.md and the live panel accurate. When a build adds or drops a data source, update both in the same task and note it in PROGRESS.md.
- The Privacy section must match what the build really does. Usage learning stays on the device, with a visible way to turn it off and reset it. If any usage data would ever leave the device (for example to a backend), stop and list it under "Needs Matt": the privacy text must be rewritten and approved before that ships.

## Name changes (approved by Matt, Dec 30, 2026; block game goes in PLAN.md phase 0, scoreboard name goes at the end of phase 4)
- **Block game:** stop using the name "Tetris" anywhere users can see it. A rename alone is not enough, because the look is the bigger issue. Run an options task first: 4-6 directions with their own name, piece shapes, board size, colors and scoring twist, including at least one that is a different sports-themed mini game altogether. Don't reuse the seven classic four-block pieces as the main set, the classic 10x20 board, or the classic piece colors. Build only after Matt picks.
- **Scoreboard name:** keep the current name for now. The switch to a name without "Grok" happens once, at the end of phase 4, right before the backend goes into production, together with its own domain. Scorelook is the front-runner but Matt has not locked it in. No tagline. Don't change the name in any build until NEXT.md says so. The switch covers the page title, app name, manifest, icons and legal text, and needs a way to carry over each user's saved favorites and settings, because browsers store those per domain.
- **Repo and link:** never rename the repo yourself. Scoreboard Deploy does that with Matt, because it changes the live link and friends must re-add the app.

## Added features (Matt, Dec 30, 2026; include in PLAN.md)
- **Self-running TV view (phase 2, options task first):** on TV-size screens only, an optional view that glides between the full board, the best game right now at full size, and a Story Card for a game that just ended. Calm glides, no sudden jumps, follows the Motion Dial, pauses on any input, easy to turn off. Never runs on phones. Existing data only.
- **Featured-game reason tag (phase 2, options task first):** a short plain tag saying why a game is featured, e.g. "One-score game, 4th quarter". Must be true from data already loaded.
- **Fantasy tracking (phase 3, optional, options task first; Matt called this a huge feature):** start with Sleeper fantasy football and basketball, built so another sport or provider can be added as an adapter. The user types a Sleeper username (never a password) and picks leagues. Ideas to mock up: live head-to-head score, "your players" markers on real game tiles, who's still to play, and starting the user on games their players are in. Hidden until linked, removable in one tap, username stored on the device only.
  - Checked Dec 30, 2026: Sleeper's API is read-only, needs no key, works from the browser, is free for non-commercial use only, asks for under 1000 calls a minute, and answers for nfl and nba. The full player list is about 5 MB and should be fetched at most once a day, so never load it on a phone at startup: try the position/active filters, or wait for the backend to serve a trimmed copy.
  - Load only when linked and in view, and cache. Any repeating refresh needs Matt's approval of the interval first. Add Sleeper to Sources & credits and update the Privacy text.
  - Smart player stats once linked (Matt asked Dec 30, 2026; options task first): a "My Players" strip with each starter's live stat line and game status; the user's players listed first in a game's details; a short note when a player has a big moment; "still to play" for both sides of the matchup; a next-morning recap of who carried or sank the week. Use box score data already loaded, or load on tap and cache. Fantasy points must come from Sleeper or the league's own scoring settings, never a guessed formula. Injury or lineup notes only when the source states them. Matching Sleeper players to box scores needs the player list, so report whether IDs line up before building.
  - Later, not now: Yahoo needs an approved app and sign-in (backend). ESPN has no official API and private leagues need login cookies, so never ask users for those.
- These are our own designs. Don't copy another product's layout, graphics or wording.

## Game labels: "why this game matters" (Matt, Dec 30, 2026; phase 2, options task first)
Goal in Matt's words: every game is important somehow; express why it's relevant and connect people with their most valuable games.
- Every game gets one main reason it matters, written from its own facts ("Tied after trailing by 14"), not a generic type ("Close Game"). The featured-game tag uses this same system, so build one label picker, not two.
- Pick the reason in this order: (1) personal to the user: favorite team, fantasy players, a sport or team they often open, a game that affects their team's standing; (2) what's happening now; (3) stakes: playoffs, streaks, rivalry; (4) a true, interesting fact about the matchup. A quiet game still gets an honest reason; never hype it or invent one.
- Use each sport's own language. Cover every stage: before, live, final. Finals respect Spoiler Shield.
- One main label per tile. Don't repeat a label on screen when a more specific true one fits. A label holds long enough to read and changes calmly.
- Vary the look by kind: bold color for big moments, quiet text for facts, a small icon for stakes. Fewer emoji and all-caps.
- Only use data already loaded. Personal reasons come from on-device learning, and personal labels should feel helpful, never like the board is watching ("Your Celtics", not "You opened this 9 times").
- The same reasons can help choose where the board starts the user, without visibly reshuffling.
- First list every label the board has now and where it's set, then replace that scattered set with the one picker. Keep existing triggers that are correct.
