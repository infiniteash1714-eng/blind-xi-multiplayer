"use strict";
const express = require("express"),
  http = require("http"),
  { Server } = require("socket.io"),
  crypto = require("crypto"),
  path = require("path");
const pools = require("./players");
const app = express(),
  server = http.createServer(app),
  io = new Server(server, {
    cors: { origin: false },
    maxHttpBufferSize: 32768,
  });
app.disable("x-powered-by");
app.use((_, res, next) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' https://thumb.wikimedia.org https://upload.wikimedia.org; connect-src 'self' ws: wss:",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});
app.use(
  "/portraits",
  express.static(path.join(__dirname, "public/portraits"), { maxAge: "1d" }),
);
require("./games/portraits")(app);
app.get("/grid-photo/:id/:version", require("./games/gridPhotos").send);
app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_, res) =>
  res.status(failed ? 503 : 200).json({ ok: !failed }),
);
const store = process.env.DATA_DIR || path.join(__dirname, "data");

const controls = require("./controls");
const storage = require("./storage").jsonStore(store, {
  requireVolume: process.env.REQUIRE_ROOM_VOLUME === "1",
});
const imageIndex = require("./data/auctionIndex.json");
app.get("/auction/:id.webp", (req, res) => {
  const entry = imageIndex[req.params.id];
  if (!Array.isArray(entry)) return res.sendStatus(404);
  const [start, length] = entry;
  res.type("image/webp").set("Cache-Control", "public,max-age=86400");
  require("node:fs")
    .createReadStream(path.join(__dirname, "data/auction.bin"), {
      start,
      end: start + length - 1,
    })
    .on("error", () => res.destroy())
    .pipe(res);
});
const auction = require("./games/auction");
const flow = require("./games/auctionFlow");
const seats = (r) =>
  r.game?.bots ? [...r.players, ...r.game.bots] : r.players;
const results = require("./results");
const completed = new WeakMap();
const rooms = storage.load();
let failed = false;
for (const r of Object.values(rooms)) {
  if (r.options?.mode === "auction" && r.game) {
    auction.validate(r.game, seats(r));
    if (
      r.game.phase === "finished"
        ? r.status !== "finished"
        : r.status !== "playing" || r.deadline !== r.game.deadline
    )
      throw Error("Auction phase mismatch");
  }
  if (r.status !== "lobby") r.generation ??= crypto.randomUUID();
  flow.cancel(r);
  r.emptySince ??= Date.now();
  for (const p of r.players) {
    p.online = false;
    p.ready = false;
    p.sockets = [];
    p.offlineSince = Date.now();
  }
}
const roles = [
  "GK",
  "RB",
  "CB",
  "CB",
  "LB",
  "DM",
  "CM",
  "AM",
  "RW",
  "LW",
  "ST",
];
const titles = [
  "Goalkeeper",
  "Right Back",
  "Centre Back",
  "Centre Back",
  "Left Back",
  "Defensive Midfielder",
  "Central Midfielder",
  "Attacking Midfielder",
  "Right Winger",
  "Left Winger",
  "Striker",
];
const rand = (n) => crypto.randomInt(n),
  shuffle = (a) => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      let j = rand(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
const token = () => crypto.randomBytes(24).toString("hex");
const games = {
  auction: {
    ...auction,
    start: (o, players, now, r) =>
      auction.start(o, players, now, undefined, undefined, r.game),
  },
  ttt: require("./games/ticTacToe"),
  higher: require("./games/higherLower"),
  who: require("./games/whoAmI"),
};
const choices = {
  mode: ["xi", "higher", "who", "ttt", "auction"],
  ...auction.choices,
  format: ["Classic", "Blitz", "Best of 3", "Best of 5"],
  turnTime: [25, 15, 40],
  difficulty: ["Standard", "Casual", "Expert"],
  seconds: [12, 8, 15, 20],
  lives: [1, 2, 3],
  pool: ["all", "attack", "passing", "defense", "keeper"],
  league: [
    "All",
    "Premier League",
    "La Liga",
    "Serie A",
    "Bundesliga",
    "Ligue 1",
  ],
  rounds: [8, 5, 10],
  interval: [8, 6, 10],
  min: [900, 270],
  pickSeconds: [120, 20, 30, 45, 60, 90],
};
const settings = (r) => ({
  ...Object.fromEntries(Object.entries(choices).map(([k, a]) => [k, a[0]])),
  ...r.options,
});
app.get("/names", (_, res) =>
  res.json([...new Set(pools.players.map((p) => p.name))].sort()),
);
function hub(r) {
  delete r.generation;
  delete r.brief;
  r.players.forEach((p) => (p.ready = false));
  r.pause = null;
  r.pauses = 0;
  Object.assign(r, {
    rounds: null,
    index: 0,
    status: "lobby",
    game: null,
    deadline: null,
  });
}
function step(r, now) {
  if (r.status !== "playing") return;
  const g = r.game;
  if (games[r.options.mode].advance(g, now)) {
    r.deadline = g.deadline;
    if (g.phase === "finished") {
      r.status = "finished";
      if (r.options.mode === "ttt") games.ttt.record(r);
    }
  }
}
// One atomic replacement per event-loop batch. Never acknowledge a failed batch.
let queue = [];
function flush() {
  const batch = queue;
  queue = [];
  if (!batch.length) return;
  save();
  for (const [, done] of batch) done();
  if (!failed)
    for (const r of new Set(batch.map(([r]) => r)))
      if (rooms[r.code] === r) broadcast(r);
}
function finalize(r, at) {
  if (r.status !== "finished") return completed.delete(r);
  const key = r.game?.token || r.generation;
  if (completed.get(r)?.key === key) return;
  const snapshot = view(r, r.players[0]);
  const result = results.build(r, snapshot, scoreTeam);
  results.record(r, result, at);
  completed.set(r, { key, result });
}
for (const r of Object.values(rooms)) finalize(r);

function commitRoom(r, done) {
  finalize(r, Date.now());
  queue.push([r, done]);
  if (queue.length === 1) setImmediate(flush);
}
function publish(r, cb) {
  commitRoom(r, () => reply(cb, {}));
}
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    flush();
    process.exit(failed ? 1 : 0);
  });
const clean = (s) =>
  (typeof s === "string" ? s : "")
    .trim()
    .slice(0, 28)
    .replace(/[<>]/g, "")
    .trim();
const save = () => {
  const begin = performance.now();
  if (failed) return;
  try {
    storage.save(rooms);
  } catch (err) {
    failed = true;
    console.error("Room storage unavailable", err.code);
    io.emit("storageUnavailable");
    return;
  }
  if (process.env.RA_CHILD && process.send)
    process.send({ persistence: performance.now() - begin });
  if (process.send && process.env.GRID_BENCH)
    process.send({
      write: performance.now() - begin,
      ...process.memoryUsage(),
      cpu: process.cpuUsage(),
    });
};
const error = (cb, msg) =>
  typeof cb === "function" && cb({ ok: false, error: msg });
const reply = (cb, payload) =>
  failed
    ? error(cb, "Storage unavailable")
    : typeof cb === "function" && cb({ ok: true, ...payload });
function newCode() {
  let code;
  do {
    code = Array.from(
      { length: 6 },
      () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[rand(32)],
    ).join("");
  } while (rooms[code]);
  return code;
}
function generate(players) {
  let used = new Set(),
    base = [];
  return shuffle(
    roles.map((pos, slot) => ({ pos, slot, title: titles[slot] })),
  ).map((slot, i) => {
    if (i % 2 === 0) base = shuffle(players.map((p) => p.id));
    else base = [...base].reverse();
    let eligible = shuffle(
      pools[slot.pos].filter((p) => !used.has(p.name.toLocaleLowerCase())),
    );
    if (eligible.length < 6) throw Error("Insufficient pool for " + slot.pos);
    let best = eligible.slice().sort((a, b) => b.r - a.r)[
      rand(Math.min(5, eligible.length))
    ];
    let bait = eligible
      .filter((p) => p !== best && p.r < best.r - 0.15)
      .sort((a, b) => (b.MIN || 0) - (a.MIN || 0))[0];
    let cards = shuffle([
      best,
      ...shuffle(
        bait
          ? [bait, ...eligible.filter((p) => p !== best && p !== bait)]
          : eligible.filter((p) => p !== best),
      ).slice(0, 5),
    ]);
    cards.forEach((p) => used.add(p.name.toLocaleLowerCase()));
    return { ...slot, order: [...base], cards, picks: [] };
  });
}

// Transparent server-authoritative XI score. Rating is mapped from 5.0–8.5 to 0–100;
// sample reliability gently shrinks small-minute samples toward 6.5.
// Fit is 100 when the selected player was sourced from the drafted role's pool.
// Balance rewards contributions in defence, progression and attack, not club/nationality.
function scoreTeam(picks) {
  const n = picks.length || 1;
  const q =
    picks.reduce((sum, x) => {
      const p = x.player;
      const minutes = Number(p.MIN || 0);
      const reliability = Math.min(1, minutes / 1800);
      const adjusted =
        6.5 + (Number(p.r || 6.5) - 6.5) * (0.55 + 0.45 * reliability);
      return sum + Math.max(0, Math.min(100, ((adjusted - 5) / 3.5) * 100));
    }, 0) / n;
  const fit =
    picks.reduce(
      (sum, x) =>
        sum + (pools[x.pos]?.some((p) => p.name === x.player.name) ? 100 : 75),
      0,
    ) / n;
  const def = picks.filter((x) =>
    ["GK", "RB", "LB", "CB", "DM"].includes(x.pos),
  );
  const mid = picks.filter((x) => ["DM", "CM", "AM"].includes(x.pos));
  const att = picks.filter((x) => ["RW", "LW", "ST", "AM"].includes(x.pos));
  const per90 = (p, k) =>
    (Number(p[k] || 0) * 90) / Math.max(450, Number(p.MIN || 0));
  const defense = def.length
    ? def.reduce(
        (v, x) =>
          v +
          per90(x.player, "TKL") +
          per90(x.player, "INT") +
          per90(x.player, "CLR") * 0.15,
        0,
      ) / def.length
    : 0;
  const progression = mid.length
    ? mid.reduce(
        (v, x) => v + per90(x.player, "A") * 3 + per90(x.player, "TCH") * 0.025,
        0,
      ) / mid.length
    : 0;
  const attack = att.length
    ? att.reduce(
        (v, x) =>
          v +
          per90(x.player, "G") * 3 +
          per90(x.player, "A") * 2 +
          per90(x.player, "SOT") * 0.2,
        0,
      ) / att.length
    : 0;
  // Balance is intentionally a small bonus and has a published, deterministic cap.
  const balance = Math.min(
    100,
    35 +
      Math.min(25, defense * 4) +
      Math.min(20, progression * 8) +
      Math.min(20, attack * 10),
  );
  const parts = {
    quality: +(q * 0.8).toFixed(2),
    fit: +(fit * 0.15).toFixed(2),
    balance: +(balance * 0.05).toFixed(2),
  };
  return {
    ...parts,
    total: +(parts.quality + parts.fit + parts.balance).toFixed(2),
  };
}

function view(room, viewer, projection) {
  const round = room.rounds?.[room.index];
  const options = settings(room);
  const shared = {
    options,
    now: Date.now(),
    game:
      projection ??
      (room.game ? games[options.mode].view(room.game, viewer.id) : null),
  };
  return {
    ...shared,
    brief: flow.snapshot(room, viewer),
    presets: options.mode === "auction" ? flow.presets : undefined,
    gridStats: options.mode === "ttt" ? room.gridStats : undefined,
    pause: room.pause || null,
    pauses: room.pauses || 0,
    multiple: viewer.sockets.length > 1,
    hostAway: !room.players.find((p) => p.id === room.hostId).online,

    generation: room.generation,
    code: room.code,
    status: room.status,
    hostId: room.hostId,
    me: viewer?.id || null,
    players: seats(room).map((p) => ({
      ai: p.ai,
      id: p.id,
      name: p.name,
      online: !!p.online,
      ready: !!p.ready,
    })),
    index: room.index,
    deadline: room.deadline || null,
    pickSeconds: options.pickSeconds,
    round: round
      ? {
          pos: round.pos,
          slot: round.slot,
          title: round.title,
          order: round.order,
          picks: round.picks,
          cards: round.cards.map((p, j) =>
            round.picks.length === room.players.length ||
            round.picks.some((x) => x.card === j)
              ? p
              : Object.fromEntries(
                  [
                    "MIN",
                    "M",
                    "SV",
                    "CS",
                    "GC",
                    "SV-PK",
                    "TKL",
                    "INT",
                    "CLR",
                    "G",
                    "A",
                    "SOT",
                    "SH",
                    "TCH-BOX",
                    "TCH",
                  ]
                    .filter((k) => p[k] != null)
                    .map((k) => [k, p[k]]),
                ),
          ),
        }
      : null,
    teams: room.rounds
      ? room.players.map((p) => ({
          id: p.id,
          picks: room.rounds.flatMap((r) =>
            r.picks
              .filter((x) => x.player === p.id)
              .map((x) => ({
                slot: r.slot,
                pos: r.pos,
                player: r.cards[x.card],
              })),
          ),
        }))
      : [],
    scores:
      room.rounds && room.status === "finished"
        ? room.players.map((p) => {
            const picks = room.rounds.flatMap((r) =>
              r.picks
                .filter((x) => x.player === p.id)
                .map((x) => ({
                  slot: r.slot,
                  pos: r.pos,
                  player: r.cards[x.card],
                })),
            );
            return { id: p.id, ...scoreTeam(picks) };
          })
        : null,
    result:
      room.status === "finished" ? completed.get(room)?.result : undefined,
    finals:
      room.status === "finished" || room.status === "lobby"
        ? results.history(room).map(({ key, ...summary }) => summary)
        : undefined,
    finished: room.status === "finished",
  };
}
function resetClock(room) {
  let r = room.rounds?.[room.index];
  room.deadline =
    room.status === "draft" && r && r.picks.length < room.players.length
      ? Date.now() + settings(room).pickSeconds * 1000
      : null;
}
function autopick(room) {
  let r = room.rounds?.[room.index];
  if (room.status !== "draft" || !r || r.picks.length >= room.players.length)
    return;
  let available = r.cards
    .map((_, i) => i)
    .filter((i) => !r.picks.some((p) => p.card === i));
  let player = r.order[r.picks.length];
  let card = available[rand(available.length)];
  r.picks.push({ player, card, auto: true });
  resetClock(room);
  save();
  broadcast(room);
}
setInterval(() => {
  if (failed) return;
  for (const room of Object.values(rooms)) {
    const wasPaused = room.pause;
    const change = controls.maintain(room, Date.now());
    if (change === "expire") {
      notifyWatchers(room, true);
      delete rooms[room.code];
      save();
      continue;
    }
    if (wasPaused && !room.pause && room.options?.mode === "auction")
      flow.record(room.game, "auto-resume", wasPaused.until);
    if (flow.tick(room, Date.now())) {
      publish(room);
      continue;
    }
    if (change) publish(room);
    if (room.pause) continue;
    if (
      room.status === "playing" &&
      room.options.mode === "auction" &&
      auction.practice(room.game, Date.now())
    ) {
      room.deadline = room.game.deadline;
      publish(room);
      continue;
    }
    if (room.status === "draft" && room.deadline && Date.now() >= room.deadline)
      autopick(room);
    else if (room.status === "playing" && Date.now() >= room.deadline) {
      step(room, Date.now());
      publish(room);
    }
  }
}, 100).unref();
function notifyWatchers(room, ended = false) {
  const key = "watch:" + room.code;
  if (!io.sockets.adapter.rooms.has(key)) return;
  if (
    ended ||
    room.options?.mode !== "auction" ||
    (!room.game && !room.brief)
  ) {
    io.to(key).emit("watchEnded");
    io.in(key).socketsLeave(key);
  } else io.to(key).emit("room", view(room, { id: "spectator", sockets: [] }));
}
function broadcast(room) {
  if (failed) return;
  notifyWatchers(room);
  const projection =
    room.options?.mode === "auction" && room.game
      ? auction.view(room.game)
      : undefined;
  for (const p of room.players) {
    for (const sid of p.sockets || [])
      io.to(sid).emit("room", view(room, p, projection));
  }
}
function getPlayer(room, auth) {
  return room.players.find((p) => p.secret === auth);
}
function identity(socket, data, cb, resuming = false) {
  let room =
      rooms[typeof data?.code === "string" ? data.code.toUpperCase() : ""],
    p = room && getPlayer(room, data?.secret);
  if (
    !p ||
    (socket.data.pid && socket.data.pid !== p.id) ||
    (!socket.data.pid && !resuming)
  ) {
    error(cb, "Room or player session not found");
    return null;
  }
  return { room, p };
}
function joinSocket(socket, room, p) {
  if (socket.data.watch) {
    socket.leave("watch:" + socket.data.watch);
    delete socket.data.watch;
  }
  p.sockets = p.sockets || [];
  if (!p.sockets.includes(socket.id)) p.sockets.push(socket.id);
  p.online = true;
  delete p.offlineSince;
  delete room.emptySince;
  socket.join(room.code);
  socket.data.room = room.code;
  socket.data.pid = p.id;
}
// Counters belong to managers and the transport peer. Ignore spoofable forwarding headers.
const searches = new Map();
function limited(key, limit, now) {
  const recent = (searches.get(key) || []).filter((t) => now - t < 1000);
  if (recent.length >= limit) return true;
  recent.push(now);
  searches.set(key, recent);
  return false;
}
setInterval(() => {
  for (const [k, v] of searches)
    if (Date.now() - v.at(-1) > 2000) searches.delete(k);
}, 3000).unref();
const claimTimes = new WeakMap();
io.on("connection", (socket) => {
  socket.use(([event, data, cb, ...extra], next) => {
    if (failed) return error(cb, "Storage unavailable");
    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||
      extra.length ||
      (cb !== undefined && typeof cb !== "function")
    ) {
      error(typeof data === "function" ? data : cb, "Malformed request");
      return;
    }
    if (limited("socket:" + socket.id, 80, Date.now()))
      return error(cb, "Too many requests. Slow down.");
    next();
  });

  socket.on("gridSearch", (data, cb) => {
    const found = identity(socket, data, cb);
    if (!found) return;
    const r = found.room,
      now = Date.now();

    if (
      r.options?.mode !== "ttt" ||
      r.status !== "playing" ||
      r.pause ||
      r.game.order[r.game.turn] !== found.p.id ||
      typeof data.q !== "string" ||
      data.q.length > 64 ||
      now >= r.deadline ||
      limited("user:" + found.p.id, 8, now) ||
      limited("peer:" + socket.handshake.address, 600, now)
    )
      return error(cb, "Search unavailable");

    reply(cb, { results: games.ttt.search(data.q, true) });
  });
  socket.on("auctionSync", (d, cb) => {
    const f = identity(socket, d, cb);
    if (!f) return;
    if (f.room.options?.mode !== "auction" || !f.room.game)
      return error(cb, "Auction ended");
    if (limited("sync:" + f.p.id, 5, Date.now())) return error(cb, "Slow down");
    reply(cb, {});
    socket.emit("room", view(f.room, f.p));
  });
  for (const [event, fn] of [
    ["auctionReview", flow.act],
    ["auctionControl", flow.command],
  ]) {
    socket.on(event, (d, cb) => {
      const f = identity(socket, d, cb);
      if (!f) return;
      const { room: r, p } = f;
      if (
        !p.sockets.includes(socket.id) ||
        r.options?.mode !== "auction" ||
        limited(event + p.id, 30, Date.now())
      )
        return error(cb, "Action unavailable");
      const reason = fn(r, p, d, Date.now());
      if (reason) return error(cb, reason);
      publish(r, cb);
    });
  }
  socket.on("auctionPreset", (d, cb) => {
    const f = identity(socket, d, cb);
    if (!f) return;
    const { room: r, p } = f;
    if (
      r.status !== "lobby" ||
      p.id !== r.hostId ||
      r.options?.mode !== "auction" ||
      !["Video", "Casual", "Rapid"].includes(d.preset)
    )
      return error(cb, "Preset unavailable");
    if (r.brief?.launch) return error(cb, "Countdown in progress");
    Object.assign(r.options, flow.presets[d.preset]);
    flow.reset(r);
    r.players.forEach((x) => (x.ready = false));
    publish(r, cb);
  });
  socket.on("watchAuction", (data, cb) => {
    const r =
      rooms[typeof data.code === "string" ? data.code.toUpperCase() : ""];
    if (
      socket.data.pid ||
      r?.options?.mode !== "auction" ||
      (!r.game && !r.brief) ||
      r.brief?.bots.length ||
      r.game?.bots
    )
      return error(cb, "Enter a live auction code");
    if (socket.data.watch) socket.leave("watch:" + socket.data.watch);
    socket.data.watch = r.code;
    socket.join("watch:" + r.code);
    reply(cb, { code: r.code });
    socket.emit("room", view(r, { id: "spectator", sockets: [] }));
  });
  socket.on("claim", (data, cb) => {
    const found = identity(socket, data, cb);
    if (!found) return;
    const { room: r, p } = found,
      now = Date.now();
    if (
      !socket.connected ||
      !p.online ||
      !p.sockets.includes(socket.id) ||
      r.status !== "playing" ||
      r.options.mode !== "auction" ||
      r.pause
    )
      return error(cb, "Auction unavailable");
    if (
      Object.keys(data).some(
        (k) =>
          ![
            "code",
            "secret",
            "player",
            "nonce",
            "match",
            "lot",
            "version",
            "requestId",
            "manager",
          ].includes(k),
      )
    )
      return error(cb, "Unexpected claim data");
    const g = r.game;
    const tagged = ["requestId", "match", "lot", "version", "manager"].some(
      (k) => Object.hasOwn(data, k),
    );
    if (tagged) {
      if (
        typeof data.requestId !== "string" ||
        !/^[a-zA-Z0-9_-]{8,64}$/.test(data.requestId) ||
        data.manager !== p.id ||
        g.token !== data.match ||
        g.round !== data.lot ||
        g.version !== data.version ||
        data.nonce !== g.nonce
      )
        return error(cb, "Stale auction action");
      if (
        g.sale?.owner === p.id &&
        g.sale.id === data.player &&
        g.receipt === data.requestId
      )
        return setImmediate(() =>
          reply(cb, {
            sale: g.sale,
            requestId: data.requestId,
            duplicate: true,
          }),
        );
    }
    const last = claimTimes.get(p) || 0;
    if (now - last < 110) return error(cb, "Slow down");
    claimTimes.set(p, now);
    const reason = auction.claim(r.game, p.id, data, now);
    if (reason) return error(cb, reason);
    r.deadline = r.game.deadline;
    const sale = r.game.sale;
    g.receipt = data.requestId;
    commitRoom(r, () => reply(cb, { sale, requestId: data.requestId }));
  });
  socket.on("sync", (_, cb) => reply(cb, { now: Date.now() }));
  socket.on("create", (data, cb) => {
    if (socket.data.pid) return error(cb, "Already in a room");
    const name = clean(data?.name);
    if (!name) return error(cb, "Enter a manager name");
    let code = newCode(),
      p = {
        id: crypto.randomUUID(),
        secret: token(),
        name,
        online: true,
        sockets: [],
      };
    let room = {
      code,
      hostId: p.id,
      players: [p],
      status: "lobby",
      index: 0,
      rounds: null,
    };
    rooms[code] = room;
    joinSocket(socket, room, p);
    commitRoom(room, () => reply(cb, { code, secret: p.secret }));
  });
  socket.on("join", (data, cb) => {
    if (socket.data.pid) return error(cb, "Already in a room");
    let code = (typeof data?.code === "string" ? data.code : "")
        .trim()
        .toUpperCase(),
      room = rooms[code],
      name = clean(data?.name);
    if (!room) return error(cb, "Room not found");
    if (room.status !== "lobby" || room.brief)
      return error(
        cb,
        "Game already started. Reconnect with your original device/session.",
      );
    if (room.players.length >= 6) return error(cb, "Room full");
    if (!name) return error(cb, "Enter a manager name");
    if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase()))
      return error(cb, "Name already taken");
    let p = {
      id: crypto.randomUUID(),
      secret: token(),
      name,
      online: true,
      sockets: [],
    };
    room.players.push(p);
    joinSocket(socket, room, p);
    commitRoom(room, () => reply(cb, { code, secret: p.secret }));
  });
  socket.on("resume", (data, cb) => {
    let found = identity(socket, data, cb, true);
    if (!found) return;
    joinSocket(socket, found.room, found.p);
    return commitRoom(found.room, () =>
      reply(cb, { code: found.room.code, secret: found.p.secret }),
    );
  });
  for (const event of [
    "ready",
    "pause",
    "resumeClock",
    "settings",
    "timer",
    "kick",
    "endRoom",
    "hub",
    "answer",
  ])
    socket.on(event, (data, cb) => {
      const found = identity(socket, data, cb);
      if (!found) return;
      const { room: r, p } = found,
        now = Date.now();
      if (
        r.options?.mode === "auction" &&
        ["pause", "resumeClock", "ready"].includes(event)
      )
        return error(cb, "Use auction controls");
      if (r.brief?.launch && event !== "endRoom")
        return error(cb, "Countdown in progress");
      if (event === "ready") {
        if (r.status !== "lobby" || typeof data.value !== "boolean")
          return error(cb, "Ready in the lobby only");
        if (!!p.ready === data.value) return reply(cb, {});
        p.ready = data.value;
        return publish(r, cb);
      }
      if (event === "pause" || event === "resumeClock") {
        if (p.id !== r.hostId) return error(cb, "Host only");
        if (!(event === "pause" ? controls.pause : controls.resume)(r, now))
          return error(cb, "Clock control unavailable");
        return publish(r, cb);
      }
      if (r.pause && event !== "endRoom") return error(cb, "Game paused");
      if (event === "answer") {
        if (r.options?.mode === "auction") return error(cb, "Use Claim");
        const g = r.game;
        if (r.options?.mode === "ttt" && r.status === "playing") {
          if (now >= g.deadline || data.nonce !== g.nonce)
            return error(cb, "Turn expired or already submitted");
          if (
            Number.isInteger(data.value?.cell) &&
            data.value.cell >= 0 &&
            data.value.cell < 9 &&
            g.board[data.value.cell]
          )
            return error(cb, "Square already claimed");
          if (g.order[g.turn] !== p.id) return error(cb, "Wait for your turn");
        }
        if (
          r.status !== "playing" ||
          g.phase !== "play" ||
          now >= g.deadline ||
          data.nonce !== g.nonce ||
          !games[r.options.mode].answer(g, p.id, data.value, now)
        )
          return error(
            cb,
            r.options?.mode === "ttt"
              ? "Invalid submission · no turn lost"
              : "Answer locked or expired",
          );
        step(r, now);
        return publish(r, cb);
      }
      if (p.id !== r.hostId) return error(cb, "Host only");
      if (event === "hub") {
        if (r.status !== "finished") return error(cb, "Finish the game first");
        hub(r);
      } else if (event === "kick" || event === "endRoom") {
        const end = event === "endRoom";
        if (!end && r.options?.mode === "auction" && r.game)
          return error(cb, "Auction seats locked until return to hub");
        if (
          !end &&
          (r.status === "finished" ||
            (r.options?.mode === "higher" &&
              r.game?.phase === "reveal" &&
              r.game.board.filter((x) => x.lives).length <= 1))
        )
          return error(cb, "Results locked. Return to the hub to kick.");
        const targets = end
          ? r.players
          : r.players.filter((x) => x.id === data.playerId && x !== p);
        if (!end && r.brief && targets.some((x) => x.online))
          return error(cb, "Only unavailable managers can be removed");
        if (!targets.length) return error(cb, "Invalid manager");
        for (const x of targets)
          for (const sid of x.sockets) {
            const client = io.sockets.sockets.get(sid);
            if (client) {
              client.leave(r.code);
              delete client.data.room;
              delete client.data.pid;
            }
            io.to(sid).emit("removed", {
              reason: end ? "Room closed" : "Removed by host",
            });
          }
        if (end) {
          notifyWatchers(r, true);
          delete rooms[r.code];
          save();
          return reply(cb, {});
        }
        const id = targets[0].id;
        r.players = r.players.filter((x) => x.id !== id);
        if (r.gridStats) delete r.gridStats[id];
        if (r.starters)
          for (const k in r.starters)
            if (k.split(":").includes(id)) delete r.starters[k];
        flow.reset(r);
        if (r.players.length < 2) hub(r);
        else if (r.game && r.options.mode === "ttt") {
          if (r.game.order.slice(0, 2).includes(id)) hub(r);
          else r.game.order = r.game.order.filter((x) => x !== id);
        } else if (r.rounds) {
          const current = r.rounds[r.index],
            turn = current?.order[current.picks.length];
          for (const round of r.rounds) {
            round.order = round.order.filter((x) => x !== id);
            round.picks = round.picks.filter((x) => x.player !== id);
          }
          if (turn === id || current?.picks.length === r.players.length)
            resetClock(r);
        } else if (r.game) {
          r.game.board = r.game.board.filter((x) => x.id !== id);
          if (r.options.mode === "higher") {
            delete r.game.answers[id];
            if (r.game.board.filter((x) => x.lives).length <= 1) {
              if (!r.game.board.some((x) => x.lives)) hub(r);
              else {
                if (r.game.phase === "play") {
                  // A removal can settle survival without scoring an unfinished comparison.
                  const g = r.game;
                  g.correct = Number(
                    g.values[1] > g.values[0] === (g.direction === "HIGHER"),
                  );
                  g.walkover = true;
                }
                r.status = "finished";
                r.game.phase = "finished";
                r.deadline = r.game.deadline = null;
              }
            }
          }
          if (r.game) step(r, now);
        }
      } else {
        const k = event === "timer" ? "pickSeconds" : data.key,
          v = event === "timer" ? data.seconds : data.value;
        if (
          r.status !== "lobby" ||
          typeof k !== "string" ||
          !Object.hasOwn(choices, k) ||
          !choices[k].includes(v)
        )
          return error(cb, "Invalid setting");
        if (settings(r)[k] === v && r.options) return reply(cb, {});
        if (settings(r)[k] !== v) r.players.forEach((x) => (x.ready = false));
        if (r.brief && settings(r)[k] !== v) {
          if (k === "mode") delete r.brief;
          else flow.reset(r);
        }
        r.options = { ...settings(r), [k]: v };
      }
      publish(r, cb);
    });
  for (const action of ["start", "again"])
    socket.on(action, (data, cb) => {
      let found = identity(socket, data, cb);
      if (!found) return;
      let { room, p } = found;
      if (room.hostId !== p.id) return error(cb, "Host only");
      if (room.options?.mode === "auction") {
        room.options = settings(room);
        const reason = flow.begin(room, data, action === "again");
        if (reason) return error(cb, reason);
        return publish(room, cb);
      }
      if (room.status !== (action === "again" ? "finished" : "lobby"))
        return error(cb, "Wrong game phase");
      if (
        action === "again" &&
        room.options?.mode === "ttt" &&
        data.board !== room.game.id
      )
        return error(cb, "This result is out of date");
      if (
        action === "again" &&
        room.options?.mode !== "ttt" &&
        data.generation !== room.generation
      )
        return error(cb, "Stale result");
      if (room.players.filter((x) => x.online).length < 2)
        return error(cb, "Two online managers required");
      if (
        data.override !== true &&
        room.players.some(
          (x) => x !== p && (!x.online || !x.ready || action === "again"),
        )
      )
        return error(cb, "Waiting for managers");

      if (room.players.length < 2)
        return error(cb, "At least two managers required");
      room.options = settings(room);
      if (room.options.mode !== "xi") {
        try {
          const game = games[room.options.mode].start(
            room.options,
            room.players,
            Date.now(),
            room,
            data.rotate === true,
          );
          hub(room);
          room.generation = crypto.randomUUID();
          room.game = game;
        } catch (e) {
          return error(cb, e.message);
        }
        room.status = "playing";
        room.deadline = room.game.deadline;
        return publish(room, cb);
      }
      const rounds = generate(room.players);
      hub(room);
      room.generation = crypto.randomUUID();
      room.rounds = rounds;
      room.status = "draft";
      room.index = 0;
      resetClock(room);
      save();
      reply(cb, {});
      broadcast(room);
    });
  socket.on("pick", (data, cb) => {
    let found = identity(socket, data, cb);
    if (!found) return;
    let { room, p } = found,
      r = room.rounds?.[room.index];
    if (room.pause) return error(cb, "Game paused");
    if (room.status !== "draft" || !r) return error(cb, "Draft not active");
    if (r.picks.length >= room.players.length)
      return error(cb, "Round complete");
    if (r.order[r.picks.length] !== p.id) return error(cb, "Not your turn");
    if (!controls.canPick(room, data.deadline, Date.now()))
      return error(cb, "Pick expired");
    let card = data?.card;
    if (!Number.isInteger(card) || card < 0 || card >= r.cards.length)
      return error(cb, "Invalid card");
    if (r.picks.some((x) => x.card === card))
      return error(cb, "Card already taken");
    r.picks.push({ player: p.id, card });
    resetClock(room);
    save();
    reply(cb, {});
    broadcast(room);
  });
  socket.on("next", (data, cb) => {
    let found = identity(socket, data, cb);
    if (!found) return;
    let { room, p } = found,
      r = room.rounds?.[room.index];
    if (p.id !== room.hostId) return error(cb, "Host only");
    if (room.status !== "draft" || !r || r.picks.length !== room.players.length)
      return error(cb, "Finish all picks first");
    room.index++;
    if (room.index >= room.rounds.length) {
      room.status = "finished";
      finalize(room, Date.now());
    }
    resetClock(room);
    save();
    reply(cb, {});
    broadcast(room);
  });
  socket.on("disconnect", () => {
    if (failed) return;
    let room = rooms[socket.data.room],
      p = room?.players.find((x) => x.id === socket.data.pid);
    if (p) {
      p.sockets = (p.sockets || []).filter((x) => x !== socket.id);
      p.online = p.sockets.length > 0;
      if (!p.online) {
        p.ready = false;
        flow.cancel(room);
        p.offlineSince = Date.now();
        if (!room.players.some((x) => x.online)) room.emptySince = Date.now();
        return publish(room);
      }
      broadcast(room);
    }
  });
});
for (const room of Object.values(rooms))
  if (room.status === "draft" && !room.deadline) resetClock(room);
const port = Number(process.env.PORT || 3000);
server.listen(port, () =>
  console.log("Footy Rumble listening on " + server.address().port),
);
module.exports = { io, rooms };
