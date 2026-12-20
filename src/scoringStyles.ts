import type { Innings, Rules } from "./cricket";
import type { AppearanceStyle } from "./appearance";
export const additionalScoringStyles = ["linework", "scoreboard", "fieldpad"] as const;
export type AdditionalScoringStyle = typeof additionalScoringStyles[number];
export const isAdditionalScoringStyle = (style?: AppearanceStyle): style is AdditionalScoringStyle =>
  additionalScoringStyles.some(candidate => candidate === style);

// Do not promise a number of deliveries when capped or changing over lengths
// mean that completed-over notation is not a fixed count of balls remaining.
export function chaseFacts(s: Innings, rules: Rules, target?: number, pendingRules?: Rules | null) {
  if (target === undefined) return null;
  const needed = Math.max(0, target - s.runs);
  const fixedOvers = !rules.maxDeliveries && !pendingRules &&
    s.overs.every(over => over.ballsPerOver === rules.ballsPerOver && !over.maxDeliveries);
  const balls = fixedOvers && !s.ended
    ? Math.max(0, (rules.overs - s.completedOvers) * rules.ballsPerOver - s.overBalls)
    : null;
  return {
    needed,
    balls,
    requiredRate: balls && needed ? (needed * rules.ballsPerOver / balls).toFixed(2) : null,
  };
}
