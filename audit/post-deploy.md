# Local verification of Footy Rumble 2.0

Base 446e32b0a20381d804f8059c8b788aa91a099108. Node 24.24.0, npm 11.21.3, Linux, Chromium 158.0.8127.0. The Render instance and its deployed SHA were not probed. No scoring changes.

## Protocol and persistence

Create and join return a code and a private bearer secret. Resume associates a new socket with the same manager. Multiple sockets may share one manager. Protect local storage and the snapshot directory accordingly. Room messages are per viewer. Settings and start are host actions in the lobby. XI uses pick with the current deadline and host next after all picks. The other games use answer with a changing nonce, play and reveal phases, then finished. Hub clears game and draft state while keeping managers and options. Kick removes a manager and endRoom deletes the snapshot entry. A single 100 ms server poll handles expiry. Clients estimate server time from room updates. Synchronous whole-store JSON replacement makes large room counts a scaling risk. Restart tests preserve the same directory. render.yaml declares no persistent disk.

## Regressions

* Two tabs in different rooms shared only the last localStorage entry. Refreshing the first lost its manager. Prefer the matching tab session and keep the browser fallback. Check with tabs.py.
* A manager name of angle brackets around spaces passed validation after bracket removal. Trim again after filtering. Covered in hub.test.js.
* Suggestion matching preserved repeated whitespace while the scoring normalizer collapsed it. Align fold in client.js. Covered in tabs.py.

## Interpreting the tests

Run from the repository root. Set CHROME to the installed executable for Playwright. Use a 240 second timeout per command. Audit servers use temporary directories. The game configuration matrix is in-process. The journeys use real WebSockets and a seeded child clock with polling accelerated for the long run. The default stress script exercises ordinary polling with simulated time. Journey checkpoints report rooms, games, acknowledged requests attempted, resumes and Linux server RSS. The six-manager kick scenario finishes with five. The two sequences alternate XI/higher/who/higher/higher and who/XI/higher/higher/who. The load mode measures a single wave through reveal, not sustainable throughput.

The comparison table below uses 100 ten-question series per filter pair, seed 1714. Gap is the difference divided by the larger displayed value. Repetition is relative to the preceding round. The All row combines leagues and the all row combines stat types. The difficult keeper and passing questions deserve user testing. Numerical closeness cannot establish whether a football fan can infer the answer. The CSV snapshot has 2,176 profiles and 2,136 distinct normalized names. Draft has 212 profiles. Same-name records can represent transfers or different people. Quiz eligibility is 202 draft and 1,140 CSV profiles. No new football facts were imported.

```text
group n p10 median p90 near<=5% per90 repeatPlayer repeatMetric higher (%)
All 5000 7.25 28.57 81.82 4.94 42.62 0.00 0.00 49.76
overall 30000 7.47 28.57 80.00 4.75 42.85 0.00 0.00 49.70
all 6000 7.29 28.00 75.00 4.87 44.50 0.00 0.00 50.57
r1 3000 14.29 54.84 100.00 1.93 44.40 0.00 0.00 48.93
All/all 1000 7.15 26.32 76.96 5.30 42.40 0.00 0.00 48.10
r2 3000 14.29 57.14 100.00 1.97 44.10 0.00 0.00 50.47
r3 3000 9.35 35.07 82.76 3.47 42.97 0.00 0.00 50.37
r4 3000 9.16 35.06 81.48 3.33 43.77 0.00 0.00 48.67
r5 3000 7.19 26.89 66.67 5.37 41.80 0.00 0.00 49.20
r6 3000 7.49 26.46 64.67 4.60 42.03 0.00 0.00 49.60
r7 3000 6.30 21.24 51.61 6.53 41.37 0.00 0.00 50.77
r8 3000 6.49 22.22 54.84 6.07 41.77 0.00 0.00 49.87
r9 3000 5.72 18.67 47.98 7.37 42.77 0.00 0.00 50.17
r10 3000 6.13 18.31 50.00 6.87 43.50 0.00 0.00 49.00
attack 6000 12.42 45.56 100.00 1.80 40.00 0.00 0.00 50.25
All/attack 1000 11.76 46.67 100.00 1.50 40.50 0.00 0.00 53.40
passing 6000 6.48 26.43 75.21 6.40 43.78 0.00 0.00 48.62
All/passing 1000 6.67 28.57 75.99 6.70 44.60 0.00 0.00 49.70
defense 6000 7.69 28.13 68.55 4.02 48.73 0.00 0.00 50.35
All/defense 1000 7.51 27.27 71.43 4.00 50.10 0.00 0.00 51.00
keeper 6000 6.25 20.09 60.57 6.67 37.22 0.00 0.00 48.73
All/keeper 1000 6.17 20.00 64.50 7.20 35.50 0.00 0.00 46.60
Premier League 5000 7.38 28.90 80.00 4.52 42.76 0.00 0.00 48.86
Premier League/all 1000 7.01 27.17 75.08 4.70 45.50 0.00 0.00 50.60
Premier League/attack 1000 12.50 46.15 100.00 1.80 37.80 0.00 0.00 50.70
Premier League/passing 1000 6.27 25.39 73.01 6.50 46.50 0.00 0.00 44.50
Premier League/defense 1000 7.47 28.13 72.62 5.00 47.40 0.00 0.00 49.30
Premier League/keeper 1000 6.80 23.08 66.82 4.60 36.60 0.00 0.00 49.20
La Liga 5000 7.37 28.57 80.00 4.92 43.20 0.00 0.00 48.78
La Liga/all 1000 7.27 29.09 75.00 4.90 46.20 0.00 0.00 50.20
La Liga/attack 1000 13.23 48.48 100.00 1.40 41.70 0.00 0.00 45.70
La Liga/passing 1000 7.11 28.10 80.00 5.10 41.20 0.00 0.00 46.90
La Liga/defense 1000 7.93 28.57 68.93 4.00 47.60 0.00 0.00 52.70
La Liga/keeper 1000 5.36 18.40 50.00 9.20 39.30 0.00 0.00 48.40
Bundesliga 5000 7.10 28.87 80.00 5.22 42.98 0.00 0.00 50.60
Bundesliga/all 1000 7.36 28.57 76.07 5.20 44.50 0.00 0.00 50.70
Bundesliga/attack 1000 12.45 42.86 100.00 2.50 38.90 0.00 0.00 51.80
Bundesliga/passing 1000 5.88 25.00 69.50 8.10 42.60 0.00 0.00 51.50
Bundesliga/defense 1000 7.69 28.57 67.74 4.40 50.80 0.00 0.00 50.80
Bundesliga/keeper 1000 5.92 23.62 75.00 5.90 38.10 0.00 0.00 48.20
Serie A 5000 8.06 28.57 80.54 4.18 42.46 0.00 0.00 50.48
Serie A/all 1000 7.69 28.29 77.26 4.60 43.70 0.00 0.00 53.70
Serie A/attack 1000 14.29 48.46 100.00 1.20 42.30 0.00 0.00 50.00
Serie A/passing 1000 7.25 28.78 80.54 5.20 42.40 0.00 0.00 50.40
Serie A/defense 1000 8.26 27.27 68.13 3.80 48.10 0.00 0.00 49.70
Serie A/keeper 1000 6.80 20.00 50.00 6.10 35.80 0.00 0.00 48.60
Ligue 1 5000 7.60 28.50 76.92 4.72 43.06 0.00 0.00 49.74
Ligue 1/all 1000 7.49 28.57 72.17 4.50 44.70 0.00 0.00 50.10
Ligue 1/attack 1000 10.42 42.86 100.00 2.40 38.80 0.00 0.00 49.90
Ligue 1/passing 1000 6.16 25.00 75.00 6.80 45.40 0.00 0.00 48.70
Ligue 1/defense 1000 8.37 28.57 66.67 2.90 48.40 0.00 0.00 48.60
Ligue 1/keeper 1000 6.84 20.00 61.78 7.00 38.00 0.00 0.00 51.40
```

## Execution log

Columns give run label, command, exit status and elapsed milliseconds. Initial browser invocation used a broken system launcher. Subsequent runs used CHROME=/tmp/chromium. The tabs, names and fold failures are pre-fix reproductions. The mobile rerun used MOBILE=1. The first journey used ordinary polling before the final input fixes. The repeat used accelerated polling after fixes. Local scratch variants have been omitted.

```text
install npm ci --no-audit --no-fund --fetch-retries=1 0 5936ms
browser python -u audit/browser.py 1 1568ms
sample node audit/sample.js 0 3440ms
base npm test 0 6791ms
stress node audit/stress.js 0 45790ms
deep node audit/deep.js 0 7436ms
tabs python -u audit/tabs.py 1 7562ms
chrome python -u audit/browser.py 0 51569ms
names node --test --test-name-pattern=two live sockets test/hub.test.js 1 1030ms
fold python -u audit/tabs.py 1 2959ms
finaltabs python -u audit/tabs.py 0 5594ms
final npm test 0 7994ms
bounded node --max-old-space-size=256 audit/journeys.js --load 0 2045ms
check npm test 0 8521ms
finalstress node audit/stress.js 0 51295ms
finalbrowser python -u audit/browser.py 0 54160ms
measured node audit/deep.js 0 12948ms
edges node audit/journeys.js --edges 0 839ms
syntax2 bash -c for f in *.js games/*.js public/*.js scripts/*.js test/*.js audit/*js; do node --check "$f" || exit 1; done 0 1851ms
journeys node audit/journeys.js 0 181191ms
repeat node audit/journeys.js 0 67028ms
finalmobile python -u audit/browser.py 0 42229ms
10 50 1456 13 VmRSS:	  103792 kB
20 100 2868 20 VmRSS:	  105040 kB
30 150 4312 25 VmRSS:	  105864 kB
40 200 5723 41 VmRSS:	  106520 kB
50 250 7129 54 VmRSS:	  107632 kB
60 300 8577 65 VmRSS:	  108648 kB
70 350 9989 73 VmRSS:	  110820 kB
80 400 11462 92 VmRSS:	  112016 kB
90 450 12922 100 VmRSS:	  136020 kB
100 500 14365 114 VmRSS:	  143812 kB
baseline VmRSS:	   94492 kB
reveal ms 237.55019500000003 VmRSS:	  103288 kB
closed VmRSS:	  103348 kB 110
{
  sessions: 100,
  managers: 400,
  rounds: 411,
  draws: 21,
  requests: 2848,
  resumes: 5,
  stderr: ''
}
```
