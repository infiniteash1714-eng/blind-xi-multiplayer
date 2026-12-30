# Browser and mobile evidence

`python scripts/phase51.py` runs Playwright with touch and reduced motion on a disposable local server. For the original images, point `FR_ROOT` to a separate checkout of `a36e42cac23ce215a44a7729072e24ffd71e1229` with dependencies installed and run the script with `--before`. Captures use a disconnected synthetic room and real public player pools. The live suites use independent browser pages, sockets and temporary data directories.

| Engine | Portrait and desktop widths | Landscape | Result |
|---|---|---|---|
| Chromium | 320, 360, 390, 430, 768, 1024, 1440 | 844 × 390 | Passed |
| Firefox | Same seven widths | 844 × 390 | Passed |
| WebKit | Same seven widths | 844 × 390 | Passed |

Each of the 24 combinations exercises 0–11 selections, 11 role slots, 44px minimum targets, wrapping, overlap, an extra-long synthetic name, missing portrait initials, manager navigation, detail interaction, help during redraw and six sections for all five games. That gives 288 ordinary squad layouts and 120 complete guide traversals.

## Visual review

- [Squad panels](mystery-xi-ui-before-after.md) show both the original overlap and the corrected header. The first revision had insufficient contrast on gold. Dark labels now show the position, pick and squad count.
- In the 390px complete squad the back four show Dimarco, Magalhães, van Dijk and Timber with separate badges. Mbappé and Pickford stay identifiable even with only two picks. The intentionally partial next manager is a swipe cue. Selecting it brings it fully into view.
- [Guide pairs](how-to-play-coverage.md) show the mobile sheet and centered desktop view. The section body scrolls in short windows. The close and navigation controls remain separate.
- Early live auction tests caught Claim below the viewport on a 360px phone and at 1440 × 900. The compact header reuses one row, keeps the room and format visible and removes excess vertical padding. The original Claim visibility assertions were retained.

Browser emulation does not establish physical phone, pinch zoom, OS safe-area or screen-reader behavior. Keyboard, focus restoration and touch are exercised in browsers. No claim of full accessibility conformance.
