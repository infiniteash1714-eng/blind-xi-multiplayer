// Development only. Source thumbnails are cached by URL. No downloads in the game.
const fs = require("node:fs"),
  crypto = require("node:crypto");
const sharp = require("sharp");
const { players } = require("../data/tictactoe.json"),
  photos = require("../data/player-images.json");
const hash = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const dir = ".image-cache/grid";
fs.mkdirSync(dir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let next = 0;
async function get(id) {
  const p = photos[id],
    url = p.url;
  if (
    !/^Q[0-9]+$/.test(p.qid) ||
    !/^https:\/\/creativecommons\.org\//.test(p.link) ||
    !/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(p.source)
  )
    throw Error("invalid source");
  if (
    !/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\//.test(
      url,
    ) ||
    !p.author ||
    !p.license ||
    !p.qid
  )
    throw Error("metadata");
  const file = dir + "/" + hash(url) + ".jpg",
    local = "public/portraits/" + id + ".jpg";
  let bytes;
  if (fs.existsSync(local)) bytes = fs.readFileSync(local);
  else if (fs.existsSync(file)) bytes = fs.readFileSync(file);
  else {
    if (process.env.CACHED_ONLY) throw Error("uncached");
    const at = Math.max(next, Date.now());
    next = at + 450;
    await sleep(at - Date.now());
    const res = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(18000),
      headers: {
        "User-Agent":
          "FootyRumble/3.0 (https://github.com/infiniteash1714-eng/blind-xi-multiplayer)",
      },
    });
    if (res.status === 429 || res.status === 503)
      next =
        Date.now() +
        Math.max(30000, 1000 * Number(res.headers.get("retry-after") || 0));
    if (!res.ok || res.headers.get("content-type") !== "image/jpeg")
      throw Error("HTTP " + res.status);
    bytes = Buffer.from(await res.arrayBuffer());
  }
  if (bytes.length > 180000) throw Error("size");
  const source = sharp(bytes, { limitInputPixels: 300000, failOn: "warning" });
  const meta = await source.metadata();
  if (meta.format !== "jpeg" || meta.width > 300 || meta.height > 600)
    throw Error("dimensions");
  const small = await source
    .rotate()
    .resize({ width: 128, withoutEnlargement: true })
    .webp({ quality: 76 })
    .toBuffer();
  if (!fs.existsSync(file)) fs.writeFileSync(file, bytes);
  return { id, sha: hash(bytes), file, small };
}
function pack(records) {
  const dest = "data/grid-photos";
  fs.mkdirSync(dest, { recursive: true });
  const index = {},
    unique = new Set();
  let chunks = [],
    offset = 0,
    num = 0;
  function flush() {
    if (!offset) return;
    fs.writeFileSync(dest + "/" + num + ".bin", Buffer.concat(chunks));
    chunks = [];
    offset = 0;
    num++;
  }
  for (const { id, small, sha } of records.sort(
    (a, b) => Number(a.id) - Number(b.id),
  )) {
    if (fs.existsSync("public/portraits/" + id + ".jpg")) continue;
    if (offset + small.length > 580000) flush();
    const digest = hash(small);
    if (unique.has(digest)) throw Error("Duplicate thumbnail " + id);
    unique.add(digest);
    index[id] = {
      part: num,
      offset,
      length: small.length,
      sha: digest,
      sourceSha: sha,
      qid: photos[id].qid,
      urlHash: hash(photos[id].url),
    };
    chunks.push(small);
    offset += small.length;
  }
  flush();
  fs.writeFileSync(dest + "/index.json", JSON.stringify(index));
  console.log(Object.keys(index).length, "thumbnails across", num, "parts");
}

async function run() {
  const sample = require("./grid-photo-sample");
  const ids = [
    ...new Set([
      ...sample.ids,
      ...players
        .filter((p) => p[3].length > 1)
        .slice(0, 1250)
        .map((p) => p[0]),
      ...Object.keys(require("../data/careers.json")),
    ]),
  ];
  const jobs = ids.filter((id) => photos[id]),
    seen = new Map(),
    ok = [],
    failed = {};
  let i = 0;
  async function worker() {
    while (i < jobs.length) {
      const id = jobs[i++];
      try {
        const r = await get(id);
        if (seen.has(r.sha)) throw Error("duplicate " + seen.get(r.sha));
        seen.set(r.sha, id);
        ok.push(r);
      } catch (e) {
        failed[id] = e.message;
      }
      if ((ok.length + Object.keys(failed).length) % 50 === 0)
        console.log(i, ok.length, Object.keys(failed).length);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log("done", ok.length, failed);
  for (const name of ["top", "random"]) {
    const ids = sample[name];
    console.log(
      name,
      ids.length,
      ids.filter((id) => photos[id]).length,
      ids.filter((id) => ok.some((x) => x.id === id)).length,
    );
  }
  if (process.argv.includes("--pack")) {
    if (Object.keys(failed).length)
      throw Error("Review failed downloads before replacing the local cache");
    pack(ok);
  }
  fs.writeFileSync(
    dir + "/results.json",
    JSON.stringify({ verified: ok.map((x) => x.id), failed }),
  );
}
run();
