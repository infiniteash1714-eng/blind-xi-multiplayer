const test = require("node:test"),
  assert = require("node:assert/strict"),
  a = require("../games/auction");
const players = Array.from({ length: 6 }, (_, id) => ({ id }));
test("Seeded separation, changed rematch and server-only draws", () => {
  for (const era of a.choices.era)
    for (let n = 2; n <= 6; n++) {
      const roster = players.slice(0, n);
      const make = (seed, previous) =>
        a.start({ era }, roster, 0, undefined, "round" + seed, previous, seed);
      const g = make(13),
        h = make(14, g);
      assert.deepEqual(g.groups, make(13).groups);
      assert.notDeepEqual(
        g.groups.map((t) => t.slot),
        h.groups.map((t) => t.slot),
      );
      assert.notDeepEqual(
        g.groups.map((t) => t.lots),
        h.groups.map((t) => t.lots),
      );
      assert(g.groups.every((t) => t.gap >= 0 && t.lots.length === n - 1));
      assert.equal(a.view(g).seed, undefined);
      assert.equal(a.view(g).replay, undefined);
      assert(!JSON.stringify(a.view(g)).includes(g.groups[0].lots[0]));
    }
});
test("Completion stays sealed until final awards, replay survives serialization", () => {
  let g = a.start({ penalty: "Disabled" }, players, 0);
  while (g.phase !== "finished") {
    const v = a.view(g);
    assert(
      !v.replay && v.board.every((b) => !b.picks.length && b.cash === 1000),
    );
    assert(!JSON.stringify(v).includes('"Held"'));
    assert(a.advance(g, g.deadline));
    g = JSON.parse(JSON.stringify(g));
    assert(a.validate(g, players));
  }
  const replay = a.view(g).replay;
  assert.equal(replay.events.length, 88);
  assert.equal(replay.events.at(-1).completion.length, 66);
  assert.equal(replay.seed, g.seed);
});
test("Practice uses ordinary claims and exactly one purchase per slot", () => {
  for (const era of a.choices.era)
    for (const squadFormat of a.choices.squadFormat) {
      const g = a.start(
        { era, squadFormat },
        players,
        0,
        undefined,
        "test",
        null,
        42,
      );
      g.ai = {
        1: "Balanced",
        2: "Stars",
        3: "Patient",
        4: "Balanced",
        5: "Stars",
      };
      while (g.phase !== "finished") {
        if (!a.practice(g, g.deadline - 1)) a.advance(g, g.deadline);
      }
      assert(a.validate(g, players));
      assert(g.history.some((x) => x.sale));
      assert(g.history.every((x) => !x.sale || x.sale.owner !== 0));
    }
});
