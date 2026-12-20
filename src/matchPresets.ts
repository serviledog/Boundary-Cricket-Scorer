import { Rules, defaultRules } from "./cricket";
export const matchPresets = [
  { name: "T10", overs: 10 },
  { name: "T20", overs: 20 },
  { name: "30 overs", overs: 30 },
  { name: "40 overs", overs: 40 },
  { name: "50 overs", overs: 50 },
];
/** Basic scoring presets, not a claim to implement full competition regulations. */
export function presetRules(
  current: Rules,
  overs: number,
  players: number,
): Rules {
  return {
    ...defaultRules,
    overs,
    wicketLimit: Math.min(10, players - 1),
    wagonWheel: current.wagonWheel,
  };
}
