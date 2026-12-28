const { randomUUID, randomInt } = require("node:crypto");
const { criteria, players } = require("../data/tictactoe.json");
const photos = require("../data/player-images.json");
const { thumbnail } = require("./gridPhotos");
const assets = require("../data/grid-assets.json");
const nicknames = {
  35226: ["R9", "Ronaldo Nazário", "Ronaldo Nazario de Lima"],
  3814: ["CR7", "Cristiano Ronaldo dos Santos Aveiro"],
  2401: ["Heung-min Son"],
  4060: ["Ibra"],
  3936: ["Leo Messi", "La Pulga"],
  32232: ["Ronaldinho Gaúcho"],
  36372: ["Ricardo Kaka"],
  6071: ["Kylian Mbappe Lottin"],
};
const people = new Map(),
  index = new Map(),
  pairs = new Map();
const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]/g, "");
for (const [id, name, year, teams, alias = ""] of players) {
  const keys = [
    ...new Set(
      [name, alias, ...(nicknames[id] || [])].filter(Boolean).map(norm),
    ),
  ];
  people.set(id, { name, year, keys, teams });
  for (const gram of new Set(
    keys.flatMap((key) =>
      Array.from(key.slice(1), (_, i) => key.slice(i, i + 2)),
    ),
  )) {
    if (!index.has(gram)) index.set(gram, []);
    index.get(gram).push(id);
  }
  for (const a of teams)
    for (const b of teams)
      if (a !== b) {
        const k = a + ":" + b;
        if (!pairs.has(k)) pairs.set(k, []);
        pairs.get(k).push(id);
      }
}
const cachedPhotos = new Set(
  Object.keys(require("../data/careers.json")).filter((id) =>
    require("node:fs").existsSync(
      require("node:path").join(__dirname, "../public/portraits", id + ".jpg"),
    ),
  ),
);
function profile(id) {
  const { name, year, teams } = people.get(id);
  return {
    id,
    name,
    year,
    nations: teams
      .filter((k) => criteria[k].type === "nation")
      .map((k) => criteria[k].label),
    local: cachedPhotos.has(id),
    thumbnail: thumbnail(id),
    photo: photos[id],
  };
}
function search(q, rich = false) {
  if (typeof q !== "string" || q.length > 64) return [];
  const key = norm(q);
  if (key.length < 2) return [];
  const ranks = [[], [], []];
  for (const id of index.get(key.slice(0, 2)) || []) {
    const { keys } = people.get(id);
    if (keys.includes(key)) ranks[0].push(id);
    else if (keys.some((k) => k.startsWith(key))) ranks[1].push(id);
    else if (keys.some((k) => k.includes(key))) ranks[2].push(id);
  }
  return ranks
    .flat()
    .slice(0, 20)
    .map((id) => {
      const { name, year } = people.get(id);
      return rich ? profile(id) : { id, name, year };
    });
}
const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
const answers = ({ rows, cols }, i) =>
  pairs.get(rows[Math.floor(i / 3)] + ":" + cols[i % 3]) || [];
// Augment the existing assignment when two cells compete for a player.
function match(lists) {
  const owner = new Map();
  function assign(i, seen) {
    for (const id of lists[i]) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (!owner.has(id) || assign(owner.get(id), seen)) {
        owner.set(id, i);
        return true;
      }
    }
    return false;
  }
  return lists.every((_, i) => assign(i, new Set()));
}
const { createGenerator } = require("./gridDifficulty");
const { generate, cells, describe } = createGenerator(pairs, match);
function order(g, rotate = false) {
  if (!g) return [];
  if (g.series && !g.series.done) return g.order;
  const [a, b, ...queue] = g.order;
  if (!queue.length) return [a, b];
  const victor = g.series?.winner || g.winner;
  if (rotate || !victor || g.streak >= 3)
    return [...queue, ...(victor === a ? [b, a] : [a, b])];
  return [victor, ...queue, victor === a ? b : a];
}
function start(o, players, now, room = {}, rotate = false, seed) {
  if (
    ![15, 25, 40].includes(o.turnTime) ||
    ![undefined, "Classic", "Blitz", "Best of 3", "Best of 5"].includes(
      o.format,
    )
  )
    throw Error("Invalid grid settings");
  const previous = room.game;
  const ids = players.map((p) => p.id);
  const queue = [...new Set([...order(previous, rotate), ...ids])].filter(
    (id) => ids.includes(id),
  );
  const online = queue
    .filter((id) => players.some((p) => p.id === id && p.online))
    .slice(0, 2);
  if (online.length < 2) throw Error("Two online managers required");
  const continuing = previous?.series && !previous.series.done;
  if (
    continuing &&
    previous.order.slice(0, 2).some((id) => !online.includes(id))
  )
    throw Error("Both series players must reconnect or return to hub");
  const grid = generate(o.difficulty, room.recentGrids, seed);
  const pair = online.slice().sort().join(":");
  const starter = room.starters?.[pair];
  const turn = online.includes(starter)
    ? 1 - online.indexOf(starter)
    : seed === undefined
      ? randomInt(2)
      : seed % 2;
  room.starters ??= {};
  room.starters[pair] = online[turn];
  const ms = (o.format === "Blitz" ? 10 : o.turnTime) * 1000;
  const target = { "Best of 3": 2, "Best of 5": 3 }[o.format];
  const series = continuing
    ? structuredClone(previous.series)
    : target
      ? { target, wins: {}, round: 0 }
      : null;
  if (series) series.round++;

  room.recentGrids = [...(room.recentGrids || []), grid.signature].slice(-12);
  return {
    ...grid,
    board: Array(9).fill(null),
    order: online.concat(queue.filter((x) => !online.includes(x))),
    turn,
    series,
    starter: online[turn],
    events: [],
    duration: 0,
    phase: "play",
    start: now,
    ms,
    deadline: now + ms,
    nonce: randomUUID(),
    id: randomUUID(),
    lastWinner: continuing
      ? previous.lastWinner
      : previous?.series?.winner || previous?.winner,
    prior: previous?.streak || 0,
    actions: [],
    misses: 0,
  };
}
function resolve(g, now, message, correct = false, v) {
  const elapsed = Math.min(g.ms, Math.max(0, now - g.start));
  g.duration = (g.duration || 0) + elapsed;
  const type = correct
    ? "claim"
    : !v
      ? "timeout"
      : message.startsWith("Already")
        ? "duplicate"
        : "wrong";
  (g.events ??= []).push({
    actor: g.order[g.turn],
    type,
    elapsed,
    cell: v?.cell,
    id: v?.id,
  });

  g.feedback = message;
  g.misses = correct ? 0 : g.misses + 1;
  const cells = g.board;
  g.line = lines.find((l) =>
    l.every((i) => cells[i] && cells[i].owner === cells[l[0]].owner),
  );
  const used = new Set(cells.filter(Boolean).map((c) => c.id));
  if (
    g.line ||
    g.misses >= 12 ||
    cells.every((c, i) => c || answers(g, i).every((id) => used.has(id)))
  ) {
    const diff =
      cells.filter((c) => c?.owner === g.order[0]).length * 2 - used.size;
    g.winner = g.line
      ? cells[g.line[0]].owner
      : diff === 0
        ? null
        : g.order[diff > 0 ? 0 : 1];
    g.reason = g.line
      ? "Three in a row"
      : g.misses >= 12
        ? "12 consecutive misses · square count"
        : "Full board · square count";
    const s = g.series;
    if (s && g.winner) {
      s.wins[g.winner] = (s.wins[g.winner] || 0) + 1;
      if (s.wins[g.winner] === s.target) {
        s.done = true;
        s.winner = g.winner;
      }
    }
    if (!s || s.done) {
      const win = s?.winner || g.winner;
      g.streak = win ? (win === g.lastWinner ? g.prior + 1 : 1) : 0;
    } else g.streak = g.prior;

    g.phase = "finished";
    g.deadline = null;
  } else {
    g.turn = 1 - g.turn;
    g.start = now;
    g.deadline = now + g.ms;
    g.nonce = randomUUID();
  }
}
function answer(g, p, v, now) {
  if (
    g.phase !== "play" ||
    now >= g.deadline ||
    p !== g.order[g.turn] ||
    v?.board !== g.id ||
    !Number.isInteger(v.cell) ||
    v.cell < 0 ||
    v.cell > 8 ||
    !Number.isFinite(g.deadline) ||
    !Number.isFinite(now) ||
    g.board[v.cell] !== null ||
    !people.has(v.id) ||
    typeof v.action !== "string" ||
    !/^[-\w]{1,64}$/.test(v.action) ||
    g.actions.includes(v.action)
  )
    return false;
  g.actions.push(v.action);
  if (g.board.some((c) => c?.id === v.id))
    resolve(g, now, "Already used — turn passes.", false, v);
  else if (!answers(g, v.cell).includes(v.id))
    resolve(g, now, "Incorrect — turn passes to your opponent.", false, v);
  else {
    const name = people.get(v.id).name;
    g.board[v.cell] = { owner: p, id: v.id, name };
    resolve(g, now, name + " · Correct!", true, v);
  }
  return true;
}
function advance(g, now) {
  if (g.phase === "play" && now >= g.deadline)
    resolve(g, now, "Time up — turn passes.");
  return true;
}
function record(room) {
  const g = room.game;
  if (g.phase !== "finished" || g.recorded) return;
  g.recorded = true;
  const stats = (room.gridStats ??= {});
  for (const actor of g.order.slice(0, 2)) {
    const x = (stats[actor] ??= {
      games: 0,
      wins: 0,
      losses: 0,
      correct: 0,
      wrong: 0,
      timeouts: 0,
      time: 0,
      run: 0,
      best: 0,
    });
    x.games++;
    if (g.winner === actor) {
      x.wins++;
      x.best = Math.max(x.best, ++x.run);
    } else {
      x.run = 0;
      if (g.winner) x.losses++;
    }
    for (const e of g.events || [])
      if (e.actor === actor) {
        if (e.type === "timeout") x.timeouts++;
        else {
          x.time += e.elapsed;
          if (e.type === "claim") x.correct++;
          else x.wrong++;
        }
      }
  }
}
function view(g) {
  const {
    rows,
    cols,
    board,
    phase,
    order,
    nonce,
    id,
    turn,
    line,
    winner,
    feedback,
    streak,
    misses,
    series,
    reason,
    duration,
    prior,
    lastWinner,
  } = g;
  const label = (k) => criteria[k].label;
  const finished = phase === "finished";
  return {
    rows: rows.map(label),
    cols: cols.map(label),
    badges: [...rows, ...cols].map((k) => assets[k]),
    board: board.map((c) => c && { ...c, ...profile(c.id) }),
    phase,
    order,
    nonce,
    id,
    turn,
    line,
    winner,
    feedback,
    streak,
    misses,
    series,
    reason,
    duration,
    prior,
    lastWinner,
    last: g.events?.at(-1)?.type === "claim" ? g.events.at(-1).cell : null,
    ...(finished
      ? {
          events: (g.events || []).map((e) => ({
            ...e,
            name: people.get(e.id)?.name,
          })),
          alternatives: board.map((c, i) =>
            answers(g, i)
              .filter((id) => id !== c?.id)
              .slice(0, 3)
              .map(profile),
          ),
        }
      : {}),
  };
}
// Validate snapshots before exposing them to views or the timer loop.
function validSnapshot(r) {
  const g = r.game;
  if (!g) return r.status === "lobby";
  if (
    !["playing", "finished"].includes(r.status) ||
    g.phase !== (r.status === "playing" ? "play" : "finished")
  )
    return false;
  if (
    ![0, 1].includes(g.turn) ||
    !Array.isArray(g.order) ||
    g.order.length < 2 ||
    new Set(g.order).size !== r.players.length ||
    g.order.length !== r.players.length ||
    g.order.some((id) => !r.players.some((p) => p.id === id))
  )
    return false;
  if (
    !Array.isArray(g.board) ||
    g.board.length !== 9 ||
    ![g.rows, g.cols].every(
      (a) =>
        Array.isArray(a) &&
        a.length === 3 &&
        a.every((k) => Object.hasOwn(criteria, k)),
    ) ||
    new Set([...g.rows, ...g.cols]).size !== 6
  )
    return false;
  if (
    !Array.isArray(g.actions) ||
    !g.nonce ||
    !g.id ||
    !Number.isFinite(g.start) ||
    ![10000, 15000, 25000, 40000].includes(g.ms) ||
    !Number.isInteger(g.misses)
  )
    return false;
  if (
    g.phase === "play" &&
    (!Number.isFinite(g.deadline) || g.deadline !== r.deadline)
  )
    return false;
  if (
    g.events !== undefined &&
    (!Array.isArray(g.events) ||
      g.events.some(
        (e) =>
          !e ||
          !g.order.slice(0, 2).includes(e.actor) ||
          !Number.isFinite(e.elapsed),
      ))
  )
    return false;
  if (
    g.series &&
    (![2, 3].includes(g.series.target) ||
      !g.series.wins ||
      typeof g.series.wins !== "object")
  )
    return false;
  if (
    r.pause &&
    (!Number.isFinite(r.pause.at) || !Number.isFinite(r.pause.until))
  )
    return false;
  if (r.recentGrids !== undefined && !Array.isArray(r.recentGrids))
    return false;
  if (!["Casual", "Standard", "Expert"].includes(r.options.difficulty))
    return false;
  // Reconstruct the terminal result before trusting a stored winner or replay.
  if (g.phase === "finished") {
    const line = lines.find((row) =>
      row.every(
        (i) => g.board[i] && g.board[i].owner === g.board[row[0]].owner,
      ),
    );
    const owned = g.order
      .slice(0, 2)
      .map((id) => g.board.filter((c) => c?.owner === id).length);
    const expected = line
      ? g.board[line[0]].owner
      : owned[0] === owned[1]
        ? null
        : g.order[Number(owned[1] > owned[0])];
    if (expected !== g.winner || line?.join() !== g.line?.join()) return false;
    if (
      !line &&
      g.misses < 12 &&
      g.board.some(
        (c, i) =>
          !c && answers(g, i).some((id) => !g.board.some((x) => x?.id === id)),
      )
    )
      return false;
    if (
      g.series?.done &&
      (g.series.winner !== expected ||
        g.series.wins[expected] !== g.series.target)
    )
      return false;
    if (g.events) {
      const claims = g.events.filter((e) => e.type === "claim");
      if (
        claims.length !== owned[0] + owned[1] ||
        new Set(claims.map((e) => e.cell)).size !== claims.length ||
        claims.some(
          (e) =>
            g.board[e.cell]?.owner !== e.actor || g.board[e.cell]?.id !== e.id,
        )
      )
        return false;
    }
  }
  const ids = new Set();
  return g.board.every((c, i) => {
    if (!answers(g, i).length) return false;
    if (c === null) return true;
    if (
      !c ||
      !people.has(c.id) ||
      ids.has(c.id) ||
      !g.order.slice(0, 2).includes(c.owner) ||
      !answers(g, i).includes(c.id)
    )
      return false;
    ids.add(c.id);
    return true;
  });
}
module.exports = {
  validSnapshot,
  cells,
  describe,
  record,
  profile,
  start,
  answer,
  advance,
  view,
  order,
  search,
  generate,
  match,
  answers,
  lines,
};
