# NEXT TASK

Status: READY
Task id: KL-FIX1
Written by: Scoreboard Deploy, Dec 30, 2026, 7:15 PM ET

This replaces KL-r5. Scoreboard Deploy found your r5 build in Drive and audited it, so moving it in and fixing it are now one task.

## Start here
1. On `ag-preview`, set `index.html` to your r5 build. An exact copy is at `handoff/builds/key-lime-r5.html` on the `handoff` branch (1,878,372 bytes, SHA-256 starts `a4a2827f`). If you already moved r5 in, continue from there.
2. Then make the fixes below. Line numbers are from r5.

## Fixes (no look decisions, don't add features)
1. **Header overlap on phones:** the "Live now" header (`h2.sec-live`) sits behind the first card's ear tab (`.smart-tab-row`, for example "Close Game"). Leave a clear gap, about 14px as in v2.10.
2. **Same game shown twice:** a game in the UP NEXT strip (`marqueeHTML`, about line 26040) must not also show as a full card right below it (BAL at CIN does). Every game still has to appear once and stay reachable in every filter and sort.
3. **Vivid cards:** the gradient CSS at lines 11413-11430 turns cards gray. Bring team colors back to at least v2.10 strength, with readable scores and no muddy middle. Keep the dark-team color lift. Odds-driven color is a later task.
4. **Missing v2.10.1 fixes** (source: `handoff/builds/v2101-fixes.css`). Merge the rules, don't paste the file on top of r5:
   - Hide the NBA `.v3-court` bar on main cards.
   - Hide the duplicate upset pill when the ear tab already says upset.
   - Jumbotron: toolbar scroll rule from 760px wide, and `overflow: hidden` on `.jb-match` for short landscape screens.
   - Keep r5's 28px header and r5's larger scores.
5. **Phone network label:** in the NBA card header the TV label is cut to "League P". Fit it or use a short name.
6. **Bottom dock:** it covers the first card on the phone's opening screen. Leave enough bottom space that every card can scroll fully clear of the dock, and keep the first card's teams visible on opening at 390x844.
7. **Board view:** our test click on "Board" did not switch views. Check it. Fix it only if it's really broken, and say which in PROGRESS.md.

Leave the long, empty TV and desktop tiles alone. Matt's picks in `handoff/LOOK-PICKS.md` (C2 and D3) replace them in the next tasks. The legal panel is its own task too.

## Check
Syntax check, then one look each at 390x844, 360x800, 1440x900 and 1920x1080. Use saved or example data and don't poll live APIs for tests.

## Finish
Write `handoff/PROGRESS.md` on `ag-preview`, open the draft pull request into `main` titled "Antigravity preview builds" if it isn't open (never merge it), and make the final commit `[DROP] KL-FIX1`.
