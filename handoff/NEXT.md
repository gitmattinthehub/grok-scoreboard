# NEXT TASK

Status: READY
Task id: KL-HOTFIX1
Written by: Scoreboard Deploy, Dec 31, 2026, 8:00 PM ET

v2.11 Key Lime is live (main 85817b8). Taste-test pause still applies for new features; this is a bug fix Matt reported and approved ("Yes, send the fix to AG, test it, and push it live when it passes"). **No new look, no new features, no new API calls.** Keep the D3 look (featured game, sport groups, B2 clustered scores, finals/upcoming strip) exactly as picked; fix only how it fits.

What Matt saw on desktop (about 1024 px wide): featured CFB Baylor-Missouri card top-left (about 360 px tall), NHL section (1 game) and NBA section (1 game) stacked on the right (about 560 px total), a big empty area under the featured card, then a DEN-MIN final card and an OU-WIS Citrus Bowl upcoming card in a row, then the Recent Results header partly under the floating sport dock.

## Fix (D3 layout at mid widths, roughly 900-1400 px, and check it doesn't regress 1920x1080)
1. **Empty gap under the featured card.** The featured card (left) is much shorter than the right column, leaving a large empty area below it. Fill it: the next most important game(s) flow into the space under the featured card (dense grid / `grid-auto-flow: dense` or equivalent), so there are no empty corners at any width.
2. **Single-game sport sections waste space.** When a sport group has only 1 live game, don't give it its own full-width section. Merge single-game sports into one shared grid of normal-size cards (keep the small sport label on each card). Sport grouping stays for sports with 2+ live games.
3. **Finals and upcoming in the middle.** The final (DEN-MIN) and upcoming (Citrus Bowl) cards render between the live games and Recent Results. Move them into the slim finals/upcoming strip at the bottom as D3 specifies, and don't show the same final twice (strip + Recent Results).
4. **Sport dock covers content.** The floating sport dock overlaps the Recent Results header/first row. Add bottom padding equal to the dock height plus safe-area so nothing sits under it.

Keep the order by importance, no visible reshuffling (cards may only move on a normal refresh, with the existing soft glide).

## Check
`node --check` on the inline scripts, then screenshot at 1024x768, 1280x800, 1440x900 and 1920x1080 with the same mix as the screenshot (1 featured CFB, 1 NHL, 1 NBA live, 1 final, 1 upcoming) plus a slate with 3+ live games in one sport. Confirm: no empty areas, no overlaps, dock never covers content, no duplicate finals. Phone layouts (C2) untouched.

## Finish
Bump the sw.js cache key to `scoreboard-pwa-v2.11.1`, add a CHANGELOG line (v2.11.1 patch), update `handoff/PROGRESS.md` on `ag-preview`, push to draft PR #5 (never merge it), and make the final commit `[DROP] KL-HOTFIX1`. Keep verification short; Scoreboard Deploy tests it and pushes it live.
