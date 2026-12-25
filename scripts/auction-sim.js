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
const results = { seed, cells: {}, modes: {} };
for (let run = 0; run < +(process.argv[2] || 100000); run++) {
  let f = run;
  function pick(xs) {
    const x = xs[f % xs.length];
    f = Math.floor(f / xs.length);
    return x;
  }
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
    const g = a.start(o, managers, 0, rng, "test"),
      unit = o.budget / g.groups.length;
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
          if (b.picks.length > g.i) continue;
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
    m.ms += time;
    c.ms += time;
    m.unsold += g.unsold;
    const ids = new Set();
    const ranked = a.rank(g),
      leaders = ranked.filter(
        (x) => x.total === ranked[0].total && x.cash === ranked[0].cash,
      );
    for (const b of ranked) {
      const s = managers[b.id].style;
      m.strategy[s].plays++;
      count(c.plays, s);
      if (leaders.includes(b)) {
        m.strategy[s].wins += 1 / leaders.length;
        c.wins[s] = (c.wins[s] || 0) + 1 / leaders.length;
      }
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
