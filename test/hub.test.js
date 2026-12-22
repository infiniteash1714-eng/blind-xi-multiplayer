const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("fs"),
  { spawn } = require("child_process"),
  { once } = require("events");
const { io } = require("socket.io-client");
const higher = require("../games/higherLower"),
  who = require("../games/whoAmI");
const players = [{ id: "a" }, { id: "b" }, { id: "c" }];
test("all 30 comparison pools, hidden values, spectators and draws", () => {
  for (const league of [
    "All",
    "Premier League",
    "Serie A",
    "Ligue 1",
    "Bundesliga",
    "La Liga",
  ])
    for (const pool of ["all", "attack", "defense", "passing", "keeper"]) {
      const g = higher.start(
        { league, pool, lives: 1, seconds: 12 },
        players,
        0,
      );
      assert.notEqual(...g.values);
      const v = higher.view(g, "a");
      assert(!("values" in v || "correct" in v || "answers" in v));
      assert.deepEqual(Object.keys(v.pair[0]), [
        "name",
        "club",
        "league",
        "pos",
        "min",
      ]);
      const win = Number(
        (g.direction === "HIGHER") === g.values[1] > g.values[0],
      );
      for (const id of ["a", "b"]) higher.answer(g, id, win, 100);
      higher.advance(g, 12000);
      assert.equal(g.board[2].lives, 0);
      higher.advance(g, 16500);
      assert(!higher.answer(g, "c", 0, 17000));
      higher.advance(g, 28500);
      higher.advance(g, 33000);
      assert.equal(g.phase, "finished");
      assert(g.board.every((p) => !p.lives));
    }
});
test("quiz windows, no repeats or future clues, scoring and normalization", () => {
  for (const min of [270, 900]) {
    const g = who.start({ min, rounds: 10, interval: 6 }, players, 0);
    while (g.phase !== "finished") {
      for (let i = 1; i <= 5; i++) {
        const v = who.view(g, "a");
        assert.equal(v.clues.length, i);
        assert(!v.player);
        assert(who.answer(g, "a", "wrong", g.deadline - 4000));
        assert(!who.answer(g, "a", g.player.name, g.deadline - 3900));
        if (i === 3) {
          assert(
            who.answer(
              g,
              "b",
              g.player.name
                .normalize("NFD")
                .replace(/\p{M}/gu, "")
                .toUpperCase(),
              g.deadline - 3000,
            ),
          );
          assert.equal(g.board[1].base + g.board[1].bonus, 325);
        }
        who.advance(g, g.deadline);
      }
      assert(who.view(g, "a").player);
      who.advance(g, g.deadline);
    }
    assert.equal(new Set(g.used).size, 10);
    assert.equal(g.board[1].total, 3250);
  }
});
test(
  "two live sockets, XI through results, hub, survival, quiz and session resume",
  { timeout: 30000 },
  async (t) => {
    const dir = fs.mkdtempSync(
      require("path").join(require("os").tmpdir(), "rumble-"),
    );
    const port = 34000 + Math.floor(Math.random() * 10000);
    const child = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: String(port), DATA_DIR: dir },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const sockets = [];
    t.after(() => {
      sockets.forEach((s) => s.close());
      child.kill();
      fs.rmSync(dir, { recursive: true, force: true });
    });
    await once(child.stdout, "data");
    const connect = () => {
      const s = io("http://127.0.0.1:" + port, { forceNew: true });
      sockets.push(s);
      return s;
    };
    let a = connect(),
      b = connect();
    async function send(s, event, data = {}) {
      let state;
      const res = await new Promise((resolve, reject) =>
        s
          .timeout(2500)
          .emit(event, { ...s.authData, ...data }, (err, result) => {
            if (err) return reject(err);
            state = once(s, "room");
            resolve(result);
          }),
      );
      assert(res.ok, res.error);
      s.authData = {
        code: res.code || s.authData.code,
        secret: res.secret || s.authData.secret,
      };
      return (await state)[0];
    }
    async function resume(s) {
      const auth = s.authData;
      s.close();
      const n = connect();
      n.authData = auth;
      return [n, await send(n, "resume")];
    }
    let r = await send(a, "create", { name: "Alpha" });
    await send(b, "join", { name: "Beta", code: r.code });
    assert.equal(
      (
        await b.emitWithAck("settings", {
          ...b.authData,
          key: "mode",
          value: "who",
        })
      ).ok,
      false,
    );
    await send(a, "timer", { seconds: 30 });
    r = await send(a, "start");
    const deadline = r.deadline;
    [a, r] = await resume(a);
    assert.equal(r.deadline, deadline);
    assert.equal(r.pickSeconds, 30);
    const host = r.me,
      seen = new Set();
    for (let i = 0; i < 11; i++) {
      assert(!r.round.cards.some((p) => p.name || p.r || p.id));
      if (i % 2) assert.deepEqual(r.round.order, order.slice().reverse());
      var order = r.round.order;
      for (let card = 0; card < 2; card++)
        r = await send(order[card] === host ? a : b, "pick", {
          card,
          deadline: r.deadline,
        });
      for (const p of r.round.cards) seen.add(p.name);
      r = await send(a, "next");
    }
    assert.equal(seen.size, 66);
    assert.equal(r.teams[0].picks.length, 11);
    assert.equal(r.scores[0].fit, 15);
    await send(a, "hub");
    await send(a, "settings", { key: "mode", value: "higher" });
    r = await send(a, "start");
    const nonce = r.game.nonce;
    r = await send(a, "answer", { nonce, value: 0 });
    const expires = r.deadline;
    [a, r] = await resume(a);
    assert(r.game.locked);
    assert.equal(expires, r.deadline);
    assert(!r.game.values);
    r = await send(b, "answer", { nonce, value: 1 });
    assert(r.game.values);
    while (r.status !== "finished") r = (await once(a, "room"))[0];
    await send(a, "hub");
    await send(a, "settings", { key: "mode", value: "who" });
    r = await send(a, "start");
    const answer = JSON.parse(fs.readFileSync(dir + "/rooms.json"))[r.code].game
      .player.name;
    r = await send(a, "answer", { nonce: r.game.nonce, value: answer });
    [a, r] = await resume(a);
    assert(r.game.locked);
    assert(r.game.board[0].total >= 500);
    assert.equal(r.game.clues.length, 1);
    assert(!r.game.player);
    r = await send(b, "answer", { nonce: r.game.nonce, value: answer });
    assert.equal(r.game.player.name, answer);
    const removed = once(b, "removed");
    assert((await a.emitWithAck("endRoom", a.authData)).ok);
    await removed;
  },
);
