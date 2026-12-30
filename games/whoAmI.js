const { randomInt, randomUUID } = require("crypto");
const {
  getEligiblePlayers,
  getTopStandoutStat,
  normalize,
  players,
} = require("../players");
function pool(min) {
  return getEligiblePlayers({
    min,
    source: min === 900 ? "Draft" : "CSV",
  }).filter(
    (p) =>
      p.nation &&
      p.age &&
      p.club &&
      p.league &&
      p.primaryRole &&
      getTopStandoutStat(p).length >= 2,
  );
}
function next(g, now) {
  const list = pool(g.options.min).filter(
    (p) => !g.used.includes(p.normalizedName),
  );
  const p = list[randomInt(list.length)];
  g.used.push(p.normalizedName);
  Object.assign(g, {
    player: p,
    round: g.round + 1,
    tier: 1,
    phase: "play",
    nonce: randomUUID(),
    start: now,
    deadline: now + 1000 * g.options.interval,
  });
  for (const p of g.board)
    Object.assign(p, {
      elapsed: null,
      tries: [],
      attempt: 0,
      solved: 0,
      base: 0,
      bonus: 0,
    });
}
function start(options, players, now) {
  if (
    new Set(pool(options.min).map((p) => p.normalizedName)).size <
    options.rounds
  )
    throw Error("Insufficient quiz players");
  const g = {
    options,
    round: 0,
    used: [],
    board: players.map(({ id }) => ({
      id,
      total: 0,
      hits: 0,
      tiers: 0,
      guesses: 0,
      fastest: null,
    })),
  };
  next(g, now);
  return g;
}
function answer(g, id, x, now) {
  if (g.phase !== "play" || now >= g.deadline) return false;
  const p = g.board.find((p) => p.id === id);
  if (
    !p ||
    p.solved ||
    p.attempt === g.tier ||
    typeof x !== "string" ||
    x.length > 100 ||
    !x.trim()
  )
    return false;
  p.attempt = g.tier;
  p.guesses++;
  (p.tries ??= []).push(g.tier);
  if (normalize(x) === g.player.normalizedName) {
    p.elapsed = now - g.start;
    p.solved = g.tier;
    p.hits++;
    p.tiers += g.tier;
    p.base = 600 - 100 * g.tier;
    p.bonus =
      g.tier === 5
        ? 0
        : Math.max(
            0,
            Math.min(
              50,
              Math.round(
                (50 * (g.deadline - now)) / (1000 * g.options.interval),
              ),
            ),
          );
    p.total += p.base + p.bonus;
    p.fastest = Math.min(p.fastest ?? Infinity, now - g.start);
  }
  return true;
}
function advance(g, now) {
  if (g.phase === "finished") return false;
  if (g.phase === "reveal") {
    if (now < g.deadline) return false;
    if (g.round === g.options.rounds) {
      g.phase = "finished";
      g.deadline = null;
    } else next(g, now);
  } else if (
    g.board.every((p) => p.solved) ||
    (now >= g.deadline && g.tier === 5)
  ) {
    (g.recap ??= []).push({
      round: g.round,
      name: g.player.name,
      clues: view(g, g.board[0].id).clues,
      answers: g.board.map((p) => ({
        id: p.id,
        tier: p.solved,
        tries: p.tries,
        ms: p.elapsed,
        points: p.base + p.bonus,
      })),
      solved: g.board.filter((p) => p.solved).length,
    });
    g.phase = "reveal";
    g.deadline = now + 5000;
  } else if (now >= g.deadline) {
    g.tier++;
    g.nonce = randomUUID();
    g.deadline = now + 1000 * g.options.interval;
  } else return false;
  return true;
}
function view(g, id) {
  const { round, phase, nonce, tier, player: p } = g;
  const snapshot =
    phase !== "play" && p.source === "Draft"
      ? players.find(
          (x) =>
            x.source === "CSV" &&
            x.normalizedName === p.normalizedName &&
            x.league === p.league,
        )
      : null;
  const clues = [
    p.nation,
    p.league,
    p.age + " · " + (p.role || p.primaryRole),
    getTopStandoutStat(p),
    p.club,
  ].slice(0, tier);
  const me = g.board.find((x) => x.id === id);
  return {
    round,
    phase,
    nonce,
    tier,
    clues,
    recap: (g.recap || [])
      .filter((x) => x.round < round || (x.round === round && phase !== "play"))
      .map(({ round, name, solved }) => ({ round, name, solved })),
    locked: !!me.solved || me.attempt === tier,
    board: g.board
      .map(({ attempt, elapsed, tries, ...x }) => x)
      .sort((a, b) => b.total - a.total),
    ...(phase === "play" ? {} : { player: p, snapshot }),
  };
}
module.exports = { start, answer, advance, view, pool };
