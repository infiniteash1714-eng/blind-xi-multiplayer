const test = require("node:test"),
  assert = require("node:assert/strict");
const a = require("../games/auction"),
  { poolsByEra, roles, eligible } = require("../games/auctionData");
const managers = Array.from({ length: 6 }, (_, id) => ({ id }));
const offer = (g) => ({ nonce: g.nonce, player: a.current(g).lots[g.j] });
test("stable identities, coverage, supported secondary positions and profile provenance", () => {
  for (const pool of Object.values(poolsByEra)) {
    assert.equal(new Set(pool.map((p) => p.id)).size, pool.length);
    for (const role of roles)
      assert(
        pool.filter((p) => p.pos === role).length >= (role === "CB" ? 24 : 12),
      );
    for (const p of pool) {
      assert(p.source && p.confidence && p.nation && p.club && p.version);
      if (p.photo) assert(p.photo.license && p.photo.author && p.photo.source);
      assert.equal(eligible(p, "FLEX"), p.pos !== "GK");
    }
  }
  assert(
    eligible(
      poolsByEra["All-Time"].find((p) => p.name === "Paolo Maldini"),
      "CB",
    ),
  );
  assert.throws(() => a.start({ budget: -1 }, managers, 0));
  assert.throws(() => a.start({}, [], 0));
});
test("all settings support all-pass completion, no duplicates and no preview leaks", () => {
  for (const era of a.choices.era)
    for (const squadFormat of a.choices.squadFormat)
      for (const budget of a.choices.budget)
        for (const style of a.choices.style)
          for (const penalty of a.choices.penalty)
            for (const pace of a.choices.pace)
              for (let n = 2; n <= 6; n++) {
                const players = managers.slice(0, n),
                  g = a.start(
                    { era, squadFormat, budget, style, penalty, pace },
                    players,
                    0,
                  );
                assert(!("groups" in a.view(g)));
                while (g.phase !== "finished") {
                  assert(g.round <= 88);
                  assert(a.advance(g, g.deadline));
                }
                assert(a.validate(g, players));
                for (const b of g.board)
                  assert(
                    b.picks.every(
                      (p) =>
                        p.kind ===
                        (penalty === "Enabled" ? "Penalty" : "Completion"),
                    ),
                  );
              }
});
test("1000 six-way races, stale and delayed claims, no mutated rejection", () => {
  for (let k = 0; k < 1000; k++) {
    const g = a.start({}, managers, 0);
    a.advance(g, g.deadline);
    const data = offer(g),
      before = JSON.stringify(g);
    for (const bad of [
      { ...data, nonce: "old" },
      { ...data, player: "invalid" },
    ])
      assert(a.claim(g, 0, bad, g.start));
    for (const t of [g.start - 1, g.deadline]) assert(a.claim(g, 0, data, t));
    assert(a.claim(g, 99, data, g.start));
    assert.equal(before, JSON.stringify(g));
    assert.equal(a.price(g, g.deadline - 1), a.current(g).floor);
    const bids = managers.map((p) =>
      a.claim(g, (p.id + k) % 6, data, g.start + p.id),
    );
    assert.equal(bids.filter((x) => !x).length, 1);
    assert.equal(g.sale.owner, k % 6);
    assert.equal(g.sale.cost, g.open);
    assert(a.validate(JSON.parse(JSON.stringify(g)), managers));
  }
});
test("reserve check blocks overspend and corrupted restores", () => {
  const g = a.start({}, managers, 0);
  a.advance(g, g.deadline);
  g.board[0].cash = a.current(g).hold + g.open - 1;
  const snapshot = JSON.stringify(g);
  assert.match(a.claim(g, 0, offer(g), g.start), /reserved/);
  assert.equal(snapshot, JSON.stringify(g));
  assert.throws(() => a.validate(g, managers));
  g.board[0].cash = g.o.budget;
  g.groups[1].lots[0] = g.groups[0].lots[0];
  assert.throws(() => a.validate(g, managers));
});
test("live ready, watch, forged claims, pause, atomic restart and replay", async (t) => {
  const { spawn } = require("node:child_process"),
    { once } = require("node:events"),
    fs = require("node:fs"),
    { io } = require("socket.io-client");
  const dir = fs.mkdtempSync(require("node:os").tmpdir() + "/ra-test-");
  let child, port;
  const sockets = [];
  const boot = async () => {
    child = spawn(
      process.execPath,
      [
        "-e",
        `const s=require('./server').io.httpServer;s.on('listening',()=>console.log('TEST'+s.address().port))`,
      ],
      { env: { ...process.env, DATA_DIR: dir, PORT: "0" } },
    );
    let msg = "";
    for await (const chunk of child.stdout) {
      msg += chunk;
      if (msg.includes("TEST")) break;
    }
    assert.match(msg, /TEST\d+/);
    port = +msg.split("TEST")[1];
  };
  const stop = async () => {
    for (const s of sockets) s.disconnect();
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
  };
  t.after(async () => {
    await stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const client = async () => {
    const s = io("http://localhost:" + port, {
      reconnection: false,
      transports: ["websocket"],
    });
    sockets.push(s);
    s.on("room", (r) => (s.r = r));
    await once(s, "connect");
    return s;
  };
  const send = (s, e, d = {}) => s.timeout(4000).emitWithAck(e, d);
  const wait = async (f) => {
    for (let i = 0; i < 300; i++) {
      if (f()) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    assert.fail("room update timeout");
  };
  await boot();
  const host = await client(),
    guest = await client(),
    fan = await client();
  const { code, secret } = await send(host, "create", { name: "A" }),
    auth = { code, secret };
  const guestAuth = await send(guest, "join", { code, name: "B" });
  assert(!(await send(guest, "start", guestAuth)).ok);
  assert(
    (await send(host, "settings", { ...auth, key: "mode", value: "auction" }))
      .ok,
  );
  assert(!(await send(guest, "ready", { ...guestAuth, value: true })).ok);
  assert((await send(host, "start", auth)).ok);
  assert((await send(fan, "watchAuction", { code })).ok);
  await wait(() => host.r?.brief && fan.r?.brief);
  const id = host.r.brief.id;
  const act = (s, d) =>
    send(s, "auctionReview", { ...(s === guest ? guestAuth : auth), id, ...d });
  assert(!host.r.game && !host.r.deadline);
  assert(!(await act(host, { action: "ready", value: true })).ok);
  assert(!(await act(fan, { action: "page", page: 2 })).ok);
  assert(!(await send(host, "start", { ...auth, override: true })).ok);
  for (const s of [host, guest]) {
    for (let page = 2; page <= 6; page++)
      assert((await act(s, { action: "page", page })).ok);
    for (let i = 0; i < 2; i++)
      assert((await act(s, { action: "ready", value: true })).ok);
    if (s === host) assert(!(await act(host, { action: "launch" })).ok);
  }
  assert(!(await act(guest, { action: "launch" })).ok);
  assert((await act(host, { action: "launch" })).ok);
  assert(!(await act(host, { action: "launch" })).ok);
  assert(
    !(await send(host, "settings", { ...auth, key: "budget", value: 500 })).ok,
  );
  guest.disconnect();
  await wait(
    () => host.r.brief?.id !== id && host.r.brief && !host.r.brief.launch,
  );
  const returning = await client();
  assert((await send(returning, "resume", guestAuth)).ok);
  await wait(() => returning.r?.brief?.ready.length === 2);
  assert(!(await act(host, { action: "launch" })).ok);
  assert((await act(host, { id: host.r.brief.id, action: "launch" })).ok);
  await wait(() => fan.r?.game?.phase === "play");
  const g = fan.r.game,
    bid = { ...auth, nonce: g.nonce, player: g.player.id };
  assert(!(await send(fan, "claim", bid)).ok);
  assert(!(await send(host, "claim", { ...bid, price: -1 })).ok);
  assert(!(await send(host, "claim", { ...bid, now: 1 })).ok);
  assert(!(await send(host, "claim", { ...bid, code: "BAD" })).ok);
  assert(!(await send(host, "claim", [])).ok);
  const cmd = { match: g.match, nonce: g.nonce, revision: 0, action: "pause" };
  assert(
    !(await send(returning, "auctionControl", { ...guestAuth, ...cmd })).ok,
  );
  assert((await send(host, "auctionControl", { ...auth, ...cmd })).ok);
  assert(!(await send(host, "auctionControl", { ...auth, ...cmd })).ok);
  assert(!(await send(host, "claim", bid)).ok);
  assert(
    (
      await send(host, "auctionControl", {
        ...auth,
        ...cmd,
        revision: 1,
        action: "resume",
      })
    ).ok,
  );
  const results = await Promise.all(
    Array.from({ length: 12 }, () => send(host, "claim", bid)),
  );
  assert.equal(results.filter((x) => x.ok).length, 1);
  await wait(() => fan.r.game.sale);
  const cash = fan.r.game.board.find((b) => b.id === host.r.me).cash;
  child.kill("SIGKILL");
  await once(child, "exit");
  await boot();
  const resumed = await client();
  assert((await send(resumed, "resume", auth)).ok);
  await wait(() => resumed.r);
  assert.equal(
    resumed.r.game.board.find((b) => b.id === resumed.r.me).cash,
    cash,
  );
  assert(!(await send(resumed, "claim", bid)).ok);

  await wait(() => resumed.r.game.phase === "play");
  const live = resumed.r.game;
  await stop();
  await boot();
  const first = await client(),
    second = await client();
  for (const s of [first, second]) assert((await send(s, "resume", auth)).ok);
  await wait(() => second.r?.game?.phase === "play");
  assert.equal(second.r.game.nonce, live.nonce);
  const tagged = {
    ...auth,
    match: live.match,
    manager: resumed.r.me,
    lot: live.lot,
    version: live.version,
    nonce: live.nonce,
    player: live.player.id,
    requestId: "one-claim",
  };
  assert(!(await send(first, "claim", { ...tagged, lot: 0 })).ok);
  const acks = await Promise.all(
    [first, second].map((s) => send(s, "claim", tagged)),
  );
  assert(acks.every((x) => x.ok));
  assert.equal(acks.filter((x) => x.duplicate).length, 1);
  await wait(() => second.r.game.sale);
  assert.equal(
    second.r.game.board.find((b) => b.id === tagged.manager).cash,
    cash - acks[0].sale.cost,
  );
});
