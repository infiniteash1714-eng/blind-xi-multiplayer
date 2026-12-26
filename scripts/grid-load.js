const { fork } = require("node:child_process"),
  { once } = require("node:events"),
  { io } = require("socket.io-client"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const t = require("../games/ticTacToe"),
  d = require("../data/tictactoe.json");
const idByName = Object.fromEntries(
  Object.entries(d.criteria).map(([id, c]) => [c.label, id]),
);
const ms = () => performance.now();
const stats = (arr) => {
  arr.sort((a, b) => a - b);
  return [
    arr.length,
    ...[0.5, 0.95, 0.99, 1].map(
      (f) =>
        +arr[Math.min(arr.length - 1, Math.floor(f * arr.length))].toFixed(2),
    ),
  ];
};
async function stage(n) {
  const dir = fs.mkdtempSync(
    require("node:path").join(require("node:os").tmpdir(), "fr-"),
  );
  const started = ms(),
    port = 32765;
  const child = fork("server.js", [], {
    silent: true,
    env: { ...process.env, PORT: String(port), GRID_BENCH: "1", DATA_DIR: dir },
  });
  const sockets = [],
    writes = [],
    starts = [],
    resumes = [],
    search = [],
    action = [],
    delivery = [];
  let rss = 0,
    heap = 0,
    first,
    cpu,
    errors = 0,
    foreign = 0;
  child.on("message", (m) => {
    writes.push(m.write);
    rss = Math.max(rss, m.rss);
    heap = Math.max(heap, m.heapUsed);
    first ??= m.heapUsed;
    cpu = m.cpu.user + m.cpu.system;
  });
  child.stderr.pipe(process.stderr);
  try {
    await once(child.stdout, "data");
    const startup = ms() - started;
    async function client(i, code) {
      const s = io("http://127.0.0.1:" + port, {
        forceNew: true,
        transports: ["websocket"],
      });
      sockets.push(s);
      s.on("connect_error", () => errors++);
      s.on("error", () => errors++);
      s.on("room", (r) => {
        if (s.creds && s.creds.code !== r.code) foreign++;
        s.r = r;
      });
      s.call = async (event, payload = {}) => {
        const res = await s
          .timeout(30000)
          .emitWithAck(event, { ...s.creds, ...payload });
        assert(res.ok, event + " " + res.error);
        return res;
      };
      const r = await s.call(code ? "join" : "create", {
        code,
        name: "Player " + i,
      });
      s.creds = { code: r.code, secret: r.secret };
      return s;
    }
    const groups = await Promise.all(
      Array.from({ length: n }, async (_, i) => {
        const host = await client(0);
        const group = [
          host,
          ...(await Promise.all(
            Array.from(
              { length: (i % 5) + 1 + Number(n === 63 && i === 0) },
              (_, k) => client(k + 1, host.creds.code),
            ),
          )),
        ];
        await host.call("settings", { key: "mode", value: "ttt" });
        const ready = group.map(async (s) => {
          while (!s.r?.game) await once(s, "room");
        });
        const start = ms();
        await host.call("start", { override: true });
        await Promise.all(ready);
        starts.push(ms() - start);
        return group;
      }),
    );
    for (const cell of [0, 3, 1, 4, 2]) {
      await Promise.all(
        groups.map(async (group) => {
          const g = group[0].r.game;
          const actor = group.find((s) => s.r.me === g.order[g.turn]);
          const row = idByName[g.rows[Math.floor(cell / 3)]],
            col = idByName[g.cols[cell % 3]];
          const [id, name] = d.players.find(
            (p) =>
              p[3].includes(row) &&
              p[3].includes(col) &&
              !g.board.some((x) => x?.id === p[0]),
          );
          let time = ms();
          await actor.call("gridSearch", { q: name });
          search.push(ms() - time);
          const all = group.map((s) => once(s, "room"));
          time = ms();
          await actor.call("answer", {
            nonce: g.nonce,
            value: { board: g.id, cell, id, action: g.nonce },
          });
          action.push(ms() - time);
          for (const [r] of await Promise.all(all)) {
            assert.equal(r.game.id, g.id);
            assert.equal(r.game.board[cell].id, id);
          }
          delivery.push(ms() - time);
        }),
      );
    }
    for (const [s] of groups) assert.equal(s.r.status, "finished");
    await Promise.all(
      groups.map(async ([s]) => {
        const before = s.r.game,
          time = ms();
        s.disconnect();
        const connected = once(s, "connect");
        s.connect();
        await connected;
        const update = once(s, "room");
        await s.call("resume");
        const [r] = await update;
        assert.equal(r.game.id, before.id);
        assert.deepEqual(r.game.board, before.board);
        assert.equal(r.game.winner, before.winner);
        resumes.push(ms() - time);
      }),
    );
    assert.equal(errors, 0);
    assert.equal(foreign, 0);
    await new Promise((r) => setTimeout(r, 150));
    console.log(
      JSON.stringify({
        rooms: n,
        sockets: sockets.length,
        startup,
        errors,
        starts: stats(starts),
        resumes: stats(resumes),
        search: stats(search),
        action: stats(action),
        delivery: stats(delivery),
        snapshots: stats(writes),
        rss,
        first,
        heap,
        cpu,
        foreign,
        elapsed: ms() - started,
      }),
    );
  } finally {
    child.kill();
    for (const s of sockets) s.close();
    await once(child, "exit");
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
(async () => {
  for (const n of [25, 63, 100]) await stage(n);
})();
