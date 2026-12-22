const fs = require("node:fs"),
  path = require("node:path");
const { keys, normalize, applicable } = require("../metrics");
const draft = require("../draft");
process.chdir(path.join(__dirname, ".."));
const file =
  process.argv[2] ||
  [
    "data/raw_stats.csv",
    "data/players_data-2025_2026.csv",
    "data/players_data_light-2025_2026.csv",
  ].find((f) => fs.existsSync(f));
if (!file) throw Error("Extract the full or light CSV to data/ first");
const headers =
  "Gls Ast G+A G-PK xG npxG xAG Sh SoT SoT% Dist Cmp Att Cmp% PrgP KP PPA TB Crs xA SCA GCA Touches Att_Pen Att_stats_possession Succ Succ% Carries PrgC PrgR Mis Dis Tkl TklW Blocks_stats_defense Int Tkl+Int Clr errorsLeadingToGoal Won Won% Recov GA Saves Save% CS CS% PKatt_stats_keeper PKsv PSxG CrdY CrdR Fls Fld_stats_misc Off_stats_misc PKwon PKcon".split(
    " ",
  );
if (headers.length !== keys.length) throw Error("Column mapping mismatch");
const num = (s) => (s?.trim() && Number.isFinite(+s) ? +s : null);
// Quoted delimiters, escaped quotes and embedded line breaks.
function parse(s) {
  let rows = [],
    row = [],
    v = "",
    quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"') {
      if (quoted && s[i + 1] === '"') {
        v += c;
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n")) {
      row.push(v);
      v = "";
      if (c === "\n") {
        if (row.length > 1) rows.push(row);
        row = [];
      }
    } else if (c !== "\r") v += c;
  }
  if (quoted) throw Error("Unclosed CSV field");
  return rows;
}
const [cols, ...rows] = parse(fs.readFileSync(file, "utf8").trim() + "\n");
for (const c of [
  "Player",
  "Comp",
  "Squad",
  "Pos",
  "Min",
  "Nation",
  "Age",
  "Gls",
  "xG",
  "PrgP",
  "Saves",
])
  if (!cols.includes(c)) throw Error("Missing " + c);
const players = [];
function add(p) {
  p.normalizedName = normalize(p.name);
  p.id = [p.source, p.normalizedName, p.born, p.club, p.league].join("|");
  p.nineties = p.min == null ? null : +(p.min / 90).toFixed(3);
  for (const k of keys) p[k] ??= null;
  for (const k of ["goals", "xG"])
    p[k + "Per90"] =
      p.min && p[k] != null ? +((p[k] * 90) / p.min).toFixed(3) : null;
  players.push(p);
}
for (const row of rows) {
  if (row.length !== cols.length) throw Error("Malformed row " + row[0]);
  const r = Object.fromEntries(
    cols.map((c, i) => [c.replace("Att Pen", "Att_Pen"), row[i].trim()]),
  );
  const p = {
    source: "CSV",
    name: r.Player,
    nation: r.Nation.split(" ").pop(),
    club: r.Squad,
    league: r.Comp.replace(/^[a-z]+ /, ""),
    pos: r.Pos,
    primaryRole: r.Pos.split(",")[0],
    age: num(r.Age),
    born: num(r.Born),
    mp: num(r.MP),
    starts: num(r.Starts),
    min: num(r.Min),
  };
  keys.forEach((k, i) => (p[k] = num(r[headers[i]])));
  for (const key of keys)
    if (p[key] < 0 || (key.endsWith("Pct") && p[key] > 100)) p[key] = null;
  add(p);
}
const csv = players.slice();
const aliases = {
  M: "mp",
  MIN: "min",
  G: "goals",
  A: "assists",
  SH: "shots",
  SOT: "shotsOnTarget",
  TCH: "touches",
  "TCH-BOX": "touchesInBox",
  TKL: "tackles",
  "TKL-W": "tacklesWon",
  INT: "interceptions",
  CLR: "clearances",
  GC: "goalsAgainst",
  SV: "saves",
  CS: "cleanSheets",
  "SV-PK": "pkSaved",
  YC: "yellowCards",
  FOUL: "foulsCommitted",
};
for (const [role, list] of Object.entries(draft))
  for (const d of list) {
    const matches = csv.filter(
      (p) => p.normalizedName === normalize(d.name) && p.league === d.league,
    );
    const bio = matches.length === 1 ? matches[0] : null;
    const pos =
      role === "GK"
        ? "GK"
        : role.endsWith("B")
          ? "DF"
          : role.endsWith("M")
            ? "MF"
            : "FW";
    const p = {
      source: "Draft",
      name: d.name,
      club: d.club,
      league: d.league,
      role,
      pos,
      primaryRole: pos,
      nation: bio?.nation || null,
      age: bio?.age || null,
      born: bio?.born || null,
      starts: null,
    };
    for (const [a, b] of Object.entries(aliases)) p[b] = d[a] ?? null;
    if (d.G != null && d.A != null) p.ga = d.G + d.A;
    if (d.PK != null && d.G != null) p.goalsNonPen = d.G - d.PK;
    if (d.TKL != null && d.INT != null) p.tacklesPlusInt = d.TKL + d.INT;
    if (d.SH && d.SOT != null) p.sotPct = +((100 * d.SOT) / d.SH).toFixed(1);
    add(p);
  }
const buckets = new Map();
for (const p of players) {
  p.percentiles = {};
  if (p.min < 270) continue;
  for (const k of applicable(p))
    if (p[k] != null) {
      const id = [p.source, p.league, k].join("|");
      if (!buckets.has(id)) buckets.set(id, []);
      buckets.get(id).push(p);
    }
}
for (const [id, list] of buckets) {
  const k = id.split("|").pop();
  list.sort((a, b) => a[k] - b[k]);
  for (let i = 0, j; i < list.length; i = j) {
    j = i + 1;
    while (j < list.length && list[j][k] === list[i][k]) j++;
    for (let t = i; t < j; t++)
      list[t].percentiles[k] = Math.round((50 * (i + j)) / list.length);
  }
}
if (
  ["Premier League", "Serie A", "La Liga", "Ligue 1", "Bundesliga"].some(
    (league) => !csv.some((p) => p.league === league && p.min >= 270),
  ) ||
  new Set(csv.map((p) => p.league)).size !== 5 ||
  new Set(players.map((p) => p.id)).size !== players.length
)
  throw Error("Check leagues and duplicate identifiers");
const fields = Object.keys(players[0]).concat("role");
const output = {
  fields,
  rows: players.map((p) =>
    fields.map((k) =>
      k === "percentiles" ? keys.map((m) => p.percentiles[m] ?? null) : p[k],
    ),
  ),
};
fs.writeFileSync("data/players.tmp", JSON.stringify(output));
fs.renameSync("data/players.tmp", "data/players.json");
console.log(
  csv.length,
  "CSV +",
  players.length - csv.length,
  "draft =",
  players.length,
  "profiles",
);
