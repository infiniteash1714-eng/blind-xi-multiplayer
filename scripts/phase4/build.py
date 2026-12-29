"""Generate immutable version 4. Run from repository root with Python >=3.10."""

import json, csv, hashlib, datetime
from model4 import *

root = Path(__file__).resolve().parents[2]
a = root / "audit/phase4"
read = lambda p: json.loads(p.read_text(encoding="utf8"))
rows = lambda s: list(
    csv.DictReader(
        (root / "audit/v14" / ("ratings-" + s + "-full.csv")).open(encoding="utf8")
    )
)


def dump(p, obj):
    p.write_text(
        json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf8",
    )


def write(file, records, columns=None):
    with (a / (file + ".csv")).open("w", encoding="utf8", newline="") as f:
        w = csv.DictWriter(
            f,
            fieldnames=columns or list(records[0]),
            extrasaction="ignore",
            lineterminator="\n",
        )
        w.writeheader()
        w.writerows(records)


cur = read(a / "signals.json")
old = {r["id"]: r for r in rows("current")}
history = read(root / "audit/v14/historical-input.json")
# An archived name alone is unsafe (two Edersons), and DOB alone also collides.
archived = {(r["name"], r["dob"]): r["id"] for r in rows("alltime")}
catalog = read(root / "data/portrait-routes.json")["keys"]["auction"]
local = read(root / "data/auctionPhotos.json")
for entry in cur.values():
    if entry["reason"] == "incumbent" or entry["portrait"]:
        continue
    key = archived.get((entry["name"], entry["dob"]))
    if key in catalog or local.get(key, {}).get("url", "").startswith("/portraits/"):
        entry["portrait"] = "archive:" + key
assert len(old) == 269 and old.keys() <= cur.keys()
for k in ["ea", "tm", "name"]:
    assert len({p[k] for p in cur.values()}) == len(cur)
assert (
    cur["nicolas-paz"]["tm"] == "948294" and cur["nicolas-paz"]["dob"] == "2004-09-08"
)
for i, p in cur.items():
    assert p["pos"] in HIST and set(p["secondary"]) <= HIST.keys() - {p["pos"]}
    assert p["nation"] and p["club"] and p["check"] and 50 < p["benchmark"] < 100
    if i in old:
        assert p["tm"] == old[i]["tm"] and p["dob"] == old[i]["dob"]
    else:
        assert i == "tm-" + p["tm"]
performance(cur.values())


def rho(pairs):
    if len(pairs) < 3:
        return None

    def ranks(vals):
        c = collections.Counter(vals)
        idx = {}
        j = 0
        for k in sorted(c):
            idx[k] = j + c[k] / 2
            j += c[k]
        return [idx[x] for x in vals]

    a, b = map(ranks, zip(*pairs))
    return (
        round(st.correlation(a, b), 3) if len(set(a)) > 1 and len(set(b)) > 1 else None
    )


def dev(i):
    return int(hashlib.sha256(i.encode()).hexdigest(), 16) % 3 != 0


def evaluate(ids, fn):
    matched = [i for i in ids if i in old]
    pairs = [(fn(i), float(old[i]["holdout"])) for i in matched if old[i]["holdout"]]
    use = [
        (
            fn(i),
            int(old[i]["recentMinutes"])
            / (1440 if old[i]["source"] == "FPL16" else 540),
        )
        for i in matched
    ]
    return dict(
        n=len(use),
        minutes=rho(use),
        grade=rho(pairs),
        gradeN=len(pairs),
        errorToIndex=round(
            st.mean(abs(fn(i) - cur[i]["benchmark"]) for i in matched), 2
        ),
    )


models = {
    "v3": lambda i: int(old[i]["new"]),
    "FC27 role index": lambda i: cur[i]["benchmark"],
}
for w in [0.2, 0.35, 0.5, 0.7]:
    models[f"events {w}"] = lambda i, w=w: estimate(cur[i], w)


def compare(ids):
    return {k: evaluate(ids, f) for k, f in models.items()}


calibration = compare([i for i in old if dev(i)])
# Match grades share events with the model. Balance them with subsequent usage.
winner = max(
    list(models)[2:], key=lambda x: calibration[x]["minutes"] + calibration[x]["grade"]
)
calc = models[winner]
print(calibration, winner)
validation = compare([i for i in old if not dev(i)])
print(validation)
nominees = set(
    "jude-bellingham pau-cubarsi marc-cucurella ousmane-dembele luis-diaz bruno-fernandes gabriel-magalhaes erling-haaland achraf-hakimi harry-kane khvicha-kvaratskhelia lamine-yamal tm-200512 marquinhos lautaro-martinez kylian-mbappe nuno-mendes tm-28003 joao-neves michael-olise willian-pacho tm-416090 declan-rice rodri fabian-ruiz william-saliba ferran-torres dayot-upamecano vinicius-junior vitinha".split()
)
assert len(nominees) == 30 and nominees <= cur.keys()
reg = {"Current": {}, "All-Time": {}}
C = []
H = []
for i, p in cur.items():
    r = old.get(i, {})
    b = int(r["new"]) if r else None
    x = round(calc(i))
    conf = p["confidence"]
    reg["Current"][i] = [x, conf, tier(x), p["pos"], p["secondary"]]
    dob = datetime.date.fromisoformat(p["dob"])
    age = 2026 - dob.year - int((dob.month, dob.day) > (12, 28))
    C.append(
        dict(
            era="Current",
            id=i,
            name=p["name"],
            dob=p["dob"],
            age=age,
            nation=p["nation"],
            club=p["club"],
            league=p["league"],
            position=p["pos"],
            secondary="|".join(p["secondary"]),
            old=b,
            benchmark=p["benchmark"],
            new=x,
            change=x - b if r else None,
            tier=tier(x),
            confidence=conf,
            source=p["check"],
            tm=p["tm"],
            ea=p["ea"],
            cross=p["cross"],
            eaRole=p["roleCheck"],
            starts=json.dumps(p["starts"]),
            events=p["detail"],
            eventMass=p["mass"],
            europe=p["europe"],
            performance=p["event"] if p["mass"] else None,
            worldCupSample=p["international"],
            admission=p["reason"],
            portrait=p["portrait"] or ("legacy" if r else "initials"),
            diagnostic="role split" if p["pos"] != p["roleCheck"] else "aligned",
            explanation=f"Index {p['benchmark']} with {float(winner.split()[1])*min(1,p['mass']/.7):.1%} performance weight. "
            + (
                "Sparse league sample."
                if conf == "limited"
                else (
                    "Performance pulls up."
                    if p["event"] > p["benchmark"]
                    else "Performance pulls down."
                )
            ),
        )
    )
    if not r:
        reg["Current"][i].append(
            [p["name"], p["nation"], p["club"], p["league"], p["portrait"]]
        )
for r in rows("alltime"):
    i = r["id"]
    p = history[r["name"]]
    b = int(r["new"])
    assert p["dob"] == r["dob"]
    x, conf, info = peak(p, r["position"], r["peak"])
    reg["All-Time"][i] = [
        x,
        conf,
        tier(x),
        r["position"],
        r["secondary"].split("|") if r["secondary"] else [],
    ]
    H.append(
        dict(
            era="All-Time",
            id=i,
            name=r["name"],
            dob=r["dob"],
            nation=r["nation"],
            club=r["club"],
            position=r["position"],
            secondary=r["secondary"],
            old=b,
            new=x,
            change=x - b,
            tier=tier(x),
            confidence=conf,
            source=r["reference"],
            peak=r["peak"],
            sample=r["sample"],
            goals=r["goals"],
            evidence=r["recognition"],
            explanation=json.dumps(info),
        )
    )
assert len(H) == len(reg["All-Time"]) == 209
allrows = C + H
for rows4 in [C, H]:
    print(
        len(rows4),
        collections.Counter(r["confidence"] for r in rows4),
        collections.Counter(r["tier"] for r in rows4),
    )
    print([(r["name"], r["new"]) for r in sorted(rows4, key=lambda x: -x["new"])[:14]])
print(
    [
        (i, old[i]["new"], round(calc(i)))
        for i in "minjae-kim jordan-pickford david-raya joao-neves james-garner achraf-hakimi pau-cubarsi gabriel-magalhaes william-saliba desire-doue mason-greenwood".split()
    ]
)
dump(root / "data/auctionRatingsV4.json", reg)
write("current-ratings-full", C)
write("alltime-ratings-full", H)
write("current-player-additions", [x for x in C if x["old"] == None])
write("alltime-player-additions", [], list(H[0]))
write("expanded-ratings-full", allrows, list(dict.fromkeys([*C[0], *H[0]])))
write(
    "ratings-comparison",
    allrows,
    "era id name position old benchmark new change confidence tier".split(),
)
