# Reverse Auction v1.4 — rating version 3

This development snapshot evaluates all 269 Current and 209 All-Time identities. It changes 238 and 189 grades respectively. All 51 other grades were recomputed. The archived v2 grades enter the change column only. Every number is an estimate. Historical evidence is especially uneven.

## Reproduce and review

Use Node 20+ and Python 3.10+ with assertions enabled. The live server reads data/auctionRatingsV3.json without Python, network access or audit documents. From the repository root run the following.

```sh
npm ci
npm run ratings:build
npm run ratings:check
node scripts/auction-data.js
node scripts/auction-register.js
npm test
node scripts/diversity.js 100000 > run.json
node scripts/diversity-report.js run.json ../v14/simulation
```

On Windows use python in place of python3 for scripts/ratings/build.py --write and scripts/ratings/check.py. The two legacy checks guard the unchanged v2 register. The new build uses the v1.3 register for roster keys, representative club, role and peak windows. It refuses unreviewed changes to locked evidence. Review underlying sources, crosswalks, dates and anomalies before recording new source-lock.json hashes. Regenerate the artifact, review the CSV diffs and create a new version before shipping new values. Changing a released pool in place would break replays.

- [Current](ratings-current-full.csv) and [historical](ratings-alltime-full.csv) include every player, old and new values, changes, components, explanations, confidence and source keys. Within each era, join by name to the frozen input objects. The old ID remains stable.
- [Review queue](ratings-anomalies.md) lists discrepancies, tails and material changes. [All 20 rankings](ratings-position-review.md) include score and sample distributions and comparisons. [Machine checks](ratings-validation.json) give results by era, group and player.
- [Simulation](simulation.json) and [appearance counts](simulation.csv) concern gameplay only. Their generator is separate from the rating build.

## Source audit

Reviewed on 28 December 2026. [Retrieval hashes](retrieval-hashes.json) identify the exact 316 local files used in validation. Optional python3 scripts/ratings/verify_sources.py DIRECTORY checks an identical archive, including the dated web pages. Live endpoints and archives can change. Full external files and HTML are excluded. Reproduction starts from the frozen reduced inputs. This repository contains no scheduled live scraper.

### Current

The existing games/season.js blended a draft rank or manually assigned prior with form. It could floor a named prior at 91, give the same event twice the weight and let low minutes preserve almost the entire prior. Historical values were literal grades in data/peaks.txt. Both sets of grades are isolated in the archive for saved games. The October 2025 partial CSV and old draft ratings contribute no v3 statistics.

1. Recent input is [auctionSeason.json](../../data/auctionSeason.json), a partial 2026/27 snapshot through FPL GW16 or the first six UEFA league-phase fixtures. The original collector is absent, so there is no independent reproduction of the exact GW16 API responses. All 174 [Fantasy Premier League](https://fantasy.premierleague.com/api/bootstrap-static/) IDs matched date of birth and team in a later GW17-in-progress response. Minutes moved by 0–90. The newer games are excluded. The CSV fragment after # denotes the element ID. The 95 individual UEFA URLs matched season, club, birth date, minutes and the available goals, assists, tackles, recoveries, saves and accuracy fields on a fresh read. The nationality comparison uses football citizenship, which can differ from birthplace. European minutes cover one competition only. Seven zero-minute rows have no form score.
2. [Two league seasons](https://github.com/m-mahadi/top5-football-dataset/tree/8940299c2c56c2c0932d3caf292336f5e1689893/data/clean) supply 515 player-seasons across 266 identities in 2024/25 and 2025/26. The analysis uses the separate SofaScore player-season file, FBref team standard possession and selected Portuguese keeper/defence fields. No merged scout rating or price enters the score. Original providers retain their rights. Check provider terms before commercial use. The research mirror does not confer redistribution permission for full feeds.
3. [David Cariboo’s Transfermarkt archive](https://www.kaggle.com/datasets/davidcariboo/player-scores) dated 5 September 2026 supplies the additional birth date, citizenship, role, appearances and match lineups. The tm file is the downloaded ZIP. Sum league minutes and goals by ID, competition and July–June season. GB1, ES1, IT1, L1 and FR1 cover the five leagues. Check the two exception leagues PO1 and TR1 separately. All 515 comparable rows were within 150 minutes. Differences over 45 minutes or any goal difference are flagged. Match provider IDs using normalized names, explicit alias resolution and club checks against playing history. A national and club competition can count the same person differently. The alternative feed is corroboration, never a second vote for the same performance.
4. [Current input](current-input.json) stores column order, player IDs and 521 season vectors. The tmCheck pair is minutes and goals. The check structure holds the official name, source position and subsequent FPL minute change if applicable. A null is unavailable. For António Silva and Diogo Costa use Portuguese records and TM minutes. For Victor Osimhen use Turkish minutes, goals and assists from TM alone. The sparse fallback has no synthetic non-penalty or xG values. TM-only rows cannot cross-check themselves. The held-out provider grade is only a comparator. No club or nationality bonus is used.
5. [Starts](lineups.json) are all recorded club starts from July 2024 to June 2026. The role mapping folds wide midfield into wing and second striker into ST. Change primary slot only when the independent listed sub-position and a strict majority of at least 15 starts agree. Keep past primary or secondary alternatives backed by at least two starts. This moved 16 players. A wing-back can be recorded as a wide midfielder. Low-support and conflicting slots are review items. A clean identity join does not establish perfect tactical deployment.

### Current calculation

The complete integer weights and definitions are in [model.py](../../scripts/ratings/model.py). Fullbacks share a peer group and wingers share another. Left and right rankings are reported separately. Each term is ranked against same-role players with at least 720 minutes for that season or 180 minutes from the same recent feed. Require at least four usable peers and nonconstant values. Percentile is (lower + half tied) / sample. Each component is a weighted mean of available percentiles. A blank skips the term. Numeric zeros from the source are observations, subject to any provider zero coding. A missing save denominator, fewer than 15 saves plus goals allowed, and zero minutes suppress the relevant measure.

Counting events use 90 × total / minutes. Percentages remain percentages. Save ratio is saves / (saves + conceded), a proxy. Retention is negative losses / touches. Stop, discipline and shield invert dribbled-past, errors leading to shots and goals conceded. Team-context terms multiply tackles plus interceptions and negative dribbled-past rates by 50 / (100 − possession). Final-third passing uses 50 / possession. Clip both multipliers to 0.75–1.35. Omit these terms for missing or mixed-club possession. This correction cannot remove tactical effects, and no equivalent possession correction is available in recent feeds.

|Role|Largest league signals|Recent signals|
|---|---|---|
|GK|Save ratio, goals prevented, long accuracy|Save proxy, conceded, accuracy|
|RB + LB|Ground contests, stops, defending, progression, xA, crosses|Creation, assists, recoveries, tackles, accuracy|
|CB|Aerial and ground success, passing, progression, defending and shield|Interventions, recoveries, tackles, accuracy|
|DM|Adjusted defending and progression, passing and creation|Recovery, tackling, passing, creation|
|CM|Progression, key passes, xA, retention and defending|Assists, creation, recovery, tackling and accuracy|
|AM|xA, chance creation, dribbles, xG and non-penalty goals|Goals, assists, creation, xG and accuracy|
|RW + LW|Non-penalty scoring, xA, dribbles and xG|Goals, assists, creation, xG and accuracy|
|ST|Finishing, non-penalty output, xG and xA|Goals, xG and assists|

Each league model includes capped minutes / 3060 as availability. FPL creation uses expected assists. UEFA passing accuracy is not treated as xA. All missing terms reduce coverage. Weighted component mass w = period weight × available fraction of term weights × min(1, minutes / exposure). Period weights are 0.32, 0.48 and 0.20 in chronological order. Exposure is 2100 league minutes, 1080 FPL minutes or 720 UEFA minutes. Let E be total mass and S the sum of w × (component − 0.5). Round 82 + 48 × S / max(0.80, 0.20 + E) half up and clamp to 67–97. The minimum denominator prevents one small window dominating. Uncertainty is 1 − E. Coverage below 0.40 is limited, below 0.72 medium and otherwise high. These thresholds and weights are design choices, not fitted probabilities.

### All-Time

[Historical evidence](historical-input.json) pairs each person with a dated English Wikipedia revision, linked in the CSV, checked against name, birth date, position, club and period. Attribution to the contributing editors via those revision histories under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Club rows are club, season, division, league appearances and goals. Retain the representative senior club only, using season-ending years inclusive, and calendar years where applicable. For 196 players this supplies peak-window league counts. Thirteen use an overlapping senior club spell with an uncertainty penalty. There is no consistent minute or tactical event series. Individual seasons are partial for some careers. [Role mentions](role-mentions.json) are a text search for position descriptions, which may refer to others. Ten primary and two secondary descriptions have no precise term match. Broad biographies do not settle historic left/right or secondary usage.

Joshua C. Fjelstul, [The Fjelstul World Cup Database v1.2.0](https://github.com/jfjelstul/worldcup/tree/35a8667f518b07469182ae16d35574dd0e7a00fb), July 19, 2023, CC BY-SA 4.0. Adaptations here aggregate men's squad, appearance and award data by player and peak period under the same license. Match country codes including historic teams, birth date and family name. 201 IDs matched through 2022. Eight have biography evidence only for this check. No match is not a zero. The [2020 France Football positional shortlist](https://en.wikipedia.org/w/index.php?oldid=1386026779) is an editorial recognition measure. Disambiguate Carlos Alberto Torres, Brazilian Ronaldo and the two Luis Suárez identities. Do not treat a nomination as winning.

Each archived honours section was filtered by peak dates. Exclude runner-up, nomination and youth entries where detected. Retain distinct label/year pairs per category. The input preserves the selected labels and dates to inspect false positives or incomplete reporting. Major recognitions include Ballon d'Or wins, world player, goalkeeper and tournament distinctions. Selections include seasonal XIs, top scorer and player-of-year mentions. Team evidence uses domestic leagues and major continental or international titles. Labels, modern reporting depth and retrospective awards are noisy. Club and national honours reflect a player's full window, including other clubs. Related awards can overlap and are capped. No assumption of complete historical coverage is justified.

|Role|Participation|Scoring|Selection|Distinction|Team|
|---|---:|---:|---:|---:|---:|
|GK, CB|5|0|6|5|3|
|RB, LB, DM|5|1|6|4|3|
|CM|4|2|6|4|3|
|AM, RW, LW|3|4|5|5|2|
|ST|3|6|4|4|2|

Clamp each input to 0–1. Participation divides appearances by represented seasons times 26 before 1970, 30 before 1995 or 34 thereafter, using peak end year. Divide goals per appearance by 0.12 for fullbacks, 0.18 DM, 0.32 CM, 0.55 AM, 0.58 wings or 0.85 ST. Whole-spell participation becomes 0.35 + half the capped ratio over the spell year difference. Whole-spell scoring becomes 0.25 + half the capped ratio. Historical opportunities and schedule length are approximate.

Divide selections by the square root of window years times 2 before 1995 or 3 later. Distinction is 0.72 × major mentions + 0.35 × World Cup awards. Team is (continental + 0.42 × domestic) / square root of years. Unobserved domains use 0.20 of their maximum as a conservative pool assumption. Add 77 and the weighted domains, plus 3 for documented shortlist recognition. For windows beginning after 2020 use 3 × min(1, (major + selections / 4) / 2) instead of the unavailable shortlist. This can reward correlated distinctions twice. Round half up and bound to 77–99. Ties at the ceiling do not establish equal ability.

Historical coverage E = 0.25 + 0.22 × capped(apps / 50) + 0.18 × capped((major + selections) / 3) + 0.10 if a tournament ID matched + 0.08 if team evidence exists. No recorded peak apps or matched honours caps E at 0.39. Use 1 − E as a coverage gap. No historical grade gets high confidence.

## Validation boundaries

The same-role midrank percentile over final rounded grades sets tiers. Generational requires at least 90 and percentile 0.90. Remaining cutoffs are 0.76 Elite, 0.58 World-class, 0.35 Strong and 0.18 Rotation. All others are Fallback. The scheduler samples v3 quality and confidence. Acquisitions score the versioned rating less the existing secondary-fit adjustment. Saved v1 and v2 rooms retain their own lookup and saved inventory.

The position review compares old and new grades on identical rows within the new groups. The 259 Current comparison grades share underlying events. Agreement improved in seven groups and declined in LB, AM and ST. World Cup starts are available for 151 historical comparisons, with weak results especially at GK and CM. This is selective and team-dependent. No historical rank is independently proven by this comparison. The two 100,000-game runs tested engineering and playability only. See the anomaly queue before release.
