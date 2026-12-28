// Public, static catalogue. Never keyed by a live room, lot or mystery card.
const fs = require("node:fs"),
  path = require("node:path"),
  { createHash } = require("node:crypto");
const { keys, credits } = require("../data/portrait-routes.json");
const entries = new Map(
  Object.values(require("../data/portrait-pack.json")).map((e) => [
    e.sha.slice(0, 24),
    e,
  ]),
);
const pack = path.join(__dirname, "../data/portrait-pack.bin");
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function install(app) {
  const script = "window.footballPhotos=" + JSON.stringify(keys);
  app.get("/portrait-keys.js", (_, res) => res.type("js").send(script));
  app.get("/face/:hash", (req, res) => {
    const e = entries.get(req.params.hash);
    if (!e) return res.sendStatus(404);
    const data = [];
    const stream = fs.createReadStream(pack, {
      start: e.offset,
      end: e.offset + e.length - 1,
    });
    stream.on("data", (chunk) => data.push(chunk));
    stream.once("error", () => res.sendStatus(404));
    stream.once("end", () => {
      const bytes = Buffer.concat(data);
      if (createHash("sha256").update(bytes).digest("hex") !== e.sha)
        return res.sendStatus(404);
      res
        .type("image/webp")
        .set("Cache-Control", "public,max-age=31536000,immutable")
        .send(bytes);
    });
  });
  app.get("/photo-credits", (_, res) => {
    const list = Object.values(credits)
      .sort(([a], [b]) => a.localeCompare(b))
      .map((row) => {
        const [name, author, license, link, source] = row.map(escape);
        return (
          '<li><a href="' +
          source +
          '">' +
          name +
          "</a> · " +
          author +
          ' · <a href="' +
          link +
          '">' +
          license +
          "</a></li>"
        );
      });
    res.send(
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Footy Rumble · Photo credits</title><style>body{background:#101e30;color:#fafaff;font:1rem/1.6 system-ui;max-width:54rem;margin:auto;padding:1rem;overflow-wrap:anywhere}a{color:#84f1cc}li{margin-block:1rem}</style><h1>Photo credits</h1><p>Wikimedia Commons · Thumbnails resized, displayed cropped and in some cases converted to WebP. Each retains the linked licence. Additional grid credits appear on the player card.</p><ul>' +
        list.join("") +
        "</ul></html>",
    );
  });
}
module.exports = install;
