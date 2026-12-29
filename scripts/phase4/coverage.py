"""Independent read-only inspection of the released ledgers and retained inputs."""
import csv
import json
import statistics as st
from collections import Counter
from pathlib import Path

root = Path(__file__).resolve().parents[2]
a = root / "audit/phase4"


def rows(file):
    with (a / file).open(encoding="utf8") as f:
        return list(csv.DictReader(f))


current = rows("current-ratings-full.csv")
historical = rows("alltime-ratings-full.csv")
old = {r["id"]: r for r in rows("../v14/ratings-current-full.csv")}
signals = json.loads((a / "signals.json").read_text(encoding="utf8"))
adds = rows("current-player-additions.csv")
exclusions = rows("player-exclusions.csv")
assert {r["id"] for r in adds} == set(signals) - set(old)
assert len(current) == len(signals) == len(old) + len(adds) == 479
assert len(historical) == 209 and not rows("alltime-player-additions.csv")
assert len(exclusions) == len({r["tm"] for r in exclusions}) == 438
assert len({r["tm"] for r in current + exclusions}) == 917
assert len({r["ea"] for r in current}) == 479
assert Counter(r["admission"] for r in adds) == {
    "established": 102, "European or international regular": 80,
    "young starter": 20, "league standout": 8,
}
aliases = {
    "LALIGA EA SPORTS": "La Liga", "Serie A Enilive": "Serie A",
    "Ligue 1 McDonald's": "Ligue 1", "Liga Portugal": "Primeira Liga",
    "Trendyol Süper Lig": "Süper Lig", "1A Pro League": "Belgian Pro League",
}


def league(r):
    return aliases.get(r["league"], r["league"])


lines = [
    "# Player coverage before and after",
    "",
    "The roster grew from 478 to 688 profiles. All 269 previous Current IDs matched the research join and were retained once. Treat those 269 as repeat matches suppressed by key, not as independently observed identity collisions. The 210 new IDs and 438 excluded IDs are mutually disjoint. The final Current registry has zero duplicate TM IDs and zero duplicate FC IDs. Both modes allow the same person at different career stages.",
    "",
    "## How the open-ended shortlist worked",
    "",
    "After birth date and name matching, new candidates required a men's FC 27 base grade of at least 78, verified club evidence, citizenship and the first qualifying route below. The grade gate is on the raw edition, so a final blended value can be lower. Previous players were retained regardless of the admission gate. Everyone uses the same role model.",
    "",
    "|Admission route|Qualification in 2025/26 or at the 2026 World Cup|Added|",
    "|---|---|---:|",
    "|Established|82+ and either 540 domestic league, 270 Champions or Europa League, or 120 World Cup minutes|102|",
    "|European or international regular|80+ and either 450 Champions or Europa League or 240 World Cup minutes|80|",
    "|Young starter|Born from 2004 and at least 1,350 league minutes|20|",
    "|League standout|At least 1,650 domestic and 1,800 matched provider minutes with a grade of 7.2+|8|",
    "",
    "The [exclusion ledger](player-exclusions.csv) covers screened candidates only. 412 failed evidence gates and 26 lacked a confirmed club or nationality. Unmatched identities, players outside the FC snapshot and sub-78 prospects are outside that ledger. This is not an exhaustive worldwide player census. The [admissions](current-player-additions.csv) include names, DOB, age on 28 December 2026, roles, nationalities, club checks, components and final grades.",
    "",
    "## Primary positions",
    "",
    "|Role|Current before|Added|Current now|All-Time before and now|Current at 86+|",
    "|---|---:|---:|---:|---:|---:|",
]
for role in "GK RB CB LB DM CM AM RW LW ST".split():
    group = [r for r in current if r["position"] == role]
    before = sum(r["position"] == role for r in old.values())
    historic = sum(r["position"] == role for r in historical)
    assert len(group) - before == sum(r["position"] == role for r in adds)
    elite = sum(int(r["new"]) >= 86 for r in group)
    lines.append(f"|{role}|{before}|{len(group)-before}|{len(group)}|{historic}|{elite}|")
lines += [
    "",
    "## Club competition at the snapshot",
    "",
    "Sponsorship aliases are grouped here. A prior-season league sample can come from a different competition after a transfer. A blank season is missing evidence.",
    "",
    "|League|Before|Added|Now|Limited|No matched season|",
    "|---|---:|---:|---:|---:|---:|",
]
for name, n in Counter(map(league, current)).most_common():
    group = [r for r in current if league(r) == name]
    prior = sum(r["id"] in old for r in group)
    limited = sum(r["confidence"] == "limited" for r in group)
    missing = sum(not r["events"] for r in group)
    lines.append(f"|{name}|{prior}|{n-prior}|{n}|{limited}|{missing}|")
lines += [
    "",
    "Big Five representation is 423/479, including 213 Premier League profiles. Expanded coverage outside Europe includes nine Saudi league and five MLS players. The domestic minute screen covers the Big Five plus Turkey, Portugal, Belgium, the Netherlands, Scotland, Greece, Denmark, Russia and Ukraine. The archive does not cover all local leagues equally. World Cup evidence can qualify an otherwise uncovered player. Conference League, domestic cups and non-European club competitions have no dedicated admission route. The [external panels](ratings-calibration.md) expose four missed Europa League selections.",
    "",
    "## Historical review",
    "",
    "The [UEFA list of award winners](https://www.uefa.com/ballondor/news/0287-195e642735da-0594342b9554-1000--history-of-the-ballon-d-or/) highlights omissions including Kevin Keegan, Karl-Heinz Rummenigge, Ruud Gullit, Jean-Pierre Papin and Roberto Baggio. A winner listing alone cannot determine comparable playing-time denominators or roles. None has a reviewed dated peak packet in these frozen inputs. All 209 existing profiles were evaluated and [no historical additions](alltime-player-additions.csv) were made. This screen also favors attacking players.",
    "",
    "[Peer ranks](ratings-position-review.md) · [Role diagnostics](defensive-benchmarks.md) · [Method and uncertainty](ratings-methodology.md) · [Effective portraits](portrait-coverage.csv) · [Auction exposure](simulation.csv)",
]
(a / "player-coverage-before-after.md").write_text("\n".join(lines) + "\n", encoding="utf8")


def rho(pairs):
    def ranks(x):
        ordered = sorted(x)
        return [ordered.index(v) + 0.5 * ordered.count(v) for v in x]

    return round(st.correlation(*(ranks(col) for col in zip(*pairs))), 3)


def no_europe(r):
    # Remove only the exposure term at the available precision.
    w = 0.2 * min(1, float(r["eventMass"]) / 0.7)
    base = float(r["benchmark"])
    return round(base + w * (float(r["performance"]) - 5 * float(r["europe"]) - base))


def analysis(group, key):
    return rho([(key(r), float(old[r["id"]]["holdout"])) for r in group])


lines = [
    "# Goalkeeper and full-back discrepancies",
    "",
    "The target is the retained 2025/26 provider grade for incumbents. These are rank correlations across each group, not estimates on fresh fixtures. The same events contribute to several features. Missing matches are excluded, including for v3. EU removal uses rounded ledger inputs and keeps every other component unchanged. No diagnostic changes a registry value.",
    "",
    "|Role|With grade|With grade and event block|v3|Index|Event only|No EU|v4|Changed without EU|",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
]
parts = []
for pos in ("GK", "RB", "LB"):
    cohort = [
        r for r in current
        if r["position"] == pos and r["id"] in old and old[r["id"]]["holdout"]
    ]
    group = [r for r in cohort if r["performance"]]
    model = [
        lambda r: int(r["old"]), lambda r: float(r["benchmark"]),
        lambda r: float(r["performance"]), no_europe, lambda r: int(r["new"]),
    ]
    metrics = "|".join(str(analysis(group, key)) for key in model)
    changed = sum(no_europe(r) != int(r["new"]) for r in group)
    lines.append(f"|{pos}|{len(cohort)}|{len(group)}|{metrics}|{changed}|")
    for label, keep in [
        ("Aligned FC role", lambda r: r["position"] == r["eaRole"]),
        ("Both seasons", lambda r: len(signals[r["id"]]["events"]) == 2),
        ("At least 1,800 min in 2025/26", lambda r: any(
            x[0] == "25" and x[3] >= 1800 for x in signals[r["id"]]["events"]
        )),
    ]:
        sub = [r for r in group if keep(r)]
        results = "|".join(str(analysis(sub, key)) for key in (model[0], model[-1]))
        parts.append(f"|{pos}|{label}|{len(sub)}|{results}|")
lines += [
    "",
    "## Are the differences confined to role splits or limited playing time?",
    "",
    "|Role|Restriction|N|v3|v4|",
    "|---|---|---:|---:|---:|",
    *parts,
    "",
    "## Which actions agree with the grade?",
    "",
    "Spearman against the same grade, restricted to matched 2025/26 samples. Negative event features already reward fewer mistakes. The grade can itself reward these actions. Association is not an independent measure of player quality.",
    "",
    "|Role|Term|N|Correlation|",
    "|---|---|---:|---:|",
]
for pos in ("GK", "RB", "LB"):
    terms = ("prevent", "save", "long") if pos == "GK" else (
        "ground", "stop", "progress", "xa", "drive", "retain"
    )
    for term in terms:
        pairs = [
            (event[4][term], float(old[i]["holdout"]))
            for i, p in signals.items()
            if p["pos"] == pos and i in old and old[i]["holdout"]
            for event in p["events"] if event[0] == "25" and term in event[4]
        ]
        lines.append(f"|{pos}|{term}|{len(pairs)}|{rho(pairs)}|")
(a / "defensive-benchmarks.md").write_text("\n".join(lines) + "\n", encoding="utf8")

with (a / "defensive-benchmarks.md").open("a", encoding="utf8") as f:
    f.write("""
## Interpretation and decision

- GK. Every incumbent in this comparison matches the benchmark position. The single-season prevention rate tracks the provider grade closely, yet the two-season, exposure-adjusted performance component only reaches 0.262. The September ability index has very low agreement even before blending. A 20% ceiling keeps the final grade close to that index. Removing European minutes recovers just 0.027. Retaining players with both seasons narrows the disagreement but leaves a substantial gap. A single outlier cannot explain the entire pattern. More independent shot-difficulty, distribution under pressure and sweeping evidence would help distinguish ability from opportunity.
- RB. The drop nearly disappears in the 17 high-minute observations, although requiring two matched seasons alone does not fix it. Selection and tactical role matter. Ground duels and avoiding being beaten show stronger agreement than dribbling. V3 also used crosses, defensive volume, team goals conceded, recent workload and minutes. Reintroducing these would reward opportunity and repeat events in the target.
- LB. More minutes do not fix the ordering in this small subset. Expected assists and progression agree more strongly than ground duels. The shared flank model is a plausible contributor. A fitted left-side rule based on 18 outcomes risks learning a particular mix of overlapping, inverted and defensive roles. Omitting one player can bring agreement to 0.649, so the size of this decline is less stable than for GK or RB.
- All three. Suppressing European exposure improves correlations slightly, without restoring the v3 level. On other positions, the fixed blend has mixed effects. See [the 40% and omission tests](rating-stability.md). These are descriptive follow-ups on observed results. No player or position was retuned. Re-evaluate using later fixtures, richer keeper context and flank deployment from an independent source before changing weights.
""")
