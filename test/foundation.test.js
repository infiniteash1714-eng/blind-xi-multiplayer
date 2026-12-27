const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  { once } = require("node:events"),
  { io } = require("socket.io-client");
const members = ["north", "south", "west"].map((id) => ({
  id,
  name: id,
  secret: id,
  online: true,
}));
function temp(t) {
  const d = fs.mkdtempSync(require("node:os").tmpdir() + "/foundation-");
  t.after(() => fs.rmSync(d, { force: true, recursive: true }));
  return d;
}
for (const mode of ["higher", "who"])
  test(
    mode + " isolates corrupted rooms and preserves valid legacy state",
    (t) => {
      const options = {
        mode,
        seconds: 12,
        lives: 1,
        pool: "all",
        league: "All",
        interval: 8,
        min: 900,
        rounds: 5,
      };
      const game = require(
        mode === "higher" ? "../games/higherLower" : "../games/whoAmI",
      ).start(options, members, 100);
      const r = {
        code: "ABC123",
        hostId: "north",
        players: members,
        status: "playing",
        game,
        options,
        deadline: game.deadline,
      };
      const invalid = structuredClone(r);
      invalid.code = "DEF456";
      if (mode === "higher") invalid.game.values = [1, 1];
      else invalid.game.tier = 12;
      const dir = temp(t),
        store = require("../storage").jsonStore(dir);
      store.save({ ABC123: r, DEF456: invalid });
      assert.deepEqual(Object.keys(store.load()), ["ABC123"]);
      assert(fs.readdirSync(dir).some((s) => s.includes("rejected")));
    },
  );
async function setup(t) {
  const dir = temp(t),
    child = require("node:child_process").spawn(
      process.execPath,
      [
        "-e",
        "const s=require('./server').io.httpServer;s.once('listening',()=>console.log('READY'+s.address().port))",
      ],
      { env: { ...process.env, PORT: "0", DATA_DIR: dir } },
    );
  const sockets = [];
  t.after(() => {
    for (const s of sockets) s.close();
    child.kill();
  });
  let log = "";
  while (!log.includes("READY")) log += (await once(child.stdout, "data"))[0];
  const url = "http://127.0.0.1:" + Number(log.split("READY")[1]);
  const join = async (name, code) => {
    const s = io(url, { transports: ["websocket"] });
    sockets.push(s);
    s.on("room", (r) => (s.r = r));
    const auth = await s
      .timeout(8000)
      .emitWithAck(code ? "join" : "create", { name, code });
    assert(auth.ok);
    s.call = (event, d = {}) =>
      s
        .timeout(8000)
        .emitWithAck(event, { code: auth.code, secret: auth.secret, ...d });
    s.code = auth.code;
    return s;
  };
  const host = await join("north"),
    guest = await join("south", host.code);
  return {
    host,
    guest,
    join,
    dir,
    url,
    read: () => JSON.parse(fs.readFileSync(dir + "/rooms.json"))[host.code],
  };
}
test("failed rename refuses mutation ACK and preserves last snapshot", async (t) => {
  const { host, dir, url, read } = await setup(t);
  const prior = read();
  fs.mkdirSync(dir + "/rooms.json.tmp");
  assert.equal(
    (await host.call("settings", { key: "mode", value: "ttt" })).ok,
    false,
  );
  assert.equal((await fetch(url + "/health")).status, 503);
  assert.equal((await host.call("start", { override: true })).ok, false);
  assert.deepEqual(read(), prior);
});
test("grid start ACK follows disk replacement", async (t) => {
  const { host, read } = await setup(t);
  await host.call("settings", { key: "mode", value: "ttt" });
  assert((await host.call("start", { override: true })).ok);
  assert(read().game.id);
});
test("removal leaves a single survivor without a free hit and rejects stale rematch", async (t) => {
  const { host, guest, join, read } = await setup(t);
  const third = await join("west", host.code);
  await host.call("settings", { key: "mode", value: "higher" });
  assert((await host.call("start", { override: true })).ok);
  const { game: g, generation } = read();
  const x = Number(g.values[1] > g.values[0] === (g.direction === "HIGHER"));
  for (const s of [host, guest, third])
    assert(
      (
        await s.call("answer", {
          value: s === third ? 1 - x : x,
          nonce: g.nonce,
        })
      ).ok,
    );
  while (read().game.phase === "reveal")
    await new Promise((r) => setTimeout(r, 100));
  const next = read().game;
  assert((await host.call("kick", { playerId: next.board[1].id })).ok);
  assert.equal(read().status, "finished");
  assert.equal(read().game.board[0].hits, 1);
  assert.equal(read().game.walkover, true);
  require("../recovery")(read());
  assert.equal(
    (await host.call("again", { override: true, generation: "old" })).ok,
    false,
  );
  assert((await host.call("again", { override: true, generation })).ok);
});
test("O starts and wins a 5–4 majority without a line. Timeout ties and leads resolve by count", () => {
  const t = require("../games/ticTacToe");
  const game = () =>
    t.start({ difficulty: "Standard", turnTime: 25 }, members, 0, {}, false, 1);
  const play = (g, cell) => {
    const id = t
      .answers(g, cell)
      .find((id) => !g.board.some((c) => c?.id === id));
    assert(
      t.answer(
        g,
        g.order[g.turn],
        { board: g.id, action: g.nonce, cell, id },
        g.start + 10,
      ),
    );
  };
  const g = game();
  for (const cell of [0, 1, 2, 5, 3, 6, 4, 8, 7]) play(g, cell);
  assert.equal(g.winner, g.order[1]);
  assert(!g.line);
  const restored = JSON.parse(JSON.stringify(g));
  const r = {
    game: restored,
    players: members,
    status: "finished",
    deadline: null,
    options: { mode: "ttt", difficulty: "Standard" },
  };
  assert(t.validSnapshot(r));
  restored.winner = g.order[0];
  assert(!t.validSnapshot(r));
  assert.match(g.reason, /Full board/);
  const v = t.view(JSON.parse(JSON.stringify(g)));
  assert.equal(v.events.filter((e) => e.actor === v.winner).length, 5);
  for (const lead of [false, true]) {
    const h = game();
    if (lead) play(h, 0);
    for (let i = 0; i < 12; i++) t.advance(h, h.deadline);
    assert.equal(h.winner, lead ? h.starter : null);
    assert.match(h.reason, /12 consecutive/);
  }
});
