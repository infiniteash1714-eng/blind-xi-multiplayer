// A failed, blocked or slow request leaves the monogram visible.
function playerImage(name, css, src, lazy = false) {
  const initials = (name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => Array.from(s)[0])
    .join("");
  const safe =
    typeof src === "string" &&
    /^(?:\/(?!\/)|https:\/\/(?:thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\/)/.test(
      src,
    );
  return `<span class="${css}" role="img" aria-label="${esc(name || "Player")}">${esc(initials)}${safe ? `<img alt="" referrerpolicy="no-referrer" decoding="async" loading="${lazy ? "lazy" : "eager"}" style="visibility:hidden" onload="this.style.visibility='visible'" onerror="this.remove()" src="${esc(src)}">` : ""}</span>`;
}
function hubFace(p) {
  return playerImage(
    p.name,
    "hub-face",
    window.footballPhotos?.hub[p.name],
    true,
  );
}
function creditLink() {
  return '<a class="photo-link" target="_blank" rel="noopener" href="/photo-credits">Photo credits ↗</a>';
}
