const test = require("node:test"),
  assert = require("node:assert/strict");
const flow = require("../games/auctionFlow"),
  a = require("../games/auction");
const people = Array.from({ length: 3 }, (_, i) => ({
  id: "p" + i,
  online: true,
}));
function room() {
  const r = {
    options: { mode: "auction", era: "Current", ...flow.presets.Video },
    players: people,
    hostId: "p0",
    status: "lobby",
  };
  assert(!flow.begin(r, {}, false));
  return r;
}
function launch(r) {
  for (const p of r.players) {
    const act = (d) => flow.act(r, p, { id: r.brief.id, ...d }, 1);
    assert(act({ action: "page", page: 6 }));
    for (let page = 2; page <= 6; page++)
      assert(!act({ action: "page", page }));
    assert(!act({ action: "ready", value: true }));
  }
  assert(!flow.act(r, people[0], { action: "launch", id: r.brief.id }, 10));
  assert(!flow.tick(r, 3009) && !r.game);
  assert(flow.tick(r, 3010) && !flow.tick(r, 3011));
  return r.game;
}
test("Third seat gets a single confirmed award, rematch invalidates old state", () => {
  const r = room(),
    old = r.brief.id;
  flow.reset(r);
  assert(flow.act(r, people[0], { id: old, action: "page", page: 2 }, 1));
  const g = launch(r);
  for (const p of people.slice(0, 2)) {
    const lot = { nonce: g.nonce, player: a.current(g).lots[g.j] };
    assert.equal(a.claim(g, p.id, lot, g.start + 1), null);
    assert(a.claim(g, p.id, lot, g.start + 1));
    if (!g.awards.length) a.advance(g, g.deadline);
  }
  const v = a.view(g);
  assert.equal(v.awards.length, 1);
  assert.equal(v.awards[0].owner, "p2");
  assert.equal(g.board[2].cash, 1000 - v.floor);
  assert.equal(
    new Set(g.board.flatMap((b) => b.picks.map((p) => p.id))).size,
    3,
  );
  while (g.phase !== "finished") a.advance(g, g.deadline);
  r.status = "finished";
  assert(flow.begin(r, { match: "other" }, true));
  assert(!flow.begin(r, { match: g.token }, true));
  assert(flow.begin(r, { match: g.token }, true));
  assert.deepEqual(r.brief.ready, {});
  assert.equal(r.brief.page.p0, 6);
});
test("Next-lot speed preserves price, deadline, restored state and pause boundary", () => {
  const r = room(),
    g = launch(r),
    t = g.deadline - 1;
  const price = a.price(g, t);
  const cmd = (action, revision, ms) =>
    flow.command(
      r,
      people[0],
      { nonce: g.nonce, match: g.token, action, revision, ms },
      t,
    );
  assert(cmd("pace", 0, 3499) && cmd("pace", 0, "6000"));
  assert(!cmd("pace", 0, 4567) && cmd("pace", 0, 5000));
  assert.equal(g.deadline, t + 1);
  assert.equal(a.price(g, t), price);
  assert(!cmd("pause", 1));
  assert(
    !flow.command(
      r,
      people[0],
      { nonce: g.nonce, match: g.token, action: "resume", revision: 2 },
      t + 5000,
    ),
  );
  assert.equal(g.deadline, t + 5001);
  a.advance(g, g.deadline);
  a.advance(g, g.deadline);
  assert.equal(g.deadline - g.start, 5467);
  assert(a.validate(JSON.parse(JSON.stringify(g)), people));
});
test("Seeded XI scheduler separates the two CB groups without separating their offers", () => {
  for (let seed = 0; seed < 500; seed++) {
    const g = a.start({}, people, 0, undefined, "id", null, seed);
    assert.equal(g.groups.length, 11);
    assert(
      g.groups.every(
        (t, i) => t.slot !== g.groups[i - 1]?.slot && t.lots.length === 2,
      ),
    );
  }
});
