const crypto = require("crypto"),
  assert = require("assert/strict");
let seed = 1714;
const original = crypto.randomInt;
crypto.randomInt = (n) =>
  Math.floor(
    ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32) * n,
  );
const h = require("../games/higherLower");
crypto.randomInt = original;
const buckets = {};
for (const league of [
  "All",
  "Premier League",
  "La Liga",
  "Bundesliga",
  "Serie A",
  "Ligue 1",
])
  for (const pool of ["all", "attack", "passing", "defense", "keeper"])
    for (let i = 0; i < 100; i++) {
      const g = h.start(
        { league, pool, lives: 3, seconds: 12 },
        [{ id: "a" }, { id: "b" }],
        0,
      );
      let prev = [],
        key;
      for (let r = 1; r <= 10; r++) {
        const ids = g.pair.map((p) => p.normalizedName);
        assert(
          ids[0] !== ids[1] &&
            g.values.every(Number.isFinite) &&
            g.gap > 0 &&
            g.pair.every(
              (p) => p.min >= 270 && (league === "All" || p.league === league),
            ),
        );
        assert(!g.rate || !/(Pct|Dist)$/.test(g.key));
        for (const [j, p] of g.pair.entries()) {
          const raw = p[g.key];
          assert(p.source === "CSV" && Number.isFinite(raw));
          assert.equal(
            g.values[j],
            g.rate ? Number(((raw * 90) / p.min).toFixed(2)) : raw,
          );
          const { groups } = require("../metrics");
          assert.equal(groups.keeper.includes(g.key), p.primaryRole === "GK");
          assert(pool === "all" || groups[pool].includes(g.key));
        }
        for (const label of [
          league,
          "overall",
          pool,
          "r" + r,
          league + "/" + pool,
        ]) {
          const b = (buckets[label] ??= {
            gaps: [],
            rate: 0,
            repeat: 0,
            metric: 0,
            higher: 0,
          });
          b.gaps.push(g.gap);
          b.rate += +g.rate;
          b.repeat += +ids.some((x) => prev.includes(x));
          b.metric += +(key === g.key);
          b.higher += +(g.direction === "HIGHER");
        }
        prev = ids;
        key = g.key;
        const win =
          g.direction === "HIGHER"
            ? +(g.values[1] > g.values[0])
            : +(g.values[1] < g.values[0]);
        for (const id of ["a", "b"]) assert(h.answer(g, id, win, g.start + 1));
        h.advance(g, g.start + 1);
        assert.equal(g.correct, win);
        h.advance(g, g.deadline);
      }
    }
console.log(
  "group n p10 median p90 near<=5% per90 repeatPlayer repeatMetric higher (%)",
);
for (const [k, b] of Object.entries(buckets)) {
  const a = b.gaps.sort((a, b) => a - b),
    n = a.length;
  console.log(
    k,
    n,
    ...[
      a[n / 10],
      a[n / 2],
      a[n * 0.9],
      a.filter((x) => x <= 0.05).length / n,
      b.rate / n,
      b.repeat / ((k.startsWith("r") ? 1 : 0.9) * n),
      b.metric / ((k.startsWith("r") ? 1 : 0.9) * n),
      b.higher / n,
    ].map((x) => (100 * x).toFixed(2)),
  );
}
