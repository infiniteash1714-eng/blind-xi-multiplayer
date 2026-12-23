// Keep manually checked historical supplements separate from the NC extract.
module.exports = function supplement(d) {
  const sources = require("../data/careers.json");
  if (!d.players.some((p) => p[0] === "cantona"))
    d.players.push([
      "cantona",
      "Eric Cantona",
      "1966",
      [],
      "Éric Daniel Pierre Cantona",
    ]);
  for (const [id, , , teams] of d.players) {
    for (const k of sources[id]?.teams || [])
      if (!teams.includes(k)) teams.push(k);
  }
  for (const [id, c] of Object.entries(d.criteria))
    c.count = d.players.filter((p) => p[3].includes(id)).length;
  return { ...d, supplement: "data/careers.json" };
};
