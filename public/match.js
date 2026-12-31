let synced = false,
  syncing = false,
  sound = false,
  audio,
  lastCue,
  pending = null;
async function syncTime() {
  if (!socket.connected || syncing) return;
  syncing = true;
  try {
    const start = Date.now(),
      sample = await socket.timeout(3000).emitWithAck("sync", {});
    if (sample.ok && Date.now() - start < 1500) {
      offset = sample.now - (start + Date.now()) / 2;
      synced = true;
    }
  } catch {
  } finally {
    syncing = false;
    countdown();
  }
}
function connection() {
  document.querySelector("#connection").textContent = socket.connected
    ? "● Connected"
    : "Reconnecting…";
}
socket.on("connect", () => {
  connection();
  syncTime();
});
socket.on("disconnect", () => {
  pending = null;
  synced = false;
  connection();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    countdown();
    syncTime();
  }
});
setInterval(syncTime, 15000);
function toggleSound(btn) {
  if (!audio) audio = new AudioContext();
  audio.resume();
  sound = !sound;
  btn.textContent = sound ? "Sound on" : "Sound off";
  btn.setAttribute("aria-pressed", String(sound));
}
function clock(now, left) {
  const el = document.querySelector("#pick-clock");
  const o = room.options,
    phase = room.game?.phase;
  const seconds =
    phase === "reveal"
      ? o.mode === "higher"
        ? 4.5
        : 5
      : o.mode === "xi"
        ? o.pickSeconds
        : o.mode === "who"
          ? o.interval
          : o.mode === "ttt"
            ? o.format === "Blitz"
              ? 10
              : o.turnTime
            : o.seconds;
  el.parentElement.style.setProperty(
    "--remain",
    Math.min(100, Math.max(0, (room.deadline - now) / (seconds * 10))) + "%",
  );
  const urgent = left <= 5 && phase !== "reveal" && !room.pause;
  el.parentElement.classList.toggle("last-five", urgent);
  if (room.pause && document.querySelector("#autoResume"))
    document.querySelector("#autoResume").textContent = Math.max(
      0,
      Math.ceil((room.pause.until - Date.now() - offset) / 1000),
    );
  if (urgent && left === 5 && sound && lastCue !== room.deadline) {
    lastCue = room.deadline;
    const tone = audio.createOscillator(),
      gain = audio.createGain();
    gain.gain.value = 0.035;
    tone.connect(gain).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.09);
  }
}
function controls() {
  const host = room?.hostId === room?.me;
  const active =
    room?.options.mode !== "auction" &&
    room?.deadline &&
    room.game?.phase !== "reveal";
  document.querySelector("#matchbar").innerHTML = room
    ? `${room.multiple ? "Shared session · first answer counts" : ""} ${room.hostAway ? "Host offline · transfer after 60s" : ""}
 ${room.pause ? '<b>Paused · resumes in <span id="autoResume"></span>s</b>' : ""}
 ${active && host ? (room.pause ? "<button onclick=\"request('resumeClock')\">Resume</button>" : `<button onclick="request('pause')" ${room.pauses >= 2 ? "disabled" : ""}>Pause · ${2 - room.pauses} left</button>`) : ""}`.trim()
    : "";
  if (room?.pause)
    document
      .querySelectorAll(
        ".stat-card,.versus,#guess,.arena form button,.next-btn,#suggest button",
      )
      .forEach((x) => (x.disabled = true));
}
function readyPanel(host) {
  if (room.options.mode === "auction") {
    const offline = room.players.filter(p=>!p.online).length;
    const solo = room.players.length === 1;
    const message = offline
      ? "Offline seats block the tutorial. Reconnecting restores the seat. " + (host ? "Wait or remove offline managers." : "Only the host can remove a manager.")
      : solo ? "Invite a friend to unlock the shared tutorial, or practise below."
      : host ? "Open six steps for everyone. Start Auction unlocks when every manager is online and ready."
      : "The host opens the tutorial for everyone. Read all six steps on your device, then mark yourself ready.";
    return `<section class="tutorial-entry" aria-label="Auction tutorial">
      <small>01 &nbsp; Rules &nbsp; / &nbsp; 02 &nbsp; Ready &nbsp; / &nbsp; 03 &nbsp; Kickoff</small>
      ${host ? `<button class="action start-v2" aria-describedby="tutorial-help" onclick="request('start')" ${offline || solo ? "disabled":""}>Start How to Play →</button>` : "<strong>Waiting for the host</strong>"}
      <p id="tutorial-help" role="status">${message}</p></section>${solo && host ? practicePanel() : ""}`;
  }
  const me = room.players.find((x) => x.id === room.me);
  const online = room.players.filter((x) => x.online).length;
  const waiting = room.players.filter(
    (x) => x.id !== room.hostId && (!x.online || !x.ready),
  ).length;
  if (!host)
    return `<button class="action ready" aria-pressed="${!!me.ready}" onclick="request('ready',{value:${!me.ready}})">${me.ready ? "✓ Ready · undo" : "I'm ready"}</button><p>Changing settings resets readiness.</p>`;
  return `<button class="action start-v2" onclick="request('start')" ${online < 2 || waiting ? "disabled" : ""}>${online < 2 ? "Need two online" : waiting ? "Waiting for " + waiting : "Start " + modes[room.options.mode] + " →"}</button>${waiting && online >= 2 ? '<button onclick="startNow(false)">Start without all ready…</button>' : ""}`;
}
function startNow(again) {
  if (
    confirm(
      (again
        ? "Replay with the same settings?"
        : "Start before everyone is ready?") +
        " Offline managers stay in play and may time out.",
    )
  )
    request(again ? "again" : "start", {
      override: true,
      generation: room.generation,
    });
}
function guide(host) {
  if (room.options.mode === "auction") return auctionGuide(room.options);
  if (room.options.mode === "ttt")
    return `<section class="guide"><p>Casual favours familiar players. Standard mixes everyday links with a couple of tougher squares. Expert rewards deeper career knowledge.</p>Blitz 10s · Classic and series 15 / 25 / 40s<p>Use senior appearances, including loans. Countries mean national teams. Wrong, repeated or late answers pass the turn. Most squares wins on a full grid or after 12 consecutive misses. Series play to two or three wins. Draws replay. Rotate after each match or series, with a three-win cap.</p><small>Historical coverage varies · Data by <a href="https://github.com/fm-devlab/11footy-dataset">11footy</a> (adapted, CC BY-NC 4.0)</small></section>`;
  const o = room.options,
    xi = o.mode === "xi",
    who = o.mode === "who",
    key = xi ? "pickSeconds" : who ? "interval" : "seconds";
  const times = xi ? [30, 60, 120] : who ? [6, 8, 10] : [8, 12, 20];
  const estimate = xi
    ? `${o.pickSeconds}s per pick · up to ${Math.ceil((11 * room.players.length * o.pickSeconds) / 60)} min of picks`
    : who
      ? `Up to ${5 * o.interval + 5}s per round · about ${Math.ceil((o.rounds * (5 * o.interval + 5)) / 60)} min maximum`
      : `${o.seconds}s per decision + 4.5s reveal · 10 rounds ≈ ${Math.ceil((o.seconds + 4.5) / 6)} min`;
  const rules = xi
    ? "Each pair reverses the order. Pick one of six hidden players or get a random available card at zero. Picks reveal instantly. Score up to 80 for quality, 15 for fit and 5 for balance."
    : who
      ? "Nation → league → age and role → stats → club. One full-name guess per clue. First four clues pay 500 / 400 / 300 / 200 plus up to 50 for speed. Club pays exactly 100. Highest total wins, ties share rank."
      : "Choose the higher or lower displayed metric. Per 90 adjusts for minutes played. A miss or timeout costs a life. Last survivor wins. Simultaneous final eliminations draw.";
  return `<section class="guide">${host ? join(["Quick", "Standard", "Relaxed"], (v, i) => `<button aria-pressed="${o[key] === times[i]}" onclick="request('settings',{key:'${key}',value:${times[i]}})">${v} · ${times[i]}s</button>`) : ""}<p>${estimate}</p><details><summary>Quick rules &amp; pauses</summary><p>${rules}</p><p>Two 30-second host pauses per game. At least two managers must be online. Offline managers remain in the game.</p></details></section>`;
}
function sendMove(event, data) {
  if (!socket.connected || room.pause || pending) return;
  const ticket = {};
  pending = ticket;
  socket.timeout(4000).emit(event, { ...session, ...data }, (err, res) => {
    if (pending !== ticket) return;
    pending = null;
    if (err || !res?.ok)
      warn(err ? "No confirmation. Check your selection." : res.error);
  });
}
document.addEventListener("keydown", (e) => {
  if (e.target.id !== "guess") return;
  const buttons = [...document.querySelectorAll("#suggest button")];
  if (!buttons.length) return;
  let i = buttons.findIndex((x) => x.classList.contains("highlight"));
  if (e.key === "Enter" && i >= 0) {
    e.preventDefault();
    buttons[i].click();
    return;
  }
  if (e.key === "Escape") {
    document.querySelector("#suggest").replaceChildren();
    return;
  }
  if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
  e.preventDefault();
  i =
    e.key === "ArrowDown"
      ? (i + 1) % buttons.length
      : i <= 0
        ? buttons.length - 1
        : i - 1;
  buttons.forEach((b, j) => b.classList.toggle("highlight", j === i));
  buttons[i].scrollIntoView({ block: "nearest" });
});

socket.connect();
