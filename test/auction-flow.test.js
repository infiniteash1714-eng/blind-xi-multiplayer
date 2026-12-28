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
test("Settings reset confirmation, host loss cancels countdown and transfers authority",()=>{
 const r=structuredClone(room())
 const [host,second]=r.players
 const id=r.brief.id
 for(const p of r.players){
  for(let page=2;page<=6;page++)assert(!flow.act(r,p,{id,action:'page',page},1))
  assert(!flow.act(r,p,{id,action:'ready',value:true},1))
 }
 const spectator=flow.snapshot(r,{id:'spectator'})
 assert.equal(spectator.page,undefined)
 assert.equal(spectator.ready.length,3)
 assert(!flow.act(r,host,{id,action:'launch'},100))
 host.online=false;host.offlineSince=101
 assert(flow.tick(r,3101))
 assert(!r.game&&!r.brief.launch)
 assert(require('../controls').maintain(r,60102))
 assert.equal(r.hostId,second.id)
 host.online=true
 assert(flow.act(r,host,{id:r.brief.id,action:'launch'},60103))
 r.options.budget=500
 flow.reset(r)
 assert.equal(flow.snapshot(r,second).ready.length,0)
 assert(flow.act(r,second,{id,action:'ready',value:true},60104))
 assert(!flow.act(r,second,{id:r.brief.id,action:'edit'},60105))
 assert(!flow.tick(r,70000))
})
test('Speed and claim ordering, replay actions and unique award projection',()=>{
 for(const first of ['pace','claim']){
 const r=room(),g=launch(r)
 const cmd={action:'pace',match:g.token,nonce:g.nonce,revision:0,ms:3500}
 const now=g.start+100
 const before=a.price(g,now)
 if(first==='pace')assert(!flow.command(r,people[0],cmd,now))
 assert(!a.claim(g,people[0].id,{player:a.current(g).lots[g.j],nonce:g.nonce},now))
 assert.equal(g.sale.cost,before)
 assert(flow.command(r,people[0],cmd,now))
 a.advance(g,g.deadline)
 assert.equal(a.view(g).fall,first==='pace'?3500:6500)
 assert(flow.command(r,people[0],cmd,g.start))
 while(g.phase!=='finished')a.advance(g,g.deadline)
 const replay=a.view(g).replay
 assert.equal(replay.actions?.length||0,first==='pace'?1:0)
 assert.equal(replay.events[0].sale.cost,before)
 }
})
test("guest progress is a copy, and changing settings invalidates the entire tutorial", () => {
  const r=room(), id=r.brief.id;
  assert(!flow.act(r, people[1], {id,action:"page",page:2}, 1));
  const view=flow.snapshot(r, people[0]);
  assert.deepEqual(view.progress,{p0:1,p1:2,p2:1});
  view.progress.p1=6;
  assert.equal(r.brief.page.p1,2);
  assert(flow.act(r,people[1],{id,action:"ready",value:true},2));
  assert(flow.act(r,people[1],{id,action:"launch"},3));
  flow.reset(r);
  assert.notEqual(r.brief.id,id);
  assert.equal(r.brief.page.p1,1);
  assert(flow.act(r,people[1],{id,action:"page",page:2},4));
});
