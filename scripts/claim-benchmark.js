const fs = require("node:fs"),
  { fork } = require("node:child_process"),
  { once } = require("node:events"),
  assert = require("node:assert/strict"),
  { io } = require("socket.io-client");
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
if (process.env.RA_CHILD) {
  const start = performance.now();
  const server = require("../server").io.httpServer;
  server.once("listening", () =>
    process.send({
      port: server.address().port,
      boot: performance.now() - start,
    }),
  );
  process.on("message", () =>
    process.send({
      rss: process.memoryUsage().rss,
      peakKB: process.resourceUsage().maxRSS,
      cpu: process.cpuUsage(),
    }),
  );
} else
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
async function main() {
  const all = [];
  for (const size of [6, 100, 250, 400]) {
    const dir = fs.mkdtempSync(require("node:os").tmpdir() + "/auction-");
    const child = fork(__filename, [], {
      env: { ...process.env, RA_CHILD: "yes", DATA_DIR: dir, PORT: "0" },
      silent: true,
    });
    child.stderr.pipe(process.stderr);
    const peers = [],
      rooms = [];
    try {
      const [{ port, boot }] = await once(child, "message");
      const writes = [];
      child.on("message", (m) => {
        if (m.persistence !== undefined) writes.push(m.persistence);
      });
      const metrics = async () => {
        child.send("sample");
        while (true) {
          const [m] = await once(child, "message");
          if (m.cpu) return m;
        }
      };
      let errors = 0,
        leaks = 0,
        reconnected = 0;
      const enter = async () => {
        const s = io("http://127.0.0.1:" + port, {
          transports: ["websocket"],
          reconnection: false,
        });
        const p = {
          s,
          send: (e, d) => s.timeout(20000).emitWithAck(e, { ...p.auth, ...d }),
        };
        peers.push(p);
        s.on("connect_error", () => errors++);
        s.on("room", (r) => {
          if (p.auth && r.code !== p.auth.code) leaks++;
          p.r = r;
          if (r.game?.phase === "play" && !p.play) p.play = Date.now();
          if (r.game?.sale && !p.sold) p.sold = Date.now();
        });
        await once(s, "connect");
        return p;
      };
      await Promise.all(Array.from({ length: size }, enter));
      for (let i = 0; i < size; i += 6) rooms.push(peers.slice(i, i + 6));
      await Promise.all(
        rooms.map(async (group) => {
          const host = group[0];
          const session = async (p, event, d) => {
            const { ok, code, secret } = await p.send(event, d);
            assert(ok);
            p.auth = { code, secret };
          };
          await session(host, "create", { name: "host" });
          await Promise.all(
            group
              .slice(1)
              .map((p, i) =>
                session(p, "join", { code: host.auth.code, name: "guest" + i }),
              ),
          );
          assert(
            (await host.send("settings", { key: "mode", value: "auction" })).ok,
          );
        }),
      );
      const before = await metrics(),
        begin = Date.now();
      await Promise.all(
        rooms.map(async ([p]) => {
          assert((await p.send("start", { override: true })).ok);
          while (!p.r.brief) {
            if (Date.now() - begin > 20000) throw Error("Brief timeout");
            await pause(5);
          }
          const id = p.r.brief.id;
          const review = async (q, d) =>
            assert((await q.send("auctionReview", { id, ...d })).ok);
          await Promise.all(
            rooms
              .find((group) => group[0] === p)
              .map(async (q) => {
                for (let page = 2; page <= 6; page++)
                  await review(q, { action: "page", page });
                await review(q, { action: "ready", value: true });
              }),
          );
        }),
      );
      const launch = Date.now();
      await Promise.all(
        rooms.map(async ([p]) =>
          assert(
            (
              await p.send("auctionReview", {
                id: p.r.brief.id,
                action: "launch",
              })
            ).ok,
          ),
        ),
      );
      while (peers.some((p) => !p.play)) {
        if (Date.now() - launch > 15000) throw Error("Opening timed out");
        await pause(5);
      }
      const start = Date.now();
      await Promise.all(
        peers.map(async (p) => {
          p.accepted = (
            await p.send("claim", {
              player: p.r.game.player.id,
              nonce: p.r.game.nonce,
            })
          ).ok;
          p.ack = Date.now() - start;
        }),
      );
      await pause(120);
      const after = await metrics();
      for (const group of rooms) {
        assert.equal(group.filter((p) => p.accepted).length, 1);
        assert.equal(new Set(group.map((p) => p.r.game.sale?.owner)).size, 1);
        for (const p of group) {
          assert(p.sold);
          assert.equal(p.r.game.board.flatMap((x) => x.picks).length, 1);
        }
      }
      const samples = peers.map((p) => [
        p.ack,
        p.sold - start,
        p.play - launch - 3000,
      ]);
      await Promise.all(
        rooms.map(async ([p]) => {
          p.s.disconnect();
          p.s.connect();
          await once(p.s, "connect");
          if ((await p.send("resume")).ok) reconnected++;
        }),
      );
      assert.equal(reconnected, rooms.length);
      assert.equal(errors + leaks, 0);
      const p95 = samples[0].map(
        (_, i) =>
          samples.map((a) => a[i]).sort((a, b) => a - b)[
            Math.ceil(size * 0.95) - 1
          ],
      );
      console.error(size, p95, reconnected);
      const p99 = samples[0].map(
        (_, i) =>
          samples.map((s) => s[i]).sort((a, b) => a - b)[
            Math.ceil(size * 0.99) - 1
          ],
      );
      all.push({
        p99,
        writes,
        size,
        rooms: rooms.length,
        boot,
        errors,
        leaks,
        reconnected,
        before,
        after,
        elapsed: Date.now() - begin,
        p95,
        samples,
      });
    } finally {
      for (const p of peers) p.s.disconnect();
      child.kill();
      await once(child, "exit");
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  console.log(JSON.stringify(all));
}
