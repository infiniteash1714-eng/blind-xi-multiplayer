# Mystery XI | Squad and turn display

The old mobile grid put a pitch with a 196px minimum into a 155px track. It crossed into the turn and manager controls. Absolute slot coordinates and 21% widths gave the position, separator and surname one truncated line. Selecting the last word also lost parts of names such as van Dijk.

The shared pitch now uses four content-sized lines with the original eleven slot indices. The wide players flank the striker, the holding midfielder sits deeper and both centre backs keep separate slots. Space grows with the text. Each tile separates the role badge from the name, uses the existing portrait resolver and falls back to initials. Long names wrap. Duplicate short labels on a team expand to full names. The display heuristic cannot infer every culturally preferred name. Canonical identity is unchanged and available by touch, click or keyboard.

The selected squad count updates with the manager selector. The gold header keeps the live turn independent of whose team is selected. Swipe, arrows, Home and End navigate six managers. The highlighted button scrolls into view. Player details read only revealed picks, with rating, fit and adjusted quality on completed Phase 5 squads.

| Chromium fixture | Phase 5 | Phase 5.1 |
|---|---|---|
| Two picks · six managers | [Before](screens/before-pitch-2.jpg) | [After](screens/after-pitch-2.jpg) |
| Six picks | [Before](screens/before-pitch-6.jpg) | [After](screens/after-pitch-6.jpg) |
| Eleven picks | [Before](screens/before-pitch-11.jpg) | [After](screens/after-pitch-11.jpg) |
| Desktop panel at 1440px | [Before](screens/before-desktop.jpg) | [After](screens/after-desktop.jpg) |
| Expanded player | No interactive tile existed | [390px](screens/after-detail-390.jpg) · [1440px](screens/after-detail-1440.jpg) |

These are panel crops from controlled rendering fixtures. Counts are forced independently of the turn for visual comparison. The complete draft and result interactions use separate live local rooms. The existing lobby has no XI before a draft and Mystery XI has no public spectator role. The results comparison keeps its side-by-side statistics alongside the manager-specific squad display.
