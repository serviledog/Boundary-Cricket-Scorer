import { Team } from "./cricket";
import { Library } from "./rosters";
export type TeamGroup = "own" | "other";
export const teamGroup = (team: Team): TeamGroup => team.group ?? "own";
export function teamListLabel(team: Team, library: Library) {
  const school = library.schools.find((s) => s.id === team.schoolId);
  return `${school?.name ?? team.name}${team.ageGroup ? ` - u${team.ageGroup}` : team.customName ? ` - ${team.customName}` : ""}`;
}
export function teamOrder(a: Team, b: Team, library: Library) {
  const schoolName = (t: Team) =>
    library.schools.find((s) => s.id === t.schoolId)?.name ?? t.name;
  return (
    schoolName(a).localeCompare(schoolName(b), undefined, {
      sensitivity: "base",
    }) ||
    (a.ageGroup ?? 0) - (b.ageGroup ?? 0) ||
    (b.seasonYear ?? 0) - (a.seasonYear ?? 0) ||
    a.name.localeCompare(b.name)
  );
}
export function removeTeamMember(team: Team, id: string): Team {
  return {
    ...team,
    players: team.players.filter((p) => p.id !== id),
    captainId: team.captainId === id ? undefined : team.captainId,
  };
}

// Preserve links to old match-player IDs when memberships are removed later.
export function rememberLegacyLinks(library: Library): Library {
  return {
    ...library,
    profiles: library.profiles.map((profile) => {
      const links = new Map(
        (profile.legacyLinks ?? []).map((link) => [
          `${link.teamId}\0${link.playerId}`,
          link,
        ]),
      );
      for (const team of library.teams)
        for (const member of team.players) {
          if (member.profileId === profile.id && member.id !== profile.id)
            links.set(`${team.id}\0${member.id}`, {
              teamId: team.id,
              playerId: member.id,
            });
        }
      return links.size
        ? { ...profile, legacyLinks: [...links.values()] }
        : profile;
    }),
  };
}
