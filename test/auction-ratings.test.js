const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const {
  poolsByEra,
  archiveV3,
  archiveV2,
  roles,
  key,
} = require("../games/auctionData");
const a = require("../games/auction");
const validation = require("../audit/v14/ratings-validation.json");

test("all v3 identities, role samples, values and recalculated tiers agree with the audit", () => {
  for (const [file, digest] of Object.entries(validation.inputs)) {
    assert.equal(
      createHash("sha256").update(readFileSync(file)).digest("hex"),
      digest,
      file,
    );
  }
  assert.equal(Object.keys(validation.profiles).length, 478);
  assert.equal(Object.keys(validation.groups).length, 20);
  for (const [era, pool] of Object.entries(archiveV3)) {
    const size = era === "Current" ? 269 : 209;
    assert.equal(pool.length, size);
    assert.equal(new Set(pool.map((p) => p.id)).size, size);
    for (const p of pool) {
      const proof = validation.profiles[era + "/" + p.id];
      const old = archiveV2[era].find((x) => x.id === p.id);
      assert.equal(key(p.name), p.id);
      assert.equal(p.version, 3);
      assert.equal(p.prior, undefined);
      assert.equal(p.rating, proof.new);
      assert.equal(p.rating - old.rating, proof.change);
      assert.equal(proof.position, p.pos);
      assert.equal(proof.confidence, p.confidence);
      assert(
        roles.includes(p.pos) &&
          p.secondary.every((s) => roles.includes(s) && s !== p.pos),
      );
      assert(proof.uncertainty >= 0 && proof.uncertainty <= 1);
      if (Math.abs(proof.change) >= 5)
        assert.match(proof.flags, /material change/);
      const group = pool.filter((x) => x.pos === p.pos);
      const rank =
        (group.filter((x) => x.rating < p.rating).length +
          group.filter((x) => x.rating === p.rating).length / 2) /
        group.length;
      assert.equal(
        p.tier,
        rank >= 0.9 && p.rating >= 90
          ? "Generational"
          : rank >= 0.76
            ? "Elite"
            : rank >= 0.58
              ? "World-class"
              : rank >= 0.35
                ? "Strong"
                : rank >= 0.18
                  ? "Rotation"
                  : "Fallback",
      );
    }
  }
});
test("a pre-migration v2 saved room still scores and replays with the original profile set", () => {
  const g = require("./fixtures/auction-v2.json");
  assert(a.validate(g, g.board));
  assert.deepEqual(
    a.rank(g).map((r) => r.total),
    [78.68, 77.1],
  );
  assert.equal(a.view(g).replay.pool, "Current-v2");
  const invalid = structuredClone(g);
  invalid.version = 3;
  assert.throws(() => a.validate(invalid, invalid.board));
});
test("new games and restored rematches score v4 acquisitions in both eras", () => {
  for (const era of a.choices.era) {
    const people = Array.from({ length: 6 }, (_, id) => ({ id }));
    const g = a.start({ era }, people, 0, undefined, "v4", null, 72519);
    assert.equal(g.version, 4);
    while (g.phase !== "finished") a.advance(g, g.deadline);
    const restored = JSON.parse(JSON.stringify(g));
    assert(a.validate(restored, people));
    for (const r of restored.board)
      for (const p of r.picks) {
        const player = poolsByEra[era].find((x) => x.id === p.id);
        assert.equal(a.lookup(restored, p.id), player);
        assert.equal(p.value, player.rating - (player.pos === p.slot ? 0 : 2));
      }
    assert.equal(a.view(g).replay.pool, era + "-v4");
    assert.equal(
      a.start({ era }, people, 0, undefined, "again", restored, 135).version,
      4,
    );
  }
});
test("frozen pre-upgrade v3 inventory resolves through v3 until completion", () => {
  const g = structuredClone(require("./fixtures/auction-v3.json"));
  const people = g.board.map(({ id }) => ({ id }));
  assert(a.validate(g, people));
  while (g.phase !== "finished") a.advance(g, g.deadline);
  assert(a.validate(g, people));
  assert.deepEqual(
    a.rank(g).map((r) => r.total),
    [76.92, 75.82],
  );
  assert.equal(a.view(g).replay.pool, "Current-v3");
  for (const row of g.board)
    for (const p of row.picks)
      assert.equal(
        a.lookup(g, p.id),
        archiveV3.Current.find((x) => x.id === p.id),
      );
  assert.equal(a.start(g.o, people, 0, undefined, "again", g, 78).version, 4);
});
test("v4 admissions, evidence and eligibility are one-to-one, including namesakes", () => {
  const signals = require("../audit/phase4/signals.json");
  const v4 = require("../data/auctionRatingsV4.json");
  const ids = new Set();
  assert.equal(poolsByEra.Current.length, Object.keys(signals).length);
  assert.equal(poolsByEra.Current.length, 479);
  assert.equal(poolsByEra["All-Time"].length, 209);
  for (const [era, pool] of Object.entries(poolsByEra)) {
    for (const p of pool) {
      assert.equal(p.version, 4);
      assert.deepEqual(v4[era][p.id].slice(0, 5), [
        p.rating,
        p.confidence,
        p.tier,
        p.pos,
        p.secondary,
      ]);
      assert(require("../games/auctionData").eligible(p, p.pos));
      if (era !== "Current") continue;
      const r = signals[p.id];
      assert.equal(p.name, r.name);
      assert.equal(r.club, p.club);
      assert(!ids.has(r.ea));
      ids.add(r.ea);
      assert.ok(r.benchmark && r.tm && r.check && r.dob && r.nation);
      if (!r.events.length) assert.equal(p.rating, Math.round(r.benchmark));
      if (r.portrait) assert(p.photo?.url.startsWith("/"));
    }
  }
  assert.notEqual(signals["tm-238223"].dob, signals["tm-607854"].dob);
});
