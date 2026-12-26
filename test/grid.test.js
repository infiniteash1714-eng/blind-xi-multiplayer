const test = require("node:test"),
  assert = require("node:assert/strict");
const t = require("../games/ticTacToe"),
  d = require("../data/tictactoe.json");
const opts = { difficulty: "Standard", turnTime: 25 },
  users = Array.from({ length: 6 }, (_, id) => ({
    id: String(id),
    online: true,
  }));
test("career registry, aliases, identity and projections", () => {
  assert.equal(new Set(d.players.map((x) => x[0])).size, d.players.length);
  for (const [id, name, , teams] of d.players) {
    assert(id && name && teams.length);
    for (const k of teams)
      assert(
        d.criteria[k]?.aliases.length &&
          d.criteria[k].source &&
          ["club", "nation"].includes(d.criteria[k].type),
      );
  }
  for (const [q, id] of [
    ["mbappe", "6071"],
    ["DI MARIA", "5093"],
    ["r9", "35226"],
    ["cr7", "3814"],
  ])
    assert(t.search(q).some((x) => x.id === id));
  assert(t.search("ronaldo").length >= 2);
  assert.deepEqual(Object.keys(t.search("Messi")[0]), ["id", "name", "year"]);
});
test("10000 seeded grids, exact matching and difficulty", () => {
  assert(
    !t.match([
      [1, 2],
      [1, 2],
      [1, 2],
    ]),
  );
  const history = [],
    counts = [0, 0, 0];
  let ms = 0;
  for (let i = 0; i < 10000; i++) {
    const j = i % 3,
      now = performance.now(),
      g = t.generate(["Casual", "Standard", "Expert"][j], history, i);
    ms += performance.now() - now;
    assert.equal(new Set([...g.rows, ...g.cols]).size, 6);
    assert(!history.includes(g.signature));
    history.push(g.signature);
    if (history.length > 12) history.shift();
    const lists = Array.from({ length: 9 }, (_, i) => t.answers(g, i));
    assert(t.match(lists));
    for (const l of lists) {
      assert(l.length >= [6, 3, 2][j] && l.length <= [Infinity, 50, 14][j]);
      counts[j] += l.length;
    }
  }
  console.log(
    "ms/grid",
    ms / 10000,
    "mean answers",
    counts.map((x, i) => x / 9 / (i ? 3333 : 3334)),
  );
});
function move(
  g,
  cell,
  id = t.answers(g, cell).find((id) => !g.board.some((x) => x?.id === id)),
) {
  return { board: g.id, cell, id, action: "move" + g.actions.length };
}
const active = (g) => g.order[g.turn];
test("all eight lines, majority, invalid packets, duplicate players, timeouts", () => {
  for (const line of [...t.lines, null]) {
    const g = t.start(opts, users, 0);
    const path = line
      ? [line[0], 0, line[1], 0, line[2]]
      : [0, 1, 2, 4, 3, 5, 7, 6, 8];
    const first = active(g);
    for (const [i, cell] of path.entries()) {
      assert(
        t.answer(
          g,
          active(g),
          move(
            g,
            line && i % 2
              ? g.board.findIndex((x, k) => !x && !line.includes(k))
              : cell,
          ),
          10,
        ),
      );
    }
    assert.equal(g.winner, first);
    assert.equal(g.phase, "finished");
  }
  const g = t.start(opts, users, 0),
    v = move(g, 0);
  for (const bad of [
    null,
    {},
    { ...v, board: "bad" },
    { ...v, id: "fake" },
    { ...v, cell: -1 },
  ])
    assert(!t.answer(g, active(g), bad, 0));
  assert(!t.answer(g, "4", v, 0));
  assert(!t.answer(g, active(g), v, g.deadline));
  t.advance(g, g.deadline);
  assert.equal(g.misses, 1);
  assert(t.answer(g, active(g), v, g.start));
  assert(!t.answer(g, active(g), v, g.start));
  assert(!t.answer(g, active(g), { ...v, cell: 1 }, g.start));
  assert(t.answer(g, active(g), move(g, 1, v.id), g.start));
  assert(
    t.answer(
      g,
      active(g),
      move(g, 1, d.players.find(([id]) => !t.answers(g, 1).includes(id))[0]),
      g.start,
    ),
  );
  assert.equal(g.misses, 2);
  assert.equal(g.board[1], null);
  for (let i = 0; i < 10; i++) t.advance(g, g.deadline);
  assert.equal(g.phase, "finished");
});
test("2–6 seats, three wins and offline queue", () => {
  for (let n = 2; n <= 6; n++) {
    const players = users.slice(0, n),
      room = {};
    for (let i = 1; i <= 3; i++) {
      const g = t.start(opts, players, 0, room);
      assert.equal(g.order[0], "0");
      g.turn = 0;
      for (const cell of [0, 3, 1, 4, 2])
        assert(t.answer(g, active(g), move(g, cell), 0));
      assert.equal(g.streak, i);
      room.game = g;
    }
    if (n > 2) assert(!t.order(room.game).slice(0, 2).includes("0"));
  }
  assert.deepEqual(
    t.start(opts, [{ id: "out" }, ...users], 0).order.slice(0, 2),
    ["0", "1"],
  );
});
test(
  "live grid rooms, authentication, replay, search budget, pause and takeover sessions",
  { timeout: 60000 },
  async (ctx) => {
    const { once } = require("node:events"),
      { io } = require("socket.io-client"),
      fs = require("node:fs");
    const dir = fs.mkdtempSync(
      require("node:path").join(require("node:os").tmpdir(), "grid-"),
    );
    const child = require("node:child_process").spawn(
      process.execPath,
      ["server.js"],
      { env: { ...process.env, PORT: "31675", DATA_DIR: dir } },
    );
    const sockets = [];
    ctx.after(async () => {
      for (const s of sockets) s.close();
      if (child.exitCode === null && child.signalCode === null) {
        const stopped = once(child, "exit");
        child.kill();
        await stopped;
      }
      fs.rmSync(dir, { recursive: true, force: true });
    });
    await once(child.stdout, "data");
    function connect() {
      const s = io("http://127.0.0.1:31675", { forceNew: true });
      sockets.push(s);
      s.on("room", (r) => (s.state = r));
      s.sendGrid = (e, v = {}) =>
        s.timeout(5000).emitWithAck(e, { ...s.credentials, ...v });
      return s;
    }
    async function update(s, e, v) {
      const next = once(s, "room");
      const res = await s.sendGrid(e, v);
      assert(res.ok, res.error);
      if (res.secret) s.credentials = { code: res.code, secret: res.secret };
      return (await next)[0];
    }
    const other = connect();
    await update(other, "create", { name: "Other" });
    const begin = performance.now();
    await Promise.all(
      Array.from({ length: 200 }, () => other.sendGrid("sync")),
    );
    console.log("200 sync acknowledgements ms", performance.now() - begin);
    for (let count = 2; count <= 6; count++) {
      const group = Array.from({ length: count }, connect),
        [host, b] = group;
      const { code } = await update(host, "create", { name: "<host>" });
      await update(host, "settings", { key: "mode", value: "ttt" });
      for (const [i, s] of group.slice(1).entries())
        await update(s, "join", { code, name: "Player" + i });
      assert(!(await b.sendGrid("start", { override: true })).ok);
      const state = await update(host, "start", { override: true });
      assert(!state.players[0].name.includes("<"));
      const g = state.game,
        actor = group[g.turn],
        nonce = g.nonce;
      assert(
        !(await other.sendGrid("answer", { ...actor.credentials, nonce })).ok,
      );
      if (count > 2)
        assert(!(await group[2].sendGrid("gridSearch", { q: "ron" })).ok);
      const duplicate = connect();
      duplicate.credentials = actor.credentials;
      const restored = await update(duplicate, "resume");
      assert.equal(restored.deadline, state.deadline);
      await update(host, "pause");
      assert(!(await actor.sendGrid("gridSearch", { q: "ron" })).ok);
      await update(host, "resumeClock");
      const searches = await Promise.all(
        Array.from({ length: 10 }, () =>
          actor.sendGrid("gridSearch", { q: "ron" }),
        ),
      );
      assert.equal(searches.filter((r) => r.ok).length, 8);
      const packet = {
        nonce,
        value: { board: g.id, cell: 0, id: "3936", action: "first" },
      };
      assert(!(await actor.sendGrid("answer", { nonce, value: null })).ok);
      if (count > 2) assert(!(await group[2].sendGrid("answer", packet)).ok);
      assert((await actor.sendGrid("answer", packet)).ok);
      assert(!(await duplicate.sendGrid("answer", packet)).ok);
      await host.sendGrid("endRoom");
    }
  },
);
