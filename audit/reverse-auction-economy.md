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
