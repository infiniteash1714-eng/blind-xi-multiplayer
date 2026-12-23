const test = require("node:test"),
  assert = require("node:assert/strict");
const t = require("../games/ticTacToe"),
  c = require("../controls"),
  d = require("../data/tictactoe.json"),
  photos = require("../data/player-images.json"),
  careers = require("../data/careers.json");
const users = Array.from({ length: 6 }, (_, i) => ({
  id: "p" + i,
  online: true,
}));
const options = { difficulty: "Standard", turnTime: 25 };
const play = (g, i) => {
  const id = t.answers(g, i).find((x) => !g.board.some((b) => b?.id === x));
  assert(
    t.answer(
      g,
      g.order[g.turn],
      { id, action: g.nonce, board: g.id, cell: i },
      g.start + 450,
    ),
  );
};
test("reviewed senior careers · positive and negative club pairs", () => {
  let yes = 0,
    no = 0;
  const clubs = Object.keys(d.criteria).filter(
    (k) => d.criteria[k].type === "club",
  );
  for (const [id, src] of Object.entries(careers)) {
    assert(src.revision);
    for (const a of src.teams)
      for (const b of clubs) {
        if (a === b) continue;
        const expected = src.teams.includes(b);
        assert.equal(
          t.answers({ rows: [a], cols: [b] }, 0).includes(id),
          expected,
          id + " " + a + " " + b,
        );
        if (expected) yes++;
        else no++;
      }
  }
  console.log({ yes, no });
  assert(yes > 100 && no > 500);
});
test("aliases have boundaries, surnames, punctuation and disambiguated records", () => {
  for (const [q, id] of Object.entries({
    Mbappe: 6071,
    "Di Maria": 5093,
    Figo: 34576,
    Ronaldinho: 32232,
    "Ronaldo Nazário": 35226,
    "Cristiano Ronaldo": 3814,
    "Joao Felix": 7461,
    Ibrahimović: 4060,
    "Thierry Henry": 36141,
    "Son Heung-min": 2401,
    R9: 35226,
    "Eric Cantona": "cantona",
  }))
    assert(
      t.search(q).some((x) => x.id == id),
      q,
    );
  for (const q of ["aldocr7", "🙂", "x".repeat(65), {}, null])
    assert.deepEqual(t.search(q), []);
});
test("photo provenance, unique IDs, trusted HTTPS paths and flag registry", () => {
  const ids = new Set(d.players.map((x) => x[0]));
  const qids = new Set();
  for (const [id, p] of Object.entries(photos)) {
    assert(ids.has(id) && p.author && p.license && !qids.has(p.qid));
    qids.add(p.qid);
    assert.match(
      p.url,
      /^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\//,
    );
    assert.match(p.link, /^https:\/\/creativecommons.org\//);
    assert.match(p.source, /^https:\/\/commons.wikimedia.org\/wiki\/File:/);
    if (careers[id]) assert.equal(p.qid, careers[id].qid);
  }
  for (const [id, a] of Object.entries(require("../data/grid-assets.json"))) {
    assert.equal(d.criteria[id].label, a.label);
    if (a.code)
      assert(require("fs").existsSync("public/flags/" + a.code + ".svg"));
    else assert(a.initials);
  }
});
test("invalid transport, action races and private projection", () => {
  const g = t.start(options, users, 0),
    actor = g.order[g.turn],
    packet = { id: t.answers(g, 0)[0], cell: 0, action: "a", board: g.id };
  const before = JSON.stringify(g);
  for (const cell of [-1, 9, 1.1, Infinity, NaN, null, {}, [], 2 ** 50, "0"])
    assert(!t.answer(g, actor, { ...packet, cell }, 0));
  assert.equal(JSON.stringify(g), before);
  assert(!("alternatives" in t.view(g)) && !("events" in t.view(g)));
  const due = g.deadline;
  assert(t.answer(g, actor, packet, due - 1));
  t.advance(g, due);
  assert.equal(g.events.length, 1);
  const next = g.deadline;
  t.advance(g, next);
  t.advance(g, next);
  assert.equal(g.events.length, 2);
  assert(!t.answer(g, actor, packet, next));
});
test("Blitz, series clinch, alternation, leader totals and queue rotation", () => {
  assert.equal(
    t.start({ ...options, format: "Blitz" }, users, 0).deadline,
    10000,
  );
  for (const target of [2, 3]) {
    const room = {};
    for (let i = 0; i < target; i++) {
      const g = t.start(
        { ...options, format: "Best of " + (target * 2 - 1) },
        users,
        0,
        room,
      );
      if (i) assert.notEqual(g.starter, room.game.starter);
      room.game = g;
      if (g.turn === 1) t.advance(g, g.deadline);
      for (const cell of [0, 3, 1, 4, 2]) play(g, cell);
      t.record(room);
      t.record(room);
      assert.equal(g.series.wins.p0, i + 1);
      assert.equal(t.order(g)[1], i === target - 1 ? "p2" : "p1");
      assert.equal(room.gridStats.p0.wins, i + 1);
      assert.equal(t.view(g).events.at(-1).cell, 2);
      assert.equal(t.view(g).alternatives.length, 9);
    }
  }
});
test("2–6 players, 12 misses, host succession and frozen clock", () => {
  for (let n = 2; n <= 6; n++) {
    const players = structuredClone(users.slice(0, n)),
      game = t.start(options, players, 0);
    const room = {
      players,
      game,
      hostId: "p0",
      status: "playing",
      deadline: game.deadline,
    };
    assert(c.pause(room, 100));
    players[0].online = false;
    players[0].offlineSince = 100;
    c.maintain(room, 60100);
    assert.equal(room.hostId, "p1");
    assert.equal(game.deadline, 55000);
    for (let i = 0; i < 12; i++) t.advance(game, game.deadline);
    assert.equal(game.winner, null);
    assert.equal(game.events.length, 12);
    assert.equal(new Set(t.order(game)).size, n);
  }
});
