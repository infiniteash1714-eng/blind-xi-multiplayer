"""Check local photos and build public routing keys. --import-dir accepts reviewed
Commons thumbnails (auction ID.jpg, plus ID.json for new DOB-verified subjects).
Offline validation needs Pillow. No photos are fetched by the service."""

import argparse, io, hashlib, json, csv, collections, unicodedata, re
from pathlib import Path
from PIL import Image, ImageOps

args = argparse.ArgumentParser()
args.add_argument("--import-dir", type=Path)
folder = args.parse_args().import_dir
out = Path("audit/phase3")


def load(file):
    return json.loads(Path(file).read_text())


def digest(b):
    return hashlib.sha256(b).hexdigest()


def dump(p, x):
    Path(p).write_text(
        json.dumps(x, ensure_ascii=False, indent=1) + "\n", encoding="utf8"
    )


def norm(s):
    return re.sub(
        "[^a-z0-9]+",
        "-",
        "".join(
            k
            for k in unicodedata.normalize("NFD", s.lower())
            if not unicodedata.combining(k)
        ),
    )


def media(b):
    im = Image.open(io.BytesIO(b))
    im.load()
    assert im.width > 0 and im.height > 0
    return str(im.width) + "x" + str(im.height)


def table(p):
    return list(csv.DictReader(Path(p).open(encoding="utf8")))


profiles = table("audit/v14/ratings-current-full.csv") + table(
    "audit/v14/ratings-alltime-full.csv"
)
names = {r["id"]: r for r in profiles}
photos = load("data/auctionPhotos.json")
grid = load("data/player-images.json")
idx = load("data/grid-photos/index.json")
players = load("data/tictactoe.json")["players"]
lookup = {p[0]: p for p in players}
assert len({(r["id"], r["dob"]) for r in profiles}) == len(names)
pack = Path("data/portrait-pack.bin")
manifest = Path("data/portrait-pack.json")
if folder:
    chunks = bytearray()
    added = {}
    for file in sorted(folder.glob("*.jpg")):
        i = file.stem
        if i in ["djalma-santos"]:
            continue  # group presentation, poor crop
        r = names[i]
        old = photos.get(i)
        if old:
            assert old["url"].startswith("https://")
            info = {"gridId": old["gridId"]}
        else:
            info = load(file.with_suffix(".json"))
            assert info["dob"] == r["dob"] and info["evidence"] and info["author"]
            assert info["link"].startswith("https://creativecommons.org/") and info[
                "source"
            ].startswith("https://commons.wikimedia.org/wiki/File:")
        im = ImageOps.exif_transpose(Image.open(file)).convert("RGB")
        im.thumbnail((168, 224), Image.Resampling.LANCZOS)
        stream = io.BytesIO()
        im.save(stream, "WEBP", quality=78, method=6)
        b = stream.getvalue()
        added[i] = dict(
            **info,
            sha=digest(b),
            originalSha=digest(file.read_bytes()),
            offset=len(chunks),
            length=len(b)
        )
        chunks.extend(b)
    dump(manifest, added)
    pack.write_bytes(chunks)
added = load(manifest)
contents = pack.read_bytes()
legacy = Path("data/auction.bin").read_bytes()
offsets = load("data/auctionIndex.json")
results = []
keys = dict(auction={}, grid={}, hub={})
credits = {}
details = {}
for i, r in names.items():
    a = photos.get(i)
    size = ""
    url = ""
    proof = "no accepted asset"
    src = ""
    if a:
        j = a["gridId"]
        assert grid[j]["qid"] == a["qid"] and lookup[j][2] in ("", r["dob"][:4])
        url = a["url"]
        src = a["source"]
        proof = "grid ID " + j + (" + year" if lookup[j][2] else ", no grid year")
        if url.startswith("/portraits/"):
            size = media(Path("public" + url).read_bytes())
        elif url.startswith("/auction/"):
            start, length = offsets[j]
            b = legacy[start : start + length]
            size = media(b)
            assert digest(b) == idx[j]["sha"]
    if i in added:
        item = added[i]
        o = item["offset"]
        b = contents[o : o + item["length"]]
        assert digest(b) == item["sha"]
        size = media(b)
        url = "/face/" + item["sha"][:24]
        if not a:
            a = item
            proof = a["evidence"] + " + DOB"
            assert a["dob"] == r["dob"]
        src = a["source"]
        keys["auction"][i] = url
    if url:
        assert a["author"] and a["license"] and a["link"] and src
        credits[url] = [r["name"], a["author"], a["license"], a["link"], src]
    details[i] = [url, size, proof, src]
for r in profiles:
    i = r["id"]
    url, size, proof, src = details[i]
    results.append(
        [
            r["era"],
            i,
            r["name"],
            "local" if size else "remote" if url else "initials",
            size,
            proof,
            src,
        ]
    )
# Reuse only unambiguous names whose birth year agrees across the datasets.
byname = collections.defaultdict(list)
for j, n, y, *_ in players:
    byname[norm(n)].append((j, y))
for i, r in names.items():
    matches = byname[i]
    if (
        len(matches) == 1
        and matches[0][1] == r["dob"][:4]
        and i in added
        and matches[0][0] not in idx
        and not Path("public/portraits/" + matches[0][0] + ".jpg").exists()
    ):
        keys["grid"][matches[0][0]] = details[i][0]
hub = collections.defaultdict(set)
for row in load("data/players.json")["rows"]:
    hub[row[1]].add(str(row[8]))
for name, years in hub.items():
    i = norm(name)
    url = size = src = ""
    proof = "no unique local year match"
    if i in names and years == {names[i]["dob"][:4]} and details[i][1]:
        url, size, proof, src = details[i]
    elif len(byname[i]) == 1:
        j, y = byname[i][0]
        if y and {y} == years and j in idx:
            a = grid[j]
            url = "/grid-photo/" + j + "/" + idx[j]["sha"][:16]
            src = a["source"]
            proof = "grid ID " + j + " + year"
            credits[url] = [name, a["author"], a["license"], a["link"], src]
    if url:
        keys["hub"][name] = url
    results.append(["Hub", i, name, "local" if url else "initials", size, proof, src])
for j, n, y, *_ in players:
    a = grid.get(j)
    size = ""
    state = "initials"
    if a:
        assert a["author"] and a["license"] and a["source"] and a["link"]
        state = "remote"
        if j in idx:
            entry = idx[j]
            with open("data/grid-photos/" + str(entry["part"]) + ".bin", "rb") as f:
                f.seek(entry["offset"])
                b = f.read(entry["length"])
            assert digest(b) == entry["sha"] and entry["qid"] == a["qid"]
            size = media(b)
            state = "local"
        jpg = Path("public/portraits/" + j + ".jpg")
        if jpg.exists():
            size = media(jpg.read_bytes())
            state = "local"
    if j in keys["grid"]:
        url = keys["grid"][j]
        state = "local"
        size = details[norm(n)][1]
        src = credits[url][-1]
    else:
        src = a["source"] if a else ""
    results.append(["Grid", j, n, state, size, "grid ID " + j, src])
with (out / "portrait-coverage.csv").open("w", encoding="utf8", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(
        ["pool", "id", "name", "delivery", "dimensions", "identityCheck", "source"]
    )
    w.writerows(results)
summary = {
    k: dict(collections.Counter(r[3] for r in results if r[0] == k))
    for k in ["Current", "All-Time", "Grid", "Hub"]
}
summary["before"] = {
    k: dict(
        collections.Counter(
            r["portrait"] for r in table("audit/v13/register.csv") if r["era"] == k
        )
    )
    for k in ["Current", "All-Time"]
}
summary.update(
    packEntries=len(added), packBytes=len(contents), verifiedRemoteAvailability=False
)
print(summary)
dump(out / "portrait-validation.json", summary)
dump("data/portrait-routes.json", dict(keys=keys, credits=credits))
