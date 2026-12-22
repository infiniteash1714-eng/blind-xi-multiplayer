const pauseLimit = 30000,
  grace = 60000,
  ttl = 6 * 3600000;
function pause(r, now) {
  if (
    r.pause ||
    r.pauses >= 2 ||
    !(r.deadline > now) ||
    !(
      r.status === "draft" ||
      (r.status === "playing" && r.game.phase === "play")
    )
  )
    return false;
  r.pause = { at: now, until: now + pauseLimit };
  r.pauses = (r.pauses || 0) + 1;
  return true;
}
function resume(r, now) {
  if (!r.pause) return false;
  const shift = Math.max(0, Math.min(now, r.pause.until) - r.pause.at);
  r.deadline += shift;
  if (r.game) {
    r.game.deadline = r.deadline;
    r.game.start += shift;
  }
  r.pause = null;
  return true;
}
function maintain(r, now) {
  const host = r.players.find((p) => p.id === r.hostId),
    online = r.players.find((p) => p.online);
  if (!online && now - r.emptySince >= ttl) return "expire";
  let changed = false;
  if (online && !host.online && now - host.offlineSince >= grace) {
    r.hostId = online.id;
    changed = true;
  }
  if (r.pause && now >= r.pause.until) {
    resume(r, now);
    changed = true;
  }
  return changed;
}
function canPick(room, suppliedDeadline, now) {
  return (
    !room.pause && room.deadline === suppliedDeadline && now < room.deadline
  );
}
module.exports = { pause, resume, maintain, canPick };
