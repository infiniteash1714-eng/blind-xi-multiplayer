const fs = require("node:fs"),
  { fork } = require("node:child_process"),
  { once } = require("node:events"),
  assert = require("node:assert/strict"),
  { io } = require("socket.io-client");
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
if (process.env.RA_CHILD) {
  const delay = require("node:perf_hooks").monitorEventLoopDelay({
    resolution: 10,
  });
  delay.enable();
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
      delay: [50, 95, 99].map((q) => delay.percentile(q) / 1e6),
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
  for (const size of process.argv.length > 2
    ? process.argv.slice(2).map(Number)
    : [100, 250, 400]) {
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
      for(let first=0;first<rooms.length;first+=6)await Promise.all(
        rooms.slice(first,first+6).map(async (group) => {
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
      const wait = async (test) => {
        const at = Date.now();
        while (!test()) {
          if (Date.now() - at > 45000)
            throw Error("State timeout " + size + " " + test);
          await pause(10);
        }
      };
      const ok = async (p, e, d) => {
        const result = await p.send(e, d);
        assert(result.ok, e + " " + result.error);
      };
      console.error(size,"joined")
      const before = await metrics(),
        begin = Date.now();
      const together = (fn) => Promise.all(rooms.map(fn));
      const review = (p, d) =>
        ok(p, "auctionReview", { id: p.r.brief.id, ...d });
      await together(async ([h]) => {
        await ok(h, "auctionPreset", { preset: "Rapid" });
        await ok(h, "start");
      });
      await wait(() => peers.every((p) => p.r.brief));
      for (let page = 2; page <= 6; page++)
        await Promise.all(
          peers.map((p) => review(p, { action: "page", page })),
        );
      await Promise.all(
        peers.map((p) => review(p, { action: "ready", value: true })),
      );
      const ready = Date.now() - begin;
      await together(([h]) => review(h, { action: "launch" }));
      await wait(() => peers.every((p) => p.play));
      const control = async (h, action, ms) => {
        const g = h.r.game;
        await ok(h, "auctionControl", {
          match: g.match,
          nonce: g.nonce,
          revision: g.revision,
          action,
          ms,
        });
        await wait(() => h.r.game.revision > g.revision);
      };
      await together(async (group) => {
        const h = group[0];
        await control(h, "pause");
        await control(h, "pace", 4000);
        await control(h, "resume");
        await wait(() => group.every((p) => p.r.game.revision === 3));
        assert.equal(new Set(group.map((p) => p.r.game.deadline)).size, 1);
      });
      console.error(size,"controls applied")
      const burst = Date.now();
      await Promise.all(
        peers.map(async (p) => {
          p.accepted = (
            await p.send("claim", {
              player: p.r.game.player.id,
              nonce: p.r.game.nonce,
            })
          ).ok;
          p.ack = Date.now() - burst;
        }),
      );
      await wait(() => peers.every((p) => p.sold));
      const resume = [];
      await together(async (group) => {
        const h = group[0];
        assert.equal(group.filter((p) => p.accepted).length, 1);
        assert.equal(new Set(group.map((p) => p.r.game.sale?.owner)).size, 1);
        const t = Date.now();
        h.s.disconnect();
        h.s.connect();
        await once(h.s, "connect");
        await ok(h, "resume");
        resume.push(Date.now() - t);
        reconnected++;
      });
      const watchers = new Map();
      await together(async ([h]) => {
        const w = await enter();
        watchers.set(h,w);
        await ok(w,"watchAuction",{code:h.auth.code});
      });
      // Drive subsequent lots from public state only, including the scheduled speed.
      await together(async (group) => {
        const h = group[0];
        while (h.r.status !== "finished") {
          await wait(
            () => h.r.status === "finished" || h.r.game.phase === "play",
          );
          if (h.r.status === "finished") break;
          const g = h.r.game;
          if (g.round > 1) assert.equal(g.fall, 4000);
          for (const p of group) {
            if (h.r.game.nonce !== g.nonce || h.r.game.phase !== "play") break;
            if (g.board.find((b) => b.id === p.r.me).filled) continue;
            if (
              (await p.send("claim", { player: g.player.id, nonce: g.nonce }))
                .ok
            )
              break;
          }
          await pause(250);
        }
        await wait(() => group.every((p) => p.r.status === "finished"));
        const picks = h.r.game.board.flatMap((b) => b.picks);
        assert.equal(new Set(picks.map((x) => x.id)).size, 5 * group.length);
        assert.equal(
          new Set(group.map((p) => JSON.stringify(p.r.game.board))).size,
          1,
        );
        assert(
          h.r.game.board.every(
            (b) =>
              b.cash >= 0 && new Set(b.picks.map((x) => x.index)).size === 5,
          ),
        );
        const watcher = watchers.get(h);
        await wait(()=>watcher.r?.finished);
        assert.equal(watcher.r.me,"spectator");
        assert.equal(h.r.finals.length,1);
        for(const p of [...group,watcher]){
          assert.deepEqual(h.r.result,p.r.result);
          assert.deepEqual(h.r.finals,p.r.finals);
        }
        await ok(h,"auctionSync");
        await ok(h, "again", { match: h.r.game.match });
        await wait(() =>
          group.every((p) => p.r.brief?.again && !p.r.brief.ready.length),
        );
      });
      for(const group of rooms){
        for(const p of group){
          assert(!p.r.result);
          assert.equal(p.r.finals.length,1);
        }
      }
      for(const w of watchers.values())peers.splice(peers.indexOf(w),1)[0].s.disconnect();
      const after = await metrics();
      const distribution = (a) =>
        [50, 95, 99].map(
          (q) =>
            a.slice().sort((a, b) => a - b)[
              Math.ceil((q * a.length) / 100) - 1
            ],
        );
      const result = {
        size,
        rooms: rooms.length,
        ready,
        elapsed: Date.now() - begin,
        ack: distribution(peers.map((p) => p.ack)),
        broadcast: distribution(peers.map((p) => p.sold - burst)),
        resume: distribution(resume),
        writes: distribution(writes),
        before,
        after,
        errors,
        leaks,
        reconnected,
      };
      assert.equal(errors + leaks, 0);
      console.error(JSON.stringify(result));
      all.push(result);
    } finally {
      for (const p of peers) p.s.disconnect();
      child.kill();
      await once(child, "exit");
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  console.log(JSON.stringify(all));
}
