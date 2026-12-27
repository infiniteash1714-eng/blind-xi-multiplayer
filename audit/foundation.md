# Footy Rumble engineering foundation · 27 December 2026

## Source and scope

The branch began at main 3e408974950f9e6ef1b7abd0ae7d16b5527fe533 and fast-forwarded to the tested descendant 3335f023fd987184cf945387c4e151db5abb08cf (PR #10). The [onboarding review](reverse-auction-v12.md) documents that work. The source and target have a common history. Do not independently squash both PRs into main. The two open heads at the initial check were #6 and #10. No separate v2.2 stability head was present. The existing v2.1 controls and later game-specific recovery checks remain in use.

Keep #6 at f4110919faffb691735f7506530c429c270dc884 isolated. Its seeded fixture engine, report generation and cup state are independent of original scoring, but the proposed source pool expands 212 to 1,062 identities. Of 850 additions, 417 have under 450 minutes. Position mappings need review against the snapshot and unresolved aliases. Its calibration reports 28.23% draws against 24.47% in a 380-match non-neutral league reference. This alone does not prove an error. Before integration, validate neutral and matched-strength cohorts on independent data, review derived grades and low-minute eligibility, separate opt-in state, port snapshot and clock handling, benchmark report storage, and repeat restart and browser journeys against all five games. No simulator files or new player records entered this branch.

## Finding dispositions

|Finding|Diagnosis and treatment|Verification|
|---|---|---|
|FR-01|Synchronous writes could throw through the event loop. On runtime failure, reject success, stop transitions, signal clients and return 503 until repair and restart.|Deliberately obstructed temporary path, compared prior snapshot and attempted another mutation.|
|FR-02|The free service in render.yaml has ephemeral storage. Recovery requires the previous files to survive. README covers disk, one writer, protected backups and rejected records.|Configuration review only. No Render changes.|
|FR-03|A 40 ms grid flush used to lag success. Queue publishes until same-turn atomic replacement and drain on shutdown.|Immediately read board ID after start ACK. Live grid recovery tests exercise restart, pause and rotation.|
|FR-04|Structural checks missed invalid comparisons and clue progress. Validate identities, phases, answers, values and score bounds. Quarantine individual bad rooms. Unreadable root JSON still refuses startup.|Round-trip legacy snapshots beside corrupted rooms and preserve evidence privately.|
|FR-05|Repeated ready/settings values and separate per-peer writes produced avoidable work. Skip unchanged toggles. Batch create, join, presence and game publishes and broadcast once per queued room.|Compare count of instrumented snapshots and claim latency below.|
|FR-06|Only board and auction replays had identifiers. Bind XI, quiz and comparison replay to a persisted generation. Assign one on restore for old matches.|Reject an earlier result and replay with the correct generation.|
|FR-07|A kick could leave an unfinished comparison without a valid result projection. Preserve the remaining manager's score and label the unplayed comparison cancelled. Guard a cleared room before advancing.|Three managers, one eliminated, kick during next decision, validate restore, hits and rematch.|
|FR-08|Controls disabled the previous DOM before replacing it. Apply disabled state after each render. Server still rejects actions while paused.|Two browser sessions, pause and resume across the hub games.|
|FR-09|Even reading a storage property can throw. Access through guarded methods. A denied browser keeps the in-memory session until reload.|Guest with both storage getters throwing plays three games.|
|FR-10|Already addressed in #10. Retain auction-specific auto-resume countdown and claim lock.|Three-manager Playwright journey and countdown checks.|
|FR-11|CI previously focused on auction. Include hub, comparisons, quiz, grid and auction interactions, independent contexts, viewport captures and smoke simulation.|See workflow artifacts and tests below.|

Full-board example in the supplied image, numbered from 1 at the top left, gives O squares 1, 3, 4, 5 and 8. No line wins. O wins 5–4 by majority. A valid line takes precedence. A wrong answer, reused player or timeout passes the turn. Twelve consecutive misses resolve by count and ties draw. A disconnected seat has no automatic forfeit. Board wins contribute to a series and a drawn board gives neither side a win. Finished snapshots check ownership, terminal state, matching claim events when available and the winning line. The test uses the same ownership pattern with legal players on a seeded board.

## Evidence and limits

Run npm ci, npm test, node scripts/grid-sim.js and VERIFY_DRAW=1 node scripts/auction-sim.js 100000. The [grid run](foundation-grid.json) includes 100,000 generated matches. The auction run reproduced [the previous JSON](auction-v12.json) byte for byte, including 400,000 legal squads and 3.2 million signings. No balancing or data changes. npm audit --omit=dev reported zero known production dependency vulnerabilities at review time. This cannot establish absence of defects.

Use python scripts/hub-browser.py and python scripts/grid-browser.py chromium with Playwright. The quiz harness reads the selected name from its disposable server snapshot to compress a five-round journey. No private answer endpoint exists. The auction workflow runs the three-manager test in Chromium, Firefox and WebKit with a separate practice smoke. Set CAPTURES for hub screenshots. Layout probes use 320, 375, 390, 768 and 1440 CSS pixels. Touch emulation does not establish physical phone behavior.

## Comparable load runs

Use the unmodified scripts/auction-load.js at the main SHA and scripts/claim-benchmark.js here. The latter adds the required pregame handshake and adjusts the third opening-time sample for the three-second countdown. Both start from default rules, six-seat rooms with a smaller last room as needed, same client burst after all offers open, then verify one purchase, room isolation and host reconnect. Timings include client scheduling. Persistence counts cover the whole instrumented run including setup. Each point is one local trial.

|Sockets|Main ACK P95 ms|Phase 1 ACK P95 ms|Main broadcast P95 ms|Phase 1 broadcast P95 ms|Snapshot count before → after|
|---|---:|---:|---:|---:|---:|
|100|245|60|271|72|257 → 69|
|250|132|319|144|421|636 → 54|
|400|572|207|590|253|1013 → 55|

The lower write count is repeatable by design for a same-turn burst. The 250-client regression and remaining synchronous serialization cost argue against extrapolating a latency guarantee. The earlier 957 ms observation used the longer Quick 5 journey with onboarding, speed changes and pauses. Compare that separately using node scripts/auction-load.js. No price or received-order logic changed. Measure repeated isolated bursts and persistence separately before a capacity decision.

## Full multiplayer journey

[Measured counters](foundation-load.json) include CPU, persistence and loop delay. The first two sections store P95 and P99 triplets for ACK, broadcast and opening drift. The full journey uses P50 / P95 / P99 in milliseconds. Each host reconnects and each room completes a Quick 5 match and enters rematch review.

|Clients|ACK|Broadcast|Resume|Persistence|Loop|Peak MiB|
|---|---|---|---|---|---|---|
|100|18 / 35 / 36|27 / 41 / 42|117 / 162 / 162|5.2 / 34.0 / 89.0|10.5 / 29.4 / 79.2|256|
|250|80 / 106 / 106|138 / 165 / 167|206 / 305 / 317|10.3 / 64.0 / 200.3|10.6 / 48.4 / 187.8|288|
|400|44 / 118 / 128|90 / 133 / 135|527 / 835 / 857|12.5 / 44.2 / 105.5|10.4 / 45.5 / 100.6|335|

All 126 hosts reconnected. No socket errors or leaks were reported. Claims, final squads, timer agreement, scheduled pacing and rematch reset assertions passed. Parts of the first two tiers shared CPU with other tests. A single timing sample cannot establish capacity.

The serial Node suite passed 48/48. Browser QA caught two presentation bugs. The final grid headline accessed series state too early and the pause timer could write into an absent element during redraw. Both have regression checks in the grid journey. These are automated checks, without real handset or Render traffic measurements.
