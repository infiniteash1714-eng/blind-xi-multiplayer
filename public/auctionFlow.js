function auctionPresets(host) {
  const entries = Object.entries(room.presets);
  const selected = entries.find(([k, v]) =>
    Object.keys(v).every((key) => v[key] === room.options[key]),
  )?.[0];
  const descriptions = [
    [
      "Video-style Competitive",
      "High stakes, fewer premium offers and tougher decisions.",
    ],
    ["Casual Auction", "More opportunities and gentler fallbacks."],
    ["Rapid Quick 5", "Build a five-player team in a faster auction."],
  ];
  return `<div class="ra-presets">${join(entries, ([key, o], i) => `<button aria-pressed="${key === selected}" ${host ? "" : "disabled"} onclick="request('auctionPreset',{preset:'${key}'})"><b>${key === selected ? "✓ " : ""}${descriptions[i][0]}</b><small>${descriptions[i][1]}</small><small>${o.squadFormat} · ${o.pace} · $1,000M<br>${i === 1 ? "N" : "N − 1"} offers · Penalties on</small></button>`)}</div><small class="ra-config">${selected ? "N = managers · " + selected + " selected" : "Custom settings · N = managers"} · ${room.options.pace} drop ${{ Rapid: 3.5, Relaxed: 10.5, Normal: 6.5 }[room.options.pace]}s</small>`;
}
function review(action, extra = {}) {
  request("auctionReview", { id: room.brief.id, action, ...extra });
}
let countFrame;
function walkthrough() {
  cancelAnimationFrame(countFrame);
  const b = room.brief,
    o = room.options,
    n = room.players.length + b.bots,
    off = o.penalty === "Disabled",
    hard = o.style === "Competitive";
  const offers = off ? n + 2 : hard ? n - 1 : n;
  const host = room.hostId === room.me,
    watch = !b.page;
  const page = watch ? 6 : b.page,
    checked = b.ready.includes(room.me);
  const waiting = room.players.filter(
    (p) => !p.online || !b.ready.includes(p.id),
  ).length;
  const config = `${o.era} · ${o.squadFormat} · ${o.style} · ${money(o.budget)} · ${o.pace} · Penalties ${off ? "off" : "on"}`;
  const rule = `${o.squadFormat === "Quick 5" ? "Five players, including a flexible outfield slot" : "Eleven players, including two centre-backs"}. ${hard ? "Competitive favours sharper quality gaps." : "Casual favours gentler quality gaps."} Up to ${offers} live offer${offers === 1 ? "" : "s"} per slot for ${n} managers. One signing each per group.`;
  const outcome = off
    ? "Pass every offer in a group and its minimum stays reserved. At full time a completion player fills that slot at the floor. No penalty."
    : "Anyone still missing a player at group close receives a distinct fallback at the floor. A shuffled draw assigns them before bidding.";
  const steps = [
    [
      "Build the strongest squad",
      "Footballers appear one at a time. The price falls while everyone races to buy. Fill every slot and finish with the highest team score.",
      "Watch the price, your budget and the next position.",
    ],
    [
      "Time your claim",
      "The first valid claim received by the server wins. Network delay counts. Buy early and you may overspend. Wait and someone else may win.",
      "Your maximum bid protects the minimum cost of every remaining slot. The floor lasts 0.9 seconds.",
    ],
    ["Your auction", rule, config],
    [
      off ? "Automatic completion" : "Penalty awards",
      outcome,
      off
        ? "Example · Miss every keeper offer and you get a keeper at full time."
        : "Example · If one manager still needs a keeper after the last offer, they get the reserved keeper.",
    ],
    [
      "Balance beats a weak link",
      "70% average player quality, 15% weakest positional line and 15% lowest player. Remaining money breaks ties.",
      "A superstar improves the average, but a weak defender can lower both the defence and the lowest-player score.",
    ],
    [
      watch ? "Watching the room" : "Ready to play?",
      config,
      b.again
        ? `${rule} ${outcome} First valid claim wins. Balance matters. Cash breaks ties.`
        : "",
    ],
  ];
  const [title, body, tip] = steps[page - 1];
  const prior = document.querySelector(".ra-dialog"),
    focus = prior?.contains(document.activeElement)
      ? document.activeElement.id
      : null,
    scroll = prior?.scrollTop || 0;
  const same = prior?.dataset.step === String(page);
  const absent = room.players.filter(p=>!p.online).length;
  const reason = absent ? "Waiting for reconnection. The host can remove offline managers." :
    waiting ? "Everyone must finish step 6 and mark ready." :
    host ? "All ready. Start the auction when you are ready." : "All ready. Waiting for the host to start.";
  const dashboard = `<div class="ra-status" id="ra-progress"><strong role="status">${room.players.length - waiting}/${room.players.length} ready · ${reason}</strong>
 ${join(room.players, (p) => `<div class="ra-row"><span>${esc(p.name)}${p.id === room.me ? " · You" : ""}</span><b>${!p.online ? "Disconnected" : b.ready.includes(p.id) ? "✓ Ready" : b.progress?.[p.id]===6 ? "Confirm readiness" : "Reading · "+(b.progress?.[p.id]||1)+"/6"}</b>${host && !p.online ? `<button onclick="kickManager('${p.id}')">Remove</button>` : ""}</div>`)}
 ${b.bots ? `<small>+ ${b.bots} AI · automatically ready</small>` : ""}</div>`;
  document.querySelector("#app").innerHTML =
    `<div class="ra-veil"><section class="ra-dialog" data-step="${page}" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="ra-title">
 <div class="ra-row"><strong class="primer">${emblem("auction")} HOW TO PLAY</strong><small>REVERSE AUCTION · ${room.code}</small></div>
 ${
   b.launch
     ? `<div class="ra-launch"><h2 id="ra-title">Auction starts in</h2><b class="ra-count" role="timer"></b><p>${config}</p></div>`
     : `
 <div class="ra-steps" role="progressbar" aria-label="Tutorial step" aria-valuemin="1" aria-valuemax="6" aria-valuenow="${page}">${steps.map((_, i) => `<i class="${i < page ? "done" : ""}"></i>`).join("")}</div>
 <small>${b.again && page === 6 ? "REMATCH · QUICK REMINDER" : "STEP " + page + " / 6"}</small><h2 id="ra-title">${title}</h2><p>${body}</p>${tip ? `<aside>${tip}</aside>` : ""}
 ${dashboard}
 ${
   watch
     ? ""
     : page === 6
       ? `<label class="ra-confirm"><input id="ra-ready" type="checkbox" ${checked ? "checked" : ""} onchange="review('ready',{value:this.checked})">I've read the rules and I'm ready.</label>
 <div class="ra-row"><button id="ra-back" onclick="review('page',{page:1})">Review rules</button>${host ? `<button id="ra-launch" aria-describedby="ra-progress" class="action" ${waiting ? "disabled" : ""} onclick="review('launch')">Start Auction</button>` : ""}</div>`
       : `<div class="ra-row">${page > 1 ? `<button id="ra-back" onclick="review('page',{page:${page - 1}})">Back</button>` : "<span></span>"}<button id="ra-next" class="action" onclick="review('page',{page:${page + 1}})">Next →</button></div>`
 }
 ${host ? `<footer><button onclick="review('edit')">Edit settings · reset ready</button><button onclick="endRoom()">End room</button></footer>` : ""}`
 }</section></div>`;
  const dialog = document.querySelector(".ra-dialog");
  if (!b.launch) dialog.querySelector(".ra-row").insertAdjacentHTML("beforeend", guideButton());
  const target = same && focus && document.getElementById(focus);
  (target && !target.disabled ? target : dialog).focus({ preventScroll: true });
  dialog.scrollTop = same ? scroll : 0;
  dialog.onkeydown = (e) => {
    if (e.key !== "Tab") return;
    const items = Array.from(dialog.querySelectorAll("button:enabled,input"));
    const i = items.indexOf(document.activeElement);
    e.preventDefault();
    items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
  };
  if (b.launch) {
    const tick = () => {
      const el = document.querySelector(".ra-count");
      if (!el) return;
      el.textContent =
        Math.max(0, Math.ceil((b.launch - Date.now() - offset) / 1000)) || "GO";
      countFrame = requestAnimationFrame(tick);
    };
    tick();
  }
}
function hostAction(action, ms) {
  const g = room.game;
  request("auctionControl", {
    action,
    ms,
    match: g.match,
    nonce: g.nonce,
    revision: g.revision,
  });
}
const speedLabel = (ms) =>
  (({ 3500: "Fast", 6500: "Normal", 10500: "Relaxed" })[ms] || "Custom") +
  " · " +
  ms / 1000 +
  "s";
function auctionPanel(g) {
  if (g.phase === "finished") return "";
  const host = room.me === room.hostId,
    playing = g.phase === "play";
  return `<div class="ra-phase">${room.pause ? "Paused" : playing ? "Bidding" : g.phase === "intro" ? "Opening" : "Result"} · ${speedLabel(g.fall)}${g.nextSpeed ? " → " + speedLabel(g.nextSpeed) + " next lot" : ""}</div>${
    host
      ? `<details class="ra-tools" ${document.querySelector(".ra-tools[open]") ? "open" : ""}><summary>Auction Controls</summary>
 <div><b>Lot ${g.round} · ${g.slot} · ${room.players.filter((x) => x.online).length}/${room.players.length} active</b>
 <p id="ra-debug">Floor ${money(g.floor)}</p>
 ${
   playing
     ? `<button class="action" ${room.pauses >= 2 && !room.pause ? "disabled" : ""} onclick="hostAction('${room.pause ? "resume" : "pause"}')">${room.pause ? "Resume" : "Pause"} Auction</button>
 <p>Applies next lot · drop duration</p>
 ${join([10500, 6500, 3500], (ms) => `<button aria-pressed="${ms === (g.nextSpeed || g.fall)}" onclick="hostAction('pace',${ms})">${speedLabel(ms)}</button>`)}
 <form onsubmit="event.preventDefault();hostAction('pace',Math.round(this.elements.seconds.value*1000))"><label>Custom seconds <input type="number" required data-lot="${esc(g.nonce || "")}" name="seconds" min="3.5" max="10.5" step=".001" value="${(g.nextSpeed || g.fall) / 1000}"></label><button>Apply</button></form>`
     : "Controls return when bidding opens."
 }
 ${join(g.actions || [], (a) => `<small>Lot ${a.lot} · ${a.action} ${a.ms ? speedLabel(a.ms) : ""}</small>`)}
 </div></details>`
      : ""
  }`;
}
// Derive notices from committed, visible purchases. Catch up after a missed broadcast.
let lastMatch, announced;
function awardFeed(g, picks) {
  if (lastMatch !== g.match) {
    lastMatch = g.match;
    announced = new Set();
  }
  const key = "ra-receipts:" + g.match;
  let seen = [];
  try {
    const local = JSON.parse(sessionStorage.getItem(key) || "[]");
    if (Array.isArray(local)) seen = local;
  } catch {}
  const fresh = picks.filter(
    (x) => !announced.has(x.id) && !seen.includes(x.id),
  );
  if (!fresh.length) return;
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify([...seen, ...fresh.map((x) => x.id)]),
    );
  } catch {}
  for (const x of fresh) announced.add(x.id);
  let feed = document.querySelector("#ra-awards");
  if (!feed) {
    feed = document.createElement("div");
    feed.id = "ra-awards";
    feed.role = "status";
    feed.setAttribute("aria-live", "polite");
    document.body.append(feed);
  }
  feed.dataset.match = g.match;
  const card = document.createElement("section");
  card.className = "ra-notice";
  card.innerHTML = join(
    fresh,
    (x) =>
      `<article class="${x.kind}"><strong>${x.kind === "Penalty" ? "Penalty award" : x.kind === "Completion" ? "Automatic completion" : "Successful claim"} · ${x.slot} · ${money(x.cost)}</strong><b>${esc(x.p.name)} → ${esc(nameOf(x.owner))}</b><small>${x.kind === "Penalty" ? "Missed the group offers. Fallback at the floor." : x.kind === "Completion" ? "Open slot filled at full time." : "First valid claim received."}</small></article>`,
  );
  feed.prepend(card);
  setTimeout(
    () => card.remove(),
    fresh.some((x) => x.kind !== "Claim") ? 5000 : 2100,
  );
}
