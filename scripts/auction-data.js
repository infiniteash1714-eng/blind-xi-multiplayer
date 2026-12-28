const assert = require("node:assert/strict");
const {
  archiveV2: poolsByEra,
  roles,
  legacy,
  key,
} = require("../games/auctionData");
const fs = require("node:fs");
const rows = require("../data/auctionSeason.json");
const previous = new Map(legacy.Current.map((x) => [x.id, x]));
const register = [];
const pack = fs.readFileSync(__dirname + "/../data/auction.bin"),
  index = require("../data/auctionIndex.json");
for (const [era, pool] of Object.entries(poolsByEra)) {
  const ids = new Map(),
    external = new Set();
  for (const role of roles)
    assert(
      pool.filter((x) => x.pos === role).length >= 14 * (role === "CB" ? 2 : 1),
    );
  for (const p of pool) {
    for (const name of [p.name, ...p.aliases]) {
      const id = key(name);
      assert(!ids.has(id) || ids.get(id) === p.id, name);
      ids.set(id, p.id);
    }
    assert(
      p.version === 2 &&
        p.rating >= 1 &&
        p.rating <= 100 &&
        p.tier &&
        p.club &&
        p.nation,
    );
    const prev = era === "Current" ? previous.get(p.id) : null;
    const flags = [];
    if (era === "Current") {
      const row = rows.find((r) => r.name === p.name);
      assert(
        row &&
          row.minutes >= 0 &&
          row.league &&
          row.club === p.club &&
          ["FPL16", "UCL"].includes(row.source),
      );
      const source = row.external || row.url;
      assert(source && !external.has(source));
      external.add(source);
      if (p.minutes < 270) flags.push("short sample");
      if (p.status !== "a" && p.status !== "unknown")
        flags.push("availability " + p.status);
      if (prev && prev.club !== p.club) flags.push("club label changed");
      if (prev && Math.abs(prev.rating - p.rating) >= 5)
        flags.push("rating shift");
      if (p.minutes === 0) flags.push("registration only");
    } else assert(p.period && p.era && p.source);
    if (p.rating >= 96 || p.rating < 76) flags.push("tail");
    if (p.photo) {
      const a = p.photo;
      assert(a.author && a.license && a.qid && a.source.startsWith("https://"));
      if (a.url.startsWith("/auction/")) {
        const [offset, size] = index[a.gridId];
        assert(
          offset + size <= pack.length &&
            pack.toString("ascii", offset + 8, offset + 12) === "WEBP",
        );
      } else if (a.url.startsWith("/")) assert(fs.existsSync("public" + a.url));
    }
    register.push([
      era,
      p.pos,
      p.name,
      p.nation,
      p.club,
      p.league || p.period,
      p.source,
      p.minutes,
      p.rating,
      p.tier,
      p.confidence,
      p.prior,
      p.form,
      p.weight,
      prev?.confidence,
      prev?.club,
      p.photo?.qid,
      flags.join(" / "),
    ]);
  }
  console.log(era, pool.length, pool.filter((p) => p.photo).length, "photos");
}
for (const p of legacy.Current)
  if (!poolsByEra.Current.some((x) => x.id === p.id))
    register.push([
      "Excluded",
      p.pos,
      p.name,
      p.nation,
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      p.confidence,
      p.club,
      "",
      "No verified match in snapshot",
    ]);
assert.equal(register.filter((r) => r[14] === "limited").length, 53);
register.sort(
  (a, b) =>
    a[0].localeCompare(b[0]) ||
    roles.indexOf(a[1]) - roles.indexOf(b[1]) ||
    b[8] - a[8],
);
const csv =
  [
    "Pool,Position,Name,Nation,Club,League or peak,Source,Minutes,Rating,Tier,Confidence,Prior,Form,Weight,Old confidence,Old club,Photo identity,Review flags",
    ...register.map((row) =>
      row
        .map((x) => '"' + String(x ?? "").replaceAll('"', '""') + '"')
        .join(","),
    ),
  ].join("\n") + "\n";
if (process.argv.includes("--write"))
  fs.writeFileSync("audit/auction-ratings.csv", csv);
else assert.equal(csv, fs.readFileSync("audit/auction-ratings.csv", "utf8"));
