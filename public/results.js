"use strict";
const finalsUI = (() => {
  let replayTimer,
    celebrate = false,
    selected = 0,
    lastKey;
  let reconnecting = false;
  socket.on("disconnect", () => {
    reconnecting = true;
    clearInterval(replayTimer);
  });
  const by = (s) => document.querySelector(s);
  const layouts = {
    11: [[9, 10, 8], [7], [5, 6], [4, 3, 2, 1], [0]],
    5: [[3, 4], [2], [1], [0]],
  };
  function history() {
    if (!room.finals?.length) return "";
    return `<details class="fr-history"><summary>Room history · ${room.finals.length}</summary><p>Temporary · last 12 finishes in this room. A restart or redeploy can erase them.</p>${join(room.finals.slice().reverse(), (x) => `<article><b>${modes[x.mode]} · ${esc(new Date(x.at).toLocaleString())}</b><p>${join(x.rows, (p) => `${p.won ? "★ " : ""}${esc(p.name)} ${esc(p.score)} &nbsp; `)}</p>${esc(x.highlight)}</article>`)}</details>`;
  }
  function compare(r) {
    const [a, b] = Array.from(
      document.querySelectorAll(".fr-select"),
      (s) => r.rows[s.selectedIndex],
    );
    const table = by("#fr-versus");
    if (a === b) {
      table.textContent = "Choose two different managers.";
      return;
    }
    const line = (x, k, y) =>
      `<div><b>${esc(x)}</b><span>${esc(k)}</span><b>${esc(y)}</b></div>`;
    table.innerHTML =
      line(a.name, "Manager", b.name) +
      line(a.score, "Result", b.score) +
      join(Object.keys(a.stats), (k) => line(a.stats[k], k, b.stats[k])) +
      join(a.picks || [], (x) => {
        const y = b.picks.find((p) => p.index === x.index);
        return line(x.name + " · " + x.value, x.slot, y.name + " · " + y.value);
      });
  }
  function recap(r) {
    return join(r.review || [], (x) => {
      if (r.mode === "who")
        return `<article><b>${x.round} / ${esc(x.name)} · ${x.solved} solved</b><ol>${join(x.clues || [], (c) => `<li>${esc(Array.isArray(c) ? c.join(" · ") : c)}</li>`)}</ol>${join(
          x.answers || [],
          (a) =>
            `<p>${esc(nameOf(a.id))} · ${a.tier ? "✓ Clue " + a.tier : "Unsolved"} ${a.ms != null ? "· " + (a.ms / 1000).toFixed(2) + "s" : ""} · ${a.points} pts ${
              a.tries
                ?.filter((t) => t !== a.tier)
                .map((t) => " × clue " + t)
                .join("") || ""
            }</p>`,
        )}</article>`;
      return `<article><b>R${x.round} · ${esc(x.direction)} · ${esc(metric(x.key))} ${x.rate ? "/90" : ""}</b><p>${x.names.map((n, i) => (x.correct === i ? "✓ " : "") + esc(n) + " " + x.values[i]).join(" / ")}</p>${join(x.answers, (a) => `<p>${esc(nameOf(a.id))} · ${esc(x.names[a.pick] || "Timeout")} ${a.pick === x.correct ? "✓ safe" : "−1 life"}</p>`)}</article>`;
    });
  }
  function formation(row) {
    if (!row.picks) return "";
    if (room.options.mode === "xi") return xiUI.pitch(row.id,row.picks);
    return `<div class="fr-grass">${join(
      layouts[row.picks.length],
      (line) =>
        `<div>${join(line, (i) => {
          const p = row.picks.find((x) => x.index === i);
          const player = room.game?.board
            .find((x) => x.id === row.id)
            ?.picks.find((x) => x.index === i)?.p;
          return `<div>${player ? face(player) : hubFace(p)}<small>${p.slot} · ${p.rating}</small><b>${esc(p.name)}</b>${p.cost != null ? money(p.cost) : p.value} ${p.fit ? "✓" : player ? "−2" : "75% fit"}</div>`;
        })}</div>`,
    )}</div>`;
  }
  function details(r) {
    const row = r.rows[selected];
    by("#fr-share").textContent = "Share · " + row.name;
    const data = by("#fr-team");
    data.innerHTML = `<h2>${esc(row.name)} · ${esc(row.score)}</h2>${formation(row)}
 <p>${r.mode === "xi" ? "Rating · ✓ full fit or 75% fit. Q = minutes-adjusted quality. Select a player for details." : r.mode === "auction" ? "OVR above · price below. ✓ Full fit or −2 secondary. Line averages include fit." : ""}</p>
 ${
   r.mode === "higher"
     ? `<div class="fr-run" aria-label="Answers in order">${join(
         r.review || [],
         (x) => {
           const a = x.answers.find((y) => y.id === row.id);
           return a
             ? `<b>R${x.round} ${a.pick === x.correct ? "✓" : a.pick == null ? "Time" : "×"}</b>`
             : "";
         },
       )}</div>`
     : ""
 }
 <div class="fr-stats">${join(Object.entries(row.stats), ([k, v]) => `<span>${esc(k)}<strong>${esc(v)}</strong></span>`)}</div>
 ${join(row.notes, (x) => `<p>${esc(x)}</p>`)}
 ${r.mode === "xi" ? `<details><summary>Draft order & clubs</summary>${join(room.teams.find((t) => t.id === row.id).picks, (x) => `<p>${x.pos} · ${esc(x.player.name)} · ${esc(x.player.club)} · ${esc(x.player.league)}</p>`)}</details>` : ""}`;
  }
  function play(g) {
    const slider = by(".recap input");
    if (!slider || !g.events.length) return;
    const controls = document.createElement("div");
    controls.className = "fr-actions";
    slider.parentElement.after(controls);
    function move(n) {
      slider.value = n;
      gridReplay(+slider.value);
      if (+slider.value === g.events.length) stop();
    }
    function stop() {
      clearInterval(replayTimer);
      replayTimer = null;
      toggle.textContent = "Play";
    }
    function button(label, fn) {
      const el = document.createElement("button");
      el.textContent = label;
      el.onclick = fn;
      controls.append(el);
      return el;
    }
    button("Start", () => {
      stop();
      move(0);
    });
    button("Previous", () => {
      stop();
      move(+slider.value - 1);
    });
    const toggle = button("Play", () => {
      if (replayTimer) return stop();
      if (+slider.value === g.events.length) move(0);
      toggle.textContent = "Pause";
      replayTimer = setInterval(() => move(+slider.value + 1), 1150);
    });
    button("Next", () => {
      stop();
      move(+slider.value + 1);
    });
    button("Final", () => {
      stop();
      move(g.events.length);
    });
    slider.addEventListener("input", stop);
  }
  function card(r) {
    const row = r.rows[selected],
      d = document.createElement("dialog");
    d.className = "fr-card";
    d.setAttribute("aria-label", "Share result");
    d.innerHTML =
      '<canvas width="1080" height="1280" aria-label="Result preview"></canvas><div class="fr-actions"><a download="footy-rumble.png">Download PNG</a><button>Close</button></div>';
    const canvas = d.querySelector("canvas"),
      c = canvas.getContext("2d");
    function rect(x, y, w, h, fill) {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
    }
    const mint = "#78f3c4",
      gold = "#ffd36a";
    function label(s, x, y, size, color = "#fff", w = 960) {
      c.fillStyle = color;
      c.textAlign = "center";
      c.font = "bold " + size + "px sans-serif";
      c.fillText(s, x, y, w);
    }
    rect(0, 0, 1080, 1280, "#091628");
    rect(0, 0, 1080, 14, gold);
    label(
      "FOOTY RUMBLE   /   " + modes[r.mode].toUpperCase(),
      540,
      98,
      36,
      mint,
    );
    label("#" + row.rank + "   " + row.name, 540, 202, 76, gold);
    label("Final   ·   " + row.score, 540, 278, 46);
    if (row.picks) {
      rect(40, 330, 1000, 765, "#0c413e");
      rect(40, 710, 1000, 3, "#508577");
      const lines = layouts[row.picks.length];
      lines.forEach((line, j) =>
        line.forEach((i, k) => {
          const p = row.picks.find((x) => x.index === i),
            w = 988 / line.length,
            x = 46 + w * (k + 0.5),
            y = 338 + ((j + 0.5) * 750) / lines.length;
          label(p.slot + "  " + p.rating, x, y - 16, 27, mint, w - 12);
          label(p.name, x, y + 26, 31, "white", w - 10);
          if (p.cost != null) label(money(p.cost), x, y + 60, 25, gold);
        }),
      );
    } else if (r.mode === "ttt") {
      room.game.board.forEach((p, i) => {
        const x = 60 + (i % 3) * 322,
          y = 345 + Math.floor(i / 3) * 244;
        rect(
          x,
          y,
          310,
          232,
          room.game.line?.includes(i) ? "#176651" : "#162d46",
        );
        if (p) {
          label(
            room.game.order[0] === p.owner ? "X" : "O",
            x + 155,
            y + 104,
            76,
            mint,
          );
          label(p.name, x + 155, y + 166, 30, "white", 290);
        }
      });
    } else {
      const g = room.game;
      // Local monograms keep the exported canvas independent of photo rights and CORS.
      const players = r.mode === "who" ? [g.player] : g.pair;
      players.forEach((p, i) => {
        const cx = players.length === 1 ? 540 : 475 + i * 130;
        c.beginPath();
        c.arc(cx, 350, 45, 0, 2 * Math.PI);
        c.fillStyle = "#1c3b50";
        c.fill();
        label(
          p.name
            .split(/\s+/)
            .slice(0, 2)
            .map((x) => x[0])
            .join(""),
          cx,
          364,
          37,
          gold,
          78,
        );
      });
      label(
        r.mode === "who"
          ? g.player.name
          : g.pair.map((p) => p.name).join("   /   "),
        540,
        454,
        52,
        mint,
      );
      label(
        r.mode === "who"
          ? g.player.club
          : g.direction +
              " · " +
              metric(g.key) +
              " · " +
              g.values.join(" / ") +
              (g.rate ? " per 90" : ""),
        540,
        511,
        34,
      );
      Object.entries(row.stats)
        .slice(0, 6)
        .forEach(([k, v], i) => {
          let x = i % 2 ? 782 : 298,
            y = 600 + 165 * Math.floor(i / 2);
          label(k, x, y, 32, mint);
          label(v, x, y + 71, 57);
        });
    }
    label((r.winners.length ? "Winner · " : "") + r.title, 540, 1175, 44, gold);
    label(r.highlight, 540, 1240, 29);
    d.querySelector("a").href = canvas.toDataURL("image/png");
    d.querySelector("button").onclick = () => d.close();
    d.onclose = () => d.remove();
    by("#app").append(d);
    d.showModal();
  }
  function render() {
    clearInterval(replayTimer);
    replayTimer = null;
    const r = room?.result;
    if (!r) {
      if (room?.status === "lobby" && by(".lobby-side"))
        by(".lobby-side").insertAdjacentHTML("beforeend", history());
      return;
    }
    const app = by("#app"),
      g = room.game,
      grid = r.mode === "ttt",
      auction = r.mode === "auction";
    const key = g?.match || room.generation;
    if (key !== lastKey) {
      selected = 0;
      lastKey = key;
      scrollTo(0, 0);
    }
    const animate =
      celebrate && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    celebrate = false;
    by("#ra-awards")?.remove();
    const section = document.createElement("section");
    section.dataset.mode = r.mode;
    section.className = "fr-final" + (animate ? " fr-enter" : "");
    const picker = (i) =>
      `<select aria-label="Manager ${i + 1}" class="fr-select">${join(r.rows, (x, j) => `<option ${j === i ? "selected" : ""}>${esc(x.name)}</option>`)}</select>`;
    const score = grid
      ? r.rows.map((x) => x.score).join(" – ")
      : r.rows[0].score;
    section.innerHTML = `<div class="fr-hero ${auction ? "ra-win" : ""}">
 <small>${modes[r.mode]} &nbsp; / &nbsp; ${r.winners.length > 1 ? "Joint winners" : r.winners.length ? "Winner" : "Full time"}</small>
 <h1 role="status">${esc(r.title)} <span>${esc(score)}</span></h1>
 <div class="fr-key">${r.mode === "who" ? hubFace(g.player) : ""}${esc(r.highlight)}</div><p>${esc(r.rule)}</p>
 <div class="fr-actions"><button id="fr-share">Share result</button>${grid ? "" : back()}${animate ? '<button id="fr-skip">Skip reveal</button>' : ""}</div></div>
 <div class="fr-places">${join(r.rows, (x, i) => `<button data-rank="${x.rank}" data-team="${i}" aria-pressed="${selected === i}"><small>#${x.rank} ${x.id === room.me ? " · You" : ""}</small><b>${esc(x.name)}</b>${esc(x.score)} ${x.gap ? "(−" + x.gap + ")" : ""}<small>${esc(x.awards.join(" · "))}</small></button>`)}</div>
 ${r.mode === "who" ? `<div class="fr-gallery">${join(r.review || [], (x) => `<div>${hubFace(x)}<b>${esc(x.name)}</b><small>${x.solved} solved</small></div>`)}</div>` : ""}
 <div id="fr-board"></div>
 <details id="fr-analysis" ${grid ? "" : "open"}><summary>${r.rows[0].picks ? "Squad & analysis" : "Performance"} · select a manager above</summary><div id="fr-team"></div></details>
 ${r.rows.length > 1 ? `<details id="fr-compare"><summary>Compare managers</summary>${picker(0)} ${picker(1)}<div id="fr-versus"></div></details>` : ""}
 ${r.review?.length ? `<details><summary>${r.mode === "who" ? "Clue timeline" : "Answer review"} · ${r.review.length} round${r.review.length === 1 ? "" : "s"}</summary>${recap(r)}</details>` : ""}
 ${auction ? replay(g) : ""}
 ${r.rows[0].rivalry ? `<details><summary>Rivalry · same room lineup</summary>${join(r.rows, (x) => `<p>${esc(x.name)} · ${x.rivalry.wins}W ${x.rivalry.losses}L ${x.rivalry.draws}D · ${x.rivalry.streak} consecutive wins</p>`)}</details>` : ""}
 ${history()}${room.hostId === room.me && !grid ? '<button onclick="endRoom()">End room</button>' : ""}${room.me === "spectator" ? '<a href="/">Exit spectator view</a>' : ""}`;
    const board = grid ? by(".gridgame") : null;
    app.replaceChildren(section);
    if (board) {
      by("#fr-board").append(board);
      play(g);
    }
    if (animate) {
      const skip = by("#fr-skip");
      skip.onclick = () => {
        section.classList.remove("fr-enter");
        skip.remove();
      };
      setTimeout(skip.onclick, 1550);
    }
    by("#fr-share").onclick = () => {
      try {
        card(r);
      } catch {
        warn("Preview unavailable. Try again or use a screenshot.");
      }
    };
    section.querySelectorAll("[data-team]").forEach(
      (b) =>
        (b.onclick = () => {
          selected = +b.dataset.team;
          section
            .querySelectorAll("[data-team]")
            .forEach((x) => x.setAttribute("aria-pressed", x === b));
          details(r);
          by("#fr-analysis").open = true;
        }),
    );
    if (r.rows.length > 1) {
      section
        .querySelectorAll(".fr-select")
        .forEach((s) => (s.onchange = () => compare(r)));
      compare(r);
    }
    details(r);
  }
  return {
    render,
    transition: (before, after) => {
      celebrate =
        !reconnecting &&
        !!after.result &&
        ["playing", "draft"].includes(before?.status) &&
        before.code === after.code &&
        (before.game?.match || before.generation) ===
          (after.game?.match || after.generation);
      reconnecting = false;
    },
  };
})();
