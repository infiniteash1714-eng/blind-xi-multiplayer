# Verification ledger

|Executed locally|Outcome|
|---|---|
|npm ci, npm test|74 passed, zero failed or skipped on Node 24. Includes 67 baseline tests and seven result tests.|
|git ls-files -z '*.js' piped to xargs -0 -n1 node --check|Passed. Final results client checked again after reconnect polish.|
|node scripts/auction-data.js|Passed. Phase 4 registration and frozen legacy providers also exercised by tests.|
|node scripts/quality.js --baseline and node scripts/quality.js|6,400 per arm. Baseline output independently reproduced byte for byte.|
|node scripts/auction-sim.js 960|3,840 completed squads, zero duplicate, illegal or negative outcomes across both eras.|
|node scripts/auction-load.js 100 and node scripts/auction-load.js 8 20|17 rooms with the original driver, then six with expanded spectator checks.|
|Playwright multiplayer journeys|All five modes completed on three engines. Chromium repeated with canvas text and PNG assertions, result equality after reload and no second reveal.|
|git diff --check, Prettier on new JS/CSS|Clean. No repository-wide formatter or linter configured.|

## Browser reproduction

Install the three Playwright engines with their platform libraries. Run from the repository root with local temporary storage. These commands assume the Playwright browsers are on their normal paths.

```sh
export STRICT=1 RESULT_CAPTURES="$(mktemp -d)"
python scripts/hub-browser.py
HUB_ENGINE=firefox python scripts/hub-browser.py
HUB_ENGINE=webkit python scripts/hub-browser.py
python scripts/grid-browser.py
DATA_DIR="$(mktemp -d)" PORT=3444 node server.js &
pid=$!
trap 'kill "$pid"' EXIT
python scripts/auction-onboarding.py
```

Local Chromium used a separate headless executable through CHROME and GRID_CHROME. WebKit required local shared libraries. No runtime package changes. Browser evidence reflects multiple passes as described in [browser QA](browser-mobile-qa.md). The repository workflow runs its own smoke checks. The PR checks tab is authoritative for the exact head.

Reused Phase 4 registry and calibration evidence. No 100,000-game rerun, physical-device testing or Render traffic. No CI-only simulation expansion.
