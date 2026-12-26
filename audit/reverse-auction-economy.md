# Reverse Auction v1.1 • economy and simulation

[Baseline](auction-simulation.json) · [First model](auction-v11-initial.json) · [Higher floors](auction-v11-high-floor.json) · [Release](auction-v11.json) · [Deliberate passes](auction-v11-passive.json)

The unmodified 05b5c7e simulation reproduced its committed 100,000-game JSON byte for byte. Run `node scripts/auction-sim.js 100000` on v1.1 for the new evidence. Seed 72519 initializes the strategy stream. The changing stream state XOR run index seeds each inventory. Cycle over all 960 settings, with a partial final cycle. The bots use the same seven valuation rules and jitter as v1. The pool, draw process, reserve costs and timing changed, so this is a comparison of populations without paired counterfactuals. Virtual clocks skip directly to valid events. No network time is included.

## Outcome by era

|Metric|Current|All-Time|
|---|---:|---:|
|Games / complete teams|50,000 / 200,000|50,000 / 200,000|
|Claims|1,484,156|1,477,157|
|Penalties|111,838|113,383|
|Completions|4,006|9,460|
|Mean acquisition ($M)|105.06|104.39|
|Spend vs total funds|89.65%|89.08%|
|Mean virtual seconds|219.42|221.30|
|Unsold offers|4.24%|6.13%|
|Mean price in slot units, first half / later|1.657 / .795|1.630 / .771|
|Mean fitted grade, first half / later|86.75 / 86.52|94.51 / 94.01|
|Mean seconds, 2 / 6 seats|107.74 / 331.05|109.50 / 333.16|
|Claims as % of picks, 2 / 6 seats|85.95 / 95.07|85.38 / 94.66|
|Entry win % with / without a Generational claim|34.2 / 10.7|34.3 / 12.6|

3.2M acquisitions. Both modes recorded zero failed games, incomplete squads, duplicate owners, illegal slots, negative balances, accepted invalid probes or shortages. Compare v1’s 201.99 / 200.06 seconds and 88.86 / 87.97% spent. Prices are relative to budget divided by slot count. Waiting saved money among successful bidders. The samples exclude losing claims, so they cannot establish the causal benefit of delaying. Star ownership also depends on room size and skill.

## Quality separation

Measure the weakest voluntary offer minus the strongest reserved candidate in each group, after positional adjustment. This is stricter than comparing means. All potential groups count even if some offers went unused.

|Setting|Target|Current mean|All-Time mean|Voluntary share Current / All-Time|
|---|---:|---:|---:|---:|
|Competitive, penalties|7|7.68|9.17|74.87% / 74.86%|
|Casual, penalties|3|3.14|3.44|97.28% / 96.91%|
|Penalties off|1|1.34|1.37|99.50% / 98.82%|

Of 100,480 Competitive groups per pool, 18,111 Current and 6,832 peak groups fell below seven because of depth. Neither pool had a tie with penalties. 81 of 199,680 historical groups without penalties tied at the boundary. All were in six-seat games. Across settings, 2 → 6 managers reduced mean separation from 4.06 → 2.91 and 4.70 → 3.17. See bands.roles for summed candidate depth, minimum gap and group counts. Common signings recur, including Cubarsí in 20,036 Current games and Buffon in 26,784 historical games. The small elite keeper pool drives repetition. Rematches redraw groups without excluding every prior signing.

## Price and strategy trials

Opening multiples start at 1.72, with .62 times normalized quality, .35 times seats/depth and up to .25 for liquidity. This makes a scarce star expensive early. Linear drops stop at a 900 ms floor window. Floors use 42% of a slot for Competitive, 48% Casual and 56% with penalties off, minus four points at GK or plus four at ST. Future floors are reserved. A six-seat room can still complete after everyone passes.

The initial 100k trial on new bands with cheaper floors gave stars 43.03% / 46.87%. These bots routinely outbid peers above 85 Current or 94 historical, offering 1.8 units there and only .52 elsewhere before jitter. Strong remaining options made saving elsewhere relatively safe. A 9,600-game higher-floor trial pushed unsold rates to 6.79% / 11.14% and historical star wins to 31.92%. The selected middle setting kept more voluntary sales and improved patient historical results while retaining the scoring formula. Current stars still lead materially. The trial JSONs are measurements from earlier code revisions. The final command reproduces only the selected configuration.

|Strategy|Current v1 → v1.1 %|All-Time v1 → v1.1 %|
|---|---:|---:|
|Aggressive|20.09 → 19.51|19.62 → 18.25|
|Patient|33.07 → 33.00|27.45 → 34.53|
|Balanced|29.39 → 27.19|28.81 → 28.81|
|Star-focused|38.47 → 44.46|44.96 → 39.72|
|Conservative|14.37 → 13.68|15.00 → 14.99|
|Attack priority|21.21 → 21.82|21.11 → 23.04|
|Random|18.40 → 15.48|17.91 → 15.65|

Rates divide tie-adjusted wins by entries for each strategy. Several entries in a room may use one strategy. `PASSIVE_TRIAL=1 node scripts/auction-sim.js 9600` forced seat zero to abstain. It earned zero wins in 4,800 games per pool. Use passiveEntries and passiveWins for this trial since the abstainer also has a nominal style. This tests total refusal. Selectively waiting out a shallow group may still be worthwhile. Human playtesting remains important.

---

## Archived v1 report (05b5c7e)

The following figures and rules describe the previous build only.

# Auction economy and calibration

Run `node scripts/auction-sim.js 100000 > audit/auction-simulation.json`. Seed 72519. The simulator drives the production engine on a virtual clock. Each of 960 configurations gets 104 or 105 matches. Strategies are independently sampled per manager, so a room can contain repeated strategies. The seven agents use different willingness-to-pay thresholds, random reaction delays and occasional skips. Stale nonces are attempted before live bids. Final validation checks position, ownership, inventory and cash.

## Price model

The unit is starting budget divided by squad size. Opening millions equal the rounded unit multiplied by 1.85 + 0.58 × quality + 0.35 × managers / bucket depth + min(0.25, 0.16 × liquidity). Quality is (rating − era midpoint) / 10. Midpoints are 80 Current and 90 All-Time. Liquidity is average eligible cash divided by the unit cost of all open slots per manager. Upper and lower halves define market and fallback tiers. Ratings vary continuously within them.

Floors round 26% of a unit at GK, 36% at ST and 33% elsewhere. A linear drop takes 3.5, 6.5 or 10.5 seconds, rounded up to whole millions. The floor remains open another 900 ms. Reveals last 1.05 seconds in Rapid or 1.8 otherwise. Assignments add 900 ms. See [rules](reverse-auction-gameplay.md) for reserves and penalty counts.

## Final measurements

| Metric | Current | All-Time |
|---|---:|---:|
| Completed / failed |50,000 / 0|50,000 / 0|
| Completed squads |200,000|200,000|
| Signings |1,600,000|1,600,000|
| Mean virtual seconds |201.99|200.06|
| Mean price in $M |104.13|103.09|
| Price P10 / median / P90 in $M |29 / 78 / 217|29 / 77 / 215|
| Spend / available |88.86%|87.97%|
| Lots |1,514,482|1,512,071|
| Unsold |22,550|22,561|
| Penalty assignments |107,922|107,980|
| Penalty-off completion picks |146|2,510|
| Claims above 1.5 units |233,867|229,595|
| Most frequent best-value claim |Kelleher 3,297|Schmeichel 7,685|
| Most appearances |Grimaldo 17,650|Courtois 31,123|

All 358 mode entries appeared. No duplicates within games, illegal placements, shortages, negative cash, accepted stale probes or completion failures. The raw JSON includes price and adjusted rating histograms, player counts, best claim by points per million and cell-level strategy wins and plays. Over 1.5 units is a spend marker, not evidence of a bad purchase. Goalkeepers frequently win value awards because their floor is lower.

| Strategy win share per entry | Current | All-Time |
|---|---:|---:|
| Aggressive |20.09%|19.62%|
| Patient |33.07%|27.45%|
| Balanced |29.39%|28.81%|
| Star-focused |38.47%|44.96%|
| Conservative |14.37%|15.00%|
| Attack priority |21.21%|21.11%|
| Random legal |18.40%|17.91%|

Ties divide win credit. A 4,800-game pilot used 85% team mean plus 15% weakest line and capped penalty-off offers at N. Star-focused entries won roughly 40% and 46%. The final version weights individual weakness and adds up to two more offers when penalties are disabled. Star specialists still lead 264 of 480 Current cells and 346 of 480 historical cells by observed win rate. Individual cells are small and noisy. No strategy leads every setting. The historical pool has a narrow floor-to-star gap, reducing the cost of missing a lot. Prioritize a human All-Time playtest before competitive launch.

| Managers | Normal Full XI seconds | Normal Quick 5 seconds |
|---|---:|---:|
|2|133|62|
|3|204|94|
|4|276|126|
|5|349|158|
|6|421|191|

These are simulation means across other settings. Real sessions include network latency, pauses and timer polling. No production sessions were measured.
