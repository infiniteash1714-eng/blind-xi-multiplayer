const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  { createHash } = require("node:crypto");
const quiz = require("../games/whoAmI");
test("quiz recap survives a snapshot and cannot announce the active player", () => {
  const g = quiz.start(
    { interval: 6, min: 900, rounds: 5 },
    [{ id: "a" }, { id: "b" }],
    100,
  );
  assert.deepEqual(quiz.view(g, "a").recap, []);
  const name = g.player.name;
  assert(quiz.answer(g, "a", name, 101));
  assert(!JSON.stringify(quiz.view(g, "b")).includes(name));
  assert(quiz.answer(g, "b", name, 102));
  quiz.advance(g, 102);
  const restored = JSON.parse(JSON.stringify(g));
  quiz.advance(restored, restored.deadline);
  const v = quiz.view(restored, "a");
  assert.deepEqual(v.recap, [{ round: 1, name, solved: 2 }]);
  assert.equal(v.player, undefined);
  assert(!JSON.stringify(v).includes(restored.player.name));
});
test("every added portrait has complete credit, a unique content route and intact local bytes", () => {
  const bytes = fs.readFileSync("data/portrait-pack.bin");
  const manifest = require("../data/portrait-pack.json"),
    { keys, credits } = require("../data/portrait-routes.json");
  let end = 0;
  const seen = new Set();
  for (const [id, e] of Object.entries(manifest)) {
    assert.equal(e.offset, end);
    const b = bytes.subarray(e.offset, (end += e.length));
    assert.equal(b.toString("ascii", 8, 12), "WEBP");
    assert.equal(createHash("sha256").update(b).digest("hex"), e.sha);
    const url = keys.auction[id];
    assert.equal(url, "/face/" + e.sha.slice(0, 24));
    assert(!seen.has(url), id);
    seen.add(url);
    const [name, author, license, link, source] = credits[url];
    assert(
      name &&
        author &&
        license &&
        link &&
        source.startsWith("https://commons.wikimedia.org/wiki/File:"),
    );
  }
  assert.equal(end, bytes.length);
  for (const map of Object.values(keys))
    for (const url of Object.values(map)) assert(credits[url]);
});
test("independent dispositions cover the exact versioned roster", () => {
  const a = require("../audit/phase3/ratings-validation.json"),
    registry = require("../data/auctionRatingsV3.json");
  assert.equal(Object.keys(a.groups).length, 20);
  assert.equal(Object.keys(a.players).length, 478);
  for (const [era, group] of Object.entries(registry))
    for (const [id, [, confidence]] of Object.entries(group)) {
      const status = a.players[era + "/" + id];
      assert(status);
      assert.equal(status === "retain limited", confidence === "limited");
    }
});
