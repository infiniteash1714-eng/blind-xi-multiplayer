// Supply a local worktree at feefca3 as argv[2]. Do not download at runtime.
const fs = require("node:fs"),
  dir = require("node:path").resolve(process.argv[2]);
const { key, poolsByEra } = require("../games/auctionData");
const { players } = require(dir + "/data/tictactoe.json"),
  index = require(dir + "/data/grid-photos/index.json"),
  images = require(dir + "/data/player-images.json");
const names = new Map();
for (const row of players) {
  const k = key(row[1]);
  if (!names.has(k)) names.set(k, []);
  names.get(k).push(row);
}
const result = {},
  chunks = [],
  offsets = {};
for (const { id } of Object.values(poolsByEra).flat()) {
  const matches =
    id === "ronaldo-nazario"
      ? players.filter((x) => x[0] === "35226")
      : names.get(id) || [];
  if (matches.length !== 1) continue;
  const i = matches[0][0],
    photo = images[i],
    pack = index[i];
  if (!photo) continue;
  const jpg = dir + "/public/portraits/" + i + ".jpg";
  let url = photo.url;
  if (fs.existsSync(jpg)) {
    url = "/portraits/" + i + ".jpg";
  } else if (pack && pack.qid === photo.qid) {
    const bytes = fs
      .readFileSync(dir + "/data/grid-photos/" + pack.part + ".bin")
      .subarray(pack.offset, pack.offset + pack.length);
    if (
      require("node:crypto")
        .createHash("sha256")
        .update(bytes)
        .digest("hex") !== pack.sha
    )
      throw Error(id);
    url = "/auction/" + i + ".webp";
    offsets[i] = [chunks.reduce((s, b) => s + b.length, 0), bytes.length];
    chunks.push(bytes);
  }
  result[id] = { ...photo, url, gridId: i };
}
fs.writeFileSync(
  "data/auctionPhotos.json",
  JSON.stringify(result, null, 2) + "\n",
);
fs.writeFileSync("data/auction.bin", Buffer.concat(chunks));
fs.writeFileSync("data/auctionIndex.json", JSON.stringify(offsets) + "\n");
