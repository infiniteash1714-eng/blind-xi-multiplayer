
# Footy Rumble

Footy Rumble is a browser-based multiplayer gaming platform built for playing competitive games with friends.

The first game is **Mystery XI**, a football drafting game where managers build their teams by choosing players based on anonymous statistics.

No downloads or accounts needed. Create a room, share the code and start playing.

## Mystery XI

A real-time football draft for 2–6 managers, using player data from Europe's Big Five leagues.

### How it works

1. Create a private room and invite your friends using the six-character room code or invite link.
2. The host chooses the pick timer and starts the game.
3. Managers draft players across 11 positions in a randomized snake draft.
4. Each position has six anonymous player cards showing their statistics.
5. Once a player is selected, their identity is revealed.
6. After everyone has picked, all six cards are revealed, including the unpicked players.
7. The host advances to the next position.
8. After all 11 positions are completed, the final teams are scored and ranked.

### Features

- Private multiplayer rooms for 2–6 managers.
- Six-character invite codes and shareable links.
- Live snake draft with randomized position order.
- Six anonymous player options per position.
- Player reveals after each pick and full reveals after each round.
- Live team pitches and manager progress.
- Mobile-friendly interface with horizontally scrollable draft cards.
- Automatic reconnection after refreshing or disconnecting.
- Server-controlled pick timers and automatic picks.
- Final leaderboard with individual team scores and breakdowns.

## Host Controls

The room host manages the game.

### Kick Managers

Hosts can remove players who joined accidentally, are inactive or are disrupting the game.

- Kick buttons are available in the lobby.
- The host can also manage players during an active draft.
- Kicked players lose access to their previous room session.
- If someone is kicked during a draft, the remaining turn order is adjusted.
- If fewer than two managers remain, the draft returns to the lobby.

### End Room

The host can close the room at any time.

- Requires confirmation before closing.
- Disconnects all managers from the room.
- Invalidates existing room sessions.
- Players can create or join another room afterwards.

### Custom Pick Timer

The host chooses the time allowed for each pick before starting the draft.

Available options:

| Timer | Duration |
|---|---|
| 20s | 20 seconds |
| 30s | 30 seconds |
| 45s | 45 seconds |
| 1m | 60 seconds |
| 1m 30s | 90 seconds |
| 2m | 120 seconds (default) |

The timer is controlled by the server, so everyone sees the same deadline.

If a manager doesn't pick before time runs out, the game automatically selects an available card for them.

## Scoring System

Mystery XI uses a weighted scoring system to rank the final teams.

| Category | Weight |
|---|---|
| Player Quality | 80% |
| Positional Fit | 15% |
| Team Balance | 5% |

**Player Quality (80%)**

Based on the player's available performance statistics, adjusted for their position and playing time.

**Positional Fit (15%)**

Rewards selecting players who suit the position they're drafted into.

**Team Balance (5%)**

Looks at how well the completed XI covers defensive, midfield and attacking responsibilities.

The final results show the overall team score along with the individual scoring components.

These ratings are part of the game's scoring model, not official player ratings.

## Project Structure

```text
footy-rumble/
├── public/
│   ├── index.html
│   ├── client.js
│   └── style.css
├── server.js
├── players.js
├── package.json
├── render.yaml
└── README.md
```

## Running Locally

You'll need Node.js 20 or newer.

Install dependencies:

```bash
npm install
```

Start the server:

```bash
npm start
```

Open http://localhost:3000 in your browser.

To test multiplayer, open another browser or private window and join using the room code.

## Deployment

Footy Rumble is hosted on Render and connected to GitHub.

**Live website:** https://blind-xi-multiplayer.onrender.com

**GitHub repository:** https://github.com/infiniteash1714-eng/blind-xi-multiplayer

### Updating the Website

1. Open the GitHub repository.
2. Select the file you want to update.
3. Click the pencil icon to edit.
4. Replace the existing code with the updated version.
5. Click **Commit changes**.
6. Render should automatically deploy the latest commit.

Keep `index.html`, `client.js` and `style.css` inside the `public` folder.

### Render Settings

- Runtime: Node.js 20+
- Build command: `npm install`
- Start command: `npm start`
- Instance count: 1

Render provides the `PORT` environment variable automatically.

**Note:** Render's free hosting has an ephemeral filesystem. Active rooms may be lost when the server restarts or redeploys.

For persistent room storage, use a persistent disk with `DATA_DIR` configured or move room data to an external database.

## Security and Limitations

- Rooms are private through invite codes, not passwords.
- Manager sessions are stored locally in the browser for reconnection.
- Clearing browser data can remove reconnect credentials.
- Only the host can start games, kick managers, change lobby settings and end rooms.
- Draft turns, timers and player selections are validated by the server.
- Player statistics come from the existing 2025/26 Big Five dataset and have not been independently reverified.
- Stat bars compare the six available options within a round, not the entire player database.
- Player headshots are not included yet.
- The game currently uses a single-server room system without account authentication or production-grade rate limiting.

## Version History

### v1.3 — Host Controls

- Added host-only kick controls.
- Added the option to end a room.
- Added six selectable pick timers.
- Added player management during active drafts.
- Updated draft handling when managers are removed.

### v1.2 — Footy Rumble

- Rebranded the platform to Footy Rumble.
- Introduced Mystery XI as the first game.
- Improved the mobile drafting interface.
- Added the 80/15/5 scoring system.
- Added detailed scoring breakdowns to final results.

### v1.1 — Draft Improvements

- Redesigned the lobby and manager cards.
- Added server-controlled pick timers.
- Added automatic selections when timers expire.
- Added full six-player reveals after each round.
- Improved stat card readability.

## Future Plans

Footy Rumble will eventually support more multiplayer games alongside Mystery XI, with a shared lobby system and a central games hub.

The focus is on simple, competitive games that friends can play together directly in their browsers.

