# Game 04 verification · 23 December 2026

Base feat/v2.1-gameplay-ui-reliability-overhaul at 25d90395861010dd498d78d45013f60bddafffbe. During inspection the v2.2 branch matched main at c5183e4803b9f8e780e09615e5325a90cba6025b with no separate simulator changes. This branch isolates Game 04.

## Local execution

- Node 24.24.0, npm ci, npm test. All 18 tests passed in 9.90 seconds. This includes legacy XI, Higher / Lower and Who Am I, pause boundaries, snapshot recovery and cleanup.
- 10,000/10,000 seeded boards passed six distinct headers, nine matched identities, difficulty bounds and rolling history checks. Mean generation took 0.413 ms. Mean eligible answers per square were 13.70 Casual, 7.22 Standard and 5.03 Expert. All eight lines, full-board majority, misses, repeated players, malformed values, invalid IDs, duplicates and the exact deadline were exercised.
- Real Socket.IO rooms of 2–6 managers exercised host-only start, cross-room session mismatch, stripped angle brackets in names, spectator denial, pause, duplicate session resume with unchanged deadline, replay rejection and an eight-of-ten search budget. Queue and three-win rotation were exercised directly in the engine. A local burst of 200 sync acknowledgements took 66.5 ms. This measures lightweight events, not sustained gameplay capacity.
- Python Playwright with Chromium headless shell, Firefox and WebKit. Each passed a two-context match using touch, keyboard selection, confirmation, pause/resume, page refresh with a retained claim, three highlighted winning cells and return to hub. Board overflow and header widths checked at 360×740, 390×844, 768×1024 and 1440×900. Reduced motion enabled. This checks the finished highlight, not animation quality on physical phones. Reproduce with Python Playwright, installed browser binaries and system dependencies, then run `python scripts/grid-browser.py`. GRID_CHROME can point to a local Chromium executable.
- `node --expose-gc scripts/grid-bench.js` measured 407 ms module load including indexes, 68 MiB RSS after loading and 89 MiB after 10,000 timeout games and GC. Median search 0.286 ms, p95 3.014 ms across 3,000 local calls. These are isolated engine figures on a shared worker. No Render deployment or hosted load test.

## Recommendation

Private non-commercial playtesting. Check historical coverage with friends. Source omissions, nicknames and short names can affect valid guesses. Review the 12-miss limit with hosts. No manager, trophy, rarity scoring or post-match answer bank. Host succession uses the shared room code and was not timed end to end in the grid browser journey.
