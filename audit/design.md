# Matchday design system and review guide

This frontend stacks on 71add4f75cb0940b65406c3767d5d8478d87b417. See [engineering decisions](foundation.md) for the server and scoring baseline. Phase 2 changes no games, datasets, budgets, timers, packages or deployment configuration.

## Compare the screens

| Surface | Phase 1 | Phase 2 |
|---|---|---|
| Hub, desktop | ![Previous room hub](design/before/home-1440.jpg) | ![Matchday game selection and entry](design/after/home-1440.jpg) |
| Hub, phone | ![Previous narrow hub](design/before/home-390.jpg) | ![Room entry above the game list](design/after/home-390.jpg) |
| Lobby | ![Previous game settings](design/before/lobby-1440.jpg) | ![Shared setup and invitation](design/after/lobby-1440.jpg) |
| Board result | ![Previous win](design/before/grid-chromium.png) | ![Updated line victory and player marks](design/after/grid-chromium.png) |
| Paused auction | ![Previous lot](design/before/chromium-live390.jpg) | ![Updated bidding stage](design/after/chromium-live390.jpg) |

The left column comes from the [Phase 1 workflow](https://github.com/infiniteash1714-eng/blind-xi-multiplayer/actions/runs/52158509728). The right column is local Chromium during visual QA. Rooms, players and timing differ. The later OVR caption inherits dark ink for readability. Use the final PR workflow's onboarding-captures artifact for the complete set, including error and offline states, guide, lobby, live games, awards, results and rematch. CI artifact retention is finite.

## Component inventory

- **Brand and layout.** The shield, five inline SVGs and original generated bicycle-kick illustration carry the identity. The illustration is decorative and never represents a database player. The existing local sport face handles display text, system fonts handle controls and body, and tabular figures steady the clocks. The content rail caps at 1220 CSS pixels. At 1050 the forms stack, at 740 the posters become a compact list. Use 8 px spacing increments, 14 px panel corners and the lift shadow for overlays.
- **Tokens.** In public/club.css, ink is the field behind content, surface groups information and raised marks an interactive layer. Gold signals a primary action, mint indicates readiness and success, and coral marks errors. Each game has a glyph and name alongside its accent. The CSS layers over the existing component styles. Keep game rules in the server.
- **Entry and guides.** The club.js forms support Enter, labels, join links, pending feedback and invalid room messages. Game previews use native modal dialogs with Escape and focus return. Their setup shortcut selects a mode through ordinary host settings. The guide in the lobby leaves the server-owned auction walkthrough and readiness gate intact. The shared rail exposes sound, connection and pause status. Expired reconnect and invalid-entry notices clear after success.
- **Setup.** Mode buttons and presets expose selection, native selects preserve keyboard navigation, manager initials accompany names and status, host controls stay contextual, and inline disclosures provide explanations without hover. Invitations, practice and ready controls retain existing permissions.
- **Play.** Mystery XI has a position banner, draft order, scrolling stat choices, pitch and score breakdown. Higher / Lower has opposing cards, life text, a comparison reveal and spectator state. Who Am I? has a five-step clue track, suggestions loaded on demand, and points breakdown. Both retain public round highlights in the current tab only, reset per generation. The grid uses letter marks, contrast, a winning outline, portrait fallbacks, search credits, series verdicts and turn replay. Reverse Auction prioritizes the server price and maximum spend, then manager comparisons and receipts. Credits and the chronological replay stay accessible.
- **Accessibility.** Manual token contrast ratios against ink are 17.28 for primary text, 11.62 for gold and 11.88 for mint. Muted copy on surface is 9.10. These are calculated ratios for selected combinations. Focus outlines, labels, text outcomes, status announcements, reduced motion and large primary targets are intentional. Smaller disclosures and long names still merit device checks. No full WCAG certification, assistive technology lab or physical phones.

## Verification and performance

Run npm test and the [foundation commands](foundation.md). The second 100,000-board and 100,000-auction reports matched the Phase 1 JSON byte for byte. All 48 local tests passed. The repeated Quick 5 journey at 100 / 250 / 400 clients reported ACK P95 of 27 / 43 / 62 ms, broadcast P95 of 27 / 51 / 84 ms and resume P95 of 83 / 177 / 375 ms. All 126 hosts resumed, with zero reported errors or leaks. The load harness uses sockets directly. Differences between runs reflect local runtime conditions, including a workspace restart and other jobs. No server speedup is attributed to UI changes.

Use python scripts/performance.py and see [samples and load counters](design-performance.json). Three new Chromium contexts per size on localhost, no network throttling, graphics acceleration disabled. Values are medians, frame is the median of per-run idle frame P95, and create is a scripted click through one frame after lobby detection. Transfer includes the document and completed resources. Results were collected before the final caption color fix.

| Width | Phase | Load ms | Transfer bytes | Layout shift | Frame ms | Create ms |
|---|---|---:|---:|---:|---:|---:|
|390|1|49.9|261163|0|16.7|38.8|
|390|2|67.0|317667|0|16.8|35.6|
|1440|1|58.2|260862|0.023|16.8|37.7|
|1440|2|60.2|317968|0|16.7|34.1|

The 80,194-byte WebP adds visual weight. Deferring scripts, using the bundled minified socket client and delaying quiz suggestions partly offset it. Cold transfer grows about 57 kB. Check on a throttled handset before making mobile load-time claims. Idle samples do not establish frame pacing under load.

For browser QA run the private-room workflow in .github/workflows/auction.yml. The hub script probes 320×640, 375×667, 390×844, 768×1024 and 1440×900 with strict viewport checks. Grid tests add 360, 414 and 430 widths. The auction test checks claim visibility in the paused stage and touch claims during play. Chromium covers all five games. The three-seat auction journey also runs in Firefox and WebKit. Screenshot review led to a narrower tablet crop, compact pause rail, tighter lobby, stronger caption contrast and clearing stale notices. Generated room codes in the captures are disposable.
