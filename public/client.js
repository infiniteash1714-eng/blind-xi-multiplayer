"use strict";
function safeStore(name) {
  const call = (method, ...args) => {
    try {
      return window[name][method](...args);
    } catch {
      return null;
    }
  };
  return {
    getItem: (k) => call("getItem", k),
    setItem: (k, v) => call("setItem", k, v),
    removeItem: (k) => call("removeItem", k),
  };
}
const safeSession = safeStore("sessionStorage"),
  safeLocal = safeStore("localStorage");
const socket = io({ autoConnect: false }),
  roles = ["GK", "RB", "CB", "CB", "LB", "DM", "CM", "AM", "RW", "LW", "ST"],
  coords = [
    [50, 91],
    [85, 73],
    [61, 73],
    [39, 73],
    [15, 73],
    [50, 55],
    [31, 42],
    [69, 40],
    [85, 17],
    [15, 17],
    [50, 13],
  ],
  letters = "ABCDEF";
let session = null,
  room = null,
  activeTab = null,
  per90 = false;
const timerLabel = (seconds) =>
  seconds < 60 ? seconds + "s" : seconds === 90 ? "1m 30s" : seconds / 60 + "m";
function countdown() {
  const e = document.querySelector("#pick-clock");
  if (!e || !room?.deadline) return;
  const now = room.pause?.at ?? Date.now() + offset;
  const left = Math.min(
    room.options.mode === "ttt"
      ? room.options.format === "Blitz"
        ? 10
        : room.options.turnTime
      : Infinity,
    Math.max(0, Math.ceil((room.deadline - now) / 1000)),
  );
  e.textContent =
    String(Math.floor(left / 60)).padStart(2, "0") +
    ":" +
    String(left % 60).padStart(2, "0");
  e.dataset.warning = left <= 5 && !room.pause && room.game?.phase !== "reveal" ? "true" : "false";
  e.classList.toggle("urgent", left <= 10 && room.game?.phase !== "reveal");
  clock(now, left);
}
setInterval(countdown, 250);
const esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  join = (a, f) => a.map(f).join(""),
  fmt = (x) => Number(x || 0).toLocaleString("en-US");
const nameOf = (id) =>
  room?.players.find((p) => p.id === id)?.name || "Manager";
socket.on("storageUnavailable", () => {
  document.querySelector("#app").inert = true;
  warn("Room saving unavailable. Play stopped. Reconnect after recovery.");
});
let noticeTimer;
const disconnectedNotice = "Connection lost. Reconnecting…";
function warn(msg) {
  clearTimeout(noticeTimer);
  let e = document.querySelector("#error");
  e.textContent = msg;
  e.classList.add("show");
  noticeTimer = setTimeout(() => e.classList.remove("show"), 4500);
}
function request(event, payload = {}, done) {
  if (!socket.connected) return warn("Reconnecting…");
  socket.emit(event, { ...payload, ...(session || {}) }, (res) => {
    done?.();
    if (!res?.ok) {
      warn(res?.error || "Request failed");
      return;
    }
    if (event === "create" || event === "join") {
      document.querySelector("#error").classList.remove("show");
      session = { code: res.code, secret: res.secret };
      if (event === "create" && preferredMode)
        request("settings", { key: "mode", value: preferredMode });
      preferredMode = null;
      safeSession.setItem("blindxi.session", JSON.stringify(session));
      safeLocal.setItem("blindxi.session", JSON.stringify(session));
      history.replaceState(null, "", "/?room=" + res.code);
    }
  });
}
function pitch(id) {
  let team = room.teams.find((t) => t.id === id)?.picks || [],
    selected = new Map(team.map((x) => [x.slot, x.player]));
  return `<div class="pitch pitch-main"><div class="penbox topbox"></div><div class="pitch-mid"></div><div class="penbox bottombox"></div>${join(
    roles,
    (role, k) => {
      let p = selected.get(k);
      return `<div class="slot ${p ? "filled" : ""}" style="left:${coords[k][0]}%;top:${coords[k][1]}%"><span class="slot-shape">${p ? "●" : "+"}</span><span class="slot-name" title="${p ? esc(p.name) : role}">${p ? esc(role + " · " + p.name.split(" ").slice(-1)[0]) : role}</span></div>`;
    },
  )}</div>`;
}
function stats(p, pos) {
  let config =
    pos === "GK"
      ? [
          ["Saves", "SV"],
          ["Clean Sheets", "CS"],
          ["Goals Conceded", "GC"],
          ["Pens Saved", "SV-PK"],
          ["Matches", "M"],
        ]
      : ["CB", "RB", "LB"].includes(pos)
        ? [
            ["Tackles", "TKL"],
            ["Interceptions", "INT"],
            ["Clearances", "CLR"],
            ["Assists", "A"],
            ["Goals", "G"],
            ["Touches", "TCH"],
          ]
        : [
            ["Goals", "G"],
            ["Assists", "A"],
            ["Shots on target", "SOT"],
            ["Shots", "SH"],
            ["Box touches", "TCH-BOX"],
            ["Touches", "TCH"],
          ];
  let cfg = config.filter(([_, k]) => p[k] != null).slice(0, 5);
  if (cfg.length < 4)
    for (let [l, k] of [
      ["Matches", "M"],
      ["Shots", "SH"],
      ["Goals", "G"],
      ["Tackles", "TKL"],
      ["Assists", "A"],
    ])
      if (cfg.length < 5 && p[k] != null && !cfg.some((x) => x[1] === k))
        cfg.push([l, k]);
  return join(cfg, ([label, k]) => {
    let v =
      per90 && k !== "M"
        ? (Number(p[k]) * 90) / Math.max(1, p.MIN)
        : Number(p[k]);
    let max = Math.max(
      0,
      ...room.round.cards.map((x) =>
        per90 && k !== "M"
          ? (Number(x[k] || 0) * 90) / Math.max(1, x.MIN)
          : Number(x[k] || 0),
      ),
    );
    let pct = max ? Math.round((100 * v) / max) : 0;
    let col = pct >= 70 ? "#5fe7b5" : pct >= 35 ? "#ffc56c" : "#ff827a";
    return `<div class="metric"><div class="metric-label">${label}</div><div class="meter"><span style="width:${pct}%;background:${col}"></span></div><strong>${per90 && k !== "M" ? v.toFixed(2) : fmt(v)}</strong><em>${pct}%</em></div>`;
  });
}
function card(p, j) {
  let picked = room.round.picks.find((x) => x.card === j),
    revealed = room.round.picks.length === room.players.length,
    mine = room.round.order[room.round.picks.length] === room.me,
    disabled = !!picked || !mine,
    show = !!picked || revealed;
  return `<button class="stat-card ${show ? "used" : ""}" ${disabled ? "disabled" : ""} onclick="choose(${j})"><div class="card-name"><span class="card-letter">${letters[j]}</span><span class="mystery-icon">${show ? hubFace(p) : "?"}</span><span class="identity">${show ? `<b>${esc(p.name)}</b><small>${esc(p.club)} · ${esc(p.league)} · ${room.round.pos}</small>` : `<b>Mystery Player</b><small>2025/26 · Big Five</small>`}</span></div><div class="stats-head"><span>Minutes played</span><strong>${fmt(p.MIN)}</strong></div>${stats(p, room.round.pos)}<div class="choose-btn">${picked ? "✓ " + esc(nameOf(picked.player)) + (picked.auto ? " · AUTO" : "") : revealed ? "NOT DRAFTED" : mine ? "Pick " + letters[j] : "Waiting for " + esc(nameOf(room.round.order[room.round.picks.length]))}</div></button>`;
}
function render() {
  try {
    renderContent();
    finalsUI.render();
  } finally {
    controls();
  }
}
function renderContent() {
  if (!room) {
    landing();
    return;
  }
  if (room.result && room.options.mode !== "ttt") return;
  if (room.brief) return walkthrough();
  if (room.status === "lobby") {
    lobby();
    return;
  }
  if (room.game && room.options.mode === "ttt") return gridArena();
  if (room.game && room.options.mode === "auction") return renderAuction();
  if (room.game) return arena();
  if (room.status === "finished") {
    results();
    document.querySelector(".topbar").insertAdjacentHTML("beforeend", back());
    return;
  }
  let r = room.round,
    n = room.players.length,
    done = r.picks.length === n,
    turn = r.order[r.picks.length],
    host = room.hostId === room.me;
  activeTab =
    activeTab && room.players.some((p) => p.id === activeTab)
      ? activeTab
      : room.me;
  let squad = room.teams.find((t) => t.id === activeTab)?.picks || [];
  document.querySelector("#app").innerHTML =
    `<div class="topbar"><b>FOOTY RUMBLE <span class="you">MYSTERY XI</span></b><span>ROOM ${esc(room.code)} · ${room.players.filter((p) => p.online).length}/${n} online</span><button onclick="copyInvite()">Copy invite link</button>${host ? `<button class="host-manage-toggle" onclick="toggleHostTools()">Manage room</button>` : ""}</div>${
      host
        ? `<div id="host-tools" class="host-tools" hidden><b>Host controls</b><span>Kick an AFK manager or end the room.</span>${join(
            room.players.filter((p) => p.id !== room.me),
            (p) =>
              `<button class="kick-btn" onclick="kickManager('${p.id}')">Kick ${esc(p.name)}</button>`,
          )}<button class="end-room-btn" onclick="endRoom()">End room</button></div>`
        : ""
    }<div class="game-grid"><aside class="team-panel"><div class="team-header"><div><small>Pick ${Math.min(n, r.picks.length + 1)} / ${n}</small><h2>${done ? "ROUND COMPLETE" : esc(nameOf(turn))}</h2></div><div class="team-count">${squad.length}/11</div></div><div class="team-tabs">${join(room.players, (p) => `<button onclick="activeTab='${p.id}';render()" class="${activeTab === p.id ? "selected" : ""}">${esc(p.name)}${p.id === room.me ? " (You)" : ""}</button>`)}</div>${pitch(activeTab)}<div class="team-panel-footer"><b>${esc(nameOf(activeTab))}</b><span>${squad.length} / 11 players</span></div></aside><div class="draft-panel"><div class="draft-hero"><div><div class="kicker">ROUND ${room.index + 1} OF 11 · 2025/26 · BIG FIVE</div><h1>${esc(r.title)}</h1><p>${done ? "All picks in" : r.order[r.picks.length + 1] ? "Up next · " + esc(nameOf(r.order[r.picks.length + 1])) : "Last pick"} · ${6 - r.picks.length} available</p></div><div class="top-info"><b>5 leagues</b><span>Shared live room</span></div></div><div class="pick-order">${join(r.order, (id, k) => `<span class="${!done && k === r.picks.length ? "now" : k < r.picks.length ? "completed" : ""}">${k + 1}. ${esc(nameOf(id))} ${k < r.picks.length ? "✓" : ""}</span>`)}</div><div class="draft-tools"><strong>${done ? "ALL SIX REVEALED · Unpicked players shown below" : turn === room.me ? "YOUR PICK" : esc(nameOf(turn)) + " IS PICKING"}</strong>${!done ? `<div class="timer-pill"><span>⏱ PICK TIMER</span><b id="pick-clock">${String(Math.floor((room.pickSeconds || 120) / 60)).padStart(2, "0")}:${String((room.pickSeconds || 120) % 60).padStart(2, "0")}</b><small>Auto-pick at zero</small></div>` : ""}<div class="rate-switch"><button class="${!per90 ? "on" : ""}" onclick="per90=false;render()">Totals</button><button class="${per90 ? "on" : ""}" onclick="per90=true;render()">Per 90</button></div></div><div class="draft-cards">${join(r.cards, (p, j) => card(p, j))}</div><div class="controls">${done && host ? `<button class="next-btn" onclick="request('next')">${room.index === 10 ? "See final teams" : "Next position"} →</button>` : done ? '<p class="draft-hint">Waiting for host to advance.</p>' : '<p class="draft-hint">Only the active manager can select. Revealed picks update for everyone.</p>'}</div><div class="footnote">Bars show each card's relative strength among these six options (0–100%). Green = high, amber = mid, red = low. They are not league-wide percentiles. Season dataset carried over from Big Five edition.</div></div></div>`;
}
function landing() {
  document.querySelector("dialog.playbook")?.close();
  controls();
  const pre = new URLSearchParams(location.search).get("room") || "";
  document.querySelector("#app").innerHTML = club(pre);
  if (pre) document.querySelector("#joinName").focus({ preventScroll: true });
}
function lobby() {
  let host = room.hostId === room.me,
    auction = room.options.mode === "auction",
    n = room.players.length;
  document.querySelector("#app").innerHTML =
    `<div class="lobby-v2 ${auction ? "auction-setup" : ""}"><div class="squad-head"><div><small>PRIVATE ROOM &nbsp; / &nbsp; ${host ? "HOST" : "GUEST"}</small><h1>Match setup</h1></div><button onclick="learn('${room.options.mode}')">${auction ? "Quick rules" : "How to play"} &nbsp; ?</button></div><div class="lobby-body">${auction && n > 1 ? readyPanel(host) : ""}<section class="lobby-intro"><small class="setup-label">${host ? "Choose a game" : "Host’s selection"}</small>${selector(host)}${guide(host)}</section><section class="lobby-side"><div class="invite-box"><div class="invite-caption">INVITE CODE</div><div class="invite-code">${esc(room.code)}</div><button class="action invite-button" onclick="copyInvite()">⧉ Copy invitation link</button><small>Share the link or room code with your friends</small></div><div class="manager-box"><div class="manager-head"><h2>MANAGERS <span>${n}/6</span></h2><span class="ready-indicator">● ${room.players.filter((p) => p.online).length} online${auction ? "" : " · "+room.players.filter(p=>p.ready && p.id!==room.hostId).length+"/"+(n-1)+" guests ready"}</span></div><div class="manager-list">${join(room.players, (p, i) => `<div class="manager-entry ${p.online ? "" : "offline"}"><span class="manager-avatar">${esc(p.name.charAt(0).toUpperCase())}</span><div class="manager-meta"><b>${esc(p.name)}</b><small>${p.id === room.hostId ? "HOST" : `MANAGER ${i + 1}`}${p.id === room.me ? " · YOU" : ""}</small></div><span class="manager-status">${!p.online ? "Offline" : auction ? "Online" : p.id === room.hostId ? "Host" : p.ready ? "✓ Ready" : "Preparing"}</span>${host && p.id !== room.me ? `<button class="kick-btn" onclick="kickManager('${p.id}')" aria-label="Remove ${esc(p.name)} from room">${p.online ? "Kick" : "Remove"}</button>` : ""}</div>`)}</div><div class="waiting-spots">${join(Array.from({ length: Math.max(0, Math.min(1, 6 - n)) }), () => "<span>+ Waiting for manager</span>")}</div></div>${auction && n > 1 ? "" : readyPanel(host)}${host ? '<button class="end-room-btn" onclick="endRoom()">End room for everyone</button>' : ""}<p class="lobby-note">${host ? "Choose settings and start when guests are ready." : "Ready up, then wait for the host to start."}</p></section></div></div>`;
}
function results() {
  let ranks = room.teams
    .map((t) => ({
      id: t.id,
      score: room.scores?.find((s) => s.id === t.id) || {
        quality: 0,
        fit: 0,
        balance: 0,
        total: 0,
      },
      picks: t.picks,
    }))
    .sort((a, b) => b.score.total - a.score.total);
  document.querySelector("#app").innerHTML =
    `<div class="topbar"><b>FOOTY RUMBLE · MYSTERY XI RESULTS</b><span>ROOM ${esc(room.code)}</span>${room.hostId === room.me ? '<button class="end-room-btn" onclick="endRoom()">End room</button>' : ""}</div><div class="finished"><div class="kicker">FULL TIME · BIG FIVE</div><h1>${
      ranks[1]?.score.total === ranks[0].score.total
        ? "JOINT WINNERS · " +
          join(
            ranks.filter((x) => x.score.total === ranks[0].score.total),
            (x) => esc(nameOf(x.id)) + " ",
          )
        : esc(nameOf(ranks[0].id)) + " WINS THE DRAFT"
    }</h1><p>Transparent XI Score / 100 · 80% quality · 15% positional fit · 5% team balance</p><details class="score-explain"><summary>How is the score calculated?</summary><p><b>Player quality (80 points):</b> Source rating scaled from 5.0–8.5, with low-minute performances gently regressed toward 6.5. <b>Positional fit (15 points):</b> Full credit for players selected from their drafted role's position pool. <b>Balance (5 points):</b> Small, capped bonus for defensive actions, midfield contribution and attacking output. No club or nationality chemistry bonuses. These are game scoring rules, not official football ratings.</p></details><div class="final-teams">${join(ranks, (t, i) => `<div class="final-team"><h2>${1 + ranks.findIndex((x) => x.score.total === t.score.total)}. ${esc(nameOf(t.id))}</h2><strong>${t.score.total.toFixed(2)} / 100</strong><div class="score-parts"><div><span>Player quality</span><b>${t.score.quality.toFixed(2)} / 80</b></div><div><span>Positional fit</span><b>${t.score.fit.toFixed(2)} / 15</b></div><div><span>Team balance</span><b>${t.score.balance.toFixed(2)} / 5</b></div></div>${pitch(t.id)}<h3>Draft order</h3>${join(t.picks, (b, i) => `<div class="list-entry"><span>${i + 1}. ${roles[b.slot]} · ${esc(b.player.name)} <small>${esc(b.player.club)} · ${esc(b.player.league)}</small></span><b>${Number(b.player.r || 0).toFixed(2)}</b></div>`)}</div>`)}</div></div>`;
}

function toggleHostTools() {
  let el = document.querySelector("#host-tools");
  if (el) el.hidden = !el.hidden;
}
function kickManager(playerId) {
  let p = room?.players.find((x) => x.id === playerId);
  if (
    !p ||
    !confirm(
      "Kick " + p.name + " from the room? Their draft picks will be removed.",
    )
  )
    return;
  request("kick", { playerId });
}
function endRoom() {
  if (confirm("End this room for everyone? This cannot be undone."))
    request("endRoom");
}
function choose(card) {
  sendMove("pick", { card, deadline: room.deadline });
}
function copyInvite() {
  let url = location.origin + "/?room=" + room.code;
  if (navigator.clipboard?.writeText)
    navigator.clipboard
      .writeText(url)
      .then(() => warn("Invite link copied"))
      .catch(() => prompt("Copy invite link", url));
  else prompt("Copy invite link", url);
}
socket.on("room", (r) => {
  const managing = document.querySelector(".topbar details[open]");
  if (
    r.options.mode === "auction" &&
    r.game &&
    (!room?.game || r.game.phase === "intro" || r.status !== room.status)
  )
    window.scrollTo(0, 0);
  if (room?.options.mode !== r.options.mode || r.status !== "lobby")
    document.querySelector("dialog.playbook")?.close();
  finalsUI.transition(room, r);
  room = r;
  recordRound(r);
  if (r.options.mode === "who") loadNames();
  if (document.querySelector("#ra-awards")?.dataset.match !== r.game?.match)
    document.querySelector("#ra-awards")?.remove();
  if (!synced) offset = r.now - Date.now();
  render();
  if (managing)
    document.querySelector(".topbar details")?.setAttribute("open", "");
  countdown();
});
socket.on("connect", () => {
  const notice = document.querySelector("#error");
  if (notice.textContent === disconnectedNotice)
    notice.classList.remove("show");
  const watch = new URLSearchParams(location.search).get("watch");
  if (watch) return watchAuction(watch);
  const invite = new URLSearchParams(location.search)
    .get("room")
    ?.toUpperCase();
  if (!session) {
    for (const storage of [safeSession, safeLocal]) {
      try {
        const saved = JSON.parse(storage.getItem("blindxi.session"));
        if (saved?.code && saved.secret && (!invite || invite === saved.code)) {
          session = saved;
          break;
        }
      } catch {}
    }
  }
  if (session)
    socket.emit("resume", session, (res) => {
      if (res?.ok) {
        safeSession.setItem("blindxi.session", JSON.stringify(session));
      } else {
        safeSession.removeItem("blindxi.session");
        if (safeLocal.getItem("blindxi.session") === JSON.stringify(session))
          safeLocal.removeItem("blindxi.session");
        session = null;
        room = null;
        landing();
      }
    });
  else landing();
});
socket.on("disconnect", () => {
  for (const b of document.querySelectorAll(".entry button")) {
    b.disabled = false;
    b.removeAttribute("aria-busy");
  }
  warn(disconnectedNotice);
});

socket.on("removed", (data) => {
  room = null;
  safeSession.removeItem("blindxi.session");
  if (safeLocal.getItem("blindxi.session") === JSON.stringify(session))
    safeLocal.removeItem("blindxi.session");
  session = null;
  history.replaceState(null, "", "/");
  landing();
  warn(data?.reason || "Room closed");
});
let offset = 0;
const modes = {
  xi: "Mystery XI",
  higher: "Higher / Lower",
  who: "Who Am I?",
  ttt: "Footy Tic-Tac-Toe",
  auction: "Reverse Auction",
};
const labels = {
  all: "All detailed stats",
  attack: "Attacking & xG",
  passing: "Passing & creativity",
  defense: "Defending & possession",
  keeper: "Goalkeepers only",
  All: "Big Five",
  900: "Standard · 900+ min",
  270: "Deep Cuts · 270+ min",
};
const inputs = {
  era: ["Player era", "Current", "All-Time"],
  budget: ["Budget ($M)", 500, 750, 1000, 1500],
  squadFormat: ["Squad", "Full XI", "Quick 5"],
  pace: ["Drop speed", "Relaxed", "Normal", "Rapid"],
  style: ["Auction", "Competitive", "Casual"],
  penalty: ["Penalty", "Enabled", "Disabled"],
  format: ["Format", "Classic", "Blitz", "Best of 3", "Best of 5"],
  turnTime: ["Turn timer", 15, 25, 40],
  difficulty: ["Grid", "Casual", "Standard", "Expert"],
  pickSeconds: ["Pick timer", 20, 30, 45, 60, 90, 120],
  seconds: ["Round timer", 8, 12, 15, 20],
  lives: ["Lives", 1, 2, 3],
  pool: ["Stat pool", "all", "attack", "passing", "defense", "keeper"],
  league: [
    "League",
    "All",
    "Premier League",
    "La Liga",
    "Serie A",
    "Bundesliga",
    "Ligue 1",
  ],
  min: ["Difficulty", 900, 270],
  interval: ["Clue interval", 6, 8, 10],
  rounds: ["Rounds", 5, 8, 10],
};
function selector(host) {
  const o = room.options;
  const fields = {
    auction: ["era", "squadFormat", "budget", "pace", "style", "penalty"],
    xi: ["pickSeconds"],
    higher: ["seconds", "lives", "pool", "league"],
    ttt:
      o.format === "Blitz"
        ? ["format", "difficulty"]
        : ["format", "turnTime", "difficulty"],
    who: ["rounds", "interval", "min"],
  };
  return (
    '<div class="mode-strip">' +
    join(
      Object.entries(modes),
      ([k, v], i) =>
        `<button data-mode="${k}" aria-pressed="${k === o.mode}" class="mode ${o.mode === k ? "chosen-mode" : ""}" ${host ? "" : "disabled"} onclick="request('settings',{key:'mode',value:'${k}'})">${emblem(k)} ${v}</button>`,
    ) +
    `</div><div class="choice-summary"><h2>${modes[o.mode]}</h2><p>${{ auction: "Build the strongest team. First valid claim received by the server wins.", ttt: "Two play, up to four queue. Match both headers with a footballer. Three in a row wins.", xi: "Draft eleven positions from six hidden cards each. Each paired round reverses the order.", higher: "Pick the higher or lower value. A miss costs a life. Last manager standing wins.", who: "Five clues, one guess each. Base points by clue · 500 / 400 / 300 / 200 / 100. Speed adds up to 50 on clues 1–4. Club is a flat 100." }[o.mode]}</p></div>` +
    (o.mode === "auction" ? auctionPresets(host) : "") +
    join(fields[o.mode], (k) => {
      const [label, ...values] = inputs[k];
      return `<label class="host-settings ${o.mode === "auction" ? "ra-select" : ""}">${label}<select ${host ? "" : "disabled"} onchange="request('settings',{key:'${k}',value:${typeof values[0] === "number" ? "Number(this.value)" : "this.value"}})">${join(values, (v) => `<option value="${v}" ${v === o[k] ? "selected" : ""}>${labels[v] || v}${["seconds", "interval", "pickSeconds", "turnTime"].includes(k) ? "s" : ""}</option>`)}</select></label>`;
    })
  );
}
function back() {
  if (room.options.mode === "auction" && room.me === room.hostId)
    return `<button onclick="request('hub')">← Back to hub</button><button onclick="request('again',{match:'${room.game.match}'})">Play Again</button>`;
  return room.hostId === room.me
    ? `<button onclick="request('hub')">← Back to hub</button><button onclick="startNow(true)">Play Again</button>`
    : "Waiting for host";
}
const metric = (k) =>
  ({
    sotPct: "Shots on target %",
    avgShotDist: "Average shot distance",
    passCmpPct: "Pass completion %",
    takeOnsAtt: "Take-ons attempted",
    takeOnsSucc: "Successful take-ons",
    takeOnPct: "Successful take-ons %",
    pkWon: "Penalties won",
    pkConceded: "Penalties conceded",
    pkSaved: "Penalties saved",
    pkFaced: "Penalties faced",
    cleanSheetPct: "Clean sheets %",
    mp: "Matches",
    min: "Minutes",
    ga: "Goals + assists",
    xAG: "Expected assisted goals",
    xG: "Expected goals",
    npxG: "Non-penalty xG",
    psxG: "Post-shot xG",
    xA: "Expected assists",
    tacklesPlusInt: "Tackles + interceptions",
    goalsNonPen: "Non-penalty goals",
    passesCmp: "Completed passes",
    passesAtt: "Attempted passes",
    progressivePassesRec: "Progressive passes received",
  })[k] ||
  k
    .replace(/Pct$/, " %")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
function submitAnswer(value) {
  if (socket.connected) sendMove("answer", { value, nonce: room.game.nonce });
}
function comparison(g, me) {
  const disabled = g.locked || !me.lives || g.phase !== "play";
  return `<div class="kicker">OCT 2025 SNAPSHOT · ${g.unit}</div><h1>Who has the <span class="you">${g.direction}</span> value?</h1><h2>${metric(g.key)}</h2><p><span class="lives" aria-hidden="true">${"♥ ".repeat(me.lives)}</span>${me.lives ? me.lives + (me.lives === 1 ? " life remaining" : " lives remaining") : "Spectating"} ${g.values ? " · Gap " + (100 * g.gap).toFixed(1) + "% · " + esc(g.pair[g.correct].name) + " wins" : ""}</p><div class="duel">${join(g.pair, (p, i) => `<button data-side="${i}" class="versus ${g.choice === i ? "chosen" : ""} ${g.correct === i ? "winner" : ""}" onclick="submitAnswer(${i})" ${disabled ? "disabled" : ""}><small>${g.choice === i ? "✓ Your pick" : "0" + (i + 1)} · ${esc(p.pos)} · ${fmt(p.min)} min</small>${hubFace(p)}<strong>${esc(p.name)}</strong>${esc(p.club)} · ${esc(p.league)}${g.values ? `<strong>${g.values[i]}</strong><progress max="${Math.max(...g.values)}" value="${g.values[i]}"></progress>Top ${g.top[i]}% · Big Five ${g.correct === i ? "✓" : ""}` : ""}</button>`)}</div><p role="status">${g.outcome ? g.outcome + (g.outcome === "Incorrect" || g.outcome === "No pick" ? '<span class="loss"> · Life lost</span>' : "") : !me.lives ? "Spectating" : g.locked ? "✓ Locked in" : "Tap a player or use 1 / 2 or arrow keys"}</p>`;
}
document.addEventListener("keydown", (e) => {
  if (
    e.repeat ||
    room?.options.mode !== "higher" ||
    room.game?.phase !== "play" ||
    room.game.locked
  )
    return;
  const i = { ArrowLeft: 0, ArrowRight: 1, 1: 0, 2: 1 }[e.key];
  if (Number.isInteger(i)) {
    e.preventDefault();
    document.querySelectorAll(".versus")[i]?.click();
  }
});
const fold = (x) =>
  x
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ø", "o")
    .replaceAll("đ", "d")
    .replaceAll("ł", "l")
    .replaceAll("ı", "i")
    .replaceAll("ß", "ss")
    .replace(/\s+/g, " ");
let names = [],
  loadingNames;
function loadNames() {
  if (loadingNames) return;
  loadingNames = fetch("/names")
    .then((r) => r.json())
    .then(
      (a) =>
        (names = [...new Map(a.map((n) => [fold(n), n]))].map(([key, n]) => [
          n,
          key,
        ])),
    )
    .then(() => {
      const field = document.querySelector("#guess");
      if (field && !field.disabled) suggest(field);
    })
    .catch(() => {
      loadingNames = null;
      warn("Suggestions unavailable. Type the full name.");
    });
}
function suggest(input) {
  const q = fold(input.value.trim());
  document.querySelector("#suggest").innerHTML = q
    ? join(
        names
          .filter(([, n]) => n.includes(q))
          .sort(
            (a, b) =>
              Number(b[1] === q) - Number(a[1] === q) ||
              Number(b[1].startsWith(q)) - Number(a[1].startsWith(q)),
          )
          .slice(0, 8),
        ([n]) =>
          `<button type="button" onclick="submitAnswer(this.textContent)">${esc(n)}</button>`,
      )
    : "";
}
function detailed(p) {
  return `<div class="numbers">${join(
    Object.entries(p).filter(
      ([k, v]) => typeof v === "number" && !["age", "born"].includes(k),
    ),
    ([k, v]) => `<div>${metric(k)} <b>${v}</b></div>`,
  )}</div>`;
}
function quiz(g, me) {
  const p = g.player;
  return `${p ? hubFace(p) : ""}<h1>${p ? esc(p.name) : "Who am I?"}</h1><p>${room.options.min === 900 ? "Draft records" : "October 2025 snapshot"} · Percentiles within league sample</p>
<div class="steps" aria-label="Clue ${g.tier} of 5">${join(["Nation", "League", "Role", "Stats", "Club"], (v, i) => `<span ${i+1===g.tier?'aria-current="step"':""} class="${i < g.tier ? "open" : ""}">${v}</span>`)}</div>${join(g.clues, (c, i) => `<div class="clue"><small>${["Nation", "League", "Age & role", "Signature stats", "Club"][i]}</small><b>${i === 3 ? join(c, (m) => `<div>${m.value} ${metric(m.key)} · P${m.percentile}</div>`) : esc(c)}</b></div>`)}
${
  p
    ? `<p>${esc([p.nation, p.league, p.club, p.age, p.pos].join(" · "))}</p><b class="you">${me.solved ? "Clue " + me.solved : "Unsolved"} · ${me.base} + ${me.bonus} speed = ${me.base + me.bonus} pts · ${me.total} overall</b>${detailed(p)}${g.snapshot ? `<h2>October 2025 snapshot · ${esc(g.snapshot.club)}</h2>${detailed(g.snapshot)}` : ""}`
    : g.locked
      ? `<p>${me.solved ? "✓ Solved" : "Incorrect · wait for the next clue"}</p>`
      : `<form onsubmit="event.preventDefault();submitAnswer(this.elements.guess.value)"><input required maxlength="100" id="guess" aria-label="Player full name" autocomplete="off" placeholder="Enter a player name" oninput="suggest(this)"><button class="action">Guess · ${600 - 100 * g.tier}${g.tier === 5 ? " pts" : " + 0–50 speed"}</button><div id="suggest"></div></form>`
}
${join(
  g.board.filter((x) => x.solved),
  (x) => `<p>${esc(nameOf(x.id))} cracked it on Clue ${x.solved}!</p>`,
)}`;
}
function arena() {
  const g = room.game,
    me = g.board.find((x) => x.id === room.me),
    higher = room.options.mode === "higher",
    end = g.phase === "finished",
    host = room.hostId === room.me;
  const input = document.querySelector("#guess"),
    value = input?.value,
    focus = document.activeElement === input;
  const leaders = g.board.filter((p) =>
    higher ? p.lives : p.total === g.board[0].total,
  );
  document.querySelector("#app").innerHTML =
    `<div class="topbar"><b>FOOTY RUMBLE · ${modes[room.options.mode]}</b> Room ${room.code}${end ? back() : ""}${
      host
        ? `<details><summary>Manage room</summary>${join(
            room.players.filter((x) => !end && x.id !== room.me),
            (x) =>
              `<button onclick="kickManager('${x.id}')">Kick ${esc(x.name)}</button>`,
          )}<button onclick="endRoom()">End room</button></details>`
        : ""
    }</div>
<main class="arena ${higher ? "challenge" : "quiz-night"} ${end ? "final-score" : ""}"><div class="timer-pill">Round ${g.round}${higher ? "" : " / " + room.options.rounds} · ${end ? "Full time" : g.phase === "reveal" ? "Reveal" : higher ? "Make your pick" : "Clue " + g.tier + " / 5"} <b id="pick-clock"></b></div>
${end ? `<h1>${leaders.length === 1 ? esc(nameOf(leaders[0].id)) + " wins!" : higher ? "Draw · last survivors eliminated together" : "Draw · equal points"}</h1><p>${higher ? (g.outcome === "Round cancelled" ? "Last manager remaining after a removal" : leaders.length === 1 ? "Last manager with a life remaining" : "No lives remaining") : "Most clue points, including speed bonuses"}</p>` : higher ? comparison(g, me) : quiz(g, me)}
<section class="manager-box"><h2>${end ? "Final rankings" : "Live standings"}</h2>${join(
      g.board,
      (x, i) => {
        const rank =
          g.board.findIndex((y) =>
            higher ? y.out === x.out : y.total === x.total,
          ) + 1;
        return `<div class="clue"><b>${rank}. ${esc(nameOf(x.id))}</b><span>${higher ? `${x.lives ? "♥".repeat(x.lives) : "Out R" + x.out} ${x.locked && g.phase === "play" ? "✓ Locked" : ""}${end ? ` · ${x.hits || 0} correct / ${x.misses || 0} missed (${x.timeouts || 0} timeouts) · ${Math.round((100 * (x.hits || 0)) / Math.max(1, (x.hits || 0) + (x.misses || 0)))}% · ${x.out ? x.out - 1 : g.round} survived` : x.out < g.round ? " · Spectating" : x.outcome ? " · " + x.outcome : ""} · Best streak ${x.best}` : `${x.total} pts · ${x.hits} solved · ${end ? "Avg clue " + (x.hits ? (x.tiers / x.hits).toFixed(1) : "—") + " · Accuracy " + (x.guesses ? Math.round((100 * x.hits) / x.guesses) + "%" : "—") : g.player ? x.base + " + " + x.bonus + " speed" : ""}`} · Fastest ${x.fastest == null ? "—" : (x.fastest / 1000).toFixed(2) + "s"}</span></div>`;
      },
    )}</section>${!higher && g.recap?.length ? `<details class="quiz-recap" ${end?"open":""}><summary>Revealed players · ${g.recap.length}</summary>${join(g.recap,x=>`<p>Round ${x.round} · <b>${esc(x.name)}</b> · ${x.solved} solved</p>`)}</details>`:""}${end ? highlights() : ""}</main>`;
  const next = document.querySelector("#guess");
  if (input && next) {
    next.value = value;
    suggest(next);
    if (focus) next.focus({ preventScroll: true });
  }
}
