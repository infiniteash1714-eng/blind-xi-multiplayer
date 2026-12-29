# FC 27 evidence and access

Research snapshot at 28 December 2026. [EA's official ratings directory](https://www.ea.com/games/ea-sports-fc/ratings) establishes the edition. We used dated base ratings from a third-party export for reproducibility. No claim of EA endorsement or verification of every attribute against the live directory.

|Source|Snapshot and use|Access boundary|
|---|---|---|
|[EA Sports FC 27 ratings mirror](https://www.kaggle.com/datasets/mikedpad/ea-sports-fc27-player-ratings)|Men's base profiles, 12 September 2026 snapshot, September export. Edition and date asserted before processing. Overall and selected attributes form one derived index.|Research input. Other license category and non-commercial use caveat. EA retains rights. No player art or raw attribute dump in this PR.|
|[FIFPlay export](https://github.com/mattabelhom/fc-27-players-dataset/blob/main/fc27-players-2026-10-11.csv)|11 October 2026. Join on base ID only. 473 same values, six absent, zero contradictory matches.|Shared EA lineage. This is a transcription check, with no second vote.|
|[FIFACM](https://www.fifacm.com/27/players) and [updates](https://www.fifacm.com/players/updates)|Career-mode data could mix patch dates and potential.|No collection. Robots check unavailable at research time.|
|[FIFA Index](https://fifaindex.com/players/fc27)|Similar edition and update risk.|Public crawl rules do not confer redistribution rights. No API access or collection.|
|Official interactive directory|Useful for edition confirmation and spot review.|No verified bulk grant. No automated extraction from EA.|

## Provenance boundary

Recorded SHA-256 for the FC export is `e2fe9d848fa21b04f0b76d851a94ad2d44b8a8c695bc202d4e0f1f5843db1264` and for the October cross-check `1abaebe45d9ee7448667638c0fa96e8b4f2af710fe608cd0a6ba9b1bb4817eeb`. Frozen derived inputs are in [signals.json](signals.json). Verify file bytes before re-extraction. Public availability alone does not establish the right to distribute or monetize derived game data. Clear those rights before such use.

No FC 26 substitution, Ultimate Team promotion, potential rating, market price or historical game card enters the final score. A limited profile can depend entirely on this index, which makes source coverage and edition drift material. [Comparison and holdout results](source-comparison.md).
