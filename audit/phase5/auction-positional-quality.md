# How often does a position top out at 83?

In Current, the maximum adjusted rating was 83 or lower in **5.80%** of groups. Left-back reached 13.25%. With the revised weights those frequencies fell to **2.82%** and **6.38%** respectively. A weak group remains possible.

|Maximum, fit-adjusted|Groups per run|≤83 before → after|≤85 after|≥88 after|P10 / median / P90 after|
|---|---:|---:|---:|---:|---|
|All|51,200|2.92 → 1.43%|8.10%|82.25%|86 / 91 / 97|
|Current|25,600|5.80 → 2.82%|16.09%|64.86%|85 / 89 / 91|
|All-Time|25,600|0.04 → 0.04%|0.11%|99.63%|90 / 94 / 98|
|Current LB|1,600|13.25 → 6.38%|28.00%|56.50%|84 / 90 / 90|
|Current RB|1,600|8.00 → 4.25%|34.00%|43.06%|84 / 86 / 89|
|Two managers|10,240|8.77 → 4.04%|15.91%|72.85%|85 / 90 / 96|
|Three managers|10,240|3.32 → 0.78%|7.89%|81.33%|86 / 90 / 97|
|Rematch|25,600|3.33 → 1.73%|9.61%|79.52%|86 / 90 / 96|

Raw maximum ≤83 across both eras fell from 2.77% to 1.35%. Current raw fell from 5.51% to 2.67%. [Original observations](before.csv) and [retest](quality.csv) include raw and adjusted values by role and era, format, style, penalty, seats, fresh/rematch and the full intersections. Percentages use group counts and quantiles use nearest ranks. Both CB rounds count separately.

## Mechanism and correction

Full XI uses primary buckets with probabilistic eligible secondary transfers from sufficiently deep pools. A secondary costs two points. Quick 5 splits off FLEX from the outfield groups. Selection weights favour stronger players while discounting recent appearances and limited evidence. The band gap separates reserves from offers. Competitive with penalties can expose just one player to two managers. Even a deep bucket can produce an ordinary best offer.

Weighting 2 multiplies **offer** weights by 0.45 for adjusted ratings ≤83 in Current with two or three managers, or at LB. Reserve selection retains its original formula. No guaranteed star, profile edits, eligibility changes, or change to All-Time. The first experimental version also altered reserve weighting. The final run isolates the offer change. Stored groups remain authoritative. The optional last start argument 1 reproduces prior weighting, and replay metadata defaults older schedules to 1.

## Reproduction and limits

Run `node scripts/quality.js --baseline` and `node scripts/quality.js` from the repository root. Seeds 530000–536399 cover 40 paired trials per combination of 2 eras × 2 formats × 2 styles × 2 penalty settings × 5 seat counts. Each fresh game feeds its actual visible identities and schedule into its rematch. The driver attempts a claim on 75% of lots, at a seeded time, for the first eligible seat. Each calculation matches opened history to successive lots and excludes unseen stock and reserves. Both arms use normal pace and 1,000 budget. The 960-case smoke adds other budgets and speeds.

All 6,400 games per arm terminated with complete legal squads, unique ownership within each game and nonnegative balances. Distinct era-player entries offered rose from 675 to 676. Among rematch offers rated 88+, 8,410/61,330 (13.71%) appeared in the prior game versus 8,478/61,924 (13.69%) after. This is an exposure check. The driver favours early seats and does not estimate human win rates. Small 40-group cells are noisy. The tuning and comparison share seeds, so independent live monitoring remains useful. Phase 4's large simulations describe the previous scheduler and were not rerun.
