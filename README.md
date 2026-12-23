# v2.2 — Footy Rumble Hub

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

The offline importer validates headers and identifiers and replaces data/players.json atomically. Its fields and rows arrays store columns once. Percentile vectors follow metrics.js key order. players.js expands them to named fields and exposes players, getEligiblePlayers, getAvailableStatKeys and getTopStandoutStat as non-enumerable properties alongside expanded pools built from draft.js and data/positions.json. Percentiles use tied midranks among eligible same-source league peers with that metric, separating keepers from outfield players. Small draft samples can be sparse.

## Render and reconnects

Serve the entire public directory including match.js and match.css. render.yaml runs npm install and npm start with /health. Use one server instance. Rooms are stored in DATA_DIR/rooms.json (default data/rooms.json). Keep this file private outside public/. A persistent volume is required for reliable recovery across redeploys. Each tab retains its own matching session. Local storage remembers the last room as a fallback. Two tabs sharing a manager compete for the same single action. Refresh on the same browser to resume. Timers continue during disconnections. An expired window advances on the next server tick.

## Pre-production audit

See [audit notes and reproduction commands](audit/README.md). Higher / Lower now draws from one to five candidates, increasing every two rounds. Immediate player and metric repeats are avoided when possible. Results lock before a host can remove the winner. Managers eliminated on the same round share rank. The final survivors all losing their last life together is a draw. Kicks are administrative removals and do not cost the remaining managers a life.

Club solves always earn exactly 100. The importer treats out-of-range percentages and unknown playing time as missing. Render Free has ephemeral storage and cannot guarantee room recovery after a restart.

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

The JSON adapter in storage.js saves a private temporary file then renames it over the snapshot before acknowledging mutations. One process owns the store. A complete temporary snapshot is recoverable when the main file is absent. A corrupt main file stops startup. Preserve both files privately, restore a verified backup and restart. Never put room snapshots in source control or expose them under public. The current adapter uses synchronous full snapshots. It is intended for small private rooms. There is no managed database provisioned.

For durable hosting, first mount persistent storage at DATA_DIR or replace the adapter with a PostgreSQL repository. For PostgreSQL, drain games and back up the JSON privately. Use one row per code with a version, JSONB state and expiry timestamp. Import and validate each room, protect bearer secrets at rest, and make event handlers await transactions before acknowledgement. Serialize writes per room and use version checks. Rehearse restart, pause recovery, expiry and rollback on an isolated instance. Keep a single clock owner until distributed locking and broadcast routing have been tested. Switch only during a maintenance window. Retain the backup for rollback.

See [v2.1 verification](audit/v2.1.md) for commands, environment and limitations. Earlier reports describe their original release rules.

## v2.2 • From draft to matchday

Finish all eleven positions and advance to draft results. The original XI result stands. The host can return to the hub, replay or choose **Simulate Our Teams**. Two managers can play a friendly or a knockout final. Three to six can play a seeded, shuffled knockout or a single round robin. Seeds randomize placement independently of draft scores. Byes go to the first shuffled entries. League rules are 3/1/0, points then goal difference, goals scored, head-to-head mini-table points and the initial random order. No bench, transfers, home advantage or manual tactics during a fixture.

Live takes approximately four minutes per regulation match, Fast about a minute and Instant resolves the remaining schedule. Hosts can change pace mid-match. Extra time and penalties add time. Open a completed fixture to review the timeline, or select View Draft Results at any point. Finish a running tournament with Instant before replaying or changing games. Room closure and new games discard the current match reports. Room storage is private and ephemeral on the current hosting plan.

The source draft records retain their ratings. Additional cards show statistical estimates from a separate October 2025 sample. Comparison across periods is imperfect. Rebuild the position mapping **after** importing a changed player snapshot using python scripts/positions.py /path/to/players.csv and the position source in the audit. Do not commit raw downloads. No external data service is required at runtime.

- [Dataset and sampling](audit/v2.2-dataset.md)
- [Match model](audit/v2.2-simulation-model.md)
- [Commentary](audit/v2.2-commentary.md)
- [Calibration](audit/v2.2-calibration.md)
- [QA and reproduction](audit/v2.2-final-qa.md)
