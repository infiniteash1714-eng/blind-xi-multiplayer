const { fork } = require("child_process"),
  { once } = require("events"),
  fs = require("fs"),
  assert = require("assert/strict"),
  { io } = require("socket.io-client");
const dir = fs.mkdtempSync(require("path").join(require("os").tmpdir(), "fr-"));
const port = 35000 + Math.floor(Math.random() * 20000);
let server,
  seed = 1714,
  sockets = [],
  count = 0,
  requests = 0,
  resumes = 0,
  rounds = 0,
  draws = 0,
  stderr = "";
const rand = (n) =>
  Math.floor(
    ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32) * n,
  );
async function boot() {
  server = fork("server.js", [], {
    execArgv: ["-r", "./audit/clock.cjs"],
    silent: true,
    env: { ...process.env, PORT: String(port), DATA_DIR: dir },
  });
  server.stderr.on("data", (x) => (stderr += x));
  await once(server.stdout, "data");
}
const state = () =>
  Object.values(JSON.parse(fs.readFileSync(dir + "/rooms.json")))[0];
async function connect(auth) {
  const s = io("http://127.0.0.1:" + port, {
    transports: ["websocket"],
    forceNew: true,
    reconnection: false,
  });
  sockets.push(s);
  s.session = auth || {};
  s.on("room", (r) => {
    assert(!JSON.stringify(r).includes('"secret"'));
    s.r = r;
  });
  await once(s, "connect");
  if (auth) {
    await call(s, "resume");
    resumes++;
  }
  return s;
}
async function call(s, event, payload = {}, ok = true) {
  requests++;
  const res = await s
    .timeout(3000)
    .emitWithAck(event, { ...s.session, ...payload });
  assert.equal(res.ok, ok, event + " " + res.error);
  if (res.secret) s.session = { code: res.code, secret: res.secret };
  return res;
}
async function wait(s, condition) {
  for (let i = 0; i < 300; i++) {
    if (s.r && condition(s.r)) return s.r;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw Error("state timeout " + s.r?.status);
}
async function tick(ms) {
  server.send(ms);
  await once(server, "message");
}
async function restart(list) {
  const sessions = list.map((s) => s.session);
  list.forEach((s) => s.close());
  server.kill();
  await once(server, "exit");
  await boot();
  return Promise.all(sessions.map(connect));
}
async function room(n) {
  let a = await connect();
  await call(a, "create", { name: "a" });
  const list = [a];
  for (let i = 1; i < n; i++) {
    const s = await connect();
    await call(s, "join", { name: "m" + i, code: a.session.code });
    list.push(s);
  }
  await wait(a, (r) => r.players.length === n);
  return list;
}
async function close(list) {
  await call(list[0], "endRoom");
  list.forEach((s) => s.close());
  assert(!state());
}
async function main() {
  await boot();
  let list = await room(6);
  let [host, guest] = list;
  await call(host, "create", { name: "duplicate" }, false);
  await call(guest, "start", {}, false);
  await call(guest, "kick", { playerId: host.r.me }, false);
  await call(guest, "endRoom", {}, false);
  await call(
    guest,
    "settings",
    { ...host.session, key: "mode", value: "who" },
    false,
  );
  await call(host, "start", { override: true });
  let r = await wait(host, (r) => r.status === "draft");
  await call(host, "pick", { card: null, deadline: r.deadline }, false);
  await tick(121000);
  r = await wait(host, (r) => r.round.picks.length === 1);
  assert(r.round.picks[0].auto && r.round.cards[r.round.picks[0].card].name);
  await call(host, "kick", { playerId: r.players[1].id });
  await call(guest, "resume", {}, false);
  await close(list);
  list = await room(3);
  await call(list[0], "settings", { key: "mode", value: "higher" });
  await call(list[0], "start", { override: true });
  r = await wait(list[0], (r) => r.game);
  const nonce = r.game.nonce;
  await call(list[0], "answer", { nonce, value: 0 });
  list = await restart(list);
  r = await wait(list[0], (r) => r.game?.locked);
  assert.equal(r.game.nonce, nonce);
  await call(list[0], "answer", { nonce, value: 1 }, false);
  await call(list[0], "kick", { playerId: r.players[2].id });
  await call(list[1], "answer", { nonce, value: 1 });
  list = await restart(list.slice(0, 2));
  r = await wait(list[0], (r) => r.game?.phase === "reveal");
  assert(r.game.values);
  await tick(4600);
  await wait(list[0], (r) => r.status === "finished");
  await call(list[0], "kick", { playerId: r.players[1].id }, false);
  await call(list[0], "hub");
  await call(list[0], "settings", { key: "mode", value: "who" });
  await call(list[0], "start", { override: true });
  r = await wait(list[0], (r) => r.game?.tier === 1);
  await call(list[0], "answer", { nonce: r.game.nonce, value: "miss" });
  await tick(8100);
  const clue = await wait(list[0], (r) => r.game?.tier === 2);
  await call(list[0], "answer", { nonce: r.game.nonce, value: "stale" }, false);
  assert.equal(clue.game.clues.length, 2);
  assert(!clue.game.player);
  await close(list);
  for (let i = 0; i < 100; i++) {
    const n = 2 + (i % 5),
      lives = 1 + (i % 3);
    list = await room(n);
    host = list[0];
    for (const [key, value] of Object.entries({
      mode: "higher",
      lives,
      pool: ["all", "attack", "passing", "defense", "keeper"][
        Math.floor(i / 6) % 5
      ],
      league: [
        "All",
        "Premier League",
        "Serie A",
        "La Liga",
        "Bundesliga",
        "Ligue 1",
      ][i % 6],
    }))
      await call(host, "settings", { key, value });
    await call(host, "start", { override: true });
    let last = 0;
    while (true) {
      r = await wait(
        host,
        (r) =>
          r.status === "finished" ||
          (r.game?.phase === "play" && r.game.round > last),
      );
      if (r.status === "finished") break;
      rounds++;
      last = r.game.round;
      assert(last < 100);
      const g = r.game;
      assert(!g.values && !g.answers && !("correct" in g));
      const alive = list.filter(
        (s) => g.board.find((p) => p.id === s.r.me).lives,
      );
      const picks = alive.map(() => rand(2));
      await Promise.all(
        alive.map((s, j) =>
          call(s, "answer", { nonce: g.nonce, value: picks[j] }),
        ),
      );
      const reveal = await wait(
        host,
        (r) => r.game.phase === "reveal" && r.game.round === last,
      );
      for (const [j, s] of alive.entries()) {
        const find = (p) => p.id === s.r.me;
        assert.equal(
          reveal.game.board.find(find).lives,
          g.board.find(find).lives - Number(picks[j] !== reveal.game.correct),
        );
      }
      await call(host, "answer", { nonce: g.nonce, value: 0 }, false);
      await tick(4600);
    }
    const survivors = r.game.board.filter((x) => x.lives);
    assert(survivors.length <= 1);
    if (!survivors.length) draws++;
    await close(list);
    count += n;
  }
  console.log({
    sessions: 100,
    managers: count,
    rounds,
    draws,
    requests,
    resumes,
    stderr,
  });
  assert.equal(stderr, "");
}
main()
  .catch((e) => {
    console.error(e, stderr);
    process.exitCode = 1;
  })
  .finally(() => {
    sockets.forEach((s) => s.close());
    server.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  });
