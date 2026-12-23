function gridArena() {
  const g = room.game,
    host = room.hostId === room.me,
    end = g.phase === "finished",
    mine = !end && !room.pause && g.order[g.turn] === room.me;
  const manager = (id) =>
    esc(nameOf(id)) +
    (id === room.me ? " (you)" : "") +
    (room.players.find((p) => p.id === id)?.online ? "" : " · offline");
  const header = (s) =>
    `<div class="criterion"><small>${esc(
      s
        .split(" ")
        .map((x) => x[0])
        .join("")
        .slice(0, 3)
        .toUpperCase(),
    )}</small>${esc(s)}</div>`;
  const matrix = g.rows
    .map(
      (row, r) =>
        header(row) +
        g.cols
          .map((col, c) => {
            const i = r * 3 + c,
              x = g.board[i],
              mark = x ? (x.owner === g.order[0] ? "X" : "O") : "";
            return `<button class="${mark} ${g.line?.includes(i) ? "won" : ""}" ${!mine || x ? "disabled" : ""} aria-label="${esc(row + " and " + col + (x ? " · " + x.name + " · " + nameOf(x.owner) : ""))}" onclick="gridPick(${i})">${x ? "<strong>" + mark + "</strong>" + esc(x.name.split(" ").at(-1)) : "＋"}</button>`;
          })
          .join(""),
    )
    .join("");
  document.querySelector("#app").innerHTML = `<main class="gridgame">
 <div class="gridrow"><b>04 / FOOTY TIC-TAC-TOE</b> ${esc(room.code)} ${host ? '<button onclick="endRoom()">End room</button>' : ""}</div>
 <div class="duel">${join(g.order.slice(0, 2), (id, i) => `<div class="${i ? "O" : "X"} ${!end && i === g.turn ? "current" : ""}">${i ? "O" : "X"} · ${manager(id)} <b>${g.board.filter((x) => x?.owner === id).length}</b></div>`)}</div>
 <div class="timer-pill" role="status">${end ? (g.winner ? manager(g.winner) + " wins!" : "Draw") : room.pause ? "Paused" : mine ? "Your turn" : manager(g.order[g.turn]) + " to play"} <b id="pick-clock"></b></div>
 <div class="matrix"><div class="criterion">${g.board.filter((x) => !x).length} open</div>${g.cols.map(header).join("")}${matrix}</div>
 <p role="status" class="${g.feedback && !g.feedback.endsWith("!") ? "miss" : ""}">${esc(g.feedback || "Match both headers · countries mean international caps")}</p>
 <p class="muted">Queue · ${g.order.slice(2).map(manager).join(" → ") || "No one waiting"}</p>
 ${
   end
     ? `<p>${g.board
         .filter(Boolean)
         .map((x) => esc(x.name))
         .join(
           " · ",
         )}</p>${host ? `<button class="action" onclick="request('again',{override:true})">${g.order.length > 2 ? "Next opponent" : "Rematch"}</button> ${g.order.length > 2 ? '<button onclick="request(&quot;again&quot;,{override:true,rotate:true})">Rotate queue</button>' : ""} <button onclick="request('hub')">Return to hub</button>` : "Waiting for host"}`
     : host
       ? `<details><summary>Manage room</summary>${join(
           room.players.filter((p) => p.id !== room.me),
           (p) =>
             `<button onclick="request('kick',{playerId:'${p.id}'})">Remove ${esc(p.name)}${g.order.slice(0, 2).includes(p.id) ? " · ends board" : ""}</button>`,
         )}</details>`
       : ""
 }
 </main>`;
  countdown();
}
function gridPick(cell) {
  const g = room.game,
    d = document.createElement("dialog");
  d.className = "gridpick";
  d.setAttribute("aria-labelledby", "gridtitle");
  d.innerHTML = `<div class="gridrow"><b id="gridtitle">${esc(g.rows[Math.floor(cell / 3)])} × ${esc(g.cols[cell % 3])}</b><time></time><button aria-label="Close">×</button></div>
 <input autofocus autocomplete="off" aria-label="Search footballers" maxlength="64" placeholder="Type at least two letters">
 <section aria-live="polite"></section><button class="action" disabled>Confirm player</button>`;
  document.querySelector(".gridgame").append(d);
  const input = d.querySelector("input"),
    list = d.querySelector("section"),
    send = d.querySelector(".action");
  let seq = 0,
    timer,
    selected;
  const tick = () => {
    if (!d.isConnected || !d.open) return;
    d.querySelector("time").textContent =
      document.querySelector("#pick-clock").textContent;
    setTimeout(tick, 250);
  };
  d.querySelector("button").onclick = () => d.close();
  d.onclose = () => {
    clearTimeout(timer);
    d.remove();
  };
  input.oninput = () => {
    const n = ++seq,
      q = input.value.trim();
    send.disabled = true;
    selected = null;
    send.textContent = "Confirm player";
    list.replaceChildren();
    clearTimeout(timer);
    if (q.length < 2) return;
    timer = setTimeout(
      () =>
        socket.emit("gridSearch", { ...session, q }, (res) => {
          if (n !== seq || !d.open) return;
          list.textContent = res.results?.length
            ? ""
            : res.ok
              ? "No results"
              : "Try again";
          for (const p of res.results || []) {
            const b = document.createElement("button");
            b.textContent = p.name + " · " + (p.year || "#" + p.id);
            b.onclick = () => {
              selected = p.id;
              input.value = b.textContent;
              list.replaceChildren();
              send.disabled = false;
              send.focus();
            };
            list.append(b);
          }
        }),
      160,
    );
  };
  d.onkeydown = (e) => {
    const items = [...list.children],
      i = items.indexOf(e.target);
    if (!items.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      items[
        (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
      ].focus();
    } else if (e.key === "Enter" && e.target === input) {
      e.preventDefault();
      items[0].focus();
    }
  };
  send.onclick = () => {
    if (!selected || send.disabled) return;
    send.disabled = true;
    request("answer", {
      nonce: g.nonce,
      value: { board: g.id, cell, id: selected, action: g.nonce },
    });
    d.close();
  };
  d.showModal();
  tick();
}
