# Goalkeeper and full-back discrepancies

The target is the retained 2025/26 provider grade for incumbents. These are rank correlations across each group, not estimates on fresh fixtures. The same events contribute to several features. Missing matches are excluded, including for v3. EU removal uses rounded ledger inputs and keeps every other component unchanged. No diagnostic changes a registry value.

|Role|With grade|With grade and event block|v3|Index|Event only|No EU|v4|Changed without EU|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|GK|25|25|0.503|0.091|0.262|0.12|0.093|10|
|RB|26|26|0.698|0.43|0.489|0.481|0.447|10|
|LB|18|18|0.645|0.546|0.408|0.542|0.53|5|

## Are the differences confined to role splits or limited playing time?

|Role|Restriction|N|v3|v4|
|---|---|---:|---:|---:|
|GK|Aligned FC role|25|0.503|0.093|
|GK|Both seasons|21|0.6|0.299|
|GK|At least 1,800 min in 2025/26|21|0.356|0.108|
|RB|Aligned FC role|26|0.698|0.447|
|RB|Both seasons|24|0.672|0.366|
|RB|At least 1,800 min in 2025/26|17|0.582|0.579|
|LB|Aligned FC role|17|0.617|0.462|
|LB|Both seasons|17|0.629|0.538|
|LB|At least 1,800 min in 2025/26|12|0.751|0.419|

## Which actions agree with the grade?

Spearman against the same grade, restricted to matched 2025/26 samples. Negative event features already reward fewer mistakes. The grade can itself reward these actions. Association is not an independent measure of player quality.

|Role|Term|N|Correlation|
|---|---|---:|---:|
|GK|prevent|25|0.706|
|GK|save|25|0.502|
|GK|long|25|0.139|
|RB|ground|26|0.413|
|RB|stop|26|0.378|
|RB|progress|26|0.234|
|RB|xa|26|0.274|
|RB|drive|26|0.063|
|RB|retain|26|0.127|
|LB|ground|18|-0.082|
|LB|stop|18|-0.067|
|LB|progress|18|0.401|
|LB|xa|18|0.47|
|LB|drive|18|0.121|
|LB|retain|18|0.005|

## Interpretation and decision

- GK. Every incumbent in this comparison matches the benchmark position. The single-season prevention rate tracks the provider grade closely, yet the two-season, exposure-adjusted performance component only reaches 0.262. The September ability index has very low agreement even before blending. A 20% ceiling keeps the final grade close to that index. Removing European minutes recovers just 0.027. Retaining players with both seasons narrows the disagreement but leaves a substantial gap. A single outlier cannot explain the entire pattern. More independent shot-difficulty, distribution under pressure and sweeping evidence would help distinguish ability from opportunity.
- RB. The drop nearly disappears in the 17 high-minute observations, although requiring two matched seasons alone does not fix it. Selection and tactical role matter. Ground duels and avoiding being beaten show stronger agreement than dribbling. V3 also used crosses, defensive volume, team goals conceded, recent workload and minutes. Reintroducing these would reward opportunity and repeat events in the target.
- LB. More minutes do not fix the ordering in this small subset. Expected assists and progression agree more strongly than ground duels. The shared flank model is a plausible contributor. A fitted left-side rule based on 18 outcomes risks learning a particular mix of overlapping, inverted and defensive roles. Omitting one player can bring agreement to 0.649, so the size of this decline is less stable than for GK or RB.
- All three. Suppressing European exposure improves correlations slightly, without restoring the v3 level. On other positions, the fixed blend has mixed effects. See [the 40% and omission tests](rating-stability.md). These are descriptive follow-ups on observed results. No player or position was retuned. Re-evaluate using later fixtures, richer keeper context and flank deployment from an independent source before changing weights.
