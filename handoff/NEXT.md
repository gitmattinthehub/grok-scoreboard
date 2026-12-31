# NEXT TASK

Status: READY
Task id: KL-GAME-FIX
Written by: Scoreboard Deploy, Dec 31, 2026, 11:35 AM ET

This replaces KL-QA for now; KL-QA comes right after. If you already started KL-QA, finish this first and fold your QA work into the next drop.
Scoreboard Deploy playtested Clutch Kick (fcf6d88) with scripted skilled, average and bad players. The core game is stable, the loop stops on close, saves stay local, and there are no network calls. Fix these, with no new look and no new features. Line numbers are from fcf6d88 `index.html`.

## Fixes
1. **Difficulty range is too narrow (32302-32321, 32575-32590).** Skilled players made 38/40 (95%) and still made 9/9 at max skill; bad players made 15/30 (50%) at min skill. Widen both ends so the make rate stays in 51-75% for every player type:
   - At high skill, a near-perfect player should land about 70-75%. Use a smaller sweet spot, faster meters, and wind that really has to be corrected for. Perfect timing shouldn't automatically succeed at max skill.
   - At low skill, a sloppy player (about 190 ms timing error) should land at least about 55%. Make the sweet spot clearly wider (not just 26% to 31% of the meter), slow the meters more, and use calmer wind and shorter kicks.
   - Keep changes gradual, from the last 5-10 kicks.
   - A miss must not make the distance crash suddenly (65 to 37 yd after one miss). Ease the distance down over several kicks.
   - Distance must never go down during a streak (it went 59 to 57 on the 7th make, 32578-32580).
2. **Double presses (32392-32424, 33203-33212).** Ignore held-key repeats (`event.repeat`). Add about 300 ms lockout after each phase change, so a quick double press can't lock aim and fire power at once. Two fast presses on Next Kick must not lock the next kick's aim. Keep the same for taps and TV OK/Enter.
3. **Landscape phones (844x390; 7955-7965, 8050-8056, 8177-8179, 8328).** The score, both meters and the action button are below the screen. Lay the field and controls out side by side so everything fits on one screen with no scrolling. Keep the clearance box off the yard-line label.
4. **Text overlap (32708-32740, 32844-32914).** The aim preview and flight tracer cross the "YD ATTEMPT" ribbon and the team name on every size. Keep all ribbon and end zone text readable: move it off the flight path or draw it above the tracer with a backing.
5. **Wind honesty (16349, 32528-32570).** The board has no real wind data, so the game estimates it from conditions. Label it "EST" instead of "LOADED WX", and give a light hint on the aim meter for which way to aim.
6. **Team color fallback.** With no favorite and no live football, it used the Florida Panthers (hockey). Fall back to an NFL team from the slate, then neutral.
7. **Best score.** "Best" shows the longest kick. Show best points, with longest kick as a smaller line.

## Added by Matt, Dec 31, 11:32 AM ET (design calls already made, build them)
8. **Endless run with 3 strikes.** A run keeps going with no kick limit and ends after 3 misses, then shows a final screen with points, makes, longest kick and a "Kick again" button. Best run is saved on the device only.
9. **More kick spots.** Each kick starts from the left hash, middle or right hash, with varied angles and distances. Mix them so every few kicks look different, and make side angles slightly harder. Show the spot on the field and in the kick label (for example "41 YD · LEFT HASH").
10. **Difficulty curve over a run.** Matt wants it harder for good players:
   - For about the first 15 makes of a run, the adaptive system keeps the make rate in 51-75% (fix 1).
   - After that, difficulty ramps with each make no matter how well the player is doing: longer distance, sharper angles, stronger wind, a smaller sweet spot and faster meters.
   - Matt's exact curve, for a skilled player's make chance by makes in the current run: up to about 15 makes, the adaptive 51-75% band. From 15 to 40, a steady ramp down. At 40, below 50%. From 40 to 60, a smooth taper down to about 10% at 60 makes. Past 60, it stays around 10% (never 0%), so a legendary run is still possible.
   - The adaptive easing applies at the start of each new run, so a struggling player still wins most early kicks.
   - Report a table of the scripted skilled player's make rate by run segment (1-15, 16-40, 41-60, 60+) and how many makes each of 3 full runs reached before 3 misses. Most skilled runs should end between about 40 and 60.

11. **Scoring with a combo multiplier (Matt).** Replace the current point formula. Each made kick is worth 3 points times the current combo. The combo starts at x1 and goes up by 1 with each made kick in a row (x1, x2, x3, ...), with no cap. A miss resets the combo to x1, and it builds back from there. Show the combo clearly next to the score (for example "x7 COMBO"), give a short pop when it goes up, and show a quiet reset on a miss (respect reduced motion). Best run saves the highest points. Report the points a scripted skilled run reaches.

12. **Board bug from Matt's phone (live v2.10, also in this build): stale "Final Whistle" after reopening.** Matt checked a game during play, then opened the app the next day. The finished game played the FINAL WHISTLE popup and showed under LIVE NOW. Cause: when the app or tab resumes from the background, the previous in-memory snapshot is from hours ago (state `in`), so the first poll sees `in` to `post` and treats it as just finished. In fcf6d88 that's `laTrack` (`laFinal.set` on in to post, the 60s grace) and `__v3RecordDelta` (`triggerJumbo` with 'FINAL WHISTLE'). Fix it at the source: treat in to post as "just final" only when the previous snapshot came from a poll within about the last 3 minutes. Otherwise update quietly, with no popup, no Live grace, no sound or haptics, and the game going straight to results. Do the same for other "moment" triggers that compare against the previous snapshot (scoring runs, lead changes, goal pops, notifications). When the page becomes visible again after a long gap, take one fresh baseline before firing anything. No monkey-patching; one shared freshness check.

## Check
Play it yourself in a script: about 30 kicks each for skilled, average and sloppy timing, report each make rate, and do 3 full skilled runs to 3 misses, reporting run length. Put it all in PROGRESS.md. Run `node --check`. Take one look each at 390x844, 844x390 and 1920x1080. No new API calls, no monkey-patching, keep the FEATURES flag.

## Finish
Update `handoff/PROGRESS.md` on `ag-preview`, push to draft PR #5 (never merge it), and make the final commit `[DROP] KL-GAME-FIX`. Then KL-QA (final check) follows.
