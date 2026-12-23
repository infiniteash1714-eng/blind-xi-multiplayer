const { cap } = require("./pool");
function stats(teams, events) {
  const players = Object.fromEntries(
    teams.flatMap((t, side) =>
      t.players.map((x) => [
        x.id,
        {
          name: x.name,
          id: x.id,
          side,
          pos: x.pos,
          r: x.r,
          goals: 0,
          assists: 0,
          yellow: 0,
          red: 0,
          rating: 6.3,
        },
      ]),
    ),
  );
  const totals = teams.map(() => ({
    goals: 0,
    shots: 0,
    target: 0,
    xg: 0,
    possessions: 0,
    corners: 0,
    saves: 0,
    fouls: 0,
    yellow: 0,
    red: 0,
    pens: 0,
    penalties: 0,
  }));
  for (const e of events) {
    const t = totals[e.side],
      o = totals[1 - e.side],
      p = players[e.actor],
      q = players[e.other],
      g = players[e.responder];
    if (e.xg) {
      t.shots++;
      t.xg += e.xg;
      if (e.penalty) t.penalties++;
      if (e.type === "goal" || e.type === "save") t.target++;
      p.rating -= 0.32 * e.xg;
    }
    switch (e.type) {
      case "counter":
      case "possession":
        t.possessions += e.duration;
        break;
      case "own":
        o.goals++;
        p.rating -= 0.75;
        break;
      case "goal":
        t.goals++;
        p.goals++;
        p.rating += 1.12;
        g.rating -= 0.42 * (1 - e.xg);
        if (q) {
          q.assists++;
          q.rating += 0.68;
        }
        break;
      case "save":
        o.saves++;
        g.rating += 0.1 + 0.52 * e.xg;
        break;
      case "block":
        g.rating += 0.11;
        break;
      case "corner":
        t.corners++;
        break;
      case "penalty":
      case "foul":
        t.fouls++;
        p.rating -= e.type === "penalty" ? 0.45 : 0.045;
        break;
      case "second":
      case "red":
        t.red++;
        p.red = 1;
        p.rating -= 1.35;
        if (e.type === "red") break;
      case "yellow":
        t.yellow++;
        p.yellow++;
        p.rating -= 0.25;
        break;
      case "converted":
        t.pens++;
        break;
      case "key":
      case "through":
      case "cross":
        p.rating += 0.085;
        break;
      case "tackle":
      case "intercept":
      case "clear":
      case "claim":
        p.rating += 0.037;
        break;
    }
  }
  for (const p of Object.values(players))
    p.rating = +cap(p.rating, 1, 10).toFixed(2);
  return {
    totals,
    players,
    potm: Object.values(players).sort(
      (x, y) =>
        y.rating - x.rating || y.goals - x.goals || x.id.localeCompare(y.id),
    )[0],
  };
}
module.exports = stats;
