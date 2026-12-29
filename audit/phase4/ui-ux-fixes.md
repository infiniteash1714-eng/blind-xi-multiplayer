# Browser review and portrait credits

[Home](screens/home-390.jpg) · [Desktop host](screens/chromium-setup1440.jpg) · [Narrow setup](screens/chromium-setup320.jpg) · [How to play](screens/chromium-rules390.jpg) · [Ready](screens/chromium-ready.jpg) · [Paused auction](screens/chromium-live375.jpg)

[Draft](screens/xi-390.jpg) · [Comparison](screens/higher-390.jpg) · [Quiz](screens/who-390.jpg) · [Grid](screens/grid-chromium-live320.png)

The desktop host can now see setup, invitation, roster and start conditions side by side. The narrow layout puts the next step first. Managers see who is online, who is reading each page and who still needs to ready up. The rules dialog exposes progress and takes focus. A settings change clears stale approval. Practice and multiplayer actions use distinct instructions. The grid keeps scores, ownership, turn and clock close to the board. The XI artwork and mobile layouts retain the existing brand. On small screens the full settings list scrolls vertically.

## Local QA

With Playwright, an isolated DATA_DIR, port 3444 and a temporary CAPTURES directory, run the following against a local server.

```sh
python scripts/auction-practice.py --smoke
python scripts/auction-onboarding.py chromium
python scripts/auction-onboarding.py firefox
python scripts/auction-onboarding.py webkit
STRICT=1 python scripts/hub-browser.py
GRID_SCREEN=/tmp/auction-onboarding/grid- python scripts/grid-browser.py chromium
```

Passed in Chromium 158.0.8127.0, Firefox 153 and WebKit 26.5 for auction onboarding and gameplay. Two WebKit launches initially lacked Linux libraries. The complete rerun passed after installing the dependencies locally. Tests covered shared lot identity and deadlines, readiness, loss of connectivity, reconnect, host controls, rejected spectator claims, completion and rematch. Chromium also passed practice smoke, the grid and the three stats games through results. The hub sample measured 1.25 s load, 0.0604 layout shift and 16.5 ms median frame time. This is a local sample.

Checked rendered captures and automated horizontal overflow and focus assertions. Emulator sizes included 320×640, 360×800, 375×667, 390×844, 430×932, 768×1024 and 1440×900 plus landscape. The checked-in images are representative local fixtures. No physical device, assistive technology certification, WAN or deployed Render test was performed.

## Photo boundary

[All resolved routes and source credits](portrait-coverage.csv) · [prior licensing notes](../phase3/portrait-licensing.md)

|Mode|Phase 3 photos|Phase 4 photos|Initials|Remote requests for auction portraits|
|---|---:|---:|---:|---:|
|Current|256|313|166|0|
|All-Time|184|184|25|0|

Of 210 additions, 53 use the existing grid name and birth-year join and four reuse a credited archive with matching name and date of birth (Messi, Modrić, Ronaldo and Ederson). Initials cover all other additions. There are 471 distinct local routes among 497 profile mappings. The 688 fallback renderings and 497 photo decodes passed in each engine, including a separate forced image failure. No broken image or confirmed wrong subject was observed. Credit checks cover subject labels, authors, license, terms and source links. Shared routes must have consistent normalized labels. Existing local assets retain their original attribution and license obligations. No new outside image collection. Decoding and matching metadata cannot authenticate every subject or establish legal rights to a third-party upload. External grid-only assets remain subject to the Phase 3 caveats.
