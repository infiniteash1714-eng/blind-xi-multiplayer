"""Optional second pass against the exact uncommitted source archive. No downloads."""

import csv, hashlib, html, io, re, sys, zipfile
from collections import Counter, defaultdict
from pathlib import Path
from build import audit, read, root

if not __debug__:
    raise RuntimeError("Run with assertions enabled")
folder = Path(sys.argv[1])
manifest = read(audit / "retrieval-hashes.json")
for name, digest in manifest.items():
    h = hashlib.sha256()
    with (folder / name).open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    assert h.hexdigest() == digest, name
print(len(manifest), "source digests match")
league = read(audit / "current-input.json")
info = league["profiles"]
with zipfile.ZipFile(folder / "tm") as z:

    def records(table):
        with z.open(table + ".csv") as f:
            yield from csv.DictReader(io.TextIOWrapper(f, encoding="utf8"))

    ids = {str(v["tm"]): n for n, v in info.items()}
    tm = {x["player_id"]: x for x in records("players") if x["player_id"] in ids}
    starts = defaultdict(Counter)
    totals = defaultdict(lambda: [0, 0])
    for table in ("appearances", "game_lineups"):
        for row in records(table):
            pid = row["player_id"]
            if pid not in ids or not "2024-07-01" <= row["date"] < "2026-07-01":
                continue
            if table == "game_lineups":
                if row["type"] == "starting_lineup":
                    starts[ids[pid]][row["position"]] += 1
            elif row["minutes_played"]:
                year = "2425" if row["date"] < "2025-07-01" else "2526"
                v = totals[pid, year, row["competition_id"]]
                v[0] += int(row["minutes_played"])
                v[1] += int(row["goals"])
assert starts == read(audit / "lineups.json")


def rows(name):
    with (folder / name).open(encoding="utf8") as source:
        yield from csv.DictReader(source)


source = list(rows("top5-football-dataset/data/clean/sofascore_player_seasons.csv"))
fpl = read(folder / "fpl")
players = {r["id"]: r for r in fpl["elements"]}
clubs = {r["id"]: r["name"] for r in fpl["teams"]}
recent = read(root / "data/auctionSeason.json")
stats = {
    "goals_scored": "Goals",
    "minutes": "Minutes played",
    "saves": "Saves",
    "assists": "Assists",
    "accuracy": "Passing accuracy (%)",
    "recoveries": "Balls recovered",
    "tackles": "Tackles",
}
for row in recent:
    name = row["name"]
    d = info[name]
    pid = str(d["tm"])
    assert tm[pid]["date_of_birth"][:10] == d["dob"]
    assert tm[pid]["sub_position"] == d["role"]
    assert tm[pid]["country_of_citizenship"] == d["nationality"]
    if row["source"] == "FPL16":
        player = players[row["external"]]
        assert clubs[player["team"]] == row["club"] and player["birth_date"] == d["dob"]
        assert 0 <= player["minutes"] - row["minutes"] == d["check"][2] <= 90
    else:
        page = (folder / "ue" / name).read_text(encoding="utf8")
        title = html.unescape(re.search("<title>([^<]+)", page)[1])
        assert "2026/27" in title and row["club"] in title
        assert 'itemprop="birthdate" content="' + d["dob"] + '"' in page
        parsed = {
            label: float(value.rstrip("%"))
            for value, label in re.findall(
                r'slot="stat-value">([\d.%]+)</div>\s*<div slot="stat-label">([^<]+)',
                page,
            )
        }
        assert all(row.get(key) == parsed.get(label) for key, label in stats.items())
    for year, vector in d["years"].items():
        mapped = dict(zip(league["fields"], vector, strict=True))
        assert totals[pid, year, mapped["league"]] == mapped["tmCheck"]
        if d["sofa"]:
            [event] = [
                x
                for x in source
                if x["player_id"] == str(d["sofa"]) and x["season"] == year
            ]
            assert (
                event["team"] == mapped["club"]
                and int(event["minutesPlayed"]) == mapped["min"]
            )
            for key in league["fields"][6:]:
                assert (round(float(event[key]), 4) if event[key] else None) == mapped[
                    key
                ], (name, key)
print("269 current profiles reconciled")
wc = {x["player_id"]: x for x in rows("worldcup/data-csv/players.csv")}
for name, d in read(audit / "historical-input.json").items():
    page = (folder / "wikiP" / name).read_text(encoding="utf8")
    assert str(d["revision"]) in page and d["dob"] in page, name
    if d["wcId"]:
        assert wc[d["wcId"]]["birth_date"] == d["dob"]
print("209 biography revisions and matched World Cup dates reconciled")
