function portrait(p) {
  const url = p.photo?.url;
  const packed = /^\/grid-photo\/([0-9]+|cantona)\/[a-f0-9]{16}$/.exec(
    p.thumbnail,
  );
  const src =
    packed && packed[1] === p.id
      ? p.thumbnail
      : p.local && /^(cantona|[0-9]+)$/.test(p.id)
        ? "/portraits/" + p.id + ".jpg"
        : url;
  return `<span class="face" role="img" aria-label="${esc(p.name || "Player")}">${esc(
    (p.name || "?")
      .split(" ")
      .map((x) => x[0])
      .slice(0, 2)
      .join(""),
  )}${/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\//.test(url) ? `<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="${esc(src)}" data-remote="${esc(url)}" onerror="if(this.src!==this.dataset.remote && this.dataset.remote){const remote=this.dataset.remote;delete this.dataset.remote;this.src=remote}else this.remove()">` : ""}</span>`;
}
function credit(p) {
  const a = p.photo;
  return a
    ? `<small class="credit">Photo${p.thumbnail ? " (resized WebP, same licence)" : ""} · ${esc(a.author)} · <a target="_blank" rel="noopener" href="${esc(a.source)}">Commons</a> · <a target="_blank" rel="noopener" href="${esc(a.link)}">${esc(a.license)}</a></small>`
    : "";
}
function profileCard(i) {
  const g = room.game,
    p = g.board[i],
    d = document.createElement("dialog");
  d.className = "gridpick profile";
  d.setAttribute("aria-label", p.name);
  d.innerHTML = `<button aria-label="Close" onclick="this.closest('dialog').close()">×</button>${portrait(p)}<h2>${esc(p.name)}</h2>
 <p>${esc(g.rows[Math.floor(i / 3)])} × ${esc(g.cols[i % 3])}</p><p>${esc(p.nations?.join(" · "))} ${esc(p.year)}</p>
 <p>Claimed by ${esc(nameOf(p.owner))}</p>${credit(p)}<p class="muted">Senior appearances · 11footy and historical supplements</p>`;
  document.querySelector(".gridgame").append(d);
  d.onclose = () => d.remove();
  d.showModal();
}
function gridReplay(step) {
  const g = room.game;
  if (!g?.events) return;
  const shown = new Set(
    g.events
      .slice(0, step)
      .filter((e) => e.type === "claim")
      .map((e) => e.cell),
  );
  document.querySelectorAll(".matrix button").forEach((el, i) => {
    el.classList.toggle("future", !shown.has(i));
    el.disabled = !shown.has(i);
    el.classList.toggle("won", step === g.events.length && g.line?.includes(i));
  });
  const e = g.events[step - 1];
  document.querySelector("#playhead").textContent = e
    ? [
        step + "/" + g.events.length,
        nameOf(e.actor),
        e.type,
        e.cell != null
          ? g.rows[Math.floor(e.cell / 3)] + " × " + g.cols[e.cell % 3]
          : "",
        e.name,
        (e.elapsed / 1000).toFixed(1) + "s",
      ]
        .filter(Boolean)
        .join(" · ")
    : "Kickoff";
}
function gridResult(g, manager) {
  const events = g.events || [];
  const avg = (ms, n) => (n ? (ms / n / 1000).toFixed(1) + "s" : "—");
  return `<section class="recap">
 <b>${esc(g.reason)} · ${Math.round(g.duration / 1000)}s active</b>
 ${join(g.order.slice(0, 2), (id) => {
   const all = events.filter((e) => e.actor === id),
     attempts = all.filter((e) => e.type !== "timeout"),
     hits = attempts.filter((e) => e.type === "claim").length;
   return `<p>${manager(id)} · ${hits} correct · ${attempts.length - hits} wrong · ${all.length - attempts.length} timed out · avg ${avg(
     attempts.reduce((a, e) => a + e.elapsed, 0),
     attempts.length,
   )}</p>`;
 })}
 <label>Replay turns<input aria-label="Replay turns" type="range" min="0" max="${events.length}" value="${events.length}" oninput="gridReplay(+this.value)"></label>
 <div id="playhead" aria-live="polite">Full time · ${events.length} turns</div>
 <details><summary>Answers & alternatives</summary>${join(g.alternatives || [], (list, i) => `<h4>${esc(g.rows[Math.floor(i / 3)])} × ${esc(g.cols[i % 3])}</h4>${join([g.board[i], ...list].filter(Boolean), (p) => `<div class="choice">${portrait(p)}<div>${p.owner ? "✓ " : ""}${esc(p.name)}${credit(p)}</div></div>`)}`)}<small>11footy · CC BY-NC 4.0 and historical supplements</small></details>
 <details><summary>Room leaderboard</summary>${join(
   Object.entries(room.gridStats || {}).sort((a, b) => b[1].wins - a[1].wins),
   ([id, s]) =>
     `<p><b>${manager(id)}</b> · ${s.games} boards · ${s.wins}W ${s.losses}L · best streak ${s.best}<br>${s.correct} claimed · ${s.wrong} wrong · ${Math.round((100 * s.correct) / Math.max(1, s.correct + s.wrong))}% accuracy · avg ${avg(s.time, s.correct + s.wrong)}</p>`,
 )}</details></section>`;
}
function gridArena() {
  const g = room.game,
    host = room.hostId === room.me,
    end = g.phase === "finished",
    mine = !end && !room.pause && g.order[g.turn] === room.me;
  const open = document.querySelector("dialog.gridpick[data-cell]");
  const restore =
    open && open.dataset.nonce === g.nonce && mine
      ? {
          cell: +open.dataset.cell,
          text: open.querySelector("input").value,
          selected: open.dataset.selected,
        }
      : null;
  const manager = (id) =>
    esc(nameOf(id)) +
    (id === room.me ? " (you)" : "") +
    (room.players.find((p) => p.id === id)?.online ? "" : " · offline");
  const s = g.series;
  const count = (id) => g.board.filter((c) => c?.owner === id).length;
  const score = g.order
    .slice(0, 2)
    .map(count)
    .sort((a, b) => b - a)
    .join("–");
  const reason = g.line
    ? "three in a row"
    : g.misses >= 12
      ? "12 consecutive misses" +
        (g.events?.at(-1)?.type === "timeout" ? " (last turn timed out)" : "")
      : g.board.every(Boolean)
        ? "full-board majority"
        : "no eligible moves left";
  const verdict = end
    ? (s?.done ? manager(s.winner) + " wins the series · " : "") +
      (g.winner
        ? s?.done
          ? "Deciding board"
          : manager(g.winner) + " wins"
        : "Draw") +
      (g.line ? "" : " " + score) +
      " — " +
      reason
    : "";
  const header = (s, i) => {
    const badge = g.badges[i],
      lit =
        g.last != null &&
        (i === Math.floor(g.last / 3) || i === 3 + (g.last % 3));
    return `<div class="criterion ${lit ? "lit" : ""}">${badge.code ? `<img width="32" height="24" alt="" src="/flags/${badge.code}.svg" onerror="this.remove()">` : `<small>${esc(badge.initials)}</small>`}${esc(s)}</div>`;
  };
  const matrix = g.rows
    .map(
      (row, r) =>
        header(row, r) +
        g.cols
          .map((col, c) => {
            const i = r * 3 + c,
              x = g.board[i],
              mark = x ? (x.owner === g.order[0] ? "X" : "O") : "";
            return `<button class="${mark} ${g.line?.includes(i) ? "won" : ""} ${g.last === i ? "newclaim" : ""}" ${!mine && !x ? "disabled" : ""} aria-label="${esc(row + " and " + col + (x ? " · " + x.name + " · " + nameOf(x.owner) : ""))}" onclick="${x ? "profileCard" : "gridPick"}(${i})">${x ? portrait(x) + "<strong>" + mark + "</strong><span>" + esc(x.name.split(" ").at(-1)) + "</span>" : "＋"}</button>`;
          })
          .join(""),
    )
    .join("");
  const queue = g.order.slice(2),
    next = queue.find((id) =>
      room.players.some((p) => p.id === id && p.online),
    );
  document.querySelector("#app").innerHTML = `<main class="gridgame">
 <div class="gridrow"><b>04 / FOOTY TIC-TAC-TOE</b> ${esc(room.code)} ${host ? '<button onclick="endRoom()">End room</button>' : ""}</div>
 <div class="gridmeta">${esc(room.options.format || "Classic")} · ${esc(room.options.difficulty)} ${
   s
     ? " · Board " +
       s.round +
       " · " +
       g.order
         .slice(0, 2)
         .map((id) => s.wins[id] || 0)
         .join(" – ")
     : ""
 }</div>
 <div class="duel">${join(g.order.slice(0, 2), (id, i) => `<div class="${i ? "O" : "X"} ${!end && i === g.turn ? "current" : ""}">${i ? "O" : "X"} · ${manager(id)} <b>${g.board.filter((x) => x?.owner === id).length}</b></div>`)}</div>
 <div class="timer-pill" role="status">${end ? verdict : room.pause ? "Paused" : mine ? "Your turn" : manager(g.order[g.turn]) + " to play"} <b id="pick-clock"></b></div>
 <div class="matrix"><div class="criterion corner">${g.board.filter((x) => !x).length} open</div>${join(g.cols, (c, i) => header(c, i + 3))}${matrix}</div>
 <p role="status" class="${g.feedback && !g.feedback.endsWith("!") ? "miss" : ""}">${esc(g.feedback || "Match both teams · countries mean international caps")}${!end && g.misses >= 8 ? "<br>" + (12 - g.misses) + " misses until the square count decides" : ""}</p>
 <div class="standby">${next ? "Next challenger · " + manager(next) : "Queue · No challenger online"}${queue.length ? "<br>Watching · " + queue.map(manager).join(" → ") : ""}<br>Streak · ${(end && (!s || s.done) ? g.winner : g.lastWinner) ? manager(end && (!s || s.done) ? g.winner : g.lastWinner) + " " + (end ? g.streak : g.prior) : "0"} / 3</div>
 ${
   end
     ? `<div class="gridactions">${host ? `<button class="action" onclick="request('again',{board:room.game.id,override:true})">${s && !s.done ? "Next board" : queue.length ? "Next opponent" : "Rematch"}</button> ${queue.length && (!s || s.done) ? '<button onclick="request(&quot;again&quot;,{board:room.game.id,override:true,rotate:true})">Rotate queue</button>' : ""} <button onclick="request('hub')">Return to hub</button>` : "Waiting for host"}</div>${gridResult(g, manager)}`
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
  if (restore) {
    gridPick(restore.cell, restore.selected);
    const input = document.querySelector(".gridpick input");
    input.value = restore.text;
    if (!restore.selected) input.oninput();
  }
}
function gridPick(cell, restored) {
  const g = room.game,
    d = document.createElement("dialog");
  const square = document.querySelectorAll(".matrix button")[cell];
  square.classList.add("selected");
  d.dataset.cell = cell;
  d.dataset.nonce = g.nonce;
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
  if (restored) {
    selected = restored;
    d.dataset.selected = selected;
    send.disabled = false;
    send.textContent = "Confirm selection";
  }
  const tick = () => {
    if (!d.isConnected || !d.open) return;
    d.querySelector("time").textContent =
      document.querySelector("#pick-clock").textContent;
    setTimeout(tick, 250);
  };
  d.querySelector("button").onclick = () => d.close();
  d.onclose = () => {
    clearTimeout(timer);
    square.classList.remove("selected");
    d.remove();
    square.focus();
  };
  input.oninput = () => {
    const n = ++seq,
      q = input.value.trim();
    send.disabled = true;
    selected = null;
    delete d.dataset.selected;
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
            const identity = p.name + " · " + (p.year || "#" + p.id);
            b.dataset.id = p.id;
            b.innerHTML =
              portrait(p) +
              "<span>" +
              esc(identity) +
              "<small>" +
              esc(p.nations.join(" · ")) +
              " · #" +
              esc(p.id) +
              "</small></span>";
            b.onclick = () => {
              selected = p.id;
              d.dataset.selected = p.id;
              send.textContent = "Confirm " + p.name;
              input.value = identity;
              list.replaceChildren();
              send.disabled = false;
              send.focus();
            };
            list.append(b);
            if (p.photo)
              b.insertAdjacentHTML(
                "afterend",
                '<details class="source"><summary>Photo credit</summary>' +
                  credit(p) +
                  "</details>",
              );
          }
        }),
      160,
    );
  };
  d.onkeydown = (e) => {
    const items = [...list.querySelectorAll("button")],
      i = items.indexOf(e.target);
    if (!items.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      items[
        ((i === -1 && e.key === "ArrowUp" ? 0 : i) +
          (e.key === "ArrowDown" ? 1 : -1) +
          items.length) %
          items.length
      ].focus();
    } else if (e.key === "Enter" && e.target === input) {
      e.preventDefault();
      items[0].focus();
    }
  };
  send.onclick = () => {
    if (!selected || send.disabled) return;
    if (!socket.connected) return warn("Reconnecting…");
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
