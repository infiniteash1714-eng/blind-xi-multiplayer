const { randomUUID, randomInt } = require("node:crypto");
const {
  legacy,
  archiveV2,
  archiveV3,
  roles,
  quick,
  group,
  eligible,
  poolsByEra,
} = require("./auctionData");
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
const lookup = (g, id) =>
  g.version === 1
    ? legacy[g.o.era].find((p) => p.id === id)
    : g.version === 2
      ? archiveV2[g.o.era].find((p) => p.id === id)
      : g.version === 3
        ? archiveV3[g.o.era].find((p) => p.id === id)
        : maps[g.o.era].get(id);
function seeded(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
// Exponential race samples without replacement. Consume randomness once per
// candidate, never from the comparator (sort implementations differ).
function sample(pool, count, weight, rng) {
  return pool
    .map((p) => ({ p, key: -Math.log(Math.max(1e-12, rng())) / weight(p) }))
    .sort((a, b) => a.key - b.key)
    .slice(0, count)
    .map((x) => x.p);
}
function selectBand(list, slot, n, o, rng, recent, weighting) {
  const points = (p) => p.rating - fit(p, slot);
  const sorted = list.sort((a, b) => points(b) - points(a));
  const penalties = o.penalty === "Enabled",
    hard = o.style === "Competitive";
  const count = penalties ? (hard ? n - 1 : n) : n + 2;
  const target = penalties ? (hard ? 7 : 3) : 1;
  check(sorted.length >= count + n);
  // Choose a feasible cut by adjusted rating, then sample from both bands.
  const cap = points(sorted[count - 1]),
    bottom = points(sorted[sorted.length - n]);
  // Occasionally relax the target, but always leave n feasible reserves.
  const gap = Math.max(0, Math.min(rng() < 0.22 ? 0 : target, cap - bottom));
  const premium = sorted.slice(0, -n).filter((p) => points(p) >= bottom + gap);
  // The smaller historical pool repeats more after v4 peak compression.
  // Keep a non-zero draw chance even when most of the slot just appeared.
  const repeatWeight = o.era === "All-Time" ? 0.015 : 0.055;
  const freshness = (p) => (recent.has(p.id) ? repeatWeight : 1);
  const temperature = o.era === "Current" ? 5.5 : 6.5;
  const offers = sample(
    premium,
    count,
    (p) =>
      freshness(p) *
      (weighting === 2 &&
      o.era === "Current" &&
      points(p) <= 83 &&
      (n <= 3 || slot === "LB")
        ? 0.45
        : 1) *
      Math.exp((points(p) - points(sorted[0])) / temperature) *
      (p.confidence === "limited" ? 0.92 : 1),
    rng,
  );
  const worst = Math.min(...offers.map(points));
  const candidates = sorted.filter(
    (p) => !offers.includes(p) && points(p) <= worst - gap,
  );
  check(candidates.length >= n);
  const reserve = sample(
    candidates,
    n,
    (p) =>
      freshness(p) *
      Math.exp((points(p) - worst) * (hard && penalties ? -0.12 : 0.25)),
    rng,
  );
  return {
    lots: shuffle(offers, rng).map((p) => p.id),
    reserve: reserve.map((p) => p.id),
    gap: worst - Math.max(...reserve.map(points)),
    target,
  };
}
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
function inventory(o, n, rng, recent, weighting) {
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
    for (const p of shuffle([...poolsByEra[o.era]], rng)) {
      const from = buckets[p.pos],
        to = p.secondary[0];
      if (
        to &&
        from.length > (2 * n + 2) * (p.pos === "CB" ? 2 : 1) &&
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
    cb = [];
    const rest = [];
    buckets.CB.sort((a, b) => b.rating - a.rating).forEach((p, i) =>
      (i % 2 ? cb : rest).push(p),
    );
    for (let i = 0; i < cb.length; i++)
      if (rng() < 0.5) [cb[i], rest[i]] = [rest[i], cb[i]];
    buckets.CB = rest;
  }
  const groups = slots.map((slot, index) => {
    const list = index === 3 && full ? cb : buckets[slot];
    check(list.length >= 2 * n);
    const band = selectBand(list, slot, n, o, rng, recent, weighting);
    const floor = Math.max(
      1,
      Math.round(
        (o.budget / slots.length) *
          ((o.penalty === "Disabled"
            ? 0.56
            : o.style === "Casual"
              ? 0.48
              : 0.42) +
            (slot === "GK" ? -0.04 : slot === "ST" ? 0.04 : 0)),
      ),
    );
    return {
      index,
      slot,
      floor,
      depth: list.length,
      ...band,
      order: shuffle(
        Array.from({ length: n }, (_, i) => i),
        rng,
      ),
    };
  });
  // Rejection sampling preserves the relative probabilities of legal orders.
  shuffle(groups, rng);
  for (
    let i = 0;
    i < 16 && groups.some((t, k) => t.slot === groups[k - 1]?.slot);
    i++
  )
    shuffle(groups, rng);
  const adjacent = groups.findIndex((t, k) => t.slot === groups[k - 1]?.slot);
  if (adjacent >= 0)
    groups.splice(
      adjacent === 1 ? groups.length : 0,
      0,
      groups.splice(adjacent, 1)[0],
    );
  return groups;
}
function visibleIds(g) {
  return [
    ...new Set([
      ...(g.history || []).map((e) => e.id),
      ...(g.board || []).flatMap((b) => b.picks.map((p) => p.id)),
    ]),
  ];
}
function start(
  options,
  players,
  now,
  rng,
  token = randomUUID(),
  previous = null,
  seed = randomInt(4294967296),
  weighting = 2,
) {
  const o = {};
  for (const [k, values] of Object.entries(choices)) {
    o[k] = options[k] ?? values[0];
    if (!values.includes(o[k])) throw Error("Invalid auction setting");
  }
  const n = players.length;
  check(n >= 2 && n <= 6 && new Set(players.map((p) => p.id)).size === n);
  rng ??= seeded(seed);
  const recent = new Set();
  if (previous?.o.era === o.era && previous.o.squadFormat === o.squadFormat) {
    const seen = previous.seen ?? visibleIds(previous);
    check(Array.isArray(seen) && seen.length <= 154);
    for (const id of seen) if (maps[o.era].has(id)) recent.add(id);
  }
  let groups,
    draws = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    groups = inventory(o, n, rng, recent, weighting);
    draws++;
    if (
      !previous ||
      previous.o.era !== o.era ||
      previous.o.squadFormat !== o.squadFormat
    )
      break;
    if (
      groups.some((t, i) => t.slot !== previous.groups[i].slot) &&
      groups.some(
        (t) =>
          t.lots.join() !==
          previous.groups.find((x) => x.index === t.index).lots.join(),
      )
    )
      break;
  }

  let sum = 0;
  for (const t of groups.slice().reverse()) {
    t.hold = sum;
    sum += t.floor;
  }
  check(sum <= o.budget);
  return {
    scheduler: 3,
    weighting,
    recent: [...recent],
    version: 4,
    seed,
    draws,
    history: [],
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
const duration = (g) => g.speed ?? times[g.o.pace];
function open(g, now) {
  if (g.nextSpeed) {
    g.speed = g.nextSpeed;
    delete g.nextSpeed;
  }
  const t = current(g),
    p = lookup(g, t.lots[g.j]);
  const quality = (p.rating - (g.o.era === "Current" ? 80 : 90)) / 10;
  const unit = g.o.budget / g.groups.length;
  const demand = g.board.filter((b) => b.picks.length === g.i);
  const liquidity =
    mean(demand.map((b) => b.cash)) / (unit * (g.groups.length - g.i));
  const factor =
    1.72 +
    quality * 0.62 +
    (g.board.length / t.depth) * 0.35 +
    Math.min(0.25, liquidity * 0.16);
  g.open = Math.round(unit * factor);
  g.start = now;
  g.deadline = now + duration(g) + 900;
  g.phase = "play";
  g.round++;
  g.nonce = g.token + "-" + g.round;
  g.sale = null;
  delete g.receipt;
  g.awards = [];
  if (g.history)
    g.history.push({
      lot: g.round,
      slot: t.slot,
      id: p.id,
      open: g.open,
      start: now,
    });
}
function price(g, now) {
  const floor = current(g).floor;
  return Math.max(
    floor,
    Math.ceil(
      g.open - ((g.open - floor) * Math.max(0, now - g.start)) / duration(g),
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
  if (g.history) Object.assign(g.history.at(-1), { closed: now, sale });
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
            g.o.penalty === "Enabled"
              ? "Penalty"
              : g.version === 1
                ? "Completion"
                : "Held",
          ),
        );
    }
    if (g.history) {
      g.awards = g.awards.filter((x) => x.kind !== "Held");
      g.history.at(-1).awards = g.awards;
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
      if (g.history) {
        g.awards = [];
        for (const b of g.board)
          for (const x of b.picks)
            if (x.kind === "Held") {
              x.kind = "Completion";
              x.lot = g.round;
              g.awards.push(x);
            }
        g.history.at(-1).completion = g.awards;
      }
      g.phase = "finished";
      g.deadline = null;
    } else open(g, now);
  }
  return true;
}
function score(g, b) {
  b = { ...b, picks: b.picks.filter((x) => x.kind !== "Held") };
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
    player = t && g.phase !== "intro" ? lookup(g, t.lots[g.j]) : undefined;
  const board = rank(g).map((b) => ({
    ...b,
    cash:
      b.cash +
      b.picks.filter((x) => x.kind === "Held").reduce((s, x) => s + x.cost, 0),
    locked: b.picks
      .filter((x) => x.kind === "Held")
      .reduce((s, x) => s + x.cost, 0),
    queued: b.picks.filter((x) => x.kind === "Held").map((x) => x.slot),
    filled: b.picks.length > g.i,
    picks: b.picks
      .filter((x) => x.kind !== "Held")
      .map((x) => ({ ...x, p: lookup(g, x.id) })),
  }));
  const { phase, start, deadline, nonce, open, round, i, j, unsold } = g;
  return {
    match: g.token,
    version: g.version,
    lot: g.round,
    replay:
      phase === "finished" && g.history
        ? {
            actions: g.actions,
            scheduler: g.scheduler,
            weighting: g.weighting ?? 1,
            ...(g.scheduler === 3
              ? { recent: g.recent, inventory: g.groups }
              : {}),
            seed: g.seed,
            draws: g.draws,
            version: g.version,
            pool: g.o.era + "-v" + g.version,
            events: g.history.map((e) => ({
              ...e,
              name: lookup(g, e.id).name,
            })),
            order: g.groups.map((t) => t.order),
          }
        : undefined,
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
    fall: duration(g),
    nextSpeed: g.nextSpeed,
    revision: g.revision || 0,
    actions: g.actions?.slice(-4),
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
    [1, 2, 3, 4].includes(g.version) &&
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
    if (g.phase === "play") check(g.deadline === g.start + duration(g) + 900);
  }
  for (const speed of [g.speed, g.nextSpeed])
    if (speed !== undefined)
      check(Number.isInteger(speed) && speed >= 3500 && speed <= 10500);
  if (g.version >= 2) {
    if (g.scheduler === 3)
      check(
        Array.isArray(g.recent) &&
          g.recent.length <= 154 &&
          new Set(g.recent).size === g.recent.length &&
          g.recent.every((id) => lookup(g, id)),
      );
    check(Number.isInteger(g.seed) && g.history.length === g.round);
    g.history.forEach((e, i) =>
      check(
        e.lot === i + 1 &&
          lookup(g, e.id) &&
          (!e.sale ||
            g.board.some(
              (b) =>
                b.id === e.sale.owner &&
                b.picks.some((x) => x.id === e.id && x.cost === e.sale.cost),
            )),
      ),
    );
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
            : x.kind ===
                (g.o.penalty === "Enabled"
                  ? "Penalty"
                  : g.version === 1 || g.phase === "finished"
                    ? "Completion"
                    : "Held") &&
              t.reserve[k] === x.id &&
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
function practice(g, now) {
  if (g.phase !== "play" || now >= g.deadline || !g.ai) return false;
  const t = current(g),
    player = t.lots[g.j],
    p = lookup(g, player);
  const rng = seeded((g.seed + Math.imul(g.round, 1234567)) >>> 0);
  const unit = g.o.budget / g.groups.length;
  const candidates = [];
  for (const b of g.board.slice(1)) {
    const roll = rng(),
      delay = 250 + 550 * rng();
    if (b.picks.length !== g.i) continue;
    const ratio = b.cash / ((g.groups.length - g.i) * unit);
    const quality = (p.rating - (g.o.era === "Current" ? 83 : 89)) / 10;
    const style = g.ai[b.id];
    const bid = {
      Patient: 0.65,
      Balanced: 1,
      Stars: quality > 0.45 ? 1.55 : 0.7,
    }[style];
    const limit = Math.min(
      b.cash - t.hold,
      Math.floor(
        unit *
          Math.max(0.4, bid + quality * 0.32 + (roll - 0.5) * 0.35) *
          Math.min(1.4, ratio),
      ),
    );
    const at =
      g.start +
      delay +
      duration(g) * Math.max(0, (g.open - limit) / (g.open - t.floor));
    if (now >= at && price(g, now) <= limit) candidates.push({ id: b.id, at });
  }
  const winner = candidates.sort((a, b) => a.at - b.at)[0];
  return !!winner && !claim(g, winner.id, { nonce: g.nonce, player }, now);
}
module.exports = {
  practice,
  seeded,
  visibleIds,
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
