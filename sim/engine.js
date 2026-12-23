const { cap, avg } = require("./pool");
function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x7feb352d);
    z = Math.imul(z ^ (z >>> 15), 0x846ca68b);
    return ((z ^ (z >>> 16)) >>> 0) / 4294967296;
  };
}
function line(players) {
  const unit = (roles, key) => {
    const a = players.filter((x) => roles.includes(x.pos));
    return a.length ? avg(a.map((x) => x[key])) : 0.3;
  };
  const back = ["DM", "LB", "CB", "RB"],
    mid = ["DM", "CM", "AM"],
    front = ["ST", "RW", "LW", "AM"];
  return {
    def: 0.75 * unit(back, "def") + 0.25 * unit(back, "air"),
    control: unit(mid, "pass"),
    press: unit(mid, "def"),
    width: unit(["LB", "RB", "LW", "RW"], "carry"),
    create: unit(front, "create"),
    break: unit(front, "carry"),
    keeper: players.find((x) => x.pos === "GK"),
  };
}
const weight = {
  ST: 7,
  RW: 4,
  LW: 4,
  AM: 3,
  CM: 2,
  DM: 1,
  CB: 0.55,
  LB: 1,
  RB: 1,
};
function play(teams, seed, knockout = false, id = "M" + seed) {
  const rng = random(seed),
    events = [],
    score = [0, 0],
    pens = [0, 0],
    cards = new Set();
  const live = teams.map((t) => t.players.slice()),
    units = live.map(line);
  let period = 0,
    minute = 0,
    elapsed = 0,
    sequence = 0,
    added = 0,
    turn = +(rng() < 0.5),
    transition = false;
  const choose = (a, f) => {
    let weights = a.map(f),
      n = rng() * weights.reduce((x, y) => x + y, 0);
    return a.find((_, i) => (n -= weights[i]) <= 0) || a.at(-1);
  };
  const emit = (type, side = null, p = null, other = null, info = {}) =>
    events.push({
      i: events.length,
      period,
      minute,
      elapsed,
      sequence,
      type,
      side,
      actor: p?.id,
      other: other?.id,
      ...info,
    });
  const tactics = [null, null];
  function possession() {
    sequence++;
    const a = turn,
      b = 1 - a,
      A = units[a],
      B = units[b],
      fatigue = elapsed / 130;
    const risk = [0, 1].map((t) =>
      cap(
        0.44 +
          (units[t].create - 0.5) * 0.6 +
          Math.sign(score[1 - t] - score[t]) * (elapsed >= 70 ? 0.32 : 0.09) -
          0.1 * (11 - live[t].length),
        0.1,
        0.9,
      ),
    );
    for (const s of [0, 1]) {
      const plan =
        risk[s] > 0.6
          ? "push"
          : risk[s] < 0.33
            ? "protect"
            : units[s].break > units[s].control
              ? "direct"
              : "build";
      if (tactics[s] !== plan) {
        emit(plan, s);
        tactics[s] = plan;
      }
    }
    const press = B.press * (1 - 0.3 * fatigue) * (0.65 + risk[b]),
      numbers = live[a].length - live[b].length;
    const attackers = live[a].filter((x) => x.pos !== "GK"),
      defenders = live[b].filter((x) => x.pos !== "GK");
    const maker = choose(
      attackers,
      (x) => (x.create + x.pass) * (x.pos === "CB" ? 0.3 : 1),
    );
    const defender = choose(defenders, (x) => x.def / (weight[x.pos] || 1));
    const counter = transition && rng() < 0.32 + 0.26 * risk[b];
    const advance = cap(
      0.6 +
        0.55 * (A.control - 0.5) +
        0.35 * (maker.pass - 0.5) -
        0.33 * (press - 0.46) +
        0.044 * numbers -
        0.035 * fatigue,
      0.23,
      0.9,
    );
    const quality = cap(
      0.229 +
        0.44 * (A.create - B.def) +
        0.24 * (maker.create - 0.5) +
        0.12 * (risk[a] - 0.45) +
        0.04 * numbers +
        (counter ? 0.08 : 0),
      0.06,
      0.62,
    );
    turn = b;
    transition = false;
    emit(counter ? "counter" : "possession", a, maker, null, {
      duration: Math.round(
        (counter ? 10 : 22) *
          (1 + A.control - B.control + 0.045 * numbers) *
          (0.75 + rng() * 0.5),
      ),
    });
    if (rng() < 0.004) {
      emit("injury", a, maker);
      added += 0.8;
    }
    const foul = rng() < 0.114 + 0.04 * (defender.risk - 0.5);
    let penalty = false;
    if (foul) {
      penalty = rng() < 0.01;
      emit(penalty ? "penalty" : "foul", b, defender, maker);
      const yellow = rng() < 0.204 + 0.08 * (defender.risk - 0.5);
      const red = rng() < 0.003;
      if (
        live[b].length > 7 &&
        (red || (yellow && cards.has(defender.id) && rng() < 0.109))
      ) {
        emit(red ? "red" : "second", b, defender);
        live[b] = live[b].filter((x) => x !== defender);
        units[b] = line(live[b]);
        added += 0.6;
      } else if (yellow && !cards.has(defender.id)) {
        cards.add(defender.id);
        emit("yellow", b, defender);
      }
      if (!penalty) {
        emit("free", a, maker);
        turn = a;
        return;
      }
    } else {
      if (rng() > advance) {
        emit(rng() < 0.5 ? "intercept" : "tackle", b, defender);
        transition = true;
        return;
      }
      if (rng() < 0.037) {
        emit("offside", a, maker);
        return;
      }
      if (rng() > quality) {
        if (rng() < 0.0009) {
          emit("delivery", a, maker);
          score[a]++;
          added += 0.45;
          emit("own", b, defender);
        } else if (rng() < 0.075) {
          emit("corner", a, maker);
          turn = a;
        } else if (rng() < 0.2) emit("claim", b, B.keeper);
        else emit("clear", b, defender);
        return;
      }
    }
    const cross = !penalty && rng() < 0.109 + 0.26 * A.width;
    const shooter = choose(
      attackers.filter((x) => penalty || x !== maker),
      (x) => weight[x.pos] * (0.3 + x.finish + (cross ? x.air : 0)),
    );
    if (!penalty)
      emit(cross ? "cross" : counter ? "through" : "key", a, maker, shooter);
    const distance = penalty ? 11 : 5 + Math.round(20 * rng() ** 0.91),
      angle = penalty ? 0 : Math.round(65 * rng()),
      pressure = cap(rng() * 0.7 + B.def * 0.6 - (counter ? 0.25 : 0));
    const xg = penalty
      ? 0.76
      : +cap(
          1 /
            (1 +
              Math.exp(
                -(
                  0.755 -
                  0.144 * distance -
                  0.013 * angle -
                  0.86 * pressure -
                  (cross ? 0.39 : 0) +
                  (counter ? 0.28 : 0)
                ),
              )),
          0.012,
          0.64,
        ).toFixed(4);
    const keeper = B.keeper;
    const prob = cap(
      xg *
        (1 +
          0.65 * (shooter.finish - 0.5) -
          0.68 * (keeper.stop - 0.5) -
          0.04 * fatigue),
      0.004,
      0.94,
    );
    const u = rng(),
      result =
        u < prob
          ? "goal"
          : u < prob + (1 - prob) * (penalty ? 0.69 : 0.271)
            ? "save"
            : !penalty && u < prob + (1 - prob) * 0.535
              ? "block"
              : "miss";
    const helper = penalty ? null : maker;
    if (result === "goal") {
      score[a]++;
      added += 0.45;
    }
    const responder = result === "block" ? defender : keeper;
    emit(result, a, shooter, helper, {
      xg,
      prob,
      distance,
      angle,
      pressure: +pressure.toFixed(3),
      body: cross ? "head" : "foot",
      penalty,
      responder: responder.id,
      context:
        result === "goal"
          ? score[a] === score[b]
            ? "equal"
            : score[a] + score[b] === 1
              ? "opener"
              : score[a] === score[b] + 1
                ? "lead"
                : "goal"
          : undefined,
    });
    if ((result === "save" || result === "block") && rng() < 0.4) {
      emit("corner", a, helper || shooter);
      turn = a;
    }
  }
  for (period = 1; period <= 4; period++) {
    if (period === 3 && (!knockout || score[0] !== score[1])) break;
    const start = [0, 0, 45, 90, 105][period],
      length = period <= 2 ? 45 : 15;
    minute = start;
    added = 0;
    turn = period % 2;
    transition = false;
    emit(["", "kick", "restart", "extra", "extraRestart"][period]);
    let end = length;
    for (let m = 1; m <= end; m++) {
      minute = start + Math.min(m, length);
      elapsed++;
      if (m === length) {
        const plus = Math.round(
          (period === 1 ? 1 : period === 2 ? 3 : 0) + added + rng() * 1.5,
        );
        end += plus;
        emit("added", null, null, null, { plus });
      }
      for (let k = 0; k < 2; k++) possession();
    }
    emit(period === 1 ? "half" : period === 3 ? "interval" : "whistle");
  }
  period--;
  if (knockout && score[0] === score[1]) {
    period = 5;
    emit("shootout");
    const size = Math.min(...live.map((t) => t.length));
    const order = live.map((t) =>
      t
        .slice()
        .sort(
          (x, y) =>
            Number(y.pos === "GK") - Number(x.pos === "GK") ||
            y.finish - x.finish,
        )
        .slice(0, size)
        .sort((x, y) => y.finish - x.finish),
    );
    outer: for (let i = 0; ; i++) {
      for (const a of [0, 1]) {
        const p = order[a][i % size],
          g = units[1 - a].keeper;
        const prob = cap(
          0.75 +
            0.22 * (p.finish - 0.5) -
            0.2 * (g.stop - 0.5) -
            0.35 * ((g.penalty + 2) / (g.faced + 10) - 0.2),
          0.5,
          0.92,
        );
        const goal = rng() < prob;
        if (goal) pens[a]++;
        elapsed += 0.5;
        emit(goal ? "converted" : "failed", a, p, g, { prob });
        if (
          (i < 5 &&
            (pens[0] > pens[1] + 5 - i - a || pens[1] > pens[0] + 4 - i)) ||
          (i >= 4 && a === 1 && pens[0] !== pens[1])
        )
          break outer;
      }
    }
  }
  emit("full");
  return {
    id,
    seed,
    version: "2.2.0",
    data: "draft+2025-10/v1",
    knockout,
    events,
    score,
    pens,
    elapsed,
    winner:
      score[0] === score[1]
        ? pens[0] === pens[1]
          ? null
          : +(pens[1] > pens[0])
        : +(score[1] > score[0]),
  };
}
module.exports = { play, random, line };
