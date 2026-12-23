# Completed games and live rooms

## Engine exercise

Run node scripts/grid-sim.js with seed 237701. Completed 100,000 boards across 2–6 seats, with Classic, Blitz and series formats. Legal choices are uniform over available cells, with synthetic wrong, repeat and timeout branches and forced stall scenarios. This is a rules stress test, not a human skill model.

- 1,114,311 turns, 721,784 claims (64.77%), 227,251 wrong, 60,671 duplicates and 104,605 timeouts (9.39%).
- 90,356 lines, 9,243 full boards and 401 stall endings. First starters won 56,044 boards, second starters 43,555 and 401 draws. Alternate starts mitigate repeated advantage without changing results.
- 11.14 turns and 133.99 simulated active seconds per board. Mean wait between appearances was 199,930 skipped boards across 199,980 re-entries, about one board including immediate rematches. No queue wall-clock estimate.
- No failed game assertions or generation failures. Each board passed matching. The separate 10,000-board regression averaged 0.178 ms generation.

| Level | Boards | Mean answers per square | Observed range |
|---|---:|---:|---:|
| Casual | 33335 | 13.68 | 6–55 |
| Standard | 33335 | 7.22 | 3–50 |
| Expert | 33330 | 5.02 | 2–14 |

## Socket.IO capacity

Run node scripts/grid-load.js. A separate child server per stage, local WebSockets, 2–6 clients per room, five synchronized searches and five correct submissions per room to a winning line. Delivery measures submission through all managers receiving that claim. Timings in ms are median / p95 / p99.

| Rooms | Clients | Search | Answer ack | All clients | Snapshot writes | Startup ms |
|---:|---:|---|---|---|---|---:|
| 10 | 40 | 7.3 / 24.99 / 26.65 | 9 / 19.7 / 29.39 | 9.83 / 20.09 / 30.02 | 0.22 / 1.26 / 2.48 | 653 |
| 25 | 100 | 13.7 / 32.85 / 40.86 | 21.37 / 55.21 / 61.15 | 22.42 / 57.69 / 62.82 | 0.29 / 0.85 / 1.59 | 1115 |
| 50 | 200 | 25.5 / 36.45 / 37.86 | 32.67 / 57.42 / 64.82 | 33.39 / 58.66 / 66.92 | 0.26 / 1.16 / 2.91 | 938 |
| 100 | 400 | 24.44 / 95.06 / 105.3 | 39.55 / 93 / 119.41 | 40.19 / 94.37 / 119.74 | 0.6 / 1.75 / 2.96 | 684 |

| Rooms | Sampled peak RSS MiB | First → peak heap MiB | Server CPU seconds | Elapsed seconds | Foreign events |
|---:|---:|---:|---:|---:|---:|
| 10 | 121.1 | 44.0 → 55.6 | 1.38 | 1.22 | 0 |
| 25 | 133.9 | 43.4 → 53.9 | 2.31 | 2.08 | 0 |
| 50 | 149.5 | 44.8 → 64.5 | 2.43 | 2.18 | 0 |
| 100 | 172.6 | 44.8 → 80.7 | 2.75 | 2.48 | 0 |

Initial harness read state on start acknowledgement before the broadcast. Waiting for the game on each client fixed the harness. The 240/s shared peer cap then rejected the 50-room burst. Raising it to 600 with an independent eight/s manager quota passed all stages. Final runs completed 925/925 searches and 925/925 submissions with all expected deliveries, no request failures and zero room leaks. Memory and CPU are sampled on writes, excluding load clients. These are short local bursts, not sustained Internet or Render measurements.

The isolated engine and indexes loaded in 148 ms at 83 MiB RSS. After 10,000 timeout games and GC, RSS was 91 MiB. Median/p95 local search was 0.169/0.524 ms. Separate cold requires measured 20.3 ms for careers and 13.7 ms for photo metadata. Node does not preload full images. Grid publish snapshots are coalesced over 40 ms and flushed on graceful termination. Other writes still use synchronous JSON replacement. A crash can lose the most recent batch. Keep a single instance and persistent volume for recovery.
