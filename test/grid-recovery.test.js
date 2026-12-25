const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { io } = require("socket.io-client"),
  { once } = require("node:events"),
  fs = require("node:fs"),
  { spawn } = require("node:child_process");
const d = require("../data/tictactoe.json");
test(
  "live restart and resume through search, pause, expiry, win and rotation",
  { timeout: 65000 },
  async (ctx) => {
    const dir = fs.mkdtempSync(
      require("node:path").join(require("node:os").tmpdir(), "gridrestart-"),
    );
    let server;
    const all = [];
    const boot = async () => {
      server = spawn(process.execPath, ["server.js"], {
        env: { ...process.env, PORT: "32654", DATA_DIR: dir },
      });
      await once(server.stdout, "data");
    };
    const stop = async () => {
      server.kill();
      await once(server, "exit");
    };
    ctx.after(async () => {
      all.forEach((x) => x.close());
      if (server.exitCode === null) await stop();
      fs.rmSync(dir, { force: true, recursive: true });
    });
    await boot();
    async function login(credentials, code) {
      const s = io("http://127.0.0.1:32654", {
        forceNew: true,
        reconnection: false,
      });
      all.push(s);
      s.on("room", (r) => (s.r = r));
      s.call = (event, payload = {}) =>
        s.timeout(5000).emitWithAck(event, { ...s.creds, ...payload });
      s.creds = credentials;
      const room = once(s, "room");
      const res = await s.call(
        credentials ? "resume" : code ? "join" : "create",
        { name: "test" + all.length, code: credentials?.code || code },
      );
      assert(res.ok, res.error);
      s.creds = { code: res.code, secret: res.secret };
      await room;
      return s;
    }
    let host = await login(),
      b = await login(null, host.creds.code),
      watch = await login(null, host.creds.code);
    // Presence and game updates can arrive in the same Socket.IO packet batch.
    // Keep listening until the requested state is observed.
    function untilRoom(s, matches) {
      return new Promise((resolve) => {
        function onRoom(r) {
          if (!matches(r)) return;
          s.off("room", onRoom);
          resolve([r]);
        }
        s.on("room", onRoom);
      });
    }
    const update = async (s, e, p) => {
      const wait = untilRoom(s, (r) => {
        if (e === "pause") return Boolean(r.pause);
        if (e === "resumeClock") return !r.pause;
        if (e === "again" || e === "start") return r.status === "playing";
        return r.options[p.key] === p.value;
      });
      assert((await s.call(e, p)).ok);
      return (await wait)[0];
    };
    await update(host, "settings", { key: "mode", value: "ttt" });
    let r = await update(host, "start", { override: true });
    const actor = [host, b][r.game.turn],
      tab = await login(actor.creds);
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        (i % 2 ? tab : actor).call("gridSearch", { q: "ron" }),
      ),
    );
    assert.equal(results.filter((x) => x.ok).length, 8);
    const fresh = await login(actor.creds);
    assert.equal(fresh.r.deadline, r.deadline);
    r = await update(host, "pause");
    const creds = [host, b, watch].map((x) => x.creds);
    all.forEach((s) => s.close());
    await stop();
    await boot();
    [host, b, watch] = await Promise.all(creds.map((x) => login(x)));
    assert.equal(host.r.pause.at, r.pause.at);
    assert.equal(host.r.game.id, r.game.id);
    r = await update(host, "resumeClock");
    const players = [host, b];
    for (const cell of [0, 3, 1, 4, 2]) {
      const g = r.game,
        s = players[g.turn];
      const pair = [g.rows[Math.floor(cell / 3)], g.cols[cell % 3]];
      const p = d.players.find(
        (x) =>
          pair.every((label) =>
            x[3].some((k) => d.criteria[k].label === label),
          ) && !g.board.some((c) => c?.id === x[0]),
      );
      const payload = {
        nonce: g.nonce,
        value: { board: g.id, cell, id: p[0], action: g.nonce },
      };
      const change = untilRoom(s, (r) => r.game.board[cell]);
      const answers = await Promise.all([
        s.call("answer", payload),
        s.call("answer", payload),
      ]);
      assert.equal(
        answers.filter((x) => x.ok).length,
        1,
        JSON.stringify(answers),
      );
      r = (await change)[0];
      const check = await login(s.creds);
      assert.equal(check.r.game.board[cell].id, p[0]);
      check.close();
    }
    assert.equal(r.status, "finished");
    const winner = r.game.winner;
    // A newly resumed host gets a fresh snapshot before rotating.
    host = await login(host.creds);
    assert.equal(
      (await host.call("again", { override: true, board: "expired" })).ok,
      false,
    );
    r = await update(host, "again", { override: true, board: r.game.id });
    assert.equal(r.game.order[0], winner);
    assert.equal(r.game.order[1], watch.r.me);
    const during = await login(watch.creds);
    assert.equal(during.r.game.id, r.game.id);
    all.forEach((s) => s.close());
    await stop();
    const file = dir + "/rooms.json",
      saved = JSON.parse(fs.readFileSync(file));
    const room = saved[r.code];
    room.game.deadline = room.deadline = Date.now() - 1;
    fs.writeFileSync(file, JSON.stringify(saved));
    await boot();
    const late = await login(host.creds);
    if (!late.r.game.misses) await once(late, "room");
    assert.equal(late.r.game.misses, 1);
    assert.equal(late.r.game.turn, 1 - r.game.turn);
  },
);
