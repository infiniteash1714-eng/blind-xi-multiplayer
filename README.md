# Blind XI — Big Five Multiplayer

A real-time, private-room football stats draft with 2–6 managers. Based on the provided Big Five HTML player database and visual styling.

## Features

- Private six-character invite codes and join-by-link.
- Host-only start and next-position controls.
- Server-authoritative, live turn-by-turn snake draft: every two rounds use a newly shuffled order, reversed on the second round.
- Shuffled position order (11 slots, including two centre backs).
- Six anonymous cards per position, with names/clubs/leagues revealed immediately after selection.
- No repeated player identities within one game.
- Individual team pitches, online presence, final results.
- Automatic reconnect after refresh/disconnect using a local browser session token.
- Server stores rooms in a JSON file (persistent when the hosting filesystem is persistent).

## Run locally

Install Node.js 20+.

```bash
npm install
npm start
```

Visit http://localhost:3000. To test multiplayer locally, open another browser or private window and join using the room code. To connect from other devices on your LAN, use your computer's LAN IP and allow port 3000 through the firewall.

## Deploy to Render

1. Upload this project to a **private GitHub repository** (do not commit `node_modules` or `data/rooms.json`).
2. In Render, create a **Web Service** from the repository. Render can read `render.yaml` or you can set build command `npm install` and start command `npm start`.
3. Use Node 20+ and a **single instance**. Render supplies the `PORT` environment variable.
4. After deployment, open the Render URL, create a room and send the invite link to friends.
5. **Important:** Render's free filesystem is ephemeral. Rooms will be lost when the instance restarts or redeploys. For durable rooms, use a paid persistent disk mounted at `/var/data` and set `DATA_DIR=/var/data`, or migrate room storage to a managed database. Do not scale beyond one instance with this JSON storage implementation.

## Alternative deployment

Any Node.js host supporting persistent WebSocket connections works (e.g. Railway, Fly.io, a VPS). Run `npm install && npm start`, expose port `PORT`, and use a persistent disk for `DATA_DIR`.

## Security and data notes

- Manager session tokens are stored in each player's browser localStorage. Clearing site data loses that manager's reconnect credentials.
- Private rooms are **invite-code private**, not password protected. Use unpredictable links only with friends.
- Server checks host-only actions, turn ownership, card availability and phase transitions. Unselected player identities are hidden from the client response, though underlying public statistical attributes are visible by design.
- No account system, moderation, timeout, kick function or recovery for a lost host token is included.
- The original Big Five player dataset was preserved as supplied, **not independently re-verified** against official 2025/26 season records. Its ratings and metrics may differ by source; the client bars represent relative values among the six shown options, not authoritative league-wide percentiles.
