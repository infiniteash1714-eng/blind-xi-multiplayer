const old = require("../draft"),
  expanded = require("../players"),
  { roles } = require("./fixtures"),
  { random } = require("../sim/engine"),
  { draw } = require("../sim/pool"),
  assert = require("node:assert/strict");
for (const [name, pools] of Object.entries({ original: old, expanded })) {
  const rng = random(298);
  const shuffle = (a) => {
    for (let i = a.length - 1; i; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const entries = Object.values(pools).flat(),
    elite = new Set(
      Object.values(pools).flatMap((pool) =>
        pool
          .slice()
          .sort((a, b) => b.r - a.r)
          .slice(0, Math.ceil(pool.length / 10))
          .map((x) => x.name),
      ),
    );
  let history = [],
    repeat = 0,
    top = 0,
    exposure = {},
    league = {},
    managers = Array(6).fill(0),
    bySlot = managers.slice(),
    order;
  for (let i = 0; i < 1000; i++) {
    const used = new Set();
    for (const [j, pos] of shuffle([...roles]).entries()) {
      if (!(j % 2)) order = shuffle([0, 1, 2, 3, 4, 5]);
      else order.reverse();
      let cards;
      if (name === "original") {
        let list = shuffle(
          pools[pos].filter((p) => !used.has(expanded.normalize(p.name))),
        );
        const best = list.slice().sort((a, b) => b.r - a.r)[
          Math.floor(rng() * 5)
        ];
        cards = shuffle([
          best,
          ...shuffle(list.filter((x) => x !== best)).slice(0, 5),
        ]);
      } else cards = shuffle(draw(pools[pos], used, history, rng));
      assert.equal(cards.length, 6);
      for (const [k, p] of cards.entries()) {
        const id = expanded.normalize(p.name);
        assert(!used.has(id));
        used.add(id);
        repeat += +(history[0]?.has(id) || false);
        top += +elite.has(p.name);
        exposure[id] = (exposure[id] || 0) + 1;
        league[p.league] = (league[p.league] || 0) + 1;
        managers[order[k]] += p.r / 11000;
        bySlot[k] += p.r / 11000;
      }
    }
    history = [used, ...history].slice(0, 3);
  }
  console.log(
    name,
    JSON.stringify({
      profiles: entries.length,
      roles: Object.fromEntries(
        Object.entries(pools).map(([k, l]) => [k, l.length]),
      ),
      unique: Object.keys(exposure).length,
      repeat: repeat / (999 * 66),
      top: top / 66000,
      peak: Math.max(...Object.values(exposure)),
      league,
      managers,
      bySlot,
    }),
  );
  console.log(
    "Inventory",
    JSON.stringify({
      fields: [...new Set(entries.flatMap(Object.keys))],
      leagues: count("league"),
      clubs: count("club"),
      missing: Object.fromEntries(
        [...new Set(entries.flatMap(Object.keys))].map((k) => [
          k,
          entries.filter((p) => p[k] == null).length,
        ]),
      ),
      mins: [
        Math.min(...entries.map((p) => p.MIN)),
        Math.max(...entries.map((p) => p.MIN)),
      ],
      rating: [
        Math.min(...entries.map((p) => p.r)),
        Math.max(...entries.map((p) => p.r)),
      ],
    }),
  );
  function count(k) {
    const out = {};
    for (const p of entries) out[p[k]] = (out[p[k]] || 0) + 1;
    return out;
  }
}
