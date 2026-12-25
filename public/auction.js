let watchingTeam, frame, submitted;
function watchAuction(code) {
  socket.emit("watchAuction", { code: code.trim() }, (res) => {
    if (!res.ok) {
      history.replaceState(null, "", "/");
      landing();
      warn(res.error);
      return;
    }
    history.replaceState(null, "", "/?watch=" + res.code);
  });
}
socket.on("watchEnded", () => {
  history.replaceState(null, "", "/");
  room = null;
  landing();
  warn("Auction closed");
});
function auctionGuide(o) {
  return (
    '<section class="guide">One signing per slot. ' +
    (o.penalty === "Disabled"
      ? "Extra lots where available. Empty slots receive a completion pick at the floor."
      : (o.style === "Competitive"
          ? "One fewer lot than managers"
          : "One lot per manager") +
        ". Miss out and receive a lower-tier penalty at the floor.") +
    " Future floors stay reserved. Best balanced team wins.</section>"
  );
}
const money = (x) => "$" + fmt(x) + "M";
function face(p) {
  const initials = p.name
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("");
  return `<span class="ra-face" aria-hidden="true">${esc(initials)}${p.photo ? `<img alt="" referrerpolicy="no-referrer" src="${esc(p.photo.url)}" onerror="this.remove()">` : ""}</span>`;
}
function credits(p) {
  const a = p.photo;
  return a
    ? `<a href="${esc(a.source)}" target="_blank" rel="noopener">Photo · ${esc(a.author)}</a> · <a target="_blank" rel="noopener" href="${esc(a.link)}">${esc(a.license)}</a>`
    : "";
}
function bid(nonce) {
  const g = room.game;
  if (
    !socket.connected ||
    g.nonce !== nonce ||
    submitted === nonce ||
    g.phase !== "play" ||
    room.pause
  )
    return;
  submitted = nonce;
  socket
    .timeout(4000)
    .emit("claim", { ...session, nonce, player: g.player.id }, (err, r) => {
      if (submitted === nonce) submitted = null;
      if (err || !r?.ok)
        warn(err ? "Check the sales log for confirmation" : r.error);
    });
}
function tickAuction() {
  const button = document.getElementById("ra-claim");
  if (!button || !room?.game) return;
  const g = room.game,
    now = room.pause?.at ?? Date.now() + offset;
  const left = Math.max(0, g.deadline - now);
  const price = Math.max(
    g.floor,
    Math.ceil(
      g.open - ((g.open - g.floor) * Math.max(0, now - g.start)) / g.fall,
    ),
  );
  const me = g.board.find((x) => x.id === room.me);
  const reason = !me
    ? "Spectating"
    : room.pause
      ? "Paused"
      : !socket.connected
        ? "Reconnecting…"
        : !left
          ? "Closed"
          : submitted === g.nonce
            ? "Claiming…"
            : me.picks.length > g.i
              ? "Slot filled"
              : me.cash - g.hold < price
                ? "Wait for " + money(me.cash - g.hold)
                : "";
  button.disabled = !!reason;
  button.textContent = reason || "Claim player";
  document.getElementById("ra-price").textContent = money(price);
  document.getElementById("ra-time").textContent =
    (left / 1000).toFixed(1) + "s";
  document.getElementById("ra-track").style.transform =
    "scaleX(" + Math.min(1, left / (g.fall + 900)) + ")";
  const live = document.getElementById("ra-live");
  if (live.dataset.second !== String(Math.floor(left / 1000))) {
    live.dataset.second = Math.floor(left / 1000);
    live.textContent = money(price) + ", " + button.textContent;
  }
  frame = requestAnimationFrame(tickAuction);
}
function selectTeam(id) {
  watchingTeam = id;
  renderAuction();
}
function field(b, slots) {
  const lines =
    slots.length === 5
      ? [[3], [2, 4], [1], [0]]
      : [[9, 10, 8], [6, 7], [5], [4, 2, 3, 1], [0]];
  return `<div class="ra-field">${join(
    lines,
    (line) =>
      `<div>${join(line, (i) => {
        const x = b.picks.find((p) => p.index === i);
        return x
          ? `<div class="ra-kit">${face(x.p)}<b>${esc(x.p.name)}</b>${x.slot} · ${x.value} · ${money(x.cost)}</div>`
          : `<div class="ra-kit"><span class="ra-empty">${slots[i]}</span></div>`;
      })}</div>`,
  )}</div>`;
}
function summary(b) {
  const list = b.picks.filter((x) => x.kind === "Claim");
  const best = (a, f) => a.slice().sort((x, y) => f(y) - f(x))[0];
  return `<h3>${esc(nameOf(b.id))} · ${b.total.toFixed(2)}</h3>
 <p>${Object.entries(b.breakdown)
   .map(([s, v]) => s + " " + v.toFixed(1))
   .join(" · ")}</p>
 <p>Spent ${money(room.options.budget - b.cash)} · Left ${money(b.cash)}</p>
 ${join(
   [
     ["Top player", best(b.picks, (x) => x.value)],
     ["Best value", best(list, (x) => x.value / x.cost)],
     ["Most expensive", best(b.picks, (x) => x.cost)],
     ["Highest cost per point", best(list, (x) => x.cost / x.value)],
   ],
   ([label, x]) =>
     x
       ? `<div class="ra-row">${label}<b>${esc(x.p.name)} · ${money(x.cost)}</b></div>`
       : "",
 )}`;
}
function renderAuction() {
  cancelAnimationFrame(frame);
  const g = room.game,
    o = room.options,
    slots =
      o.squadFormat === "Quick 5" ? ["GK", "DEF", "MID", "ATT", "FLEX"] : roles;
  const me = g.board.find((x) => x.id === room.me),
    team = g.board.find((x) => x.id === watchingTeam) || me || g.board[0];
  const end = g.phase === "finished",
    p = g.player,
    sale = g.sale;
  const leaders = g.board.filter(
    (b) => b.total === g.board[0].total && b.cash === g.board[0].cash,
  );
  const buttons = join(
    g.board,
    (b, i) =>
      `<button aria-pressed="${b === team}" onclick="selectTeam('${b.id}')"><span>${end ? g.board.findIndex((x) => x.total === b.total && x.cash === b.cash) + 1 + ". " : ""}${esc(nameOf(b.id))}${b === me ? " · You" : ""}${room.players.find((x) => x.id === b.id).online ? "" : " · Away"}</span><strong>${money(b.cash)}</strong><small>${b.picks.length}/${slots.length} signed</small><small>${b.total ? b.total.toFixed(2) + " pts" : "—"}</small></button>`,
  );
  const decision =
    g.phase === "play"
      ? `<div class="ra-meter"><div id="ra-track"></div></div><div class="ra-row">Floor ${money(g.floor)} <b id="ra-time"></b></div>
 <button disabled id="ra-claim" onclick="bid('${g.nonce}')">Claim player</button><span class="ra-sr" role="status" id="ra-live"></span>
 ${me ? `<small>You have ${money(me.cash)} · ${money(g.hold)} reserved</small>` : ""}`
      : `<div class="ra-sold" role="status">${sale ? "SOLD · " + esc(nameOf(sale.owner)) : "UNSOLD"}</div>${join(g.awards || [], (x) => `<div>${x.kind} · ${esc(nameOf(x.owner))} gets ${esc(g.board.find((b) => b.id === x.owner).picks.at(-1).p.name)} · ${money(x.cost)}</div>`)}`;
  const stage = end
    ? `<div class="ra-win"><small>FINAL RANKING · BALANCED XI</small><h2>${leaders.map((b) => esc(nameOf(b.id))).join(" & ")} ${leaders.length > 1 ? "draw" : "wins"}</h2><strong>${g.board[0].total.toFixed(2)}</strong><p>70% average · 15% weakest line · 15% lowest player. Cash breaks ties.</p>${back()}</div>${summary(team)}`
    : g.phase === "intro"
      ? `<div class="ra-win"><small>OPENING POSITION</small><h2>${g.slot}</h2>Start with ${money(o.budget)}${auctionGuide(o)}</div>`
      : `<div class="ra-row"><b>LOT ${String(g.round).padStart(2, "0")} / ${g.slot}</b><span>Offer ${g.j + 1} of ${g.opportunities}</span></div>
 <div class="ra-art"><span>${g.slot}</span>${face(p)}<b>${p.rating}<small>OVR</small></b></div>
 <h2>${esc(p.name)}</h2><div>${[p.pos, ...p.secondary].join(" / ")} · ${esc(p.nation)} · ${esc(p.club)} · ${p.period || p.era}${roles.includes(g.slot) && g.slot !== p.pos ? " · −2 fit" : ""}</div>
 <div id="ra-price">${money(sale?.cost ?? g.floor)}</div>${decision}
 <p>Group ${g.i + 1}/${slots.length} · Next ${g.next || "results"} · ${o.penalty === "Enabled" ? "Penalty" : "Completion"} ${money(g.floor)}</p>
 <small>First valid claim received by the server wins. Network delay counts.</small><div class="ra-credit">${credits(p)}</div>`;
  const picks = g.board.flatMap((b) => b.picks).sort((a, b) => b.lot - a.lot);
  document.querySelector("#app").innerHTML = `<div class="ra">
 <div class="ra-head"><b>REVERSE AUCTION</b><span>${o.era} / ${o.squadFormat} / ${o.pace}</span><span>${room.code} ${me ? "" : ' · Spectating <a href="/">Exit</a>'} ${room.hostId === room.me ? '<button onclick="endRoom()">End room</button>' : ""}</span></div>
 <div class="ra-grid"><section class="ra-managers"><h3>${end ? "Standings" : "Managers"}</h3>${buttons}<h3>Sales log</h3>${join(picks.slice(0, 5), (x) => `<div class="ra-row"><span>${esc(x.p.name)}<small>${esc(nameOf(x.owner))} · ${x.kind}</small></span><b>${money(x.cost)}</b></div>`) || "No signings yet"}</section>
 <section class="ra-stage">${stage}</section>
 <section class="ra-squad"><h3>${esc(nameOf(team.id))} · Squad</h3>${field(team, slots)}
 ${join(team.picks, (x) => `<div class="ra-row"><span>${x.slot} · ${esc(x.p.name)}<small>${x.kind} · ${x.p.rating} OVR ${x.loss ? "−2 secondary" : "· full fit"}</small></span><b>${money(x.cost)}</b></div>`)}
 <details><summary>Photo credits</summary>${join(team.picks, (x) => (credits(x.p) ? esc(x.p.name) + " · " + credits(x.p) + "<br>" : ""))}</details></section></div></div>`;
  tickAuction();
}
