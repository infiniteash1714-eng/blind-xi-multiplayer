// Extract teams.csv, players.csv and match_players.csv from the pinned archive first.
const fs = require("node:fs"),
  path = require("node:path");
const dir = process.argv[2];
const source =
  "11footy 2026-11-10 · CC BY-NC 4.0 · https://github.com/fm-devlab/11footy-dataset";
const selected = new Set(
  "3 4 5 7 8 10 12 13 17 22 76 82 83 84 85 89 90 92 93 94 95 96 97 99 100 101 102 104 132 133 134 135 136 139 157 158 159 176 178 189 201 202 203 204 207 212 213 221 307 309 559 320 483 544 580 583 643 712 727 733 786 787 788 792 793 794 797 798 799 803 807 808 809 810 811 819 821 826 834 835 871 880 899 905 907 909 940 943 951".split(
    " ",
  ),
);
function rows(file) {
  return fs
    .readFileSync(path.join(dir, file + ".csv"), "utf8")
    .trimEnd()
    .split(/\r?\n/)
    .slice(1)
    .map((s) =>
      s
        .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
        .map((x) => x.replace(/^"|"$/g, "").replaceAll('""', '"')),
    );
}
const criteria = {},
  people = new Map();
for (const [id, name, label, type] of rows("teams"))
  if (selected.has(id)) {
    criteria[id] = {
      label,
      type,
      aliases: [...new Set([name, label])],
      source,
      status: "appearance",
      count: 0,
    };
  }
if (Object.keys(criteria).length !== selected.size)
  throw Error("Team registry changed");
for (const [id, name, , date] of rows("players"))
  if (name && name !== "n/a")
    people.set(id, { name, year: date.slice(0, 4), teams: new Set(), apps: 0 });
async function build() {
  const lines = require("node:readline").createInterface({
    input: fs.createReadStream(path.join(dir, "match_players.csv")),
    crlfDelay: Infinity,
  });
  for await (const row of lines) {
    const [, team, id, started, , , , , , on, , mins] = row.split(",");
    const p = people.get(id);
    if (
      p &&
      selected.has(team) &&
      (started === "1" || Number(mins) > 0 || Number(on) > 0)
    ) {
      p.teams.add(team);
      p.apps++;
    }
  }
  const aliases = {
    3814: "CR7",
    35226: "R9 Ronaldo Nazario",
    3936: "Leo Messi",
    3937: "Neymar Jr",
  };
  const players = [];
  for (const [id, p] of [...people].sort((a, b) => b[1].apps - a[1].apps)) {
    const teams = [...p.teams].sort();
    if (
      !teams.some((k) => criteria[k].type === "club") ||
      !/[a-z]/i.test(p.name.normalize("NFD"))
    )
      continue;
    for (const k of teams) criteria[k].count++;
    players.push([
      id,
      p.name,
      p.year,
      teams,
      ...(aliases[id] ? [aliases[id]] : []),
    ]);
  }
  fs.writeFileSync(
    "data/tictactoe.json",
    JSON.stringify(require("./careers")({ source, criteria, players })),
  );
}
build();
