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
