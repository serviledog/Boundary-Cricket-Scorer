import { PlayingDetails, parsePlayingDetails } from "./profileDetails";
import { Team } from "./cricket";
export type School = { id: string; name: string; initials: string };
export type Profile = PlayingDetails & {
  id: string;
  schoolId: string;
  fullName: string;
  dateOfBirth: string | null;
  placeholder: boolean;
  playerCode?: string;
  archived?: boolean;
  legacyLinks?: { teamId: string; playerId: string }[];
};
export type Library = { schools: School[]; profiles: Profile[]; teams: Team[] };
export type RosterFile = Library & {
  format: "boundary-school-rosters";
  version: 1;
  exportedAt: string;
};
export const emptyLibrary = (): Library => ({
  schools: [],
  profiles: [],
  teams: [],
});
export const schoolKey = (name: string) =>
  name.trim().replace(/\s+/g, " ").toLocaleLowerCase();
export const schoolInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((part) => part.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
    .join("")
    .toLocaleUpperCase()
    .slice(0, 12) || "SCH";
export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return (
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
  );
}
export function ageAtYearEnd(dob: string | null, year: number): number | null {
  return dob && validDate(dob) ? year - Number(dob.slice(0, 4)) : null;
}
export const ageLabel = (profile: Profile, year: number) => {
  const age = ageAtYearEnd(profile.dateOfBirth, year);
  return age === null
    ? "Age unknown"
    : age < 8
      ? "Under 8 and younger"
      : age > 18
        ? "Over 18"
        : `Under ${age}`;
};
export function sortedProfiles(profiles: Profile[], year: number) {
  return [...profiles].sort(
    (a, b) =>
      (ageAtYearEnd(a.dateOfBirth, year) ?? 999) -
        (ageAtYearEnd(b.dateOfBirth, year) ?? 999) ||
      a.fullName.localeCompare(b.fullName),
  );
}
export function teamDisplayName(
  school: School,
  ageGroup: number | null | undefined,
  customName: string,
) {
  const division = ageGroup
    ? `Under ${ageGroup}`
    : customName.trim();
  return `${school.name}${division ? ` · ${division}` : ""}`;
}
export function validateProfile(profile: Profile, schools: School[]) {
  parsePlayingDetails(profile);
  if (
    profile.legacyLinks !== undefined &&
    (!Array.isArray(profile.legacyLinks) ||
      profile.legacyLinks.length > 2000 ||
      profile.legacyLinks.some(
        (link) =>
          !link ||
          typeof link.teamId !== "string" ||
          typeof link.playerId !== "string" ||
          !/^[\w.:-]{1,160}$/.test(link.teamId) ||
          !/^[\w.:-]{1,160}$/.test(link.playerId),
      ))
  )
    throw Error("Invalid historical player links.");
  if (profile.archived !== undefined && typeof profile.archived !== "boolean")
    throw Error("Invalid player archive status.");
  if (
    profile.playerCode !== undefined &&
    !/^[a-z0-9]{1,12}-\d{2}-\d{3,6}$/.test(profile.playerCode)
  )
    throw Error("Invalid player ID.");
  if (!profile.id || !profile.fullName.trim() || profile.fullName.length > 160)
    throw Error("Enter the player’s full name (up to 160 characters).");
  if (!schools.some((s) => s.id === profile.schoolId))
    throw Error("Choose a school.");
  if (
    profile.dateOfBirth !== null &&
    (!validDate(profile.dateOfBirth) ||
      profile.dateOfBirth > new Date().toISOString().slice(0, 10) ||
      Number(profile.dateOfBirth.slice(0, 4)) < 1900)
  )
    throw Error("Use a valid date of birth: YYYY-MM-DD, not in the future.");
}
export function validateLibrary(value: Library) {
  const unique = (items: { id: string }[]) => {
    if (new Set(items.map((x) => x.id)).size !== items.length)
      throw Error("The file contains duplicate IDs.");
    for (const item of items)
      if (!/^[\w.:-]{1,160}$/.test(item.id))
        throw Error("Invalid ID in roster file.");
  };
  unique(value.schools);
  unique(value.profiles);
  unique(value.teams);
  for (const school of value.schools)
    if (
      !school.name.trim() ||
      school.name.length > 160 ||
      !school.initials.trim() ||
      school.initials.length > 20
    )
      throw Error("Invalid school name or initials.");
  if (
    new Set(value.schools.map((s) => schoolKey(s.name))).size !==
    value.schools.length
  )
    throw Error("The file contains duplicate school names.");
  for (const p of value.profiles) validateProfile(p, value.schools);
  for (const team of value.teams) {
    if (
      team.group !== undefined &&
      team.group !== "own" &&
      team.group !== "other"
    )
      throw Error("Invalid team group.");
    if (
      team.captainId !== undefined &&
      !team.players.some((p) => p.id === team.captainId)
    )
      throw Error("Captain must belong to the team.");
    if (
      !team.name.trim() ||
      team.name.length > 400 ||
      team.players.length > 100
    )
      throw Error("Invalid team in roster file.");
    if (team.schoolId && !value.schools.some((s) => s.id === team.schoolId))
      throw Error("A team references a missing school.");
    if (
      team.ageGroup !== undefined &&
      (!Number.isInteger(team.ageGroup) ||
        team.ageGroup < 8 ||
        team.ageGroup > 18)
    )
      throw Error("Team age groups must be Under 8–18.");
    if (
      team.seasonYear !== undefined &&
      (!Number.isInteger(team.seasonYear) ||
        team.seasonYear < 1900 ||
        team.seasonYear > 2200)
    )
      throw Error("Invalid season year.");
    unique(team.players);
    const linked = team.players
      .filter((p) => p.profileId)
      .map((p) => p.profileId);
    if (new Set(linked).size !== linked.length)
      throw Error("A player profile is listed twice in the same team.");
    for (const p of team.players) {
      if (!p.name.trim() || p.name.length > 160)
        throw Error("Invalid player name.");
      if (
        p.profileId &&
        !value.profiles.some((profile) => profile.id === p.profileId)
      )
        throw Error("A team references a missing player profile.");
    }
  }
}
export function makeRosterFile(library: Library): RosterFile {
  validateLibrary(library);
  return {
    ...library,
    format: "boundary-school-rosters",
    version: 1,
    exportedAt: new Date().toISOString(),
  };
}
export const utf8Bytes = (text: string) => {
  let size = 0;
  for (const char of text) {
    const point = char.codePointAt(0)!;
    size += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
  }
  return size;
};
export function serializeRosterFile(library: Library): string {
  const text = JSON.stringify(makeRosterFile(library), null, 2);
  if (utf8Bytes(text) > 2_000_000)
    throw Error("Roster file exceeds 2 MB. Export individual teams instead.");
  return text;
}
// Read only explicitly supported fields. Imported text never becomes executable instructions.
export function parseRosterFile(
  text: string,
  maxBytes = 2_000_000,
): RosterFile {
  if (text.length > maxBytes || utf8Bytes(text) > maxBytes)
    throw Error("Roster file is too large (maximum 2 MB).");
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {
    throw Error("Choose a Boundary roster JSON file.");
  }
  if (
    !raw ||
    raw.format !== "boundary-school-rosters" ||
    raw.version !== 1 ||
    !Array.isArray(raw.schools) ||
    !Array.isArray(raw.profiles) ||
    !Array.isArray(raw.teams)
  )
    throw Error("This is not a supported Boundary roster file.");
  if (
    raw.schools.length > 1000 ||
    raw.profiles.length > 10000 ||
    raw.teams.length > 2000
  )
    throw Error("Roster file contains too many records.");
  const str = (v: unknown) => {
    if (typeof v !== "string")
      throw Error("Invalid text field in roster file.");
    return v;
  };
  const result: RosterFile = {
    format: raw.format,
    version: 1,
    exportedAt: str(raw.exportedAt),
    schools: raw.schools.map((s: any) => ({
      id: str(s?.id),
      name: str(s?.name),
      initials: str(s?.initials),
    })),
    profiles: raw.profiles.map((p: any) => {
      if (
        typeof p?.placeholder !== "boolean" ||
        (p.dateOfBirth !== null && typeof p.dateOfBirth !== "string")
      )
        throw Error("Invalid player profile.");
      return {
        id: str(p.id),
        schoolId: str(p.schoolId),
        fullName: str(p.fullName),
        dateOfBirth: p.dateOfBirth,
        placeholder: p.placeholder,
        ...parsePlayingDetails(p),
        ...(p.legacyLinks !== undefined ? { legacyLinks: p.legacyLinks } : {}),
        ...(p.archived !== undefined ? { archived: p.archived } : {}),
        ...(p.playerCode !== undefined
          ? { playerCode: str(p.playerCode) }
          : {}),
      };
    }),
    teams: raw.teams.map((t: any) => {
      if (!Array.isArray(t?.players)) throw Error("Invalid team roster.");
      return {
        id: str(t.id),
        name: str(t.name),
        ...(t.schoolId !== undefined ? { schoolId: str(t.schoolId) } : {}),
        ...(t.ageGroup !== undefined ? { ageGroup: t.ageGroup } : {}),
        ...(t.seasonYear !== undefined ? { seasonYear: t.seasonYear } : {}),
        ...(t.customName !== undefined
          ? { customName: str(t.customName) }
          : {}),
        ...(t.group !== undefined ? { group: t.group } : {}),
        ...(t.captainId !== undefined ? { captainId: str(t.captainId) } : {}),
        players: t.players.map((p: any) => ({
          id: str(p?.id),
          name: str(p?.name),
          ...(p.profileId !== undefined ? { profileId: str(p.profileId) } : {}),
        })),
      };
    }),
  };
  validateLibrary(result);
  return result;
}
const canonical = (value: any): any =>
  Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, canonical(value[key])]),
        )
      : value;
const sameRecord = (a: unknown, b: unknown) =>
  JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
export type ImportPlan = {
  library: Library;
  added: { schools: number; profiles: number; teams: number };
  conflicts: { kind: string; id: string; existing: string; incoming: string }[];
};
export function planImport(
  existing: Library,
  incoming: RosterFile,
  replaceConflicts = false,
): ImportPlan {
  validateLibrary(existing);
  validateLibrary(incoming);
  const library: Library = JSON.parse(JSON.stringify(existing));
  const added = { schools: 0, profiles: 0, teams: 0 };
  const conflicts: ImportPlan["conflicts"] = [];
  const schoolIds = new Map<string, string>();
  for (const school of incoming.schools) {
    const sameId = library.schools.find((s) => s.id === school.id),
      sameName = library.schools.find(
        (s) => schoolKey(s.name) === schoolKey(school.name),
      );
    if (sameId && sameName && sameId.id !== sameName.id)
      throw Error(
        "A school ID conflicts with a different saved school. Rename or correct the source list first.",
      );
    const found = sameId ?? sameName;
    if (found) {
      schoolIds.set(school.id, found.id);
      if (sameId && !sameRecord(sameId, school)) {
        conflicts.push({
          kind: "School",
          id: school.id,
          existing: found.name,
          incoming: school.name,
        });
        if (replaceConflicts) Object.assign(found, school);
      }
    } else {
      library.schools.push({ ...school });
      schoolIds.set(school.id, school.id);
      added.schools++;
    }
  }
  const merge = <T extends { id: string }>(
    items: T[],
    values: T[],
    kind: string,
    key: "profiles" | "teams",
    name: (item: T) => string,
  ) => {
    for (const item of values) {
      const i = items.findIndex((p) => p.id === item.id);
      if (i < 0) {
        items.push(item);
        added[key]++;
      } else if (!sameRecord(items[i], item)) {
        conflicts.push({
          kind,
          id: item.id,
          existing: name(items[i]),
          incoming: name(item),
        });
        if (replaceConflicts) items[i] = item;
      }
    }
  };
  merge(
    library.profiles,
    incoming.profiles.map((p) => ({
      ...p,
      schoolId: schoolIds.get(p.schoolId)!,
    })),
    "Player profile",
    "profiles",
    (p) => p.fullName,
  );
  merge(
    library.teams,
    incoming.teams.map((t) => ({
      ...t,
      ...(t.schoolId ? { schoolId: schoolIds.get(t.schoolId)! } : {}),
      players: t.players.map((p) => ({ ...p })),
    })),
    "Team",
    "teams",
    (t) => t.name,
  );
  validateLibrary(library);
  return { library, added, conflicts };
}
export function exportScope(library: Library, teamId?: string): Library {
  if (!teamId) return library;
  const team = library.teams.find((t) => t.id === teamId);
  if (!team) throw Error("Choose a team.");
  const profiles = library.profiles.filter((p) =>
    team.players.some((member) => member.profileId === p.id),
  );
  const schoolIds = new Set(
    [team.schoolId, ...profiles.map((p) => p.schoolId)].filter(Boolean),
  );
  return {
    schools: library.schools.filter((s) => schoolIds.has(s.id)),
    profiles,
    teams: [team],
  };
}
