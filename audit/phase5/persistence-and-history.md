# What survives

The repository Render manifest selects free hosting and declares no disk. No production volume was inspected. Treat all records as temporary. A restart with the same intact DATA_DIR can recover them. Replacing an ephemeral filesystem can lose the whole room.

The existing JSON store writes and syncs a private temporary file, atomically renames it and syncs the directory on Linux. An existing committed file wins over a temporary file. Failed writes stop acknowledgements. Optional volume-marker enforcement remains unchanged.

On completion the server builds result version 1 once per room and generation (auction match token for auctions). A WeakMap keeps detailed analytics outside the snapshot. The existing save includes a bounded summary with time, mode, public participant identities, scores, winners and highlight. Resume recomputes details from authoritative state. Restart never invents a legacy completion time. Unsupported or malformed summary rows are filtered. Damaged optional round reviews can be dropped independently of scoring. No new database or migration.

Up to 12 results travel with lobby and finished snapshots. Current Higher / Lower retains the last 60 settled comparisons. Who Am I retains the current match's completed clues and answer metadata, excluding guess text. New games release old detailed state. Room closure or six hours continuously without online managers expires history under the existing lifecycle.

Rivalries require the same game and exact participating seat IDs in this room. TTT counts boards between two active seats. Practice has no rivalry. Shared first counts as a win for each co-winner, a winnerless board counts as a draw and interrupts streaks. Room participants, including eligible auction spectators at the end, can see room summaries. Use separate rooms for unrelated groups. No account history or permanent badges.
