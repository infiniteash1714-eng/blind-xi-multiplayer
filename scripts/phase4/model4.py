from pathlib import Path
import sys, statistics as st, math, collections

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ratings"))
from model import component, weights, FAMILY, clip, historical, HIST

roleSpec = {
    "GK": "prevent:4 save:2 long:2",
    "CB": "air:3 ground:3 retain:2 progress:2 discipline:1 stop:1",
    "RB": "ground:2 stop:1 progress:2 xa:2 drive:1 retain:1",
    "DM": "ground:2 defend:1 progress:3 retain:2 long:1 xa:1",
    "CM": "progress:2 xa:2 drive:1 ground:1 retain:3 long:1",
    "AM": "xa:3 drive:2 xg:2 retain:2 progress:1",
    "RW": "nonpen:2 xg:1 xa:2 drive:3 retain:1",
    "ST": "nonpen:3 xg:2 xa:2 air:1 retain:1",
}


def performance(players):
    peers = collections.defaultdict(list)
    for p in players:
        role = FAMILY.get(p["pos"], p["pos"])
        for y, _, c, m, t, _ in p["events"]:
            if m >= 900:
                peers[y, role].append(t)
    for p in players:
        role = FAMILY.get(p["pos"], p["pos"])
        signal = mass = 0
        parts = []
        for y, _, c, m, t, _ in p["events"]:
            q, coverage, details = component(t, peers[y, role], weights(roleSpec[role]))
            if q is None:
                continue
            w = (0.4 if y == "24" else 0.6) * min(m / 2150, 1) * coverage
            mass += w
            signal += w * (q - 0.5)
            parts.append(f"{y} {c} {m}m q={q:.3f} w={w:.3f}")
        # Attenuate competition bonus for sparse windows. No deduction for no UEFA exposure.
        europe = sum(
            w * min(1, (cl + 0.55 * el) / 900)
            for w, (_, cl, el) in zip([0.4, 0.6], p["minutes"])
        )
        reliability = min(1, mass / 0.7)
        value = 80.5 + min(6, max(-6, 27 * signal / max(mass, 0.15))) + 5 * europe
        p.update(
            event=round(value, 3),
            mass=round(mass, 4),
            europe=round(europe, 3),
            detail=" / ".join(parts),
        )
        p["confidence"] = (
            "limited"
            if mass < 0.21
            else (
                "high"
                if mass >= 0.72 and p["cross"] == "agree" and p["pos"] == p["roleCheck"]
                else "medium"
            )
        )


def estimate(p, share):
    # No recognized league sample means no performance vote.
    w = share * min(1, p["mass"] / 0.7)
    return (1 - w) * p["benchmark"] + w * p["event"]


def peak(d, role, period):
    start = int(period[:4])
    end = start + (int(period[-2:]) - start) % 100
    assert 0 <= end - start < 12
    _, _, v = historical(d, role, start, end)  # use only versioned league denominators
    years = lambda key: {
        y for _, yrs in d["honours"].get(key, []) for y in yrs if start <= y <= end
    }
    span = end - start + 1
    # One recognition observation per season prevents many simultaneous lists becoming longevity.
    major = years("major")
    selected = years("selection") | major
    club = years("domestic") | years("continental")
    distinction = min(1, max(0.50 * len(major), 0.35 * len(d["wcAwards"])))
    recognition = min(1, len(selected) / max(1, span * (0.5 if end < 1995 else 0.75)))
    trophies = min(1, len(club) / (0.72 * span))
    panel = d["nomination"] is not None and start <= 2020
    terms = {
        "usage": v["availability"],
        "attack": v["output"],
        "selections": recognition or None,
        "distinction": distinction or None,
        "team": trophies or None,
    }
    # Curated historical cohort reference for missing domains. Absence does not establish failure.
    observed = HIST[role]
    signals = sum(
        w * (x - center)
        for x, w, center in zip(terms.values(), observed, [0.65, 0.5, 0.30, 0.30, 0.45])
        if x is not None
    )
    sample = len(d["league"])
    conf = (
        "limited"
        if not sample or not (major or selected or club)
        else "high" if sample >= 3 and len(major | selected) >= 2 else "medium"
    )
    strength = 0.7 if conf == "limited" else 0.9 if conf == "medium" else 1
    grade = 82 + strength * signals + 3 * panel + min(2, max(0, len(major) - 2))
    return (
        round(clip(grade, 77, 99)),
        conf,
        dict(**terms, panel=panel, leagueRows=sample),
    )


def tier(r):
    return next(
        label
        for lo, label in [
            (94, "Generational"),
            (90, "World-class"),
            (86, "Elite"),
            (82, "Strong"),
            (78, "Rotation"),
            (0, "Fallback"),
        ]
        if r >= lo
    )
