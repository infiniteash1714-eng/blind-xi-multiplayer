# Local multiplayer

|Managers|Rooms|Additional watchers|ACK P95|Broadcast P95|Resume P95|Reconnected hosts|Errors / leaks|
|---|---|---|---|---|---|---|---|
|8|2|2|8 ms|8 ms|32 ms|2|0 / 0|
|20|4|4|7 ms|9 ms|18 ms|4|0 / 0|
|100|17|0|24 ms|29 ms|67 ms|17|0 / 0|
|Phase 4 reference, 100|17|0|24 ms|27 ms|102 ms|17|0 / 0|

[100 managers](load100.json) · [Spectator trials](load-spectators.json) · [Prior reference](../phase4/multiplayer-load.json)

The 100-manager run used the original load driver on the Phase 5 server before the final reserve-weight adjustment. The smaller trials used the expanded driver with two- and six-manager groups, an additional watcher per room, simultaneous controls and claim bursts, host reconnects, overlapping completions, result and history equality checks, explicit final sync and rematch resets. The driver excludes watchers from manager latency distributions. Broadcast latency measures the first sale. These samples do not establish production capacity or a statistically significant speedup.

Server snapshots carry results only after completion. History travels with existing lobby and final broadcasts. Match generation, board ID or auction match identity continues to protect rematches. The automated suite covers stale packets, host replacement, aborted writes, restart and compatibility. No external load or production traffic.
