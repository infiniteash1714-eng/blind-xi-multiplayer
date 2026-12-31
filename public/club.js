// Shared, read-only playbook. The auction ready-up flow stays server controlled.
const sections = [
  "Quick start",
  "Step by step",
  "Scoring",
  "How to win",
  "Advanced rules",
  "Tips",
];
const playbook = {
  xi: [
    "Build a team of 11. When it’s your turn, pick one of six anonymous cards for the position on screen.",
    "Read the numbers, then select an available card. Its player is revealed immediately. The host advances once everyone has picked. The positions come in random order.",
    "Up to 80 points come from player quality, 15 from positional fit and 5 from squad balance. Ratings from fewer minutes move closer to 6.5. Defensive actions, progression and attacking output contribute to balance.",
    "The highest XI score out of 100 wins after all 11 positions. Equal totals share a place.",
    "Each pair of rounds starts with a shuffle. The second round reverses that order. A timeout picks a random available card. Both centre-back slots must be filled.",
    "Compare minutes alongside per-90 numbers. The bars compare these six cards only. Switch managers to inspect squads and tap any revealed player on the pitch.",
  ],
  higher: [
    "Read HIGHER or LOWER above the pair. Pick the footballer with the requested value for the displayed statistic.",
    "Choose the left or right card before time expires. Your first answer locks. Both values appear when everyone answers or the clock expires.",
    "A correct answer keeps your lives and extends your streak. A miss or timeout costs one life and breaks the streak. Streaks award no extra lives or points.",
    "Be the last manager with a life left. If the final survivors go out together, the game is a draw. Managers eliminated in the same round share rank.",
    "Per 90 scales a total to 90 minutes of play. Percentages and average distances use their displayed units. Out of lives? You can watch the remaining rounds.",
    "Check the direction every round. More minutes can help with totals, but a per-90 figure measures a rate. Use 1 or ← for left and 2 or → for right.",
  ],
  who: [
    "Identify the mystery footballer from up to five clues. Type a name and choose a suggestion or submit the full name.",
    "The clues reveal nation, league, age and role, standout statistics, then club. You get one guess per clue. A correct answer locks you in for the round.",
    "Clues 1–5 pay 500, 400, 300, 200 and 100 points. The first four also award up to 50 points for time remaining on that clue. The club clue always pays 100.",
    "Finish the configured rounds with the most points. Equal totals share rank. Speed already counts in your points.",
    "After a wrong guess, wait for the next clue. Each clue has its own timer. The reveal starts when everyone solves or the last clue expires. Unsolved rounds score zero.",
    "Use the league to narrow your choices. Check the age and role before guessing. A wrong guess blocks another try on the same clue.",
  ],
  ttt: [
    "Pick an open square. Find one unused footballer who matches both the row and column. Two managers play while others wait in the queue.",
    "Search for a player, select the right identity and confirm. A valid answer claims the square. Turns alternate, and the starting manager alternates for a returning pair.",
    "Each claimed square counts once. An incorrect player, a repeat or a timeout passes the turn without a claim. A player can be used only once per board.",
    "Three in a row horizontally, vertically or diagonally wins immediately. When no legal squares remain or after 12 consecutive misses, most squares wins. Equal counts draw.",
    "Casual favours familiar links. Standard mixes easier and harder links. Expert tests deeper knowledge. Blitz gives 10 seconds. Best of 3 and 5 need two and three wins respectively. Draws do not add a win.",
    "Block two in a row. Save versatile players for difficult links. Club links use senior appearances including loans. A country means a senior international appearance.",
  ],
  auction: [
    "Build a Full XI or Quick 5. Watch one footballer at a time as the price falls. Claim before another manager does.",
    "Finish the room tutorial and mark ready. The host launches. The first valid claim received by the server wins the player. Each manager can fill each slot once. The floor lasts 0.9 seconds.",
    "The score uses 70% average adjusted rating, 15% weakest positional line and 15% lowest player. A secondary Full XI role costs two rating points. Tier labels describe rating bands and add no bonus.",
    "Highest squad score wins. More remaining cash breaks a score tie. Equal scores and equal cash share rank.",
    "Future minimum costs stay reserved. With penalties on, Competitive offers one fewer player than managers and Casual offers one per manager. Miss a group and get a fallback at the floor. With penalties off, two extra offers are scheduled and empty slots fill at the floor at full time.",
    "Check your maximum bid before claiming. Compare the rating with your weakest line. Strong starts at 82, Elite at 86, World-class at 90 and Generational at 94. Waiting saves cash but risks losing the player.",
  ],
};
const taglines = {
  xi: "Read the stats. Draft a hidden XI.",
  higher: "Pick the right stat. Keep your lives.",
  who: "Solve a player in five clues.",
  ttt: "Link two categories. Claim three in a row.",
  auction: "Build a squad as prices fall.",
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
function learn(k, trigger = document.activeElement) {
  if (!Object.hasOwn(playbook, k) || document.querySelector("dialog[open]"))
    return;
  const d = document.createElement("dialog");
  d.className = "playbook";
  d.setAttribute("aria-labelledby", "rules-title");
  d.innerHTML = `<div class="book-head"><strong>${emblem(k)} HOW TO PLAY</strong><button aria-label="Close" autofocus>×</button></div>
 <section><h2 id="rules-title">${esc(modes[k])}</h2>
 <div class="ra-steps" role="progressbar" aria-label="Guide section" aria-valuemin="1" aria-valuemax="6"></div>
 <div class="book-copy" aria-live="polite" aria-atomic="true"></div>
 <label>Jump to <select aria-label="Guide section">${join(sections, (s, i) => `<option value="${i}">${s}</option>`)}</select></label>
 </section><footer><button id="guide-back">Back</button><button class="action" id="guide-next">Next →</button></footer>`;
  const q = (s) => d.querySelector(s),
    next = q("#guide-next"),
    back = q("#guide-back"),
    menu = q("select"),
    bar = q(".ra-steps");
  let step = 0;
  function show(i) {
    step = i;
    menu.selectedIndex = i;
    bar.setAttribute("aria-valuenow", i + 1);
    bar.innerHTML = join(
      sections,
      (_, j) => `<i class="${j <= i ? "done" : ""}"></i>`,
    );
    q(".book-copy").innerHTML =
      `<small>${i + 1} / 6</small><h3>${sections[i]}</h3><p>${playbook[k][i]}</p>${room && ["draft", "playing"].includes(room.status) ? "<aside>Live game · The timer keeps running.</aside>" : ""}`;
    back.disabled = !i;
    next.textContent = i === 5 ? (room ? "Got it" : "Set up game") : "Next →";
    q("section").scrollTop = 0;
  }
  menu.onchange = () => show(menu.selectedIndex);
  back.onclick = () => {
    show(step - 1);
    if (!step) next.focus();
  };
  let setup = false;
  next.onclick = () => {
    if (step < 5) return show(step + 1);
    setup = !room;
    d.close();
  };
  q(".book-head button").onclick = () => d.close();
  d.onclose = () => {
    d.remove();
    if (setup && !room && document.querySelector("#hostName")) {
      preferredMode = k;
      document.querySelector("#hostLabel").textContent =
        modes[k] + " · Your name";
      document.querySelector("#hostName").focus();
    } else
      (trigger?.isConnected
        ? trigger
        : document.querySelector(".help-trigger")
      )?.focus({ preventScroll: true });
  };
  show(0);
  document.body.append(d);
  d.showModal();
}
function guideButton() {
  return '<button class="help-trigger" aria-haspopup="dialog" onclick="learn(room.options.mode,this)"><span aria-hidden="true">?</span> How to Play</button>';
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
 <div class="fixtures">${join(Object.keys(modes), (k, i) => `<button data-mode="${k}" onclick="learn('${k}',this)"><span class="poster-icon"><small>0${i + 1}</small>${emblem(k)}<span>↗</span></span><b>${modes[k]}</b><span>${taglines[k]}<span class="fixture-meta">${k === "ttt" ? "2 play · up to 6 rotate" : k === "auction" ? "2–6 or solo practice" : "2–6 managers"} · Rules ↗</span></span></button>`)}</div>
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
