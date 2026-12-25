# Reverse Auction data • model 1

| Primary role | Current | All-Time | Seats at six |
|---|---:|---:|---:|
| GK |29|12|6|
| RB |16|12|6|
| CB |27|24|12|
| LB |14|12|6|
| DM |19|12|6|
| CM |16|12|6|
| AM |15|12|6|
| RW |19|12|6|
| LW |23|12|6|
| ST |48|12|6|
| Total |226|132|66|

## Current

The [2025/26 Big Five archive](https://www.kaggle.com/datasets/hubertsidorowicz/football-players-stats-2025-2026) supplied with the project is a snapshot. Of 2,388 records there are 2,151 distinct display strings, which cannot be treated as unique people. The CSV component has 2,176 rows (England 432, Spain 475, Germany 387, Italy 460, France 422). Only 1,141 reach 270 minutes and 22 reach 720. The 212 longer Draft records have 867–3,420 minutes. Use the Draft club first where snapshots differ. This is not a transfer feed.

games/auctionData.js starts with the specific Draft positions, resolves Ballard and Grimaldo aliases, requires a nationality and adds 19 individually assigned roles for depth and recent stars. Vitinha is restricted to Paris S-G, excluding Genoa. The registry uses normalized name slugs within each mode and fails on duplicate IDs. Review new names before adding homonyms. A single missing or ambiguous match can still affect the supporting statistical sample. No generic DF/MF/FW expansion.

The prior is 70 + 21 times the fraction of other Draft players at the same position with a lower r. Supplements use 0.60. Selected recent [World 11](https://www.fifpro.org/en/articles/2023/10/history-mens-world-11) players have an 88 prior minimum. The list is explicit in code. See also [UEFA technical observers](https://www.uefa.com/uefachampionsleague/news/029a-1de594e11846-742ee836b971-1000--2024-25-champions-league-team-of-the-season/). The supplemental positions are editorial assignments, with uneven independent corroboration.

Blend with 68 + 0.29 times the mean available repository percentiles below. Weight is 35% times min(minutes / 600, 1), zero with fewer than two fields. Round once. The result is a game scale. No invented event counts or league multipliers. 173 medium and 53 limited confidence profiles. The Draft ranking can overstate an outlier in a small role pool. The older and newer snapshots can overlap and do not establish match-to-match consistency.

| Position | Equal-weight evidence |
|---|---|
| GK | Save percentage, clean-sheet percentage, saves |
| CB | Aerial win rate, interceptions, blocks, pass completion, clearances |
| RB/LB | Tackles won, interceptions, progressive carries, key passes |
| DM | Recoveries, interceptions, pass completion, progressive passes |
| CM | Progressive passes, key passes, recoveries, pass completion |
| AM | Key passes, expected assisted goals, progressive carries, non-penalty goals |
| RW/LW | Non-penalty goals, expected assisted goals, successful take-ons, progressive carries |
| ST | Non-penalty goals, non-penalty expected goals, shots on target, expected assisted goals |

## Historical reference register

data/peaks.txt retains 132 player judgments. Each section specifies the role. Columns are name, football nationality, representative club, peak window, rating, optional source and optional secondaries. Periods describe illustrative stretches of form, not entire tenures. The era comes from the first season. The shared registry adds IDs, aliases where curated, confidence and credits. Comparisons are within position across eras. No bonus for available modern stat fields.

| Key | Evidence |
|---|---|
| F (default) | 86 selections guided by the [France Football voting process](https://www.francefootball.fr/news/Le-vote-de-france-football-pour-la-ballon-d-or-dream-team/1205869) and [positional nomination register](https://somosinvictos.com/2020/10/19/listado-completo-los-110-jugadores-nominados-al-ballon-dor-dream-team-de-france-football). Adapt broad historical roles for this formation. |
| W | 43 profiles with [FIFPRO annual selections](https://www.fifpro.org/en/articles/2023/10/history-mens-world-11). High confidence in contemporary recognition. |
| C | [UEFA retrospective on Chiellini](https://www.uefa.com/news/0275-1544262b434f-49bb3c76a109-1000--how-brilliant-is-chiellini/). |
| R | [Salah's Premier League scoring record](https://www.premierleague.com/en/news/1206108/premier-league-golden-boot-award-winners-and-top-scorers) and [Bale's 2014 final](https://www.uefa.com/newsfiles/UCL/2014/2011883_TS.pdf). |

F, C and R carry medium confidence. Additional context includes [FIFA on Pelé](https://publications.fifa.com/en/annual-report-2022/in-memoriam-2022/) and [UEFA on Ronaldo and Messi](https://www.uefa.com/uefachampionsleague/news/0252-0cd39b053557-acfa005535b1-1000--ronaldo-ends-messi-s-scoring-monopoly/).

Peak ratings are hand graded. 97–99 is the historical ceiling, 94–96 a positional benchmark, 90–93 sustained world class and 85–89 high international standard. Decisive tournaments, sustained club impact and era-relative recognition inform the grade. Within-band choices, precise years and position conversions are editorial. The reference lists establish recognition, not independently verified season dossiers for every player. No goals or awards are imputed. The lower half is still strong by design in a legends-only room. Review the compressed winger and striker ranges with human players.

## Feasibility and identity

Node tests validate source metadata, secondary eligibility, depth and complete all-pass allocations across 960 configurations. Each index has at least two candidates per manager before sampling. Even the two separate CB groups retain twelve candidates each at maximum size. Quick 5 partitions outfield thirds into FLEX before assignment. Images use the matching register at feefca3, with Ronaldo Nazário explicitly mapped to 35226. See the [UI audit](reverse-auction-ui.md).
