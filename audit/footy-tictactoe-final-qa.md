# Game 04 phase 2 acceptance

Started from GitHub PR 5 at 8ba1a0e762564c75b673bad2a6e55cbf89613a56. Inventory included server.js, controls.js, storage.js, public client, index and styles, game module, 11footy extract, importer, grid browser journey, four test files and three original audits. Baseline 18/18 passed. Original mean square counts were 13.70, 7.22 and 5.03. No changes to XI scoring or quiz and survival game rules.

## Reproduction

- Run npm ci and npm test. Node 24.24.0 passed 25/25 in 7.39 seconds including all three earlier games, malformed packets, alias boundaries, historical pairs, media references, room isolation, recovery, series, queue, host transfer and replay.
- Run node scripts/grid-sim.js, node scripts/grid-load.js and node --expose-gc scripts/grid-bench.js. See [stress measurements](footy-tictactoe-stress.md).
- Install Python Playwright with Chromium, Firefox, WebKit and their system dependencies. Run python scripts/grid-browser.py. GRID_CHROME may select a compatible headless shell. Run python scripts/grid-image-check.py public/portraits/3936.jpg. See [browser evidence](footy-tictactoe-ui-ux.md).
- See [career sources](footy-tictactoe-dataset-v2.md), [photo coverage](footy-tictactoe-images.md) and [rules](footy-tictactoe-logic-v2.md).

The recovery test starts a real server, uses simultaneous tabs and concurrent duplicate packets, restarts on the same snapshot during pause, resumes after each claim and win, and verifies rotation. It tests expiration after restart with an overdue snapshot deadline. An earlier harness captured the next presence broadcast before a move. It now waits for the actual board update. Host succession is tested with the shared clock function. A rejected search during pause initially reduced the allowance to seven. The limiter now runs after state checks, and the shared-session test accepts exactly eight out of ten.

## Release decision

Suitable for private non-commercial playtesting. No production branch merge or deployment. Remaining gaps include incomplete historical records, name variants, image identity errors possible with automated matching, external image availability, no official club marks, no manager or trophy data and no hosted capacity guarantee. No commercial clearance. JSON snapshots need a persistent disk and one process. Pending grid updates may be lost if the process is killed before a batched write. Back up the store before any hosting change.
