# Game 5 v1.2 review · 27 December 2026

Based on main at 3e408974950f9e6ef1b7abd0ae7d16b5527fe533. Both earlier game PRs were merged. The [269 Current and 209 peak profiles](reverse-auction-data.md), role rules, scoring, claim priority, price parameters and other four game engines are unchanged.

## Readiness and launch

Start previously went straight from the lobby into the game. Game 5 now stores a separate briefing in the lobby. No live inventory or price clock exists during review. Each connected human advances through six steps using their own authenticated seat. Practice AI counts automatically. Spectators can read the dashboard and cannot confirm. Every human including the host must confirm and be online. The host explicitly launches a three-second server countdown. The existing room tick checks eligibility again before opening the first offer. Clients interpolate the deadline for display.

The server resets progress for rule changes or removals and locks the roster during review. Last-tab disconnect or server reload cancels a pending launch and invalidates the countdown identity. Reconnecting managers can resume reading or retain a prior confirmation. A replacement host has to launch again. Play Again clears the old match and requires fresh confirmations on a shorter reminder with access to the full instructions. The server enforces step order and confirmation. It cannot measure comprehension.

## Live play

- The first preset inherited button emphasis independently of the selected rules. Client selection now matches server settings and exposes pressed state. Partial matches show Custom settings. A narrow layout stacks the cards.
- Each position still has a group of offers. The seeded scheduler separates the two CB groups in Full XI. See the [two 100,000-auction runs and distributions](auction-v12-balance.md).
- Host actions require a valid session, host identity, match, lot nonce and current control revision. A queued drop of 3.5–10.5 seconds applies at the next opening. It never reprices the current lot. Pausing freezes the clock and prevents purchases and expiry. Two pauses per match with automatic resume after 30 seconds. The replay includes control actions.
- A brief reveal could obscure a simultaneous fallback. Receipts derive from committed purchases and display the actual owner, price, role and reason. Penalties fill unclaimed slots at group close. With penalties off, completion waits until the end. Session storage plus memory suppress repeated receipts on reconnect within the same tab. A different browser can show prior receipts once. Receipts cannot grant players.
- Auctions coalesce same-turn persistence and room updates, including presence changes. Successful purchase acknowledgements still follow persistence. Preserve single-process ownership and durable storage.

## Tests and visual QA

Run npm ci and npm test. The baseline passed 37 tests and the candidate passed 42. Tests cover shared room behavior, the other games, reconnect, stale events, host transfer, restart, race and award checks. One restart assertion missed the live lot under simultaneous heavy workloads. Serial reruns passed without relaxing the assertion.

The Reverse Auction workflow runs syntax, dataset, serial tests, a 960-game smoke and Playwright. See the onboarding-captures artifact on the corresponding Actions run. The [three-seat journey](../scripts/auction-onboarding.py) covers preset and custom states, rules, restored ready state, countdown, host controls, disabled claims during pause, changed next lot, two winners and a single award to West, final squads and rematch. The suite uses 1440×900 and touch viewports 375×667, 390×844 and 430×932. Screenshot inspection caught wrapping in the preset descriptions. The corrected Chromium captures show three columns on desktop and stacked cards at 375. The suite checks button width and claim reachability. Physical iOS and Android devices were unavailable.

[Cross-engine run](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/actions/runs/52125978766) passed Chromium, Firefox and WebKit before the last preset layout fix and two additional tests. A separate local Firefox run timed out locating the visible pause button while Chromium was also capturing presets. The final PR check reruns all three engines. The initial CI harness used string evaluation blocked by CSP. The replacement polls live state without weakening CSP.

## Local multiplayer evidence

Run node scripts/auction-load.js 100 250 400 with disposable local storage. [Measurements](auction-v12-load.json) combine separate successful runs. Each tier uses one server child, parallel sockets and room creation in batches of up to six rooms. All rooms then review, launch, pause, schedule four seconds, resume, race a common burst, reconnect their host, finish Quick 5 and enter rematch review. Times in ms, ordered P50 / P95 / P99. ACK includes losing requests. Broadcast measures first sold state from burst start. Resume measures host socket reconnect through session acknowledgement.

|Sockets / rooms|ACK|Broadcast|Resume|Loop delay|Persistence|Peak MiB|
|---|---|---|---|---|---|---:|
|100 / 17|58 / 233 / 234|205 / 252 / 252|580 / 671 / 671|10.5 / 32.5 / 92.1|7.1 / 30.2 / 56.9|257|
|250 / 42|111 / 118 / 121|123 / 150 / 151|160 / 201 / 210|11.8 / 131.1 / 373.3|8.8 / 98.0 / 214.3|293|
|400 / 67|799 / 957 / 959|973 / 1048 / 1051|754 / 1307 / 1394|10.7 / 75.2 / 191.6|11.7 / 48.3 / 118.8|323|

126/126 hosts resumed. No connect errors, cross-room payloads, duplicate signings, mismatched final boards or tested deadline/speed disagreements in completed runs. The initial 250 run hit a 20-second timeout under contention before batching and ramp changes. Each tier is one observation. Room creation and background contention vary. CPU counters in the JSON are cumulative microseconds.

[Earlier benchmark](auction-v11-load.json) P95 ACK / broadcast / resume was 199 / 241 / 94, 426 / 436 / 296 and 262 / 286 / 234 respectively. The new test adds the entire onboarding and control flow and uses a common burst clock. This comparison cannot isolate code cost. At 400 clients the P95 ACK exceeded the entire 900 ms floor window. A claim can already have succeeded before its acknowledgement arrives. Avoid making a Render capacity promise.

## Maintenance outlook

Keep the briefing isolated to Game 5 until a second game needs it. Keep serialized fixtures from prior versions and retain scheduler identifiers for old replay interpretation. If another position gains multiple slots, replace the two-CB fallback with a general constrained scheduler. Track event-loop delay, serialization and fan-out independently. Repeat paired tests on equivalent hardware before high-concurrency rollout. Never add a second process without shared authoritative ordering. Check physical device focus, safe areas and pause interaction before general release.
