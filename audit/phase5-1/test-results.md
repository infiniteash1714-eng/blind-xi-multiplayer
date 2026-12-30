# Phase 5.1 verification

All game servers used temporary storage. No Render or production access was used.

| Check | Outcome |
|---|---|
| `node --check` over tracked JS | 71 files passed |
| `npm test` | 77 passed, 0 failures, 0 skipped. Includes three new tests for names, formation order and game-specific instructions. |
| `python scripts/phase51.py` | Chromium, Firefox and WebKit passed [the viewport matrix](browser-mobile-qa.md). |
| `STRICT=1 RESULT_CAPTURES=/tmp/result51 python scripts/hub-browser.py` | Chromium passed two-manager XI, Higher / Lower and Who Am I? sessions. Includes reconnect, pause, setup and live help, shortcut isolation, 22 draft selections, final detail, share downloads, result history and reload. |
| `RESULT_CAPTURES=/tmp/result51 python scripts/grid-browser.py chromium` | Live guide, grid play, final results and replay passed. |
| `python scripts/auction-onboarding.py` against a temporary server on port 3444 | Chromium, Firefox and WebKit passed. Live walkthrough, claim visibility, controls, results and rematch. Chromium also checked the spectator guide and disabled Claim after dismissal. |
| `node scripts/auction-load.js 8` | Two simultaneous rooms with six and two seats. Two hosts resumed. Spectators saw matching results, rematches kept history. Zero errors and zero cross-room leaks. |
| `git diff --cached --check` | Clean |

The three-browser visual matrix is a local suite. The existing GitHub workflow runs Node tests and live browser smoke tests, including the updated help interactions. The full manual calibration job is outside this presentation change. No model or balance changes require new large simulations.
