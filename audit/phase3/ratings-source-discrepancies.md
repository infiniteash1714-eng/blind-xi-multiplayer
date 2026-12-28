# Evidence reconciliation

python3 scripts/ratings/verify_sources.py ../sources matched all 316 locked file digests, 269 current records and 209 biography revisions with birth checks for matched tournament IDs. The external archive is required for that optional test. [Frozen input provenance and limitations](../v14/ratings-methodology.md). This verifies recorded joins, not the truth of every underlying event. Roles and club spells remain estimates.

Cross-check against [standard.csv](https://github.com/m-mahadi/top5-football-dataset/blob/8940299c2c56c2c0932d3caf292336f5e1689893/data/clean/players/standard.csv) at the locked mirror revision, matching player, birth year, club and competition.

- Nuno Mendes, Paris 2024/25. Standard has 1 goal in 1,676 minutes. Event feed has 1 in 1,683, appearance archive 2 in 1,676. The goal agrees with the event feed and is not an LB input. Keep one consistent minute denominator.
- Federico Chiesa, Liverpool 2025/26. Standard has 339 minutes and two goals, compared with 400 and 318 minutes across the two inputs. Do not mix totals and denominators. Neither season reaches the 720-minute peer gate. Retain limited.
- Nicolás Paz has TM 948294, 8 September 2004 and Como in both seasons. The independent pass asserts these fields. Same-name records alone are insufficient.

All 17 limited contemporary records retain limited confidence. See the [individual dispositions](ratings-independent-validation.csv) for minutes and missing terms. António Silva and Victor Osimhen lack comparable event feeds. For the others, the lineup archive supports deployment but adds no missing independent event sample. A later FPL snapshot verifies team, birth and minute movement for the FPL subset, not the missing GW16 ledger. UEFA coverage alone cannot replace a league window.

All 22 limited historical cases remain limited. Thirteen have only a broader club spell. The other nine lack matched honours in the selected window. Birth checks and tournament records cannot fill those gaps. For each name consult the linked revision and [peak table](../v14/ratings-alltime-full.csv). The primary text gaps concern Didi, Tardelli, Figo, Matthews, Jones, Donovan, Wright-Phillips, Kalou, García and Duff. Outside right supports Matthews qualitatively, while Jones has defensive midfield evidence. Generic winger and midfielder labels alone cannot determine a flank or exact deployment. Beckenbauer and Di María have secondary text gaps. Mentions can concern teammates. Retain editorial fits pending dated lineups. No additional confidence promotions or rating overrides.
