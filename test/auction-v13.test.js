const test = require("node:test"),
  assert = require("node:assert/strict");
const a = require("../games/auction"),
  recover = require("../recovery");
const players = Array.from({ length: 4 }, (_, i) => ({
  id: String(i),
  name: "M" + i,
}));
const make = (seed, prior = null, options = {}) =>
  a.start(options, players, 0, undefined, "auction", prior, seed);
function finish(g) {
  while (g.phase !== "finished") assert(a.advance(g, g.deadline));
  return g;
}
test("frozen registry and 100k reach including reserves", () => {
  require("../scripts/auction-register");
  const report = require("../audit/v13/after.json");
  for (const [era, pool] of Object.entries(
    require("../games/auctionData").poolsByEra,
  )) {
    assert.equal(report[era].reach, pool.length);
  }
});
test("one private same-format rematch, replay version and legacy recovery", () => {
  const first = finish(make(17)),
    next = make(18, first);
  assert.equal(next.scheduler, 3);
  assert.deepEqual(next.recent, a.visibleIds(first));
  assert(next.recent.length > 0);
  assert.equal(a.view(next).recent, undefined);
  assert.equal(a.view(next).replay, undefined);
  assert.deepEqual(
    make(18, JSON.parse(JSON.stringify(first))).groups,
    next.groups,
  );
  assert.deepEqual(make(18, first, { era: "All-Time" }).recent, []);
  assert.deepEqual(make(18, first, { squadFormat: "Quick 5" }).recent, []);
  assert.deepEqual(make(18).recent, []);
  const copy = structuredClone(next);
  copy.scheduler = 2;
  delete copy.recent;
  assert(a.validate(copy, players));
  assert.equal(a.view(finish(copy)).replay.scheduler, 2);
  assert.deepEqual(a.view(finish(next)).replay.inventory, next.groups);
  assert.deepEqual(make(19, next).recent, a.visibleIds(next));
  next.recent.push("unknown");
  assert.throws(() => a.validate(next, players));
});
test("ready recovery accepts legacy order but rejects malformed history", () => {
  const { groups, o } = make(4);
  const previous = { groups, o };
  const room = {
    players,
    options: { mode: "auction" },
    status: "lobby",
    brief: {
      id: "brief",
      bots: [],
      ready: {},
      page: { 0: 1, 1: 1, 2: 1, 3: 1 },
      previous,
    },
  };
  recover(room);
  previous.seen = groups[0].lots;
  recover(room);
  previous.seen = Array(155).fill(groups[0].lots[0]);
  assert.throws(() => recover(room));
  previous.seen = ["unknown"];
  assert.throws(() => recover(room));
});
test("rematch suppression across eras and formats keeps alternatives reachable", () => {
  for (const era of a.choices.era)
    for (const squadFormat of a.choices.squadFormat) {
      const options = { era, squadFormat };
      let plain = 0,
        fresh = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const first = make(seed, null, options);
        const seen = first.groups.flatMap((t) => t.lots);
        const overlap = (g) =>
          g.groups.flatMap((t) => t.lots).filter((id) => seen.includes(id))
            .length;
        plain += overlap(make(seed + 500, null, options));
        fresh += overlap(make(seed + 500, { ...first, seen }, options));
      }
      assert(
        fresh > 0 && fresh < plain * 0.8,
        [era, squadFormat, plain, fresh].join("/"),
      );
    }
});
test("every profile can reach a live offer or actual reserve award", () => {
  for (const [era, pool] of Object.entries(
    require("../games/auctionData").poolsByEra,
  )) {
    const missing = new Set(pool.map((p) => p.id));
    for (let i = 0; i < 500 && missing.size; i++) {
      const g = finish(
        make(72519 + i, null, {
          era,
          penalty: "Disabled",
          squadFormat: a.choices.squadFormat[i % 2],
        }),
      );
      for (const id of a.visibleIds(g)) missing.delete(id);
    }
    assert.deepEqual([...missing], []);
  }
});
