// Retain the exact Commons thumbnails for the manually reviewed career list.
const fs = require("node:fs"),
  photos = require("../data/player-images.json");
async function cache() {
  fs.mkdirSync("public/portraits", { recursive: true });
  for (const id of Object.keys(require("../data/careers.json"))) {
    const file = "public/portraits/" + id + ".jpg";
    if (
      !photos[id] ||
      (fs.existsSync(file) && !process.argv.includes("--refresh"))
    )
      continue;
    if (
      !/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\//.test(
        photos[id].url,
      )
    )
      throw Error("Unexpected host");
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r, 1100 * 3 ** i));
      try {
        const r = await fetch(photos[id].url, {
          redirect: "error",
          signal: AbortSignal.timeout(20000),
          headers: {
            "User-Agent":
              "FootyRumble/2.0 (https://github.com/infiniteash1714-eng/blind-xi-multiplayer)",
          },
        });
        if (!r.ok || r.headers.get("content-type") !== "image/jpeg")
          throw Error("JPEG unavailable " + r.status);
        const bytes = Buffer.from(await r.arrayBuffer());
        if (
          bytes.length > 180000 ||
          bytes.readUInt16BE(0) !== 65496 ||
          bytes.readUInt16BE(bytes.length - 2) !== 65497
        )
          throw Error("Invalid JPEG");
        fs.writeFileSync(file, bytes);
        console.log(id, bytes.length);
        break;
      } catch (e) {
        console.warn(id, e.message);
        if (i === 2) process.exitCode = 1;
      }
    }
  }
}
cache();
