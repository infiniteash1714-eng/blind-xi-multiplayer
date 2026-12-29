# Source comparison and independent checks

|Evidence|Use|Caveats|
|---|---|---|
|[FC 27 research](FC27_SOURCE_RESEARCH.md)|Base ability and role traits across 479 men|One provider family. Position choices, reputation and team strength may be embedded.|
|[Appearance and transfer archive](https://www.kaggle.com/datasets/davidcariboo/player-scores)|5 September 2026 extract. Birth, citizenship, club, appearances, starting roles, domestic and tournament minutes.|Coverage concentrated in Europe. Citizenship can differ from national-team allegiance. Club alias and transfer matches are snapshot checks.|
|[Top five mirror](https://github.com/m-mahadi/top5-football-dataset/tree/8940299c2c56c2c0932d3caf292336f5e1689893)|2024/25 and 2025/26 Sofascore seasons and team possession context, August 2026 snapshot.|Event grades reuse inputs. They are useful for disagreement analysis. The standout admission path also uses them.|
|[Fantasy Premier League](https://fantasy.premierleague.com/api/bootstrap-static/) and UEFA squad pages|Club checks, older FPL16 and European selection minutes as a separate evaluation signal. See the per-row source and [legacy audit](../phase3/ratings-source-discrepancies.md).|Mutable API. Newer team checks cannot reconstruct earlier matchweeks. Selection is influenced by injury, tactics and team depth.|
|[Historical references](../v14/ratings-methodology.md)|Dated biography revisions, honours, peak league evidence and tournament awards.|Secondary compilations can omit details. Recognition has era, country and position biases.|

We preferred frozen, traceable extracts. Stathead, commercial Opta feeds, WhoScored and direct FBref tables were not substituted without a suitable accessible, versioned and authorized snapshot. This work adds no server-side fetches. Source redistribution and production rights remain subject to review.

## Published selectors outside the formula

The [2026 Ballon d'Or nominations](https://www.uefa.com/ballondor/news/02a9-218b019cbca5-cb4b9be51c4b-1000--2026-ballon-dor-awards-nominees-revealed/), [Champions League XI](https://www.uefa.com/uefachampionsleague/news/02a5-20c1d7d33d69-be4f6ab11b0a-1000/) and [Europa League XI](https://www.uefa.com/uefaeuropaleague/news/02a5-20ada499872d-7d4e9045ee3a-1000%E2%80%932025-26-uefa-europa-league-team-of-the-season/) were compared with position peers. Their independent selectors provide useful positive examples. Their lists overlap, may inform the EA edition and do not define an unbiased negative class. No list confers an individual rating bonus. The Europa panel has only three comparable incumbents. See [panel and holdout tables](ratings-calibration.md).

## Selection decision

A deterministic two-thirds development split of the original Current roster picked the hybrid that maximized the sum of rank correlations with league grades and subsequent usage. Blends capped at 20%, 35%, 50% and 70% were considered. The 20% maximum narrowly led the hybrids. We required a performance component where evidence exists to reflect both form and established ability. Both the old model and the pure index are comparators. The previous model used recent minutes directly. The pure index beat every hybrid on the held-out subset. No post-hoc change was made to win those comparisons.

On 77 unseen grade labels the served score rose from 0.490 to 0.657 Spearman, versus 0.679 for the index. On 79 usage labels it rose from 0.180 to 0.245, versus 0.277. Development usage was weak. Peer distributions use the full pool. The labels are held out, not the raw player events. The 210 additions do not have the same independent follow-up. No claim of independently validated absolute football ability for every profile.

[Leave-one-out diagnostics](rating-stability.md) show a persistent GK disagreement. Even the best single omission gives 0.180 versus v3's 0.503 on the full GK set. Doubling event weight reaches only 0.135 and reduces LB, CM and RW agreement. Six of eight standout additions are keepers, so provider selection also affects the expanded test. Save opportunities, distribution under pressure and defensive context need a separate future sample. No person-specific or retrospective position correction was justified.

The model improves incumbent grade agreement inside the Premier League (0.437 to 0.533) while slipping in the other leagues combined (0.652 to 0.615). Players aged 30+ also fall slightly. These are reasons to retain a dated version and evaluate a future independent season before replacing it.
