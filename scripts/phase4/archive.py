"""Derive join tables in a private directory from the September TM archive."""

import csv, io, json, sys, zipfile
from collections import Counter, defaultdict
from pathlib import Path

path = Path(sys.argv[1])
z = zipfile.ZipFile(path / "tm")


def rows(key):
    return csv.DictReader(io.TextIOWrapper(z.open(key + ".csv"), encoding="utf8"))


def save(k, v):
    (path / k).write_text(json.dumps(v), encoding="utf8")


(path / "tmplayers.csv").write_bytes(z.read("players.csv"))
clubs = {
    r["club_id"]: r["name"]
    for r in csv.DictReader(io.TextIOWrapper(z.open("clubs.csv")))
}
trans = {}
for r in csv.DictReader(io.TextIOWrapper(z.open("transfers.csv"))):
    if "2025-06-01" <= r["transfer_date"] <= "2026-09-05":
        trans.setdefault(r["player_id"], []).append(r["to_club_name"])
save("clubs4", [clubs, trans])
D = {}
for r in csv.DictReader(io.TextIOWrapper(z.open("appearances.csv"))):
    if r["date"] < "2024-07-01" or not r["minutes_played"]:
        continue
    y = "24" if r["date"] < "2025-07-01" else "25" if r["date"] < "2026-07-01" else "26"
    d = (
        D.setdefault(r["player_id"], {})
        .setdefault(y, {})
        .setdefault(r["competition_id"], [0, 0, 0])
    )
    for i, k in enumerate(["minutes_played", "goals", "assists"]):
        d[i] += int(r[k] or 0)
save("agg4", D)
t = defaultdict(Counter)
for r in rows("game_lineups"):
    if r["type"] == "starting_lineup" and "2024-07-01" <= r["date"] < "2026-07-01":
        t[r["player_id"]][r["position"]] += 1
save("lineups4", t)
