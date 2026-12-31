"use strict";
// Keep the canonical player untouched. Only compact the label inside a formation.
const xiUI = (() => {
  const lines = [[9, 10, 8], [6, 5, 7], [4, 3, 2, 1], [0]];
  const multi =
    /^(?:al|bin|da|das|de|del|della|den|der|di|do|dos|du|el|la|le|van|von|ter|ten|saint|strand)$/iu;
  function label(player) {
    const full = player.name.trim().normalize("NFC").replace(/\s+/gu, " ");
    if (player.shortName || player.displayName)
      return player.shortName || player.displayName;
    if (
      /^(?:Son Heung-min|Kim Min-jae|Lee Kang-in|Hwang Hee-chan|João Pedro|Ansu Fati|Pedro Neto|Gabriel Jesus|Lamine Yamal|Luis Díaz|Bruno Silva|Nico Williams|Neco Williams|Thomas Partey|Bernardo Silva|Kenan Yıldız|Álex Baena)$/u.test(
        full,
      )
    )
      return full;
    const parts = full.split(" ");
    if (parts.length === 1 || Array.from(full).length <= 9) return full;
    let start = parts.length - 1;
    if (
      /^(?:jr\.?|junior|júnior|ii|iii|iv|sr\.?|filho|neto)$/iu.test(
        parts[start],
      )
    )
      start--;
    while (start > 0 && multi.test(parts[start - 1])) start--;
    const compact = parts.slice(start).join(" ");
    return Array.from(compact).length < 4 ? full : compact;
  }
  function pitch(id, results) {
    const team = room.teams.find((t) => t.id === id);
    if (!team) return "";
    const selected = new Map(team.picks.map((x) => [x.slot, x.player]));
    const labels = team.picks.map((x) => label(x.player));
    const tile = (i) => {
      const p = selected.get(i),
        pos = roles[i];
      if (!p)
        return `<div class="xi-empty" data-slot="${i}" aria-label="${pos} unfilled"><span aria-hidden="true">+</span><b>${pos}</b></div>`;
      const short = label(p);
      const name =
        labels.indexOf(short) !== labels.lastIndexOf(short) ? p.name : short;
      const score = results?.find((x) => x.index === i);
      const stats = score
        ? `<span class="xi-stats">${esc(score.rating)} · ${score.fit ? "✓" : "75%"}<br>Q ${esc(score.value)}</span>`
        : "";
      return `<button type="button" class="xi-player" data-slot="${i}" aria-label="${esc(pos + " · " + p.name + " · Player details")}" aria-haspopup="dialog"><span class="xi-kit">${hubFace(p)}<b>${pos}</b></span><span class="xi-name" dir="auto">${esc(name)}</span>${stats}</button>`;
    };
    return `<section class="xi-pitch" data-team-index="${room.teams.indexOf(team)}" aria-label="${esc(nameOf(id))} formation"><span class="xi-mark" aria-hidden="true"></span>${join(lines, (line) => `<div class="xi-line">${join(line, tile)}</div>`)}</section>`;
  }
  function inspect(button) {
    const team = room.teams[+button.closest(".xi-pitch").dataset.teamIndex];
    const pick = team.picks.find((x) => x.slot === +button.dataset.slot);
    const player = pick.player,
      score = room.result?.rows
        .find((r) => r.id === team.id)
        ?.picks.find((x) => x.index === pick.slot);
    const fields = [
      ["Position", pick.pos],
      ["Club", player.club],
      ["League", player.league],
      ["Nation", player.nation],
      ["Rating", player.r],
      ["Minutes", player.MIN],
      ["Draft pick", team.picks.indexOf(pick) + 1],
    ];
    if (score)
      fields.push(
        ["Quality", score.value + " / 100"],
        ["Position fit", score.fit ? "Full" : "75%"],
      );
    const d = document.createElement("dialog");
    d.className = "xi-detail";
    d.setAttribute("aria-labelledby", "xi-title");
    d.innerHTML = `<div class="xi-profile"><small>${esc(nameOf(team.id))} · MYSTERY XI</small><button aria-label="Close player details" autofocus>×</button></div>${hubFace(player)}<h2 id="xi-title">${esc(player.name)}</h2><dl>${join(
      fields.filter(([, v]) => v != null && v !== ""),
      ([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`,
    )}</dl>`;
    d.querySelector("button").onclick = () => d.close();
    d.onclose = () => {
      d.remove();
      if (button.isConnected) button.focus({ preventScroll: true });
      else if (
        room?.teams?.includes(team) ||
        room?.teams?.some((t) => t.id === team.id)
      ) {
        const index = room.teams.findIndex((t) => t.id === team.id);
        document
          .querySelector(
            `.xi-pitch[data-team-index="${index}"] button[data-slot="${pick.slot}"]`,
          )
          ?.focus({ preventScroll: true });
      }
    };
    document.body.append(d);
    d.showModal();
  }
  function panel(n, r, done, turn, squad) {
    return `<aside class="team-panel xi-panel">
   <div class="xi-turn"><div><small>Position ${room.index + 1}/11 · Pick ${Math.min(n, r.picks.length + 1)}/${n}</small><strong>${done ? "Round complete" : turn === room.me ? "Your pick" : esc(nameOf(turn)) + " to pick"}</strong></div><div><small>Squad</small><b>${squad.length}/11</b></div></div>
   <div class="xi-selector"><button class="xi-prev" aria-label="Previous manager">‹</button>
   <div class="xi-tabs" role="group" aria-label="Manager squads">${join(room.players, (p, i) => `<button data-manager="${i}" aria-pressed="${p.id === activeTab}">${esc(p.name)}${p.id === room.me ? " · You" : ""}</button>`)}</div>
   <button class="xi-next" aria-label="Next manager">›</button></div>
   ${pitch(activeTab)}
   <div class="xi-caption">${esc(nameOf(activeTab))} · ${squad.length ? "Tap a player for details" : "No picks yet"}</div>
  </aside>`;
  }
  function center(tab, smooth = false) {
    const rail = tab.parentElement;
    const offset =
      tab.getBoundingClientRect().left - rail.getBoundingClientRect().left;
    rail.scrollTo({
      left: rail.scrollLeft + offset - (rail.clientWidth - tab.offsetWidth) / 2,
      behavior:
        smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "smooth"
          : "instant",
    });
  }
  function select(i) {
    const player = room.players[i];
    const panel = document.querySelector(".xi-panel");
    if (!panel || !player) return;
    activeTab = player.id;
    const count = room.teams.find((x) => x.id === activeTab).picks.length;
    panel.querySelector(".xi-pitch").outerHTML = pitch(activeTab);
    panel.querySelector(".xi-turn b").textContent = count + "/11";
    panel.querySelector(".xi-caption").textContent =
      player.name +
      " · " +
      (count ? "Tap a player for details" : "No picks yet");
    const tabs = panel.querySelectorAll("[data-manager]");
    tabs.forEach((t, j) => t.setAttribute("aria-pressed", i === j));
    tabs[i].focus({ preventScroll: true });
    center(tabs[i], true);
  }
  function sync() {
    const tab = document.querySelector(".xi-tabs [aria-pressed=true]");
    if (tab) center(tab);
  }
  if (typeof document !== "undefined") {
    document.addEventListener("click", (e) => {
      const tile = e.target.closest(".xi-player");
      if (tile) return inspect(tile);
      const button = e.target.closest(".xi-selector button");
      if (!button) return;
      const current = room.players.findIndex((x) => x.id === activeTab);
      select(
        button.dataset.manager != null
          ? +button.dataset.manager
          : (current +
              room.players.length +
              (button.matches(".xi-next") ? 1 : -1)) %
              room.players.length,
      );
    });
    document.addEventListener("keydown", (e) => {
      if (!e.target.matches(".xi-tabs button")) return;
      const n = room.players.length,
        i = +e.target.dataset.manager;
      const next = {
        ArrowLeft: (i + n - 1) % n,
        ArrowRight: (i + 1) % n,
        Home: 0,
        End: n - 1,
      }[e.key];
      if (Number.isInteger(next)) {
        e.preventDefault();
        select(next);
      }
    });
    window.addEventListener("resize", sync);
  }
  return { pitch, panel, sync, label, lines };
})();
if (typeof module !== "undefined") module.exports = xiUI;
