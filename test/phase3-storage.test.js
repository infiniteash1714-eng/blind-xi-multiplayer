const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { fork } = require("node:child_process"),
  { once } = require("node:events"),
  { io } = require("socket.io-client"),
  { jsonStore } = require("../storage");
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rumble-storage-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test("strict mount refuses an empty directory and accepts a provisioned volume", (t) => {
  const dir = temp(t);
  assert.throws(() => jsonStore(dir, { requireVolume: true }), /not mounted/);
  fs.writeFileSync(path.join(dir, ".rumble-volume"), "");
  assert.deepEqual(jsonStore(dir, { requireVolume: true }).load(), {});
});
test("failed sync preserves previous state, main wins over interrupted tmp", (t) => {
  const dir = temp(t),
    store = jsonStore(dir),
    file = path.join(dir, "rooms.json");
  store.save({});
  fs.writeFileSync(file + ".tmp", "{");
  assert.deepEqual(store.load(), {});
  const sync = t.mock.method(fs, "fsyncSync", () => {
    throw Error("disk error");
  });
  assert.throws(() => store.save({ pending: true }), /disk error/);
  sync.mock.restore();
  assert.equal(fs.readFileSync(file, "utf8"), "{}");
  assert.deepEqual(store.load(), {});
  store.save({});
  if (process.platform !== "win32")
    assert.equal(fs.statSync(file).mode & 0o777, 0o600);
});
test(
  "acknowledged room survives SIGKILL and SIGTERM, failed save makes health red",
  { timeout: 30000 },
  async (t) => {
    const dir = temp(t);
    async function start() {
      const child = fork(require.resolve("../server"), [], {
        silent: true,
        env: { ...process.env, PORT: 0, DATA_DIR: dir },
      });
      t.after(() => {
        if (child.exitCode === null && !child.signalCode) child.kill();
      });
      const [message] = await once(child.stdout, "data");
      const url = "http://127.0.0.1:" + String(message).match(/\d+/)[0];
      const client = io(url, { reconnection: false });
      t.after(() => client.close());
      await once(client, "connect");
      return {
        send: (event, data) => client.timeout(3000).emitWithAck(event, data),
        stop: async (signal) => {
          const exit = once(child, "exit");
          child.kill(signal);
          await exit;
        },
        url,
      };
    }
    let s = await start();
    const auth = await s.send("create", { name: "Ash" });
    assert(auth.ok);
    for (const signal of ["SIGKILL", "SIGTERM"]) {
      await s.stop(signal);
      s = await start();
      assert.equal(
        (await s.send("resume", { ...auth, secret: "bad" })).ok,
        false,
      );
      assert((await s.send("resume", auth)).ok);
    }
    fs.mkdirSync(path.join(dir, "rooms.json.tmp"));
    const response = await s.send("settings", {
      ...auth,
      key: "mode",
      value: "who",
    });
    assert.equal(response.ok, false);
    assert.match(response.error, /Storage/);
    const health = await fetch(s.url + "/health");
    assert.equal(health.status, 503);
    assert.deepEqual(await health.json(), { ok: false });
    assert.equal(
      jsonStore(dir).load()[auth.code].players[0].secret,
      auth.secret,
    );
    await s.stop("SIGTERM");
  },
);
test("refuse an auction from a newer server before isolating or replacing any room", t => {
  const dir = temp(t);
  const file = path.join(dir,"rooms.json");
  const saved = JSON.stringify({
    BROKEN: {},
    ABCDEF: {options:{mode:"auction"}, game:{version:5}}
  });
  for(const location of [file+".tmp",file]){
    fs.writeFileSync(location,saved);
    assert.throws(()=>jsonStore(dir).load(),/Newer auction registry/);
    assert.equal(fs.readFileSync(location,"utf8"),saved);
    assert.deepEqual(fs.readdirSync(dir),[path.basename(location)]);
    fs.unlinkSync(location);
  }
});
