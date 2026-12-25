# Player photograph coverage

The original issue was primarily missing identity and licence metadata. Of 10,288 profiles, 7,424 had no mapping and only 24 shipped with the app. Another 2,840 depended on external delivery. The existing 24 JPEGs were present. Both manifests had unique photo URLs and Wikidata IDs. A metadata check cannot establish whether a host will serve the bytes.

| Population | Profiles | Original mapping | New mapping | Verified local image |
|---|---:|---:|---:|---:|
| Full database | 10,288 | 2,864 | 3,986 | 1,363 |
| Two or more tracked teams | 4,470 | 1,771 | 2,421 | 1,280 |
| Highest prominence | 500 | 226 | 309 | 309 |
| Random outside top 500 | 500 | 132 | 182 | 182 |

The [sample](../scripts/grid-photo-sample.js) uses seed 241227 without replacement. The broader cache includes leading prominence and appearance records plus reviewed careers. All 491 mapped profiles in the two samples passed. The other 509 sample profiles have no eligible photo. Two initial source requests timed out for IDs 746 and 6671 and succeeded on retry. No failed files were packed.

**Remaining gap** — 6,302 profiles lack accepted metadata, including 2,049 multi-team players. 2,623 mappings rely on remote delivery and are excluded from the verified local count. Some high-profile players still lack a usable licence or confident identity. Neither similarity of names nor popularity authorises a substitution.

## Identity and attribution

The existing English Wikipedia checks use reviewed Wikidata IDs or unique names, birth year and a football description. The extension checks a matching article with a club and birth category, or two clubs and a multiword name if no year is available. Additional German, French and Spanish lead photos require a matching Wikidata item and surname in the filename. These checks cannot guarantee that every lead image is an ideal individual portrait. A human has not independently identified every face.

[The credit register](../data/player-images.json) maps player ID to QID, Commons file, author, licence, licence URL and thumbnail. Keep it with the assets. [The local index](../data/grid-photos/index.json) binds the same ID and QID to the source URL hash, source bytes hash, derivative hash and byte range. Review individual file pages for corrections. The importer rejects missing authors, flagged restrictions, unapproved licences and non-JPEG source thumbnails. It permits CC BY, CC BY-SA and CC0 with the specific terms linked per item. The 1,339 WebP adaptations are auto-oriented, resized to at most 128 pixels wide and encoded at quality 76 under the same terms. Credits appear in search, player details and alternatives. See [original credits](footy-tictactoe-images.md) for the 24 existing JPEGs. The game data retains its separate non-commercial restriction.

## Delivery and verification

Eleven binary parts plus the index add about 6.5 MiB. No runtime downloader or Sharp dependency is needed. The server reads just the requested range by known ID and content version, verifies its SHA-256 and sets immutable caching. Missing parts or stale metadata disable the local route. The UI tries the matching remote source after local failure, then removes the image and keeps an accessible fixed-size silhouette and player label. Search and scoring never wait for photos.

Sharp decoded the 1,363 originals. Chromium independently decoded all 1,363 delivered images through localhost and rejected a stale version. The separate delayed-response test covers repeated JPEGs, missing metadata, aborted loads, invalid content, untrusted URLs, escaped credits and stable layout. Flags are local MIT assets. Club marks are custom initials. Production Render was untouched.

## Updating

1. Rebuild the football data and evidence first. Check the category mapping against the club IDs before changing the dataset.
2. Run `node scripts/build-player-images.js --discover --extend --photos`, then `node scripts/build-player-images.js --alternatives --photos`. Retain the ignored .image-cache for incremental runs. Inspect removed.json before allowing any removal. Compare changed QIDs and confirm the source credit. Clear affected cache entries to revalidate changed files.
3. In a disposable development checkout install Sharp with `npm install --no-save --package-lock=false sharp@0.35.6`. Run `node scripts/verify-grid-photos.js --pack`. Investigate failures before publishing. Remove obsolete unreferenced parts if a rebuild shrinks the pack.
4. Run `npm test`, `python scripts/grid-local-check.py` and `python scripts/grid-image-check.py public/portraits/3936.jpg` with Playwright Chromium. Commit the index, all referenced parts and the credit register together.
