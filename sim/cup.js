const { play, random } = require("./engine"),
  stats = require("./stats"),
  { profile } = require("./pool"),
  { narrate } = require("./words"),
  z = require("node:zlib");
const speeds = { live: 2500, fast: 625, instant: 0 };
function settings(o, n) {
  if (
    !o ||
    typeof o !== "object" ||
    Array.isArray(o) ||
    typeof o.speed !== "string" ||
    !Object.hasOwn(speeds, o.speed)
  )
    return false;
  return ["cup", ...(n === 2 ? ["friendly"] : ["league"])].includes(o.format);
}
function create(squads, options, id, seed, now) {
  if (
    !settings(options, squads.length) ||
    squads.length < 2 ||
    squads.length > 6 ||
    squads.some((t) => t.picks.length !== 11)
  )
    throw Error("Invalid competition");
  const rng = random(seed),
    teams = squads.map((t) => ({
      id: t.id,
      name: t.name,
      players: t.picks
        .slice()
        .sort((a, b) => a.slot - b.slot)
        .map((p) => profile(p.player, p.pos, t.id + "." + p.slot)),
    }));
  const ids = teams.map((_, i) => i);
  for (let i = ids.length - 1; i; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const c = {
    teams,
    id,
    seed,
    order: ids.slice(),
    format: options.format,
    speed: options.speed,
    queue: [],
    results: [],
    archives: [],
    index: 0,
    byes: [],
    awards: {},
    done: false,
  };
  if (c.format === "league") {
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++)
        c.queue.push({ sides: [ids[i], ids[j]], round: "League" });
  } else if (c.format === "friendly")
    c.queue.push({ sides: ids, round: "Friendly" });
  else bracket(c, ids);
  begin(c, now);
  advance(c, now);
  return c;
}
function bracket(c, ids) {
  const n = ids.length,
    base = 2 ** Math.floor(Math.log2(n));
  const bye = n === base ? 0 : 2 * base - n;
  c.byes = ids.slice(0, bye);
  c.next = c.byes.slice();
  for (let i = bye; i < n; i += 2)
    c.queue.push({
      sides: ids.slice(i, i + 2),
      round: n === 2 ? "Final" : n <= 4 ? "Semi-final" : "Quarter-final",
    });
}
function pair(c, f) {
  return f.sides.map((i) => c.teams[i]);
}
function begin(c, now) {
  const f = c.queue.shift();
  c.current = {
    ...f,
    match: play(
      pair(c, f),
      (c.seed + Math.imul(7919, c.index + 1)) >>> 0,
      c.format === "cup",
      c.id + "-" + c.index,
    ),
  };
  c.start = now;
  c.offset = 0;
  c.index++;
}
function table(c, extra) {
  const rows = c.order.map((i) => ({ i, p: 0, pts: 0, gf: 0, gd: 0, h: 0 }));
  const games = extra ? [...c.results, extra] : c.results;
  const row = (i) => rows.find((x) => x.i === i);
  for (const f of games)
    for (const t of [0, 1]) {
      const r = row(f.sides[t]),
        d = f.score[t] - f.score[1 - t];
      r.p++;
      r.gf += f.score[t];
      r.gd += d;
      r.pts += d > 0 ? 3 : d === 0 ? 1 : 0;
    }
  for (const f of games) {
    const [a, b] = f.sides.map(row);
    if (a.pts === b.pts && a.gd === b.gd && a.gf === b.gf) {
      if (f.score[0] === f.score[1]) {
        a.h++;
        b.h++;
      } else (f.score[0] > f.score[1] ? a : b).h += 3;
    }
  }
  return rows.sort(
    (a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || b.h - a.h,
  );
}
function cursor(c, now) {
  const rate = speeds[c.speed];
  return rate ? c.offset + Math.max(0, now - c.start) / rate : Infinity;
}
function speed(c, value, now) {
  if (c.done || typeof value !== "string" || !Object.hasOwn(speeds, value))
    return false;
  c.offset = cursor(c, now);
  c.start = now;
  c.speed = value;
  advance(c, now);
  return true;
}
function advance(c, now) {
  let changed = false;
  while (!c.done && cursor(c, now) >= c.current.match.elapsed + 1) {
    const f = c.current,
      m = f.match,
      w = m.winner === null ? null : f.sides[m.winner],
      data = stats(pair(c, f), m.events);
    for (const p of Object.values(data.players)) {
      const a = (c.awards[p.id] ??= {
        name: p.name,
        team: f.sides[p.side],
        goals: 0,
        assists: 0,
        stars: 0,
      });
      a.goals += p.goals;
      a.assists += p.assists;
      a.stars += +(p.id === data.potm.id);
    }
    c.results.push({
      round: f.round,
      sides: f.sides,
      score: m.score,
      pens: m.pens,
      winner: w,
      id: m.id,
    });
    c.archives.push(z.deflateSync(JSON.stringify(m)).toString("base64"));
    if (c.format === "cup") {
      c.next.push(w);
      if (!c.queue.length && c.next.length > 1) bracket(c, c.next);
    }
    changed = true;
    if (!c.queue.length) {
      c.done = true;
      c.champion = c.format === "league" ? table(c)[0].i : w;
      break;
    }
    const end = c.start + (m.elapsed + 1 - c.offset) * speeds[c.speed];
    begin(c, end);
  }
  return changed;
}
function report(c, index) {
  if (!Number.isInteger(index) || index < 0 || index >= c.results.length)
    return null;
  const f = c.results[index],
    m = JSON.parse(z.inflateSync(Buffer.from(c.archives[index], "base64")));
  return present(c, { ...f, match: m }, Infinity, true);
}
function present(c, f, time, full = false) {
  const m = f.match,
    events = m.events.filter((e) => e.elapsed <= time),
    s = stats(pair(c, f), events),
    words = narrate({ seed: m.seed, events }, s.players);
  const score = [0, 0],
    log = [],
    tactics = [];
  for (const e of events) {
    if (e.type === "goal") score[e.side]++;
    if (e.type === "own") score[1 - e.side]++;
    if (["build", "protect", "push", "direct"].includes(e.type))
      tactics[e.side] = e.type;
    const major =
      e.xg ||
      [
        "kick",
        "restart",
        "extra",
        "extraRestart",
        "full",
        "shootout",
        "converted",
        "failed",
        "half",
        "interval",
        "yellow",
        "second",
        "red",
        "own",
        "penalty",
        "injury",
        "added",
        "push",
        "protect",
        "direct",
        "build",
        "whistle",
      ].includes(e.type);
    if (
      full ||
      major ||
      (c.speed === "live" &&
        (["through", "cross", "key", "corner"].includes(e.type) ||
          e.i % 17 === 0))
    ) {
      log.push({
        i: e.i,
        minute: e.minute,
        period: e.period,
        type: e.type,
        side: e.side,
        text: words[e.i].text,
        score: score.join("–"),
        xg: e.xg,
      });
    }
  }
  const last = events.at(-1);
  return {
    ...s,
    id: m.id,
    sides: f.sides,
    round: f.round,
    tactics,
    log,
    minute: last.minute,
    period: last.period,
    phase: last.type,
    complete: full || last.type === "full",
    ...(full || last.type === "full"
      ? {
          seed: c.done ? m.seed : undefined,
          winner: m.winner,
          version: m.version,
        }
      : {}),
  };
}
function view(c, now) {
  const match = present(
    c,
    c.current,
    c.done ? Infinity : cursor(c, now),
    c.done,
  );
  const award = (k) => Object.values(c.awards).sort((a, b) => b[k] - a[k])[0];
  return {
    id: c.id,
    format: c.format,
    speed: c.speed,
    done: c.done,
    champion: c.champion,
    teams: c.teams.map((t) => t.name),
    results: c.results,
    queue: c.queue,
    byes: c.byes,
    match,
    table:
      c.format === "league"
        ? table(
            c,
            c.done
              ? null
              : { sides: match.sides, score: match.totals.map((t) => t.goals) },
          )
        : null,
    awards: c.done ? ["goals", "assists", "stars"].map(award) : null,
  };
}
function valid(c) {
  try {
    if (
      !c ||
      !Array.isArray(c.teams) ||
      !settings(c, c.teams.length) ||
      !Array.isArray(c.queue) ||
      !Array.isArray(c.results) ||
      !Array.isArray(c.archives) ||
      c.archives.length !== c.results.length ||
      !Number.isFinite(c.offset) ||
      !Number.isFinite(c.start) ||
      !c.current?.match?.events?.length ||
      !c.teams.every((t) => t.players.length === 11)
    )
      return false;
    if (
      c.queue.some(
        (f) =>
          !Array.isArray(f.sides) ||
          f.sides.length !== 2 ||
          !f.sides.every((i) => c.teams[i]),
      )
    )
      return false;
    present(c, c.current, Infinity, true);
    c.results.forEach((f, i) => {
      const r = report(c, i);
      if (r.id !== f.id || r.totals.some((t, j) => t.goals !== f.score[j]))
        throw Error("Inconsistent result");
    });
    return true;
  } catch {
    return false;
  }
}
module.exports = {
  valid,
  create,
  settings,
  advance,
  speed,
  view,
  report,
  table,
};
