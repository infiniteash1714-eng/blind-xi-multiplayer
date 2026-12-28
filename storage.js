const fs = require("node:fs");
const path = require("node:path");
// Use a pre-existing volume marker to distinguish a mounted disk from an
// empty directory created by the runtime after a failed mount.
function jsonStore(dir, { requireVolume = false } = {}) {
  if (
    requireVolume &&
    (!path.isAbsolute(dir) ||
      !fs
        .statSync(path.join(dir, ".rumble-volume"), { throwIfNoEntry: false })
        ?.isFile())
  )
    throw Error("Room volume not mounted. Check DATA_DIR and .rumble-volume");
  function replace() {
    fs.renameSync(tmp, file);
    if (process.platform === "linux") {
      const fd = fs.openSync(dir, "r");
      try {
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
    }
  }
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
    // During rollback a valid future auction must never be treated as a
    // corrupt room. Fail before quarantine, temp promotion or any save.
    for (const r of Object.values(data)) {
      if (r?.options?.mode === "auction" &&
          Number.isInteger(r.game?.version) && r.game.version > 4)
        throw Error("Newer auction registry required. Keep this snapshot intact.");
    }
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
      replace();
      return data;
    },
    save(rooms) {
      const bytes = JSON.stringify(rooms);
      // A partial write must never replace the last committed snapshot.
      const fd = fs.openSync(
        tmp,
        fs.constants.O_WRONLY |
          fs.constants.O_CREAT |
          fs.constants.O_TRUNC |
          (fs.constants.O_NOFOLLOW || 0),
        0o600,
      );
      try {
        if (process.platform !== "win32") fs.fchmodSync(fd, 0o600);
        fs.writeFileSync(fd, bytes);
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      replace();
    },
  };
}
module.exports = { jsonStore };
