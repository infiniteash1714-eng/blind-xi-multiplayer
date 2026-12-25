# Auction interface and visual verification

The central live card gives the named player, role, available portrait or initials, position-adjusted fit warning, falling price, floor, remaining time and claim action. Managers and sale history flank the card alongside a switchable pitch. On small screens the stage comes first. The results view shows standings, tie resolution, team details and signings. The room header retains the host and connection controls.

Keyboard users can focus Claim and press Enter. A status region updates once per second. Buttons have text labels, selected states, focus outlines and a submission lock. Reduced motion disables reveal animation. WebKit originally displayed pale select backgrounds with white text. The final settings capture confirms the dark color scheme and contrast fix. No formal screen reader certification.

Run a disposable server on port 3444 with DATA_DIR outside the project. Run `python scripts/auction-browser.py` with Playwright browsers available. PORT overrides the port. CHROME can point to an alternative Chromium executable. The test uses a real pair of browser contexts and private-room events. The 34 [captures](auction-ui/) include all three engines on desktop. Chromium covers all five sizes. Firefox and WebKit cover lobby through sale and refresh. Chromium continues through both completed XIs, standings and rematch. The three files ending in fixture use local presentation state for a budget warning, a premium portrait and a losing toast. Separate engine and socket tests exercise actual rejection.

| Screens | Evidence |
|---|---|
| Setup | [Hub](auction-ui/chromium-hub.jpg) · [Settings](auction-ui/webkit-settings.jpg) · [Ready](auction-ui/chromium-ready.jpg) · [Intro](auction-ui/chromium-intro.jpg) |
| Auction | [Live](auction-ui/firefox-live.jpg) · [Sale](auction-ui/webkit-claim.jpg) · [Penalty](auction-ui/chromium-penalty.jpg) · [Refresh](auction-ui/chromium-reconnect.jpg) |
| Display fixtures | [Budget](auction-ui/chromium-budget-fixture.jpg) · [Premium](auction-ui/chromium-portrait-fixture.jpg) · [Lost claim](auction-ui/chromium-lost-fixture.jpg) |
| Viewports | [360×740](auction-ui/chromium-live360.jpg) · [390×844](auction-ui/chromium-live390.jpg) · [430×932](auction-ui/chromium-live430.jpg) · [768×1024](auction-ui/chromium-live768.jpg) · [1440×900](auction-ui/chromium-live.jpg) |
| Results | [Desktop](auction-ui/chromium-ranking.jpg) · [Mobile](auction-ui/chromium-mobile-results.jpg) · [Pitch](auction-ui/chromium-mobile-pitch.jpg) |

## Portrait handling

The register has 123 distinct mappings across both eras. Current has 77 mapped, 48 local. All-Time has 51 mapped, 47 local. Reuse 16 existing portrait paths, stream 74 verified WebP slices from auction.bin and request 33 credited remote thumbnails only on display. Initials remain visible for missing or failed images. No startup downloads. Credits link the source and licence. Mappings depend on the existing grid review. Faces have not all been independently verified.

Regenerate with `node scripts/auction-photos.js /path/to/checkout` using the PR #8 source checkout at feefca33bd7d2b16d2981821270a6dacf254dd0b. The process checks packed hashes and QIDs, skips ambiguous names and preserves author and licence metadata. Retain attribution for the [11footy dataset](https://github.com/fm-devlab/11footy-dataset) under CC BY-NC 4.0 and individual Commons licences. Review use before any commercial deployment.
