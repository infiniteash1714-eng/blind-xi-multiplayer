const t = require("../games/ticTacToe"),
  assert = require("node:assert/strict");
const seed = 237701,
  totals = {
    seed,
    completed: 0,
    turns: 0,
    claims: 0,
    wrong: 0,
    duplicate: 0,
    timeout: 0,
    first: 0,
    second: 0,
    draw: 0,
    reasons: {},
    wait: 0,
    entries: 0,
    ms: 0,
    levels: {},
  };
let state = seed;
const rand = () =>
  (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
const pick = (x) => x[Math.floor(rand() * x.length)];
for (let n = 2; n <= 6; n++) {
  const players = Array.from({ length: n }, (_, i) => ({
    id: String(i),
    online: true,
  }));
  const room = {},
    last = {};
  for (let j = 0; j < 20000; j++) {
    const difficulty = ["Casual", "Standard", "Expert"][j % 3];
    const o = {
      difficulty,
      turnTime: 25,
      format: ["Classic", "Blitz", "Best of 3", "Best of 5"][n % 4],
    };
    const g = t.start(
      o,
      players,
      0,
      room,
      false,
      Math.floor(rand() * 4294967296),
    );
    assert.notEqual(room.game?.signature, g.signature);
    if (
      room.game &&
      room.game.order.slice(0, 2).every((x) => g.order.slice(0, 2).includes(x))
    )
      assert.notEqual(room.game.starter, g.starter);
    for (const id of g.order.slice(0, 2)) {
      if (last[id] !== undefined) {
        totals.wait += j - last[id] - 1;
        totals.entries++;
      }
      last[id] = j;
    }
    room.game = g;
    const l = (totals.levels[difficulty] ??= {
      boards: 0,
      candidates: 0,
      min: Infinity,
      max: 0,
    });
    l.boards++;
    const lists = g.board.map((_, i) => t.answers(g, i));
    assert(t.match(lists));
    for (const a of lists) {
      assert(a.length >= 2);
      l.candidates += a.length;
      l.min = Math.min(l.min, a.length);
      l.max = Math.max(l.max, a.length);
    }
    while (g.phase === "play") {
      const used = g.board.filter(Boolean).map((x) => x.id);
      const cell = pick(g.board.flatMap((c, i) => (c ? [] : [i])));
      const roll = j % 250 === 0 ? 0 : rand();
      const before = g.events.length;
      if (roll < 0.09) t.advance(g, g.deadline);
      else {
        const id =
          roll < 0.15 && used.length
            ? pick(used)
            : roll < 0.35
              ? "3936"
              : pick(lists[cell].filter((x) => !used.includes(x)));
        const actor = g.order[g.turn],
          v = { cell, id, board: g.id, action: "m" + before };
        assert(t.answer(g, actor, v, g.start + Math.floor(rand() * g.ms)));
        assert(!t.answer(g, actor, v, g.start));
      }
      assert.equal(g.events.length, before + 1);
      assert(before < 110);
    }
    for (const e of g.events) {
      totals[e.type === "claim" ? "claims" : e.type]++;
      totals.turns++;
    }
    totals[
      g.winner === null ? "draw" : g.winner === g.starter ? "first" : "second"
    ]++;
    totals.reasons[g.reason] = (totals.reasons[g.reason] || 0) + 1;
    totals.completed++;
    totals.ms += g.duration;
  }
}
console.log(JSON.stringify(totals, null, 2));
