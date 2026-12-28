const a = require("../games/auction"),
  { eligible } = require("../games/auctionData");
let seed = 72519;
function rng() {
  return (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
const styles = [
  "early",
  "patient",
  "balanced",
  "stars",
  "thrifty",
  "attack",
  "random",
];
function stats() {
  return {
    games: 0,
    failed: 0,
    squads: 0,
    complete: 0,
    ms: 0,
    lots: 0,
    unsold: 0,
    claims: 0,
    overUnit150: 0,
    penalties: 0,
    completion: 0,
    spend: 0,
    budgets: 0,
    picks: 0,
    duplicates: 0,
    illegal: 0,
    negative: 0,
    invalidAccepted: 0,
    shortages: 0,
    prices: {},
    ratings: {},
    appearances: {},
    bargains: {},
    strategy: Object.fromEntries(styles.map((s) => [s, { wins: 0, plays: 0 }])),
  };
}
const count = (m, k) => (m[k] = (m[k] || 0) + 1);
const previousGames = new Map(),
  diversity = {};
const results = { diversity, seed, bands: {}, cells: {}, modes: {} };
for (let run = 0; run < +(process.argv[2] || 100000); run++) {
  let f = run;
  function pick(xs) {
    const x = xs[f % xs.length];
    f = Math.floor(f / xs.length);
    return x;
  }
  const refusal = process.env.PASSIVE_TRIAL === "1";
  const n = pick([2, 3, 4, 5, 6]),
    o = Object.fromEntries(
      Object.entries(a.choices).map(([k, v]) => [k, pick(v)]),
    );
  const key = [n, ...Object.values(o)].join("/"),
    m = (results.modes[o.era] ??= stats()),
    c = (results.cells[key] ??= {
      games: 0,
      ms: 0,
      spend: 0,
      penalties: 0,
      wins: {},
      plays: {},
    });
  m.games++;
  c.games++;
  try {
    const managers = Array.from({ length: n }, (_, id) => ({
      id,
      style: styles[Math.floor(rng() * styles.length)],
    }));
    const previous = previousGames.get(key);
    const g = a.start(
        o,
        managers,
        0,
        undefined,
        "test",
        previous,
        (seed ^ run) >>> 0,
      ),
      unit = o.budget / g.groups.length;
    const stats = (m.schedule ??= {
      first: {},
      transitions: {},
      repeated: 0,
      verified: 0,
      quality: 0,
      duplicateAwards: 0,
    });
    count(stats.first, g.groups[0].slot);
    g.groups.slice(1).forEach((x, i) => {
      count(stats.transitions, g.groups[i].slot + ">" + x.slot);
      if (x.slot === g.groups[i].slot) stats.repeated++;
    });
    if (process.env.VERIFY_DRAW || run % 19 === 0) {
      const copy = a.start(o, managers, 0, undefined, "test", previous, g.seed);
      if (JSON.stringify(copy.groups) !== JSON.stringify(g.groups))
        throw Error("seed mismatch");
      stats.verified++;
    }
    const label = [o.era, o.style, o.penalty, n, o.squadFormat].join("/");
    const u = (results.bands[label] ??= {
      games: 0,
      groups: 0,
      roles: {},
      gap: 0,
      miss: 0,
      zero: 0,
      claims: 0,
      penalties: 0,
      completions: 0,
      spent: 0,
      available: 0,
      ms: 0,
      early: [0, 0, 0],
      late: [0, 0, 0],
      stars: [0, 0],
      others: [0, 0],
      passive: [0, 0],
    });
    u.games++;
    for (const t of g.groups) {
      const l = (u.roles[t.slot] ??= {
        count: 0,
        total: 0,
        min: 999,
        depth: 0,
      });
      l.count++;
      l.total += t.gap;
      l.min = Math.min(l.min, t.gap);
      l.depth += t.depth;
      u.groups++;
      u.gap += t.gap;
      if (t.gap < t.target) u.miss++;
      if (!t.gap) u.zero++;
    }
    let time = 0;
    while (g.phase !== "finished") {
      if (g.round > 100) throw Error("Deadlock");
      if (g.phase === "play") {
        const t = a.current(g),
          player = t.lots[g.j],
          p = a.lookup(g, player);
        const q = (p.rating - (o.era === "Current" ? 82 : 91)) / 10;
        let best = Infinity,
          winner;
        m.lots++;
        if (!a.claim(g, 0, { nonce: "stale", player }, g.start))
          m.invalidAccepted++;
        for (const b of g.board) {
          if (b.picks.length > g.i || (refusal && b.id === 0)) continue;
          const threshold = {
            early: 1.56,
            patient: 0.57 + 0.4 * q,
            balanced: 1 + 0.42 * q,
            stars: q > 0.35 ? 1.8 : 0.52,
            thrifty: 0.76,
            attack: ["LW", "ST", "RW", "ATT"].includes(t.slot) ? 1.6 : 0.86,
            random: 0.2 + rng() * 1.75,
          }[managers[b.id].style];
          const max = Math.min(
            Math.floor(threshold * unit * (0.85 + 0.3 * rng())),
            b.cash - t.hold,
          );
          const delay =
            Math.max(0, 1 - (max - t.floor) / (g.open - t.floor)) *
              a.times[o.pace] +
            50 +
            400 * rng();
          if (delay < best && max >= t.floor && rng() > 0.055) {
            best = delay;
            winner = b;
          }
        }
        if (winner) {
          time = Math.ceil(g.start + best);
          const err = a.claim(g, winner.id, { nonce: g.nonce, player }, time);
          if (err) throw Error(err);
          continue;
        }
      }
      time = g.deadline;
      a.advance(g, time);
    }
    a.validate(g, managers);
    const seen = [
      ...new Set([
        ...g.history.map((e) => e.id),
        ...g.board.flatMap((b) => b.picks.map((p) => p.id)),
      ]),
    ];
    previousGames.set(key, { o: g.o, groups: g.groups, seen });
    const d = (diversity[o.era] ??= {
      players: {},
      orders: {},
      pairs: 0,
      repeat: 0,
      den: 0,
      starRepeat: 0,
      stars: 0,
      unique: 0,
      quality: 0,
    });
    count(d.orders, g.groups.map((x) => x.slot).join("-"));
    d.unique += seen.length;
    if (previous) {
      d.pairs++;
      d.den += seen.length;
      for (const id of seen) d.repeat += +previous.seen.includes(id);
    }
    const record = (id) =>
      (d.players[id] ??= {
        premium: 0,
        reserve: 0,
        shown: 0,
        fallback: 0,
        star: 0,
        full: 0,
        quick: 0,
      });
    for (const t of g.groups) {
      for (const id of t.lots) record(id).premium++;
      for (const id of t.reserve) record(id).reserve++;
      const star = t.lots.reduce((a1, b) =>
        a.lookup(g, a1).rating >= a.lookup(g, b).rating ? a1 : b,
      );
      record(star).star++;
      if (previous) {
        d.stars++;
        d.starRepeat += +previous.seen.includes(star);
      }
    }
    for (const e of g.history) {
      record(e.id).shown++;
      record(e.id)[o.squadFormat === "Full XI" ? "full" : "quick"]++;
    }
    for (const b of g.board)
      for (const x of b.picks) {
        d.quality += x.value;
        if (x.kind !== "Claim") record(x.id).fallback++;
      }

    if (
      g.board.some((b) =>
        b.picks.some(
          (x) => !["Penalty", "Completion", "Claim"].includes(x.kind),
        ),
      )
    )
      throw Error("Pending purchase");
    if ((run + 1) % 10000 === 0) console.error("Completed", run + 1);
    u.ms += time;
    for (const e of g.history)
      if (e.sale) {
        const bucket =
          e.closed - e.start < a.times[o.pace] * 0.5 ? u.early : u.late;
        bucket[0]++;
        bucket[1] += e.sale.cost / unit;
        bucket[2] += e.sale.value;
      }
    m.ms += time;
    c.ms += time;
    m.unsold += g.unsold;
    const ids = new Set();
    for (const b of g.board)
      if (new Set(b.picks.map((x) => x.index)).size !== g.groups.length) {
        stats.duplicateAwards++;
        throw Error("Duplicate slot");
      }
    stats.quality += a.rank(g).reduce((s, b) => s + b.total, 0);
    const ranked = a.rank(g),
      leaders = ranked.filter(
        (x) => x.total === ranked[0].total && x.cash === ranked[0].cash,
      );
    for (const b of ranked) {
      const s = managers[b.id].style;
      if (refusal && b.id === 0) {
        m.passiveEntries = (m.passiveEntries || 0) + 1;
        m.passiveWins =
          (m.passiveWins || 0) + (leaders.includes(b) ? 1 / leaders.length : 0);
      }
      m.strategy[s].plays++;
      count(c.plays, s);
      if (leaders.includes(b)) {
        m.strategy[s].wins += 1 / leaders.length;
        c.wins[s] = (c.wins[s] || 0) + 1 / leaders.length;
      }
      const star = b.picks.some(
        (x) => x.kind === "Claim" && a.lookup(g, x.id).tier === "Generational",
      );
      const share = leaders.includes(b) ? 1 / leaders.length : 0;
      const bin = star ? u.stars : u.others;
      bin[0]++;
      bin[1] += share;
      if (b.picks.every((x) => x.kind !== "Claim")) {
        u.passive[0]++;
        u.passive[1] += share;
      }
      u.available += o.budget;
      u.spent += o.budget - b.cash;
      m.squads++;
      m.budgets += o.budget;
      m.spend += o.budget - b.cash;
      c.spend += o.budget - b.cash;
      if (b.cash < 0) m.negative++;
      if (b.picks.length === g.groups.length) m.complete++;
      else m.shortages++;
      let best = 0,
        bargain;
      for (const x of b.picks) {
        if (ids.has(x.id)) m.duplicates++;
        ids.add(x.id);
        if (!eligible(a.lookup(g, x.id), x.slot)) m.illegal++;
        u[
          x.kind === "Claim"
            ? "claims"
            : x.kind === "Penalty"
              ? "penalties"
              : "completions"
        ]++;
        m.picks++;
        count(m.prices, x.cost);
        count(m.ratings, x.value);
        count(m.appearances, x.id);
        if (x.kind === "Penalty") {
          m.penalties++;
          c.penalties++;
        } else if (x.kind === "Completion") m.completion++;
        else {
          m.claims++;
          if (x.cost > unit * 1.5) m.overUnit150++;
          if (x.value / x.cost > best) {
            best = x.value / x.cost;
            bargain = x.id;
          }
        }
      }
      if (bargain) count(m.bargains, bargain);
    }
  } catch (e) {
    m.failed++;
    if (m.failed === 1) console.error(key, e);
  }
}
for (const m of Object.values(results.modes)) {
  console.error(
    m.games,
    m.failed,
    m.ms / m.games,
    m.spend / m.budgets,
    m.penalties / m.picks,
    Object.values(m.strategy).map((s) => Math.round((s.wins / s.plays) * 100)),
  );
  if (
    m.failed ||
    m.duplicates ||
    m.illegal ||
    m.negative ||
    m.shortages ||
    m.invalidAccepted
  )
    process.exitCode = 1;
}
console.log(JSON.stringify(results));
