const { performance: p } = require("node:perf_hooks");
const start = p.now();
const t = require("../games/ticTacToe");
const mb = () => Math.round(process.memoryUsage().rss / 1048576);
console.log("load ms", p.now() - start, "RSS MiB", mb());
const times = [];
for (let i = 0; i < 3000; i++) {
  const q = ["ro", "mbappe", "di maria", "leo", "al", "ronaldo"][i % 6],
    now = p.now();
  t.search(q);
  times.push(p.now() - now);
}
times.sort((a, b) => a - b);
console.log("search median/p95 ms", times[1500], times[2850]);
const room = {},
  players = ["a", "b"].map((id) => ({ id, online: true }));
for (let i = 0; i < 10000; i++) {
  const g = t.start({ difficulty: "Standard", turnTime: 25 }, players, 0, room);
  while (g.phase === "play") t.advance(g, g.deadline);
  room.game = g;
}
global.gc?.();
console.log("after 10k games RSS MiB", mb());
