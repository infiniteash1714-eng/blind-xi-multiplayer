"""Join local auction traces to v3 tiers. Check exact seeded repeatability."""
import csv
import hashlib
import json
import sys
from pathlib import Path

if not __debug__:
    raise RuntimeError("Run with assertions enabled")

audit = Path("audit/phase3")
first, repeat, grid_repeat = map(Path, sys.argv[1:])
grid = audit / "grid.json"
assert first.read_bytes() == repeat.read_bytes()
assert grid.read_bytes() == grid_repeat.read_bytes()
assert json.loads(grid.read_bytes())["completed"] == 100000
raw = json.loads(first.read_bytes())
registry = json.loads(Path("data/auctionRatingsV3.json").read_bytes())
cells = raw["cells"]
samples = [r["games"] for r in cells.values()]
assert len(cells) == 960 and min(samples) > 0 and sum(samples) == 100000
proof = {
    "sha256": {
        "auctionRawBoth": hashlib.sha256(first.read_bytes()).hexdigest(),
        "gridBoth": hashlib.sha256(grid.read_bytes()).hexdigest(),
    },
    "cellCount": len(cells),
    "perCellRange": [min(samples), max(samples)],
    "identicalToV14": {
        ext: (audit / ("simulation." + ext)).read_bytes()
        == Path("audit/v14/simulation." + ext).read_bytes()
        for ext in ("json", "csv")
    },
}
for era, pool in registry.items():
    d = raw["diversity"][era]
    mode = raw["modes"][era]
    assert set(pool) == set(d["players"])
    assert mode["games"] == 50000 and mode["complete"] == mode["squads"]
    for key in ["failed", "duplicates", "illegal", "negative", "shortages", "invalidAccepted"]:
        assert mode[key] == 0
    tiers = {}
    reserve_only = []
    for pid, (rating, confidence, tier, pos, secondary) in pool.items():
        p = d["players"][pid]
        if p["shown"] == 0:
            assert p["fallback"] > 0
            reserve_only.append(pid)
        t = tiers.setdefault(tier, dict(players=0, live=0, fallback=0))
        t["players"] += 1
        t["live"] += p["shown"]
        t["fallback"] += p["fallback"]
    assert sum(t["live"] for t in tiers.values()) == mode["lots"]
    proof[era] = {
        "scheduleRegenerations": mode["schedule"]["verified"],
        "tiers": tiers,
        "reserveOnly": reserve_only,
        "spendShare": mode["spend"] / mode["budgets"],
        "rematchNumerator": d["repeat"],
        "rematchDenominator": d["den"],
    }
with (audit / "auction-cells.csv").open("w", newline="") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(["seats","era","budget","format","pace","penalty","style","games","spend","penalties"])
    for key, row in sorted(cells.items()):
        writer.writerow([*key.split("/"),row["games"],row["spend"],row["penalties"]])
(audit / "repeatability.json").write_text(json.dumps(proof,indent=2)+"\n")
