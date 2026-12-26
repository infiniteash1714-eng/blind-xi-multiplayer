const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
const t = require("../games/ticTacToe"),
  { prominence } = require("../games/gridDifficulty"),
  { players, criteria } = require("../data/tictactoe.json");
test("seeded selection, difficulty bands, matching and recent combinations", () => {
  assert.throws(() => t.generate("constructor"));
  const at = performance.now();
  for (const [mode, min, max, floor] of [
    ["Casual", 2, 3.95, 60],
    ["Standard", 5.25, 6.6, 49],
    ["Expert", 8, 9.35, 33],
  ]) {
    const history = [],
      bands = [0, 0, 0];
    for (let i = 0; i < 300; i++) {
      const g = t.generate(mode, history, i);
      assert.deepEqual(g, t.generate(mode, history, i));
      assert(!history.includes(g.signature));
      for (const old of history.slice(-3))
        old
          .split("|")
          .forEach((s, j) => assert.notEqual(s, g.signature.split("|")[j]));
      history.push(g.signature);
      if (history.length > 12) history.shift();
      const d = t.describe(g);
      assert(d.mean >= min && d.mean <= max && d.leads.size >= 7);
      assert(
        t.match(
          d.grid.map((c) =>
            c.ranked.filter((p) => p.value >= floor).map((p) => p.id),
          ),
        ),
      );
      if (mode === "Standard")
        assert(d.strong >= 8 && d.bands[2] >= 1 && d.bands[2] <= 3);
      d.bands.forEach((n, j) => (bands[j] += n));
    }
    if (mode === "Standard")
      bands.forEach((n, i) => assert(Math.abs(n / 300 - [2, 5, 2][i]) < 0.65));
  }
  assert(performance.now() - at < 30000);
});
test("evidence aligns with careers, corrects conflated identities and preserves historic players", () => {
  const facts = require("../data/grid-evidence.json");
  for (const [id, , , teams] of players)
    if (teams.length > 1) {
      assert.equal(facts[id][6].length, teams.length);
      assert(prominence.get(id) >= 0 && prominence.get(id) <= 100);
    }
  for (const [id, wrong] of [
    ["3424", "Senegal"],
    ["8517", "Nigeria"],
    ["46086", "Uruguay"],
    ["4137", "Honduras"],
  ])
    assert(!t.profile(id).nations.includes(wrong));
  assert(t.profile("4137").nations.includes("Brazil"));
  assert(prominence.get("cantona") >= 80);
});
test("restore rejects corrupt turns, deadlines, ownership, claims and duplicate ids", () => {
  const players = [
      { id: "a", online: true },
      { id: "b", online: true },
    ],
    options = { difficulty: "Standard", turnTime: 25 };
  const game = t.start(options, players, 1),
    r = { game, players, options, status: "playing", deadline: game.deadline };
  assert(t.validSnapshot(r));
  for (const change of [
    { turn: 4 },
    { deadline: null },
    { order: ["a", "a"] },
    { rows: ["foo"] },
    { events: [null] },
  ])
    assert(!t.validSnapshot({ ...r, game: { ...game, ...change } }));
  const id = t.answers(game, 0)[0];
  game.board[0] = { id, owner: "unknown" };
  assert(!t.validSnapshot(r));
  game.board[0].owner = "a";
  assert(t.validSnapshot(r));
  game.board[1] = game.board[0];
  assert(!t.validSnapshot(r));
});
test("packed WebP bytes, version and provenance bind to exactly one player", () => {
  const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
  const parts = {},
    seen = new Set(),
    index = require("../data/grid-photos/index.json");
  const photos = require("../data/player-images.json");
  assert(Object.keys(index).length >= 1000);
  assert.equal(
    new Set(Object.values(photos).map((p) => p.url)).size,
    Object.keys(photos).length,
  );
  for (const [id, e] of Object.entries(index)) {
    const data = (parts[e.part] ??= fs.readFileSync(
      "data/grid-photos/" + e.part + ".bin",
    ));
    const bytes = data.subarray(e.offset, e.offset + e.length);
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    assert.equal(hash(bytes), e.sha);
    assert(!seen.has(e.sha));
    seen.add(e.sha);
    assert.equal(photos[id].qid, e.qid);
    assert.equal(hash(photos[id].url), e.urlHash);
    assert.equal(
      t.profile(id).thumbnail,
      "/grid-photo/" + id + "/" + e.sha.slice(0, 16),
    );
  }
});
