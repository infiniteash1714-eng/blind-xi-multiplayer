const { poolsByEra } = require("../games/auctionData"),
  fs = require("fs"),
  assert = require("node:assert/strict");
const raw = JSON.parse(fs.readFileSync(process.argv[2])),
  summary = { seed: raw.seed, cells: Object.keys(raw.cells).length };
const rows = [
  "era,id,position,rating,premium,reserve,shown,fallback,topScheduled,fullShown,quickShown",
];
for (const [era, pool] of Object.entries(poolsByEra)) {
  const d = raw.diversity[era],
    m = raw.modes[era],
    byPosition = {},
    byRating = {};
  let reach = 0,
    display = 0;
  for (const p of pool) {
    const {
      premium = 0,
      reserve = 0,
      shown = 0,
      fallback = 0,
      star = 0,
      full = 0,
      quick = 0,
    } = d.players[p.id] || {};
    rows.push(
      [
        era,
        p.id,
        p.pos,
        p.rating,
        premium,
        reserve,
        shown,
        fallback,
        star,
        full,
        quick,
      ].join(","),
    );
    reach += +(shown + fallback > 0);
    display += +(shown > 0);
    for (const [table, k] of [
      [byPosition, p.pos],
      [byRating, Math.floor(p.rating / 5) * 5],
    ]) {
      const b = (table[k] ??= {
        size: 0,
        shown: 0,
        reserveAwards: 0,
        reach: 0,
      });
      b.size++;
      b.shown += shown;
      b.reserveAwards += fallback;
      b.reach += +(shown + fallback > 0);
    }
  }
  const { appearances, bargains, ratings, prices, schedule, ...stats } = m;
  summary[era] = {
    reach,
    display,
    overlap: d.repeat / d.den,
    topRepeat: d.starRepeat / d.stars,
    distinct: d.unique / m.games,
    quality: d.quality / m.picks,
    orders: Object.keys(d.orders).length,
    comparisons: d.pairs,
    first: schedule.first,
    adjacent: schedule.repeated,
    avgScore: schedule.quality / m.squads,
    byPosition,
    byRating,
    ...stats,
  };
  assert(
    m.complete === m.squads &&
      !m.failed &&
      !m.duplicates &&
      !m.illegal &&
      !m.negative &&
      !m.shortages &&
      !m.invalidAccepted,
  );
  console.log(
    era,
    reach,
    display,
    d.repeat / d.den,
    d.starRepeat / d.stars,
    d.quality / m.picks,
    m.spend / m.budgets,
    m.penalties / m.picks,
  );
}
const file = "audit/v13/" + process.argv[3];
fs.writeFileSync(file + ".json", JSON.stringify(summary, null, 2) + "\n");
fs.writeFileSync(file + ".csv", rows.join("\n") + "\n");
