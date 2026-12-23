const test = require("node:test");
const assert = require("node:assert/strict");
const h = require("../games/higherLower");
const q = require("../games/whoAmI");
const managers = Array.from({ length: 6 }, (_, i) => ({ id: String(i) }));
test("all 1800 higher configurations and simultaneous timeouts", () => {
  for (const league of [
    "All",
    "Premier League",
    "Serie A",
    "La Liga",
    "Ligue 1",
    "Bundesliga",
  ])
    for (const pool of ["all", "keeper", "passing", "defense", "attack"])
      for (const lives of [1, 2, 3])
        for (const seconds of [8, 12, 15, 20])
          for (let n = 2; n <= 6; n++) {
            const g = h.start(
              { league, pool, lives, seconds },
              managers.slice(0, n),
              0,
            );
            assert.equal(g.deadline, seconds * 1000);
            assert.equal(g.board.length, n);
            assert(!h.answer(g, "0", 0, g.deadline));
            h.advance(g, g.deadline);
            assert(g.board.every((x) => x.lives === lives - 1));
          }
});
test("full quiz matrix and clue visibility", () => {
  for (const min of [270, 900])
    for (const interval of [6, 8, 10])
      for (const rounds of [5, 8, 10]) {
        const g = q.start({ min, interval, rounds }, managers, 0);
        for (let i = 1; i <= rounds; i++) {
          assert.equal(g.round, i);
          const p = g.player;
          assert.equal(p.source, min === 270 ? "CSV" : "Draft");
          for (let t = 1; t <= 5; t++) {
            const v = q.view(g, "0");
            assert.equal(v.clues.length, t);
            assert(!v.player && !v.snapshot);
            assert.equal(g.deadline, g.start + interval * t * 1000);
            assert(!q.advance(g, g.deadline - 1));
            assert(!q.answer(g, "5", p.name, g.deadline));
            const name =
              "  " +
              p.name.toUpperCase().normalize("NFD").replaceAll(" ", "   ") +
              " ";
            assert(
              q.answer(g, String(t - 1), name, g.deadline - interval * 1000),
            );
            assert.equal(
              g.board[t - 1].total,
              i * (t === 5 ? 100 : 650 - 100 * t),
            );
            q.advance(g, g.deadline);
          }
          assert.equal(g.phase, "reveal");
          q.advance(g, g.deadline);
        }
        assert.equal(new Set(g.used).size, rounds);
        assert.equal(g.phase, "finished");
      }
});
