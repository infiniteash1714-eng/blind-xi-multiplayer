# Reverse Auction rating version 4

The game loads [a compact registry](../../data/auctionRatingsV4.json). A saved game chooses its original provider. Neither v3 scores nor published examples set v4 values. Current and historical profiles have independent calculations. Rounding is Python nearest integer, ties to even. Accepted game grades are 1–99. Recalculate tiers from 94 Generational, 90 World-class, 86 Elite, 82 Strong, 78 Rotation and below 78 Fallback. These labels do not guarantee a particular offer.

## Reproduction from frozen evidence

Run from repository root with Python 3.12 and Node 22 or newer.

```sh
python scripts/ratings/check.py
python scripts/phase4/build.py
python scripts/phase4/review.py
python scripts/phase4/coverage.py
node scripts/phase4/portraits.js
git diff --exit-code -- data/auctionRatingsV4.json audit/phase4
```

The first command protects v3. The others read the derived [Current evidence](signals.json), [historical extraction](../v14/historical-input.json) and original reference ledgers. The review checks joins, eligibility evidence, outputs, ranks, tiers and cohort stability. Some checks reuse model functions. It is a reproducibility test alongside external assessments, not an independent re-collection. [Source comparison](source-comparison.md) · [code](../../scripts/phase4/model4.py) · [input processing](../../scripts/phase4/extract.py).

Optional re-extraction requires permission and matching raw versions. In a private folder D place the appearance ZIP as `tm`, September men's and women's CSV as `ea4`, October base export as `fifplay`, FPL bootstrap JSON as `fpl` and pinned `top5-football-dataset/data/clean` tree. Install Unidecode in a private Python environment. Run `python scripts/phase4/archive.py D` then `python scripts/phase4/extract.py D` in a disposable checkout before the commands above. These overwrite derived inputs. Raw exports are outside the runtime and the repository. Never refresh a shipped version in place.

## Current

1. Transform the FC 27 base position into an auction role. For each FC position fit ordinary least squares from mean role attributes to overall O among men with complete relevant attributes and O ≥70. Call the fitted value F. The benchmark B is `82 + 1.14 × (O − 82) + 0.30 × clamp(F − O, −4, 4)` rounded to two decimals. The transform expands the middle of the scale. The trait correction is bounded at 1.2. These are design choices. Traits and O share a source.
2. Match seasons by retained provider ID or unique normalized name, competition, year and minutes. Require ≥360 minutes, no second record that year and ≤150 minutes difference with the appearance archive. Compare each measured term to qualified ≥900-minute peers in that year and family. A percentile credits half of ties and needs four observations with variation. Missing terms drop out. Neither team possession nor an absent statistic is filled with zero.
3. Divide counts by minutes and multiply by 90. Retention is negative losses per touch. Errors and dribbled-past rates have negative sign. Scale completed final-third passing by 50 / possession percentage. Scale defending and dribbled-past by 50 / (100 − possession percentage). Clip both factors to 0.75–1.35, omit when unavailable. Use the existing [season transforms](../../scripts/ratings/model.py) for save ratios, goals prevented and non-penalty goals. Expected goals and realized finishing are correlated.
4. Compute q as the weighted mean of observed percentiles. Let w = season weight × min(minutes / 2150, 1) × available fraction of metric weight. Use 0.4 for 2024/25 and 0.6 for 2025/26. Let M = sum(w) and S = sum(w × (q − 0.5)). Europe E is the same season-weighted average of min(1, (Champions League minutes + 0.55 × Europa League minutes) / 900). This recognizes exposure and can favor strong clubs. There is no club-name coefficient or deduction for playing outside Europe.
5. Performance P = 80.5 + clamp(27 × S / max(M, 0.15), −6, 6) + 5E. Round P to three decimals, M to four for blending. Final = round(B + 0.20 × min(1, M / 0.7) × (P − B)). When M is zero only B counts. The cap was chosen among four hybrids on development data. [Full evaluation](ratings-calibration.md).

|Role|Benchmark traits in brief|Season percentile weights|
|---|---|---|
|GK|Diving, positioning, handling, reflexes, kicking|Prevention 4, save rate 2, long accuracy 2|
|RB, LB|Awareness, tackle, crossing, speed, stamina, control|Ground 2, dribbled past 1, progression 2, xA 2, dribbling 1, retention 1|
|CB|Awareness, tackle, interceptions, heading, strength, long passing|Air 3, ground 3, retention 2, progression 2, errors 1, dribbled past 1|
|DM|Interceptions, awareness, passing, composure, stamina|Ground 2, tackles plus interceptions 1, progression 3, retention 2, long accuracy 1, xA 1|
|CM|Passing, vision, control, composure, stamina|Progression 2, xA 2, dribbling 1, ground 1, retention 3, long accuracy 1|
|AM|Vision, control, dribbling, passing, positioning, finishing|xA 3, dribbling 2, xG 2, retention 2, progression 1|
|RW, LW|Dribbling, acceleration, crossing, finishing, positioning, control|Non-penalty 2, xG 1, xA 2, dribbling 3, retention 1|
|ST|Finishing, positioning, heading, power, control, composure|Non-penalty 3, xG 2, xA 2, air 1, retention 1|

Confidence is limited below unrounded mass 0.21, high from 0.72 with agreeing edition check and role, medium otherwise. It measures support for the inputs. It cannot guarantee an accurate order. Neither current age nor club prestige adds points.

## All-Time

The 209 existing peak windows retain their dated references. Usage saturates at 26, 30 or 34 league matches per season according to peak end before 1970, before 1995 or later. Goals per appearance saturate at 0.85 for ST, 0.58 for wings, 0.55 for AM, 0.32 for CM, 0.18 for DM and 0.12 for full-backs. GK and CB have no attack term. Where only a broader club spell exists, the usage estimate is 0.35 plus half the capped participation rate and attack is 0.25 plus half the capped scoring rate. No invented advanced historical events.

Count unique in-window years recognized by selection or major award divided by span times 0.5 before 1995 or 0.75 later. Distinction takes the larger of 0.5 per major award year and 0.35 per recorded World Cup award. Team success counts years with a domestic or continental honour divided by 0.72 times span. Cap each at one. Omit absent domains. World Cup participation alone earns nothing.

Subtract centers (0.65, 0.50, 0.30, 0.30, 0.45) from usage, attack, recognition, distinction and team success. Multiply by the corresponding weights below and sum observed contributions.

|Position|Usage|Attack|Recognition|Distinction|Team|
|---|---:|---:|---:|---:|---:|
|GK, CB|5|0|6|5|3|
|RB, LB, DM|5|1|6|4|3|
|CM|4|2|6|4|3|
|AM, RW, LW|3|4|5|5|2|
|ST|3|6|4|4|2|

Apply 0.7 strength for no league rows or no dated honours, 1 for ≥3 league rows with ≥2 years of selections or major awards, 0.9 otherwise. These map to limited, high and medium. Add the result to 82, add three for the documented retrospective panel if peak starts by 2020 and up to two for major years beyond two. Clip to 77–99 and round. This panel can favor older eras and the club term can reward squad strength. [Counterfactual and limits](positional-ranking-review.md). No automatic minimum tied to a later Current score.
