// Local guides. Server options always take precedence.
const playbook = {
  xi: [
    "Draft",
    "Read the stats. Draft a hidden XI.",
    "Choose one of six anonymous players at each position. The order reverses for the next pick.",
    "Build for quality (80%), positional fit (15%) and balance (5%). A timeout makes a random available pick.",
  ],
  higher: [
    "Survival",
    "Pick the right stat. Keep your lives.",
    "Choose the player who matches Higher or Lower for the stat on screen. Per 90 adjusts for playing time.",
    "A wrong answer or timeout costs one life. Last survivor wins. If the last survivors go out together, they draw.",
  ],
  who: [
    "Trivia",
    "Solve a player in five clues.",
    "Guess once per clue as nation, league, role, stats and club appear.",
    "Earlier solves earn more. Up to 50 speed points apply on the first four clues. The club clue pays 100. Highest total wins.",
  ],
  ttt: [
    "Head to head",
    "Link two categories. Claim three in a row.",
    "Pick a square and name an unused player who matches both headers. A wrong answer or timeout passes the turn.",
    "Three in a row wins. A full board or 12 consecutive misses goes to the most squares. Equal counts draw.",
  ],
  auction: [
    "Live bidding",
    "Build a squad as prices fall.",
    "The first valid claim to reach the server wins. Your maximum bid protects funds for the remaining slots.",
    "With penalties on, miss the group and take a fallback. Otherwise open slots fill at full time. Highest squad rating wins. Cash breaks ties.",
  ],
};
const crests = {
  xi: '<path d="M9 19 23 10q9 10 18 0l14 9-7 12-6-3v25H22V28l-6 3Z"/><path d="M26 29l3-2v14m3-12 3-2v14"/>',
  higher: '<path d="M19 51V11L7 24m12-13 12 13m14-13v40L33 38m12 13 12-13"/>',
  who: '<path d="M11 27V11h16m10 0h16v16M11 37v16h16m10 0h16V37M24 26c1-13 21-8 15 2-3 4-7 3-7 10m0 6v1"/>',
  ttt: '<path d="M23 7v50M41 7v50M7 23h50M7 41h50M9 9l9 9m0-9-9 9m36 27 10 10m0-10L45 55"/><circle cx="32" cy="32" r="5"/><circle cx="50" cy="14" r="5"/>',
  auction:
    '<path d="M8 54h30M12 48h22M36 10l17 17-13 13-17-17zm-7 19L9 49m9-28 16 16m2-32 22 22"/>',
};
function emblem(k) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 64 64" stroke="currentColor" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">' +
    crests[k] +
    "</svg>"
  );
}
let preferredMode;
function learn(k) {
  const [type, , one, two] = playbook[k];
  const d = document.createElement("dialog");
  d.className = "playbook";
  d.setAttribute("aria-labelledby", "rules-title");
  d.innerHTML = `<div class="guide-art" data-mode="${k}">${emblem(k)}<button aria-label="Close" onclick="this.closest('dialog').close()">×</button></div><div><small>${type} · 2–6 managers</small><h2 id="rules-title">${modes[k]}</h2><p>${one}</p><p>${two}</p><button class="action">${room ? "Got it" : "Set up " + modes[k]} →</button></div>`;
  d.querySelector(".action").onclick = () => {
    d.close();
    if (!room) {
      preferredMode = k;
      document.querySelector("#hostLabel").textContent =
        modes[k] + " · Your name";
      document.querySelector("#hostName").focus();
    }
  };
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}
function club(pre) {
  return `<main class="club">
 <section class="marquee"><div class="poster" aria-hidden="true"></div>
 <div class="headline"><div class="eyebrow">Private rooms &nbsp; / &nbsp; 2–6 managers</div>
 <h1>Five games.<br><em>One rivalry.</em></h1>
 <p>Create a room and share the code, or join your friends below.</p></div></section>
 <div class="ticket ${pre ? "invited" : ""}">
 <form class="entry" onsubmit="event.preventDefault();enterClub(this,'create')"><label><span id="hostLabel">${preferredMode ? modes[preferredMode] + " · Your name" : "Your manager name"}</span><input id="hostName" autocomplete="nickname" placeholder="Enter your name" maxlength="28"></label><button class="action">Create private room →</button></form>
 <form class="entry" onsubmit="event.preventDefault();enterClub(this,'join')"><label>Joining friends?<input id="joinName" autocomplete="nickname" placeholder="Your name" maxlength="28"></label><label>Room code<input id="joinCode" autocapitalize="characters" maxlength="6" value="${esc(pre)}" placeholder="ABC123"></label><button>Join room →</button></form></div>
 <div class="lineup"><h2>The line-up</h2><button onclick="spectate()">◉ &nbsp; Watch live auction</button></div>
 <div class="fixtures">${join(Object.keys(modes), (k, i) => `<button data-mode="${k}" onclick="learn('${k}')"><span class="poster-icon"><small>0${i + 1}</small>${emblem(k)}<span>↗</span></span><b>${modes[k]}</b><span>${playbook[k][1]}<span class="fixture-meta">${k === "ttt" ? "2 play · up to 6 rotate" : k === "auction" ? "2–6 or solo practice" : "2–6 managers"} · Rules ↗</span></span></button>`)}</div>
 </main>`;
}
function enterClub(form, action) {
  if (!socket.connected) return warn("Reconnecting…");
  const button = form.querySelector("button");
  if (button.disabled) return;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  const id = action === "create" ? "hostName" : "joinName";
  request(
    action,
    {
      name: document.getElementById(id).value,
      code: document.querySelector("#joinCode").value.trim(),
    },
    () => {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    },
  );
}
function spectate() {
  const el = document.getElementById("joinCode");
  if (!el.value.trim()) {
    el.focus();
    return warn("Enter a room code to watch");
  }
  watchAuction(el.value);
}
// Only retain public reveals for the current match in this tab.
let currentSeason,
  recaps = new Map();
function recordRound(r) {
  if (currentSeason !== r.generation) {
    currentSeason = r.generation;
    recaps.clear();
  }
  const g = r.game;
  if (!g || g.phase === "play") return;
  if (r.options.mode === "higher" && g.pair && g.correct != null)
    recaps.set(
      g.round,
      g.outcome === "Round cancelled"
        ? "Round cancelled"
        : g.pair[g.correct].name +
            " · " +
            metric(g.key) +
            " · " +
            g.values[g.correct] +
            " · " +
            g.unit,
    );
  if (r.options.mode === "who" && g.player)
    recaps.set(g.round, g.player.name + " · " + g.tier + " clues shown");
}
function highlights() {
  if (!recaps.size) return "";
  return (
    '<details class="highlights"><summary>Rounds seen on this device</summary>' +
    join(
      Array.from(recaps),
      ([round, description]) =>
        "<p><b>" + round + "</b> " + esc(description) + "</p>",
    ) +
    "</details>"
  );
}
