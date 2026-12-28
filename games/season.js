// Archived v2 calculation only. Never use these priors as v3 model inputs.
// Frozen partial-season evidence. Missing fields never become synthetic zeroes.
const rows = require("../data/auctionSeason.json");
const fields = {
  GK: "saveRate saveRate -goals_conceded saves",
  CB: "clearances_blocks_interceptions recoveries tackles accuracy",
  RB: "expected_assists creativity tackles recoveries accuracy",
  DM: "recoveries tackles accuracy creativity",
  CM: "accuracy creativity expected_assists recoveries assists",
  AM: "assists goals_scored creativity expected_assists accuracy",
  RW: "goals_scored assists expected_goals expected_assists creativity accuracy",
  ST: "goals_scored goals_scored expected_goals expected_goals assists",
};
fields.LB = fields.RB;
fields.LW = fields.RW;
function measure(row, field) {
  const k = field.replace("-", "");
  if (k === "saveRate")
    return row.saves + row.goals_conceded > 0
      ? row.saves / (row.saves + row.goals_conceded)
      : null;
  if (row[k] == null || !row.minutes) return null;
  return (
    Number(row[k]) *
    (field.startsWith("-") ? -1 : 1) *
    (k === "accuracy" ? 1 : 90 / row.minutes)
  );
}
function percentile(row, k) {
  const v = measure(row, k);
  if (v === null) return null;
  const a = rows
    .filter(
      (x) =>
        x.source === row.source &&
        fields[x.pos] === fields[row.pos] &&
        x.minutes >= 90,
    )
    .map((x) => measure(x, k))
    .filter(Number.isFinite);
  if (a.length < 4) return null;
  return a.reduce((s, x) => s + (x < v ? 1 : x === v ? 0.5 : 0), 0) / a.length;
}
const recentXI = new Set([
  "David Raya",
  "Pau Cubarsí",
  "Rodri",
  "Achraf Hakimi",
  "Vitinha",
  "Kylian Mbappé",
  "Lamine Yamal",
  "Khvicha Kvaratskhelia",
  "Harry Kane",
  "Michael Olise",
  "Nuno Mendes",
  "Marquinhos",
  "Ousmane Dembélé",
]);
module.exports = (previous, profile) =>
  rows.map((x) => {
    const old = previous.find((p) => p.name === x.name);
    // Regress the small Draft role rankings toward a regular starter. World XI and UEFA selections supply an independent sustained-quality signal.
    let prior = x.prior ?? 81 + (old.rating - 81) * 0.84;
    if (x.name === "Trent Alexander-Arnold") prior = 87; // PL career chance creation review, strong prior with only 80 European minutes
    if (recentXI.has(x.name)) prior = Math.max(prior, 91);
    const values = fields[x.pos]
      .split(" ")
      .map((k) => percentile(x, k))
      .filter(Number.isFinite);
    const weight = values.length
      ? Math.min(1, x.minutes / 1200) * 0.43 * Math.min(1, values.length / 2)
      : 0;
    const form = values.length
      ? 67 + (30 * values.reduce((a, b) => a + b, 0)) / values.length
      : prior;
    const rating = Math.round(prior + weight * (form - prior));
    const confidence =
      weight >= 0.32 ? "high" : weight >= 0.08 ? "medium" : "limited";
    return profile(
      x.name,
      x.pos,
      x.nation,
      x.club,
      rating,
      old?.secondary || [],
      {
        version: 2,
        league: x.league,
        source: x.source,
        era: "2026/27",
        confidence,
        minutes: x.minutes,
        status: x.status || "unknown",
        prior: +prior.toFixed(2),
        weight: +weight.toFixed(3),
        form: values.length ? +form.toFixed(2) : null,
      },
    );
  });
