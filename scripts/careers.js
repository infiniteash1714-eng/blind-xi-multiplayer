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
  // Source IDs which conflated namesakes. See the phase 3 QA report.
  const quarantined = { 3424: "951", 8517: "905", 46086: "792" };
  for (const p of d.players) {
    if (quarantined[p[0]]) p[3] = p[3].filter((k) => k !== quarantined[p[0]]);
    if (p[0] === "4137") {
      p[1] = "Júlio César";
      p[2] = "1979";
      p[4] = "Julio Cesar Soares Espindola";
    }
    if (p[0] === "46086") {
      p[1] = "Álvaro Fernández Llorente";
      p[2] = "1998";
    }
  }
  for (const [id, , , teams] of d.players) {
    for (const k of sources[id]?.teams || [])
      if (!teams.includes(k)) teams.push(k);
  }
  for (const [id, c] of Object.entries(d.criteria))
    c.count = d.players.filter((p) => p[3].includes(id)).length;
  return { ...d, supplement: "data/careers.json" };
};
