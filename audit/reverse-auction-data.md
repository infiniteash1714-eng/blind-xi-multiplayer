# Game 5 • v1.1 data review • 26 December 2026

[Profile register](auction-ratings.csv) · [Frozen evidence](../data/auctionSeason.json) · [Rating code](../games/season.js) · [Peak windows](../data/peaks.txt)

|Role|Current players|Current range|Peak players|Peak range|
|---|---:|---:|---:|---:|
|GK|26|76–88|19|82–98|
|RB|25|73–90|19|80–96|
|CB|45|77–91|38|78–98|
|LB|22|73–91|19|80–98|
|DM|24|73–91|19|77–96|
|CM|27|74–89|19|79–97|
|AM|21|75–91|19|78–99|
|RW|23|77–91|19|79–99|
|LW|25|75–91|19|80–99|
|ST|31|76–92|19|79–98|
|Total|269|73–92|209|77–99|

## Current evidence and limits

226 → 269. The snapshot includes 174 [Premier League fantasy records](https://fantasy.premierleague.com/api/bootstrap-static/) through GW16 and 95 [UEFA Champions League records](https://www.uefa.com/uefachampionsleague/statistics/players/). The JSON records the FPL player number or UEFA profile URL. These live sources change. The sample covers part of 2026/27. European minutes count only that competition. League labels for those players derive from the club. Neither sample establishes full domestic minutes or fitness today. FPL flags inform availability review. Seven profiles have registration evidence and zero sampled minutes. European availability remains unknown. Injuries do not trigger a separate rating deduction.

For returning players the starting point is 81 + 0.84 × (old rating − 81). The archived report below covers the prior, including passing and progression. New players use recorded editorial priors. Selected [FIFPRO](https://www.fifpro.org/en/articles/2026/11/2026-fifpro-world-11-winners-revealed) and [UEFA](https://www.uefa.com/uefachampionsleague/news/02a5-20c1d7d33d69-be4f6ab11b0a-1000/) selections have a 91 minimum **prior**. [Career creativity](https://www.premierleague.com/en/news/4303483) supports Alexander-Arnold’s 87 prior on 80 European minutes. Form can move the final grade below the prior.

Within each competition and comparable role, rank rates per 90 or percentages against peers with at least 90 minutes. Require four peers. Skip unavailable fields. Keepers emphasize save rate and goals conceded. Defenders use interventions, recoveries, distribution or creativity. Midfielders use recovery, passing and creation. Forwards use end product, expected returns when available and creation. Strikers double-weight goals and xG. Form = 67 + 30 × mean percentile. Weight = 0.43 × min(minutes/1200, 1) × min(usable terms/2, 1). Round the blended result once. Confidence cutoffs are .08 and .32. Source coverage varies across competitions. Counting defensive events can favour players on teams without the ball. Review the CSV flags before treating outliers as settled. No current progressive distance or uniform medical feed was available.

## Historical evidence

132 → 209. Seven additions per slot, fourteen at CB. The additional numeric keys refer to World Cup squad registers for [2002](https://en.wikipedia.org/wiki/2002_FIFA_World_Cup_squads), [2006](https://en.wikipedia.org/wiki/2006_FIFA_World_Cup_squads), [2010](https://en.wikipedia.org/wiki/2010_FIFA_World_Cup_squads), [2014](https://en.wikipedia.org/wiki/2014_FIFA_World_Cup_squads) and [2018](https://en.wikipedia.org/wiki/2018_FIFA_World_Cup_squads). These establish international participation and identity. Peak periods, representative club, grades and tactical conversions remain editorial. The archived register explains the other source keys. The new depth includes strong international starters and squad players below the historic benchmarks, with more recent generations better represented. No statistical comparison across eras is implied. Independent season-by-season verification of every career remains outstanding.

Run `node scripts/auction-data.js` for normalized names and aliases, identifiers, bounds, depth, competition sources, portrait provenance and CSV parity. Use `--write` to regenerate the CSV. Tail ratings, 5-point shifts, club label changes and short samples are review flags. Passing checks do not certify every formation assignment or transfer.

## Reconciliation of all 53 previously limited profiles

10 high, 20 medium, 8 limited and 15 excluded. A missing match means insufficient corresponding evidence in the chosen feeds. It implies no conclusion about retirement. The expanded pool contains 48 limited profiles overall.

|Player|Role|Old|Current|Sample minutes|Review|
|---|---|---:|---:|---:|---|
|Senne Lammens|GK|78|77|1440|Man Utd · high. Partial league sample.|
|Alphonse Aréola|GK|76|—|—|Excluded from v2 pending a verified feed match.|
|Giorgi Mamardashvili|GK|75|76|0|Liverpool · limited. Registration only. Retain regressed prior.|
|Thibaut Courtois|GK|86|85|540|Real Madrid · medium. European form only.|
|Álex Jiménez|RB|74|—|—|Excluded from v2 pending a verified feed match.|
|Julian Ryerson|RB|81|80|463|B. Dortmund · medium. European form only.|
|Achraf Hakimi|RB|88|90|498|Paris · medium. Recognition prior plus European sample.|
|Trent Alexander-Arnold|RB|83|86|80|Real Madrid · limited. Career creation prior dominates.|
|Dani Carvajal|RB|86|—|—|Excluded from v2 pending a verified feed match.|
|Jules Koundé|RB|82|82|287|Barcelona · medium. RB primary and CB cover.|
|Dan Ballard|CB|79|80|450|Sunderland · medium. Partial league sample.|
|James Hill|CB|73|80|1440|Bournemouth · high. Large uplift with 1,440 minutes. Check defensive workload bias.|
|Alessandro Bastoni|CB|83|82|289|Inter · medium. European form only.|
|William Saliba|CB|84|84|180|Arsenal · limited. Prior dominates.|
|Rúben Dias|CB|88|81|1252|Man City · high. Large decline. Team possession may suppress defensive counts.|
|James Justin|LB|77|79|1332|Leeds · high. Partial league sample.|
|Nuno Mendes|LB|88|91|287|Paris · medium. Recognition prior dominates short sample.|
|Alejandro Balde|LB|83|82|94|Barcelona · limited. Prior dominates.|
|Milos Kerkez|LB|83|81|1299|Liverpool · high. Partial league sample.|
|Joško Gvardiol|LB|82|84|1096|Man City · high. LB primary and CB cover.|
|Tim Iroegbunam|DM|70|73|405|Hull City · medium. Partial league sample.|
|Rodri|DM|87|91|339|Barcelona · limited. UEFA club label and short European sample.|
|Joshua Kimmich|DM|85|84|440|Bayern München · limited. DM with RB cover.|
|Pascal Groß|CM|84|85|1420|Brighton · high. Partial league sample.|
|Vitinha|CM|90|89|524|Paris · medium. European form only.|
|Pedri|CM|91|89|310|Barcelona · medium. European form only.|
|Federico Valverde|CM|87|84|469|Real Madrid · medium. European form only.|
|Rayan Cherki|AM|89|88|686|Man City · medium. Partial league sample.|
|Martin Ødegaard|AM|82|82|1293|Arsenal · high. Partial league sample.|
|Jude Bellingham|AM|88|87|488|Real Madrid · medium. AM with CM cover.|
|Cole Palmer|AM|88|85|1348|Chelsea · high. Partial league sample.|
|Ousmane Dembélé|RW|88|91|265|Paris · medium. Prior dominates.|
|Jérémy Doku|LW|88|87|836|Man City · medium. Partial league sample.|
|Mathys Tel|LW|78|78|565|Spurs · medium. Partial league sample.|
|Anthony Gordon|LW|73|76|413|Barcelona · medium. European form only.|
|Alejandro Garnacho|LW|77|78|34|Aston Villa · limited. Prior dominates.|
|Said El Mala|LW|80|—|—|Excluded from v2 pending a verified feed match.|
|Chris Führich|LW|87|84|464|Stuttgart · medium. European form only.|
|Vinícius Júnior|LW|88|86|387|Real Madrid · medium. European form only.|
|Abde Ezzalzouli|LW|84|—|—|Excluded from v2 pending a verified feed match.|
|Armand Laurienté|LW|76|—|—|Excluded from v2 pending a verified feed match.|
|Rafael Leão|LW|86|85|145|Galatasaray · limited. Prior dominates.|
|Pablo Pagis|LW|79|—|—|Excluded from v2 pending a verified feed match.|
|Zian Flemming|ST|75|76|400|Ipswich Town · medium. Partial league sample.|
|Raúl Jiménez|ST|70|—|—|Excluded from v2 pending a verified feed match.|
|Thierno Barry|ST|72|79|1332|Everton · high. Large uplift with 1,332 minutes. Review finishing sustainability.|
|Deniz Undav|ST|88|—|—|Excluded from v2 pending a verified feed match.|
|Haris Tabaković|ST|78|—|—|Excluded from v2 pending a verified feed match.|
|Andrej Ilić|ST|70|—|—|Excluded from v2 pending a verified feed match.|
|Igor Matanović|ST|81|—|—|Excluded from v2 pending a verified feed match.|
|Esteban Lepaul|ST|87|—|—|Excluded from v2 pending a verified feed match.|
|Pierre-Emerick Aubameyang|ST|80|—|—|Excluded from v2 pending a verified feed match.|
|Odsonne Edouard|ST|84|—|—|Excluded from v2 pending a verified feed match.|

---

## Archived v1 report (05b5c7e)

The following figures and rules describe the previous build only.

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
