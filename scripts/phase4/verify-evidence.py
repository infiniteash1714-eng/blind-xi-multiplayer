"""Verify the Phase 4 snapshot offline. Does not simulate games or write data."""
import csv
import hashlib
import itertools
import json
from pathlib import Path
from collections import Counter

root = Path(__file__).resolve().parents[2]
a = root / "audit/phase4"


def read(name):
    return json.loads((a / name).read_text(encoding="utf8"))


def rows(name):
    with (a / name).open(encoding="utf8") as stream:
        return list(csv.DictReader(stream))


proof = read("repeatability.json")
for path, expected in proof["sourceSha256"].items():
    assert hashlib.sha256((root / path).read_bytes()).hexdigest() == expected, path
assert proof["retainedOutputSha256"]["repeatA"] == proof["retainedOutputSha256"]["repeatB"]
assert proof["identicalSeededInventoryChecks"] == 5264
summary = read("simulation.json")
results = read("simulation-results.json")
cells = rows("auction-cells.csv")
keys = "managers era budget format pace penalty style".split()
matrix = set(itertools.product(*(set(r[k] for r in cells) for k in keys)))
assert matrix == {tuple(r[k] for k in keys) for r in cells}
assert len(matrix) == len(cells) == results["settings"] == proof["cells"] == 960
assert sum(int(row["games"]) for row in cells) == proof["games"] == 100000
assert summary["seed"] == results["seed"] == 72519
registry = json.loads((root / "data/auctionRatingsV4.json").read_text(encoding="utf8"))
for era, pool in registry.items():
    report = summary[era]
    detail = results["auctions"][era]
    cohort = [r for r in cells if r["era"] == era]
    assert sum(int(r["games"]) for r in cohort) == report["games"] == detail["games"] == 50000
    assert sum(int(r["spent"]) for r in cohort) == report["spend"]
    assert sum(int(r["penalties"]) for r in cohort) == report["penalties"]
    assert sum(int(r["games"]) * int(r["managers"]) for r in cohort) == report["complete"] == 200000
    for key in ("failed", "duplicates", "negative", "illegal", "invalidAccepted", "shortages"):
        assert report[key] == detail[key] == 0
    players = [r for r in rows("simulation.csv") if r["era"] == era]
    assert set(pool) == {p["id"] for p in players}
    assert len(players) == report["reach"] == detail["reach"] == len(pool)
    assert sum(int(r["shown"]) for r in players) == report["lots"]
    assert sum(int(r["fallback"]) for r in players) == report["completion"] + report["penalties"]
    assert report["display"] == sum(int(p["shown"]) > 0 for p in players)
    assert {p["id"] for p in players if int(p["shown"]) == 0} == set(detail["onlyReserve"])
    for p in players:
        rating, _, _, role = pool[p["id"]][:4]
        assert role == p["position"] and rating == int(p["rating"])
        assert int(p["shown"]) + int(p["fallback"]) > 0
    for tier, counts in detail["tiers"].items():
        group = [p for p in players if pool[p["id"]][2] == tier]
        assert len(group) == counts["profiles"]
        assert sum(int(p["shown"]) for p in group) == counts["offers"]
        assert sum(int(p["fallback"]) for p in group) == counts["awards"]
    print(era, len(pool), "profiles,", len(cohort), "settings,", report["complete"], "complete squads")
grid = results["grid"]
assert grid["seed"] == 237701
assert grid["first"] + grid["second"] + grid["draw"] == sum(grid["reasons"].values()) == grid["completed"] == 100000
assert sum(level["boards"] for level in grid["levels"].values()) == grid["completed"]
print("Grid", grid["completed"], "boards")
load = read("multiplayer-load.json")
assert [r["size"] for r in load] == [100, 250, 400]
assert all(r["rooms"] == r["reconnected"] and r["errors"] == r["leaks"] == 0 for r in load)
assert Counter(r["status"] for r in rows("portrait-coverage.csv")) == {"local": 497, "initials": 191}
print("All load tiers and portrait totals reconciled")
