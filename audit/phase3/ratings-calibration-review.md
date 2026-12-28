# Independent review of auction rating version 3

Run npm run ratings:check, then python3 scripts/ratings/phase3.py. The first regenerates v1.4 from locked inputs, including a negative control replacing the inherited grades. The second joins the original identity register, evidence, exported component tables and live artifact, recalculates sample weights, coverage, weighted aggregates, uncertainty, confidence and positional tiers independently of the builder. It shares the published model constants and consumes the published feature percentiles. This tests consistency and sensitivity. It does not independently scout every player. The CSV names every disposition, missing measured term and source key. See [all 20 distributions](ratings-validation.json) and [original rankings](../v14/ratings-position-review.md).

## Current

Pearson correlations against 2025/26 provider grades, restricting total league exposure to at least 900 minutes. Removing form reuses the reliability denominator with the two remaining weights. Leave-one-out removes one record from the comparison, keeping ratings fixed.

|Role|n|Inherited|v3|Leave-one-out range|No form|2024/25 component|2025/26 component|SD of v3|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|LB|18|.788|.602|.500–.664|.631|.317|.668|2.58|
|AM|20|.529|.408|.345–.529|.386|.101|.486|4.63|
|ST|33|.807|.801|.762–.840|.805|.612|.753|6.31|

- LB has a narrow 80–89 range. Ground duel rank correlates at −.211 with the comparator, versus .582 for xA and .533 for crosses. Two-way and overlapping roles need different opportunities. Pooling both flanks improves sample size but cannot correct this. Removing the recent window recovers only .029.
- AM combines creators and scorers. xA and key-pass ranks correlate .769, while xG and non-penalty scoring correlate only .084 and .054 with the grade. Form helps here. The earlier season barely predicts the later comparator. Doubling down on chance creation would reward a correlated pair.
- ST goals and non-penalty goals share .937 correlation. Finishing is effectively emphasized. The .006 decline is smaller than sensitivity to one player. A goals-only fit would remove link play without independent validation.

Recent FPL/European splits are 12/6, 12/8 and 17/16 respectively. Different schedules, short samples and definitions remain confounded with club strength. The model discounts sparse evidence and ranks form within provider. It adjusts some possession effects, not competition strength. Exact GW16 events cannot be independently recreated. The comparator shares events, covers only one season and is neither an external target nor a reason to restore the prior. No change passes a cross-position, out-of-sample standard.

## Historical

Peak windows are inherited choices. League normalization by calendar band and a smaller historic recognition denominator cannot undo survivor selection. By peak start, pre-1970, 1970–94 and later means are 93.75, 94.17 and 89.96 (16, 35 and 158 players). Spell-only evidence affects 6, 5 and 2 respectively. Modern non-elite depth differs substantially. No inference of era superiority follows.

GK gives no goal credit and depends heavily on recognition and titles. CM has only 2/19 weight for scoring and no measured progression in the archive. Neither can be cross-calibrated to modern save or passing rates. In both, missing domains receive the published conservative estimate. Honours and individual selections can overlap, and a panel nomination is an opinion. World Cup awards and continental titles can reward the same run. Tournament ID affects confidence, not points. We did not optimize for international starts or infer ability from participation. Retain medium as a ceiling. See [evidence limitations](ratings-source-discrepancies.md).
