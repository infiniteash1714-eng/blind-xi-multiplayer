"""Optional rebuild from local research exports. No web requests or raw attribute publication."""

from pathlib import Path
import sys, csv, json, re, hashlib, collections, statistics as st, io, zipfile
from unidecode import unidecode

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "scripts/ratings"))
from positions import ROLES
from model import season, component, weights, FAMILY

data = Path(sys.argv[1])
path = root / "audit/phase4"
read = lambda p: json.loads(p.read_text())


def rows(p):
    return list(csv.DictReader(p.open(encoding="utf-8-sig")))


def k(s):
    return re.sub("[^a-z0-9]", "", unidecode(s).lower())


def index(seq, key):
    d = collections.defaultdict(list)
    for x in seq:
        d[key(x)].append(x)
    return d


old = {r["tm"]: r for r in rows(root / "audit/v14/ratings-current-full.csv")}
ea = [r for r in rows(data / "ea4") if r["gender"] == "Men's Football"]
assert all((r["snapshot_date"], r["edition"]) == ("2026-09-12", "fc27") for r in ea)
cross = {
    r["base_id"]: r for r in rows(data / "fifplay") if r["stats_id"] == r["base_id"]
}
tm = {x["player_id"]: x for x in rows(data / "tmplayers.csv")}
td = index(tm.values(), lambda r: r["date_of_birth"][:10])
clubs, trans = read(data / "clubs4")
agg = read(data / "agg4")


def name(r):
    return (r["common_name"] or r["first_name"] + " " + r["last_name"]).strip()


def matches(r, t):
    return (
        any(
            len(w) >= 4 and w in k(t["name"])
            for w in [k(r["last_name"]), k(r["common_name"])]
        )
        or k(t["name"]) in k(name(r))
        or k(t["name"]) in k(r["first_name"] + r["last_name"])
    )


M = {}
for r in ea:
    ts = td[r["birthdate"]]
    hit = [
        t
        for t in ts
        if k(t["name"]) in (k(name(r)), k(r["first_name"] + r["last_name"]))
    ] or [t for t in ts if matches(r, t)]
    if r["player_id"] == "238794":
        hit = [t for t in ts if k(t["name"]) == "viniciusjunior"]
    if r["player_id"] == "270608":
        hit = [t for t in ts if t["player_id"] == "717411"]
    if len(hit) == 1:
        i = hit[0]["player_id"]
        if i in M:
            # Shared birth date and family name, e.g. twins. Require a unique full match.
            choices = [a for a in (r, M[i]) if k(name(a)) == k(tm[i]["name"])]
            if len(choices) != 1:
                del M[i]
                continue
            r = choices[0]
        M[i] = r
print("missing", set(old) - set(M))
folder = data / "top5-football-dataset/data/clean"
sofa = rows(folder / "sofascore_player_seasons.csv")
byname = index(sofa, lambda x: k(x["player"]))
major = dict(ENG="GB1", ITA="IT1", GER="L1", FRA="FR1", ESP="ES1")
leagues = set("GB1 IT1 L1 FR1 ES1 TR1 PO1 BE1 NL1 SC1 GR1 DK1 RU1 UKR1".split())


def mins(i, year, cs):
    return sum(v[0] for c, v in agg.get(i, {}).get(year, {}).items() if c in cs)


def evidence(i):
    l = mins(i, "25", leagues)
    u = mins(i, "25", {"CL", "EL"})
    w = mins(i, "25", {"FIWC"}) + mins(i, "26", {"FIWC"})
    return l, u, w


def test(i, r):
    l, u, w = evidence(i)
    ov = int(r["overall_rating"])
    young = r["birthdate"] >= "2004-01-01"
    star = any(
        x["season"] == "2526"
        and int(x["minutesPlayed"]) >= 1800
        and float(x["rating"] or 0) >= 7.2
        for x in byname[k(tm[i]["name"])]
    )
    if ov >= 82 and (l >= 540 or u >= 270 or w >= 120):
        return "established"
    if ov >= 80 and (u >= 450 or w >= 240):
        return "European or international regular"
    if ov >= 78 and young and l >= 1350:
        return "young starter"
    if ov >= 78 and star and l >= 1650:
        return "league standout"


f = read(data / "fpl")
fpl = index(f["elements"], lambda x: x["birth_date"])
teams = {p["id"]: p["name"] for p in f["teams"]}


def checkclub(i, r):
    t = tm[i]
    cs = [clubs.get(t["current_club_id"], ""), t["current_club_name"]] + trans.get(
        i, []
    )[:1]
    c = r["club"]
    for p in fpl[r["birthdate"]] if r["league"] == "Premier League" else []:
        if matches(r, {"name": p["first_name"] + " " + p["second_name"]}) or k(
            p["web_name"]
        ) in (k(t["name"]), k(r["last_name"])):
            return teams[p["team"]], "FPL " + str(p["id"])
    if any((len(k(x)) >= 4 and k(x) in k(c)) or (k(c) and k(c) in k(x)) for x in cs):
        return c, "TM"
    return "", ",".join(cs)


aliases = {
    "Inter Miami CF": "Inter Miami",
    "Milano FC": "AC Milan",
    "Bergamo Calcio": "Atalanta",
    "FC Bayern München": "Bayern Munich",
    "Lombardia FC": "Inter",
    "Latium": "Lazio",
    "AS Roma": "Roma",
    "Paris SG": "Paris Saint-Germain",
    "Athletic Club": "Athletic Bilbao",
    "TSG Hoffenheim": "Hoffenheim",
    "OM": "Marseille",
    "Olympiacos FC": "Olympiakos",
    "M'gladbach": "Mönchengladbach",
    "R. Oviedo": "Real Oviedo",
    "Toulouse FC": "Toulouse",
}
manual = {
    "148455": "https://www.uefa.com/uefaconferenceleague/clubs/players/250052469--mohamed-salah/",
    "241641": "https://www.realmadrid.com/en-US/football/first-team/players/bernardo-silva",
    "16306": "https://www.intermiamicf.com/news/inter-miami-cf-signs-five-time-uefa-champions-league-winning-midfielder-casemiro",
    "38253": "https://www.chicagofirefc.com/players/robert-lewandowski/",
    "461496": "https://www.uefa.com/uefachampionsleague/clubs/players/250101557--morten-hjulmand/",
    "186590": "https://www.inter.it/en/teams/first-team/player/john-stones",
}
from positions import counts

starts = read(data / "lineups4")
from model import clip

# Position-specific trait groups, calibrated within the same base position.
spec = {
    "GK": "goalkeeping_diving goalkeeping_positioning goalkeeping_handling goalkeeping_reflexes goalkeeping_kicking",
    "CB": "defending_awareness defending_standing_tackle mentality_interceptions attacking_heading_accuracy power_strength skill_long_passing",
    "RB": "defending_awareness defending_standing_tackle attacking_crossing movement_sprint_speed power_stamina skill_ball_control",
    "DM": "mentality_interceptions defending_awareness attacking_short_passing skill_long_passing mentality_composure power_stamina",
    "CM": "attacking_short_passing skill_long_passing mentality_vision skill_ball_control mentality_composure power_stamina",
    "AM": "mentality_vision skill_ball_control skill_dribbling attacking_short_passing mentality_positioning attacking_finishing",
    "RW": "skill_dribbling movement_acceleration attacking_crossing attacking_finishing mentality_positioning skill_ball_control",
    "ST": "attacking_finishing mentality_positioning attacking_heading_accuracy power_shot_power skill_ball_control mentality_composure",
}


def slot(x):
    return dict(CDM="DM", CAM="AM", LM="LW", RM="RW").get(x, x)


def skill(r):
    a = [
        r[x] for x in spec[FAMILY.get(slot(r["position"]), slot(r["position"]))].split()
    ]
    if all(a):
        return st.mean(map(int, a))


def ovr(r):
    return int(r["overall_rating"])


def calibrate(rows):
    x = [skill(r) for r in rows]
    y = [ovr(r) for r in rows]
    return st.linear_regression(x, y)


fits = {
    p: calibrate(a)
    for p, a in index(
        [r for r in ea if skill(r) and ovr(r) >= 70], lambda x: slot(x["position"])
    ).items()
}


def anchor(r):
    a, b = fits[slot(r["position"])]
    return round(
        82 + 1.14 * (ovr(r) - 82) + 0.30 * clip(a * skill(r) + b - ovr(r), -4, 4), 2
    )


team = {(r["season"], k(r["team"])): r for r in rows(folder / "teams/standard.csv")}


def terms(x):
    y = x["season"]
    c = {
        "Internazionale": "Inter",
        "AC Milan": "Milan",
        "SSC Napoli": "Napoli",
        "Bayern München": "Bayern Munich",
        "Paris Saint-Germain": "PSG",
        "Manchester United": "Manchester Utd",
        "Leverkusen": "Leverkusen",
        "Borussia Dortmund": "Dortmund",
        "Bayer 04 Leverkusen": "Leverkusen",
        "AS Roma": "Roma",
        "VfB Stuttgart": "Stuttgart",
        "Olympique de Marseille": "Marseille",
        "Tottenham Hotspur": "Tottenham",
        "Liverpool FC": "Liverpool",
        "Newcastle United": "Newcastle",
        "West Ham United": "West Ham",
        "Nottingham Forest": "Nottingham",
        "Brighton & Hove Albion": "Brighton",
        "RB Leipzig": "RB Leipzig",
        "Wolverhampton": "Wolves",
        "Athletic Club": "Athletic Club",
        "TSG Hoffenheim": "Hoffenheim",
        "Eintracht Frankfurt": "Frankfurt",
    }.get(x["team"], x["team"])
    f = {a: float(b) if b else None for a, b in x.items() if a in fields[6:]}
    f["min"] = int(x["minutesPlayed"])
    p = team.get((y, k(c)), {}).get("poss")
    f["possession"] = float(p) if p else None
    return {
        k: round(v, 6)
        for k, v in season(f).items()
        if v is not None and k not in ("shield", "finish", "load", "cross", "pass")
    }


fields = read(root / "audit/v14/current-input.json")["fields"]
byS = index(sofa, lambda r: r["player_id"])
base = {r["name"]: r for r in old.values()}
photos = read(root / "data/portrait-routes.json")["keys"]
grid = index(read(root / "data/tictactoe.json")["players"], lambda p: (k(p[1]), p[2]))
thumb = read(root / "data/grid-photos/index.json")
media = read(root / "data/player-images.json")


def photo(n, dob):
    g = grid[k(n), dob[:4]]
    if len(g) != 1:
        return None
    j = g[0][0]
    if j in photos["grid"]:
        return "route:" + j
    if (
        j in thumb
        and j in media
        and all(media[j].get(z) for z in ("source", "author", "link", "license"))
    ):
        return "grid:" + j


def events(i, pos):
    t = tm[i]
    candidates = byname[k(t["name"])]
    if i in old:
        candidates = byS[old[i]["sofa"]]
    if len({x["player_id"] for x in candidates}) != 1:
        return []
    result = []
    for x in candidates:
        y = x["season"][:2]
        comp = major[x["league"][:3]]
        n = int(x["minutesPlayed"])
        if (
            n < 360
            or abs(mins(i, y, [comp]) - n) > 150
            or sum(1 for z in candidates if z["season"] == x["season"]) != 1
        ):
            continue
        result.append(
            [
                y,
                x["player_id"],
                comp,
                n,
                terms(x),
                round(float(x["rating"]), 3) if x["rating"] else None,
            ]
        )
    return result


def export():
    out = {}
    ex = []
    ids = set()
    for i, r in M.items():
        t = tm[i]
        n = t["name"]
        prior = old.get(i)
        if not prior and ovr(r) < 78:
            continue
        reason = test(i, r)
        l, u, w = evidence(i)
        club, proof = checkclub(i, r)
        if r["club"] in aliases:
            c = aliases[r["club"]]
            if k(c) in k(proof) or club or (c == "Inter Miami" and "miami" in k(proof)):
                club, proof = c, "TM club alias"
        if i in manual:
            club, proof = aliases.get(r["club"], r["club"]), manual[i]
        if prior:
            assert prior["dob"] == r["birthdate"]
            n = prior["name"]
            club = prior["club"]
            proof = prior["reference"]
        elif not (reason and club and t["country_of_citizenship"]):
            ex.append(
                [
                    i,
                    n,
                    r["league"],
                    ROLES.get(t["sub_position"]),
                    l,
                    u,
                    w,
                    (
                        "below inclusion gates"
                        if not reason
                        else "club or nationality pending • " + r["club"]
                    ),
                ]
            )
            continue
        key = prior["id"] if prior else "tm-" + i
        assert key not in ids
        ids.add(key)
        roles = counts(starts.get(i, {}))
        p = ROLES[t["sub_position"]]
        alt = slot(r["position"])
        pos = prior["position"] if prior else p
        if not prior and roles[alt] >= 15 and roles[alt] > 0.5 * sum(roles.values()):
            pos = alt
        secondary = (
            prior["secondary"].split("|")
            if prior and prior["secondary"]
            else (
                []
                if prior
                else [
                    s
                    for s, v in roles.most_common()
                    if s != pos
                    and s in ROLES.values()
                    and v >= 5
                    and (s == p or s == alt or v >= 15)
                ][:2]
            )
        )
        c = cross.get(r["player_id"])
        seasons = events(i, pos)
        out[key] = dict(
            name=n,
            tm=i,
            ea=r["player_id"],
            dob=r["birthdate"],
            club=club,
            check=proof,
            nation=t["country_of_citizenship"],
            league=prior["competition"] if prior else r["league"],
            pos=pos,
            secondary=secondary,
            starts=roles,
            roleCheck=alt,
            reason="incumbent" if prior else reason,
            benchmark=anchor(r),
            cross=(
                "absent"
                if not c
                else (
                    "agree"
                    if c["rating"] == r["overall_rating"]
                    else "edition disagreement"
                )
            ),
            events=seasons,
            minutes=[
                [mins(i, y, leagues), mins(i, y, ["CL"]), mins(i, y, ["EL"])]
                for y in ["24", "25"]
            ],
            international=w,
            portrait=None if prior else photo(n, r["birthdate"]),
        )
    print(
        len(out),
        collections.Counter(x["reason"] for x in out.values()),
        collections.Counter(x["cross"] for x in out.values()),
    )
    print("club unresolved", [(x[1], x[-1]) for x in ex if "pending" in x[-1]])
    print(
        "nonleague",
        [x["name"] for x in out.values() if not any(sum(a) for a in x["minutes"])],
    )
    print(
        "FPL club comparisons",
        [
            (x["name"], x["club"], M[x["tm"]]["club"])
            for x in out.values()
            if x["check"].startswith("FPL")
        ],
    )
    with (path / "player-exclusions.csv").open("w") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(
            "tm name league position league25 european25 worldCup reason".split()
        )
        writer.writerows(ex)
    (path / "signals.json").write_text(
        json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n"
    )


export()
