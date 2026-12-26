# v1.1 • release candidate • 26 December 2026

Development only. PR #9 started from 05b5c7edf8236d83685c025fd61790601ef2d266. Production main was 12f6f665ad7cd970d774fe228226c3eac567c51f. PR #8 was open at feefca33bd7d2b16d2981821270a6dacf254dd0b. Apply #8 first, refresh #9 against the merged base and rerun checks before considering #9. Neither PR was merged. Render and production storage were untouched.

## Evidence

* The v1 baseline passed 30/30 serially. Parallel runs exposed timing sensitivity in socket tests. The v1 100k rerun matched the checked-in result. [Release model and comparisons](reverse-auction-economy.md) cover 100,000 new auctions with 400,000 complete squads, plus alternate pricing and all-pass trials.
* The Game 5 branch passed 33/33. An isolated checkout applied the Game 5 diff from the common base onto #8 and passed 37/37. All five games are covered. The shared recovery listener waits for the actual state, and tests wait for server exit before removing storage. Parallel browser and test workloads on this host sometimes exceeded the grid search rate window or skipped short display states. Run these workloads separately.
* The first CI push omitted server changes. The next run exposed a temporary-directory cleanup race. Both were corrected. [Passing code check](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/actions/runs/51924932423) covers npm ci, syntax, dataset, serial tests, 960 auctions and Chromium practice. See the PR checks for the latest commit. The full job is opt-in via workflow dispatch once the workflow is available on the default branch. The release simulation here ran locally.
* [Data register](reverse-auction-data.md) and [browser review](reverse-auction-ui.md) describe partial evidence, editorial ratings, fixture labels and hardware limits. See [rules](reverse-auction-gameplay.md) for the exact completion policy.
* Live tests cover spectator restrictions, malformed and forged fields, clock pause, stale nonces, SIGKILL after an accepted purchase, restart during a live lot and two tabs repeating a tagged claim. Tagged requests bind the authenticated seat, match, lot, rules version and nonce. The first valid submission mutates the board once. A duplicate while that receipt is current gets the same sale. Older lots cannot update the current UI. Legacy clients still require a valid nonce. A timeout requests a fresh authoritative projection. Push CI exercises a complete Chromium practice game. The outbid test holds the losing submission until the actual competing sale arrives, then releases it and synchronizes before continuing. The introduction now omits the player even in the raw projection.

## Local load

Run `node scripts/auction-load.js` for [raw measurements](auction-v11-load.json). A separate server process opens concurrent rooms, races all seats on one live lot, checks the single owner and board, then reconnects every host. Times start at the common burst, include client scheduling and are in milliseconds. CPU combines user and system time between server snapshots. Persistence covers synchronous storage samples, including setup.

|Sockets|Rooms and successful resumes|Ack P95 / P99|Broadcast P95 / P99|Peak MiB|CPU ms|Write P95 ms|
|---:|---:|---:|---:|---:|---:|---:|
|100|17|199 / 232|241 / 241|135|621|8.7|
|250|42|426 / 440|436 / 440|156|906|18.4|
|400|67|262 / 280|286 / 289|166|1100|20.1|

No cross-room leaks or ownership inconsistencies recorded. Shared projections avoid rebuilding auction state per viewer. Writes coalesce within an event-loop turn before successful claim acknowledgements. Synchronous persistence still blocks other rooms and reached 144 ms for one write at 400. The 250 run was slower than 400, so a single burst cannot establish a capacity guarantee or isolate CPU scheduling, serialization and disk delay. The earlier ~300 ms tail risk remains. Test sustained multi-lot traffic under real network conditions before a public event.

Use one Node process, one writable persistent Render disk mounted at DATA_DIR, and a backup before changing stored versions. Ephemeral storage cannot preserve rooms across replacement. Horizontal scaling needs shared authoritative state and ordered mutations. No production restart, WAN, physical-phone or human balance validation was performed. Review Current star incentives and repeat keepers in private play.

---

## Archived v1 report (05b5c7e)

The following figures and rules describe the previous build only.

# Game 5 • development review

Base main 12f6f665ad7cd970d774fe228226c3eac567c51f. Target feat/reverse-auction-game5. No package or deployment configuration changes. No merge or Render deployment.

## Execution record

| Command or check | Result |
|---|---|
| npm ci, npm test on verified base | 25 passed, 0 failed |
| npm test on candidate | 30 passed, 0 failed |
| Candidate patch applied in isolated PR #8 checkout, npm test | 34 passed, 0 failed |
| node scripts/auction-sim.js 100000 | 100,000 completed, 400,000 squads, 3,200,000 signings |
| node scripts/auction-load.js | Four runs across 6, 100, 250 and 400 localhost connections |
| python scripts/auction-browser.py webkit firefox chromium | WebKit 26.5, Firefox 153 and Chromium 158 passed their scripted journeys |
| git diff --cached --check | Clean |

The initial working copy had a stale local main. Discarded its 13-test baseline, fast-forwarded the development branch to the verified remote SHA, adapted the game factory to the extra arguments used by Tic-Tac-Toe and repeated the checks. Existing suites cover Mystery XI, Higher / Lower, Who Am I and Tic-Tac-Toe, including transitions through the hub. No existing tests were modified. The new tests cover all-pass games across every configuration, 1,000 six-manager ordered races with rotating first claimant, affordability, malformed and replayed requests, spectator restrictions, pauses, live multi-submit and restart after an acknowledged sale.

[Data and coverage](reverse-auction-data.md) · [Rules](reverse-auction-gameplay.md) · [Economy](reverse-auction-economy.md) · [UI](reverse-auction-ui.md) · [Simulation output](auction-simulation.json)

## Load measurements

Local WebSocket clients in a separate process, up to six managers per room. One synchronized opening-lot burst per size. Each client reports acknowledgement and sale receipt from the common send start. The opening measurement is time to first playable broadcast above the intended 2,500 ms intro, including start requests, polling and scheduling. Server CPU is user plus system time between the pre-start and post-burst samples. Peak resident memory is per server child through that sample. The timed burst ends before reconnect. One host per room reconnects. The live restart test separately verifies cash continuity.

| Connections | Rooms | P95 ack ms | P95 broadcast ms | P95 opening excess ms | Peak MiB | CPU ms | Resumed |
|---|---:|---:|---:|---:|---:|---:|---:|
|6|1|13|11|22|108|55|1/1|
|100|17|55|57|125|134|337|17/17|
|250|42|96|107|129|155|338|42/42|
|400|67|98|117|135|163|396|67/67|

The [last isolated run](auction-load-isolated.json) measured 343–1,086 ms startup to listening. [Initial](auction-load.json), [shared workload](auction-load-shared.json) and [repeat](auction-load-repeat.json) runs show substantial variance. At 400 connections the four P95 acknowledgement measurements were 137, 203, 300 and 98 ms. All groups had one accepted claim, matching ownership and one purchase. Zero recorded connection errors and zero cross-room state mismatches. These are local burst tests. They cannot predict internet fairness, sustained full-season load, real device responsiveness, Render cold starts or durable storage behaviour.

## Findings and decision

- Batched same-turn persistence reduced repeated full-file writes. A single process still rewrites the room snapshot. Large saved histories and loaded hosts can add jitter.
- The first browser review found low contrast on WebKit select controls. Applied a dark scheme and checked fresh screenshots. Keyboard claiming, mobile visibility, rejoin, result and rematch were exercised. Three display states used explicit fixtures.
- Current is a 2025/26 snapshot with 53 limited-confidence entries. Historical peak grades are editorial, with uneven evidence for exact peak windows. Many players use initials. This is visible in the captures.
- Star-focused bots lead overall, especially in All-Time. Six-manager Normal Full XI averages about seven virtual minutes. Verify price tension, two-manager single-offer groups and repeated historical players with human participants.
- Recommend development review and private playtesting. Hold production release until the historical grades, photo coverage, latency experience and persistent volume have been reviewed.

PR #8 was open during verification. The candidate patch applied cleanly on feefca33bd7d2b16d2981821270a6dacf254dd0b. Safest order is to review #8 first, then update the auction branch against the resulting main and repeat the combined test suite and browser checks. Neither merge was performed.
