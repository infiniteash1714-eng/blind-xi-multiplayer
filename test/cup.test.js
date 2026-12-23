const test = require("node:test"),
  assert = require("node:assert/strict"),
  { roles, team } = require("../audit/fixtures"),
  pools = require("../players"),
  { play, random } = require("../sim/engine"),
  cup = require("../sim/cup"),
  stats = require("../sim/stats"),
  { draw } = require("../sim/pool");
function squads(n) {
  const rng = random(44);
  return Array.from({ length: n }, (_, k) => ({
    id: "m" + k,
    name: "Manager " + k,
    picks: roles.map((pos, slot) => ({
      pos,
      slot,
      player: pools[pos][Math.floor(rng() * pools[pos].length)],
    })),
  }));
}
test("unique draft offerings and bounded recency fallback", () => {
  const rows = pools.GK.slice(0, 6);
  assert.equal(
    draw(
      rows,
      new Set(),
      [new Set(rows.map((p) => pools.normalize(p.name)))],
      random(1),
    ).length,
    6,
  );
  for (const list of Object.values(pools)) assert(list.length >= 50);
});
test("all bracket sizes, fair byes, no reentry, archived replays and speed parity", () => {
  for (let n = 2; n <= 6; n++) {
    const teams = squads(n);
    for (const format of ["cup", n === 2 ? "friendly" : "league"]) {
      const create = (speed) =>
        cup.create(teams, { format, speed }, "id", 440 + n, 1000);
      const instant = create("instant"),
        live = create("live");
      assert(!live.done);
      assert(!cup.view(live, 1001).match.seed);
      assert(!cup.speed(live, "bad", 1200));
      assert(cup.speed(live, "fast", 1500));
      const restored = JSON.parse(JSON.stringify(live));
      assert(cup.advance(restored, 9999999));
      assert(!cup.advance(restored, 9999999));
      assert.deepEqual(restored.results, instant.results);
      assert.deepEqual(restored.awards, instant.awards);
      assert.equal(
        instant.results.length,
        format === "league" ? (n * (n - 1)) / 2 : n - 1,
      );
      const lost = new Set(),
        faced = new Set();
      for (const [i, r] of instant.results.entries()) {
        const key = [...r.sides].sort().join(":");
        assert(!faced.has(key));
        faced.add(key);
        assert(r.sides.every((x) => !lost.has(x)));
        if (format === "cup") {
          assert(r.sides.includes(r.winner));
          lost.add(r.sides.find((x) => x !== r.winner));
        }
        assert.deepEqual(
          cup.report(restored, i).totals.map((x) => x.goals),
          r.score,
        );
      }
      if (format === "league")
        assert(cup.table(instant).every((x) => x.p === n - 1));
      if (format === "cup") assert(!lost.has(instant.champion));
    }
  }
});
test("shootout and goal timeline survive serialization with no premature results", () => {
  const rng = random(67),
    pair = [team("A", rng), team("B", rng)];
  let shootout = false,
    goal = false;
  for (let i = 0; i < 200 && (!shootout || !goal); i++) {
    const m = play(pair, i, true);
    for (const e of m.events) {
      if (e.type === "goal" && !goal) goal = true;
      else if (e.period === 5 && !shootout) shootout = true;
      else continue;
      const c = {
        teams: pair,
        current: { match: m, sides: [0, 1] },
        speed: "live",
        start: 0,
        offset: 0,
        results: [],
      };
      const now = e.elapsed * 2500;
      const view = cup.view(JSON.parse(JSON.stringify(c)), now);
      assert.deepEqual(view, cup.view(c, now));
      assert.deepEqual(
        view.match.totals,
        stats(
          pair,
          m.events.filter((x) => x.elapsed <= e.elapsed),
        ).totals,
      );
    }
  }
  assert(goal && shootout);
});
test("damaged archives are rejected and running match seeds remain private", () => {
  const c = cup.create(
    squads(3),
    { format: "cup", speed: "live" },
    "restore",
    900,
    0,
  );
  assert(cup.valid(c));
  assert(!cup.view(c, 100).match.seed);
  cup.speed(c, "instant", 1);
  assert(cup.valid(c));
  c.archives[0] = "invalid";
  assert(!cup.valid(c));
});
