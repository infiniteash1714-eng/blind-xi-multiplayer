# How to Play | Coverage

The home fixtures, setup lobby, waiting managers, live game headers and results expose the local playbook. The existing auction briefing keeps its server-backed readiness steps and a separate rules button before launch. The short launch countdown stays clear. No guide step emits a room action. The final home action selects the setup form. In a room it only dismisses help.

Each guide has Quick start, Step by step, Scoring, How to win, Advanced rules and Tips. Back, Next and the section selector stay inside a native modal. Escape and Close dismiss it. A replaced trigger receives focus after a room update. A mode, room, briefing or game-status transition closes stale overlays. **Live timers continue.**

| Game | Sources checked | Key distinctions |
|---|---|---|
| Mystery XI | `server.js`, `results.js` | Six hidden cards, shuffled pairs with reverse order, automatic choices, 80/15/5 quality, fit and balance. Equal scores share rank. |
| Higher / Lower | `games/higherLower.js`, `results.js` | Direction and units, locked answer, lives, streak resets and simultaneous elimination. |
| Who Am I? | `games/whoAmI.js` | One guess per clue, 500 down to 100, speed bonus only on the first four clues. |
| Footy Tic-Tac-Toe | `games/ticTacToe.js`, `games/gridDifficulty.js` | Both criteria, unique players, misses, lines, majority and draws, queue, difficulty and series. |
| Reverse Auction | `games/auction.js`, `games/auctionData.js`, `public/auctionFlow.js` | First valid claim, price floor, reservations, tiers, penalties and completion, 70/15/15 adjusted scoring and cash tiebreak. |

## Screenshots

| Game | 390px | 1440px |
|---|---|---|
| Mystery XI | [Before](screens/before-xi-help-390.jpg) · [After](screens/after-xi-help-390.jpg) | [Before](screens/before-xi-help-1440.jpg) · [After](screens/after-xi-help-1440.jpg) |
| Higher / Lower | [Before](screens/before-higher-help-390.jpg) · [After](screens/after-higher-help-390.jpg) | [Before](screens/before-higher-help-1440.jpg) · [After](screens/after-higher-help-1440.jpg) |
| Who Am I? | [Before](screens/before-who-help-390.jpg) · [After](screens/after-who-help-390.jpg) | [Before](screens/before-who-help-1440.jpg) · [After](screens/after-who-help-1440.jpg) |
| Tic-Tac-Toe | [Before](screens/before-ttt-help-390.jpg) · [After](screens/after-ttt-help-390.jpg) | [Before](screens/before-ttt-help-1440.jpg) · [After](screens/after-ttt-help-1440.jpg) |
| Reverse Auction | [Before](screens/before-auction-help-390.jpg) · [After](screens/after-auction-help-390.jpg) | [Before](screens/before-auction-help-1440.jpg) · [After](screens/after-auction-help-1440.jpg) |
