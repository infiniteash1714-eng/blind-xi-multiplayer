# Photo provenance and coverage

The first scan queried 10,287 baseline players in batches of 50. A reviewed Wikipedia and Wikidata crosswalk includes the additional Cantona record. All 10,288 IDs were considered. 2,864 have a thumbnail (27.84%), including 1,771 of 4,470 multi-team players. 7,424 use silhouettes. Of these, 1,902 failed identity checks after accounting for reviewed overrides. The rest include missing, unsupported or restricted images.

The match is automated. Require an exact normalized article title, football occupation description, matching birth year, unique source name/year combination and a Wikidata item. The 24 reviewed records use article and item IDs plus career context instead. One photo per item. This does not independently prove who appears in every frame. Some photos are action scenes. Do not infer endorsement.

All images come from Wikimedia Commons. Read the individual creator, source and licence in data/player-images.json, linked in search, expanded cards and alternatives. The pipeline accepts JPEG thumbnails with creator, HTTPS file and licence links, bounded dimensions and no restriction tag. It excludes unclear permissions and unknown authors. Thumbnails retain their individual terms. They are displayed in circular frames using CSS, with no re-encoding or generated faces. Credit must travel with redistributions. Publicity rights and underlying game data restrictions remain separate.

Run from the project root with Node 24 using `node scripts/build-player-images.js --discover --photos`. The private .image-cache directory contains resumable query responses, identity decisions, skipped IDs and transient error logs. Queries are serialized with 1.1s minimum spacing per run, up to three attempts and backoff. Set IMAGE_CACHE to a new folder to refresh upstream changes. Review removed.json before using --accept-removals. After review run `node scripts/cache-grid-stars.js --refresh` for the small local set and regenerate its credits. No Wikimedia requests occur at server startup.

## Licence totals

- CC BY 1.0 — 1
- CC BY 2.0 — 328
- CC BY 2.5 — 22
- CC BY 3.0 — 122
- CC BY 4.0 — 136
- CC BY-SA 1.0 — 5
- CC BY-SA 2.0 — 239
- CC BY-SA 2.5 — 7
- CC BY-SA 3.0 — 969
- CC BY-SA 4.0 — 750
- CC0 — 285

## Local thumbnail credits

Files in public/portraits are unmodified Commons thumbnails. Their names are stable player IDs. All other photos use lazy remote thumbnails. See the linked file for its original title and attribution history.

| File | Creator | Source | Licence |
|---|---|---|---|
| cantona.jpg | James Boyes | [Eric Cantona](https://commons.wikimedia.org/wiki/File:CantonaCosmosAugust52011.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| 36141.jpg | Web Summit | [Thierry Henry](https://commons.wikimedia.org/wiki/File:Thierry_Henry_%2851649035951%29_%28cropped%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| 37052.jpg | Kieran Clarke | [Dennis Bergkamp](https://commons.wikimedia.org/wiki/File:Dennis_Bergkamp_2014_%28cropped%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| 34571.jpg | Tasnim News Agency | [Zinedine Zidane](https://commons.wikimedia.org/wiki/File:Zinedine_Zidane_by_Tasnim_03.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 32232.jpg | Web Summit | [Ronaldinho](https://commons.wikimedia.org/wiki/File:2019_-_Press_conferences_-_Day_1_ENX_6950_%2849019873887%29_%28cropped%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| 35226.jpg | Lula Oficial | [Ronaldo (Brazilian footballer)](https://commons.wikimedia.org/wiki/File:12.12.2025_%E2%80%93_Cerim%C3%B4nia_de_lan%C3%A7amento_do_SBT_News_-_54980664160_%28cropped2%29.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 34457.jpg | Soccer Aid for Unicef | [David Beckham](https://commons.wikimedia.org/wiki/File:David_Beckham_UNICEF_%28cropped2%29.jpg) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| 34576.jpg | http://www.postproduktie.nl | [Luís Figo](https://commons.wikimedia.org/wiki/File:Luis_Figo-2009.jpg) | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/) |
| 36372.jpg | Евгений Асмолов | [Kaká](https://commons.wikimedia.org/wiki/File:Kak%C3%A1_visited_Stadium_St._Petersburg.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| 4171.jpg | Clément Bucco-Lechat | [Andrea Pirlo](https://commons.wikimedia.org/wiki/File:20150616_-_Portugal_-_Italie_-_Gen%C3%A8ve_-_Andrea_Pirlo_%28cropped%29.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| 4060.jpg | Colleen Sturtevant | [Zlatan Ibrahimović](https://commons.wikimedia.org/wiki/File:Zlatan_Ibrahimovi%C4%87_nyc.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 5012.jpg | All-Pro Reels from District of Columbia, USA | [Wayne Rooney](https://commons.wikimedia.org/wiki/File:Wayne_Rooney_%2850121495731%29_%28cropped%29.jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) |
| 4007.jpg | Y.Leclercq© | [Didier Drogba](https://commons.wikimedia.org/wiki/File:Didier_Drogba_%282019%29_%28cropped2%29.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 24724.jpg | BACHELOR45 | [Samuel Eto'o](https://commons.wikimedia.org/wiki/File:Sammuel_Eto%27o_Fils_02.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 2207.jpg | Sven Mandel | [Arjen Robben](https://commons.wikimedia.org/wiki/File:2019147183036_2019-05-27_Fussball_1.FC_Kaiserslautern_vs_FC_Bayern_M%C3%BCnchen_-_Sven_-_1D_X_MK_II_-_0196_-_B70I8495_%28cropped%29.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 1754.jpg | Sven Mandel | [Franck Ribéry](https://commons.wikimedia.org/wiki/File:Franck_Ribery_2019_%28cropped%29.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 3815.jpg | Tasnim News Agency | [Gareth Bale](https://commons.wikimedia.org/wiki/File:2022_FIFA_World_Cup_United_States_1%E2%80%931_Wales_-_%2832%29_%28cropped%29.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 3812.jpg | Ronnie Macdonald | [Luka Modrić](https://commons.wikimedia.org/wiki/File:Luka_Modri%C4%87_2010_2.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| 3807.jpg | Real Madrid | [Sergio Ramos](https://commons.wikimedia.org/wiki/File:Sergio_Ramos_Interview_2021_%28cropped%29.jpg) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| 5093.jpg | Кирилл Венедиктов | [Ángel Di María](https://commons.wikimedia.org/wiki/File:NIG-ARG_%285%29.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| 3937.jpg | Bahia Notícias | [Neymar](https://commons.wikimedia.org/wiki/File:Neymar_ney_%28cropped%29_version_2.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| 3936.jpg | www.realvalladolid.es | [Lionel Messi](https://commons.wikimedia.org/wiki/File:Lionel_Messi_vs_Valladolid.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 3814.jpg | Антон Зайцев | [Cristiano Ronaldo](https://commons.wikimedia.org/wiki/File:Ronaldo_in_2018.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| 6071.jpg | Антон Зайцев | [Kylian Mbappé](https://commons.wikimedia.org/wiki/File:Kylian_Mbapp%C3%A9_World_Cup_Trophy.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

## Coverage by birth cohort and selected team

Birth cohorts approximate era. International rows count actual team appearances and overlap with club rows.

| Cohort or team | Photos | Players |
|---|---:|---:|
| Unknown year | 2 | 2947 |
| 1930s | 0 | 2 |
| 1950s | 0 | 1 |
| 1960s | 44 | 171 |
| 1970s | 399 | 1362 |
| 1980s | 1061 | 2524 |
| 1990s | 1100 | 2473 |
| 2000s | 258 | 808 |
| Leverkusen | 89 | 249 |
| Wolfsburg | 71 | 287 |
| Dortmund | 64 | 246 |
| Gladbach | 68 | 253 |
| Bayern | 66 | 213 |
| Hamburg | 75 | 229 |
| Bremen | 97 | 249 |
| Stuttgart | 91 | 280 |
| Schalke | 90 | 287 |
| Frankfurt | 65 | 257 |
| Lille | 81 | 293 |
| Arsenal | 93 | 210 |
| Napoli | 83 | 192 |
| Athletic | 26 | 190 |
| FC Porto | 59 | 268 |
| Atlético | 65 | 282 |
| Real Madrid | 81 | 228 |
| Monaco | 115 | 328 |
| Liverpool | 106 | 242 |
| Juventus | 122 | 273 |
| Benfica | 64 | 297 |
| Barcelona | 89 | 260 |
| AS Roma | 120 | 318 |
| Chelsea | 99 | 261 |
| Man City | 82 | 237 |
| Ajax | 120 | 265 |
| PSG | 93 | 297 |
| Sporting | 65 | 293 |
| Lazio | 82 | 265 |
| Man United | 109 | 227 |
| Valencia | 72 | 289 |
| Sevilla | 89 | 339 |
| PSV | 85 | 235 |
| Lyon | 102 | 270 |
| Villarreal | 83 | 310 |
| Leicester | 61 | 164 |
| Spurs | 111 | 257 |
| Nice | 82 | 326 |
| RB Leipzig | 25 | 110 |
| Inter | 123 | 298 |
| Atalanta | 104 | 305 |
| Rennes | 129 | 351 |
| Marseille | 115 | 372 |
| Milan | 117 | 291 |
| Newcastle | 98 | 219 |
| Real Sociedad | 56 | 203 |
| Aston Villa | 124 | 246 |
| Betis | 50 | 297 |
| Fiorentina | 123 | 350 |
| West Ham | 137 | 289 |
| Crystal Palace | 69 | 167 |
| Brighton | 37 | 111 |
| Torino | 86 | 288 |
| Everton | 91 | 228 |
| Bordeaux | 79 | 234 |
| Southampton | 79 | 219 |
| Wolves | 48 | 167 |
| Fulham | 116 | 254 |
| Udinese | 86 | 301 |
| Parma | 101 | 331 |
| Scotland | 17 | 47 |
| England | 113 | 191 |
| Wales | 18 | 47 |
| Uruguay | 22 | 64 |
| Argentina | 53 | 156 |
| Austria | 24 | 64 |
| Belgium | 34 | 88 |
| France | 99 | 174 |
| Switzerland | 41 | 84 |
| Netherlands | 83 | 141 |
| Germany | 61 | 179 |
| Sweden | 32 | 70 |
| Norway | 12 | 40 |
| Denmark | 54 | 92 |
| Italy | 130 | 232 |
| Brazil | 28 | 175 |
| Japan | 24 | 50 |
| Spain | 72 | 207 |
| Poland | 24 | 54 |
| Portugal | 31 | 143 |
| Colombia | 22 | 53 |
| Croatia | 27 | 75 |
| South Korea | 10 | 19 |
| Nigeria | 41 | 75 |
| Serbia | 35 | 84 |
| Ghana | 20 | 62 |
| Morocco | 36 | 80 |
| Ivory Coast | 26 | 87 |
| Senegal | 33 | 92 |

## Delivery checks

Five direct JPEG samples (Messi, Cristiano Ronaldo, Cantona, Mbappé and Ronaldo Nazário) all returned HTTP 200, 22,189–31,100 bytes in 2.06–3.14 seconds each from the worker. No Cache-Control header was observed on those remote samples. The local set uses one-day HTTP caching. Browser caching of external images is upstream-dependent. The Chromium image check injected 800 ms response delay, repeated a real thumbnail 21 times, aborted a request and returned unsupported content. The 42×42 slot retained its size, the polling timer kept running, attribution rendered and invalid origins produced no request. This did not benchmark a physical mobile network or fetch every remote file.
