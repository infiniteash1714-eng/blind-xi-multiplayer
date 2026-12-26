# v1.1 • broadcast and mobile review

[46 captures](auction-v11-ui/) from Chromium 158, Firefox 153 and WebKit 26.5. Start a disposable local server as described below, then run `python scripts/auction-browser.py` and `python scripts/auction-practice.py` separately. Use Playwright with all three engines installed. The extended journey uses two touch contexts, controlled delivery delay and an independent private practice room. The three files with “fixture” exercise presentation only. The pending, timeout and outbid journey uses actual claims. The WebKit assertion checks sale text before screenshot work because a Rapid reveal can close during image capture.

|Review|Examples|
|---|---|
|Entry and setup|[Hub](auction-v11-ui/chromium-hub.jpg) · [Presets](auction-v11-ui/webkit-presets.jpg) · [Ready](auction-v11-ui/firefox-ready.jpg) · [Intro](auction-v11-ui/chromium-intro.jpg)|
|Claim|[Live](auction-v11-ui/firefox-live.jpg) · [Sent](auction-v11-ui/practice-pending.jpg) · [Checking](auction-v11-ui/practice-timeout.jpg) · [Outbid](auction-v11-ui/practice-outbid.jpg) · [Sold](auction-v11-ui/webkit-claim.jpg)|
|Assignments|[Penalty](auction-v11-ui/webkit-penalty.jpg) · [Completion](auction-v11-ui/practice-completion.jpg) · [Timeline](auction-v11-ui/practice-timeline.jpg)|
|Squads|[Compare](auction-v11-ui/practice-comparison.jpg) · [Standings](auction-v11-ui/chromium-ranking.jpg) · [Practice](auction-v11-ui/practice-live.jpg) · [Rematch](auction-v11-ui/practice-rematch.jpg)|
|Viewport series|[360](auction-v11-ui/chromium-live360.jpg) · [390](auction-v11-ui/chromium-live390.jpg) · [430](auction-v11-ui/chromium-live430.jpg) · [768](auction-v11-ui/chromium-live768.jpg) · [1440](auction-v11-ui/chromium-live.jpg)|

The stage leads on phones. The claim button and price were reviewed at 360×740, 390×844, 430×932, 768×1024 and 1440×900. The 430 capture landed on a close while the timer ran. The script checked button bounds before capture. No horizontal overflow or page errors in the completed journeys. Keyboard activation, visible focus, reduced-motion styling, status text, reserved cash, cap, after-buy estimate, floor cue and optional synthesized sound use the existing controls. Claim receipt is independent of animation. No physical iOS Safari or Android Chrome devices or assistive-technology certification.

## Portraits

Current mappings 77 → 94 (62 local), All-Time 51 → 115 (109 local). These are profile mappings and may overlap across eras. [Credits](../data/auctionPhotos.json) include the source, author, license and identity. The build reuses matching assets from the PR #8 registry via `node scripts/auction-photos.js /path/to/feefca3`. The server streams local slices on request. Remaining remote photos can fail. Initials, nation and role remain on the card. Metadata validation cannot guarantee continued availability or independently certify every likeness.

---

## Archived v1 report (05b5c7e)

The following figures and rules describe the previous build only.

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
