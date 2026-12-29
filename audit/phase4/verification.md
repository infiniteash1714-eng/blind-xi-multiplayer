# Phase 4 verification record

## Checkpoint reconciliation

The resumed local tree at 833afa4 and the GitHub tree at c0271b25 were both `37683dd310554f6400633400d6f4979eeb749a8f`. The uncommitted validation script and five audit documents survived. The GitHub history was retained. [Source hashes and output digests](repeatability.json) pin the last simulation revision ca8a258. Auction code, profiles, grid logic and simulation programs have identical bytes at review. Later storage guards, tests and reports do not participate in either simulation.

## Commands run during recovery

```sh
npm test
node --check test/auction-ratings.test.js
node --test test/auction-ratings.test.js
npm test
git ls-files -z '*.js' | xargs -0 -n1 node --check
node scripts/auction-data.js
python scripts/ratings/check.py
npm audit --omit=dev --fetch-retries=1 --json
python scripts/phase4/review.py
python scripts/phase4/coverage.py
node scripts/phase4/portraits.js
node scripts/diversity-report.js ../final.json ../rechecked
node scripts/phase4/simulation.js ../final.json ../grid4
python scripts/phase4/verify-evidence.py
```

Local Node 24.24.0 and Python 3.12.16. The initial suite passed 66 tests, then all six focused replay and rating tests and the final suite of 67 passed. The two suites overlap. [Node output](npm-test.log) · [focused output](ratings-replay.log) · [dependency report](npm-audit.json). The legacy data tools check older providers. They reported Current 269, All-Time 209 and v3 parity 478/478 across 20 groups. The v4 script checks 688 rows. GitHub's check job runs the offline generation in a disposable checkout and requires a clean diff. No production data was read or rewritten.

The report tool resolves its output relative to audit/v13. Its temporary files landed in audit/ and were moved outside the tree. Both CSV and JSON matched the committed outputs byte for byte using cmp. The grid and auction consolidation step left the committed simulation-results.json unchanged. The [matrix](auction-cells.csv) contains every combination and either 104 or 105 games per cell. The local verification program checks source fingerprints and reconciles squads, spending, penalties, live offers, award-only profiles and tier counts with the committed records. Run it against this release. A future changed game needs its own simulation evidence.

## Preserved workloads

The following commands identify the earlier local jobs. The resume used the saved output and did not launch another large simulation.

```sh
node scripts/diversity.js 100000 > ../final.json
node scripts/diversity-report.js ../final.json ../phase4/simulation
node scripts/grid-sim.js > ../grid4
node scripts/phase4/simulation.js ../final.json ../grid4
node scripts/auction-load.js 100 250 400 > ../load4
```

[Progress](auction-run.log) · [per-player observations](simulation.csv) · [full summary](simulation.json) · [comparison](simulation-results.json) · [socket samples](multiplayer-load.json) · [browser log](browser.log) · [screens and commands](ui-ux-fixes.md). The separate raw scratch outputs are represented by hashes and reduced results in Git. Two runs of 1,920 auctions had identical output bytes. The full run checked 5,264 repeated seeded inventories. Reproduction requires matching seeds and code. The grid's simulated clock and the auction simulated durations are not real runtime measurements.

## What the numbers mean

Overlap is the total number of visible players repeated from the immediately preceding game with the same configuration divided by the number visible in those comparisons. It includes awards. The top repeat metric counts the first highest-rated scheduled player per group seen in that previous game. The field named fallbackRate in simulation-results.json counts penalties only. Total non-claim awards include completion purchases too. Strategy wins split ties. These automated bidders do not model human network latency or judgment.

Load clients use local WebSockets, isolated temporary storage and a separate server per tier. They drive tutorial, synchronized controls, burst claims, one host reconnect per room, completion and rematch. Arrays are p50, p95 and p99 milliseconds. Sale time starts at the burst, writes include synchronous persistence and delay uses a 10 ms monitor. The leak counter checks receipt of another room's code. It does not prove freedom from memory leaks. Peak MiB uses peakKB / 1024.

## Recovery and rollback

The v1 fixtures use original engine 05b5c7edf8236d83685c025fd61790601ef2d266 with script-generated rooms, no user data. Original and restored Current scores were 78.54 and 76.06. All-Time scored 88.38 and 87.66. Legacy v1 has no event replay. Its fixtures compare final owner, ID, value, cash and score. Archived v2 and v3 game tests verify saved providers through completion. V3 Current finished 76.92 and 75.82. New rematches select v4.

The single-writer server refuses an unknown newer auction before moving or isolating any snapshot. Existing interrupted write, bad JSON, expiration, failed acknowledgement, SIGTERM and SIGKILL checks passed. Keep the [backup procedure](../phase3/persistence-recovery.md) and [operating checklist](../phase3/deployment-checklist.md). For an approved migration drain sessions, retain an encrypted off-volume backup with a tested restore and use a separate durable mount such as /var/data/rumble with .rumble-volume, DATA_DIR=/var/data/rumble and REQUIRE_ROOM_VOLUME=1. Use npm ci --omit=dev and npm start. Check /health and test reconnect, two-seat auctions and rematches after restart. Never point a pre-v4 binary at active v4 rooms. Roll forward or restore the matching pre-cutover snapshot and binary together after accounting for the intervening writes. No infrastructure changes were made.
