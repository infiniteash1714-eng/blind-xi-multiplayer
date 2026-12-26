// Keep the compressed thumbnails on disk. Only public player IDs are accepted.
const fs = require("node:fs"),
  path = require("node:path"),
  { createHash } = require("node:crypto");
const folder = path.join(__dirname, "../data/grid-photos");
const media = require("../data/player-images.json");
const index = require("../data/grid-photos/index.json");
const hash = (data) => createHash("sha256").update(data).digest("hex");
const available = new Map();
for (const [id, entry] of Object.entries(index)) {
  const { part, offset, length, qid, urlHash } = entry;
  if (
    ![part, offset, length].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    !length ||
    length > 180000 ||
    media[id]?.qid !== qid ||
    hash(media[id].url) !== urlHash
  )
    continue;
  const file = path.join(folder, part + ".bin");
  if (
    (fs.statSync(file, { throwIfNoEntry: false })?.size || 0) >=
    offset + length
  )
    available.set(id, { ...entry, file });
}
function thumbnail(id) {
  const entry = available.get(id);
  return entry ? "/grid-photo/" + id + "/" + entry.sha.slice(0, 16) : undefined;
}
function send(req, res) {
  const { id, version } = req.params,
    e = available.get(id);
  if (!e || version !== e.sha.slice(0, 16)) return res.sendStatus(404);
  const stream = fs.createReadStream(e.file, {
    start: e.offset,
    end: e.offset + e.length - 1,
  });
  const chunks = [];
  stream.on("data", (chunk) => chunks.push(chunk));
  stream.on("error", () => res.sendStatus(404));
  stream.on("end", () => {
    const bytes = Buffer.concat(chunks);
    if (hash(bytes) !== e.sha) return res.sendStatus(404);
    res
      .type("image/webp")
      .set("Cache-Control", "public,max-age=31536000,immutable")
      .send(bytes);
  });
}
module.exports = { thumbnail, send };
