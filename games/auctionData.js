const fs = require("node:fs"),
  pools = require("../players");
const photos = require("../data/auctionPhotos.json");
const roles = "GK RB CB CB LB DM CM AM RW LW ST".split(" ");
const quick = "GK DEF MID ATT FLEX".split(" ");
const group = (pos) =>
  pos === "GK"
    ? "GK"
    : ["RB", "LB", "CB"].includes(pos)
      ? "DEF"
      : ["DM", "AM", "CM"].includes(pos)
        ? "MID"
        : "ATT";
const key = (s) =>
  s
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
const aliases = {
  "Ronaldo Nazário": ["R9", "Ronaldo Luís Nazário de Lima"],
  "Cristiano Ronaldo": ["CR7"],
  Pelé: ["Edson Arantes do Nascimento"],
  Xavi: ["Xavi Hernández"],
  "Alejandro Grimaldo": ["Álex Grimaldo"],
  "Dan Ballard": ["Daniel Ballard"],
};
function profile(name, pos, nation, club, rating, secondary, extra) {
  const id = key(name);
  if (
    !nation ||
    !roles.includes(pos) ||
    !club ||
    !(rating > 0 && rating <= 100) ||
    !secondary.every((x) => roles.includes(x))
  )
    throw Error(name);
  return {
    id,
    name,
    pos,
    secondary,
    nation,
    club,
    rating,
    aliases: aliases[name] || [],
    version: 1,
    photo: photos[id],
    ...extra,
  };
}
let pos;
const peak = [];
for (const row of fs
  .readFileSync(__dirname + "/../data/peaks.txt", "utf8")
  .trim()
  .split(/\r?\n/)) {
  if (row.startsWith("#")) {
    pos = row.slice(2);
    continue;
  }
  const [name, nation, club, period, rating, source = "F", other] =
    row.split("|");
  peak.push(
    profile(name, pos, nation, club, +rating, other?.split(" ") || [], {
      period,
      era: period.slice(0, 3) + "0s",
      source,
      confidence: source === "W" ? "high" : "medium",
    }),
  );
}
const extra = {
  GK: ["Thibaut Courtois"],
  RB: [
    "Achraf Hakimi",
    "Trent Alexander-Arnold",
    "Dani Carvajal",
    "Jules Koundé",
  ],
  LB: ["Nuno Mendes", "Alejandro Balde", "Milos Kerkez", "Joško Gvardiol"],
  CB: ["Alessandro Bastoni", "William Saliba", "Rúben Dias"],
  CM: ["Vitinha", "Pedri", "Federico Valverde"],
  AM: ["Jude Bellingham", "Cole Palmer"],
  DM: ["Rodri", "Joshua Kimmich"],
};
const metrics = {
  GK: "savePct cleanSheetPct saves",
  CB: "aerialWinPct interceptions blocks passCmpPct clearances",
  RB: "tacklesWon interceptions progressiveCarries keyPasses",
  DM: "recoveries interceptions passCmpPct progressivePasses",
  CM: "progressivePasses keyPasses recoveries passCmpPct",
  AM: "keyPasses xAG progressiveCarries goalsNonPen",
  RW: "goalsNonPen xAG takeOnsSucc progressiveCarries",
  ST: "goalsNonPen npxG shotsOnTarget xAG",
};
metrics.LB = metrics.RB;
metrics.LW = metrics.RW;
const current = [];
for (const role of new Set(roles)) {
  const list = pools[role];
  for (const d of [...list, ...(extra[role] || []).map((name) => ({ name }))]) {
    const name = d.name;
    const rows = pools.players.filter(
      (x) =>
        (x.name === name || aliases[name]?.includes(x.name)) &&
        (name !== "Vitinha" || x.club === "Paris S-G"),
    );
    const stat = rows.find((x) => x.source === "CSV"),
      nation = stat?.nation || rows.find((x) => x.nation)?.nation;
    if (!nation) continue;
    const evidence = metrics[role]
      .split(" ")
      .map((k) => stat?.percentiles[k])
      .filter(Number.isFinite);
    const rank = d.r
      ? list.filter((x) => x.r < d.r).length / (list.length - 1)
      : 0.6;
    const anchor = [
      "Thibaut Courtois",
      "Gianluigi Donnarumma",
      "Achraf Hakimi",
      "Nuno Mendes",
      "Virgil van Dijk",
      "Dani Carvajal",
      "Rúben Dias",
      "Rodri",
      "Pedri",
      "Vitinha",
      "Jude Bellingham",
      "Cole Palmer",
      "Lamine Yamal",
      "Ousmane Dembélé",
      "Vinícius Júnior",
      "Kylian Mbappé",
      "Erling Haaland",
    ].includes(name);
    const prior = Math.max(70 + 21 * rank, anchor ? 88 : 0);
    const weight =
      evidence.length >= 2 ? 0.35 * Math.min(1, stat.min / 600) : 0;
    const rating = Math.round(
      prior * (1 - weight) +
        weight *
          (68 +
            (0.29 * evidence.reduce((a, b) => a + b, 0)) /
              (evidence.length || 1)),
    );
    const secondary =
      {
        "Jules Koundé": ["CB"],
        "Joško Gvardiol": ["CB"],
        "Joshua Kimmich": ["RB"],
        "Jude Bellingham": ["CM"],
        "Kylian Mbappé": ["LW"],
        "Declan Rice": ["DM"],
        "Phil Foden": ["RW"],
      }[name] || [];
    current.push(
      profile(name, role, nation, d.club || stat.club, rating, secondary, {
        source: d.r ? "Draft" : "Supplement",
        confidence: d.r && weight ? "medium" : "limited",
        minutes: stat?.min,
        era: "2025/26",
      }),
    );
  }
}
const legacy = { Current: current, "All-Time": peak.slice(0, 132) };
const archiveV2 = {
  Current: require("./season")(current, profile),
  "All-Time": peak,
};
for (const pool of Object.values(archiveV2))
  for (const p of pool) {
    p.version = 2;
    const peers = pool.filter((x) => x.pos === p.pos);
    const q = peers.filter((x) => x.rating < p.rating).length / peers.length;
    p.tier =
      q >= 0.9 && p.rating >= 90
        ? "Generational"
        : q >= 0.76
          ? "Elite"
          : q >= 0.58
            ? "World-class"
            : q >= 0.35
              ? "Strong"
              : q >= 0.18
                ? "Rotation"
                : "Fallback";
  }
for (const pool of Object.values(archiveV2))
  if (new Set(pool.map((p) => p.id)).size !== pool.length)
    throw Error("Duplicate footballer");
const eligible = (p, s) =>
  [p.pos, ...p.secondary].some(
    (x) => x === s || group(x) === s || (s === "FLEX" && x !== "GK"),
  );
// Keep the original objects for rooms saved under the first two rulesets.
// Only the compact versioned artifact is needed at runtime.
const grades = require("../data/auctionRatingsV3.json");
const archiveV3 = {};
for (const [era, archived] of Object.entries(archiveV2)) {
  const rows = grades[era];
  if (Object.keys(rows).length !== archived.length)
    throw Error("Incomplete v3 auction registry");
  archiveV3[era] = archived.map((old) => {
    const [rating, confidence, tier, pos, secondary] = rows[old.id] || [];
    if (
      !Number.isInteger(rating) ||
      rating < (era === "Current" ? 67 : 77) ||
      rating > (era === "Current" ? 97 : 99) ||
      !["limited", "medium", "high"].includes(confidence) ||
      !roles.includes(pos) ||
      !Array.isArray(secondary) ||
      !secondary.every((s) => roles.includes(s) && s !== pos) ||
      !tier
    )
      throw Error("Invalid v3 auction profile: " + old.id);
    const { prior, weight, form, ...bio } = old;
    return {
      ...bio,
      pos,
      secondary,
      rating,
      confidence,
      tier,
      version: 3,
      source:
        era === "Current"
          ? "League history + " + old.source
          : "Peak evidence v3",
    };
  });
}
// V4 is append-only. IDs of new players use a stable source namespace because
// stripped names collide (for example the keeper Ederson and midfielder Éderson).
const portraits = require("../data/portrait-routes.json");
function newPhoto(ref) {
  if (!ref) return;
  const [kind, key] = ref.split(":");
  if (kind === "grid") {
    const url = require("./gridPhotos").thumbnail(key);
    if (url) return { ...require("../data/player-images.json")[key], url };
    return;
  }
  if (kind === "archive" && !portraits.keys.auction[key]) return photos[key];
  const url = (kind === "archive" ? portraits.keys.auction : portraits.keys.grid)[key];
  const [, author, license, link, source] = portraits.credits[url];
  return { url, author, license, link, source };
}
const poolsByEra = {};
for (const [era, pool] of Object.entries(archiveV3)) {
  const byId = new Map(pool.map((p) => [p.id, p]));
  const rows = require("../data/auctionRatingsV4.json")[era];
  if (pool.some((p) => !Object.hasOwn(rows, p.id)))
    throw Error("Incomplete v4 registry");
  poolsByEra[era] = Object.entries(rows).map(
    ([id, [rating, confidence, tier, pos, secondary, addition]]) => {
      let bio = byId.get(id);
      if (addition) {
        if (bio || era !== "Current" || !/^tm-[0-9]+$/.test(id))
          throw Error("Invalid addition");
        const [name, nation, club, league, ref] = addition;
        bio = {
          id,
          name,
          nation,
          club,
          league,
          aliases: [],
          era: "2026/27",
          photo: newPhoto(ref),
        };
      }
      if (
        !bio?.name ||
        !bio.nation ||
        !bio.club ||
        !roles.includes(pos) ||
        !secondary.every((s) => s !== pos && roles.includes(s)) ||
        !Number.isInteger(rating) ||
        rating < 1 ||
        rating > 99 ||
        !tier ||
        !["limited", "medium", "high"].includes(confidence)
      )
        throw Error("Invalid v4 profile " + id);
      return {
        ...bio,
        version: 4,
        rating,
        confidence,
        tier,
        pos,
        secondary,
        source:
          era === "Current" ? "Ability and performance v4" : "Peak evidence v4",
      };
    },
  );
}
module.exports = {
  poolsByEra,
  legacy,
  archiveV2,
  roles,
  quick,
  eligible,
  group,
  archiveV3,
  key,
};
