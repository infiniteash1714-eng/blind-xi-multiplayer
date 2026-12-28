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
    if (!data || typeof data !== "object" || Array.isArray(data))
      throw Error("Invalid room snapshot");
    const rejected = Object.create(null);
    for (const [code, r] of Object.entries(data)) {
      try {
        if (
          !/^[A-Z0-9]{6}$/.test(code) ||
          r?.code !== code ||
          !Array.isArray(r.players) ||
          !r.players.length ||
          !r.players.some((p) => p.id === r.hostId) ||
          !r.players.every(
            (p) => typeof p.secret === "string" && p.secret.length,
          ) ||
          !["lobby", "draft", "playing", "finished"].includes(r.status) ||
          (r.options?.mode === "ttt" &&
            !require("./games/ticTacToe").validSnapshot(r)) ||
          (r.status === "playing" && !r.game?.board) ||
          (r.status === "draft" && !r.rounds?.[r.index])
        )
          throw Error("Invalid room");
        require("./recovery")(r);
      } catch {
        rejected[code] = r;
        delete data[code];
      }
    }
    if (Object.keys(rejected).length) {
      fs.writeFileSync(
        file + ".rejected-" + require("node:crypto").randomUUID(),
        JSON.stringify(rejected),
        { mode: 0o600, flag: "wx" },
      );
      console.error("Isolated invalid rooms:", Object.keys(rejected).length);
    }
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
