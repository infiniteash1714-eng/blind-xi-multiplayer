const cup = require("../sim/cup");
const pools = require("../players"),
  assert = require("node:assert/strict");
const { roles } = require("./fixtures");
const squads = Array.from({ length: 6 }, (_, i) => ({
  id: "s" + i,
  name: "Manager " + i,
  picks: roles.map((pos, slot) => ({
    slot,
    pos,
    player: pools[pos][slot === 3 ? i + 6 : i],
  })),
}));
function sample(label) {
  global.gc();
  const { heapUsed, rss } = process.memoryUsage();
  console.log(label, { heapUsed, rss });
}
function one(seed) {
  const start = performance.now();
  const c = cup.create(
    squads,
    { format: "league", speed: "instant" },
    "soak-" + seed,
    seed,
    0,
  );
  const elapsed = performance.now() - start;
  assert.equal(c.results.length, 15);
  assert(cup.valid(JSON.parse(JSON.stringify(c))));
  return [
    elapsed,
    Buffer.byteLength(JSON.stringify(c)),
    Buffer.byteLength(JSON.stringify(cup.view(c, 0))),
  ];
}
one(1);
sample("baseline");
const samples = [];
for (let i = 0; i < 20; i++) {
  samples.push(one(1000 + i));
  if (i % 5 === 4) sample(i + 1);
}
console.log(
  "mean ms, stored bytes, final payload bytes",
  samples[0].map(
    (_, i) => samples.reduce((n, a) => n + a[i], 0) / samples.length,
  ),
);
