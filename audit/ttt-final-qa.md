# Footy Tic-Tac-Toe release review

**Recommendation — ready for review and non-commercial deployment after approval.** Work is isolated on feat/ttt-difficulty-images-qa from main at 12f6f665ad7cd970d774fe228226c3eac567c51f. No production change or Render load test.

## Findings and corrections

- Standard overestimated the usefulness of large pools and early database entries. The new model grades player connections and checks the distribution, independent answers, overlap and recent combinations. [Calibration and extremes](ttt-difficulty-calibration.md) covers 100,000 accepted boards and zero failed requests.
- Source records combined namesakes. The senior career supplement corrects Júlio César's identity (4137) and Spanish keeper Álvaro Fernández Llorente (46086). Excluded Uruguay for 46086, Nigeria for Daniel James (8517) and Senegal for Djibril Sidibé (3424). Evidence generation filters those links and only uses the identified goalkeeper's teams for 4137. Corrections apply to the pinned extract.
- Missing metadata and dependence on remote servers left players without faces. [Coverage and licences](ttt-image-coverage.md) distinguish 3,986 mappings from 1,363 successfully decoded local photos. A flag template accidentally referenced the portrait URL during development. Browser automation caught the error and the corrected flag path passed all three engines.
- The host could replay a delayed rematch against a later result. The client now sends the finished grid ID and the server rejects missing or stale IDs. Older tabs should refresh after the release. Existing nonce, seat, deadline, duplicate and host checks remain active.
- The snapshot reader previously checked little beyond board presence. It now validates grid shape, players, timing, events and claimed answer ownership before restoration. A corrupt snapshot can stop startup to avoid overwriting data. Back up rooms before upgrading. Check active legacy boards containing corrected IDs in particular.
- A presence broadcast could discard a confirmed choice before submission. The picker preserves the selection only for the same live turn. Arrow Up now selects the final result from the input. Confirmation names the player and checks connectivity. Focus, wrapping and short-screen scrolling were adjusted.
- The restart test intermittently observed a presence broadcast instead of the requested state, or missed a second update between one-shot listeners. A persistent listener now waits for matching state. Original outcome assertions remain, with an extra stale rematch check. Five consecutive isolated reruns passed.

## Reproduction and results

Node 24.24.0 on Linux. `npm install` completed. Baseline `npm test` passed 25/25. Final run passed **29/29**, zero skipped or cancelled. Four new tests cover seeded selection and timing, evidence and identities, corrupt recovery, and packed bytes and provenance. The suite includes 10,000 seeded grids, all winning lines, draws, search and diacritics, turn expiry, simultaneous answers, pause, restart, replay, series, spectators and queue rotation. Shared regressions cover Mystery XI through results, all 1,800 Higher / Lower configurations and the Who Am I? clue matrix.

- `node scripts/grid-calibrate.js` produced [raw measurements](ttt-calibration-results.json). All 900,000 squares had a protected answer. Standard p99 generation was 0.59 ms in the repeat run. An earlier run under contention measured 4.79 ms.
- `python scripts/grid-browser.py` passed Chromium, Firefox and WebKit using two separate sessions. Widths and heights were 360×740, 375×812, 390×844, 414×896, 430×932, 768×1024 and 1440×900. Checks included overflow, pause, player search, JPEG, keyboard selection, touch input, refresh, winning line, profile and replay. Chromium advanced Best of 3 and the other engines returned to the hub. A further Chromium run verified a packed photo, incorrect answer, unclaimed square and turn change. These are emulated viewports. Physical keyboards and hardware were not tested.
- `python scripts/grid-local-check.py` and `python scripts/grid-image-check.py public/portraits/3936.jpg` passed in Chromium. Set GRID_CHROME to an alternate executable if needed.

## Local multiplayer load

Run `node scripts/grid-load.js`. Each stage starts a fresh process with temporary storage. Groups of 2–6 play five synchronized search and claim waves, then one participant per room reconnects to the finished game. Every client must receive the expected game and claim. Resume compares board, winner and ID. [Raw stage output](ttt-load.jsonl) records counts, median, p95, p99 and maximum timings in ms. CPU is cumulative process time at the last sampled write. Memory is peak sampled RSS.

| Sockets | Rooms | Claims | Start p95 ms | Search p95 | Answer p95 | All clients p95 | Resume p95 | RSS MiB | CPU s | Resumed | Errors / foreign updates |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 25 | 125 | 34.2 | 47.28 | 38.69 | 41.01 | 138.84 | 202.5 | 2.42 | 25 | 0 / 0 |
| 250 | 63 | 315 | 19.9 | 244.04 | 166.38 | 173.28 | 1709.53 | 332.1 | 5.65 | 63 | 0 / 0 |
| 400 | 100 | 500 | 26.7 | 176.41 | 205.7 | 206.48 | 1420.7 | 342.7 | 7.79 | 100 | 0 / 0 |

The earlier 400-socket run under contention had 524 ms p95 answer acknowledgements and 4.48 s maximum resume. Both runs completed without socket errors. Local measurements exclude internet latency and photo traffic. They do not establish a safe capacity on Render. Monitor memory and reconnect bursts. Storage is single-process and depends on a persistent DATA_DIR for cross-deploy recovery. A hard kill can lose recent writes inside the existing 40 ms batching window. Browser sessions do not prove real fan difficulty, exhaustive player identity or universal remote photo availability.
