const { randomUUID, randomInt } = require("node:crypto");
const { criteria, players } = require("../data/tictactoe.json");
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
  const key = norm(name + alias);
  people.set(id, { name, year, key, exact: norm(name) });
  for (const gram of new Set(
    Array.from(key.slice(1), (_, i) => key.slice(i, i + 2)),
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
function search(q) {
  const key = norm(q);
  if (key.length < 2) return [];
  return (index.get(key.slice(0, 2)) || [])
    .filter((id) => people.get(id).key.includes(key))
    .sort(
      (a, b) =>
        Number(people.get(b).exact === key) -
        Number(people.get(a).exact === key),
    )
    .slice(0, 20)
    .map((id) => {
      const { name, year } = people.get(id);
      return { id, name, year };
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
const clubs = Object.keys(criteria).filter((k) => criteria[k].type === "club");
const nations = Object.keys(criteria).filter(
  (k) => criteria[k].type === "nation",
);
function generate(level, history = [], seed = randomInt(2 ** 32)) {
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  const sample = (a) => {
    const b = a.slice();
    return Array.from(
      { length: 3 },
      () => b.splice(Math.floor(rand() * b.length), 1)[0],
    );
  };
  const [min, max] = {
    Casual: [6, Infinity],
    Standard: [3, 50],
    Expert: [2, 14],
  }[level];
  for (let n = 0; n < 500; n++) {
    const cols = sample(clubs);
    const options = (
      level === "Casual" ? nations : nations.concat(clubs)
    ).filter(
      (a) =>
        !cols.includes(a) &&
        cols.every((b) => {
          const size = pairs.get(a + ":" + b)?.length || 0;
          return size >= min && size <= max;
        }),
    );
    if (options.length < 3) continue;
    const rows = sample(options);
    const signature = [...rows, ...cols].sort().join(",");
    const board = { rows, cols, signature };
    const lists = Array.from({ length: 9 }, (_, i) => answers(board, i));
    // Require a private answer in each square so any legal move preserves solvability.
    if (
      !history.includes(signature) &&
      match(lists) &&
      lists.every((list) =>
        list.some((id) => lists.filter((l) => l.includes(id)).length === 1),
      )
    )
      return board;
  }
  throw Error("No suitable board found. Try another difficulty.");
}
function order(g, rotate = false) {
  if (!g) return [];
  const [a, b, ...queue] = g.order;
  if (!queue.length) return [a, b];
  if (rotate || !g.winner || g.streak >= 3)
    return [...queue, ...(g.winner === a ? [b, a] : [a, b])];
  return [g.winner, ...queue, g.winner === a ? b : a];
}
function start(o, players, now, room = {}, rotate = false) {
  const previous = room.game;
  const ids = players.map((p) => p.id);
  const queue = [...new Set([...order(previous, rotate), ...ids])].filter(
    (id) => ids.includes(id),
  );
  const online = queue
    .filter((id) => players.some((p) => p.id === id && p.online))
    .slice(0, 2);
  if (online.length < 2) throw Error("Two online managers required");
  const grid = generate(o.difficulty, room.recentGrids);
  room.recentGrids = [...(room.recentGrids || []), grid.signature].slice(-12);
  return {
    ...grid,
    board: Array(9).fill(null),
    order: online.concat(queue.filter((x) => !online.includes(x))),
    turn: randomInt(2),
    phase: "play",
    start: now,
    ms: o.turnTime * 1000,
    deadline: now + o.turnTime * 1000,
    nonce: randomUUID(),
    id: randomUUID(),
    lastWinner: previous?.winner,
    prior: previous?.streak || 0,
    actions: [],
    misses: 0,
  };
}
function resolve(g, now, message, correct = false) {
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
    g.streak = g.winner === g.lastWinner ? g.prior + 1 : 1;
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
    g.board[v.cell] !== null ||
    !people.has(v.id) ||
    typeof v.action !== "string" ||
    !/^[-\w]{1,64}$/.test(v.action) ||
    g.actions.includes(v.action)
  )
    return false;
  g.actions.push(v.action);
  if (g.board.some((c) => c?.id === v.id))
    resolve(g, now, "Already used — turn passes.");
  else if (!answers(g, v.cell).includes(v.id))
    resolve(g, now, "Incorrect — turn passes to your opponent.");
  else {
    const name = people.get(v.id).name;
    g.board[v.cell] = { owner: p, id: v.id, name };
    resolve(g, now, name + " · Correct!", true);
  }
  return true;
}
function advance(g, now) {
  if (g.phase === "play" && now >= g.deadline)
    resolve(g, now, "Time up — turn passes.");
  return true;
}
function view({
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
}) {
  const label = (k) => criteria[k].label;
  return {
    rows: rows.map(label),
    cols: cols.map(label),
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
  };
}
module.exports = {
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
