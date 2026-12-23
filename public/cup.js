"use strict";
let draftOnly = null,
  archive = null,
  lastScore = "";
const speedNames = {
  live: "Live · 4 min",
  fast: "Highlights · 1 min",
  instant: "Instant",
};
function simulationOptions() {
  if (room.cup)
    return '<button class="return-cast" onclick="draftOnly=null;render()">Return to competition →</button>';
  if (room.me !== room.hostId)
    return '<p class="sim-panel">The host can now simulate these XIs. Your draft result is final.</p>';
  return `<section class="sim-panel"><div><small>OPTIONAL · AI MANAGED</small><h2>Take your XI onto the pitch</h2>Neutral venue · No bench · Draft standings stay final</div>
 <label>Format<select id="format"><option value="cup">Knockout</option>${room.players.length === 2 ? '<option value="friendly">Friendly · draws allowed</option>' : '<option value="league">Mini league</option>'}</select></label>
 <label>Per fixture<select id="speed">${join(Object.entries(speedNames), ([k, v]) => `<option value="${k}">${v}</option>`)}</select></label>
 <button class="action" id="simulate" onclick="request('simulate',{format:document.querySelector('#format').value,speed:document.querySelector('#speed').value})">Simulate Our Teams</button></section>`;
}
socket.on("cast", (c) => {
  if (room?.cup?.id !== c.id || room.cup.done) return;
  room.cup = c;
  if (!archive && draftOnly !== c.id) broadcastMatch();
});
function readMatch(index) {
  const id = room.cup.id;
  socket.emit("report", { ...session, id, index }, (r) => {
    if (room?.cup?.id !== id) return;
    if (!r.ok) return warn("Report unavailable");
    archive = { id, m: r.report };
    broadcastMatch();
    window.scrollTo(0, 0);
  });
}
function broadcastMatch() {
  if (!document.querySelector(".studio")) window.scrollTo(0, 0);
  const c = room.cup;
  if (archive?.id !== c.id) archive = null;
  const m = archive?.m || c.match,
    host = room.me === room.hostId;
  const name = (i) => esc(c.teams[i]),
    team = (s) => name(m.sides[s]);
  const [a, b] = m.totals,
    ps = a.possessions + b.possessions;
  const root = document.querySelector("#app"),
    scroll = root.querySelector(".feed")?.scrollTop || 0,
    focus = document.activeElement?.id;
  const open = [...root.querySelectorAll("details[open]")].map((x) => x.id);
  const signature = m.id + "/" + a.goals + "/" + b.goals;
  const celebrate = lastScore.startsWith(m.id + "/") && signature !== lastScore;
  lastScore = signature;
  const status = m.complete
    ? "Full time"
    : m.phase === "half"
      ? "Half-time"
      : m.period === 5
        ? "Shootout"
        : m.period > 2
          ? "Extra time"
          : "Live";
  const playerRows = Object.values(m.players);
  function lineup(side) {
    const players = playerRows.filter((p) => p.side === side);
    return `<article class="lineup s${side}"><h3>${team(side)}</h3>
 <div class="field">${join(players, (p, i) => `<span style="left:${coords[i][0]}%;top:${coords[i][1]}%" title="${esc(p.name)}"><b>${p.pos} · ${p.rating.toFixed(1)}</b><em>${esc(p.name.split(" ").at(-1))}</em>${p.red ? "🟥" : p.yellow ? "🟨" : ""}${p.goals ? "⚽" : ""}</span>`)}</div>
 <p>Natural fit · Draft / Match</p>${join(players, (p) => `<div class="person"><small>${p.pos}</small><span>${esc(p.name)} ${p.goals ? p.goals + "G" : ""} ${p.assists ? p.assists + "A" : ""} ${p.yellow ? "🟨".repeat(p.yellow) : ""}${p.red ? "🟥" : ""}</span><small>${p.r.toFixed(2)}</small><b>${p.rating.toFixed(1)}</b></div>`)}</article>`;
  }
  const stats = [
    [
      "Possession",
      ps ? Math.round((a.possessions / ps) * 100) + "%" : "—",
      ps ? 100 - Math.round((a.possessions / ps) * 100) + "%" : "—",
    ],
    ...Object.entries({
      shots: "Shots",
      target: "On target",
      xg: "Model xG",
      corners: "Corners",
      fouls: "Fouls",
      yellow: "Yellow cards",
      red: "Red cards",
      saves: "Saves",
    }).map(([k, label]) => [
      label,
      ...m.totals.map((x) => (k === "xg" ? x[k].toFixed(2) : x[k])),
    ]),
  ];
  const timeline = m.log.slice().reverse();
  const events = join(
    timeline,
    (e) =>
      `<li class="event s${e.side} ${["goal", "own", "red", "second", "converted"].includes(e.type) ? "big" : ""}"><b>${e.period === 5 ? "PK" : e.minute + "′"}</b><div><small>${e.side === null ? esc(m.round) : team(e.side)} · ${e.score} ${e.xg ? " · xG " + e.xg.toFixed(2) : ""}</small>${esc(e.text)}</div></li>`,
  );
  const fixtures = join(
    c.results,
    (f, i) =>
      `<button id="report${i}" onclick="readMatch(${i})"><small>${f.round}</small> ${name(f.sides[0])} <b>${f.score.join("–")} ${f.pens.some(Boolean) ? " (" + f.pens.join("–") + " pens)" : ""}</b> ${name(f.sides[1])} ↗</button>`,
  );
  root.innerHTML = `<main class="studio">
 <nav><b>FR / MATCHDAY</b><button onclick="archive=null;draftOnly=room.cup.id;render()">View Draft Results</button>${c.done ? back() : host ? '<button onclick="endRoom()">End room</button>' : ""}</nav>
 ${archive ? '<button class="return-cast" onclick="archive=null;broadcastMatch()">← Return to competition</button>' : ""}
 ${c.done && !archive ? `<header class="trophy"><small>${c.format === "friendly" ? "FRIENDLY" : "SIMULATION CHAMPION"}</small><h1>${c.champion == null ? "Draw" : name(c.champion)}</h1>${join(c.awards, (p, i) => `<span>${["Goals", "Assists", "Match awards"][i]} · ${p[["goals", "assists", "stars"][i]] ? esc(p.name) + " " + p[["goals", "assists", "stars"][i]] : "—"}</span>`)}</header>` : ""}
 <section class="board"><small>${m.round.toUpperCase()} · ${status} · ${m.minute}′</small>
 <div class="scoreline"><strong class="s0">${team(0)}</strong><b class="${celebrate ? "cheer" : ""}" aria-live="polite">${a.goals} – ${b.goals}</b><strong class="s1">${team(1)}</strong></div>
 ${m.period === 5 ? `<b>Penalties ${a.pens} – ${b.pens}</b>` : ""}
 <p>${m.complete ? (m.winner == null ? "Draw" : team(m.winner) + " win") : m.tactics.length ? "AI approach · " + m.tactics.join(" / ") : "Neutral venue · Kickoff"}</p>
 ${join(
   playerRows.filter((p) => p.goals || p.assists),
   (p) =>
     `<span class="s${p.side}">${esc(p.name)} ${p.goals}G ${p.assists}A </span>`,
 )}
 ${m.complete || m.phase === "half" ? `<h3>${m.complete ? "Player of the Match" : "Leading player"} · ${esc(m.potm.name)} · ${m.potm.rating}</h3>` : ""}
 </section>
 ${host && !c.done ? `<nav>Speed ${join(Object.entries(speedNames), ([k, v]) => `<button id="speed-${k}" aria-pressed="${c.speed === k}" onclick="request('speed',{id:room.cup.id,speed:'${k}'})">${v}</button>`)}</nav>` : ""}
 <div class="coverage"><section><h2>${m.complete ? "Match report" : "Commentary"}</h2><ol id="feed" class="feed" tabindex="0" aria-label="Latest events first">${events}</ol></section>
 <section><h2>Match stats</h2>${join(stats, ([label, l, r]) => `<div class="split"><b class="s0">${l}</b>${label}<b class="s1">${r}</b></div>`)}<small>Estimated chances · Synthetic locations</small></section></div>
 <details id="squads"><summary>Formations & player ratings</summary><div class="pitches">${lineup(0)}${lineup(1)}</div></details>
 <section class="rounds"><h2>${c.table ? "Mini league" : "Fixtures"} · ${c.results.length} played</h2>
 ${c.table ? `<table><thead><tr><th>Manager</th><th>P</th><th>GD</th><th>GF</th><th>Pts</th></tr></thead><tbody>${join(c.table, (r) => `<tr><td>${name(r.i)}</td><td>${r.p}</td><td>${r.gd}</td><td>${r.gf}</td><td>${r.pts}</td></tr>`)}</tbody></table>` : ""}
 ${fixtures}${!c.done ? `<p>Now · ${name(c.match.sides[0])} v ${name(c.match.sides[1])}</p>${c.byes.length ? "Byes · " + c.byes.map(name).join(", ") : ""}${join(c.queue, (f) => `<p>${f.round} · ${f.sides.map(name).join(" v ")}</p>`)}${c.format === "cup" && c.match.round !== "Final" ? "Winners advance to the next round" : ""}` : ""}</section></main>`;
  for (const id of open) document.getElementById(id)?.setAttribute("open", "");
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  if (scroll) root.querySelector(".feed").scrollTop = scroll;
}
