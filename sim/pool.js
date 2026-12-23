const { normalize } = require("../metrics");
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const cap = (x, l = 0, h = 1) => Math.max(l, Math.min(h, x));
const fields = {
  MIN: "min",
  M: "mp",
  G: "goals",
  A: "assists",
  SH: "shots",
  SOT: "shotsOnTarget",
  TCH: "touches",
  "TCH-BOX": "touchesInBox",
  TKL: "tackles",
  INT: "interceptions",
  CLR: "clearances",
  SV: "saves",
  CS: "cleanSheets",
  GC: "goalsAgainst",
  "SV-PK": "pkSaved",
  YC: "yellowCards",
  FOUL: "foulsCommitted",
  KP: "keyPasses",
  PROG: "progressivePasses",
  CARRY: "progressiveCarries",
  DR: "takeOnsSucc",
  PASS: "passCmpPct",
  AIR: "aerialWinPct",
  STOP: "savePct",
  XG: "npxG",
  FACED: "pkFaced",
};
const rate = (p, k) =>
  p[k] == null
    ? null
    : ["AIR", "PASS", "STOP"].includes(k)
      ? p[k]
      : (90 * p[k]) / Math.max(1, p.MIN);
const means = new Map();
function expand(original, players) {
  const pools = Object.fromEntries(
    Object.entries(original).map(([k, v]) => [
      k,
      v.map((x) => ({ ...x, source: "Original draft" })),
    ]),
  );
  const seen = new Set(
    Object.values(pools)
      .flat()
      .map((p) => normalize(p.name)),
  );
  for (const [i, pos, tm, key] of require("../data/positions.json")) {
    const p = players[i];
    if (!p || p.normalizedName !== key || p.source !== "CSV")
      throw Error("Rebuild positions for this snapshot");
    if (seen.has(key)) continue;
    seen.add(key);
    const row = {
      name: p.name,
      league: p.league,
      club: p.club,
      tm,
      source: "Oct 2025",
    };
    for (const [k, f] of Object.entries(fields))
      if (Number.isFinite(p[f])) row[k] = p[f];
    pools[pos].push(row);
  }
  for (const [pos, rows] of Object.entries(pools)) {
    const old = rows.filter((p) => !p.tm),
      center = avg(old.map((p) => p.r));
    for (const group of [old, rows.filter((p) => p.tm)]) {
      if (!group.length) continue;
      const dist = {};
      for (const k of Object.keys(fields)) {
        const a = group.map((p) => rate(p, k)).filter(Number.isFinite);
        if (a.length >= 5) {
          const m = avg(a);
          dist[k] = [m, Math.sqrt(avg(a.map((x) => (x - m) ** 2)))];
        }
      }
      means.set(pos + group[0].source, dist);
      if (group === old) continue;
      for (const p of group) {
        const keys =
          pos === "GK"
            ? ["STOP", "CS", "-GC"]
            : ["CB", "LB", "RB", "DM"].includes(pos)
              ? ["TKL", "INT", "AIR", "PASS", "PROG", "A"]
              : ["AM", "CM"].includes(pos)
                ? ["KP", "PROG", "PASS", "G", "A", "INT"]
                : ["G", "SOT", "XG", "A", "KP", "DR"];
        const z = avg(
          keys.map(
            (k) =>
              standard(p, k.replace("-", ""), dist) *
              (k.startsWith("-") ? -1 : 1),
          ),
        );
        p.r = +(center + (0.54 * z * p.MIN) / (p.MIN + 540)).toFixed(2);
      }
    }
  }
  return pools;
}
function standard(p, k, d) {
  const x = rate(p, k),
    v = d[k];
  return x == null || !v?.[1] ? 0 : cap((x - v[0]) / v[1], -2, 2);
}
function profile(p, pos, id) {
  const source = p.source || "Original draft",
    d = means.get(pos + source) || {},
    confidence = p.MIN / (p.MIN + 720);
  const quality = cap((p.r - 6.8) * 1.7, -1, 1);
  const missing = new Set();
  function skill(...keys) {
    const z = avg(
      keys.map((k) => {
        if (p[k] == null || !d[k]?.[1]) missing.add(k);
        return standard(p, k, d);
      }),
    );
    return +cap(
      0.5 + confidence * (0.23 * z + 0.18 * quality),
      0.08,
      0.92,
    ).toFixed(3);
  }
  return {
    id,
    pos,
    name: p.name,
    source,
    r: p.r,
    confidence,
    finish: skill("G", "SOT", "XG"),
    create: skill("A", "KP", "PROG"),
    carry: skill("DR", "CARRY", "TCH-BOX"),
    pass: skill("PASS", "TCH", "PROG"),
    def: skill("TKL", "INT", "CLR"),
    air: skill("AIR", "CLR"),
    risk: skill("FOUL", "YC"),
    stop: skill("STOP", "CS"),
    penalty: p.FACED ? (p["SV-PK"] ?? 0.2 * p.FACED) + 0 : 0,
    faced: p.FACED || 0,
    missing: [...missing],
  };
}
function draw(rows, used, history, rng) {
  const list = rows.filter((p) => !used.has(normalize(p.name)));
  if (list.length < 6) throw Error("Not enough distinct players");
  const tilt = (rng() - 0.45) * 1.2;
  return list
    .map((p) => {
      const key = normalize(p.name),
        age = history.findIndex((a) => a.has(key));
      const w =
        (age < 0 ? 1 : ([0.12, 0.4, 0.72][age] ?? 1)) *
        Math.exp(tilt * (p.r - 6.8));
      return [p, -Math.log(1 - rng()) / w];
    })
    .sort((a, b) => a[1] - b[1])
    .slice(0, 6)
    .map((x) => x[0]);
}
module.exports = { expand, draw, cap, avg, profile };
