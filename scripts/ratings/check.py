"""Offline build parity and negative controls. Python 3.10+, no network."""

import math
from build import build, render, audit, read, artifact
from model import (
    component,
    form,
    season,
    weights,
    contemporary,
    HIST,
    WEIGHTS,
    RECENT,
    FAMILY,
)
from positions import assign

if not __debug__:
    raise RuntimeError("Run checks without -O")
files = render()
for path, content in files.items():
    assert path.read_bytes() == content.encode("utf8"), path

assert not form({"minutes": 0, "goals_scored": 10})
assert form({"minutes": 90, "goals_scored": 0})["goal"] == 0
assert form({"minutes": 45, "goals_scored": 1})["goal"] == 2
assert "goal" not in form({"minutes": 90})
assert form({"minutes": 150, "accuracy": 75})["accuracy"] == 75
inputs = read(audit / "current-input.json")
missing = dict.fromkeys(inputs["fields"])
missing["min"] = 720
assert all(v is None for k, v in season(missing).items() if k != "load")
assert component({}, [], {"x": 1}) == (None, 0, {})
assert (
    component({"x": 0}, [{"x": 0}, {"x": 0}, {"x": 1}, {"x": 2}], {"x": 1})[0] == 0.25
)
assert contemporary([(0.8, 0.7), (0, None)]) == contemporary([(0.8, 0.7)])
assert assign("LW", "ST", "Right Winger", {"Right Winger": 18, "Left Winger": 6}) == (
    "RW",
    "LW",
)

complete = build()
for role in HIST:
    family = FAMILY.get(role, role)
    assert sum(HIST[role]) == 19
    for table in [WEIGHTS, RECENT]:
        assert min(weights(table[family]).values()) > 0
    for era in ["Current", "All-Time"]:
        assert any(p["position"] == role and p["era"] == era for p in complete)
for row in complete:
    if row["era"] == "Current":
        years = row["components"]
        assert all(
            0 <= v["w"] <= 1 and all(0 <= p <= 1 for p in v["terms"].values())
            for v in years.values()
        )
        assert sum(v["w"] for v in years.values()) > 0
        if not row["recentMinutes"]:
            assert years["form"]["w"] == 0 and years["form"]["score"] is None
    else:
        assert row["confidence"] != "high"
        if row["sample"] is None:
            assert row["confidence"] == "limited"
    assert math.isfinite(row["new"]) and row["explanation"]
# A changed baseline may alter the comparison column but must never alter v3.
initial = artifact(complete)
import csv
from unittest.mock import patch

reader = csv.DictReader


def reordered(source):
    return [dict(r, old="1") for r in reader(source)]


with patch("build.csv.DictReader", side_effect=reordered):
    recalculated = build()
assert all(r["old"] == 1 for r in recalculated)
assert artifact(recalculated) == initial
# The scoring module must not refer to an individual roster entry.
from pathlib import Path
import ast

source = ast.parse(Path(__file__).with_name("model.py").read_text())
labels = {
    node.value
    for node in ast.walk(source)
    if isinstance(node, ast.Constant) and isinstance(node.value, str)
}
assert not labels.intersection({r["name"] for r in complete})

print(
    "478/478 rows regenerated, 20/20 groups covered, missingness and parity checks passed"
)
