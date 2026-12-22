// Only loaded in isolated audit child processes. No production test routes.
let offset = 0,
  seed = 1714;
const now = Date.now;
Date.now = () => now() + offset;
require("crypto").randomInt = (n) =>
  Math.floor(
    ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32) * n,
  );
process.on("message", (ms) => {
  if (typeof ms !== "number") return;
  offset += ms;
  process.send("ok");
});
// Speed up polling in the isolated long journey run only.
if (process.env.FAST_AUDIT === "1") {
  const interval = global.setInterval;
  global.setInterval = (fn, delay, ...args) =>
    interval(fn, delay === 100 ? 5 : delay, ...args);
}
