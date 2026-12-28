"""Run with Python 3.10+ from any directory. No network or third party libraries."""

import csv, json, io, sys, hashlib, statistics as st
from pathlib import Path
from positions import ROLES, assign, counts
from collections import Counter
from model import (
    WEIGHTS,
    RECENT,
    HIST,
    FAMILY,
    weights,
    component,
    season,
    form,
    contemporary,
    historical,
    clip,
)

root = Path(__file__).resolve().parents[2]
audit = root / "audit/v14"


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def build():
    manifest = read(audit / "source-lock.json")
    for path, digest in manifest.items():
        if hashlib.sha256((root / path).read_bytes()).hexdigest() != digest:
            raise ValueError(f"Unreviewed source change: {path}")
    roster = list(
        csv.DictReader((root / "audit/v13/register.csv").open(encoding="utf8"))
    )
    current = read(audit / "current-input.json")
    history = read(audit / "historical-input.json")
    mentions = read(audit / "role-mentions.json")
    assert set(mentions) == set(history)
    raw = read(root / "data/auctionSeason.json")
    recent = {r["name"]: r for r in raw}
    profiles = current["profiles"]
    assert len(recent) == len(profiles) == len(raw) == 269 and len(history) == 209
    assert set(profiles) == set(recent)
    for era, db, idfields in [
        ("Current", profiles, ["tm", "sofa"]),
        ("All-Time", history, ["wcId", "revision"]),
    ]:
        people = [r for r in roster if r["era"] == era]
        assert len(people) == len(db) == len(set(r["id"] for r in people))
        assert set(r["name"] for r in people) == set(db)
        for key in idfields:
            ids = [x[key] for x in db.values() if x[key] is not None]
            assert len(ids) == len(set(ids))
    lineups = read(audit / "lineups.json")
    assert set(lineups) == set(profiles)
    roles = {
        r["name"]: assign(
            r["position"],
            r["secondary"],
            profiles[r["name"]]["role"],
            lineups[r["name"]],
        )
        for r in roster
        if r["era"] == "Current"
    }
    pos = {n: pair[0] for n, pair in roles.items()}
    years = {
        n: {
            k: dict(zip(current["fields"], v, strict=True))
            for k, v in p["years"].items()
        }
        for n, p in profiles.items()
    }
    terms = {}
    for n, r in recent.items():
        assert r["pos"] in HIST and 0 <= r["minutes"] <= (
            1440 if r["source"] == "FPL16" else 540
        )
        for y, d in years[n].items():
            assert 0 < d["min"] <= 3600 and abs(d["min"] - d["tmCheck"][0]) <= 150
            terms[n, y] = season(d)
        terms[n, "form"] = form(r)
    results = []
    for r in roster:
        n = r["name"]
        slot, secondary = (
            roles[n] if r["era"] == "Current" else (r["position"], r["secondary"])
        )
        role = FAMILY.get(slot, slot)
        flags = []
        x = dict(
            era=r["era"],
            id=r["id"],
            name=n,
            position=slot,
            secondary=secondary,
            oldPosition=r["position"],
            club=r["club"],
            nation=r["nation"],
        )
        if slot != r["position"]:
            flags.append("role changed from " + r["position"])
        if secondary != r["secondary"]:
            flags.append("secondary changed from " + (r["secondary"] or "none"))
        if r["era"] == "All-Time" and secondary:
            flags.append("secondary fit editorial")
        if r["era"] == "Current":
            d = profiles[n]
            f = recent[n]
            assert (
                r["club"] == f["club"]
                and r["nation"] == f["nation"]
                and str(f.get("url") or f["external"]) == r["reference"]
            )
            assert f["pos"] == r["position"]
            starts = counts(lineups[n])
            x["startsByRole"] = dict(starts)
            if ROLES[d["role"]] != slot:
                flags.append("TM role " + d["role"])
            if starts[slot] < sum(starts.values()) * 0.15:
                flags.append("low primary starts or wing-back")
            if d["sofa"] is None:
                flags.append("sparse league fields")
            if len(years[n]) < 2:
                flags.append("one league season")
            if f["minutes"] < 270:
                flags.append("short recent window")
            if f["source"] == "UCL":
                flags.append("European sample only for form")
            parts = []
            scores = {}
            sample = 0
            for y, factor in [("2425", 0.32), ("2526", 0.48), ("form", 0.20)]:
                live = y == "form"
                if not live and y not in years[n]:
                    continue
                v = f if live else years[n][y]
                minutes = v["minutes" if live else "min"]
                if not live:
                    sample += minutes
                    if v["possession"] is None:
                        flags.append(y + " possession omitted")
                    if (
                        abs(v["min"] - v["tmCheck"][0]) > 45
                        or v["goals"] != v["tmCheck"][1]
                    ):
                        flags.append(y + " minutes/goals conflict")
                peers = [
                    terms[m, y]
                    for m in profiles
                    if FAMILY.get(pos[m], pos[m]) == role
                    and (m, y) in terms
                    and (
                        (
                            recent[m]["source"] == f["source"]
                            and recent[m]["minutes"] >= 180
                        )
                        if live
                        else years[m][y]["min"] >= 720
                    )
                ]
                spec = weights((RECENT if live else WEIGHTS)[role])
                value, cov, pcts = component(terms[n, y], peers, spec)
                weight = (
                    factor
                    * cov
                    * clip(
                        minutes
                        / ((1080 if f["source"] == "FPL16" else 720) if live else 2100)
                    )
                )
                if value is None:
                    flags.append(y + " insufficient terms")
                parts.append((weight, value))
                scores[y] = dict(
                    min=minutes,
                    w=round(weight, 5),
                    score=round(value, 5) if value is not None else None,
                    terms=pcts,
                )
            rating, ev = contemporary(parts)
            if not ev:
                raise ValueError(n)
            source = (
                (
                    "https://fantasy.premierleague.com/api/bootstrap-static/#"
                    + str(f["external"])
                )
                if f["source"] == "FPL16"
                else f["url"]
            )
            x.update(
                competition=f["league"],
                source=f["source"],
                reference=source,
                tm=d["tm"],
                sofa=d["sofa"],
                dob=d["dob"],
                roleEvidence=d["role"],
                sample=sample,
                recentMinutes=f["minutes"],
                holdout=years[n].get("2526", {}).get("holdout"),
            )
            detail = "; ".join(
                y
                + " "
                + (
                    str(round(v["score"] * 100, 1)) + " pct"
                    if v["score"] is not None
                    else "omitted"
                )
                + " at "
                + str(v["w"])
                for y, v in scores.items()
            )
        else:
            x["roleMentions"] = mentions[n]
            if slot not in mentions[n]:
                flags.append("precise role unconfirmed")
            if secondary and set(secondary.split("|")) - set(mentions[n]):
                flags.append("secondary text gap")
            d = history[n]
            a, b = map(int, r["reference"].split("-"))
            b = a + (b - a) % 100
            assert (
                16 <= a - int(d["dob"][:4]) <= 39
                and b - a <= 9
                and d["revision"]
                and d["role"]
            )
            assert d["clubSpell"] or d["league"]
            assert len({row[1] for row in d["league"]}) == len(d["league"])
            assert all(
                0 <= int(row[4]) <= 2 * int(row[3]) and 0 <= int(row[3]) <= 52
                for row in d["league"]
            )
            assert all(
                a <= year <= b
                for vals in d["honours"].values()
                for label, ys in vals
                for year in ys
            )
            rating, ev, scores = historical(d, slot, a, b)
            apps = sum(int(z[3]) for z in d["league"]) if d["league"] else None
            goals = sum(int(z[4]) for z in d["league"]) if apps else None
            if not apps:
                flags.append("spell proxy only")
            if not d["wcId"]:
                flags.append("no World Cup match through 2022")
            if not d["honours"]:
                flags.append("no matched honour categories")
            if apps and apps < 35:
                flags.append("small league window")
            if not apps or not d["honours"]:
                ev = min(ev, 0.39)
            proof = "; ".join(
                kind
                + " "
                + ", ".join(z[0] + " " + ",".join(map(str, z[1])) for z in items)
                for kind, items in d["honours"].items()
            )
            x.update(
                peak=r["reference"],
                source="biography + tournament archive",
                reference="https://en.wikipedia.org/w/index.php?oldid="
                + str(d["revision"]),
                wcId=d["wcId"],
                dob=d["dob"],
                roleEvidence=d["role"],
                sample=apps,
                goals=goals,
                wcStarts=d["starts"],
                recognition=proof,
                nomination=d["nomination"],
            )
            detail = (
                (
                    str(apps) + " apps / " + str(goals) + " goals"
                    if apps
                    else d["clubSpell"]
                )
                + "; "
                + ", ".join(
                    k + " " + str(round(v, 2))
                    for k, v in scores.items()
                    if v is not None
                )
            )
        old = int(r["old"])
        if abs(rating - old) >= 5:
            flags.append("material change")
        if rating >= 93 or rating <= 73:
            flags.append("tail")
        confidence = (
            "limited"
            if ev < 0.4
            else "medium" if ev < 0.72 or r["era"] == "All-Time" else "high"
        )
        x.update(
            old=old,
            new=rating,
            change=rating - old,
            confidence=confidence,
            uncertainty=round(1 - ev, 4),
            components=scores,
            explanation=detail,
            flags="; ".join(flags),
        )
        results.append(x)
    return results


def tier(r, peers):
    q = sum((x["new"] < r["new"]) + 0.5 * (x["new"] == r["new"]) for x in peers) / len(
        peers
    )
    return (
        "Generational"
        if q >= 0.9 and r["new"] >= 90
        else (
            "Elite"
            if q >= 0.76
            else (
                "World-class"
                if q >= 0.58
                else "Strong" if q >= 0.35 else "Rotation" if q >= 0.18 else "Fallback"
            )
        )
    )


def artifact(results):
    payload = {}
    for era in ["Current", "All-Time"]:
        roster = {}
        for pos in HIST:
            group = [r for r in results if r["era"] == era and r["position"] == pos]
            for x in group:
                x["tier"] = tier(x, group)
                roster[x["id"]] = [
                    x["new"],
                    x["confidence"],
                    x["tier"],
                    x["position"],
                    x["secondary"].split("|") if x["secondary"] else [],
                ]
        payload[era] = roster
    return json.dumps(payload, ensure_ascii=False, indent=1) + "\n"


def stats(values):
    if not values:
        return "unavailable"
    return f"{min(values):g} / {st.median(values):g} / {max(values):g}"


def csv_report(rows):
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=list(rows[0]), lineterminator="\n")
    w.writeheader()
    for r in rows:
        w.writerow(
            {
                k: (
                    json.dumps(v, ensure_ascii=False, separators=(",", ":"))
                    if isinstance(v, dict)
                    else v
                )
                for k, v in r.items()
            }
        )
    return buf.getvalue()


def render():
    results = build()
    outputs = {root / "data/auctionRatingsV3.json": artifact(results)}
    report = [
        "# Positional review",
        "",
        "Ranks use equal standing for ties. Sample and rating summaries show minimum / median / maximum. Current samples are two-season minutes. Historical samples are peak league appearances, omitting missing counts. Each row links to its evidence via the matching ID in the full CSV. Confidence measures coverage.",
        "",
        "Current comparisons use held-out 2025/26 provider grades for players with at least 900 combined minutes. Historical comparisons use positive recorded World Cup appearances with start counts, a selective proxy. Pearson r describes association only. The comparator data share some source events.",
        "",
    ]
    anomalies = [
        "# Review queue",
        "",
        "All changes of five or more, ratings at or below 73 or at or above 93, sparse inputs, tactical disagreements and limited coverage are shown below. Negative changes are drops from the frozen registry. The full CSV also includes unchanged results.",
        "",
        "Two league comparisons exceeded 45 minutes difference or disagreed on goals. Nuno Mendes in 2024/25 has 1 goal in 1,683 minutes versus 2 in 1,676. Federico Chiesa in 2025/26 has 400 minutes versus 318. The event series stays intact to keep rates on consistent denominators. Their true values remain unsettled.",
        "",
        "DOB and club disambiguation replaced a namesake match for Nico Paz. The 2020 shortlisted Spanish midfielder Luis Suárez is excluded from the Uruguayan striker’s record. Left/right midfield starts can represent wing-backs. Biography mentions can describe teammates. Secondary roles remain editorial when explicit peak deployment cannot be established. The methodology describes the common sample and selection biases.",
        "",
    ]
    validation = {
        "version": 3,
        "inputs": read(audit / "source-lock.json"),
        "groups": {},
        "profiles": {},
        "era": {},
    }
    for era, slug in [("Current", "current"), ("All-Time", "alltime")]:
        subset = [x for x in results if x["era"] == era]
        validation["era"][era] = dict(
            count=len(subset),
            changed=sum(r["change"] != 0 for r in subset),
            material=sum(abs(r["change"]) >= 5 for r in subset),
            confidence=dict(Counter(x["confidence"] for x in subset)),
            moved=sum(r["position"] != r["oldPosition"] for r in subset),
        )
        outputs[audit / f"ratings-{slug}-full.csv"] = csv_report(subset)
        anomalies += [
            "## " + era,
            "",
            "|Player|Role|Old → new|Review|",
            "|---|---|---|---|",
        ]
        for x in sorted(subset, key=lambda x: -abs(x["change"])):
            checks = x["flags"]
            if x["confidence"] == "limited":
                checks += "; limited evidence"
            if checks:
                anomalies.append(
                    f"|{x['name']}|{x['position']}|{x['old']} → {x['new']}|{checks.replace('|','/').strip('; ')}|"
                )
        anomalies.append("")
        for slot in HIST:
            group = sorted(
                [x for x in subset if x["position"] == slot],
                key=lambda x: (-x["new"], x["id"]),
            )
            assert len(group) >= (28 if slot == "CB" else 14)
            values = [r["new"] for r in group]
            samples = [r["sample"] for r in group if r["sample"] is not None]
            key = era + "/" + slot
            if era == "Current":
                control = "holdout"
                comp = [x for x in group if x[control] != None and x["sample"] >= 900]
                coverage = dict(Counter(r["source"] for r in group))
            else:
                control = "wcStarts"
                comp = [x for x in group if x[control] != None]
                coverage = {
                    "peak league": len(samples),
                    "spell proxy": len(group) - len(samples),
                    "World Cup ID": sum(bool(x["wcId"]) for x in group),
                }

            def correlation(k):
                if (
                    len(comp) >= 4
                    and len(set(x[control] for x in comp)) > 1
                    and len(set(x[k] for x in comp)) > 1
                ):
                    return round(
                        st.correlation(
                            [x[k] for x in comp], [x[control] for x in comp]
                        ),
                        3,
                    )

            check = dict(
                size=len(group),
                coverage=coverage,
                confidence=dict(Counter(r["confidence"] for r in group)),
                sample=stats(samples),
                ratings=stats(values),
                mean=round(st.mean(values), 2),
                sd=round(st.pstdev(values), 2),
                counts=dict(Counter(values)),
                compared=len(comp),
                oldR=correlation("old"),
                newR=correlation("new"),
            )
            validation["groups"][key] = check
            report += [
                "## " + key,
                "",
                f"Ratings {stats(values)}, mean {check['mean']}, SD {check['sd']}. Sample {stats(samples)}. Sources {coverage}. Confidence {check['confidence']}. Comparator n={len(comp)}, r {check['oldR']} → {check['newR']}.",
                "",
            ]
            if (
                check["newR"] == None
                or check["newR"] < 0.3
                or (check["oldR"] is not None and check["newR"] < check["oldR"])
            ):
                anomalies += [
                    f"- {key} comparator warrants review (n={len(comp)}, r {check['oldR']} → {check['newR']})."
                ]
            for label, r in zip(
                ["Top", "Middle", "Bottom"],
                [group[0], group[len(group) // 2], group[-1]],
            ):
                report.append(
                    f"- **{label}** {r['name']} ({r['new']}) — {r['explanation']}."
                )
            report += [
                "",
                "|Rank|Player|Old|New|Tier|Confidence|Sample|",
                "|---|---|---|---|---|---|---|",
            ]
            for r in group:
                assert (
                    r["explanation"]
                    and r["components"]
                    and r["reference"]
                    and 0 <= r["uncertainty"] <= 1
                )
                report.append(
                    f"|{values.index(r['new'])+1}|{r['name']}|{r['old']}|{r['new']}|{r['tier']}|{r['confidence']}|{r['sample'] or '—'}|"
                )
                validation["profiles"][era + "/" + r["id"]] = {
                    k: r[k]
                    for k in [
                        "new",
                        "change",
                        "position",
                        "tier",
                        "confidence",
                        "uncertainty",
                        "flags",
                    ]
                }
            report.append("")
        anomalies.append("")
    assert len(validation["profiles"]) == 478 and len(validation["groups"]) == 20
    outputs[audit / "ratings-validation.json"] = (
        json.dumps(validation, ensure_ascii=False, indent=1) + "\n"
    )
    outputs[audit / "ratings-position-review.md"] = "\n".join(report).rstrip() + "\n"
    outputs[audit / "ratings-anomalies.md"] = "\n".join(anomalies).rstrip() + "\n"
    return outputs


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Validation requires Python assertions")
    for path, content in render().items():
        if "--write" in sys.argv:
            path.write_bytes(content.encode("utf8"))
        elif path.read_bytes() != content.encode("utf8"):
            raise ValueError(f"Stale file {path}")
    print("478 profiles, 20 groups, rating artifact and audit verified")
