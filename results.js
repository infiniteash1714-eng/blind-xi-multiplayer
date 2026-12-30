"use strict";
const { group } = require("./games/auctionData");
const grid = require("./games/ticTacToe");
const mean = (a) => +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2);
const accuracy = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "—");
const top = (a, f) => a.filter((x) => f(x) === Math.max(...a.map(f)));
const names = (a) => a.map((x) => x.name).join(" & ");
const cost = (v) => "$" + v + "M";
const rules = {
  xi: "80% quality · 15% fit · 5% balance. Equal scores share rank.",
  auction:
    "70% adjusted average · 15% weakest line · 15% lowest player. Cash breaks ties, then shared rank.",
  higher:
    "Last survivor wins. Simultaneous elimination shares rank. Accuracy includes timeouts.",
  who: "Clue points plus speed bonuses. Equal scores share rank.",
};
function squad(row, b, picks, scoreTeam, budget) {
  const auction = !!budget;
  const lines = {},
    spend = {};
  row.picks = picks.map((x) => {
    const p = auction ? x.p : x.player;
    const slot = auction ? x.slot : x.pos;
    const line = ["DEF", "MID", "ATT", "FLEX"].includes(slot)
      ? slot
      : group(slot);
    const value = auction
      ? x.value
      : +(scoreTeam([x]).quality / 0.8).toFixed(2);
    (lines[line] ??= []).push(value);
    if (auction) spend[slot] = (spend[slot] || 0) + x.cost;
    return {
      slot,
      index: auction ? x.index : x.slot,
      name: p.name,
      rating: auction ? p.rating : Number(p.r),
      value,
      fit: auction ? !x.loss : scoreTeam([x]).fit === 15,
      cost: x.cost,
      kind: x.kind,
      lot: x.lot,
    };
  });
  const ps = row.picks,
    values = ps.map((p) => p.value),
    avg = mean(values);
  const parts = Object.entries(lines).map(([name, a]) => ({
    name,
    value: mean(a),
  }));
  row.stats = {
    ...Object.fromEntries(parts.map((x) => [x.name, x.value])),
    Average: avg,
    "Full fit": ps.filter((p) => p.fit).length + "/" + ps.length,
    "Standard deviation": +Math.sqrt(
      mean(values.map((v) => (v - avg) ** 2)),
    ).toFixed(2),
  };
  row.notes = [
    "Strongest · " + names(top(parts, (x) => x.value)),
    "Lowest average · " + names(top(parts, (x) => -x.value)),
    "Highest rating · " + names(top(ps, (x) => x.rating)),
  ];
  if (!auction) {
    Object.assign(row.stats, {
      Quality: b.quality,
      Fit: b.fit,
      Balance: b.balance,
    });
    row.notes.push(
      "Top quality · " + names(top(ps, (x) => x.value)),
      "Lowest quality · " + names(top(ps, (x) => -x.value)),
    );
    return;
  }
  Object.assign(row.stats, {
    "Average OVR": mean(ps.map((x) => x.rating)),
    Remaining: cost(b.cash),
    "Budget used": accuracy(budget - b.cash, budget),
    "90+ OVR": ps.filter((x) => x.rating >= 90).length,
    "85–89 OVR": ps.filter((x) => x.rating >= 85 && x.rating < 90).length,
    "Under 85": ps.filter((x) => x.rating < 85).length,
  });
  const expensive = top(ps, (x) => x.cost);
  row.notes.push(
    "Largest spend · " +
      names(expensive) +
      " · " +
      cost(expensive[0].cost) +
      " (" +
      accuracy(expensive[0].cost, budget) +
      ")",
    Object.entries(spend)
      .map(([s, v]) => s + " " + cost(v))
      .join(" · "),
  );
  const claims = ps.filter((x) => x.kind === "Claim" && x.cost > 0);
  if (claims.length) {
    const best = top(claims, (x) => x.value / x.cost);
    row.value = Math.max(...claims.map((x) => x.value / x.cost));
    row.notes.push(
      "Best value · " +
        names(best) +
        " · " +
        row.value.toFixed(2) +
        " adjusted points per $1M claimed",
    );
  }
}
function build(r, v, scoreTeam) {
  const mode = v.options.mode,
    g = v.game;
  const board =
    mode === "xi"
      ? v.scores.slice().sort((a, b) => b.total - a.total)
      : mode === "ttt"
        ? g.order
            .slice(0, 2)
            .map((id) => ({ id }))
            .sort(
              (a, b) => Number(b.id === g.winner) - Number(a.id === g.winner),
            )
        : g.board;
  const rows = board.map((b) => {
    const { id } = b;
    const row = {
      id,
      name: v.players.find((x) => x.id === id).name,
      score: b.total,
      awards: [],
      notes: [],
    };
    if (mode === "auction" || mode === "xi") {
      squad(
        row,
        b,
        b.picks || v.teams.find((t) => t.id === id).picks,
        scoreTeam,
        mode === "auction" ? v.options.budget : null,
      );
    } else if (mode === "higher") {
      row.score = b.lives
        ? b.lives + (b.lives === 1 ? " life" : " lives")
        : "Out R" + b.out;
      row.stats = {
        Correct: b.hits,
        Incorrect: b.misses - b.timeouts,
        Timeouts: b.timeouts,
        Accuracy: accuracy(b.hits, b.hits + b.misses),
        "Best streak": b.best,
        "Final streak": b.streak,
        Lives: b.lives,
      };
      if (b.best >= 5) row.awards.push("Five in a row");
      if (b.hits && !b.misses) row.awards.push("Perfect run");
      const played = (r.game.review || []).filter((x) =>
        x.answers.some((a) => a.id === id),
      );
      const right = (x) =>
        x.answers.find((a) => a.id === id).pick === x.correct;
      const closest = top(played.filter(right), (x) => -x.gap)[0];
      if (closest)
        row.notes.push(
          "Closest correct · R" +
            closest.round +
            " · " +
            closest.names.join(" / ") +
            " · " +
            (100 * closest.gap).toFixed(2) +
            "% gap",
        );
      const widest = top(
        played.filter(
          (x) => !right(x) && x.answers.find((a) => a.id === id).pick !== null,
        ),
        (x) => x.gap,
      )[0];
      if (widest)
        row.notes.push(
          "Widest missed gap · R" +
            widest.round +
            " · " +
            widest.names.join(" / ") +
            " · " +
            (100 * widest.gap).toFixed(2) +
            "%",
        );
      const categories = new Map();
      for (const x of played) {
        const key = x.key + (x.rate ? " /90" : "");
        const a = categories.get(key) || [];
        a.push(right(x));
        categories.set(key, a);
      }
      for (const [k, a] of categories)
        if (a.length >= 3)
          row.notes.push(k + " · " + a.filter(Boolean).length + "/" + a.length);
    } else if (mode === "who") {
      row.stats = {
        Solved: b.hits,
        "Wrong guesses": b.guesses - b.hits,
        Accuracy: accuracy(b.hits, b.guesses),
        "Mean clue": b.hits ? +(b.tiers / b.hits).toFixed(2) : "—",
        Fastest: b.fastest == null ? "—" : (b.fastest / 1000).toFixed(2) + "s",
      };
      if (b.hits === g.round) row.awards.push("Clean sweep");
    } else {
      const events = g.events.filter((x) => x.actor === id);
      const count = (t) => events.filter((x) => x.type === t).length;
      row.score = g.board.filter((c) => c?.owner === id).length;
      row.stats = {
        Squares: row.score,
        Wrong: count("wrong"),
        Duplicates: count("duplicate"),
        Timeouts: count("timeout"),
        Accuracy: accuracy(count("claim"), events.length - count("timeout")),
      };
      const hardest = top(
        events.filter((x) => x.type === "claim"),
        (x) => -grid.answers(r.game, x.cell).length,
      )[0];
      if (hardest)
        row.notes.push(
          "Narrowest pool · " +
            hardest.name +
            " · " +
            grid.answers(r.game, hardest.cell).length +
            " eligible at kickoff",
        );
    }
    row.rank =
      board.findIndex((x) =>
        mode === "higher"
          ? x.out === b.out
          : mode === "ttt"
            ? !g.winner || x.id === id
            : x.total === b.total && x.cash === b.cash,
      ) + 1;
    row.gap = ["xi", "who", "auction"].includes(mode)
      ? +(board[0].total - b.total).toFixed(2)
      : null;
    return row;
  });
  if (mode === "auction") {
    const candidates = rows.filter((x) => x.value);
    if (candidates.length >= 2)
      for (const x of top(candidates, (x) => x.value))
        x.awards.push("Bargain Hunter");
    for (const x of top(rows, (x) => Math.max(...x.picks.map((p) => p.rating))))
      x.awards.push("Highest OVR");
  }
  const winners = rows.filter(
    (x) =>
      x.rank === 1 &&
      (mode !== "higher" || x.stats.Lives) &&
      (mode !== "ttt" || g.winner),
  );
  const review =
    mode === "higher"
      ? r.game.review
      : mode === "who"
        ? r.game.recap
        : undefined;
  if (mode === "who" && review) {
    const solves = review
      .flatMap((x) => x.answers || [])
      .filter((x) => x.tier && x.ms != null);
    for (const row of rows) {
      const own = review.flatMap((x) =>
        (x.answers || [])
          .filter((a) => a.id === row.id && a.tier)
          .map((a) => ({ ...a, name: x.name, solved: x.solved })),
      );
      if (own.length) {
        row.notes.push(
          "Fewest clues · " +
            names(top(own, (a) => -a.tier)) +
            " · " +
            Math.min(...own.map((a) => a.tier)),
          "Highest scoring · " +
            names(top(own, (a) => a.points)) +
            " · " +
            Math.max(...own.map((a) => a.points)) +
            " pts",
        );
        if (new Set(own.map((a) => a.solved)).size > 1)
          row.notes.push(
            "Fewest managers solved · " + names(top(own, (a) => -a.solved)),
          );
      }
    }
    for (const a of top(solves, (x) => -x.ms)) {
      const row = rows.find((x) => x.id === a.id);
      if (
        review.every((x) => x.answers?.every((y) => !y.tier || y.ms != null)) &&
        row &&
        !row.awards.includes("Quick Thinker")
      )
        row.awards.push("Quick Thinker");
    }
  }
  const leader = rows[0];
  const highlight =
    mode === "ttt"
      ? g.line && g.events.at(-1)?.name
        ? "Winning move · " + g.events.at(-1)?.name
        : g.reason
      : mode === "who"
        ? g.player.name + " · " + g.player.club + " · " + g.player.nation
        : mode === "higher"
          ? "Best streak · " +
            names(top(rows, (x) => x.stats["Best streak"])) +
            " · " +
            Math.max(...rows.map((x) => x.stats["Best streak"]))
          : leader.notes[2];
  return {
    version: 1,
    mode,
    rows,
    review,
    rule: mode === "ttt" ? g.reason : rules[mode],
    highlight,
    winners: winners.map((x) => x.id),
    title: names(winners) || "Draw",
  };
}
function history(r) {
  return (Array.isArray(r.finals) ? r.finals : [])
    .slice(-12)
    .filter(
      (x) =>
        x?.version === 1 &&
        typeof x.key === "string" &&
        Number.isFinite(x.at) &&
        typeof x.highlight === "string" &&
        Object.hasOwn({ ...rules, ttt: 1 }, x.mode) &&
        Array.isArray(x.rows) &&
        x.rows.length >= 1 &&
        x.rows.length <= 6 &&
        x.rows.every(
          (y) =>
            typeof y?.name === "string" &&
            typeof y.id === "string" &&
            typeof y.won === "boolean" &&
            ["number", "string"].includes(typeof y.score),
        ),
    )
    .map(({ key, version, mode, at, highlight, rows }) => ({
      key,
      version,
      mode,
      at,
      highlight,
      rows: rows.map(({ name, id, score, won }) => ({ name, id, score, won })),
    }));
}
function record(r, result, at) {
  const key = r.game?.token || r.generation;
  const past = history(r);
  if (at && !past.some((x) => x.key === key)) {
    past.push({
      version: 1,
      key,
      at,
      mode: result.mode,
      highlight: result.highlight,
      rows: result.rows.map(({ id, name, score }) => ({
        id,
        name,
        score,
        won: result.winners.includes(id),
      })),
    });
    r.finals = past.slice(-12);
  }
  if (r.game?.bots?.length) return;
  const matches = past
    .slice(-12)
    .filter(
      (x) =>
        x.mode === result.mode &&
        x.rows.length === result.rows.length &&
        result.rows.every((y) => x.rows.some((p) => p.id === y.id)),
    );
  if (matches.length < 2) return;
  for (const y of result.rows) {
    const wins = matches.filter((x) => x.rows.find((p) => p.id === y.id).won);
    const losses = matches.filter(
      (x) =>
        x.rows.some((p) => p.won) && !x.rows.find((p) => p.id === y.id).won,
    );
    let streak = 0;
    for (const x of matches.slice().reverse()) {
      if (!wins.includes(x)) break;
      streak++;
    }
    y.rivalry = {
      wins: wins.length,
      losses: losses.length,
      draws: matches.length - wins.length - losses.length,
      streak,
    };
  }
}
module.exports = { build, record, history };
