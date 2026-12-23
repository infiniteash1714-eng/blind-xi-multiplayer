// Offline-only Wikimedia lookup. Keep the cache outside public/ and version control.
const fs = require("node:fs"),
  crypto = require("node:crypto");
const dir = process.env.IMAGE_CACHE || ".image-cache";
fs.mkdirSync(dir, { recursive: true });
const data = require("../data/tictactoe.json");
const manual = fs.existsSync("data/careers.json")
  ? require("../data/careers.json")
  : {};
const players = data.players
  .slice()
  .sort((a, b) => Number(b[3].length > 1) - Number(a[3].length > 1));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let next = 0;
async function lookup(host, args) {
  const url =
    "https://" +
    host +
    "/w/api.php?" +
    new URLSearchParams({ action: "query", format: "json", ...args });
  const file =
    dir + "/" + crypto.createHash("sha256").update(url).digest("hex");
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file));
  if (process.env.CACHED_ONLY) return {};
  for (let i = 0; i < 3; i++) {
    await sleep(Math.max(0, next - Date.now()));
    next = Date.now() + 1100;
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "FootyRumble/2.0 (https://github.com/infiniteash1714-eng/blind-xi-multiplayer)",
        },
        signal: AbortSignal.timeout(30000),
      });
      if (res.status === 429 || res.status === 503)
        next =
          Date.now() +
          Math.max(10000, 1000 * Number(res.headers.get("retry-after") || 0));
      const json = await res.json();
      if (!json.query || json.error)
        throw Error(json.error?.code || res.status);
      fs.writeFileSync(file + ".tmp", JSON.stringify(json.query));
      fs.renameSync(file + ".tmp", file);
      return json.query;
    } catch (e) {
      fs.appendFileSync(dir + "/errors.log", file + " " + e.message + "\n");
      next = Math.max(next, Date.now() + 2000 * 2 ** i);
    }
  }
  return {};
}
function clean(s) {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}
const counts = new Map();
for (const [, name, y] of players)
  counts.set(clean(name) + y, (counts.get(clean(name) + y) || 0) + 1);
async function discover() {
  const hits = {},
    fail = {};
  // Preserve the previous lookup on transient failures, never infer identity from name alone.
  const prior = fs.existsSync(dir + "/hits.json")
    ? JSON.parse(fs.readFileSync(dir + "/hits.json"))
    : {};
  for (let i = 0; i < players.length; i += 50) {
    const batch = players.slice(i, i + 50);
    const q = await lookup("en.wikipedia.org", {
      prop: "pageimages|pageprops|description",
      piprop: "name",
      pilimit: 50,
      ppprop: "wikibase_item",
      redirects: 1,
      titles: batch.map(([id, n]) => manual[id]?.title || n).join("|"),
    });
    for (const [id, name, y] of batch) {
      const title = manual[id]?.title || name;
      const page = Object.values(q.pages || {}).find(
        (p) => clean(p.title) === clean(title),
      );
      if (!q.pages && prior[id]) {
        hits[id] = prior[id];
        fail[id] = "retry";
        continue;
      }
      if (!page?.pageimage) {
        fail[id] = q.pages ? "no image" : "unavailable";
        continue;
      }
      const qid = page.pageprops?.wikibase_item;
      if (
        !/^Q\d+$/.test(qid) ||
        !(
          manual[id]?.qid === qid ||
          (y &&
            counts.get(clean(name) + y) === 1 &&
            /footballer|soccer player/i.test(page.description) &&
            page.description.includes(y) &&
            name.includes(" "))
        )
      ) {
        fail[id] = "ambiguous";
        continue;
      }
      hits[id] = { qid, file: page.pageimage };
    }
    if (!process.env.CACHED_ONLY) console.log(i, Object.keys(hits).length);
  }
  fs.writeFileSync(dir + "/hits.json", JSON.stringify(hits));
  fs.writeFileSync(dir + "/failed.json", JSON.stringify(fail));
}

const plain = (s) =>
  (s || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
async function photos() {
  const hits = JSON.parse(fs.readFileSync(dir + "/hits.json"));
  for (const [id, m] of Object.entries(manual))
    if (m.file) hits[id] = { file: m.file, qid: m.qid };
  const key = (f) =>
    dir + "/checked-" + crypto.createHash("sha256").update(f).digest("hex");
  const files = [
    ...new Set(
      players
        .flatMap(([id]) => [hits[id]?.file, ...(manual[id]?.alternates || [])])
        .filter(Boolean),
    ),
  ].filter((f) => !fs.existsSync(key(f)));
  function cache(q) {
    for (const page of Object.values(q.pages || {})) {
      const f = page.title.slice(5).replaceAll(" ", "_");
      const a = page.imageinfo?.[0],
        m = a?.extmetadata;
      const author = plain(m?.Attribution?.value || m?.Artist?.value);
      const license = m?.LicenseShortName?.value;
      const link = m?.LicenseUrl?.value
        ?.replace(/^http:/, "https:")
        .replace(/[0-9]$/, "$&/");
      const url = a?.thumburl?.split("?")[0];
      const valid =
        /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(
          a?.descriptionurl,
        ) &&
        author &&
        author.length < 300 &&
        !/unknown|anonymous/i.test(author) &&
        !m?.Restrictions?.value &&
        /^(CC (BY(-SA)? [1-4]\.\d)|CC0)$/.test(license) &&
        /^https:\/\/creativecommons\.org\/(licenses\/by(-sa)?|publicdomain\/zero)\/[1-4]\.\d\//.test(
          link,
        ) &&
        /^https:\/\/(upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/thumb\//.test(
          url,
        ) &&
        a.mime === "image/jpeg" &&
        a.thumbwidth <= 300 &&
        a.thumbheight <= 600 &&
        a.width >= 150;
      fs.writeFileSync(
        key(f),
        JSON.stringify(
          valid
            ? { author, license, link, url, source: a.descriptionurl }
            : null,
        ),
      );
    }
  }
  for (const name of fs
    .readdirSync(dir)
    .filter((x) => /^[a-f0-9]{64}$/.test(x))) {
    const q = JSON.parse(fs.readFileSync(dir + "/" + name));
    if (Object.values(q.pages || {}).some((x) => x.imageinfo)) cache(q);
  }
  const pending = files.filter((f) => !fs.existsSync(key(f)));
  for (let i = 0; i < pending.length; i += 40) {
    const batch = pending.slice(i, i + 40);
    const q = await lookup("commons.wikimedia.org", {
      prop: "imageinfo",
      iiprop: "url|extmetadata|mime|size",
      iiurlwidth: 250,
      iiextmetadatafilter:
        "Artist|LicenseShortName|LicenseUrl|Attribution|Restrictions",
      titles: batch.map((f) => "File:" + f).join("|"),
    });
    cache(q);
    console.log(i, batch.length, Object.keys(q.pages || {}).length);
  }
  const out = {},
    seen = new Set();
  for (const [id] of players) {
    const h = hits[id];
    if (!h || seen.has(h.qid)) continue;
    const meta = [h.file, ...(manual[id]?.alternates || [])]
      .map((f) => fs.existsSync(key(f)) && JSON.parse(fs.readFileSync(key(f))))
      .find(Boolean);
    if (meta) {
      out[id] = { qid: h.qid, ...meta };
      seen.add(h.qid);
    }
  }
  console.log("verified", Object.keys(out).length);
  const target = "data/player-images.json";
  const existing = fs.existsSync(target)
    ? JSON.parse(fs.readFileSync(target))
    : {};
  const removed = Object.keys(existing).filter((k) => !out[k]);
  if (removed.length && !process.argv.includes("--accept-removals")) {
    fs.writeFileSync(dir + "/removed.json", JSON.stringify(removed));
    throw Error("Review removed.json before re-running with --accept-removals");
  }
  if (JSON.stringify(existing) !== JSON.stringify(out)) {
    fs.writeFileSync(target + ".tmp", JSON.stringify(out));
    fs.renameSync(target + ".tmp", target);
  }
}
async function main() {
  if (process.argv.includes("--discover")) await discover();
  if (process.argv.includes("--photos")) await photos();
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
