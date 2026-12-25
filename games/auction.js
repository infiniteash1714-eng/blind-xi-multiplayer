const { randomUUID } = require("node:crypto");
const { roles, quick, group, eligible, poolsByEra } = require("./auctionData");
const choices = {
  era: ["Current", "All-Time"],
  budget: [1000, 500, 750, 1500],
  squadFormat: ["Full XI", "Quick 5"],
  pace: ["Normal", "Relaxed", "Rapid"],
  penalty: ["Enabled", "Disabled"],
  style: ["Competitive", "Casual"],
};
const times = { Relaxed: 10500, Normal: 6500, Rapid: 3500 };
const maps = Object.fromEntries(
  Object.entries(poolsByEra).map(([k, p]) => [
    k,
    new Map(p.map((x) => [x.id, x])),
  ]),
);
const lookup = (g, id) => maps[g.o.era].get(id);
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function check(ok) {
  if (!ok) throw Error("Auction inventory or state invalid");
}
const fit = (p, slot) =>
  eligible(p, slot)
    ? roles.includes(slot) && slot !== p.pos
      ? 2
      : 0
    : Infinity;
// Partition before revealing any lot. Each group owns all its reserves exclusively.
function inventory(o, n, rng) {
  const full = o.squadFormat === "Full XI",
    slots = full ? roles : quick;
  const buckets = Object.fromEntries([...new Set(slots)].map((s) => [s, []]));
  for (const p of poolsByEra[o.era])
    buckets[full ? p.pos : group(p.pos)].push(p);
  if (!full) {
    for (const s of ["DEF", "MID", "ATT"]) {
      shuffle(buckets[s], rng);
      buckets.FLEX.push(
        ...buckets[s].splice(0, Math.floor(buckets[s].length / 3)),
      );
    }
  } else {
    for (const p of poolsByEra[o.era]) {
      const from = buckets[p.pos],
        to = p.secondary[0];
      if (
        to &&
        from.length > 2 * n * (p.pos === "CB" ? 2 : 1) &&
        rng() < 0.32
      ) {
        from.splice(from.indexOf(p), 1);
        buckets[to].push(p);
      }
    }
  }
  for (const a of Object.values(buckets)) shuffle(a, rng);
  let cb;
  if (full) {
    cb = buckets.CB.splice(0, Math.floor(buckets.CB.length / 2));
  }
  const groups = slots.map((slot, index) => {
    const list = index === 3 && full ? cb : buckets[slot];
    check(list.length >= 2 * n);
    const sorted = list.sort(
      (a, b) => b.rating - fit(b, slot) - a.rating + fit(a, slot),
    );
    const top = sorted.slice(0, Math.ceil(list.length / 2));
    const low = sorted.slice(top.length);
    const penalty = o.penalty === "Enabled";
    const count =
      penalty && o.style === "Competitive"
        ? n - 1
        : Math.min(top.length, n + (penalty ? 0 : 2));
    const lots = shuffle(top, rng).slice(0, count);
    const reserve = shuffle(low, rng).slice(0, n);
    const floor = Math.max(
      1,
      Math.round(
        (o.budget / slots.length) *
          (slot === "GK" ? 0.26 : slot === "ST" ? 0.36 : 0.33),
      ),
    );
    return {
      index,
      slot,
      floor,
      depth: list.length,
      lots: lots.map((p) => p.id),
      reserve: reserve.map((p) => p.id),
      order: shuffle(
        Array.from({ length: n }, (_, i) => i),
        rng,
      ),
    };
  });
  return shuffle(groups, rng);
}
function start(options, players, now, rng = Math.random, token = randomUUID()) {
  const o = {};
  for (const [k, values] of Object.entries(choices)) {
    o[k] = options[k] ?? values[0];
    if (!values.includes(o[k])) throw Error("Invalid auction setting");
  }
  const n = players.length;
  check(n >= 2 && n <= 6 && new Set(players.map((p) => p.id)).size === n);
  const groups = inventory(o, n, rng);
  let sum = 0;
  for (const t of groups.slice().reverse()) {
    t.hold = sum;
    sum += t.floor;
  }
  check(sum <= o.budget);
  return {
    version: 1,
    token,
    o,
    groups,
    board: players.map((p) => ({ id: p.id, cash: o.budget, picks: [] })),
    phase: "intro",
    start: now,
    deadline: now + 2500,
    i: 0,
    j: 0,
    round: 0,
    unsold: 0,
  };
}
const current = (g) => g.groups[g.i];
function open(g, now) {
  const t = current(g),
    p = lookup(g, t.lots[g.j]);
  const quality = (p.rating - (g.o.era === "Current" ? 80 : 90)) / 10;
  const unit = g.o.budget / g.groups.length;
  const demand = g.board.filter((b) => b.picks.length === g.i);
  const liquidity =
    mean(demand.map((b) => b.cash)) / (unit * (g.groups.length - g.i));
  const factor =
    1.85 +
    quality * 0.58 +
    (g.board.length / t.depth) * 0.35 +
    Math.min(0.25, liquidity * 0.16);
  g.open = Math.round(unit * factor);
  g.start = now;
  g.deadline = now + times[g.o.pace] + 900;
  g.phase = "play";
  g.round++;
  g.nonce = g.token + "-" + g.round;
  g.sale = null;
  g.awards = [];
}
function price(g, now) {
  const floor = current(g).floor;
  return Math.max(
    floor,
    Math.ceil(
      g.open -
        ((g.open - floor) * Math.max(0, now - g.start)) / times[g.o.pace],
    ),
  );
}
function buy(g, b, id, cost, kind) {
  const t = current(g),
    p = lookup(g, id),
    loss = fit(p, t.slot);
  check(
    b.picks.length === g.i &&
      Number.isFinite(loss) &&
      b.cash >= cost + t.hold &&
      cost >= t.floor,
  );
  const pick = {
    id,
    lot: g.round,
    index: t.index,
    slot: t.slot,
    cost,
    kind,
    loss,
    value: p.rating - loss,
    owner: b.id,
  };
  b.picks.push(pick);
  b.cash -= cost;
  return pick;
}
function close(g, now, sale) {
  const t = current(g);
  g.sale = sale;
  g.phase = "reveal";
  g.deadline = now + (g.o.pace === "Rapid" ? 1050 : 1800);
  if (!sale) g.unsold++;
  if (g.j + 1 === t.lots.length) {
    for (const k of t.order) {
      const b = g.board[k];
      if (b.picks.length === g.i)
        g.awards.push(
          buy(
            g,
            b,
            t.reserve[k],
            t.floor,
            g.o.penalty === "Enabled" ? "Penalty" : "Completion",
          ),
        );
    }
    if (g.awards.length) g.deadline += 900;
  }
}
function claim(g, id, data, now) {
  if (
    g.phase !== "play" ||
    data.nonce !== g.nonce ||
    now < g.start ||
    now >= g.deadline
  )
    return "Lot closed or already sold";
  const t = current(g),
    b = g.board.find((x) => x.id === id);
  if (data.player !== t.lots[g.j] || !b || b.picks.length !== g.i)
    return "Ineligible for this lot";
  const cost = price(g, now);
  if (cost + t.hold > b.cash)
    return "Wait for the price to fall. Future slots are reserved.";
  close(g, now, buy(g, b, data.player, cost, "Claim"));
  return null;
}
function advance(g, now) {
  if (g.phase === "finished" || now < g.deadline) return false;
  if (g.phase === "play") close(g, now, null);
  else {
    if (
      g.phase === "reveal" &&
      (++g.j === current(g).lots.length ||
        g.board.every((b) => b.picks.length > g.i))
    ) {
      g.i++;
      g.j = 0;
    }
    if (g.i === g.groups.length) {
      g.phase = "finished";
      g.deadline = null;
    } else open(g, now);
  }
  return true;
}
function score(g, b) {
  const lines = {};
  for (const x of b.picks) {
    const k = ["FLEX", "DEF", "MID", "ATT"].includes(x.slot)
      ? x.slot
      : group(x.slot);
    (lines[k] ??= []).push(x.value);
  }
  const breakdown = Object.fromEntries(
    Object.entries(lines).map(([k, a]) => [k, mean(a)]),
  );
  const avg = mean(b.picks.map((x) => x.value)) || 0;
  const total =
    Math.round(
      (avg * 0.7 +
        Math.min(avg, ...Object.values(breakdown)) * 0.15 +
        (b.picks.length ? Math.min(...b.picks.map((x) => x.value)) : 0) *
          0.15) *
        100,
    ) / 100;
  return { total, breakdown };
}
function rank(g) {
  return g.board
    .map((b) => ({ ...b, ...score(g, b) }))
    .sort((a, b) => b.total - a.total || b.cash - a.cash);
}
function view(g) {
  const t = current(g),
    player = t && lookup(g, t.lots[g.j]);
  const board = rank(g).map((b) => ({
    ...b,
    picks: b.picks.map((x) => ({ ...x, p: lookup(g, x.id) })),
  }));
  const { phase, start, deadline, nonce, open, round, i, j, unsold } = g;
  return {
    phase,
    start,
    deadline,
    nonce,
    open,
    round,
    i,
    j,
    unsold,
    board,
    player,
    fall: times[g.o.pace],
    slot: t?.slot,
    floor: t?.floor,
    hold: t?.hold,
    opportunities: t?.lots.length,
    next: g.groups[i + 1]?.slot,
    sale: g.sale,
    awards: g.awards,
  };
}
function validate(g, players) {
  check(
    g.version === 1 &&
      ["intro", "play", "reveal", "finished"].includes(g.phase),
  );
  check(
    typeof g.token === "string" &&
      Number.isInteger(g.round) &&
      Number.isInteger(g.i) &&
      Number.isInteger(g.j),
  );
  if (g.phase === "play" || g.phase === "reveal") {
    check(
      g.nonce === g.token + "-" + g.round &&
        Number.isFinite(g.start) &&
        Number.isInteger(g.open) &&
        g.open >= current(g).floor,
    );
    if (g.phase === "play")
      check(g.deadline === g.start + times[g.o.pace] + 900);
  }
  const slots = g.o.squadFormat === "Full XI" ? roles : quick,
    n = players.length;
  check(
    n >= 2 &&
      n <= 6 &&
      g.board.length === n &&
      slots.length === g.groups.length &&
      new Set(g.groups.map((t) => t.index)).size === slots.length,
  );
  for (const [k, a] of Object.entries(choices)) check(a.includes(g.o[k]));
  const seen = new Set(),
    owned = new Set();
  let sum = 0;
  for (const t of g.groups.slice().reverse()) {
    check(
      t.slot === slots[t.index] &&
        t.hold === sum &&
        Number.isInteger(t.floor) &&
        t.floor > 0 &&
        t.reserve.length === n &&
        t.lots.length > 0 &&
        t.order.slice().sort().join("") === "012345".slice(0, n),
    );
    sum += t.floor;
    for (const id of [...t.lots, ...t.reserve]) {
      check(!seen.has(id) && eligible(lookup(g, id), t.slot));
      seen.add(id);
    }
  }
  check(
    g.phase === "finished"
      ? g.i === slots.length
      : current(g)?.lots[g.j] && Number.isFinite(g.deadline),
  );
  g.board.forEach((b, k) => {
    check(
      players[k].id === b.id &&
        b.cash >= 0 &&
        b.picks.length >= g.i &&
        b.picks.length <= g.i + 1,
    );
    let cash = g.o.budget;
    b.picks.forEach((x, i) => {
      const t = g.groups[i];
      check(
        !owned.has(x.id) &&
          x.owner === b.id &&
          t.index === x.index &&
          x.slot === t.slot &&
          Number.isInteger(x.cost) &&
          x.cost >= t.floor &&
          x.value === lookup(g, x.id).rating - fit(lookup(g, x.id), t.slot) &&
          (x.kind === "Claim"
            ? t.lots.includes(x.id) &&
              (i < g.i ||
                t.lots.indexOf(x.id) < g.j + (g.phase === "reveal" ? 1 : 0))
            : t.reserve[k] === x.id &&
              x.cost === t.floor &&
              (i < g.i || (g.phase === "reveal" && g.j === t.lots.length - 1))),
      );
      owned.add(x.id);
      cash -= x.cost;
    });
    check(
      cash === b.cash &&
        cash >=
          (g.groups[b.picks.length]?.hold || 0) +
            (g.groups[b.picks.length]?.floor || 0),
    );
  });
  return true;
}
module.exports = {
  choices,
  start,
  claim,
  price,
  advance,
  rank,
  view,
  validate,
  lookup,
  current,
  times,
};
