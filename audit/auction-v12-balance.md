# Reverse Auction v1.2 • Position order and balance

## Design

The v1.1 engine shuffled position groups. A Full XI has two independent CB slots, so they could be consecutive. ST has only one group, even when several ST cards appear in succession. Each group finishes its voluntary sales and reserves before the next group begins. Breaking up those offers would invalidate the per-group demand count and future price reservations.

The new scheduler reshuffles a completed inventory if adjacent groups have the same label. It makes at most 16 retries and then moves the second CB to the opposite end if necessary. The engine calculates budget holds only after scheduling. Quick 5 still has five different groups. Seed, scheduler version, draw count and final history are available after the game. Old stored games retain their existing groups.

## Reproduction

Run the current script in a clean checkout using Node 22+ and npm ci. For the comparison copy just the same script to a disposable checkout at 3e408974950f9e6ef1b7abd0ae7d16b5527fe533. Use a separate output path.

```sh
VERIFY_DRAW=1 node scripts/auction-sim.js 100000 > release.json
```

The [new run](auction-v12.json) reconstructed all 100,000 schedules independently using their seeds and compared ordered groups including players, reserves, assignment order and holds. This checks deterministic generation. Replay of human decisions also requires the recorded action stream. The baseline ran with the default sampled seed checks and reproduced the [original results](auction-v11.json) exactly after removing the [added instrumentation](auction-v12-baseline.json). Both runs cover 960 combinations, two eras, 2–6 managers, all four budgets, three speeds, both styles, both formats and both penalty options. The harness uses the production engine with virtual deadlines. It skips the human briefing.

## Outcomes

Across 700,000 transitions, adjacent duplicate groups fell from 9,102 (1.30% of transitions, 18.20% of Full XI games) to zero. All 400,000 squads had complete unique slots. All 3,200,000 signings were legal. The run recorded zero rejected-state failures, duplicate awards, duplicate ownership, illegal or incomplete squads, negative balances, shortages or invalid accepted probes. The single set of deterministic player and opponent policies is an engineering comparison. Human outcomes can vary.

|Era|Voluntary offers bought / all signings|Penalty share|Completion count|Average final score|Spend / initial funds|
|---|---:|---:|---:|---:|---:|
|Current|92.760% → 92.765%|6.990% → 6.981%|4006 → 4053|85.0115 → 85.0133|89.648% → 89.593%|
|All-Time|92.322% → 92.308%|7.086% → 7.090%|9460 → 9639|92.2175 → 92.2149|89.077% → 89.065%|

Premium purchase frequency here counts successful voluntary claims of offered players. The score uses the same 70 / 15 / 15 weights, with cash breaking ties. Differences are below 0.01 team points and 0.1 percentage point of spend. Moving the centre-backs away from one another slightly increases the probability of a CB at either end. The stream of subsequent player decisions can vary. No retuning of prices, model grades, penalties, eligibility or scoring was warranted.

|Entry strategy|Current win %|All-Time win %|
|---|---:|---:|
|early|19.51 → 19.16|18.25 → 18.54|
|patient|33.00 → 33.38|34.53 → 34.81|
|balanced|27.19 → 27.33|28.81 → 29.26|
|stars|44.46 → 44.57|39.72 → 39.13|
|thrifty|13.68 → 13.41|14.99 → 14.78|
|attack|21.82 → 21.70|23.04 → 23.18|
|random|15.48 → 15.59|15.65 → 15.12|

Win credit divides ties between winners and uses entries of that strategy as denominator. Star-focused managers still lead both pools.

## Opening positions

Counts by era, v1.1 → v1.2. GK covers both formats. CB includes two Full XI slots.

|Position|Current|All-Time|
|---|---:|---:|
|AM|2298 → 2236|2290 → 2181|
|ATT|5102 → 4941|4960 → 4946|
|CB|4543 → 4971|4500 → 4957|
|CM|2369 → 2253|2242 → 2239|
|DEF|4898 → 5084|5017 → 5009|
|DM|2281 → 2179|2302 → 2294|
|FLEX|4971 → 4996|4961 → 4979|
|GK|7191 → 7245|7275 → 7278|
|LB|2239 → 2220|2285 → 2209|
|LW|2303 → 2216|2246 → 2245|
|MID|5020 → 4968|5083 → 5050|
|RB|2241 → 2257|2287 → 2169|
|RW|2235 → 2253|2229 → 2299|
|ST|2309 → 2181|2323 → 2145|

## Group transition counts

Counts by era, v1.1 → v1.2. GK covers both formats. CB includes two Full XI slots.

|Position|Current|All-Time|
|---|---:|---:|
|AM → CB|4482 → 5076|4590 → 5023|
|AM → CM|2275 → 2118|2247 → 2183|
|AM → DM|2247 → 2233|2365 → 2284|
|AM → GK|2329 → 2223|2302 → 2186|
|AM → LB|2372 → 2184|2274 → 2227|
|AM → LW|2237 → 2216|2214 → 2293|
|AM → RB|2338 → 2265|2209 → 2276|
|AM → RW|2250 → 2268|2271 → 2145|
|AM → ST|2261 → 2209|2245 → 2214|
|ATT → DEF|5044 → 4998|5168 → 4953|
|ATT → FLEX|5101 → 5078|4921 → 4936|
|ATT → GK|4963 → 4931|5026 → 4965|
|ATT → MID|4984 → 5041|4914 → 5058|
|CB → AM|4513 → 4989|4592 → 5029|
|CB → CB|4616 → 0|4486 → 0|
|CB → CM|4595 → 5019|4563 → 4986|
|CB → DM|4520 → 4992|4543 → 4891|
|CB → GK|4562 → 4992|4590 → 4958|
|CB → LB|4595 → 5003|4586 → 5015|
|CB → LW|4446 → 4926|4506 → 4979|
|CB → RB|4559 → 5114|4521 → 5005|
|CB → RW|4461 → 4948|4628 → 5037|
|CB → ST|4527 → 5011|4542 → 4996|
|CM → AM|2338 → 2215|2216 → 2242|
|CM → CB|4422 → 4953|4538 → 4942|
|CM → DM|2352 → 2237|2227 → 2255|
|CM → GK|2204 → 2247|2282 → 2238|
|CM → LB|2233 → 2236|2226 → 2164|
|CM → LW|2321 → 2303|2403 → 2209|
|CM → RB|2289 → 2117|2228 → 2228|
|CM → RW|2298 → 2128|2295 → 2284|
|CM → ST|2237 → 2278|2303 → 2273|
|DEF → ATT|5035 → 4971|4995 → 5061|
|DEF → FLEX|4954 → 4922|5066 → 5048|
|DEF → GK|5013 → 5041|4996 → 5112|
|DEF → MID|4937 → 5053|5002 → 4872|
|DM → AM|2195 → 2183|2260 → 2206|
|DM → CB|4561 → 4983|4653 → 5063|
|DM → CM|2276 → 2252|2226 → 2218|
|DM → GK|2278 → 2340|2298 → 2210|
|DM → LB|2271 → 2258|2250 → 2213|
|DM → LW|2244 → 2224|2244 → 2273|
|DM → RB|2291 → 2148|2261 → 2192|
|DM → RW|2329 → 2246|2225 → 2192|
|DM → ST|2274 → 2232|2302 → 2216|
|FLEX → ATT|4901 → 5064|5012 → 5027|
|FLEX → DEF|5065 → 5026|4971 → 5059|
|FLEX → GK|5026 → 4997|5006 → 4924|
|FLEX → MID|4967 → 5010|4949 → 5015|
|GK → AM|2213 → 2184|2306 → 2199|
|GK → ATT|4993 → 4972|5022 → 5053|
|GK → CB|4569 → 5031|4453 → 5069|
|GK → CM|2305 → 2243|2410 → 2243|
|GK → DEF|4919 → 5022|4870 → 4958|
|GK → DM|2289 → 2162|2234 → 2194|
|GK → FLEX|5004 → 5005|5060 → 4975|
|GK → LB|2231 → 2229|2283 → 2205|
|GK → LW|2283 → 2240|2227 → 2221|
|GK → MID|5092 → 4928|5052 → 5005|
|GK → RB|2269 → 2229|2306 → 2239|
|GK → RW|2290 → 2230|2233 → 2245|
|GK → ST|2280 → 2201|2254 → 2233|
|LB → AM|2291 → 2214|2293 → 2282|
|LB → CB|4636 → 5117|4534 → 5051|
|LB → CM|2150 → 2169|2330 → 2204|
|LB → DM|2229 → 2207|2229 → 2170|
|LB → GK|2306 → 2120|2204 → 2266|
|LB → LW|2353 → 2224|2256 → 2125|
|LB → RB|2214 → 2222|2298 → 2249|
|LB → RW|2288 → 2213|2370 → 2199|
|LB → ST|2245 → 2274|2282 → 2201|
|LW → AM|2319 → 2238|2238 → 2239|
|LW → CB|4545 → 4964|4529 → 4903|
|LW → CM|2242 → 2224|2231 → 2237|
|LW → DM|2329 → 2269|2302 → 2230|
|LW → GK|2290 → 2312|2280 → 2286|
|LW → LB|2230 → 2236|2288 → 2214|
|LW → RB|2209 → 2164|2322 → 2232|
|LW → RW|2275 → 2216|2333 → 2172|
|LW → ST|2300 → 2171|2148 → 2262|
|MID → ATT|4969 → 5052|5011 → 4913|
|MID → DEF|5074 → 4870|4974 → 5021|
|MID → FLEX|4970 → 4999|4992 → 5062|
|MID → GK|4989 → 5020|4993 → 4983|
|RB → AM|2297 → 2323|2286 → 2172|
|RB → CB|4498 → 4855|4570 → 5043|
|RB → CM|2281 → 2205|2221 → 2277|
|RB → DM|2232 → 2256|2244 → 2201|
|RB → GK|2285 → 2187|2298 → 2176|
|RB → LB|2248 → 2289|2292 → 2247|
|RB → LW|2302 → 2198|2300 → 2204|
|RB → RW|2287 → 2253|2215 → 2206|
|RB → ST|2304 → 2245|2287 → 2224|
|RW → AM|2251 → 2184|2250 → 2230|
|RW → CB|4543 → 4961|4532 → 4982|
|RW → CM|2260 → 2321|2283 → 2160|
|RW → DM|2263 → 2250|2259 → 2275|
|RW → GK|2320 → 2199|2185 → 2263|
|RW → LB|2274 → 2111|2310 → 2238|
|RW → LW|2217 → 2230|2295 → 2183|
|RW → RB|2324 → 2329|2258 → 2216|
|RW → ST|2263 → 2198|2314 → 2236|
|ST → AM|2285 → 2234|2269 → 2220|
|ST → CB|4585 → 5089|4615 → 4967|
|ST → CM|2247 → 2196|2247 → 2253|
|ST → DM|2258 → 2215|2295 → 2206|
|ST → GK|2244 → 2146|2265 → 2155|
|ST → LB|2307 → 2234|2206 → 2268|
|ST → LW|2294 → 2223|2309 → 2268|
|ST → RB|2266 → 2155|2310 → 2194|
|ST → RW|2287 → 2245|2201 → 2221|
