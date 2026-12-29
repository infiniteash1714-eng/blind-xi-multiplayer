"""Independent checks over the frozen signals, build output and external panels.
Run after build.py. This script never writes a rating or chooses a model.
"""

import csv, json, hashlib, statistics as st
from collections import Counter, defaultdict
from pathlib import Path
from datetime import date
from itertools import combinations
from model4 import performance, estimate, peak

root = Path(__file__).resolve().parents[2]
a = root / "audit/phase4"
read = lambda p: json.loads(p.read_text(encoding="utf8"))


def rows(p):
    with p.open(encoding="utf8") as f:
        return list(csv.DictReader(f))


def save(file, lines):
    (a / file).write_text("\n".join(lines) + "\n", encoding="utf8")


def corr(pairs):
    def mid(v):
        z = sorted(v)
        return [z.index(i) + 0.5 * z.count(i) for i in v]

    if len(pairs) < 3 or any(len(set(x)) < 2 for x in zip(*pairs)):
        return None
    return round(st.correlation(*(mid(x) for x in zip(*pairs))), 3)


def concord(pairs):
    scores = []
    for (x, y), (u, v) in combinations(pairs, 2):
        if y != v:
            scores.append(0.5 if x == u else int((x - u) * (y - v) > 0))
    return round(st.mean(scores), 3) if scores else None


def rank(x, values):
    return sum(int(x > v) + 0.5 * int(x == v) for v in values) / len(values)


def dev(i):
    return int(hashlib.sha256(i.encode()).hexdigest(), 16) % 3 != 0


def pct(v):
    return f"{100*v:.1f}%"


def number(x):
    return "—" if x is None else str(x)


def md(s):
    return str(s).replace("|", " / ")


roles = "GK RB CB LB DM CM AM RW LW ST".split()
signals = read(a / "signals.json")
raw = read(root / "audit/v14/historical-input.json")
baseline = read(root / "data/auctionRatingsV3.json")
registry = read(root / "data/auctionRatingsV4.json")
current, hist = (rows(a / (x + "-ratings-full.csv")) for x in ("current", "alltime"))
old = {r["id"]: r for r in rows(root / "audit/v14/ratings-current-full.csv")}
assert len(signals) == len(current) == 479 and len(hist) == 209
assert set(old) == set(baseline["Current"])
assert (
    len({p["tm"] for p in signals.values()})
    == len({p["ea"] for p in signals.values()})
    == len(signals)
)
assert not (
    {p["tm"] for p in signals.values()}
    & {x["tm"] for x in rows(a / "player-exclusions.csv")}
)
assert len({p["revision"] for p in raw.values()}) == 209
sofa = defaultdict(set)
for i, p in signals.items():
    for year, sid, comp, minutes, terms, _ in p["events"]:
        sofa[sid].add(i)
        assert year in ("24", "25") and 360 <= minutes <= 3600 and terms
    assert len(set(x[0] for x in p["events"])) == len(p["events"])
    if i in old:
        assert old[i]["dob"] == p["dob"] and old[i]["tm"] == p["tm"]
        assert p["reason"] == "incumbent"
    else:
        league, champions, europa = p["minutes"][1]
        europe = champions + europa
        wc = p["international"]
        # Eligibility evidence can be checked without republishing raw FC attributes.
        eligible = {
            "established": league >= 540 or europe >= 270 or wc >= 120,
            "European or international regular": europe >= 450 or wc >= 240,
            "young starter": league >= 1350 and p["dob"] >= "2004-01-01",
            "league standout": league >= 1650 and any(
                row[0] == "25" and row[3] >= 1800 and row[-1] is not None and row[-1] >= 7.2
                for row in p["events"]
            ),
        }
        assert eligible[p["reason"]], i
        assert registry["Current"][i][5][:4] == [
            p[key] for key in ("name", "nation", "club", "league")
        ]
    assert p["pos"] in roles and set(p["secondary"]) <= set(roles) - {p["pos"]}
    assert len(p["secondary"]) == len(set(p["secondary"]))
assert all(len(v) == 1 for v in sofa.values())
performance(signals.values())
byid = {x["id"]: x for x in current}
checks = {}
groups = {}
historySensitivity = []
before = Counter()
changed = Counter()
out = [
    "# Exceptions and sensitivity",
    "",
    "All shifts of at least five, limited samples and position conflicts appear below. Equal ratings are ties. See the full CSV for component weights.",
    "",
    "|Mode|Profile|v3 → v4|Evidence and disposition|",
    "|---|---|---|---|",
]
review = [
    "# Positional rankings",
    "",
    "Ordered by grade, then name. Ranks count equal scores together. Season labels 24 and 25 mean 2024/25 and 2025/26. Minutes are matched league samples only. Historical samples are league appearances where available. Confidence measures source support.",
]
for mode, players in [("Current", current), ("All-Time", hist)]:
    assert {r["id"] for r in players} == set(registry[mode])
    assert set(baseline[mode]) <= set(registry[mode])
    assert len(set((r["name"], r["dob"]) for r in players)) == len(players)
    for p in roles:
        cohort = sorted(
            (r for r in players if r["position"] == p),
            key=lambda r: (-int(r["new"]), r["name"]),
        )
        grades = [int(r["new"]) for r in cohort]
        assert len(cohort) > 0
        g = groups[mode + "/" + p] = dict(
            n=len(cohort),
            min=min(grades),
            median=st.median(grades),
            max=max(grades),
            confidence=Counter(r["confidence"] for r in cohort),
            tiers=Counter(r["tier"] for r in cohort),
        )
        review += [
            "",
            f"## {mode} · {p}",
            "",
            f"{len(cohort)} players · range {min(grades)}–{max(grades)} · median {g['median']} · {g['confidence']['limited']} limited.",
            "",
            "|Rank|Player|Club|v4|v3|Support|Basis|",
            "|---:|---|---|---:|---:|---|---|",
        ]
        for r in cohort:
            i = r["id"]
            x = int(r["new"])
            b = int(r["old"]) if r["old"] else None
            if b is not None:
                assert b == baseline[mode][i][0] and int(r["change"]) == x - b
                before[mode] += 1
                changed[mode] += int(b != x)
            tier = next(
                label
                for floor, label in [
                    (94, "Generational"),
                    (90, "World-class"),
                    (86, "Elite"),
                    (82, "Strong"),
                    (78, "Rotation"),
                    (0, "Fallback"),
                ]
                if x >= floor
            )
            assert (
                x in range(1, 100)
                and r["tier"] == tier
                and r["confidence"] in ["high", "medium", "limited"]
            )
            assert registry[mode][i][:5] == [
                x,
                r["confidence"],
                tier,
                p,
                r["secondary"].split("|") if r["secondary"] else [],
            ]
            assert (
                r["source"]
                and r["nation"]
                and r["club"]
                and date.fromisoformat(r["dob"]) < date(2012, 1, 1)
            )
            flags = []
            if b != None and abs(x - b) >= 5:
                flags.append("material shift")
            if r["confidence"] == "limited":
                flags.append("limited")
            if mode == "Current":
                q = signals[i]
                assert (
                    r["ea"] == q["ea"]
                    and r["tm"] == q["tm"]
                    and r["dob"] == q["dob"]
                    and r["name"] == q["name"]
                )
                assert (
                    round(estimate(q, 0.2)) == x and q["confidence"] == r["confidence"]
                )
                if p != q["roleCheck"]:
                    flags.append("role split with " + q["roleCheck"])
                if q["cross"] != "agree":
                    flags.append("no second EA match")
                if not q["events"]:
                    flags.append("index only")
                if abs(x - q["benchmark"]) >= 2:
                    flags.append("event divergence")
                why = f"Index {q['benchmark']:.2f} · {r['events'] or 'no comparable window'} · EU {q['europe']:.2f}"
                sample = sum(v[3] for v in q["events"])
            else:
                d = raw[r["name"]]
                sample = r["sample"]
                grade, conf, parts = peak(d, p, r["peak"])
                assert (grade, conf, d["dob"]) == (
                    x,
                    r["confidence"],
                    r["dob"],
                ) and str(d["revision"]) in r["source"]
                if not d["league"]:
                    flags.append("club spell")
                if int(r["peak"][:4]) > 2020:
                    flags.append("after 2020 panel")
                if any(
                    y["dob"] == r["dob"]
                    and y["name"] == r["name"]
                    and int(y["new"]) > x
                    for y in current
                ):
                    flags.append("later Current higher")
                why = (
                    r["peak"]
                    + " · "
                    + ", ".join(
                        k + " " + str(round(v, 2))
                        for k, v in parts.items()
                        if v is not None and k != "panel"
                    )
                    + (" · panel" if parts["panel"] else "")
                )
                historySensitivity.append((r["name"], x, parts["panel"], r["position"]))
            k = mode + "/" + i
            checks[k] = dict(
                grade=x,
                position=p,
                confidence=r["confidence"],
                sample=sample,
                flags=flags,
                disposition="retain with caveat" if flags else "retain",
            )
            review.append(
                f"|{1+sum(v>x for v in grades)}|{md(r['name'])}|{md(r['club'])}|{x}|{number(b)}|{r['confidence']}|{why}|"
            )
            if flags:
                out.append(
                    f"|{mode}|{r['name']}|{number(b)} → {x}|{why}. Retain with {', '.join(flags)}.|"
                )
assert len(groups) == 20 and len(checks) == 688
save("ratings-position-review.md", review)
# Development and holdout diagnostics. The grade target shares event data with the model.
models = {
    "v3": lambda i: int(old[i]["new"]),
    "index": lambda i: signals[i]["benchmark"],
    **{str(w): lambda i, w=w: estimate(signals[i], w) for w in (0.2, 0.35, 0.5, 0.7)},
    "served": lambda i: int(byid[i]["new"]),
}


def assess(ids, f):
    usage = [
        (
            f(i),
            int(old[i]["recentMinutes"])
            / (1440 if old[i]["source"] == "FPL16" else 540),
        )
        for i in ids
    ]
    grade = [(f(i), float(old[i]["holdout"])) for i in ids if old[i]["holdout"]]
    return dict(
        n=len(ids),
        gradeN=len(grade),
        usage=corr(usage),
        grade=corr(grade),
        concordance=concord(grade),
        indexMAE=round(st.mean(abs(f(i) - signals[i]["benchmark"]) for i in ids), 3),
    )


def compare(ids):
    return {k: assess(ids, v) for k, v in models.items()}


split = {
    key: compare([i for i in old if dev(i) == train])
    for key, train in [("development", True), ("holdout", False)]
}
cal = [
    "# Calibration",
    "",
    "Correlations are Spearman midranks. Pair agreement gives half credit for prediction ties and omits target ties. Index MAE is circular. League grades share events with performance features. Subsequent selection minutes are a separate source but depend on injuries and rotation. v3 used that recent window directly. The split holds out target labels, while event peer distributions still use the full roster.",
    "",
    "|Split|Candidate|Usage N|Grade N|Usage ρ|Grade ρ|Grade pair agreement|Index MAE|",
    "|---|---|---:|---:|---:|---:|---:|---:|",
]
for key, r in split.items():
    for title, m in r.items():
        cal.append("|" + "|".join(map(str, [key, title, *m.values()])) + "|")
cal += [
    "",
    "The best hybrid by development sum of the two correlations uses at most 20% events. It beats v3 on the holdout and loses to the pure index there. Published integer grades add ties. This does not establish overall superiority. The development usage signal is especially weak. No thresholds were refitted on the holdout.",
    "",
    "## Per-role diagnostic on all incumbents",
    "",
    "|Role|Grade N|v3 ρ|Index ρ|Served ρ|Served minus v3|",
    "|---|---:|---:|---:|---:|---:|",
]
for p in roles:
    d = compare([i for i in old if byid[i]["position"] == p])
    groups["Current/" + p]["comparison"] = d
    cal.append(
        f"|{p}|{d['served']['gradeN']}|{d['v3']['grade']}|{d['index']['grade']}|{d['served']['grade']}|{d['served']['grade']-d['v3']['grade']:+.3f}|"
    )
award = set(
    "jude-bellingham pau-cubarsi marc-cucurella ousmane-dembele luis-diaz bruno-fernandes gabriel-magalhaes erling-haaland achraf-hakimi harry-kane khvicha-kvaratskhelia lamine-yamal tm-200512 marquinhos lautaro-martinez kylian-mbappe nuno-mendes tm-28003 joao-neves michael-olise willian-pacho tm-416090 declan-rice rodri fabian-ruiz william-saliba ferran-torres dayot-upamecano vinicius-junior vitinha".split()
)
panels = {
    "Ballon 2026": (award, 30),
    "UCL XI": (
        set(
            "david-raya tm-282411 marquinhos gabriel-magalhaes nuno-mendes michael-olise declan-rice vitinha khvicha-kvaratskhelia ousmane-dembele harry-kane".split()
        ),
        11,
    ),
    "UEL XI": (
        set(
            "emiliano-martinez tm-124502 tm-331505 john-mcginn morgan-rogers tm-602105 tm-321247".split()
        ),
        11,
    ),
}
cal += [
    "",
    "## External recognition checks",
    "",
    "Average within-position midrank percentile of independently named players. Same 269 peers in the two central columns. Panels overlap each other, tend to reward tournament progress and may reflect evidence EA also used. These lists never enter the model.",
    "",
    "|List|Current coverage|Common N|v3|Served|Expanded peers|",
    "|---|---:|---:|---:|---:|---:|",
]
for title, (members, size) in panels.items():
    assert members <= signals.keys()

    def score(ids, f):
        return st.mean(
            rank(
                f(i), [f(j) for j in ids if byid[j]["position"] == byid[i]["position"]]
            )
            for i in members & set(ids)
        )

    cal.append(
        f"|{title}|{len(members)}/{size}|{len(members&set(old))}|{pct(score(old,models['v3']))}|{pct(score(old,models['served']))}|{pct(score(signals,models['served']))}|"
    )
cal += [
    "",
    "See [source comparison](source-comparison.md) for panel provenance. Four missing Europa selections are Víctor Gómez, Morato, Maximilian Eggestein and Igor Jesus. No coverage inference for other tournaments.",
]
without = sum(round(p["benchmark"]) != models["served"](i) for i, p in signals.items())
noise = [
    abs(
        models["served"](i)
        - round(estimate(dict(p, benchmark=p["benchmark"] + 1), 0.2))
    )
    for i, p in signals.items()
]
cal += [
    "",
    "## Sensitivity",
    "",
    f"Removing the entire performance block changes {without} integer grades. Raising each index by one in isolation moves {sum(noise)} of 479 grades, maximum {max(noise)} point. The historical recognition panel contributes exactly three points before clipping on {sum(v[2] for v in historySensitivity)} profiles. These are model sensitivities, not statistical error intervals.",
]
save("ratings-calibration.md", cal)
save("ratings-outliers.md", out)
save(
    "ratings-validation.json",
    [
        json.dumps(
            dict(
                total=len(checks),
                changed=changed,
                existing=before,
                split=split,
                groups=groups,
                profiles=checks,
            ),
            ensure_ascii=False,
            indent=1,
        )
    ],
)


def peer_study():
    summary = [
        "# Positional peer review",
        "",
        "See [all 688 ranks](ratings-position-review.md) and [incumbent-only checks](ratings-calibration.md). The following diagnostic uses the newest qualifying season per profile with ≥900 league minutes. Source ratings share events with v4 and some additions were screened on them. Neither the correlations nor the disagreements independently measure ability. Countries, clubs, age, minutes and provenance are in the [current ledger](current-ratings-full.csv).",
        "",
        "|Position|N|Index ρ|Final ρ|Biggest upward rank gap vs event grade|Biggest downward gap|",
        "|---|---:|---:|---:|---|---|",
    ]
    for pos in roles:
        samples = {}
        for i, v in signals.items():
            if v["pos"] != pos:
                continue
            events = [e for e in v["events"] if e[3] >= 900 and e[5] != None]
            if events:
                samples[i] = max(events, key=lambda e: e[0])[5]
        s = {i: models["served"](i) for i in samples}
        gaps = {
            i: rank(s[i], s.values()) - rank(g, samples.values())
            for i, g in samples.items()
        }

        def disp(i):
            return f"{signals[i]['name']} {s[i]} vs {samples[i]:.2f} ({100*gaps[i]:+.0f} pp)"

        def coefficient(m):
            return corr([(models[m](i), g) for i, g in samples.items()])

        summary.append(
            f"|{pos}|{len(s)}|{coefficient('index')}|{coefficient('served')}|{disp(max(gaps,key=gaps.get))}|{disp(min(gaps,key=gaps.get))}|"
        )
    summary += [
        "",
        "## Sample coverage by competition",
        "",
        "|Snapshot league|Profiles|No matched season|Median grade|Limited|",
        "|---|---:|---:|---:|---:|",
    ]
    leagues = defaultdict(list)
    for i, v in signals.items():
        league = {
            "LALIGA EA SPORTS": "La Liga",
            "Serie A Enilive": "Serie A",
            "Ligue 1 McDonald's": "Ligue 1",
            "Liga Portugal": "Primeira Liga",
            "Trendyol Süper Lig": "Süper Lig",
            "1A Pro League": "Belgian Pro League",
        }.get(v["league"], v["league"])
        leagues[league].append(i)
    for name, ids in sorted(leagues.items(), key=lambda item: -len(item[1])):
        summary.append(
            f"|{name}|{len(ids)}|{sum(not signals[i]['events'] for i in ids)}|{st.median(models['served'](i) for i in ids)}|{sum(signals[i]['confidence']=='limited' for i in ids)}|"
        )
    summary += [
        "",
        "## Historical sensitivity",
        "",
        "Ratings in different eras cover different windows. This is a test for chronological bias. No score is forced to be above the same player’s Current grade. Grades under the 2020 panel counterfactual subtract its three points before clipping.",
        "",
        "|Peak start|Profiles|Limited|Mean|Mean without panel|",
        "|---|---:|---:|---:|---:|",
    ]
    import copy

    for lo, hi in [(1900, 1969), (1970, 1994), (1995, 2020), (2021, 2026)]:
        subset = [p for p in hist if lo <= int(p["peak"][:4]) <= hi]
        alt = []
        for p in subset:
            record = copy.deepcopy(raw[p["name"]])
            record["nomination"] = None
            alt.append(peak(record, p["position"], p["peak"])[0])
        summary.append(
            f"|{lo}–{hi}|{len(subset)}|{sum(p['confidence']=='limited' for p in subset)}|{st.mean(int(x['new']) for x in subset):.2f}|{st.mean(alt):.2f}|"
        )
    summary += [
        "",
        "## Limits on comparing peaks",
        "",
        "A 2020 shortlist cannot recognise future peaks. Recent profiles typically have shorter windows and therefore more shrinkage too. A replacement using a recent World XI would repeat honours already in selections. The three-point effect remains a material uncertainty. Eight later Current estimates exceed older peaks in this snapshot. See [exceptions](ratings-outliers.md) for the actual records.",
        "",
        "The GK evidence lacks consistent shot difficulty, command and sweeping. A high event grade can reflect opportunity on a low-possession side. For full-backs, progression depends on team possession coverage, and role changes affect flank comparisons. AM and ST estimates combine expected and actual attacking outcomes, so finishing streaks and creative duties differ from the provider mix. No role-specific retuning used these outcomes.",
    ]
    save("positional-ranking-review.md", summary)


peer_study()


def stress_test():
    """Leave-one-out influence and alternative event shares, never used for fitting."""
    lines = [
        "# Rating stability by position",
        "",
        "These checks use all incumbent profiles with a provider grade. The interval is the range of Spearman correlations after omitting each player once. It measures influence, not sampling uncertainty. The last column doubles the maximum event share to 40% for diagnosis only.",
        "",
        "|Role|N|v3|Index alone|Served|Omit one range|40% events|",
        "|---|---:|---:|---:|---:|---:|---:|",
    ]
    for pos in roles:
        ids = [
            i for i, r in old.items() if r["holdout"] and signals[i]["pos"] == pos
        ]

        def score(pred, omitted=None):
            return corr(
                [(pred(i), float(old[i]["holdout"])) for i in ids if i != omitted]
            )

        def served(i):
            return int(byid[i]["new"])

        estimated = [score(served, i) for i in ids]
        v3 = score(lambda i: int(old[i]["new"]))
        index = score(lambda i: signals[i]["benchmark"])
        alt = score(lambda i: round(estimate(signals[i], 0.4)))
        lines.append(
            f"|{pos}|{len(ids)}|{v3}|{index}|{score(served)}|{min(estimated)} to {max(estimated)}|{alt}|"
        )
    lines += [
        "",
        "## Selection effects",
        "",
        "Groups overlap. The role check compares a single game position against the auction primary. Index-only means zero usable event mass. Grade N and correlations use incumbents only. Current roster counts cover all 479. A dash means insufficient variation or sample size.",
        "",
        "|Group|N|Limited|Index-only|Grade N|v3 ρ|Served ρ|",
        "|---|---:|---:|---:|---:|---:|---:|",
    ]
    for key, fn in [
        ("Age ≤22", lambda r: int(r["age"]) <= 22),
        ("Age 23–29", lambda r: 23 <= int(r["age"]) <= 29),
        ("Age ≥30", lambda r: int(r["age"]) >= 30),
        ("Role split", lambda r: r["diagnostic"] == "role split"),
        ("Aligned", lambda r: r["diagnostic"] == "aligned"),
        ("No European exposure", lambda r: float(r["europe"]) == 0),
        ("Some European exposure", lambda r: float(r["europe"]) > 0),
        ("Premier League", lambda r: r["league"] == "Premier League"),
        ("All other leagues", lambda r: r["league"] != "Premier League"),
    ]:
        group = [r for r in current if fn(r)]
        limited = sum(r["confidence"] == "limited" for r in group)
        sole = sum(float(r["eventMass"]) == 0 for r in group)
        matched = [r for r in group if r["id"] in old and old[r["id"]]["holdout"]]
        values = [
            number(corr([(int(r[k]), float(old[r["id"]]["holdout"])) for r in matched]))
            for k in ("old", "new")
        ]
        lines.append(f"|{key}|{len(group)}|{limited}|{sole}|{len(matched)}|{'|'.join(map(str,values))}|")
    save("rating-stability.md", lines)


stress_test()
