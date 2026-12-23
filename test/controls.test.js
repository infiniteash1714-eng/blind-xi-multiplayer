const test = require("node:test"),
  assert = require("node:assert/strict");
const { pause, resume, maintain } = require("../controls");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { jsonStore } = require("../storage");
const who = require("../games/whoAmI");
test("pause boundaries preserve active time, cap and expire", () => {
  const game = who.start(
    { rounds: 5, min: 270, interval: 8 },
    [{ id: "a" }, { id: "b" }],
    1000,
  );
  const r = {
    status: "playing",
    hostId: "a",
    players: [{ id: "a", online: true }],
    game,
    deadline: game.deadline,
  };
  assert(!pause(r, 9000));
  assert(!pause(r, 9001));
  assert(pause(r, 5000));
  assert(!pause(r, 5100));
  assert(resume(r, 15000));
  assert(!resume(r, 16000));
  assert(who.answer(game, "a", game.player.name, 15000));
  assert.equal(game.board[0].bonus, 25);
  assert.equal(game.board[0].fastest, 4000);
  assert(pause(r, 16000));
  assert(!maintain(r, 45999));
  assert(maintain(r, 46000));
  assert.equal(r.deadline, 49000);
  assert(!pause(r, 47000));
  assert(!who.answer(game, "b", game.player.name, 49000));
  assert(who.answer(game, "b", game.player.name, 48999));
});
test("club scores 100 regardless of solve time", () => {
  const g = who.start(
    { rounds: 5, min: 900, interval: 6 },
    [{ id: "a" }, { id: "b" }],
    0,
  );
  for (let i = 0; i < 4; i++) who.advance(g, g.deadline);
  assert(who.answer(g, "a", g.player.name, g.deadline - 6000));
  assert(who.answer(g, "b", g.player.name, g.deadline - 1));
  assert.deepEqual(
    g.board.map((x) => [x.total, x.bonus]),
    [
      [100, 0],
      [100, 0],
    ],
  );
});
test("abandoned rooms expire after six hours, online rooms stay", () => {
  const r = {
    hostId: "h",
    players: [{ id: "h", online: false, offlineSince: 0 }],
    emptySince: 0,
  };
  assert(!maintain(r, 21599999));
  assert.equal(maintain(r, 21600000), "expire");
  r.players[0].online = true;
  assert(!maintain(r, 21600000));
});
test("JSON store recovers complete temporary file and refuses corrupt main without overwrite", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rumble-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = jsonStore(dir),
    file = path.join(dir, "rooms.json");
  assert.deepEqual(store.load(), {});
  store.save({});
  fs.renameSync(file, file + ".tmp");
  assert.deepEqual(store.load(), {});
  assert(fs.existsSync(file));
  fs.writeFileSync(file, "{");
  assert.throws(() => store.load());
  assert.equal(fs.readFileSync(file, "utf8"), "{");
});
test("XI windows close at the deadline for all presets, including resumed turns", () => {
  const { canPick } = require("../controls");
  for (const seconds of [20, 30, 45, 60, 90, 120]) {
    const d = seconds * 1000,
      r = { status: "draft", deadline: d };
    assert(canPick(r, d, d - 1));
    assert(!canPick(r, d, d));
    assert(!canPick(r, d, d + 1));
    assert(pause(r, d - 100));
    assert(!canPick(r, d, d - 50));
    assert(resume(r, d + 900));
    assert(!canPick(r, d, d + 901));
    assert(canPick(r, d + 1000, d + 999));
  }
});
