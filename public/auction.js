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
  const n = Math.max(2, room.players.length),
    off = o.penalty === "Disabled",
    hard = o.style === "Competitive";
  return (
    '<section class="guide">One signing per slot. ' +
    (off
      ? "Two extra offers beyond the manager count. If you miss them all, we hold the floor for a completion signing at full time. No penalties."
      : (hard ? "One fewer offer than managers" : "One offer per manager") +
        " (" +
        (hard ? n - 1 : n) +
        " in a " +
        n +
        "-seat room). Miss out and a " +
        (hard ? "typically lower-rated" : "typically closer-rated") +
        " player joins at the floor as a penalty.") +
    " Future floors stay reserved. First valid claim received by the server wins. Network delay counts. Highest balanced score wins.</section>"
  );
}
function practicePanel() {
  return `<div class="ra-practice"><b>Solo practice</b><p>Learn the same rules against AI. This option closes when a friend joins.</p>
 <label>Opponents <select id="ai-count">${join([1, 2, 3, 4, 5], (i) => `<option ${i === 2 ? "selected" : ""}>${i}</option>`)}</select></label>
 <label>Style <select id="ai-style">${join(["Mixed", "Balanced", "Stars", "Patient"], (v) => "<option>" + v + "</option>")}</select></label>
 <button class="action" onclick="request('start',{practice:+document.getElementById('ai-count').value,strategy:document.getElementById('ai-style').value})">Start practice tutorial →</button></div>`;
}
let cueKey = "",
  restored = false,
  receipt = null,
  indicator = "";
socket.on("disconnect", () => {
  if (room?.options.mode === "auction") restored = true;
});
function cue(type, key) {
  if (
    !sound ||
    !audio ||
    audio.state !== "running" ||
    cueKey === key ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  cueKey = key;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  osc.frequency.value = {
    reveal: 420,
    sold: 760,
    outbid: 220,
    floor: 520,
    penalty: 150,
    winner: 900,
  }[type];
  gain.gain.setValueAtTime(0.045, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(t + 0.18);
}
function feedback(msg) {
  indicator = msg;
  const el = document.getElementById("ra-feedback");
  if (el) el.textContent = msg;
}
function reconcile(g) {
  if (restored) {
    indicator = "Reconnected · state restored";
    restored = false;
  } else if (receipt?.nonce !== g.nonce) indicator = "";
  if (receipt && receipt.nonce !== g.nonce) {
    receipt = null;
    submitted = null;
  }
  if (g.phase === "reveal") {
    const mine = g.sale?.owner === room.me;
    const missed = g.awards?.some((x) => x.owner === room.me);
    if (mine) indicator = "Accepted · " + money(g.sale.cost);
    else if (receipt)
      indicator = g.sale
        ? "Outbid · " + nameOf(g.sale.owner) + " won at " + money(g.sale.cost)
        : "Closed without a sale";
    cue(mine ? "sold" : missed ? "penalty" : "outbid", g.nonce + "result");
    submitted = null;
  } else if (g.phase === "play") {
    if (receipt?.checking && receipt.snapshot !== g) {
      submitted = null;
      receipt = null;
      indicator = "State restored · lot still open";
    }
    cue("reveal", g.nonce);
  } else if (g.phase === "finished") cue("winner", g.match + "end");
}
const money = (x) => "$" + fmt(x) + "M";
function face(p) {
  return playerImage(p.name, "ra-face", window.footballPhotos?.auction[p.id] || p.photo?.url);
}
function credits(p) {
  if (window.footballPhotos?.auction[p.id]) return creditLink();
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
  const requestId = Array.from(crypto.getRandomValues(new Uint32Array(3))).join(
    "-",
  );
  const ticket = (receipt = { nonce, requestId });
  feedback("Claim sent · awaiting server");
  socket.timeout(2200).emit(
    "claim",
    {
      ...session,
      nonce,
      requestId,
      manager: room.me,
      lot: g.lot,
      match: g.match,
      version: g.version,
      player: g.player.id,
    },
    (err, r) => {
      if (
        receipt !== ticket ||
        room?.game?.nonce !== nonce ||
        room.game.phase !== "play"
      )
        return;
      if (err || r?.ok) {
        ticket.snapshot = room.game;
        ticket.checking = true;
        feedback(
          err
            ? "Timed out · reconciling with server…"
            : "Accepted · " + money(r.sale.cost),
        );
        if (socket.connected) socket.emit("auctionSync", session);
      } else {
        submitted = null;
        if (r.error.includes("closed")) {
          ticket.snapshot = room.game;
          ticket.checking = true;
          feedback("Checking winner…");
          socket.emit("auctionSync", session);
        } else {
          receipt = null;
          feedback("Rejected · " + r.error);
        }
      }
    },
  );
}
function tickAuction() {
  const button = document.getElementById("ra-claim");
  if (!button || !room?.game) return;
  const g = room.game,
    now = room.pause?.at ?? Date.now() + offset;
  const left = Math.max(0, g.deadline - now);
  const resume = document.getElementById("autoResume");
  if (resume && room.pause)
    resume.textContent = Math.max(
      0,
      Math.ceil((room.pause.until - Date.now() - offset) / 1000),
    );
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
            : me.filled
              ? "Slot filled"
              : me.cash - me.locked - g.hold < price
                ? "Wait for " + money(me.cash - me.locked - g.hold)
                : "";
  const stage = button.closest(".ra-stage");
  stage.classList.toggle("urgent", left < 2100);
  stage.classList.toggle("affordable", !reason);
  if (left <= 1600) cue("floor", g.nonce + "floor");
  if (me) {
    document.getElementById("ra-after").textContent = me.filled
      ? "Signed"
      : price <= me.cash - me.locked - g.hold
        ? money(me.cash - price)
        : "Over cap";
  }
  const debug = document.querySelector("#ra-debug");
  if (debug)
    debug.textContent =
      money(price) +
      " · Floor " +
      money(g.floor) +
      " · " +
      (left / 1000).toFixed(1) +
      "s remaining";
  button.disabled = !!reason;
  button.textContent = reason || "Claim player";
  document.getElementById("ra-price").textContent = money(price);
  document.getElementById("ra-time").textContent =
    (price === g.floor ? "FLOOR • " : "") + (left / 1000).toFixed(1) + "s";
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
       ? `<div class="ra-row">${face(x.p)}${label}<b>${esc(x.p.name)} · ${money(x.cost)}</b></div>`
       : "",
 )}`;
}
function ledger(g, team, slots, end) {
  const picks = g.board.flatMap((b) => b.picks);
  const lines = Object.entries(team.breakdown).sort((a, b) => b[1] - a[1]);
  const best = (a, f) => a.reduce((m, x) => (!m || f(x) > f(m) ? x : m), null);
  const signed = picks.filter((x) => x.kind === "Claim");
  const marks = [
    ["Quality", best(g.board, (b) => b.total)],
    ["Spent", best(g.board, (b) => -b.cash)],
    ["Cash", best(g.board, (b) => b.cash)],
  ];
  const awards = [
    ["Record", best(signed, (x) => x.cost)],
    ["Value", best(signed, (x) => x.value / x.cost)],
  ];
  return `<div class="ra-summary"><b>${end ? "Final" : "Provisional • signed players only"} · ${team.picks.length ? team.total.toFixed(2) : "—"}</b>
 <p>${money(room.options.budget - team.cash)} spent · ${money(team.cash)} left</p>
 <p>${team.picks.filter((x) => x.kind === "Claim").length} premium · ${team.picks.filter((x) => x.kind === "Penalty").length} penalty · ${team.queued.length + team.picks.filter((x) => x.kind === "Completion").length} completion${end ? "" : " due"}</p>
 ${lines.length ? `Strongest ${lines[0][0]} · Weakest ${lines.at(-1)[0]}` : ""}
 <p>Open slots · ${slots.filter((s, i) => !team.picks.some((x) => x.index === i)).join(" ") || "Complete"}</p>
 </div>${picks.length ? `<div class="ra-marks">${join(marks, ([label, b]) => label + " · " + esc(nameOf(b.id)) + "<br>")}${join(awards, ([label, x]) => (x ? label + " · " + esc(x.p.name) + " " + money(x.cost) + "<br>" : ""))}</div>` : ""}`;
}
function replay(g) {
  if (!g.replay) return "";
  const picks = g.board.flatMap((b) => b.picks);
  const cash = new Map(g.board.map(b=>[b.id, room.options.budget]));
  const remaining = x => {
    cash.set(x.owner,cash.get(x.owner)-x.cost);
    return money(cash.get(x.owner));
  };
  return `<details class="ra-history"><summary>Replay · ${g.round} lots</summary><p>Rules v${g.version} · ${g.replay.pool} · Seed ${g.replay.seed}</p>
 ${join(
   g.replay.events,
   (
     e,
   ) => `<article><b>#${e.lot} · ${e.slot} · ${esc(e.name)}</b><small>Opened ${money(e.open)}${e.sale ? "" : " · Unsold"}</small>
 ${join(
   picks.filter((x) => x.lot === e.lot),
   (x) =>
     `<p>${face(x.p)} ${x.kind} · ${esc(nameOf(x.owner))} · ${esc(x.p.name)} · ${money(x.cost)} · ${remaining(x)} left</p>`,
 )}</article>`,
 )}</details>`;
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
  reconcile(g);
  const leaders = g.board.filter(
    (b) => b.total === g.board[0].total && b.cash === g.board[0].cash,
  );
  const buttons = join(
    g.board,
    (b, i) =>
      `<button aria-pressed="${b === team}" onclick="selectTeam('${b.id}')"><span>${end ? g.board.findIndex((x) => x.total === b.total && x.cash === b.cash) + 1 + ". " : ""}${esc(nameOf(b.id))}${b === me ? " · You" : ""}${room.players.find((x) => x.id === b.id).online ? "" : " · Away"}</span><strong>${money(b.cash)}</strong><small>${b.picks.length}/${slots.length} signed</small><small>${b.total ? b.total.toFixed(2) + (end ? " pts" : " provisional") : "—"}</small></button>`,
  );
  const decision =
    g.phase === "play"
      ? `<div class="ra-meter"><div id="ra-track"></div></div><div class="ra-row">Floor ${money(g.floor)} <b id="ra-time"></b></div>
 ${me ? `<div class="ra-funds"><span>Budget<b>${money(me.cash)}</b></span><span>Reserved<b>${money(g.hold + me.locked)}</b></span><span>Max bid<b>${me.filled ? "—" : money(me.cash - g.hold - me.locked)}</b></span><span>After buy<b id="ra-after"></b></span></div>` : ""}
 <button disabled id="ra-claim" onclick="bid('${g.nonce}')">Claim player</button><span class="ra-sr" role="status" id="ra-live"></span>
 ${me ? `<small>Needed · ${slots.filter((s, i) => !me.picks.some((x) => x.index === i)).join(" ") || "Complete"}</small>` : ""}`
      : `<div class="ra-sold" role="status">${sale ? "SOLD · " + esc(nameOf(sale.owner)) : "UNSOLD"}</div>${join(g.awards || [], (x) => `<div>${face(g.board.find(b=>b.id===x.owner).picks.at(-1).p)} ${x.kind} · ${esc(nameOf(x.owner))} gets ${esc(g.board.find((b) => b.id === x.owner).picks.at(-1).p.name)} · ${money(x.cost)}</div>`)}`;
  const stage = end
    ? `<div class="ra-win"><small>FINAL RANKING · BALANCED XI</small><h2>${leaders.map((b) => esc(nameOf(b.id))).join(" & ")} ${leaders.length > 1 ? "draw" : "wins"}</h2><strong>${g.board[0].total.toFixed(2)}</strong><p>70% average · 15% weakest line · 15% lowest player. Cash breaks ties.</p>${back()}</div>${summary(team)}${replay(g)}`
    : g.phase === "intro"
      ? `<div class="ra-win"><small>OPENING POSITION</small><h2>${g.slot}</h2>Start with ${money(o.budget)}${auctionGuide(o)}</div>`
      : `<div class="ra-row"><b>LOT ${String(g.round).padStart(2, "0")} / ${g.slot}</b><span>${g.opportunities - g.j - 1} more in this group</span></div>
 <div class="ra-art"><span>${g.slot}</span>${face(p)}<b>${p.rating}<small>OVR</small></b></div>
 <div class="ra-tier">${esc(p.tier)} · ${esc(p.nation)} · ${p.pos}</div><h2>${esc(p.name)}</h2><div>${[p.pos, ...p.secondary].join(" / ")} · ${esc(p.nation)} · ${esc(p.club)} · ${p.period || p.era}${roles.includes(g.slot) && g.slot !== p.pos ? " · −2 fit" : ""}</div>
 <div id="ra-price">${money(sale?.cost ?? g.floor)}</div>${decision}<div role="status" id="ra-feedback">${esc(indicator)}</div>
 <p>Group ${g.i + 1}/${slots.length} · Next ${g.next || "results"} · ${o.penalty === "Enabled" ? "Penalty" : "Completion"} ${money(g.floor)}</p>
 <small>First valid claim received by the server wins. Network delay counts.</small>${credits(p) ? `<details class="ra-credit"><summary>Photo credit</summary>${credits(p)}</details>` : ""}`;
  // A room snapshot can arrive while the host is entering a duration.
  const priorInput = document.querySelector(".ra-tools [name=seconds]");
  const restoreFocus = priorInput && document.activeElement === priorInput;
  const picks = g.board.flatMap((b) => b.picks).sort((a, b) => b.lot - a.lot);
  document.querySelector("#app").innerHTML = `<div class="ra">
 <div class="ra-head">${guideButton()}<b>${room.players.some((x) => x.ai) ? "PRACTICE" : "REVERSE AUCTION"}</b><span>${o.era} / ${o.squadFormat}</span><span>${room.code} ${me ? "" : ' · Spectating <a href="/">Exit</a>'} ${room.hostId === room.me ? '<button onclick="endRoom()">End room</button>' : ""}</span></div>
 ${auctionPanel(g)}<div class="ra-grid"><section class="ra-managers"><h3>${end ? "Standings" : "Managers"}</h3>${buttons}<h3>Sales log</h3>${join(picks.slice(0, 5), (x) => `<div class="ra-row">${face(x.p)}<span>${esc(x.p.name)}<small>${esc(nameOf(x.owner))} · ${x.kind}</small></span><b>${money(x.cost)}</b></div>`) || "No signings yet"}</section>
 <section class="ra-stage">${stage}</section>
 <section class="ra-squad"><h3>${esc(nameOf(team.id))} · Squad</h3>${ledger(g, team, slots, end)}${field(team, slots)}
 ${join(team.picks, (x) => `<div class="ra-row"><span>${x.slot} · ${esc(x.p.name)}<small>${x.kind} · ${x.p.rating} OVR ${x.loss ? "−2 secondary" : "· full fit"}</small></span><b>${money(x.cost)}</b></div>`)}
 <details><summary>Photo credits</summary>${join(team.picks, (x) => (credits(x.p) ? esc(x.p.name) + " · " + credits(x.p) + "<br>" : ""))}</details></section></div></div>`;
  const seconds = document.querySelector(".ra-tools [name=seconds]");
  if (
    seconds &&
    priorInput &&
    seconds.dataset.lot === priorInput.dataset.lot &&
    seconds.defaultValue === priorInput.defaultValue
  ) {
    seconds.value = priorInput.value;
    if (restoreFocus) seconds.focus({ preventScroll: true });
  }
  awardFeed(g, picks);
  tickAuction();
}
