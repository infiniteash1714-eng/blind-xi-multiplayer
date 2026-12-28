# Player photography and attribution

The [coverage register](portrait-coverage.csv) separates auction profiles by era, grid IDs and shared hub names. These overlap. Hub uses distinct names across both data sources and omits ambiguous year joins. Its denominator is not a count of unique human beings. The October and draft datasets still have different eligibility rules. Names appear in the client catalogue regardless of whether a player is in a live game. No association with an anonymous card or future answer is included.

## Before and after

The two auction pools had 171 local profile mappings and 38 remote mappings. All 38 remote profile mappings now resolve locally. A further 231 profiles received photos. 256/269 Current and 184/209 All-Time profiles now have local photos. There are 38 intentional initials. Counting mappings twice for a player in both eras does not imply two different photos. The new pack has 255 unique compressed thumbnails, including copies of previously remote images. The original v1.3 register remains immutable.

## Rights and review boundary

- [New thumbnail records](../../data/portrait-pack.json) include either a Commons source, author, licence, URL, biography title and birth date or a reference to the existing [grid credits](../../data/player-images.json) through gridId. Incoming originals and transformed bytes have separate SHA-256 digests. The new-source review used the biography infobox with matching full birth date and the linked Wikimedia Commons file's licence template and author. Same-name pages without the correct birth date were rejected. A group presentation was excluded. Visual review used contact sheets. Some photos show full bodies or later life.
- The [credit index](../../data/portrait-routes.json) powers /photo-credits. Files were resized, converted to WebP and displayed with CSS cropping. Each derivative is distributed under its own linked CC BY, CC BY-SA or CC0 terms. Keep credits, source links, transformation disclosure and applicable share-alike terms with any redistribution. Third-party rights are separate from code rights. No endorsement is implied.
- Existing pack and JPG references retain their original credits. Previously mapped grid IDs are checked for matching QID and compatible birth year where recorded. Missing years are flagged. No confirmed wrong-person mapping was found. A valid licence tag or successful image decode alone cannot establish identity, ownership or personality rights. Recheck disputed subjects and rights before commercial use.
- Grid-only remote mappings are not guaranteed to load and have not all been re-verified visually. Older external URLs can change. All game views render initials immediately and hide failed images. No claim of exhaustive real-world availability or rights clearance.

## Reproduce

Use Python 3 with Pillow and run python scripts/phase3-photos.py, then node --test test/phase3.test.js. Offline checks load the committed pack, verify hashes and decode images. Re-import only after review using --import-dir and a directory of ID.jpg thumbnails and ID.json credit records for new subjects. Do not cache full originals on the live service. Run scripts/grid-local-check.py and scripts/auction-onboarding.py with Playwright for HTTP decoding and pending/error tests.
