const { isDeepStrictEqual } = require("node:util");
const { players, getAvailableStatKeys, groups } = require("./players");
const assert = require("node:assert/strict");
const int = (x, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(x) && x >= 0 && x <= max;
function validate(r) {
  const g = r.game,
    m = r.options?.mode,
    ids = new Set(r.players.map((p) => p.id));
  assert(
    ids.size === r.players.length &&
      ids.size <= 6 &&
      r.players.every(
        (p) => typeof p.id === "string" && typeof p.name === "string",
      ),
  );
  if (r.brief) {
    const b = r.brief;
    assert(
      m === "auction" &&
        !g &&
        r.status === "lobby" &&
        typeof b.id === "string" &&
        Array.isArray(b.bots) &&
        b.bots.length + ids.size <= 6,
    );
    if (b.previous) {
      const { o, groups, seen } = b.previous;
      const { roles, quick, poolsByEra } = require("./games/auctionData");
      const slots = o.squadFormat === "Full XI" ? roles : quick;
      assert(Object.hasOwn(poolsByEra, o.era));
      assert(["Full XI", "Quick 5"].includes(o.squadFormat));
      assert(Array.isArray(groups) && groups.length === slots.length);
      slots.forEach((slot, index) => {
        const entry = groups.find((t) => t.index === index);
        assert(
          entry?.slot === slot &&
            Array.isArray(entry.lots) &&
            entry.lots.length <= 8,
        );
      });
      // Older ready screens stored only the schedule.
      if (seen !== undefined) {
        assert(Array.isArray(seen) && seen.length <= slots.length * 14);
        assert(new Set(seen).size === seen.length);
        assert(seen.every((id) => poolsByEra[o.era].some((p) => p.id === id)));
      }
    }
    assert(Object.keys(b.ready).every((id) => ids.has(id) && b.page[id] === 6));
    for (const id of ids)
      assert(
        Number.isInteger(b.page[id]) && b.page[id] >= 1 && b.page[id] <= 6,
      );
  }
  if (r.pause)
    assert(
      int(r.pause.at) &&
        r.pause.until === r.pause.at + 30000 &&
        int(r.deadline),
    );
  if (r.status === "lobby") return assert(!g);
  if (m === "xi" || (!m && r.rounds)) {
    assert(
      !g &&
        r.rounds.length === 11 &&
        r.rounds.every(
          (t) =>
            Array.isArray(t.picks) &&
            t.cards.length === 6 &&
            t.order.every((id) => ids.has(id)),
        ),
    );
    return;
  }
  assert(
    g &&
      ["finished", "playing"].includes(r.status) &&
      r.deadline === g.deadline,
  );
  assert(
    r.status === "finished"
      ? g.phase === "finished" && g.deadline === null
      : int(g.deadline),
  );
  if (m === "auction")
    return require("./games/auction").validate(g, [
      ...r.players,
      ...(g.bots || []),
    ]);
  if (m === "ttt") return;
  assert(
    ["higher", "who"].includes(m) &&
      ["play", "finished", "reveal"].includes(g.phase),
  );
  assert(
    int(g.start) &&
      int(g.round) &&
      g.round > 0 &&
      typeof g.nonce === "string" &&
      g.nonce,
  );
  assert(g.phase === "finished" || g.deadline > g.start);
  assert(
    g.board.length === ids.size &&
      new Set(g.board.map((p) => p.id)).size === ids.size &&
      g.board.every((p) => ids.has(p.id)),
  );
  const o = g.options;
  for (const k of m === "higher"
    ? ["pool", "league", "lives", "seconds"]
    : ["interval", "rounds", "min"])
    assert(o[k] === r.options[k]);
  if (m === "higher") {
    assert(
      [1, 2, 3].includes(o.lives) &&
        [8, 12, 15, 20].includes(o.seconds) &&
        ["HIGHER", "LOWER"].includes(g.direction) &&
        typeof g.rate === "boolean",
    );
    assert(
      g.pair.length === 2 &&
        g.pair.every((p) => players.some((q) => isDeepStrictEqual(p, q))) &&
        getAvailableStatKeys(...g.pair).includes(g.key),
    );
    assert(
      (o.pool === "all" || groups[o.pool].includes(g.key)) &&
        g.pair.every((p) => o.league === "All" || p.league === o.league),
    );
    const values = g.pair.map((p) =>
      g.rate ? +((p[g.key] * 90) / p.min).toFixed(2) : p[g.key],
    );
    assert(
      values.every(Number.isFinite) &&
        values[0] !== values[1] &&
        isDeepStrictEqual(g.values, values),
    );
    assert(
      g.phase === "play"
        ? g.deadline === g.start + o.seconds * 1000
        : g.correct ===
            Number(values[1] > values[0] === (g.direction === "HIGHER")),
    );
    // Optional round detail may be discarded without invalidating gameplay.
    if (
      g.review !== undefined &&
      !(
        Array.isArray(g.review) &&
        g.review.length <= 60 &&
        g.review.every(
          (x) =>
            int(x?.round, g.round) &&
            [0, 1].includes(x.correct) &&
            ["HIGHER", "LOWER"].includes(x.direction) &&
            typeof x.key === "string" &&
            Array.isArray(x.names) &&
            x.names.length === 2 &&
            x.names.every((n) => typeof n === "string") &&
            Array.isArray(x.values) &&
            x.values.length === 2 &&
            x.values.every(Number.isFinite) &&
            Number.isFinite(x.gap) &&
            Array.isArray(x.answers) &&
            x.answers.length <= 6 &&
            x.answers.every(
              (a) => typeof a?.id === "string" && [null, 0, 1].includes(a.pick),
            ),
        )
      )
    )
      delete g.review;
    for (const [id, a] of Object.entries(g.answers))
      assert(
        ids.has(id) && [0, 1].includes(a.x) && int(a.time, o.seconds * 1000),
      );
    for (const p of g.board)
      assert(
        int(p.lives, o.lives) &&
          int(p.hits) &&
          int(p.best) &&
          int(p.streak) &&
          int(p.misses) &&
          int(p.timeouts) &&
          p.lives + p.misses === o.lives,
      );
  } else {
    assert(
      [6, 8, 10].includes(o.interval) &&
        [5, 8, 10].includes(o.rounds) &&
        [900, 270].includes(o.min) &&
        g.round <= o.rounds,
    );
    assert(
      int(g.tier, 5) &&
        g.tier &&
        g.used.length === g.round &&
        new Set(g.used).size === g.round &&
        g.used.at(-1) === g.player.normalizedName,
    );
    if (g.recap !== undefined) {
      const limit = g.round - Number(g.phase === "play");
      assert(Array.isArray(g.recap) && g.recap.length <= limit);
      for (const [i, x] of g.recap.entries()) {
        if (!Array.isArray(x.clues) || x.clues.length > 5) delete x.clues;
        if (
          !Array.isArray(x.answers) ||
          x.answers.length > 6 ||
          !x.answers.every(
            (a) =>
              typeof a?.id === "string" &&
              int(a.tier, 5) &&
              int(a.points, 550) &&
              (a.ms == null || int(a.ms)) &&
              (a.tries == null ||
                (Array.isArray(a.tries) &&
                  a.tries.length <= 5 &&
                  a.tries.every((t) => int(t, 5)))),
          )
        )
          delete x.answers;
        assert(x.round === limit - g.recap.length + i + 1 && int(x.solved, 6));
        assert(
          typeof x.name === "string" &&
            require("./players").normalize(x.name) === g.used[x.round - 1],
        );
      }
    }
    assert(
      require("./games/whoAmI")
        .pool(o.min)
        .some((p) => isDeepStrictEqual(p, g.player)),
    );
    for (const p of g.board) {
      if (
        !Array.isArray(p.tries) ||
        p.tries.length > 5 ||
        !p.tries.every((t) => int(t, 5))
      )
        delete p.tries;
      if (!int(p.elapsed)) delete p.elapsed;
    }
    for (const p of g.board)
      assert(
        int(p.total, g.round * 550) &&
          int(p.attempt, g.tier) &&
          int(p.solved, g.tier) &&
          int(p.bonus, 50) &&
          p.base === (p.solved ? 600 - 100 * p.solved : 0) &&
          int(p.hits, g.round) &&
          int(p.guesses),
      );
  }
}
module.exports = validate;
