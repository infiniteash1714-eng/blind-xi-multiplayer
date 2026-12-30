const { randomInt, randomUUID } = require("crypto");
const {
  getEligiblePlayers,
  groups,
  getAvailableStatKeys,
} = require("../players");
const pick = (a) => a[randomInt(a.length)];
const value = (p, k, rate) => (rate ? +((p[k] * 90) / p.min).toFixed(2) : p[k]);
function next(g, now) {
  const { pool, league, seconds } = g.options;
  const list = getEligiblePlayers({ league, source: "CSV" });
  const candidates = [];
  // Keep the opening draw random. Increase selection pressure every two rounds.
  const count = Math.min(5, 1 + Math.floor(g.round / 2));
  const recent = new Set(g.pair?.map((p) => p.normalizedName));
  const previousKey = g.key;
  for (let i = 0; i < 120 && candidates.length < count; i++) {
    const keeper = pool === "keeper" || (pool === "all" && randomInt(6) === 0);
    const bucket = list.filter((p) => (p.primaryRole === "GK") === keeper);
    if (bucket.length < 2) continue;
    const a = pick(bucket),
      b = pick(bucket);
    if (a.normalizedName === b.normalizedName) continue;
    if (
      i < 70 &&
      (recent.has(a.normalizedName) || recent.has(b.normalizedName))
    )
      continue;
    const allowed = getAvailableStatKeys(a, b).filter(
      (k) =>
        (i >= 70 || k !== previousKey) &&
        (pool === "all" || groups[pool].includes(k)),
    );
    if (!allowed.length) continue;
    const key = pick(allowed),
      rate = !/Pct$|Dist$/.test(key) && !!randomInt(2);
    const values = [a, b].map((p) => value(p, key, rate));
    if (values[0] === values[1]) continue;
    // Downweight near ties without excluding them.
    if (
      i < 70 &&
      Math.abs(values[0] - values[1]) <= 0.05 * Math.max(...values) &&
      randomInt(2)
    )
      continue;
    candidates.push({
      pair: [a, b],
      key,
      rate,
      values,
      gap: Math.abs(values[0] - values[1]) / Math.max(...values),
    });
  }
  if (!candidates.length) throw Error("No comparison available");
  delete g.correct;
  const best = candidates.sort((a, b) => a.gap - b.gap)[0];
  Object.assign(g, best, {
    round: g.round + 1,
    phase: "play",
    nonce: randomUUID(),
    direction: randomInt(2) ? "HIGHER" : "LOWER",
    start: now,
    deadline: now + seconds * 1000,
    answers: {},
  });
}
function start(options, players, now) {
  const g = {
    options,
    round: 0,
    board: players.map(({ id }) => ({
      id,
      lives: options.lives,
      hits: 0,
      misses: 0,
      timeouts: 0,
      best: 0,
      streak: 0,
      fastest: null,
    })),
  };
  next(g, now);
  return g;
}
function answer(g, id, x, now) {
  if (
    g.phase !== "play" ||
    now >= g.deadline ||
    ![0, 1].includes(x) ||
    !g.board.some((p) => p.id === id && p.lives) ||
    g.answers[id]
  )
    return false;
  g.answers[id] = { x, time: now - g.start };
  return true;
}
function advance(g, now) {
  if (g.phase === "finished") return false;
  const alive = g.board.filter((p) => p.lives);
  if (g.phase === "reveal") {
    if (now < g.deadline) return false;
    if (alive.length <= 1) {
      g.phase = "finished";
      g.deadline = null;
    } else next(g, now);
    return true;
  }
  if (
    now < g.deadline &&
    alive.length > 1 &&
    alive.some((p) => !g.answers[p.id])
  )
    return false;
  g.correct = Number(g.values[1] > g.values[0] === (g.direction === "HIGHER"));
  for (const p of alive) {
    const a = g.answers[p.id];
    if (a?.x === g.correct) {
      p.hits = (p.hits || 0) + 1;
      p.best = Math.max(p.best, ++p.streak);
      p.fastest = Math.min(p.fastest ?? Infinity, a.time);
    } else if (alive.length > 1) {
      p.misses = (p.misses || 0) + 1;
      if (!a) p.timeouts = (p.timeouts || 0) + 1;
      p.streak = 0;
      if (!--p.lives) p.out = g.round;
    }
  }
  (g.review ??= []).push({
    round: g.round,
    key: g.key,
    rate: g.rate,
    direction: g.direction,
    names: g.pair.map((p) => p.name),
    values: g.values,
    gap: g.gap,
    correct: g.correct,
    answers: alive.map(({ id }) => ({ id, pick: g.answers[id]?.x ?? null })),
  });
  if (g.review.length > 60) g.review.shift();
  g.phase = "reveal";
  g.deadline = now + 4500;
  return true;
}
function view(g, id) {
  const { round, phase, nonce, key, direction, rate } = g;
  const result = {
    round,
    phase,
    outcome: g.walkover
      ? "Round cancelled"
      : phase === "play"
        ? undefined
        : !g.answers[id]
          ? g.board.find((p) => p.id === id)?.out < round
            ? "Spectating"
            : "No pick"
          : g.answers[id].x === g.correct
            ? "Correct"
            : "Incorrect",
    nonce,
    key,
    direction,
    unit: rate
      ? "Per 90"
      : key.endsWith("Pct")
        ? "Percentage"
        : key.endsWith("Dist")
          ? "Average distance"
          : "Snapshot total",
    choice: g.answers[id]?.x,
    locked: !!g.answers[id],
    pair: g.pair.map(({ name, club, league, pos, min }) => ({
      name,
      club,
      league,
      pos,
      min,
    })),
    board: g.board
      .map((p) => ({
        ...p,
        outcome: g.walkover
          ? "Round cancelled"
          : phase === "play" || p.out < round
            ? undefined
            : !g.answers[p.id]
              ? "Timeout"
              : g.answers[p.id].x === g.correct
                ? "Correct"
                : "Miss",
        locked: !!g.answers[p.id],
      }))
      .sort((a, b) => (b.out ?? Infinity) - (a.out ?? Infinity)),
  };
  if (phase !== "play") {
    const pool = getEligiblePlayers({ source: "CSV" }).filter(
      (p) =>
        (p.primaryRole === "GK") === (g.pair[0].primaryRole === "GK") &&
        p[key] != null,
    );
    Object.assign(result, {
      gap: g.gap,
      values: g.values,
      correct: g.correct,
      top: g.values.map((v) =>
        Math.ceil(
          (100 * pool.filter((p) => value(p, key, rate) >= v).length) /
            pool.length,
        ),
      ),
    });
  }
  return result;
}
module.exports = { start, answer, advance, view };
