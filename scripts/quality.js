const a = require("../games/auction"),
  { roles, eligible } = require("../games/auctionData"),
  assert = require("node:assert/strict");
function metrics(v) {
  const sorted = v.slice().sort((a, b) => a - b);
  const pct = (f) => ((100 * v.filter(f).length) / v.length).toFixed(2);
  return [
    v.length,
    pct((x) => x <= 83),
    pct((x) => x <= 85),
    pct((x) => x >= 88),
    ...[0.1, 0.5, 0.9].map((q) => sorted[Math.ceil(q * v.length) - 1]),
  ];
}
function audit() {
  const bins = new Map(),
    unique = new Set();
  let games = 0,
    groups = 0,
    repeat = 0,
    elite = 0;
  for (const era of a.choices.era)
    for (const squadFormat of a.choices.squadFormat)
      for (const style of a.choices.style)
        for (const penalty of a.choices.penalty)
          for (let n = 2; n <= 6; n++)
            for (let trial = 0; trial < 40; trial++) {
              let previous = null;
              for (const series of ["fresh", "rematch"]) {
                const g = a.start(
                  { era, squadFormat, style, penalty },
                  Array.from({ length: n }, (_, id) => ({ id })),
                  0,
                  undefined,
                  "audit",
                  previous,
                  530000 + games++,
                  process.argv.includes("--baseline") ? 1 : 2,
                );
                const rng = a.seeded(732 + games),
                  seen = new Set(a.visibleIds(previous || {}));
                let steps = 0;
                while (g.phase !== "finished") {
                  assert(++steps < 250);
                  if (g.phase === "play") {
                    const b = g.board.find((b) => b.picks.length === g.i);
                    if (b && rng() < 0.75)
                      a.claim(
                        g,
                        b.id,
                        { nonce: g.nonce, player: g.history.at(-1).id },
                        g.start + Math.floor(rng() * (g.deadline - g.start)),
                      );
                  }
                  a.advance(g, g.deadline);
                }
                const picks = g.board.flatMap((b) => b.picks);
                assert.equal(
                  new Set(picks.map((x) => x.id)).size,
                  n * g.groups.length,
                );
                assert(
                  g.board.every(
                    (b) => b.cash >= 0 && b.picks.length === g.groups.length,
                  ),
                );
                assert(picks.every((x) => eligible(a.lookup(g, x.id), x.slot)));
                let offset = 0;
                for (const t of g.groups) {
                  const offered = [];
                  for (const id of t.lots) {
                    if (g.history[offset]?.id !== id) break;
                    offset++;
                    const p = a.lookup(g, id);
                    offered.push(p);
                    unique.add(era + p.id);
                    if (previous && p.rating >= 88) {
                      elite++;
                      if (seen.has(id)) repeat++;
                    }
                  }
                  assert(offered.length);
                  groups++;
                  for (const kind of ["raw", "fit"]) {
                    const max = Math.max(
                      ...offered.map(
                        (p) =>
                          p.rating -
                          (kind === "fit" &&
                          roles.includes(t.slot) &&
                          p.pos !== t.slot
                            ? 2
                            : 0),
                      ),
                    );
                    for (const tag of [
                      "all",
                      era,
                      squadFormat,
                      style,
                      penalty,
                      n,
                      series,
                      era + "/" + t.slot,
                      [
                        era,
                        t.slot,
                        squadFormat,
                        style,
                        penalty,
                        n,
                        series,
                      ].join("/"),
                    ]) {
                      const key = kind + "," + tag;
                      if (!bins.has(key)) bins.set(key, []);
                      bins.get(key).push(max);
                    }
                  }
                }
                assert.equal(offset, g.history.length);
                previous = g;
              }
            }
  console.error({ games, groups, unique: unique.size, repeat, elite });
  console.log("rating,segment,groups,le83_pct,le85_pct,ge88_pct,p10,p50,p90");
  for (const [k, v] of bins) console.log([k, ...metrics(v)].join(","));
}
if (require.main === module) audit();
module.exports = metrics;
