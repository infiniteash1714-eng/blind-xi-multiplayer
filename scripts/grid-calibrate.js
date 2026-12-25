// Reproducible complete-board and knowledge-profile calibration. No live rooms.
const engine = require("../games/ticTacToe"),
  { criteria } = require("../data/tictactoe.json");
const { generate, describe, match } = engine;
const seed = 24122026;
const levels = { Casual: 25000, Standard: 50000, Expert: 25000 };
const thresholds = { casual: 84, regular: 70, enthusiast: 57, historian: 42 };
const output = { seed, thresholds };
let state = seed;
const rand = () =>
  (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const names = (a) => a.map((k) => criteria[k].label);
for (const [level, count] of Object.entries(levels)) {
  const signatures = new Set(),
    history = [],
    times = [],
    patterns = {},
    profile = {};
  for (const group of Object.keys(thresholds))
    profile[group] = { open: 0, solves: 0, full: 0 };
  const stats = (output[level] = {
    count,
    accepted: 0,
    failed: 0,
    draws: 0,
    candidates: 0,
    matched: 0,
    protected: 0,
    strong: 0,
    obscure: 0,
    bands: [0, 0, 0],
    mean: 0,
    patterns,
    profile,
  });
  for (let index = 0; index < count; index++) {
    const s = (seed + Math.imul(index, 2654435761)) >>> 0;
    const now = performance.now();
    let g;
    try {
      g = generate(level, history, s);
    } catch (e) {
      stats.failed++;
      stats.firstFailure ??= { s, error: e.message };
      continue;
    }
    times.push(performance.now() - now);
    const { grid, bands, mean, strong } = describe(g);
    stats.draws += g.trials.draws;
    stats.candidates += g.trials.attempts;
    stats.accepted++;
    if (history.includes(g.signature)) throw Error("history");
    history.push(g.signature);
    if (history.length > 12) history.shift();
    signatures.add(g.signature);
    stats.mean += mean;
    stats.strong += strong;
    stats.obscure += grid.filter((c) => c.best < 33).length;
    stats.matched += +match(grid.map((c) => c.ids));
    const freq = new Map();
    for (const c of grid)
      for (const id of c.ids) freq.set(id, (freq.get(id) || 0) + 1);
    stats.protected += +grid.every((c) =>
      c.ids.some((id) => freq.get(id) === 1),
    );
    bands.forEach((n, i) => (stats.bands[i] += n));
    patterns[bands] = (patterns[bands] || 0) + 1;
    const example = {
      index,
      rows: names(g.rows),
      cols: names(g.cols),
      mean,
      bands,
    };
    if (!stats.min || mean < stats.min.mean) stats.min = example;
    if (!stats.max || mean > stats.max.mean) stats.max = example;
    if (
      !stats.example &&
      Math.abs(mean - { Casual: 3.1, Standard: 5.9, Expert: 8.45 }[level]) <
        0.15 &&
      (level !== "Standard" || bands.join() === "2,5,2")
    )
      stats.example = example;
    // One latent familiarity draw per player across all squares. Try the least flexible square first.
    const latent = new Map();
    for (const c of grid)
      for (const { id } of c.ranked)
        if (!latent.has(id)) latent.set(id, rand());
    for (const [group, threshold] of Object.entries(thresholds)) {
      const results = profile[group];
      const known = grid.map((c) =>
        c.ranked
          .filter(
            (x) =>
              latent.get(x.id) <
              0.96 / (1 + Math.exp((threshold - x.value) / 8)),
          )
          .map((x) => x.id),
      );
      results.open += known.filter((a) => a.length).length;
      const used = new Set();
      for (const options of known.sort((a, b) => a.length - b.length)) {
        const pick = options.find((id) => !used.has(id));
        if (pick) used.add(pick);
      }
      results.solves += used.size;
      results.full += +(used.size === 9);
    }
  }
  stats.mean /= stats.accepted;
  stats.unique = signatures.size;
  times.sort((a, b) => a - b);
  stats.timeMs = {
    mean: times.reduce((a, b) => a + b, 0) / times.length,
    median: times[Math.floor(times.length * 0.5)],
    p95: times[Math.floor(times.length * 0.95)],
    p99: times[Math.floor(times.length * 0.99)],
  };
  console.error(level, stats.accepted, stats.failed, stats.mean, stats.unique);
  if (
    stats.accepted !== count ||
    stats.protected !== count ||
    stats.matched !== count ||
    stats.obscure ||
    stats.timeMs.p99 > 30
  )
    process.exitCode = 1;
}
console.log(JSON.stringify(output, null, 2));
