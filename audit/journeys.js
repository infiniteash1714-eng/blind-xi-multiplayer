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
  server = fork("audit/probe.js", [], {
    execArgv: [
      "--expose-gc",
      "--max-old-space-size=256",
      "-r",
      "./audit/clock.cjs",
    ],
    silent: true,
    env: { ...process.env, FAST_AUDIT: "1", PORT: String(port), DATA_DIR: dir },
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
  for (let i = 0; i < 3000; i++) {
    if (s.r && condition(s.r)) return s.r;
    await new Promise((r) => setTimeout(r, 1));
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
async function journey(i) {
  const n = 2 + (i % 5),
    list = await room(n);
  let host = list[0];
  const sync = (check) => Promise.all(list.map((s) => wait(s, check)));
  await sync((r) => r.players.length === n);
  if (i === 4) {
    list.slice(3).forEach((s) => s.close());
    await wait(host, (r) => r.players.filter((p) => p.online).length === 3);
    for (let j of [3, 4]) list[j] = await connect(list[j].session);
    await call(host, "kick", { playerId: list.pop().r.me });
  }
  const modes =
    i % 2
      ? ["who", "xi", "higher", "higher", "who"]
      : ["xi", "higher", "who", "higher", "higher"];
  for (const [j, mode] of modes.entries()) {
    const lives = j === 3 ? 2 : 1;
    for (const [key, value] of Object.entries({
      mode,
      pickSeconds: [20, 30, 45, 60, 90, 120][i % 6],
      lives,
      min: i % 2 ? 270 : 900,
      rounds: 5,
      interval: [6, 8, 10][i % 3],
    }))
      await call(host, "settings", { key, value });
    await Promise.all(
      list.slice(1).map((s) => call(s, "ready", { value: true })),
    );
    await call(host, "start");
    await sync((r) => r.status === "draft" || r.status === "playing");
    if (rand(4) === 0) {
      const k = rand(list.length),
        s = list[k];
      s.close();
      list[k] = await connect(s.session);
      host = list[0];
      await wait(list[k], (r) => !!r.me);
    }
    if (mode === "xi") {
      let prev,
        names = new Set(),
        cb = 0;
      for (let t = 0; t < 11; t++) {
        const r = await wait(host, (r) => r.index === t && r.round);
        if (t % 2) assert.deepEqual(r.round.order, prev.reverse());
        prev = r.round.order;
        cb += Number(r.round.pos === "CB");
        assert.equal(r.round.cards.length, 6);
        assert(r.round.cards.every((x) => !x.name));
        const left = [0, 1, 2, 3, 4, 5];
        for (const [k, id] of prev.entries()) {
          const s = list.find((x) => x.r.me === id);
          const a = await wait(
            s,
            (r) => r.index === t && r.round.picks.length === k,
          );
          if (!k && !t)
            for (const card of [-1, 0.1, null, {}])
              await call(s, "pick", { card, deadline: a.deadline }, false);
          await call(s, "pick", {
            card: left.splice(rand(left.length), 1)[0],
            deadline: a.deadline,
          });
        }
        const done = await wait(
          host,
          (r) => r.index === t && r.round.picks.length === list.length,
        );
        for (const x of done.round.cards) {
          assert(
            x.name &&
              require("../players")[done.round.pos].some(
                (y) => y.name === x.name,
              ),
          );
          names.add(x.name);
        }
        await call(host, "next");
      }
      assert.equal(cb, 2);
      assert.equal(names.size, 66);
    } else {
      let last = 0;
      while (true) {
        const r = await wait(
          host,
          (r) =>
            r.finished || (r.game?.phase === "play" && r.game.round > last),
        );
        if (r.finished) break;
        const g = r.game;
        last = g.round;
        assert(last < 50);
        if (mode === "higher" && rand(3) === 0) await tick(21000);
        else {
          const value = mode === "who" ? state().game.player.name : rand(2);
          await Promise.all(
            list.map((s) => call(s, "answer", { nonce: g.nonce, value })),
          );
        }
        await sync((r) => r.game?.phase === "reveal" && r.game.round === last);
        await tick(5100);
      }
    }
    const results = await sync((r) => r.finished);
    for (const r of results) {
      assert.deepEqual(
        r.scores || r.game.board,
        results[0].scores || results[0].game.board,
      );
      if (mode === "xi")
        for (const team of r.teams) {
          assert.equal(team.picks.length, 11);
          verify(
            team.picks,
            r.scores.find((x) => x.id === team.id),
          );
        }
    }
    await call(host, "hub");
    await sync(
      (r) =>
        r.status === "lobby" &&
        !r.game &&
        !r.round &&
        !r.deadline &&
        !r.teams.length,
    );
    count++;
  }
  await close(list);
  if (i % 10 === 9) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    server.send("sample");
    const [sample] = await once(server, "message");
    console.log(i + 1, count, requests, resumes, JSON.stringify(sample));
    assert.equal(sample.rooms + sample.sockets + sample.games, 0);
  }
}
function verify(picks, s) {
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const quality = mean(
    picks.map(({ player: p }) =>
      Math.min(
        100,
        Math.max(
          0,
          ((1.5 + (p.r - 6.5) * (0.55 + 0.45 * Math.min(1, p.MIN / 1800))) *
            100) /
            3.5,
        ),
      ),
    ),
  );
  const line = (roles, fn) =>
    mean(
      picks
        .filter((x) => roles.includes(x.pos))
        .map(({ player: p }) => (90 * fn(p)) / Math.max(450, p.MIN)),
    );
  const b =
    35 +
    Math.min(
      25,
      4 *
        line(
          ["GK", "RB", "LB", "CB", "DM"],
          (p) => (p.TKL || 0) + (p.INT || 0) + 0.15 * (p.CLR || 0),
        ),
    ) +
    Math.min(
      20,
      8 *
        line(["DM", "CM", "AM"], (p) => 3 * (p.A || 0) + 0.025 * (p.TCH || 0)),
    ) +
    Math.min(
      20,
      10 *
        line(
          ["RW", "LW", "ST", "AM"],
          (p) => 3 * (p.G || 0) + 2 * (p.A || 0) + 0.2 * (p.SOT || 0),
        ),
    );
  assert(
    Math.abs(s.quality - quality * 0.8) < 0.005001 &&
      s.fit === 15 &&
      Math.abs(s.balance - b * 0.05) < 0.005001,
  );
  assert.equal(s.total, +(s.quality + s.fit + s.balance).toFixed(2));
}
async function load() {
  const rss = () =>
    fs
      .readFileSync("/proc/" + server.pid + "/status", "utf8")
      .match(/VmRSS:.*/)[0];
  console.log("baseline", rss());
  const rooms = await Promise.all(Array.from({ length: 10 }, () => room(4)));
  assert.equal(new Set(rooms.map((a) => a[0].session.code)).size, 10);
  const start = performance.now();
  await Promise.all(
    rooms.map(async ([s]) => {
      await call(s, "settings", { key: "mode", value: "higher" });
      await call(s, "start", { override: true });
    }),
  );
  await Promise.all(
    rooms.flat().map(async (s) => {
      const r = await wait(s, (r) => r.game?.phase === "play");
      assert.equal(r.code, s.session.code);
      await call(s, "answer", { nonce: r.game.nonce, value: rand(2) });
    }),
  );
  await Promise.all(
    rooms.flat().map((s) => wait(s, (r) => r.game?.phase === "reveal")),
  );
  console.log("reveal ms", performance.now() - start, rss());
  await Promise.all(rooms.map(([s]) => call(s, "endRoom")));
  assert(!state());
  assert.equal(stderr, "");
  console.log("closed", rss(), requests);
}
async function edges() {
  const [a, b, c] = await room(3);
  const other = await connect();
  await call(other, "join", { code: "INVALID", name: "Q" }, false);
  await call(other, "join", { code: a.session.code, name: "A" }, false);
  await call(
    other,
    "resume",
    { code: a.session.code, secret: "invalid" },
    false,
  );
  for (const [key, value] of Object.entries({
    lives: 0,
    seconds: 11,
    pool: [],
    league: {},
    rounds: 99,
    min: 1,
  }))
    await call(a, "settings", { key, value }, false);
  await call(a, "settings", { key: "mode", value: "higher" });
  await call(a, "start", { override: true });
  const g = (await wait(a, (r) => r.game)).game;
  const twin = await connect(a.session);
  const ans = { nonce: g.nonce, value: 0 };
  const results = await Promise.all(
    [a, twin].map((s) =>
      s.timeout(3000).emitWithAck("answer", { ...a.session, ...ans }),
    ),
  );
  assert.equal(results.filter((x) => x.ok).length, 1);
  await call(b, "answer", { ...ans, value: 1 });
  await call(c, "answer", ans);
  await wait(a, (r) => r.game.phase === "reveal");
  const loser = [a, b].find(
    (s) => !a.r.game.board.find((x) => x.id === s.r.me).lives,
  );
  loser.close();
  const again = await connect(loser.session);
  assert(
    !(await wait(again, (r) => r.game)).game.board.find(
      (x) => x.id === again.r.me,
    ).lives,
  );
  await tick(4600);
  await call(again, "answer", ans, false);
  await call(twin, "endRoom");
  await call(b, "answer", ans, false);
  const list = await room(2);
  await call(list[0], "settings", { key: "mode", value: "who" });
  await call(list[0], "start", { override: true });
  const q = (await wait(list[0], (r) => r.game)).game;
  for (const value of ["", null, [], {}, "x".repeat(10000)])
    await call(list[0], "answer", { nonce: q.nonce, value }, false);
  await close(list);
  assert.equal(stderr, "");
  console.log("extra checks passed", requests);
}
async function controlJourney() {
  let [a, b] = await room(2);
  await call(a, "settings", { key: "mode", value: "higher" });
  await call(a, "start", {}, false);
  await call(b, "ready", { value: true });
  await call(a, "settings", { key: "seconds", value: 20 });
  await call(a, "start", {}, false);
  await call(b, "ready", { value: true });
  await call(a, "start");
  const { nonce } = (await wait(a, (r) => r.game)).game;
  await call(a, "answer", { nonce, value: 0 });
  await call(b, "pause", {}, false);
  await call(a, "pause");
  await call(b, "answer", { nonce, value: 1 }, false);
  [a, b] = await restart([a, b]);
  const frozen = await wait(a, (r) => r.pause && r.game?.locked);
  assert.equal(frozen.game.nonce, nonce);
  await tick(5000);
  await call(a, "resumeClock");
  await wait(a, (r) => !r.pause && r.deadline >= frozen.deadline + 5000);
  await call(a, "answer", { nonce, value: 1 }, false);
  await call(b, "answer", { nonce, value: 1 });
  await wait(a, (r) => r.game.phase === "reveal");
  await call(a, "pause", {}, false);
  await tick(4600);
  await wait(a, (r) => r.finished);
  await call(b, "again", { override: true }, false);
  await call(a, "again", { override: true });
  const next = await wait(a, (r) => r.game.nonce !== nonce);
  assert.equal(next.options.seconds, 20);
  assert(!next.game.locked);
  await call(a, "answer", { nonce, value: 0 }, false);
  await call(a, "pause");
  await tick(30100);
  await wait(a, (r) => !r.pause);
  a.close();
  await wait(b, (r) => r.hostAway);
  await tick(61000);
  await wait(b, (r) => r.hostId === r.me);
  a = await connect(a.session);
  await call(a, "endRoom", {}, false);
  await close([b, a]);
  console.log("ready, restart, pause, auto-resume, replay, transfer", requests);
}

async function cupJourney() {
  let list = await room(4);
  let [host, guest] = list;
  const options = { format: "cup", speed: "live" };
  await call(host, "simulate", options, false);
  await call(host, "start", { override: true });
  for (let i = 0; i < 11; i++) {
    for (let k = 0; k < 4; k++) {
      const r = await wait(
        host,
        (r) => r.index === i && r.round?.picks.length === k,
      );
      const s = list.find((x) => x.r.me === r.round.order[k]);
      await call(s, "pick", { card: k, deadline: r.deadline });
    }
    await call(host, "next");
  }
  const r = await wait(host, (r) => r.finished);
  await call(guest, "simulate", options, false);
  await call(host, "simulate", { format: "friendly", speed: "fast" }, false);
  await call(host, "simulate", { format: "cup", speed: [] }, false);
  const replies = await Promise.all(
    [1, 2].map(() =>
      host
        .timeout(8000)
        .emitWithAck("simulate", { ...host.session, ...options }),
    ),
  );
  assert.equal(replies.filter((x) => x.ok).length, 1);
  const view = await wait(host, (r) => r.cup);
  const id = view.cup.id;
  assert(!view.cup.match.seed && !view.cup.archives);
  await call(guest, "speed", { speed: "instant", id }, false);
  await call(host, "hub", {}, false);
  await call(host, "again", { override: true }, false);
  await call(guest, "report", { id, index: 0 }, false);
  await tick(30000);
  list = await restart(list);
  [host, guest] = list;
  const recovered = await wait(host, (r) => r.cup?.id === id);
  assert.equal(recovered.cup.match.id, view.cup.match.id);
  assert(recovered.cup.match.minute >= view.cup.match.minute);
  const other = await room(2);
  assert(!other[0].r.cup);
  await call(other[0], "report", { id, index: 0 }, false);
  await call(other[0], "endRoom");
  host.close();
  await wait(guest, (r) => r.hostAway);
  await tick(61000);
  await wait(guest, (r) => r.hostId === r.me);
  await call(guest, "speed", { id, speed: "instant" });
  const done = await wait(guest, (r) => r.cup.done);
  assert.equal(done.cup.results.length, 3);
  assert.deepEqual(done.scores, r.scores);
  for (const s of list.slice(1))
    assert.deepEqual(
      (await wait(s, (r) => r.cup.done)).cup.results,
      done.cup.results,
    );
  await call(guest, "speed", { id, speed: "instant" }, false);
  await call(guest, "report", { id, index: 0 });
  await call(guest, "report", { id, index: -1 }, false);
  console.log("snapshot bytes", fs.statSync(dir + "/rooms.json").size);
  await close(list.slice(1));
  assert.equal(stderr, "");
  console.log("Tournament socket checks", requests, "resumes", resumes);
}

async function main() {
  await boot();
  if (process.argv.includes("--cup")) return cupJourney();
  if (process.argv.includes("--controls")) return controlJourney();
  if (process.argv.includes("--edges")) return edges();
  if (process.argv.includes("--load")) return load();
  for (let i = 0; i < (process.argv.includes("--extended") ? 150 : 100); i++)
    await journey(i);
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
