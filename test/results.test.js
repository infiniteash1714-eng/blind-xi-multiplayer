const test = require("node:test"),
  assert = require("node:assert/strict");
const { build, record, history } = require("../results");
const auction = require("../games/auction"),
  metrics = require("../scripts/quality");
const players = ["a", "b"].map((id) => ({ id, name: id, secret: "private" }));
function survival(lives) {
  const board = players.map(({ id }, i) => ({
    id,
    lives: i ? 0 : lives,
    out: i || !lives ? 6 : undefined,
    hits: 5,
    streak: i ? 0 : 5,
    best: 5,
    misses: +!!i,
    timeouts: 0,
  }));
  return build(
    { game: {} },
    { options: { mode: "higher" }, game: { board }, players },
  );
}
test("simultaneous elimination draws, awards follow streaks, credentials omitted", () => {
  const d = survival(0);
  assert.deepEqual(d.winners, []);
  assert.deepEqual(
    d.rows.map((x) => x.rank),
    [1, 1],
  );
  const s = survival(1);
  assert.deepEqual(s.winners, ["a"]);
  assert(s.rows[0].awards.includes("Five in a row"));
  assert.equal(s.rows[1].stats.Accuracy, "83%");
  assert(!JSON.stringify(s).includes("private"));
});
test("history is bounded, room scoped and idempotent across JSON restores", () => {
  let r = { finals: [{ version: 9 }, null] };
  assert.deepEqual(history(r), []);
  for (let i = 0; i < 16; i++) {
    r.generation = "m" + i;
    const result = survival(1);
    record(r, result, 1 + i);
    r = JSON.parse(JSON.stringify(r));
    record(r, result, 1 + i);
    assert.equal(history(r).length, Math.min(12, i + 1));
    if (i) assert.equal(result.rows[0].rivalry.streak, Math.min(12, i + 1));
  }
  const replacement = survival(1);
  replacement.rows[1].id = "new";
  r.generation = "next";
  record(r, replacement, 20);
  assert(!replacement.rows[0].rivalry);
});
test("cash breaks score ties, value excludes automatic awards and allows ties", () => {
  const board = players.map(({ id }, i) => ({
    id,
    total: 85,
    cash: 500 - i,
    picks: [
      {
        slot: "GK",
        p: { name: "keeper", rating: 85 },
        value: 85,
        cost: 50,
        kind: "Claim",
      },
      {
        slot: "CB",
        p: { name: "reserve", rating: 85 },
        value: 85,
        cost: 5,
        kind: "Completion",
      },
    ],
  }));
  const report = () =>
    build(
      {},
      { players, game: { board }, options: { mode: "auction", budget: 1000 } },
    );
  assert.deepEqual(report().winners, ["a"]);
  board[1].cash = 500;
  assert.deepEqual(report().winners, ["a", "b"]);
  for (const x of report().rows) {
    assert.equal(x.value, 1.7);
    assert(x.awards.includes("Bargain Hunter"));
  }
});
test("quality tails use inclusive thresholds and nearest ranks", () => {
  assert.deepEqual(metrics([91, 85, 83, 88]), [
    4,
    "25.00",
    "50.00",
    "50.00",
    83,
    85,
    91,
  ]);
});
test("prior and current weighting have repeatable inventories", () => {
  const draw = (w) =>
    auction.start({}, players, 0, undefined, "seed", null, 451, w).groups;
  assert.deepEqual(draw(1), draw(1));
  assert.deepEqual(draw(), draw(2));
  assert.notDeepEqual(draw(1), draw(2));
});
test("mystery points share rank and old recaps never earn speed awards", () => {
  const board = players.map(({ id }) => ({
    id,
    hits: 1,
    total: 500,
    tiers: 1,
    guesses: 1,
  }));
  const result = build(
    { game: { recap: [{ name: "player", round: 1, solved: 2 }] } },
    {
      players,
      options: { mode: "who" },
      game: { board, round: 1, player: { name: "player" } },
    },
  );
  assert.deepEqual(result.winners, ["a", "b"]);
  assert(result.rows.every((x) => !x.awards.includes("Quick Thinker")));
});

test(
  "finished room restarts preserve one record and ignore broken optional detail",
  { timeout: 20000 },
  async (t) => {
    const fs = require("node:fs"),
      { spawn } = require("node:child_process"),
      { once } = require("node:events"),
      higher = require("../games/higherLower");
    const dir = fs.mkdtempSync(require("node:os").tmpdir() + "/fr-final-");
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const options = {
      mode: "higher",
      league: "All",
      pool: "all",
      lives: 1,
      seconds: 12,
    };
    const game = higher.start(options, players, 10);
    higher.advance(game, game.deadline);
    higher.advance(game, game.deadline);
    const room = {
      players,
      code: "TEST05",
      hostId: "a",
      generation: "generation",
      status: "finished",
      options,
      game,
      deadline: null,
    };
    const result = build(room, {
      players,
      options,
      game: higher.view(game, "a"),
    });
    record(room, result, Date.now());
    room.finals.push({ version: 1, rows: null });
    room.game.review = [null];
    require("../storage").jsonStore(dir).save({ TEST05: room });
    for (let pass = 0; pass < 2; pass++) {
      const child = spawn(process.execPath, ["server.js"], {
        env: { ...process.env, DATA_DIR: dir, PORT: "0" },
        stdio: ["ignore", "pipe", "inherit"],
      });
      let s;
      try {
        const [msg] = await once(child.stdout, "data");
        const port = Number(String(msg).trim().split(" ").pop());
        s = require("socket.io-client").io("http://127.0.0.1:" + port, {
          reconnection: false,
        });
        const packet = once(s, "room");
        const reply = await s.timeout(3000).emitWithAck("resume", {
          code: room.code,
          secret: players[0].secret,
        });
        assert(reply.ok);
        const [v] = await packet;
        assert.equal(v.result.title, "Draw");
        assert(!v.result.review);
        assert.equal(v.finals.length, 1);
        assert(!JSON.stringify(v).includes('"private"'));
      } finally {
        s?.close();
        if (child.exitCode == null) {
          const stopped = once(child, "exit");
          child.kill();
          await stopped;
        }
      }
    }
  },
);
