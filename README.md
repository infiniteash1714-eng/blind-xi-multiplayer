# v2.1 — Footy Rumble Hub

Private football rooms for 2–6 managers on Node.js 20+. Run `npm ci`, then `npm start` and visit http://localhost:3000. Run `npm test` for game and live Socket.IO regression tests. Only Express and Socket.IO are runtime dependencies.

Create a room, share the six-character code or invitation link and select a game. Hosts can change lobby settings, kick a manager or end the room. Kicking below two managers returns play to the lobby. Use Back to hub after results to keep the room and switch games.

## Games

* **Mystery XI** uses eleven shuffled positions including two centre backs. Each new pair of rounds shuffles the managers then reverses their order. Pick one of six anonymous cards per position. The host advances after all picks. Each turn lasts 20, 30, 45, 60, 90 or 120 seconds and an expired turn gets a random available card. Compare totals or per 90. Bars compare the six cards. Scores retain 80 points for minute-adjusted rating, 15 for positional fit and 5 for capped defensive, progression and attacking balance. See scoreTeam in server.js for the exact calculation.
* **Higher / Lower** gives everyone the same prompt. Use 1/2, arrow keys or tap a player. Choose 8/12/15/20 seconds, 1–3 lives, a league or all five, and all stats, attack, passing, defence/possession or goalkeepers. Counts can switch to per 90, rounded to two decimals before comparison. Percentages and distances stay in their original units. Later rounds sample more choices to favour smaller relative differences. Wrong and expired picks cost a life. A 4.5-second reveal shows values and the share of eligible Big Five peers at or above each value. Eliminated managers spectate. Simultaneous final eliminations draw.
* **Who Am I?** offers 5/8/10 rounds with 6/8/10 seconds per clue. Guess once per tier using full names, ignoring accents and case. Nation, league, age and position, standout stats and club unlock in order. Correct guesses earn 500/400/300/200/100 plus up to 50 on the first four clues based on remaining clue time. Reveal lasts five seconds. Accuracy is solves divided by submitted guesses. Fastest solve measures time from round start. Tied scores share rank.

The server validates sessions, settings, turn deadlines and answer windows. Only unlocked clues and public prompt fields go over the wire before reveal. The names endpoint provides suggestions only. The public repository contains the underlying dataset, so outside lookup remains possible.

## Refresh the 2025/26 data

Source: [Hubert Sidorowicz's Big Five archive](https://www.kaggle.com/datasets/hubertsidorowicz/football-players-stats-2025-2026), supplied as archive.zip. No API key, login or startup download is used. From the repository root in PowerShell, with the archive in Downloads, run

```powershell
Expand-Archive "$HOME/Downloads/archive.zip" -DestinationPath data -Force
Copy-Item data/players_data-2025_2026.csv data/raw_stats.csv -Force
npm run update-stats
npm test
git add data/players.json
git commit -m "Refresh 2025/26 Big Five statistics"
git push origin feat/detailed-stats-multi-game-hub
```

The CLI checks data/raw_stats.csv, the original full filename and then the light filename in data/. To explicitly test the light file use `npm run update-stats -- data/players_data_light-2025_2026.csv`. Re-run the full import afterwards. Review coverage and update snapshot labels if using a newer cutoff.

The supplied files are dated 6 October 2025. Their 2,176 rows reach only 720 minutes. Higher / Lower and Deep Cuts use the CSV snapshot with a 270-minute minimum. Standard uses the original draft records with at least 900 minutes and a unique matching CSV bio by normalized name and league. This gives 202 Standard and 1,140 Deep Cuts candidates. The 212 original records remain separate from the snapshot to avoid mixing minutes, transfers and statistical periods. Standard reveals show advanced CSV figures separately. Age is from the snapshot. Missing data stays null. FBref Err is not a goal-specific error count, so errorsLeadingToGoal remains null without an explicit column.

The offline importer validates headers and identifiers and replaces data/players.json atomically. Its fields and rows arrays store columns once. Percentile vectors follow metrics.js key order. players.js expands them to named fields and exposes players, getEligiblePlayers, getAvailableStatKeys and getTopStandoutStat as non-enumerable properties alongside the unchanged draft.js position pools. Percentiles use tied midranks among eligible same-source league peers with that metric, separating keepers from outfield players. Small draft samples can be sparse.

## Render and reconnects

Serve the entire public directory including match.js and match.css. render.yaml runs `npm ci --omit=dev` and `npm start` with /health. Use one server instance. Rooms are stored in DATA_DIR/rooms.json (default data/rooms.json). Keep this file private outside public/. A persistent volume is required for reliable recovery across redeploys. Each tab retains its own matching session. Local storage remembers the last room as a fallback. Two tabs sharing a manager compete for the same single action. Refresh on the same browser to resume. Timers continue during disconnections. An expired window advances on the next server tick.

## Pre-production audit

See [audit notes and reproduction commands](audit/README.md). Higher / Lower now draws from one to five candidates, increasing every two rounds. Immediate player and metric repeats are avoided when possible. Results lock before a host can remove the winner. Managers eliminated on the same round share rank. The final survivors all losing their last life together is a draw. Kicks are administrative removals and do not cost the remaining managers a life.

Club solves always earn exactly 100. The importer treats out-of-range percentages and unknown playing time as missing. [Render Free](https://render.com/docs/free) has ephemeral storage and cannot guarantee room recovery after a restart.

## Running a v2.1 match night

Choose a game first. Each guest taps Ready. The host starts when everyone is ready, or confirms an override with at least two online managers. Offline managers remain eligible for automatic picks and timeouts. A settings change, complete disconnection or return to the hub resets readiness for affected managers. After a game the host can confirm Play Again immediately with the same settings. Back to hub lets everyone prepare for a different game.

The first connected manager in join order takes over if the host stays offline for 60 seconds. A former host returning after transfer is a regular manager. All-offline rooms expire after six hours. The game clock continues while managers are disconnected.

| Preset | Mystery XI pick | Higher / Lower | Quiz clue |
|---|---:|---:|---:|
| Quick | 30s | 8s | 6s |
| Standard | 60s | 12s | 8s |
| Relaxed | 120s | 20s | 10s |

Original defaults remain 120/12/8 seconds. Other choices remain available. Estimates exclude pauses and waiting for the host. Server receipt must precede the deadline. The client estimates server time by midpoint sampling every 15 seconds and on reconnect or foregrounding. The optional five-second sound starts muted.

A host gets two pauses per game, up to 30 seconds each, during active decision windows only. Locked answers stay locked. The deadline and measured start shift by the pause duration. A persisted pause auto-resumes at its scheduled limit even after restart. An expired decision is handled on the next server tick.

Higher / Lower accuracy counts expired rounds as misses. A correct answer increases the streak. Survival alone decides placement. Quiz speed is 50 times the fraction of the clue remaining, rounded to nearest integer and bounded from 0 to 50. Solving clue three halfway through gives 300 + 25 = 325. Club always gives 100. Accuracy counts solves per submitted guess. Ties share ranks.

## Storage and operations

The JSON adapter in storage.js syncs a private temporary file, renames it over the snapshot and syncs its Linux directory. Same-turn publishes share a snapshot. Mutation success follows atomic replacement. This covers a process restart with intact storage, without guaranteeing survival of a power loss or disk replacement. A failed write stops play and returns HTTP 503 on /health. Restore disk access, verify the snapshot and restart. One process owns the store. A complete temporary snapshot is recoverable when the main file is absent. Unreadable JSON stops startup. Individual malformed rooms are excluded and copied into a private rooms.json.rejected-* file. Treat those files as credentials and remove them after recovery. Preserve both files privately, restore a verified backup and restart. Never put room snapshots in source control or expose them under public. The current adapter uses synchronous full snapshots. It is intended for small private rooms. There is no managed database provisioned.

For durable hosting, first mount persistent storage at DATA_DIR or replace the adapter with a PostgreSQL repository. For PostgreSQL, drain games and back up the JSON privately. Use one row per code with a version, JSONB state and expiry timestamp. Import and validate each room, protect bearer secrets at rest, and make event handlers await transactions before acknowledgement. Serialize writes per room and use version checks. Rehearse restart, pause recovery, expiry and rollback on an isolated instance. Keep a single clock owner until distributed locking and broadcast routing have been tested. Switch only during a maintenance window. Retain the backup for rollback.

See [v2.1 verification](audit/v2.1.md) for commands, environment and limitations. Earlier reports describe their original release rules.

## 04 — Footy Tic-Tac-Toe

Choose this mode in a private room, choose Casual, Standard or Expert and pick Quick (15s), Standard (25s) or Relaxed (40s). Ready up and start. Two managers play X and O. Choose an empty square, search by name, pick a suggestion and confirm. Match both senior teams. A country means international representation. A wrong, repeated or late answer costs the turn. Three in line wins immediately. Otherwise most claims wins on a full grid or after 12 consecutive misses. Equal counts draw.

With 3–6 managers the others watch. The winner stays up to three wins, then rotates out. Hosts can rotate both, start the next board or return to the hub. Disconnecting leaves the clock running. See [gameplay](audit/footy-tictactoe-gameplay.md).

Historical data adapted from [11footy](https://github.com/fm-devlab/11footy-dataset) under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Non-commercial use only. Coverage varies by league and season. To refresh, extract the documented CSVs and run `node scripts/build-ttt-data.js PATH_TO_CSV_FOLDER`, then `npm test`. See [source, changes and coverage](audit/footy-tictactoe-dataset.md) and [test evidence](audit/footy-tictactoe-qa.md).

### Game 04 phase 2

Choose Classic, Blitz (10 seconds), Best of 3 or Best of 5. A series keeps its two managers until one wins two or three boards. Draws replay. Rematches alternate starters and queue rotation counts a series as one result. Open a claimed cell for its career link and photo credit. Use the result slider to review turns. The room leaderboard counts boards.

The updated [verification report](audit/footy-tictactoe-final-qa.md) supersedes the initial Game 04 audits. See [historical corrections](audit/footy-tictactoe-dataset-v2.md) and [individual photo credits and refresh instructions](audit/footy-tictactoe-images.md). Non-commercial use only for the combined game data. Flag icons by Panayiotis Lipiridis and contributors, MIT, see public/flags/LICENSE. Keep the licence and credits with the assets.

### Game 04 difficulty and photos

Casual favours familiar connections. Standard usually gives you about two easy, five medium and two harder squares. Expert favours less obvious links. All three preserve distinct answers. The first 1,363 local photos work without Wikimedia connectivity. Other players use credited remote thumbnails or a silhouette.

After rebuilding the career extract, run `python scripts/grid-evidence.py PATH_TO_CSV_FOLDER` before testing. Ship data/grid-photos with the app and retain the individual licences in data/player-images.json. See [calibration](audit/ttt-difficulty-calibration.md), [photo updates and attribution](audit/ttt-image-coverage.md) and [release QA](audit/ttt-final-qa.md).

## Reverse Auction v1.4 ratings review

Version 3 remains frozen for saved auctions. Existing rooms use their saved versions. See the [methodology, limitations and reproduction commands](audit/v14/ratings-methodology.md), [20 position reviews](audit/v14/ratings-position-review.md) and [anomaly register](audit/v14/ratings-anomalies.md). Run `npm run ratings:check` for offline verification. Python is only needed for the rating tools.

## Phase 3 integration

See the [release evidence](audit/phase3/FINAL_REPORT.md), [portrait credits and validation](audit/phase3/portrait-licensing.md) and [migration checklist](audit/phase3/deployment-checklist.md). Ship the portrait pack, manifest and routes together. Photo credits are available at /photo-credits. Use `python3 scripts/ratings/phase3.py` for the independent cross-check and `python3 scripts/phase3-photos.py` with Pillow for offline image checks.

The free blueprint has no durable volume. For a provisioned single-writer disk, set DATA_DIR to its absolute path and REQUIRE_ROOM_VOLUME=1 after installing the .rumble-volume marker on the disk. Never place room data under public. Read the [recovery instructions](audit/phase3/persistence-recovery.md) before a cutover.

## Reverse Auction · Phase 4

New rooms use the offline **v4** provider with 479 Current and 209 All-Time profiles. Existing auctions retain their original provider. Ship every versioned registry and the matching portrait routes and local assets. A newer snapshot version stops recovery to protect the original file. Drain rooms and back up the private data directory before switching releases.

See the [release review](audit/phase4/FINAL_REPORT.md), [player coverage](audit/phase4/player-coverage-before-after.md), [role rankings](audit/phase4/ratings-position-review.md) and [source limitations](audit/phase4/source-comparison.md). The [offline reproduction guide](audit/phase4/ratings-methodology.md) covers the Python checks. Normal startup needs only Node and the committed assets.
