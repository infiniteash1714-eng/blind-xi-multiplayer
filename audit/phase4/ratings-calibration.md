# Calibration

Correlations are Spearman midranks. Pair agreement gives half credit for prediction ties and omits target ties. Index MAE is circular. League grades share events with performance features. Subsequent selection minutes are a separate source but depend on injuries and rotation. v3 used that recent window directly. The split holds out target labels, while event peer distributions still use the full roster.

|Split|Candidate|Usage N|Grade N|Usage ρ|Grade ρ|Grade pair agreement|Index MAE|
|---|---|---:|---:|---:|---:|---:|---:|
|development|v3|190|186|0.049|0.632|0.724|2.756|
|development|index|190|186|0.006|0.58|0.71|0.0|
|development|0.2|190|186|-0.018|0.602|0.716|0.493|
|development|0.35|190|186|-0.035|0.614|0.72|0.862|
|development|0.5|190|186|-0.045|0.613|0.719|1.232|
|development|0.7|190|186|-0.059|0.612|0.719|1.725|
|development|served|190|186|-0.03|0.599|0.715|0.544|
|holdout|v3|79|77|0.18|0.49|0.675|2.726|
|holdout|index|79|77|0.277|0.679|0.741|0.0|
|holdout|0.2|79|77|0.238|0.659|0.73|0.501|
|holdout|0.35|79|77|0.216|0.631|0.721|0.877|
|holdout|0.5|79|77|0.185|0.592|0.71|1.253|
|holdout|0.7|79|77|0.142|0.532|0.689|1.755|
|holdout|served|79|77|0.245|0.657|0.731|0.513|

The best hybrid by development sum of the two correlations uses at most 20% events. It beats v3 on the holdout and loses to the pure index there. Published integer grades add ties. This does not establish overall superiority. The development usage signal is especially weak. No thresholds were refitted on the holdout.

## Per-role diagnostic on all incumbents

|Role|Grade N|v3 ρ|Index ρ|Served ρ|Served minus v3|
|---|---:|---:|---:|---:|---:|
|GK|25|0.503|0.091|0.093|-0.410|
|RB|26|0.698|0.43|0.447|-0.251|
|CB|47|0.634|0.644|0.652|+0.018|
|LB|18|0.645|0.546|0.53|-0.115|
|DM|24|0.748|0.697|0.737|-0.011|
|CM|24|0.722|0.819|0.809|+0.087|
|AM|21|0.443|0.265|0.344|-0.099|
|RW|19|0.583|0.586|0.598|+0.015|
|LW|26|0.72|0.734|0.748|+0.028|
|ST|33|0.742|0.629|0.664|-0.078|

## External recognition checks

Average within-position midrank percentile of independently named players. Same 269 peers in the two central columns. Panels overlap each other, tend to reward tournament progress and may reflect evidence EA also used. These lists never enter the model.

|List|Current coverage|Common N|v3|Served|Expanded peers|
|---|---:|---:|---:|---:|---:|
|Ballon 2026|30/30|27|83.9%|91.2%|92.9%|
|UCL XI|11/11|10|88.5%|92.7%|95.7%|
|UEL XI|7/11|3|28.4%|47.6%|52.8%|

See [source comparison](source-comparison.md) for panel provenance. Four missing Europa selections are Víctor Gómez, Morato, Maximilian Eggestein and Igor Jesus. No coverage inference for other tournaments.

## Sensitivity

Removing the entire performance block changes 216 integer grades. Raising each index by one in isolation moves 412 of 479 grades, maximum 1 point. The historical recognition panel contributes exactly three points before clipping on 86 profiles. These are model sensitivities, not statistical error intervals.
