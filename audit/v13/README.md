# Reverse Auction v1.3 review

Phase 1 freezes the 71add4f pool. Run node scripts/auction-register.js to compare every role, alias, club, confidence, rating and photo reference against register.csv and portraits.json. Only use --write after evidence review. The existing scripts/auction-data.js checks the original rating export and media index. See audit/reverse-auction-data.md for source limitations.

games/auctionData.js normalizes identities and joins the independent season and historical lists to existing credited images. games/season.js blends the prior and available role metrics. This is a limited FPL16/UCL sample, with short samples and incomplete possession context, and editorial historical windows. The register records inherited values and flags, not independent historical verification. No evidence supported a name-specific boost or filling missing performance data with estimates. Empty photo credits use initials. Existing mappings were checked by identity and attribution metadata, local images by decoding. Remote availability, visual likeness and license terms were not independently certified. No photos were added. public/auction.js keeps initials visible through pending and failed loads and extends coverage to purchases and results.

games/auction.js inventory partitions public profiles by primary role, moves a subset to a secondary role in source order and alternates sorted CBs. Quick 5 splits off Flex. selectBand truncated the offer list around the highest ratings, then preferred reliable players within three points of best. Reserves were truncated too. start compared order and exact lot sequences, so a reshuffle could satisfy rematch checks with the same players. The server awards fallback players and scores actual picks separately from scheduling. Before changing selection, 100000 auctions reached only 157/269 Current and 132/209 historical identities in live premium offers. All appeared including fallback. Target at least 20% relative reduction in consecutive visible overlap per era while retaining mean acquired rating within three points, no invalid squads. Thin 14-player positions can require the entire pool in six-manager games.

Run node scripts/diversity.js 100000 > /tmp/run.json then node scripts/diversity-report.js /tmp/run.json before at this commit. Use after at scheduler 3. Seed 72519. Each settings cell tracks its own preceding game.

## Scheduler 3

The pool, rule version, acquisition prices, fit deductions and final scoring stay at v2. The new scheduler shuffles secondary moves, randomizes which CB bucket gets each member of a rating pair and retains rejection sampling for nonadjacent CBs. It samples without replacement by exponential race. Premium weight scales with fit-adjusted rating, doubling about every 3.8 Current or 4.5 historical points. Limited evidence multiplies weight by 0.92. One preceding same-era, same-format Play Again game multiplies weight by 0.055 for visible names (live lots and actual awards). No history is shared between rooms. A fresh start from the hub resets this preference. The ready screen stores one schedule and at most 154 identities (11 groups of up to eight offers plus six awards). No history or seed is projected during play. Saved groups continue to drive older games. A finished v3 replay records the exact inventory and recent list. Use dd71f30 for the old generator.

Offers must leave enough reserves no stronger than the weakest adjusted offer. Competitive penalties bias toward weaker candidates, Casual and completion toward stronger ones. The normal target gaps are 7/3/1, reduced for feasibility and relaxed in 22% of draws for wider access. With penalties on, mean Competitive/Casual gaps are 5.86/2.65 Current and 6.74/3.12 historical. The strongest reserve ties the weakest offer in 10.0%/14.9% and 5.3%/9.9% of these groups respectively. The guide describes typical outcomes.

## Local calibration

Each run exercised all 960 settings cells with 50,000 games per era, seven randomized bot styles, passing and expired opportunities. Seed 72519 initializes each run. Decisions change the sequence of later random calls, so these are distribution comparisons. The intermediate 100k trial used temperatures 3 and 4. Overlap dropped to 9.02% and 11.43%, but Marquinhos reached 21,772 live appearances. The final 5.5 and 6.5 settings reduced that concentration while preserving the quality target.

|Measure|Current before|Current after|Peak before|Peak after|
|---|---:|---:|---:|---:|
|Live premium identities|157|265|132|204|
|Including awards|269|269|209|209|
|Visible overlap|37.83%|7.07%|43.66%|10.17%|
|Top scheduled repeat|39.65%|9.15%|45.15%|11.74%|
|Distinct visible per game|33.32|33.84|33.93|34.73|
|Distinct slot sequences|25102|25100|25095|25105|
|Mean live rating|86.51|85.48|94.09|92.72|
|Mean acquired value|85.96|85.03|93.27|92.00|
|Mean squad score|85.01|83.79|92.22|90.55|
|Budget spent|89.67%|89.33%|89.09%|88.51%|
|Penalty share of picks|6.99%|7.08%|7.08%|7.35%|

Overlap counts visible identities also visible in the prior game divided by all current visible identities across 49,520 pairs per era. Top repeat tests the highest raw rating scheduled per group against prior visible players, including lots skipped after sellout. CSV premium and reserve mean scheduled, shown means live, fallback means awarded. Position and five-point bins in the JSON use primary roles and raw ratings. Nine bottom-end profiles appear only via awards in the final sample. Eight had no scheduled premium, and Heskey had two skipped offers. The reserve constraint intentionally prevents a lone weakest player from headlining a group. No adjacent CBs occurred. First-slot totals combine both formats, with GK common to both and two CBs in XI. Each run completed 400,000 squads and 3.2 million acquisitions with zero duplicate, illegal, negative-balance or incomplete outcomes. Reproduced 5,264 schedules per run.

|Current centre back|Rating|Live before|Live after|
|---|---:|---:|---:|
|Marquinhos|91|17889|16773|
|Cubarsí|90|20581|16395|
|Nathan Collins|87|17638|13397|
|Van Dijk|85|12991|9815|
|Gabriel Magalhães|85|12906|9766|
|Rüdiger|84|10627|7509|
|Saliba|84|10772|7195|
|Bastoni|82|39|4489|
|Araújo|82|30|4456|
|Dias|81|0|2781|

Gabriel and Saliba were already eligible. Their totals fall as exposure spreads, remaining close to comparable grades. The largest correction is below their old cutoff. Ratings reflect the frozen sources, including defensive counting bias. Collins (241 minutes, 8.6% form weight), Marquinhos (149, 5.3%) and Saliba (180, 6.5%) mainly reflect their priors. Gabriel has 1440 sampled minutes and his 43% form weight brings a 90.24 prior down to 85. These are review flags rather than strong grounds to rewrite priors. No name-specific scheduler weights apply.

Strategy wins are fractional for ties. Current stars and patient entries win 41.27% and 40.73% respectively. Historical patient wins 40.47% versus stars at 30.43%. Thrifty remains weak (13.27% and 15.26%). See both JSON files for every numerator and denominator. These synthetic policies are uneven, particularly after the historical shift toward patience. Human balance remains a playtest question.

Run npm test, node scripts/auction-data.js, node scripts/auction-sim.js 960 and node scripts/auction-load.js 100 locally. With disposable DATA_DIR and PORT=3444 run node server.js, then python scripts/auction-onboarding.py and python scripts/auction-practice.py (the latter writes screenshots, use a temporary working directory with an audit folder). Keep the large simulations local.

Local validation on Node 24.24.0 passed 53 tests. Chromium 158, Firefox 153 and WebKit 26.5 passed three-manager onboarding, pause and pace controls, claims, penalty, results, refresh and rematch. Tested 360, 390 and 430px live, plus 375, 768 and 1440px presets. All engines checked 478 initials, 171 local photo profiles and an intentionally stalled then failed image. Another 38 profile mappings are remote and 269 have no photo. Chromium practice additionally exercised delayed acknowledgements, outbid handling and automatic completion. These are emulated viewports.
