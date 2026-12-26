"use strict";
const { players, criteria } = require("../data/tictactoe.json");
const facts = require("../data/grid-evidence.json");
const reviewed = require("../data/careers.json");
const clubs = Object.keys(criteria).filter((k) => criteria[k].type === "club");
const nations = Object.keys(criteria).filter(
  (k) => criteria[k].type === "nation",
);
const clamp = (x, max = 1) => Math.max(0, Math.min(max, x));
const prominence = new Map(),
  spans = new Map();
const reach = Object.fromEntries(Object.keys(criteria).map((k) => [k, 0]));
for (const [id, , , teams] of players) {
  if (teams.length < 2) continue;
  const [apps, caps, finals, cl, wc, last, spells] = facts[id];
  // Saturation prevents one long domestic career from outweighing every other dimension.
  const score =
    20 * clamp(apps / 370) +
    22 * clamp(caps / 65) +
    16 * clamp(finals / 13) +
    20 * clamp(cl / 48) +
    10 * clamp(wc / 8) +
    6 * clamp((last - 2015) / 10) +
    6 * clamp((teams.length - 1) / 3);
  // Reviewed historic internationals have incomplete pre-2001 league and national data.
  const value = reviewed[id] && last < 2016 ? Math.max(86, score) : score;
  prominence.set(id, value);
  spans.set(id, Object.fromEntries(teams.map((k, i) => [k, spells[i] || 0])));
  for (const k of teams) reach[k] += clamp((value - 45) / 45);
}
const familiarity = Object.fromEntries(
  Object.keys(criteria).map((k) => [k, clamp(Math.sqrt(reach[k] / 55))]),
);
function connection(id, a, b) {
  const spell = spans.get(id);
  const link = (k) =>
    spell[k] ? clamp(spell[k] / (criteria[k].type === "club" ? 65 : 22)) : 0.63;
  return prominence.get(id) * (0.67 + 0.33 * Math.sqrt(link(a) * link(b)));
}
function assess(ids, a, b) {
  const ranked = ids
    .map((id) => ({ id, value: connection(id, a, b) }))
    .sort((x, y) => y.value - x.value);
  const strong = ranked.filter((p) => p.value >= 55).length;
  const best = ranked[0].value,
    second = ranked[1]?.value || 0;
  const familiar = (familiarity[a] + familiarity[b]) / 2;
  const eras = new Set(
    ranked
      .filter((p) => p.value >= 38)
      .map((p) => Math.floor(facts[p.id][5] / 10)),
  );
  const confidence =
    0.34 * clamp(best / 98) +
    0.22 * clamp(second / 84) +
    0.16 * clamp(strong / 5) +
    0.11 * clamp(Math.log2(ids.length) / 4) +
    0.14 * familiar +
    0.03 * clamp(eras.size / 2);
  const raw = 12.8 - 11.5 * confidence;
  const score = clamp(
    raw < 5.5 ? 1.52 * raw - 0.45 : 7.91 + 0.69 * (raw - 5.5),
    10,
  );
  return {
    ranked,
    score,
    strong,
    best,
    familiar,
    lead: ranked[0].id,
    ids,
    band: score < 4.5 ? 0 : score < 7.4 ? 1 : 2,
  };
}
function build(pairs) {
  const cells = {};
  for (const [k, ids] of pairs)
    if (ids.length >= 2) cells[k] = assess(ids, ...k.split(":"));
  return cells;
}
module.exports = { build, prominence, connection, familiarity, clubs, nations };
const limits = {
  Casual: {
    min: 6,
    max: Infinity,
    low: 0,
    high: 6.5,
    top: 60,
    mean: [2, 3.95],
    familiar: 0.68,
  },
  Standard: {
    min: 3,
    max: 50,
    low: 0,
    high: 8.95,
    top: 49,
    mean: [5.25, 6.6],
    familiar: 0.56,
  },
  Expert: {
    min: 2,
    max: 14,
    low: 4,
    high: 10,
    top: 33,
    mean: [8, 9.35],
    familiar: 0,
  },
};
function createGenerator(pairs, match) {
  const cells = build(pairs);
  const tables = {};
  const rowsAll = [...nations, ...clubs];
  for (const [level, l] of Object.entries(limits)) {
    const rows = rowsAll
      .map((id) => ({
        id,
        links: clubs.filter((b) => {
          const c = cells[id + ":" + b];
          return (
            c &&
            c.ids.length >= l.min &&
            c.ids.length <= l.max &&
            c.score >= l.low &&
            c.score <= l.high &&
            c.best >= l.top
          );
        }),
      }))
      .filter((x) => x.links.length >= 3);
    const eligible = rows
      .filter((x) => level === "Expert" || criteria[x.id].type === "nation")
      .flatMap((x) => Array(Math.ceil(x.links.length / 3)).fill(x));
    const byColumn = Object.fromEntries(
      clubs.map((b) => [
        b,
        new Set(rows.filter((x) => x.links.includes(b)).map((x) => x.id)),
      ]),
    );
    tables[level] = { eligible, byColumn };
  }
  function describe({ rows, cols }) {
    const grid = rows.flatMap((a) => cols.map((b) => cells[a + ":" + b]));
    const bands = [0, 0, 0];
    let sum = 0,
      strong = 0;
    const leads = new Set();
    for (const c of grid) {
      sum += c.score;
      bands[c.band]++;
      strong += Number(c.strong > 0);
      leads.add(c.lead);
    }
    return { grid, bands, mean: sum / 9, strong, leads };
  }
  function generate(
    level,
    history = [],
    seed = require("node:crypto").randomInt(2 ** 32),
  ) {
    if (!Object.hasOwn(limits, level)) throw Error("Invalid difficulty");
    const { eligible, byColumn } = tables[level],
      l = limits[level];
    const rand = () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
    function pick(a, n) {
      const b = a.slice(),
        out = [];
      while (out.length < n)
        out.push(b.splice(Math.floor(rand() * b.length), 1)[0]);
      return out;
    }
    const recent = history
      .slice(-3)
      .filter(
        (x) => typeof x === "string" && /^\w+,\w+,\w+\|\w+,\w+,\w+$/.test(x),
      )
      .map((x) => x.split("|"))
      .filter(([r, c]) =>
        r
          .split(",")
          .every((a) => c.split(",").every((b) => cells[a + ":" + b])),
      );
    const last = recent.at(-1);
    const prior =
      last?.length === 2
        ? describe({ rows: last[0].split(","), cols: last[1].split(",") })
        : null;
    let attempts = 0;
    for (let i = 0; i < 400; i++) {
      const anchor = eligible[Math.floor(rand() * eligible.length)];
      const cols = pick(anchor.links, 3);
      const colKey = cols.slice().sort().join(",");
      if (recent.some((x) => x[1] === colKey)) continue;
      const [a, b, c] = cols.map((k) => byColumn[k]);
      const rest = [];
      for (const id of a)
        if (id !== anchor.id && b.has(id) && c.has(id)) rest.push(id);
      if (rest.length < 2) continue;
      for (let j = 0; j < Math.min(6, rest.length - 1); j++) {
        attempts++;
        const rows = pick([anchor.id, ...pick(rest, 2)], 3);
        const rowKey = rows.slice().sort().join(",");
        const signature = rowKey + "|" + colKey;
        if (history.includes(signature) || recent.some((x) => x[0] === rowKey))
          continue;
        if (
          [...rows, ...cols].reduce((s, x) => s + familiarity[x], 0) <
          6 * l.familiar
        )
          continue;
        const board = { rows, cols, signature };
        const { bands, mean, strong, leads, grid } = describe(board);
        if (mean < l.mean[0] || mean > l.mean[1] || leads.size < 7) continue;
        const [easy, medium, hard] = bands;
        if (
          level === "Standard" &&
          (easy < 1 ||
            easy > 3 ||
            hard < 1 ||
            hard > 3 ||
            medium < 4 ||
            strong < 8)
        )
          continue;
        if (level === "Expert" && (hard < 6 || strong < 2)) continue;
        if (level === "Casual" && easy < 6) continue;
        if (prior && [...leads].filter((x) => prior.leads.has(x)).length > 2)
          continue;
        if (
          !match(
            grid.map((c) =>
              c.ranked.filter((x) => x.value >= l.top).map((x) => x.id),
            ),
          )
        )
          continue;
        const lists = grid.map((x) => x.ids),
          freq = new Map();
        for (const list of lists)
          for (const id of list) freq.set(id, (freq.get(id) || 0) + 1);
        // A private answer cannot be spent on another square, even by an adversary.
        if (
          freq.size < lists.reduce((sum, x) => sum + x.length, 0) * 0.65 ||
          !lists.every((list) => list.some((id) => freq.get(id) === 1)) ||
          !match(lists)
        )
          continue;
        Object.defineProperty(board, "trials", {
          value: { attempts, draws: i + 1 },
        });
        return board;
      }
    }
    throw Error("No suitable board found. Try another difficulty.");
  }
  return { generate, cells, describe };
}
module.exports.createGenerator = createGenerator;
