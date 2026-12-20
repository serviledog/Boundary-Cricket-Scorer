export const roleNames = {
  batter: "Batter",
  bowler: "Bowler",
  wicketkeeper: "Wicketkeeper",
};
export const handNames = { right: "Right", left: "Left" };
export const bowlingNames = {
  fast: "Fast",
  medium: "Medium",
  offSpin: "Off spin",
  legSpin: "Leg spin",
  orthodox: "Orthodox spin",
  wristSpin: "Wrist spin",
  other: "Other",
};
export type PlayingDetails = {
  roles?: (keyof typeof roleNames)[];
  battingHand?: keyof typeof handNames;
  bowlingArm?: keyof typeof handNames;
  bowlingStyle?: keyof typeof bowlingNames;
  shirtNumber?: string;
};
export function parsePlayingDetails(v: any): PlayingDetails {
  const result: PlayingDetails = {};
  if (v.roles !== undefined) {
    if (
      !Array.isArray(v.roles) ||
      v.roles.length > 3 ||
      new Set(v.roles).size !== v.roles.length ||
      v.roles.some(
        (r: unknown) => typeof r !== "string" || !Object.hasOwn(roleNames, r),
      )
    )
      throw Error("Invalid playing roles.");
    result.roles = [...v.roles];
  }
  for (const [key, choices] of [
    ["battingHand", handNames],
    ["bowlingArm", handNames],
    ["bowlingStyle", bowlingNames],
  ] as const) {
    if (v[key] !== undefined) {
      if (typeof v[key] !== "string" || !Object.hasOwn(choices, v[key]))
        throw Error("Invalid playing style.");
      (result as any)[key] = v[key];
    }
  }
  if (v.shirtNumber !== undefined) {
    if (typeof v.shirtNumber !== "string" || !/^\d{0,3}$/.test(v.shirtNumber))
      throw Error("Shirt number must be up to three digits.");
    result.shirtNumber = v.shirtNumber;
  }
  return result;
}

export function withPlayerCodes<
  T extends { id: string; schoolId: string; playerCode?: string },
>(
  profiles: T[],
  schools: { id: string; initials: string }[],
  year = new Date().getFullYear(),
): (T & { playerCode: string })[] {
  const reserved = new Set(
    profiles.map((p) => p.playerCode).filter((p): p is string => !!p),
  );
  const used = new Set<string>(),
    next = new Map<string, number>();
  const initialsBySchool = new Map(
    schools.map((s) => [
      s.id,
      s.initials
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 12) || "sch",
    ]),
  );
  return profiles.map((p) => {
    if (p.playerCode && !used.has(p.playerCode)) {
      used.add(p.playerCode);
      return { ...p, playerCode: p.playerCode };
    }
    const prefix = `${initialsBySchool.get(p.schoolId) ?? "sch"}-${String(year).slice(-2)}-`;
    let n = next.get(prefix) ?? 1,
      playerCode = prefix + String(n).padStart(3, "0");
    while (used.has(playerCode) || reserved.has(playerCode)) {
      n++;
      playerCode = prefix + String(n).padStart(3, "0");
    }
    next.set(prefix, n + 1);
    used.add(playerCode);
    return { ...p, playerCode };
  });
}
