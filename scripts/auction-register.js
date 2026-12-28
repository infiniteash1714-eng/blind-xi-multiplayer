const fs = require("node:fs"),
  assert = require("node:assert/strict");
const {
  archiveV2: poolsByEra,
  roles,
  key,
  eligible,
} = require("../games/auctionData");
const registry = new Map(
  require("../data/tictactoe.json").players.map((p) => [p[0], p]),
);
const images = require("../data/player-images.json");
const season = require("../data/auctionSeason.json");
const baseline = [
  "era,id,name,aliases,position,secondary,club,nation,source,reference,minutes,prior,form,weight,confidence,old,proposed,delta,reason,flags,portrait,credit",
];
const coverage = {};
for (const [era, pool] of Object.entries(poolsByEra)) {
  const ids = new Set();
  for (const p of pool) {
    assert(!ids.has(p.id) && p.id === key(p.name));
    ids.add(p.id);
    assert(
      p.club &&
        p.nation &&
        p.confidence &&
        p.source &&
        p.rating >= 1 &&
        p.rating <= 100,
    );
    assert(
      eligible(p, p.pos) &&
        roles.includes(p.pos) &&
        p.secondary.every((s) => roles.includes(s) && s !== p.pos),
    );
    const stat =
      era === "Current" ? season.find((x) => x.name === p.name) : null;
    const a = p.photo,
      portrait = !a ? "monogram" : a.url.startsWith("/") ? "local" : "remote";
    const counts = (coverage[era + "/" + p.pos] ??= {
      local: 0,
      remote: 0,
      monogram: 0,
    });
    counts[portrait]++;
    if (a) {
      const row = registry.get(a.gridId);
      assert(
        row &&
          images[a.gridId]?.qid === a.qid &&
          a.author &&
          a.license &&
          a.source,
      );
      assert(
        key(row[1]) === p.id ||
          (p.id === "ronaldo-nazario" &&
            row[1] === "Ronaldo" &&
            row[2] === "1976"),
      );
    }
    const flags = [];
    if (p.confidence === "limited") flags.push("limited evidence");
    if (!stat) flags.push("editorial peak");
    else {
      assert(p.minutes >= 0 && p.club === stat.club);
      if (p.minutes < 270) flags.push("short sample");
      if (Math.abs(p.prior - p.rating) >= 5) flags.push("large form shift");
      if (p.pos === "CB") flags.push("possession context missing");
    }
    baseline.push(
      [
        era,
        p.id,
        p.name,
        p.aliases.join("|"),
        p.pos,
        p.secondary.join("|"),
        p.club,
        p.nation,
        p.source,
        stat?.url || stat?.external || p.period,
        p.minutes,
        p.prior,
        p.form,
        p.weight,
        p.confidence,
        p.rating,
        p.rating,
        0,
        stat ? "retain frozen role blend" : "retain recorded peak window",
        flags.join("|"),
        portrait,
        a?.source,
      ]
        .map((x) => '"' + String(x ?? "").replaceAll('"', '""') + '"')
        .join(","),
    );
  }
  for (const role of new Set(roles))
    assert(
      pool.filter((p) => p.pos === role).length >= 14 * (role === "CB" ? 2 : 1),
    );
}
for (const [file, data] of Object.entries({
  "audit/v13/register.csv": baseline.join("\n") + "\n",
  "audit/v13/portraits.json": JSON.stringify(coverage, null, 2) + "\n",
})) {
  if (process.argv.includes("--write")) fs.writeFileSync(file, data);
  else assert.equal(fs.readFileSync(file, "utf8"), data);
}
console.log("Profiles verified:", baseline.length - 1);
