"""Cross-check published evidence and deployed artifact without importing the builder."""

import csv, json, statistics as st, datetime as dt, math, collections
from pathlib import Path
from model import WEIGHTS, RECENT, FAMILY, HIST, weights

if not __debug__:
    raise RuntimeError("Assertions required")
base = Path("audit/v14")
out = Path("audit/phase3")


def read(p):
    return json.loads(Path(p).read_text())


def table(p):
    return list(csv.DictReader(Path(p).open(encoding="utf8")))


def save(file, rows):
    with (out / file).open("w", newline="", encoding="utf8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def corr(rows, k, l):
    pairs = [
        (float(r[k]), float(r[l]))
        for r in rows
        if r.get(k) not in (None, "") and r.get(l) not in (None, "")
    ]
    if len(pairs) >= 4 and all(len(set(x)) > 1 for x in zip(*pairs)):
        return round(st.correlation(*zip(*pairs)), 3)


def grade(parts):
    e = sum(w for w, s in parts)
    return max(
        67,
        min(
            97,
            round(82 + 48 * sum(w * (s - 0.5) for w, s in parts) / max(0.8, 0.2 + e)),
        ),
    )


def tier(q, r):
    return next(
        name
        for level, name in zip(
            [0.90, 0.76, 0.58, 0.35, 0.18, 0],
            ["Generational", "Elite", "World-class", "Strong", "Rotation", "Fallback"],
        )
        if q >= level and (level != 0.9 or r >= 90)
    )


registry = read("data/auctionRatingsV3.json")
h = read(base / "historical-input.json")
c = read(base / "current-input.json")
roles = read(base / "role-mentions.json")
allrows = table(base / "ratings-current-full.csv") + table(
    base / "ratings-alltime-full.csv"
)
lookup = {(r["era"], r["id"]): r for r in table("audit/v13/register.csv")}
output = []
groups = collections.defaultdict(list)
seen = set()
assert len(lookup) == len(allrows) == 478
for r in allrows:
    era, i, n, pos = r["era"], r["id"], r["name"], r["position"]
    reg = lookup.pop((era, i))
    assert (
        reg["name"] == n and reg["club"] == r["club"] and reg["nation"] == r["nation"]
    )
    current = era == "Current"
    x = c["profiles"][n] if current else h[n]
    dob = dt.date.fromisoformat(r["dob"])
    assert str(dob) == x["dob"] and (era, n.casefold(), dob) not in seen
    seen.add((era, n.casefold(), dob))
    a, confidence, t, p, alt = registry[era][i]
    assert a == int(r["new"]) and (67 if current else 77) <= a <= (
        97 if current else 99
    )
    assert (
        confidence == r["confidence"]
        and t == r["tier"]
        and pos == p
        and "|".join(alt) == r["secondary"]
    )
    assert set(alt) <= (set(HIST) - {p}) and p in HIST
    peers = [row[0] for row in registry[era].values() if row[3] == p]
    assert t == tier((sum(v < a for v in peers) + peers.count(a) / 2) / len(peers), a)
    comp = json.loads(r["components"])
    family = FAMILY.get(p, p) if current else p
    diagnostic = dict(r)
    if current:
        assert str(x["tm"]) == r["tm"] and str(x["sofa"] or "") == r["sofa"]
        if n == "Nicolás Paz":
            assert (str(x["tm"]), str(dob), x["years"]["2526"][0]) == (
                "948294",
                "2004-09-08",
                "Como",
            )
        assert sum(y[2] for y in x["years"].values()) == int(r["sample"])
        starts = json.loads(r["startsByRole"])
        assert all(starts[k] >= 2 for k in alt)
        if p != r["oldPosition"]:
            assert starts[p] >= 15 and 2 * starts[p] > sum(starts.values())
        parts = {}
        missing = []
        for y, v in comp.items():
            spec = weights((RECENT if y == "form" else WEIGHTS)[family])
            missing.append(y + " " + ",".join(sorted(set(spec) - v["terms"].keys())))
            covered = sum(spec[k] for k in v["terms"])
            mins = int(r["recentMinutes"]) if y == "form" else x["years"][y][2]
            denom = (1080 if r["source"] == "FPL16" else 720) if y == "form" else 2100
            w = (
                {"2425": 0.32, "2526": 0.48, "form": 0.2}[y]
                * min(1, mins / denom)
                * covered
                / sum(spec.values())
            )
            assert abs(w - v["w"]) < 0.000006 and mins == v["min"]
            if not covered:
                assert v["score"] is None
                continue
            score = sum(spec[k] * z for k, z in v["terms"].items()) / covered
            assert abs(score - v["score"]) < 0.000006
            parts[y] = (w, score)
            diagnostic[y] = score
            if y == "2526":
                diagnostic.update(v["terms"])
        assert grade(parts.values()) == a
        diagnostic["withoutForm"] = grade(
            [part for key, part in parts.items() if key != "form"]
        )
        ev = sum(w for w, s in parts.values())
        gaps = (
            " / ".join(z for z in missing if not z.endswith(" "))
            or "complete measured terms"
        )
        ref = "TM " + r["tm"] + " • Sofa " + (r["sofa"] or "unavailable")
    else:
        assert str(x["revision"]) == r["reference"].split("=")[-1]
        assert int(r["sample"] or 0) == sum(int(z[3]) for z in x["league"])
        assert bool(x["league"]) or x["clubSpell"]
        idx = ["availability", "output", "selection", "distinction", "team"]
        score = sum(
            w * (comp[k] if comp[k] != None else 0.2) for w, k in zip(HIST[p], idx)
        )
        assert a == min(99, math.floor(77.5 + score + comp["recognitionPoints"]))

        def titles(k):
            return len(
                {(title, y) for title, years in x["honours"].get(k, []) for y in years}
            )

        ev = (
            0.25
            + 0.22 * min(1, int(r["sample"] or 0) / 50)
            + 0.18 * min(1, (titles("major") + titles("selection")) / 3)
            + 0.10 * bool(x["wcId"])
            + 0.08 * bool(titles("continental") + titles("domestic"))
        )
        if not r["sample"] or not x["honours"]:
            ev = min(0.39, ev)
        gaps = (
            ", ".join(k for k, w in zip(idx, HIST[p]) if w and comp[k] == None)
            or "all weighted domains"
        )
        diagnostic.update(comp)
        ref = "Revision " + str(x["revision"]) + " • " + (r["wcId"] or "no WC ID")
    assert abs((1 - ev) - float(r["uncertainty"])) < 0.000051
    assert confidence == (
        "limited" if ev < 0.4 else "medium" if ev < 0.72 or not current else "high"
    )
    disposition = (
        "retain limited"
        if confidence == "limited"
        else "retain with flags" if r["flags"] else "retain"
    )
    output.append(
        dict(
            era=era,
            id=i,
            name=n,
            birth=str(dob),
            primary=p,
            secondary=r["secondary"],
            roleEvidence=r["roleEvidence"],
            model=family,
            rating=a,
            tier=t,
            confidence=confidence,
            sample=r["sample"],
            sampleUnit=(
                "league minutes"
                if current
                else "league apps" if r["sample"] else "club spell"
            ),
            window=r.get("peak", r.get("recentMinutes")),
            missing=gaps,
            source=ref,
            reference=r["reference"],
            flags=r["flags"],
            disposition=disposition,
        )
    )
    groups[era + "/" + p].append(diagnostic)
assert not lookup and len(groups) == 20
save("ratings-independent-validation.csv", output)
save(
    "ratings-changes.csv",
    [
        dict(
            scope="All 478",
            previous="v1.4",
            new="v1.4",
            changes=0,
            reason="No rating changes justified by the independent review",
        )
    ],
)
checks = {}
for k, g in groups.items():
    rows = [x for x in g if x.get("holdout") and int(x["sample"]) >= 900]
    report = dict(
        size=len(g),
        limited=sum(x["confidence"] == "limited" for x in g),
        mean=round(st.mean(int(x["new"]) for x in g), 2),
        sd=round(st.pstdev(int(x["new"]) for x in g), 2),
    )
    if rows:
        loo = [
            corr(rows[:i] + rows[i + 1 :], "new", "holdout") for i in range(len(rows))
        ]
        report.update(
            n=len(rows),
            leaveOneOut=[min(loo), max(loo)],
            comparisons={
                f: corr(rows, f, "holdout")
                for f in [
                    "old",
                    "new",
                    "withoutForm",
                    "2425",
                    "2526",
                    "form",
                    "load",
                    "ground",
                    "xg",
                    "xa",
                    "key",
                    "cross",
                    "finish",
                    "nonpen",
                ]
            },
            shared={
                f: corr(rows, *f.split("/"))
                for f in ["xa/key", "xg/nonpen", "nonpen/finish", "xa/cross"]
            },
            competitions=dict(collections.Counter(x["source"] for x in rows)),
        )
    checks[k] = report
eras = {}
for lo, hi in [(0, 1970), (1970, 1995), (1995, 2030)]:
    rows = [
        x
        for k, v in groups.items()
        for x in v
        if k.startswith("All-Time") and lo <= int(x["peak"][:4]) < hi
    ]
    eras[str(hi)] = dict(
        n=len(rows),
        spell=sum(not x["sample"] for x in rows),
        selectionMissing=sum(x["selection"] == None for x in rows),
        mean=round(st.mean(int(x["new"]) for x in rows), 2),
    )
(out / "ratings-validation.json").write_text(
    json.dumps(
        dict(
            groups=checks,
            historicalStartBefore=eras,
            players={r["era"] + "/" + r["id"]: r["disposition"] for r in output},
        ),
        indent=2,
    )
    + "\n"
)
print(len(output), eras)
for k in ["LB", "AM", "ST"]:
    print(k, checks["Current/" + k])
