const { randomUUID } = require("node:crypto");
const auction = require("./auction");
const controls = require("../controls");
const presets = {
  Video: {
    budget: 1000,
    penalty: "Enabled",
    pace: "Normal",
    style: "Competitive",
    squadFormat: "Full XI",
  },
  Casual: {
    budget: 1000,
    penalty: "Enabled",
    pace: "Relaxed",
    style: "Casual",
    squadFormat: "Full XI",
  },
  Rapid: {
    budget: 1000,
    penalty: "Enabled",
    pace: "Rapid",
    style: "Competitive",
    squadFormat: "Quick 5",
  },
};
function begin(r, d, again) {
  if (
    r.brief ||
    r.status !== (again ? "finished" : "lobby") ||
    (again && d.match !== r.game?.token)
  )
    return "Stale auction start";
  const count = again ? r.game.bots?.length || 0 : (d.practice ?? 0);
  const style = again ? r.game.botStyle : d.strategy;
  if (
    !Number.isInteger(count) ||
    count < 0 ||
    count > 5 ||
    (count &&
      (r.players.length !== 1 ||
        !["Mixed", "Patient", "Balanced", "Stars"].includes(style)))
  )
    return "Invalid practice options";
  if (
    r.players.length + count < 2 ||
    r.players.length + count > 6 ||
    r.players.some((x) => !x.online)
  )
    return "Need all managers online";
  if (
    Object.entries(auction.choices).some(([k, v]) => !v.includes(r.options[k]))
  )
    return "Invalid settings";
  // Keep one previous inventory and visible set private during play.
  const previous = again
    ? {
        o: r.game.o,
        seen: auction.visibleIds(r.game),
        groups: r.game.groups.map(({ slot, index, lots }) => ({
          slot,
          index,
          lots,
        })),
      }
    : null;
  const bots = Array.from({ length: count }, (_, i) => {
    const ai =
      style === "Mixed" ? ["Balanced", "Stars", "Patient"][i % 3] : style;
    return {
      id: randomUUID(),
      name: "AI " + (i + 1) + " · " + ai,
      ai,
      online: true,
      ready: true,
    };
  });
  r.game = null;
  r.status = "lobby";
  r.deadline = null;
  r.pause = null;
  r.pauses = 0;
  r.brief = { previous, bots, style: count ? style : null, again };
  reset(r);
}
function reset(r) {
  const b = r.brief;
  if (!b) return;
  Object.assign(b, { id: randomUUID(), launch: null, page: {}, ready: {} });
  for (const p of r.players) b.page[p.id] = b.again ? 6 : 1;
}
function snapshot(r, p) {
  const b = r.brief;
  if (!b) return;
  return {
    id: b.id,
    again: b.again,
    page: b.page[p.id],
    progress: { ...b.page },
    launch: b.launch,
    ready: Object.keys(b.ready),
    bots: b.bots.length,
  };
}
function eligible(r) {
  return (
    r.players.length + r.brief.bots.length >= 2 &&
    r.players.every((p) => p.online && r.brief.ready[p.id])
  );
}
function act(r, p, d, now) {
  const b = r.brief;
  if (!b || d.id !== b.id || b.launch || !p.online)
    return "Walkthrough closed or out of date";
  const page = b.page[p.id];
  if (d.action === "page") {
    if (
      !Number.isInteger(d.page) ||
      d.page < 1 ||
      d.page > 6 ||
      (d.page !== 1 && Math.abs(d.page - page) !== 1)
    )
      return "Review each step in order";
    b.page[p.id] = d.page;
    delete b.ready[p.id];
  } else if (d.action === "ready") {
    if (page !== 6 || typeof d.value !== "boolean")
      return "Finish the walkthrough first";
    if (d.value) b.ready[p.id] = true;
    else delete b.ready[p.id];
  } else if (p.id !== r.hostId) return "Host only";
  else if (d.action === "edit") delete r.brief;
  else if (d.action === "launch" && eligible(r)) b.launch = now + 3000;
  else return "Waiting for all managers";
}
function cancel(r) {
  if (r.brief?.launch) {
    r.brief.launch = null;
    r.brief.id = randomUUID();
  }
}
function tick(r, now) {
  const b = r.brief;
  if (!b?.launch || now < b.launch) return false;
  if (!eligible(r)) {
    cancel(r);
    return true;
  }
  const g = auction.start(
    r.options,
    [...r.players, ...b.bots],
    b.launch,
    undefined,
    b.id,
    b.previous,
  );
  if (b.bots.length) {
    g.bots = b.bots;
    g.ai = Object.fromEntries(b.bots.map((p) => [p.id, p.ai]));
    g.botStyle = b.style;
  }
  g.deadline = b.launch;
  auction.advance(g, b.launch);
  delete r.brief;
  r.status = "playing";
  r.game = g;
  r.deadline = g.deadline;
  return true;
}
function command(r, p, d, now) {
  const g = r.game;
  if (
    r.options.mode !== "auction" ||
    r.status !== "playing" ||
    !g ||
    g.phase !== "play" ||
    p.id !== r.hostId ||
    d.match !== g.token ||
    d.nonce !== g.nonce ||
    d.revision !== (g.revision || 0) ||
    (!r.pause && now >= g.deadline)
  )
    return "Control unavailable or stale";
  if (d.action === "pace") {
    if (
      !Number.isInteger(d.ms) ||
      d.ms < 3500 ||
      d.ms > 10500 ||
      d.ms === (g.nextSpeed ?? g.speed ?? auction.times[g.o.pace])
    )
      return "Choose a different duration from 3.5 to 10.5 seconds";
    g.nextSpeed = d.ms;
  } else if (
    d.action === "pause"
      ? !controls.pause(r, now)
      : d.action === "resume"
        ? !controls.resume(r, now)
        : true
  )
    return "Clock control unavailable";
  record(g, d.action, now, d.action === "pace" ? d.ms : undefined);
}
function record(g, action, at, ms) {
  g.revision = (g.revision || 0) + 1;
  (g.actions ??= []).push({ lot: g.round, at, action, ms });
}
module.exports = {
  presets,
  begin,
  reset,
  snapshot,
  act,
  cancel,
  tick,
  command,
  record,
};
