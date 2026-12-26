# Reverse Auction v1.1 • rules

Pick Video-Style Competitive, Casual or Rapid and adjust advanced settings. A solo host may start a private practice match with one to five AI managers using Patient, Balanced, Stars or mixed behaviour. Each AI bids on the live lot with a reaction delay, budget cap and remaining-slot calculation. Practice reuses claim, scoring and recovery. No spectators or public standings. Play Again rebuilds seats, cash, lots, history and claim identifiers.

## What happens when nobody buys

* A Claim pays the server price at first valid receipt. The displayed estimate can differ during transit. No client timestamp or suggested price determines the sale.
* Competitive offers N−1 players to N managers. With three seats this means two opportunities. Casual offers N. With penalties enabled, every unfilled seat then gets a distinct Penalty at the floor. Missing all offers can produce several penalties.
* With penalties disabled both styles offer N+2 players while demand remains. An unfilled seat locks the slot floor. A private reservation guarantees legality. It has no displayed identity or score until full time, when a Completion fills the slot. The player cannot divert locked funds to later stars.

Draws use disjoint inventories, alternating CB ranks, supported secondary roles and randomized reserve-to-seat mapping before play. Each manager’s fallback is attached to a shuffled draw independently of claim timing. Disconnecting never changes that draw or refunds a purchase. The first offer can be either premium player. The supplied right-back and striker examples guided the design. We did not hardcode names or validate the video frame by frame. Position tiers use the fraction of lower-rated peers within that era, with cutoffs .18, .35, .58, .76 and .90. Generational also requires 90. A scarce role may have no Generational player. The generator favours a reliable option within three points of the position leader and relaxes target gaps when required for distinct legal players.

The server hides the first player through the introduction, future players, reserve keys, draws and seed until the appropriate reveal. Human and spectator projections share that boundary. Final results contain a chronological timeline, match ID, replay seed, draw count, assignment order, pool version, purchases, squads and scores. The timeline lasts until the room resets. There is no permanent public replay service. Rematches retry up to ten draws to change order and selection. Repeated individual players remain possible.

Score = 70% player mean + 15% weakest populated line + 15% lowest fitted player. Remaining cash breaks ties. Only signed players count in provisional scores. Spending confers no extra points.

---

## Archived v1 report (05b5c7e)

The following figures and rules describe the previous build only.

# Game 5 • Reverse Auction

Create a private room, choose Reverse Auction, share the room code and ready up. To spectate, enter an active auction code and choose Watch live auction. Spectators consume no seat. Each of 2–6 managers gets $500M, $750M, $1,000M (default) or $1,500M. Pick Current or All-Time. Only the host changes settings. Changes reset readiness. The existing host override includes offline seats.

## Lifecycle and positions

Lobby → 2.5 second introduction → live lot → sold or unsold reveal → more lots or next group → results → rematch or hub. Each match shuffles positions. Each group fills exactly one distinct slot per manager. Full XI has GK, RB, two CB, LB, DM, CM, AM, RW, LW, ST. Quick 5 has GK, DEF, MID, ATT and outfield FLEX. A purchase is permanent. The offered slot determines placement. Full XI secondary placements lose two points. Broad matches have full fit.

The allocator commits a disjoint pool for each group. Only surplus players can move to a supported secondary. Two CB buckets split after transfers. Quick 5 reserves a third of each outfield line for FLEX. Each bucket has at least 2N entries. The upper half by adjusted quality supplies live offers and the lower half supplies a distinct fixed-price option per manager. Quality ties at the cutoff are possible. There is no need to re-solve a matching problem after a sale. Removing any live offer cannot remove a reserved option. The budget invariant reserves the sum of all future floors, so all remaining seats can still complete even if nobody claims again.

## Timing and ownership

The server computes the whole-million price at receipt. The first valid action processed wins, including within the same millisecond. No client clock, local click order or compensation window. Internet delay matters. Clients interpolate using server time and show the accepted cost on reveal. Every new lot has a match-specific nonce and sequential version. Identity, connected socket, active phase, pause, lot ID, player, open vacancy and budget are checked. Claims outside the allowed fields fail. One attempt per manager per 110 ms, shared across tabs. A successful synchronous mutation closes the lot before any other callback. Same-turn saves are batched and the winner acknowledgement follows the snapshot rename.

## All-pass and disconnect policy

Competitive with penalties gives N−1 offers per group. Casual with penalties gives N. Without penalties there are up to N+2 offers, capped at actual upper-half depth. A group ends early when everyone has signed. Unsold players leave the pool. At group close, unfilled slots take their preallocated lower-half player at the displayed floor. Assignment order is pre-shuffled, recorded and independent of other managers' bids. With penalties off this is a mandatory completion pick only after the extended opportunity window. Every assignment is labelled. No extra fine is applied.

Offline and inactive managers retain all signings. They can reconnect before the deadline or receive the same group-close assignment. No proxy bidding. Seats lock during play. The host can pause twice for up to 30 seconds each. Host succession takes 60 seconds. Fully abandoned rooms expire after six hours. Spectators exit on room close or return to hub.

The v1 snapshot includes immutable group allocations, cash, purchases, phase and deadline. Invalid snapshots fail startup. Reconnect projects the active state without changing timers. After downtime an expired open lot resolves once, followed by fresh reveal timing. A subsequent lot starts when the server can broadcast it. Use one Node process with a persistent DATA_DIR. Without durable storage Render replacements can lose sessions. Keep the same registry for active snapshots.

## Scoring

70% mean adjusted quality + 15% weakest line average + 15% lowest adjusted individual. Full XI lines are GK, defence, midfield and attack. Quick 5 scores FLEX separately. Round to hundredths, break exact score ties by remaining cash and share equal finishes. Spending never contributes directly. The squad selector shows line averages, adjusted ratings, costs, penalty/completion flags and claim value measured by points per million. Scores are local to an era.
