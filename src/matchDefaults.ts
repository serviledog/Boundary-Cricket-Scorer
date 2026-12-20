import { defaultRules, Rules, validateRules } from "./cricket";
export type MatchDefaults = {
  rules: Rules;
  playersPerSide: number;
  ballType: "Leather" | "Tennis" | "Other";
};
export const initialMatchDefaults: MatchDefaults = {
  rules: { ...defaultRules },
  playersPerSide: 11,
  ballType: "Leather",
};
export function validateMatchDefaults(value: MatchDefaults) {
  validateRules(value.rules);
  if (
    !Number.isInteger(value.playersPerSide) ||
    value.playersPerSide < 2 ||
    value.playersPerSide > 30
  )
    throw Error("Choose 2–30 players per side.");
  if (value.rules.wicketLimit >= value.playersPerSide)
    throw Error("Wicket limit must be below the players per side.");
}
