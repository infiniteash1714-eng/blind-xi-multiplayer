# How hard are the new boards?

Standard averaged **5.86/10**. Of 450,000 squares, 98.99% had at least one strong connection. Every board still had one to three hard squares.

The previous generator used answer counts and database order as proxies for familiarity. Running its code at `12f6f66` against the corrected data for 1,500 boards per mode gave means of 3.74, 7.01 and 7.79 on the new scale. Standard had 3,200 of 13,500 squares without a strong connection, including 824 with a best connection below 33. The comparison uses the same seed sequence and history as the main trial. It isolates the selection change.

## What goes into a score

[Evidence](../data/grid-evidence.json) comes from the [pinned 11footy extract](footy-tictactoe-dataset.md), adapted under CC BY-NC 4.0, and the [historical supplement](footy-tictactoe-dataset-v2.md). Regenerate with `python scripts/grid-evidence.py PATH_TO_CSV_FOLDER` after rebuilding careers. Each selected team's spell count follows the player's team order. Counts cover recorded appearances, which may fall short of career totals.

Each component saturates at its stated denominator. Club appearances contribute 20 points at 370 games, international appearances 22 at 65, major international finals tournament appearances 16 at 13, Champions League 20 at 48 and World Cup 10 at 8. Recency adds up to six from 2015 to 2025. Team breadth adds up to six at four tracked teams. Reviewed historical careers ending before 2016 in the extract have an 86 floor to compensate for missing early records. Neither photos nor database rank enter this calculation.

For each answer multiply prominence by 0.67 + 0.33 times the geometric mean of its two spell factors. A spell saturates at 65 club games or 22 internationals, with 0.63 for a supplementary link missing counts. Strong means at least 55. Team familiarity is the capped square root of summed player weights divided by 55, with weights ramping from zero at prominence 45 to one at 90.

[Scoring code](../games/gridDifficulty.js) weights the top two connections at 34% and 22% (caps 98 and 84), strong depth 16% (five), log₂ pool size 11% (16 answers), average team familiarity 14% and decade diversity 3% (two decades with connections at least 38). Raw difficulty is 12.8 minus 11.5 times this confidence. Below 5.5 multiply by 1.52 and subtract 0.45. Otherwise use 7.91 plus 0.69 times the excess over 5.5. Clip to 0–10. Easy is below 4.5 and hard begins at 7.4.

## Acceptance checks

| Mode | Answers per square | Minimum connection for nine distinct choices | Mean range | Composition |
|---|---:|---:|---:|---|
| Casual | ≥6 | 60 | 2–3.95 | ≥6 easy, no hard |
| Standard | 3–50 | 49 | 5.25–6.60 | 1–3 easy, ≥4 medium, 1–3 hard, ≥8 strong |
| Expert | 2–14 | 33 | 8–9.35 | ≥6 hard, ≥2 strong |

The generator samples anchors weighted by eligible clubs, then tests compatible rows and columns. It requires seven different leading answers and at least 65% unique IDs across pooled entries. Matching verifies nine distinct answers even at the mode's connection floor. Each square also needs an answer exclusive to it. A legal claim elsewhere cannot spend that answer, so arbitrary legal sequences preserve solvability. Wrong guesses spend no player. These checks run at generation only.

The previous 12 signatures, previous three row or column sets and more than two shared leaders with the immediately preceding board are excluded. Signatures ignore ordering within each axis. The generator permits up to 400 draws. One draw can produce zero or several candidates.

## Measured trial

Run `node scripts/grid-calibrate.js` with seed 24122026. See [raw counts, patterns and examples](ttt-calibration-results.json). The checks require zero failed requests, zero squares below 33, matching and private answers on every board and p99 below 30 ms. All passed.

| Mode | Requests | Draws | Candidates | Accepted | Failed | Matched and protected | Unique | Repeat share |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Casual | 25000 | 49158 | 45650 | 25000 | 0 | 25000 | 14471 | 42.12% |
| Standard | 50000 | 99177 | 380977 | 50000 | 0 | 50000 | 40490 | 19.02% |
| Expert | 25000 | 30184 | 74997 | 25000 | 0 | 25000 | 24903 | 0.39% |

Repeat share counts repeats across the entire run. No board repeated inside the 12-board window. Casual has the smallest long-run variety because of its recognition floor.

| Mode | Mean | Easy / medium / hard per board | Strong share | Below 33 | Mean / median / p95 / p99 ms |
|---|---:|---|---:|---:|---|
| Casual | 3.091 | 7.266 / 1.734 / 0.000 | 100.00% | 0 | 0.090 / 0.067 / 0.179 / 0.473 |
| Standard | 5.864 | 2.068 / 4.648 / 2.283 | 98.99% | 0 | 0.119 / 0.083 / 0.291 / 0.591 |
| Expert | 8.448 | 0.126 / 1.642 / 7.231 | 66.90% | 0 | 0.084 / 0.064 / 0.183 / 0.380 |

## Examples and extremes

| Mode | Sample | Rows | Columns | Score | Easy / medium / hard |
|---|---|---|---|---:|---|
| Casual | example | Barcelona, Spain, Spurs | Milan, Man City, Liverpool | 3.202 | 6 / 3 / 0 |
| Casual | min | England, Barcelona, Real Madrid | Chelsea, Liverpool, Man United | 2.000 | 9 / 0 / 0 |
| Casual | max | France, PSG, Lyon | Lille, AS Roma, Rennes | 3.950 | 6 / 3 / 0 |
| Standard | example | Serbia, Bayern, Real Madrid | Ajax, AS Roma, Stuttgart | 5.936 | 2 / 5 / 2 |
| Standard | min | Belgium, Ivory Coast, Valencia | Arsenal, Lille, Man City | 5.250 | 3 / 4 / 2 |
| Standard | max | Ajax, Belgium, Milan | PSV, Napoli, AS Roma | 6.600 | 1 / 5 / 3 |
| Expert | example | Denmark, Lyon, Newcastle | Inter, Sporting, Atlético | 8.509 | 0 / 1 / 8 |
| Expert | min | Gladbach, Aston Villa, Monaco | Inter, Benfica, Sevilla | 8.000 | 0 / 3 / 6 |
| Expert | max | Newcastle, Man City, Valencia | Nice, Torino, Rennes | 9.349 | 0 / 0 / 9 |

The easiest Standard still requires at least one hard link. The hardest cannot rely on more than one square without a strong answer. Expert sits about half a point below the design target but already yields very few complete grids for a regular profile. Increasing it further would put more weight on obscure connections.

## Synthetic football knowledge

One uniform draw per player per board is shared across squares and profiles. Recognition probability is 0.96 / (1 + exp((threshold − connection) / 8)). Profiles try squares with the fewest known options first and take the highest known unused answer. Failure includes running out of available answers. Completion means filling nine squares alone, ignoring early wins and clocks.

| Mode | Profile | Threshold | Opening moves | Solved | Failed | All nine |
|---|---|---:|---:|---:|---:|---:|
| Casual | casual | 84 | 7.83 | 85.54% | 14.46% | 25.684% |
| Casual | regular | 70 | 8.82 | 97.79% | 2.21% | 82.016% |
| Casual | enthusiast | 57 | 8.99 | 99.83% | 0.17% | 98.476% |
| Casual | historian | 42 | 9.00 | 99.99% | 0.01% | 99.952% |
| Standard | casual | 84 | 5.15 | 54.50% | 45.50% | 0.252% |
| Standard | regular | 70 | 7.49 | 81.36% | 18.64% | 13.440% |
| Standard | enthusiast | 57 | 8.60 | 95.06% | 4.94% | 62.632% |
| Standard | historian | 42 | 8.95 | 99.38% | 0.62% | 94.564% |
| Expert | casual | 84 | 1.98 | 21.31% | 78.69% | 0.000% |
| Expert | regular | 70 | 3.92 | 42.37% | 57.63% | 0.008% |
| Expert | enthusiast | 57 | 5.95 | 64.96% | 35.04% | 1.396% |
| Expert | historian | 42 | 7.87 | 86.94% | 13.06% | 27.556% |

These estimates share inputs with the generator. They measure relative separation and cannot establish human recall rates. The extract favours well-recorded leagues, European clubs and recent seasons. Weight caps and the historical supplement reduce that bias without eliminating it. Review actual missed squares by mode after release before adjusting weights.
