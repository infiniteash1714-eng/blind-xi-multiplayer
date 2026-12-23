const original = require("./draft");
const { keys, applicable, normalize, groups } = require("./metrics");
const { fields, rows } = JSON.parse(
  require("fs").readFileSync(__dirname + "/data/players.json", "utf8"),
);
const players = rows.map((row) => {
  const p = Object.fromEntries(fields.map((k, i) => [k, row[i]]));
  p.percentiles = Object.fromEntries(
    keys.map((k, i) => [k, p.percentiles[i]]).filter(([, v]) => v != null),
  );
  return p;
});
const pools = require("./sim/pool").expand(original, players);
function getEligiblePlayers({ league, min = 270, source, primaryRole } = {}) {
  return players.filter(
    (p) =>
      p.min >= min &&
      (!league || league === "All" || p.league === league) &&
      (!source || source === p.source) &&
      (!primaryRole || primaryRole === p.primaryRole),
  );
}
function getAvailableStatKeys(a, b) {
  return a.source === b.source &&
    (a.primaryRole === "GK") === (b.primaryRole === "GK")
    ? applicable(a).filter(
        (k) => Number.isFinite(a[k]) && Number.isFinite(b[k]),
      )
    : [];
}
function getTopStandoutStat(p) {
  return Object.keys(p.percentiles)
    .filter(
      (k) =>
        !groups.misc.includes(k) &&
        ![
          "miscontrols",
          "dispossessed",
          "goalsAgainst",
          "errorsLeadingToGoal",
        ].includes(k),
    )
    .sort((a, b) => p.percentiles[b] - p.percentiles[a])
    .slice(0, 3)
    .map((k) => ({ key: k, value: p[k], percentile: p.percentiles[k] }));
}
for (const [k, value] of Object.entries({
  players,
  getEligiblePlayers,
  getAvailableStatKeys,
  getTopStandoutStat,
  normalize,
  groups,
}))
  Object.defineProperty(pools, k, { value });
module.exports = pools;
