from collections import Counter

ROLES = {
    "Goalkeeper": "GK",
    "Right-Back": "RB",
    "Centre-Back": "CB",
    "Left-Back": "LB",
    "Defensive Midfield": "DM",
    "Central Midfield": "CM",
    "Attacking Midfield": "AM",
    "Right Winger": "RW",
    "Left Winger": "LW",
    "Centre-Forward": "ST",
    "Second Striker": "ST",
    "Right Midfield": "RW",
    "Left Midfield": "LW",
}


def counts(raw):
    result = Counter()
    for label, n in raw.items():
        result[ROLES.get(label, label)] += n
    return result


def assign(slot, secondary, source, raw):
    starts = counts(raw)
    best, n = starts.most_common(1)[0]
    primary = (
        best
        if n >= 15 and 2 * n > sum(starts.values()) and ROLES[source] == best
        else slot
    )
    alternatives = [
        x
        for x in [slot, *secondary.split("|")]
        if x and x != primary and starts[x] >= 2
    ]
    return primary, "|".join(alternatives)
