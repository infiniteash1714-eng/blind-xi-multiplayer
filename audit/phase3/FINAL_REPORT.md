# FOOTY RUMBLE · Phase 3 release review

**Conditional pass for review. Hold production cutover.** Local regression, deterministic simulation and browser checks succeeded. Durable storage needs an operator decision. Remote grid photo availability and the accuracy of all underlying historical sources cannot be certified. No deployment, production data operation, paid infrastructure or production merge was performed.

## Integration record

[PR #15](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/pull/15) targets main from feat/footy-rumble-phase3-final-integration. The base at verification was bbb2ab7b5097aff0183aa6da6dcc54ee8b3a6613 (Phase 2, #13), including fea3e9f7853b507b44307fae5a8c83266e52e6a0 (Phase 1, #11).

|Work|Commits incorporated|
|---|---|
|#12 · audit and auction scheduling|dd71f30fc6e585a5ae0293c1d7d772ba1d2611b6 and 9e7110e8956c612b2527b7aaadfc7d913094c25b|
|#14 · frozen evidence and rating v3|2bf316273c9931b7627077e782109e2b02a5ced2 and a4bb352da2d04edaf3163521e02804031d0cf13a|
|Clean integration, also the resume point|17488e807b199f72123dd419281b329b0aeb57a5|
|Independent validation|6ed089f5904fcd36dbf13d00248101192404926b|
|Snapshot durability and socket controls|bccde4d783099812400a3d00ffecff96adc09bcc|
|Portrait system|25e4639e79b808fe3d30baf0a03615bd948fbf23|
|Interface and quiz history|7a380f20c2d37bf8bd191d9b3c05ce9c62b3205b|
|Responsive checks and gameplay regressions|d100ee665952f12ec417a597e318bdec358629da|
|Local load and simulation checkpoint|f32b38579cc7f6fce243af812f385cdb35c52177|
|Paired traces and evidence|614c05d5f1f096fb94a0a3c65bb7d3ec9b56448f and c7144973959ed8f633e17367a8bd3c6f9540b780|
|Grid code correction|79997c035dcef96a4d7526e72be2d94ae915e25e|

The integration kept both parents. The verified #14 head contains #12. Git merged with the redesigned auction UI without a file-level conflict. At inspection #12 targeted the Phase 1 branch and #14 targeted #12. Both were open. Their heads are ancestors here. Leave them open until #15 is accepted, then close as superseded if no new commits appeared. Avoid separate production merges. [Integration CI passed](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/actions/runs/52196947323). [Checkpoint CI passed](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/actions/runs/52267591986) and [latest PR checks](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/pull/15/checks) are distinct. Use the head SHA and check run on the PR for the final publication status. No release workflow was dispatched.

## Implemented and verified

### Rating v3

All 269 Current and 209 All-Time records across 20 groups have [individual dispositions](ratings-independent-validation.csv). Offline parity passed, including perturbation of inherited ratings. The independent pass recomputed the aggregation, evidence weights, uncertainty and tiers from the published component tables and model constants. It checked identities, dates, roles, sample sizes, versioned registry values and source keys. [Source checks](source-check.log) matched 316 cached digests, 269 contemporary records and 209 biography revisions. The raw archive is outside Git. [No changes](ratings-changes.csv) were justified. No new individual overrides or score changes. New auctions use v3. Tests cover v2 replay results, legacy recovery, v3 offers and acquisitions, final rankings and rematches.

|Group|Eligible comparison n|Old r|v3 r|v3 without form|
|---|---:|---:|---:|---:|
|LB|18|.788|.602|.631|
|AM|20|.529|.408|.386|
|ST|33|.807|.801|.805|

Removing recent form improves the LB comparator slightly and worsens AM. The ST difference is small relative to leave-one-out variation. The provider shares events with the model. See [sensitivity analysis](ratings-calibration-review.md), [all groups](ratings-validation.json), [calculation log](calibration.log) and [source conflicts](ratings-source-discrepancies.md). All 17 Current and 22 historical limited classifications remain. The 13 club-spell estimates, nine unmatched honour windows, FPL snapshot gap, role uncertainties, and divergent Mendes and Chiesa records are explicitly retained. The Paz check binds Como, 2004-09-08 and TM 948294.

### Local simulation and fairness

Each workload ran twice with the same seeds. The raw repeats matched byte for byte. Counts below describe **one** run of each, avoiding duplicate observations. Both the auction summary and player CSV matched the v1.4 baseline exactly. See [hashes and tiers](repeatability.json), [configuration cells](auction-cells.csv), [profile counts](simulation.csv), [summary](simulation.json) and [progress](auction-run.log).

|Per 100,000 auctions combined|Current|All-Time|
|---|---:|---:|
|Completed / attempted|50,000 / 50,000|50,000 / 50,000|
|Complete squads|200,000|200,000|
|Acquisitions|1,600,000|1,600,000|
|Profiles shown live|264 / 269|205 / 209|
|Reached including reserve awards|269 / 269|209 / 209|
|Rematch overlap|6.17%|11.01%|
|Top scheduled player repeats|8.45%|12.20%|
|Adjacent repeated slot|0|0|
|Budget used|89.55%|89.32%|
|Mean acquired value after fit|84.94|93.41|
|Mean team score|83.50|92.15|

Seed 72519 covers all 960 cells with 104 or 105 games each, including 2–6 seats, both eras, formats, styles, penalties, four budgets and three paces. No failed games, invalid accepted claims, duplicate ownership, illegal picks, shortages or negative balances. Each era has 49,520 rematch comparisons. The overlap denominator is current unique displayed or acquired identities across paired games. Nine players appeared exclusively as reserves in this sample. The scheduler keeps enough affordable substitutes and weights live offers by adjusted rating and freshness. Exposure is intentionally unequal. No player-specific guarantees or scheduling changes. These results test mechanics only.

[Grid simulation](grid.json) used seed 237701. 100,000 boards completed over 1,115,952 turns with 90,309 lines, 9,290 full-board decisions and 401 draws after 12 misses. 104,932 timeout events. First movers won 56,010, second movers 43,589. This strategy mix exhibits first-move advantage. Rematch tests check changed boards and alternating starters when the pair stays together. The full-board majority rule remains unchanged.

### Regression, security and operations

[62/62 Node tests passed](npm-test.log), with zero failures or skips. The log combines unit and live socket cases in one runner. All tracked JavaScript passed node --check. [npm audit](npm-audit.json) reported zero known findings for the lockfile at inspection. The six new tests cover volume checks, interrupted sync, restart and failed acknowledgements, reveal-only recap, portrait hashes and rating dispositions. The first restart harness exposed a misleading port-zero startup message. The server now logs the actual bound port. Existing tests cover authorization, malformed actions, race winners, stale turns, pause, host succession, reconnect, rematch, room expiration and sealed projections.

The server limits inbound packets to 32 KiB and bounds events per socket. Existing identity, seat and host checks remain authoritative. The portrait catalogue is static and contains no association with hidden cards or upcoming answers. Quiz recaps enter state only at reveal and restored entries are checked against the used identities. Acknowledged rooms survived SIGKILL and SIGTERM with isolated storage. Failed sync preserved the previous snapshot. An obstructed temporary path caused a rejected mutation and HTTP 503. Recovery isolates malformed rooms, refuses a corrupt primary and handles complete interrupted temporary snapshots.

[Load data](load.json) records p50/p95/p99 in that order. Same-machine WebSocket clients drove Rapid auctions, simultaneous claims, host controls, disconnect/resume, complete squads and rematch briefing. The instrumented storage path includes file and Linux directory sync. Latencies below are milliseconds. The burst clock starts before dispatch to all peers. Resume measures one host per room. Peak RSS is process peak KiB divided by 1024.

|Connections|Rooms|Claim p95|Sale broadcast p95|Resume p95|Write p95|Event loop p95|Peak MiB|
|---:|---:|---:|---:|---:|---:|---:|---:|
|100|17|22|22|64|6.26|11.44|240.7|
|250|42|86|106|386|10.60|14.91|278.2|
|400|67|43|64|201|14.38|17.47|332.1|

All 126 hosts reconnected. No connection errors or wrong-room broadcasts recorded. The benchmark ran after persistence hardening, before the last media and presentation changes. One sample per concurrency level is insufficient for capacity planning. The higher 250-client latency illustrates variance. Isolation checks do not measure long-term memory retention.

### Clean runtime smoke

An isolated git archive of cb0dca6 booted after npm ci --omit=dev --no-audit --no-fund and npm start, with REQUIRE_ROOM_VOLUME=1 and a marker in a disposable absolute DATA_DIR. The health probe retried during startup and returned 200 with ok true. HTTP GET checks covered the home page, six script, CSS and credit routes, and all 642 distinct credited asset URLs. All 649 returned 200, totalling 4,079,005 bytes. Every /face/ payload matched its truncated SHA-256. The server returned 404 for /data/rooms.json, /rooms.json, /durable/rooms.json, /face/invalid, /data/auctionRatingsV3.json and /audit/phase3/ratings-validation.json. No production assets or storage were modified.

### Portraits and experience

|Auction pool|Before local|Before remote|Before initials|After local|After remote|After initials|
|---|---:|---:|---:|---:|---:|---:|
|Current|62|32|175|256|0|13|
|All-Time|109|6|94|184|0|25|

440/478 auction profiles have local photos. 231 previously missing profile mappings gained photos and 38 external mappings moved local. The 255-entry WebP pack is shared across eras. All 440 profile images decoded in the three browser engines. Chromium also decoded 1,363 original local grid/JPG assets. No confirmed wrong-player mapping or broken local decode was found. No specific pre-existing broken URL was counted as repaired. Failure injection verified that a pending or rejected image leaves the monogram visible. The standalone grid harness initially missed the shared renderer and raised a playerImage reference error. Loading portrait.js before grid.js restored the delay, invalid-origin, repeated-render, credit and fallback checks, including stable 42 × 42 sizing. [All mappings](portrait-coverage.csv), [coverage](portrait-validation.json), [credits and reuse limits](portrait-licensing.md).

[Browser output](browser.log) includes pre-interruption runs and resumed Chromium checks. Chromium 158 exercised the hub, all 11 draft turns per manager, higher/lower survival and five quiz rounds with two browser contexts in the same room. Grid and auction used separate disposable rooms. Firefox 153 and WebKit 26.5 completed grid and three-manager auction journeys. The final small-screen layout checks also ran in Chromium. Auction testing included a read-only spectator, an invalid spectator claim, practice AI, delayed acknowledgements, controls, penalties, results, refresh and rematch. Playwright assertions covered page errors, horizontal overflow, touch interactions, keyboard selection, dialog focus, fallback rendering and reduced-motion contexts.

- [Hub and match screens](screens/hub.jpg) show game previews, manager readiness, anonymous XI cards, comparison states, quiz scoring and round recap.
- [Auction screens](screens/auction.jpg) include the stage, spectator view and results. A conflicting width breakpoint previously pushed the portrait over the tier on a short phone. [375 × 667 after correction](screens/auction-375.jpg). The test compares the two bounding rectangles.
- [Grid and mobile results](screens/grid.jpg) show category labels, portraits, ownership and a winning line. The room code now remains intact at 320 px. Screenshots include credited player photographs under their respective [licences](portrait-licensing.md).

Tested 320 × 640, 360 × 800, 375 × 667, 390 × 844, 430 × 932, 768 × 1024 and 1440 × 900. The hub suite also covered 844 × 390 landscape. Viewport coverage varies by engine and screen.

## Implemented but partially verified

- The 478 dispositions validate the published evidence and computations. They cannot prove every historical position, award, disputed minute or underlying football event. Historical opinion and sparse records remain explicit.
- Grid has 1,534 local mappings, 2,586 external references and 6,168 initials. The shared hub has 470 local names. The external grid catalogue was checked for mapping and metadata, without exhaustive current URL, subject or legal clearance. No blanket zero-error claim for those third-party assets.
- Browser automation is emulation. Physical phones, exhaustive zoom and screen-reader coverage, and a formal WCAG conformance audit remain unverified. The harness checks uncaught page errors and selected resources, not every console or network event. This review does not certify the absence of every vulnerability. Inline handlers remain in the application. Protect snapshots and session tokens.

## External blocker and outstanding release work

The blueprint remains a single free Render instance without a persistent disk. The dashboard was not inspected. A writable ephemeral directory cannot protect rooms across redeploys or spin-downs. Approval, a durable mount, protected backup and restore rehearsal are required before promising room continuity. Read [Render readiness](render-readiness.md), [recovery](persistence-recovery.md) and the [deployment and rollback checklist](deployment-checklist.md). Do not mount over data assets or downgrade a live v3 snapshot. Confirm staging latency and the latest CI run before release. No deployment is authorized by this report.

## Reproduction

Use Node 22 or later, Python 3.10+ with assertions enabled, Pillow for media verification, and Playwright with browser binaries and OS libraries. The following are local commands from the repository root. Use a disposable workspace for generated reports. The optional raw-source check requires the original matching cache.

```sh
npm ci
git ls-files -z '*.js' | xargs -0 -n1 node --check
node scripts/auction-data.js
npm test
npm audit --json
npm run ratings:check
python3 scripts/ratings/phase3.py
python3 scripts/ratings/verify_sources.py ../sources
python3 scripts/phase3-photos.py
node scripts/auction-sim.js 960 > ../p3smoke
node scripts/diversity.js 100000 > ../p3sim.json 2> ../p3simlog
node scripts/diversity-report.js ../p3sim.json ../phase3/simulation
node scripts/diversity.js 100000 > ../p3repeat.json 2> ../p3repeatlog
node scripts/grid-sim.js 100000 > audit/phase3/grid.json
node scripts/grid-sim.js 100000 > ../p3gridrepeat
python3 scripts/phase3-evidence.py ../p3sim.json ../p3repeat.json ../p3gridrepeat
node scripts/auction-load.js 100 250 400 > audit/phase3/load.json
STRICT=1 python3 scripts/hub-browser.py
python3 scripts/grid-local-check.py
python3 scripts/grid-image-check.py public/portraits/3936.jpg
python3 scripts/grid-browser.py chromium firefox webkit
```

Run the following in an isolated shell for the auction journeys. The local Chromium override was CHROME=/tmp/chromium and GRID_CHROME=/tmp/chromium. Omit both with standard Playwright installations. The three engines can also run individually on distinct ports. Run practice in a temporary directory to avoid replacing earlier evidence.

```sh
export PORT=3465
DATA_DIR="$(mktemp -d)" node server.js &
pid=$!
trap 'kill "$pid"' EXIT
curl --retry 10 --retry-connrefused -fsS http://127.0.0.1:3465/health
python3 scripts/auction-onboarding.py chromium firefox webkit
script="$PWD/scripts/auction-practice.py"
(cd "$(mktemp -d)" && mkdir audit && python3 "$script")
```
