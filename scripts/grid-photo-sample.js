const { players } = require("../data/tictactoe.json"),
  { prominence } = require("../games/gridDifficulty");
const ranked = [...prominence]
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  .map((x) => x[0]);
const top = ranked.slice(0, 500);
let seed = 241227;
const rest = players.map((x) => x[0]).filter((id) => !top.includes(id));
const random = Array.from(
  { length: 500 },
  () =>
    rest.splice(
      Math.floor(
        ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32) *
          rest.length,
      ),
      1,
    )[0],
);
const ids = [...new Set([...top, ...random, ...ranked.slice(0, 1750)])];
module.exports = { top, random, ids };
if (require.main === module) console.log(JSON.stringify(ids));
