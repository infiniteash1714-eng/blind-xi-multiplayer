# Career verification and licensing

Baseline 8ba1a0e contains 10,287 players (4,468 with multiple teams), 60 clubs and 29 international teams. The revised extract has 10,288 players, 4,470 multi-team records and the same 89 criteria. No trophy or manager associations are inferred.

Eric Cantona now qualifies for France, Marseille, Bordeaux on loan and Manchester United. Fourteen previously absent links were added across eight other records.

| Player | Added senior appearances |
|---|---|
| Thierry Henry | Monaco, Juventus |
| Dennis Bergkamp | Ajax, Inter, Netherlands |
| Zinedine Zidane | Bordeaux, Juventus |
| Ronaldo Nazário | PSV, Barcelona |
| Luís Figo | Sporting CP, Barcelona |
| Andrea Pirlo | Inter |
| Samuel Eto'o | Real Madrid |
| Gareth Bale | Southampton |

See [original import](footy-tictactoe-dataset.md) for the pinned CSV and archive hash. The builder now applies scripts/careers.js. Identity and source revision references are in data/careers.json. Historical checks compare reviewed senior lists against the engine's pair lookup for each listed team and every other selected club. There were 309 positive and 5,909 negative directional cases. This is a regression oracle based on the same review used to supplement the data. Reverse pairs may repeat. The sample is 24 careers, not thousands of independent biographies. A negative means absent from that reviewed career at the snapshot date. Loan appearances qualify. Youth, B teams, nationality alone and contracts without appearances do not. The stress and generator tests exercise other players from the appearance extract. Unreviewed careers may have missing spells, namesakes or split IDs, especially before 2001.

## Rights boundaries

- [11footy](https://github.com/fm-devlab/11footy-dataset/blob/main/LICENSE) CC BY-NC 4.0 covers the original extract and remains a blocker for monetising the combined database. It supplies 10,287 base records. Replacing the source would require rebuilding memberships and rechecking the ID crosswalk.
- Wikidata item identifiers come from open structured data (CC0). The historical supplement records individual factual links with Wikipedia contributor attribution through the revisions below. No article prose or tables are bundled. Review the applicable Wikipedia [CC BY-SA terms](https://creativecommons.org/licenses/by-sa/4.0/) before repurposing any expression.
- [Photo licences](footy-tictactoe-images.md) are per file. Flags are from flag-icons 7.9.0 with the original MIT notice. No official club marks of uncertain status were copied. Unverified assets are excluded.

## Reviewed sources

- [Eric Cantona](https://en.wikipedia.org/w/index.php?oldid=1392676332) · [Q170328](https://www.wikidata.org/wiki/Q170328)
- [Thierry Henry](https://en.wikipedia.org/w/index.php?oldid=1390752973) · [Q45901](https://www.wikidata.org/wiki/Q45901)
- [Dennis Bergkamp](https://en.wikipedia.org/w/index.php?oldid=1390165440) · [Q185389](https://www.wikidata.org/wiki/Q185389)
- [Zinedine Zidane](https://en.wikipedia.org/w/index.php?oldid=1391051804) · [Q1835](https://www.wikidata.org/wiki/Q1835)
- [Ronaldinho](https://en.wikipedia.org/w/index.php?oldid=1392918199) · [Q39444](https://www.wikidata.org/wiki/Q39444)
- [Ronaldo (Brazilian footballer)](https://en.wikipedia.org/w/index.php?oldid=1391942797) · [Q529207](https://www.wikidata.org/wiki/Q529207)
- [David Beckham](https://en.wikipedia.org/w/index.php?oldid=1390612623) · [Q10520](https://www.wikidata.org/wiki/Q10520)
- [Luís Figo](https://en.wikipedia.org/w/index.php?oldid=1390279605) · [Q483145](https://www.wikidata.org/wiki/Q483145)
- [Kaká](https://en.wikipedia.org/w/index.php?oldid=1392465393) · [Q531814](https://www.wikidata.org/wiki/Q531814)
- [Andrea Pirlo](https://en.wikipedia.org/w/index.php?oldid=1392867867) · [Q43926](https://www.wikidata.org/wiki/Q43926)
- [Zlatan Ibrahimović](https://en.wikipedia.org/w/index.php?oldid=1391208296) · [Q46896](https://www.wikidata.org/wiki/Q46896)
- [Wayne Rooney](https://en.wikipedia.org/w/index.php?oldid=1392194926) · [Q266613](https://www.wikidata.org/wiki/Q266613)
- [Didier Drogba](https://en.wikipedia.org/w/index.php?oldid=1390387671) · [Q48892](https://www.wikidata.org/wiki/Q48892)
- [Samuel Eto'o](https://en.wikipedia.org/w/index.php?oldid=1390420003) · [Q1255625](https://www.wikidata.org/wiki/Q1255625)
- [Arjen Robben](https://en.wikipedia.org/w/index.php?oldid=1391069961) · [Q43913](https://www.wikidata.org/wiki/Q43913)
- [Franck Ribéry](https://en.wikipedia.org/w/index.php?oldid=1390493679) · [Q1918](https://www.wikidata.org/wiki/Q1918)
- [Gareth Bale](https://en.wikipedia.org/w/index.php?oldid=1389192210) · [Q184586](https://www.wikidata.org/wiki/Q184586)
- [Luka Modrić](https://en.wikipedia.org/w/index.php?oldid=1392415854) · [Q483837](https://www.wikidata.org/wiki/Q483837)
- [Sergio Ramos](https://en.wikipedia.org/w/index.php?oldid=1390525861) · [Q483309](https://www.wikidata.org/wiki/Q483309)
- [Ángel Di María](https://en.wikipedia.org/w/index.php?oldid=1391248973) · [Q251683](https://www.wikidata.org/wiki/Q251683)
- [Neymar](https://en.wikipedia.org/w/index.php?oldid=1392850107) · [Q142794](https://www.wikidata.org/wiki/Q142794)
- [Lionel Messi](https://en.wikipedia.org/w/index.php?oldid=1391741001) · [Q615](https://www.wikidata.org/wiki/Q615)
- [Cristiano Ronaldo](https://en.wikipedia.org/w/index.php?oldid=1392979584) · [Q11571](https://www.wikidata.org/wiki/Q11571)
- [Kylian Mbappé](https://en.wikipedia.org/w/index.php?oldid=1392806510) · [Q21621995](https://www.wikidata.org/wiki/Q21621995)
