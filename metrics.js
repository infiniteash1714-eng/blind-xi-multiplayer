const groups = {
  attack:
    "goals assists ga goalsNonPen xG npxG xAG shots shotsOnTarget sotPct avgShotDist",
  passing:
    "passesCmp passesAtt passCmpPct progressivePasses keyPasses passesIntoBox throughBalls crosses xA shotCreatingActions goalCreatingActions",
  defense:
    "touches touchesInBox takeOnsAtt takeOnsSucc takeOnPct carries progressiveCarries progressivePassesRec miscontrols dispossessed tackles tacklesWon blocks interceptions tacklesPlusInt clearances errorsLeadingToGoal aerialsWon aerialWinPct recoveries",
  keeper:
    "goalsAgainst saves savePct cleanSheets cleanSheetPct pkFaced pkSaved psxG",
  misc: "yellowCards redCards foulsCommitted foulsDrawn offsides pkWon pkConceded",
};
for (const k in groups) groups[k] = groups[k].split(" ");
const keys = Object.values(groups).flat();
const normalize = (s) =>
  s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ø", "o")
    .replaceAll("đ", "d")
    .replaceAll("ł", "l")
    .replaceAll("ı", "i")
    .replaceAll("ß", "ss")
    .replace(/\s+/g, " ");
const applicable = (p) =>
  p.primaryRole === "GK"
    ? groups.keeper
    : keys.filter((k) => !groups.keeper.includes(k));
module.exports = { groups, keys, normalize, applicable };
