# FOOTY RUMBLE Phase 4 release review

**Conditional pass for review. Hold production cutover.** All 688 profiles have an explicit rating and validation disposition. The held-out aggregate improved over v3. Goalkeeper and full-back ordering remains uncertain. Durable hosting and rights review remain separate release gates.

[PR #16](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/pull/16) · [Latest checks](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/pull/16/checks) · [Files changed](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/pull/16/files) · [Commands and recovery](verification.md)

Branch `feat/footy-rumble-phase4-ratings-revolution` targets main at `9fde0355c7491cada11b1715e55bdb1a414e0c56`. The original integration checkpoint was f4f6ac60. Recovery started at `c0271b25ca78d1a5d654dc7b505667f458d6bae6` with the original seven intervening commits intact. Resumed work added source and sensitivity checks (38b103da), coverage and defensive benchmarking (040737ee), original-engine fixtures (5ecd4dc9) and reconciled evidence (716b4ff9). The [initial PR workflow](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/actions/runs/52517186486) passed the Node suite, smoke matrix and clean v4 regeneration. The PR checks above identify the final head and browser result. No merge, deployment, production-room access or paid infrastructure change.

## Implemented and verified

### Roster and ratings

|Era|Before|Added|Now|Changed|Recalculated unchanged|High / medium / limited|
|---|---:|---:|---:|---:|---:|---:|
|Current|269|210|479|229|40|261 / 164 / 54|
|All-Time|209|0|209|200|9|111 / 76 / 22|
|Total|478|210|688|429|49|372 / 240 / 76|

All 269 incumbent identities matched once. No duplicate Current TM or FC identifiers survived. The eligibility review retained 210 additions and recorded 438 screened exclusions. No new historical packet cleared review. The resumed work made zero changes to the existing 688 grades. Existing v1–v3 games continue using their saved providers. New games and rematches use v4. The compact registry is 46,103 bytes. It needs no network access at startup.

- [League and role coverage](player-coverage-before-after.md) · [Current admissions](current-player-additions.csv) · [historical admissions](alltime-player-additions.csv) · [exclusions](player-exclusions.csv)
- [All 688 records](expanded-ratings-full.csv) · [Current components](current-ratings-full.csv) · [peak evidence](alltime-ratings-full.csv) · [old and new comparisons](ratings-comparison.csv)
- [All 20 positional rankings](ratings-position-review.md) · [peer and competition review](positional-ranking-review.md) · [machine-readable validation](ratings-validation.json) · [outliers](ratings-outliers.md)
- [Methodology](ratings-methodology.md) · [FC 27 research](FC27_SOURCE_RESEARCH.md) · [source comparison](source-comparison.md) · [case review](ratings-source-coverage.md)

### How much better is the model?

The main change is that v3 relied heavily on short-term events and availability. V4 uses a position-specific estimate of established ability combined with up to 20% performance evidence. These are judgments about what the game should measure. The FC 27 base snapshot dated 12 September 2026 covers 479/479 Current players. The 11 October cross-check matched 473 and lacked six. Both sources reflect EA data. Two completed seasons provide comparable event data for 370 players, one season for 64 and neither for 45. The latter receive an explicit limited-confidence index-only grade.

|Measure|v3|Standalone FC-derived index|Served v4|
|---|---:|---:|---:|
|Held-out provider grade, 77 players, Spearman|0.490|0.679|0.657|
|Held-out subsequent usage, 79 players, Spearman|0.180|0.277|0.245|
|Provider pair agreement|67.5%|74.1%|73.1%|
|Development grade, 186 players, Spearman|0.632|0.580|0.599|

The hybrid improves the two held-out outcomes over v3 but trails the benchmark alone. It also loses to v3 on the development grades. The model retained an explicit form component for football reasons. The independent selection panels covered 30/30 Ballon nominees, 11/11 Champions League XI members and 7/11 Europa League XI members. For the 27 comparable Ballon nominees the average position percentile rose from 83.9 to 91.2. Selection, visibility and event overlap limit independence. No panel establishes a true absolute rating.

[Calibration](ratings-calibration.md) · [Stability by age, usage and position](rating-stability.md) · [Detailed GK, RB and LB tests](defensive-benchmarks.md)

|Incumbent group|N|v3 grade correlation|v4|v4 without European exposure|
|---|---:|---:|---:|---:|
|GK|25|0.503|0.093|0.120|
|RB|26|0.698|0.447|0.481|
|LB|18|0.645|0.530|0.542|

The goalkeeper index itself correlates at 0.091. Raising event weight to 40% would only reach 0.135 and reduces agreement elsewhere. In the ≥1,800-minute RB subset the gap almost closes (0.582 versus 0.579). In LB it widens (0.751 versus 0.419, only 12 observations). V4 also slips on DM, AM and ST while improving on CB, CM, RW and LW. No hardcoded player adjustments were used to hide the declines.

There were 44 Current and 30 historical shifts of at least five. Mamardashvili rose 73→82 despite a 76.4 event estimate because his role index is 82.69. Trafford dropped 87→79 with only 360 qualifying minutes. Escandell's 3,240-minute season raises a 77.31 index to 79, yet he ranks far higher by match grade. That is a plausible underestimation. Wirtz illustrates the reverse concern, with a strong older season and index lifting him above his latest grade rank. These cases should be revisited with later, independent evidence. Historical extremes are Courtois 97→87 and Makélélé 86→88. The former is below his later Current value. Peak length and a 2020 recognition panel leave real era bias. Recognition cannot capture 17 later peaks, and 13 profiles rely on broader club spells.

### Auctions and grid

The saved final run used seed 72519 and 960 combinations of era, squad size, two to six managers, four budgets, three speeds, penalties and style. Both modes completed 50,000 games and 200,000 squads each. No failed games, shortages, accepted invalid claims, illegal picks, duplicate ownership or negative balances were recorded. All 688 players were reached. Five Current and three historical players appeared solely through awards. See the named lists in [simulation results](simulation-results.json).

|Measure|Current|All-Time|
|---|---:|---:|
|Visible live offers, distinct profiles|474 / 479|206 / 209|
|Rematch overlap, Phase 3 → Phase 4|6.17% → 2.45%|11.01% → 10.59%|
|Repeated top scheduled player|3.36%|11.58%|
|Budget used, Phase 3 → Phase 4|89.55% → 88.87%|89.32% → 86.55%|
|Mean purchased value|83.86|90.21|
|Mean squad score, Phase 3 → Phase 4|83.50 → 82.61|92.15 → 89.11|
|Penalty awards / purchases|7.26%|7.88%|

The [first integrated historical run](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/blob/8fab47e3f3b7a0bfc113dd29cf06da550bc1f28d/audit/phase4/simulation-results.json) had 12.62% overlap. Reducing the relative weight of a recent All-Time player from 0.055 to 0.015 retained reachability while reducing repetition. Current kept 0.055. Budget use by format and preset ranged from 88.37% to 89.47% Current and 86.31% to 86.67% All-Time. Tiers remain deliberately unequal in exposure. The strongest automated strategy was patient in Current and balanced in All-Time. Simulated bidder results do not establish human fairness or validate football ability.

The grid ran 100,000 trials at seed 237701, with 90,309 lines, 9,290 full-board majorities, 401 draws and 104,932 timed-out turns. First player won 56,010 versus 43,589 second-player wins. Monitor first-move advantage. No rule change.

[Per-player counts](simulation.csv) · [All 960 settings](auction-cells.csv) · [Run summary](simulation.json) · [Source hashes and reproducibility](repeatability.json). Both large runs were local. The resume checked saved results and matching source hashes without repeating those workloads.

### Regression, browsers and reliability

[67/67 tests passed](npm-test.log), including [six rating and replay checks](ratings-replay.log). All 65 tracked JavaScript files passed syntax checks. [Production dependency audit](npm-audit.json) returned zero known vulnerabilities. Tests covered stale and invalid actions, unauthorized controls, host transfer, readiness reset, reconnects, spectators, races and durable acknowledgements. Original v1 fixtures in both eras and v2/v3 fixtures completed against their historical values. Newer unrecognized auction versions stop startup before quarantine or replacing data.

[Browser evidence and screenshots](ui-ux-fixes.md) · [Local statuses](browser.log). The Mystery XI number 11 was recentered. The lobby separates presets and practice, invite and manager status, shows offline blockers and gives the host a prominent tutorial action. Guests see who opens the guide, page progress, individual readiness and launch conditions. Settings changes clear readiness. The grid tightens spacing, category alignment, timer and score hierarchy. Chromium exercised all five games. Firefox and WebKit passed the auction flow. Mobile, landscape, tablet and desktop views were emulated.

[Portrait audit](portrait-coverage.csv) shows 313 Current and 184 All-Time local mappings, up from 256 and 184. All 497 decoded in three engines. The other 191 intentionally show initials. Broken-load recovery passed. No confirmed incorrect subject was found.

[Local socket load](multiplayer-load.json) used isolated temporary storage. No connection errors or cross-room events were observed. All 126 host reconnects succeeded. Times are p95 milliseconds.

|Sockets|Rooms|Claim|Broadcast|Resume|Write|Loop delay|Peak MiB|
|---:|---:|---:|---:|---:|---:|---:|---:|
|100|17|24|27|102|8.36|13.23|248.3|
|250|42|73|104|346|16.57|18.01|287.8|
|400|67|72|118|534|19.14|23.43|330.7|

## Partially verified, blocked and not attempted

- **Partially verified.** A complete computational audit does not confirm every upstream event, face or tactical role. The old FPL snapshot, Mendes and Chiesa discrepancies, league imbalance, post-2020 bias and sparse additions remain documented. Expanded players lack the full incumbent holdout. No claim of uniform football accuracy.
- **External blockers.** Clear applicable data and image rights for the intended release. The free Render blueprint declares no persistent disk. Keep a single writer, provision a durable volume separately if approved, restore a tested private backup and enable the volume guard. [Deployment and rollback steps](verification.md#recovery-and-rollback).
- **Not attempted.** No paid provisioning, staging or production traffic, physical-device checks, independent legal clearance, screen-reader certification, fresh commercial feeds or manual re-identification of every portrait. No merge or deployment.
