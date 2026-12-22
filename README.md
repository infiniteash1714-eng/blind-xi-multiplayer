# v2.0 — Footy Rumble Hub

Private football rooms for 2–6 managers on Node.js 20+. Run `npm ci`, then `npm start` and visit http://localhost:3000. Run `npm test` for game and live Socket.IO regression tests. Only Express and Socket.IO are runtime dependencies.

Create a room, share the six-character code or invitation link and select a game. Hosts can change lobby settings, kick a manager or end the room. Kicking below two managers returns play to the lobby. Use Back to hub after results to keep the room and switch games.

## Games

* **Mystery XI** uses eleven shuffled positions including two centre backs. Each new pair of rounds shuffles the managers then reverses their order. Pick one of six anonymous cards per position. The host advances after all picks. Each turn lasts 20, 30, 45, 60, 90 or 120 seconds and an expired turn gets a random available card. Compare totals or per 90. Bars compare the six cards. Scores retain 80 points for minute-adjusted rating, 15 for positional fit and 5 for capped defensive, progression and attacking balance. See scoreTeam in server.js for the exact calculation.
* **Higher / Lower** gives everyone the same prompt. Use 1/2, arrow keys or tap a player. Choose 8/12/15/20 seconds, 1–3 lives, a league or all five, and all stats, attack, passing, defence/possession or goalkeepers. Counts can switch to per 90, rounded to two decimals before comparison. Percentages and distances stay in their original units. Later rounds sample more choices to favour smaller relative differences. Wrong and expired picks cost a life. A 4.5-second reveal shows values and the share of eligible Big Five peers at or above each value. Eliminated managers spectate. Simultaneous final eliminations draw.
* **Who Am I?** offers 5/8/10 rounds with 6/8/10 seconds per clue. Guess once per tier using full names, ignoring accents and case. Nation, league, age and position, standout stats and club unlock in order. Correct guesses earn 500/400/300/200/100 plus up to 50 based on remaining clue time. Reveal lasts five seconds. Accuracy is solves divided by submitted guesses. Fastest solve measures time from round start. Tied scores share rank.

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

Keep public/index.html, public/client.js and public/style.css together. render.yaml runs npm install and npm start with /health. Use one server instance. Rooms are stored in DATA_DIR/rooms.json (default data/rooms.json). Keep this file private outside public/. A persistent volume is required for reliable recovery across redeploys. The browser retains blindxi.session for the most recent room. Refresh on the same browser to resume. Timers continue during disconnections. An expired window advances on the next server tick.

## Pre-production audit

See [audit notes and reproduction commands](audit/README.md). Higher / Lower now draws from one to five candidates, increasing every two rounds. Immediate player and metric repeats are avoided when possible. Results lock before a host can remove the winner. Managers eliminated on the same round share rank. The final survivors all losing their last life together is a draw. Kicks are administrative removals and do not cost the remaining managers a life.

The speed bonus remains 0–50 on every clue, including the club. The importer treats out-of-range percentages and unknown playing time as missing. Render Free has ephemeral storage and cannot guarantee room recovery after a restart.
