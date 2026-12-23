const pools = require("../players"),
  { profile } = require("../sim/pool");
const roles = "GK RB CB CB LB DM CM AM RW LW ST".split(" ");
function team(id, rng, tier = 0) {
  const used = new Set();
  const players = roles.map((pos, i) => {
    const list = pools[pos].filter((x) => !used.has(x.name));
    if (tier) list.sort((x, y) => tier * (y.r - x.r));
    const p = list[Math.floor(rng() * (tier ? list.length / 5 : list.length))];
    used.add(p.name);
    return profile(p, pos, id + "-" + i);
  });
  return { id, name: id, players };
}
module.exports = { roles, team };
