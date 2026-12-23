const { io, rooms } = require("../server");
process.on("message", (msg) => {
  if (msg !== "sample") return;
  const before = process.memoryUsage().heapUsed;
  global.gc();
  const { rss, heapUsed, heapTotal, external } = process.memoryUsage();
  process.send({
    before,
    rss,
    heapUsed,
    heapTotal,
    external,
    sockets: io.sockets.sockets.size,
    rooms: Object.keys(rooms).length,
    games: Object.values(rooms).filter((x) => x.game || x.rounds).length,
    timers: process.getActiveResourcesInfo().filter((x) => x === "Timeout")
      .length,
    listeners: io.sockets
      .eventNames()
      .reduce((n, x) => n + io.sockets.listenerCount(x), 0),
  });
});
