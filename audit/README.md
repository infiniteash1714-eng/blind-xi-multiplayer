# Footy Rumble pre-production audit

Reference cdfe4d7b910e5668fd8b98b95c9357cf18aab2f9. Run from the repository root with development dependencies installed. The browser test also needs Python Playwright and a Chromium executable.

```sh
for f in server.js players.js draft.js metrics.js games/*.js public/client.js scripts/*.js test/*.js audit/*.js audit/*.cjs; do node --check "$f" || exit 1; done
npm test
node audit/sample.js
node audit/stress.js
CHROME=/tmp/chromium python -u audit/browser.py
```

## Interpretation

[Baseline](before.txt) and [revised](after.txt) use seed 1714 and 40 ten-round series per league/stat combination. Each question is answered correctly so later rounds have identical sample sizes. Each pair uses distinct names with finite values and 270+ minutes. The gap is the absolute difference divided by the larger displayed value, including rounding for per-90 questions. Near ties have gaps at most 5%. Repeat rates measure overlap with the immediately preceding question, excluding opening rounds. The first-round repeat columns are zero by convention. Per90 excludes percentages and average distances from the numerator. Smaller gaps are a difficulty proxy, not measured human error rates.

The old closest-of-ten rule overrepresented near ties and repeated metrics. The new rule grows from one candidate to five every two rounds and skips half of near ties probabilistically. The preference against adjacent repeats relaxes after 70 unsuccessful attempts. The aggregate median gap moved from 16.67% to 28.57%. Goalkeeper and passing comparisons still tend to be closer than attack questions.

The stress script uses real local WebSockets, a temporary room file and a child-only seeded randomInt and clock offset. It runs 100 sequential survival rooms with 2–6 clients submitting concurrently, plus separate draft, kick, restart and quiz checks. Its request count includes control checks. It is a state and scoring test, not a concurrent hosting capacity estimate. The browser script uses three isolated contexts, one mobile viewport and two desktop sizes. It reads the private temporary room file to select correct quiz answers and checks document width, browser failures and server stderr. Never run test fixtures against production data.

## Findings and decisions

* High. Coercing arbitrary request fields could throw or turn a null card into card zero. Typed envelopes, session binding and strict card validation now reject these cases. Repeated join or resume could attach one socket to multiple managers, exposing unrelated room updates. A socket is now bound to one manager until removal or disconnect.
* High. A kick after the final answer could remove the winner and change a win into a draw. Terminal survival reveals and finished games lock results. Return to the hub to manage players. Simultaneous elimination is ranked by elimination round. A sole remaining active manager after a removal wins without another question.
* Medium. A corrupt room file was silently ignored and could be overwritten. Startup now fails visibly except when the file is absent. New snapshots use owner-only permissions. Keep the room directory private and back it up. Disk failure requires operator recovery.
* Medium. Cross-tab reconnects could read another room's latest session and a removal could erase it. Active tabs retain their own credentials on network reconnect and clear only matching storage. Full refresh still relies on the last stored browser session.
* Medium. Tied XI totals previously announced the first manager as sole winner. Tied totals now share rank. The scoring function and draft pools are unchanged.
* Data. Both imports yield the same artifact. A missing minute value previously produced zero nineties. One 125-minute keeper had 200% clean sheets in the supplied file. Both are null where affected. No eligible comparison was affected. Names are not unique identifiers. Same-name records in different clubs remain separate, and quizzes exclude repeat normalized names.
* Bonus proposal remains unapproved. Removing club speed would lower its maximum from 150 to 100, equalize club solves, and increase the minimum fourth-clue advantage from 50 to 100. At uniformly distributed answer times the expected decrease is 25 points per club solve. No human response-time data was supplied.

Release depends on accepting ephemeral rooms or provisioning durable storage. See [Render Free limits](https://render.com/docs/free). The app still uses synchronous room snapshots on one instance. No remote deployment, native mobile device, WebKit, Firefox or high-concurrency load test was performed.
