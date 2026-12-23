const assert = require("node:assert/strict"),
  { team } = require("./fixtures"),
  { play, random } = require("../sim/engine"),
  stats = require("../sim/stats"),
  { lines, narrate } = require("../sim/words");
const templates = Object.values(lines).flat();
assert.equal(new Set(templates).size, templates.length);
console.log("templates", templates.length);
const types = new Set(),
  seen = new Set();
for (const [group, N] of Object.entries({
  balanced: 6000,
  strong: 1000,
  identical: 1000,
  knockout: 1000,
  league: 1000,
})) {
  const rng = random(175),
    sum = {},
    add = (k, v) => (sum[k] = (sum[k] || 0) + Number(v));
  for (let i = 0; i < N; i++) {
    const a = team("a", rng, group === "strong" ? 1 : 0),
      b =
        group === "identical"
          ? {
              id: "b",
              players: a.players.map((p, j) => ({ ...p, id: "b-" + j })),
            }
          : team("b", rng, group === "strong" ? -1 : 0);
    const pair = [a, b],
      seed =
        i +
        10000 *
          Object.keys({
            balanced: 1,
            strong: 1,
            identical: 1,
            knockout: 1,
            league: 1,
          }).indexOf(group);
    const m = play(pair, seed, group === "knockout"),
      s = stats(pair, m.events),
      words = narrate(m, s.players),
      out = new Set(),
      yellow = new Set(),
      goals = [0, 0],
      behind = [false, false],
      xg = [0, 0];
    if (i < 3) assert.deepEqual(m, play(pair, seed, group === "knockout"));
    if (group === "knockout") assert.notEqual(m.winner, null);
    let prev = -1;
    for (const e of m.events) {
      types.add(e.type);
      const w = words[e.i];
      seen.add(w.key + w.n);
      assert(w.text && !/undefined|\[object|\{/.test(w.text));
      assert(e.elapsed >= prev);
      prev = e.elapsed;
      for (const id of [e.actor, e.other, e.responder])
        if (id != null) assert(s.players[id] && !out.has(id));
      if (e.prob != null) assert(e.prob >= 0 && e.prob <= 1);
      if (e.xg) {
        assert(e.xg > 0 && e.xg <= 1);
        xg[e.side] += e.xg;
      }
      if (e.type === "save") assert(e.xg && e.responder);
      if (e.type === "yellow") yellow.add(e.actor);
      if (e.type === "second") assert(yellow.has(e.actor));
      if (["red", "second"].includes(e.type)) out.add(e.actor);
      if (e.type === "goal" || e.type === "own") {
        goals[e.type === "own" ? 1 - e.side : e.side]++;
        if (e.context === "equal") assert.equal(goals[0], goals[1]);
        for (const t of [0, 1]) if (goals[t] < goals[1 - t]) behind[t] = true;
      }
      if (e.i > 0 && w.text === words[e.i - 1].text) add("repeats", 1);
    }
    assert.deepEqual(goals, m.score);
    for (const [j, t] of s.totals.entries()) {
      assert.equal(t.goals, m.score[j]);
      assert.equal(t.pens, m.pens[j]);
      assert.equal(t.xg, xg[j]);
      assert(t.shots >= t.target);
      for (const k in t) add(k, t[k]);
      add("clean", t.goals === 0 ? 0.5 : 0);
    }
    add("left", m.score[0]);
    add("right", m.score[1]);
    add("win", m.winner === 0);
    add("draw", m.winner === null);
    add("loss", m.winner === 1);
    add("comeback", m.winner !== null && behind[m.winner]);
    add(
      "extra",
      m.events.some((e) => e.type === "extra"),
    );
    add(
      "shootout",
      m.events.some((e) => e.type === "shootout"),
    );
    add("events", m.events.length);
  }
  sum.conversion = (sum.goals / sum.shots) * N;
  console.log(
    group,
    N,
    JSON.stringify(
      Object.fromEntries(
        Object.entries(sum).map(([k, v]) => [k, +(v / N).toFixed(4)]),
      ),
    ),
  );
}
console.log("observed", seen.size, [...types].join(" "));
