import { Team } from "./cricket";
import { School, schoolInitials } from "./rosters";
export function teamLabels(team: Team, schools: School[]) {
  const school = schools.find((s) => s.id === team.schoolId);
  const full = school?.name ?? team.name.split(" · ")[0];
  return {
    full,
    short: `${school?.initials ?? schoolInitials(full)}${team.ageGroup ? ` u${team.ageGroup}` : team.customName ? ` ${team.customName}` : ""}`,
  };
}
