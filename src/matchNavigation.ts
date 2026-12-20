export const matchTabs = [
  "Scoring",
  "Scorecard",
  "Overs",
  "Comparison",
  "Balls",
  "Match stars",
] as const;
export type MatchTab = (typeof matchTabs)[number];
// Reserve the side edge for navigation so chart/table and field drags retain their gestures.
export function swipedTab(
  tab: MatchTab,
  dx: number,
  dy: number,
  startX: number,
  width: number,
): MatchTab {
  if (
    Math.abs(dx) < 55 ||
    Math.abs(dx) < Math.abs(dy) * 1.6 ||
    (startX > 24 && startX < width - 24)
  )
    return tab;
  return matchTabs[
    Math.max(
      0,
      Math.min(
        matchTabs.length - 1,
        matchTabs.indexOf(tab) + (dx < 0 ? 1 : -1),
      ),
    )
  ];
}
