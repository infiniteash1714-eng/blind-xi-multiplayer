// Build an isolated saved game with a goal and a shootout for browser resume tests.
const pools = require("../players"),
  cup = require("../sim/cup"),
  { roles } = require("./fixtures"),
  { jsonStore } = require("../storage"),
  crypto = require("node:crypto");
const players = ["Home", "Away"].map((name, i) => ({
  name,
  id: String(i),
  secret: crypto.randomBytes(24).toString("hex"),
  sockets: [],
}));
const rounds = roles.map((pos, slot) => ({
  pos,
  slot,
  order: ["0", "1"],
  picks: [
    { player: "0", card: 0 },
    { player: "1", card: 1 },
  ],
  cards: pools[pos].slice(
    pos === "CB" && slot === 3 ? 6 : 0,
    pos === "CB" && slot === 3 ? 12 : 6,
  ),
}));
const teams = players.map(({ name, id }, i) => ({
  name,
  id,
  picks: rounds.map((r) => ({ slot: r.slot, pos: r.pos, player: r.cards[i] })),
}));
let c;
for (let seed = 1; seed <= 500; seed++) {
  c = cup.create(teams, { format: "cup", speed: "live" }, "demo", seed, 0);
  const events = c.current.match.events;
  if (
    events.some((e) => e.type === "goal") &&
    events.some((e) => e.type === "converted")
  )
    break;
  if (seed === 500) throw Error("Scenario missing");
}
const event = c.current.match.events.find((e) => e.type === process.argv[2]);
c.start = Date.now() - event.elapsed * 2500;
jsonStore(process.env.DATA_DIR).save({
  ABCDEF: {
    code: "ABCDEF",
    hostId: "0",
    players,
    rounds,
    index: 11,
    status: "finished",
    options: { mode: "xi" },
    cup: c,
  },
});
