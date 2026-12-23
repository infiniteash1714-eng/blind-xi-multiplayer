const fs = require("node:fs");
const path = require("node:path");
function jsonStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "rooms.json"),
    tmp = file + ".tmp";
  function read(name) {
    const contents = fs.readFileSync(name, "utf8");
    let data;
    try {
      data = JSON.parse(contents);
    } catch {
      // Parse errors can include fragments of bearer credentials.
      throw Error(
        "Unreadable room snapshot. Restore a verified backup before starting.",
      );
    }
    if (
      !data ||
      Array.isArray(data) ||
      typeof data !== "object" ||
      Object.entries(data).some(
        ([code, r]) =>
          r?.code !== code ||
          (r.cup != null &&
            (r.status !== "finished" || !require("./sim/cup").valid(r.cup))) ||
          !Array.isArray(r.players) ||
          !r.players.length ||
          !r.players.some((p) => p.id === r.hostId) ||
          !r.players.every(
            (p) => typeof p.secret === "string" && p.secret.length,
          ) ||
          !["lobby", "draft", "playing", "finished"].includes(r.status) ||
          (r.status === "playing" && !r.game?.board) ||
          (r.status === "draft" && !r.rounds?.[r.index]),
      )
    )
      throw Error("Invalid room snapshot");
    return data;
  }
  return {
    load() {
      if (fs.existsSync(file)) return read(file);
      if (!fs.existsSync(tmp)) return {};
      const data = read(tmp);
      fs.renameSync(tmp, file);
      return data;
    },
    save(rooms) {
      fs.writeFileSync(tmp, JSON.stringify(rooms), { mode: 0o600 });
      fs.renameSync(tmp, file);
    },
  };
}
module.exports = { jsonStore };
