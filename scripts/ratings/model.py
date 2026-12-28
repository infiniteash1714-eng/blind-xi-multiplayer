"""v3 rating functions. No identity, reputation, previous rating or price inputs."""

import re
from math import floor, sqrt

# Role peers are shared on opposite flanks. Values list independent voting terms.
WEIGHTS = {
    "GK": "save:4 prevent:3 long:2 load:2",
    "CB": "air:3 ground:3 retain:1 pass:2 progress:2 defend:2 stop:1 discipline:1 shield:2 finish:1 load:2",
    "RB": "ground:2 stop:2 defend:2 progress:2 xa:2 cross:2 drive:1 retain:1 shield:1 load:2",
    "DM": "ground:2 defend:3 stop:1 pass:2 progress:3 retain:1 long:1 key:2 xa:2 load:2",
    "CM": "progress:3 xa:2 key:2 drive:1 defend:2 pass:1 retain:2 long:1 load:2",
    "AM": "xa:3 key:2 drive:2 xg:2 nonpen:2 ground:1 progress:1 retain:1 load:2",
    "RW": "nonpen:3 xg:2 xa:3 drive:3 key:1 retain:1 load:2",
    "ST": "finish:3 nonpen:2 xg:3 xa:2 key:1 air:1 retain:1 load:2",
}
FAMILY = {"LB": "RB", "LW": "RW"}
RECENT = {
    "GK": "save:3 against:1 accuracy:1",
    "CB": "work:1 recovery:1 tackle:1 accuracy:2",
    "RB": "assist:1 create:2 recovery:1 tackle:1 accuracy:1",
    "DM": "recovery:2 tackle:2 create:1 accuracy:2",
    "CM": "assist:1 create:2 recovery:1 tackle:1 accuracy:1",
    "AM": "goal:2 assist:2 create:2 threat:1 accuracy:1",
    "RW": "goal:2 assist:2 create:2 threat:2 accuracy:1",
    "ST": "goal:3 threat:2 assist:1",
}


def weights(spec):
    return {t.split(":")[0]: int(t.split(":")[1]) for t in spec.split()}


def clip(x, lo=0, hi=1):
    return max(lo, min(hi, x))


def ratio(a, b):
    if a is not None and b is not None and b > 0:
        return a / b


def save(s, c):
    if s is not None and c is not None and s + c >= 15:
        return ratio(s, s + c)


def season(d):
    m = d["min"]
    if m <= 0:
        return {}

    def rate(key, scale=1):
        v = d.get(key)
        return None if v is None else v * 90 / m * scale

    poss = d["possession"]
    # Dampen extreme team context. Missing possession drops these terms.
    defend = attack = None
    if poss is not None:
        assert 15 < poss < 85
        defend = clip(50 / (100 - poss), 0.75, 1.35)
        attack = clip(50 / poss, 0.75, 1.35)
    g, p = d["goals"], d["penaltyGoals"]
    lost = ratio(d["possessionLost"], d["touches"])
    out = dict(
        load=min(1, m / (34 * 90)),
        save=save(d["saves"], d["goalsConceded"]),
        prevent=rate("goalsPrevented"),
        long=d["accurateLongBallsPercentage"],
        air=d["aerialDuelsWonPercentage"],
        ground=d["groundDuelsWonPercentage"],
        retain=None if lost is None else -lost,
        discipline=rate("errorLeadToShot", -1),
        passRate=d["accuratePassesPercentage"],
        nonpen=None if p is None or g is None else (g - p) * 90 / m,
        xg=rate("expectedGoals"),
        xa=rate("expectedAssists"),
        key=rate("keyPasses"),
        cross=rate("accurateCrosses"),
        drive=rate("successfulDribbles"),
    )
    out["pass"] = out.pop("passRate")
    out["shield"] = rate("goalsConceded", -1)
    out["finish"] = rate("goals")
    if attack:
        out["progress"] = rate("accurateFinalThirdPasses", attack)
    if defend:
        out["stop"] = rate("dribbledPast", -defend)
        if d["tackles"] is not None and d["interceptions"] is not None:
            out["defend"] = (d["tackles"] + d["interceptions"]) * 90 / m * defend
    return out


def form(d):
    m = d["minutes"]
    if not m:
        return {}
    out = {"save": save(d.get("saves"), d.get("goals_conceded"))}
    for k, raw in zip(
        "goal assist threat create recovery tackle work against accuracy".split(),
        "goals_scored assists expected_goals expected_assists recoveries tackles clearances_blocks_interceptions goals_conceded accuracy".split(),
    ):
        v = d.get(raw)
        if v is not None:
            out[k] = float(v) * (
                1 if k == "accuracy" else (-90 if k == "against" else 90) / m
            )
    return out


def percentile(v, peers):
    return sum((x < v) + 0.5 * (x == v) for x in peers) / len(peers)


def component(terms, peers, spec):
    measured = {}
    for key in spec:
        value = terms.get(key)
        if value is None:
            continue
        values = [x[key] for x in peers if x.get(key) is not None]
        if len(values) >= 4 and max(values) > min(values):
            measured[key] = round(percentile(value, values), 5)
    total = sum(spec[k] for k in measured)
    if not total:
        return None, 0, {}
    score = sum(spec[k] * v for k, v in measured.items()) / total
    return score, total / sum(spec.values()), measured


def contemporary(parts):
    # Reliability rather than absence of data determines shrinkage.
    evidence = sum(w for w, v in parts if v is not None)
    signal = sum(w * (v - 0.5) for w, v in parts if v is not None)
    return (
        floor(clip(82 + 48 * signal / max(0.80, 0.20 + evidence), 67, 97) + 0.5),
        evidence,
    )


# league participation, goal contribution, recognition, major honours, team success
HIST = {
    "GK": (5, 0, 6, 5, 3),
    "RB": (5, 1, 6, 4, 3),
    "LB": (5, 1, 6, 4, 3),
    "CB": (5, 0, 6, 5, 3),
    "DM": (5, 1, 6, 4, 3),
    "CM": (4, 2, 6, 4, 3),
    "AM": (3, 4, 5, 5, 2),
    "RW": (3, 4, 5, 5, 2),
    "LW": (3, 4, 5, 5, 2),
    "ST": (3, 6, 4, 4, 2),
}


def historical(d, pos, start, end):
    rows = d["league"]
    apps = sum(int(x[3]) for x in rows) if rows else None
    goals = sum(int(x[4]) for x in rows) if rows else None
    # Contextual saturation, not a universal modern 38-game baseline.
    norm = 26 if end < 1970 else 30 if end < 1995 else 34
    play = clip(apps / (norm * len(rows))) if rows else None
    volume = ratio(goals, apps)
    if not rows and d["clubSpell"]:
        m = re.match(r"(\d{4})–(\d{4}).*? (\d+)\+? \((\d+)", d["clubSpell"])
        if m:
            y, z, games, scored = map(int, m.groups())
            play = 0.5 * clip(games / (norm * max(1, z - y))) + 0.35
            volume = ratio(scored, games)
    cap = {
        "ST": 0.85,
        "RW": 0.58,
        "LW": 0.58,
        "AM": 0.55,
        "CM": 0.32,
        "DM": 0.18,
        "RB": 0.12,
        "LB": 0.12,
    }
    scoring = clip(volume / cap[pos]) if volume is not None and pos in cap else None

    def count(k):
        return len(
            {(title, y) for title, years in d["honours"].get(k, []) for y in years}
        )

    if not rows and scoring is not None:
        scoring = 0.5 * scoring + 0.25
    notable = count("selection")
    major = count("major")
    world = len(d["wcAwards"])
    honours = count("continental") + 0.42 * count("domestic")
    # Dated records support positive evidence only. Missing domains return to
    # a conservative base for this curated pool, never negative points.
    span = end - start + 1
    rec = clip(notable / ((2 if end < 1995 else 3) * sqrt(span))) if notable else None
    distinction = clip(0.72 * major + 0.35 * world) if major or world else None
    team = clip(honours / sqrt(span)) if honours else None
    features = dict(
        availability=play,
        output=scoring,
        selection=rec,
        distinction=distinction,
        team=team,
    )
    points = sum(w * v for w, v in zip(HIST[pos], features.values()) if v is not None)
    # Sparse individual/award reporting does not establish poor performance.
    points += sum(w * 0.2 for w, v in zip(HIST[pos], features.values()) if v is None)
    # The 2020 positional shortlist is a retrospective opinion. For later
    # windows use contemporary recognition instead, without a second vote.
    panel = 3 if d["nomination"] is not None and start <= 2020 else 0
    if start > 2020:
        panel = 3 * min(1, (major + notable / 4) / 2)
    features["recognitionPoints"] = panel
    evidence = (
        0.25
        + 0.22 * min(1, (apps or 0) / 50)
        + 0.18 * min(1, (major + notable) / 3)
        + 0.1 * bool(d["wcId"])
        + 0.08 * bool(honours)
    )
    return floor(clip(77 + points + panel, 77, 99) + 0.5), evidence, features
