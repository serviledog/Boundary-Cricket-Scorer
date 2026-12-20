import { recognitionPreference, validRecognitionSettings } from "./recognition";
import { styleNames, appearanceAccents } from "./appearance";
import { isTextScale } from "./fontScale";
import {
  themeNames,
  accentNames,
  foregroundNames,
  colorRoles,
  isHexColor,
} from "./display";
import {
  BetweenBallKind,
  Delivery,
  Event,
  Match,
  Player,
  Rules,
  Team,
  deliveryDismissals,
  endReasons,
  replay,
  validateEvent,
  validateRules,
} from "./cricket";
import {
  Library,
  parseRosterFile,
  planImport,
  validateLibrary,
  validDate,
  utf8Bytes,
} from "./rosters";
import { validateMatchDefaults } from "./matchDefaults";
export type Revision = {
  createdAt: string;
  reason: string;
  previous: Event[];
  revised: Event[];
};
export type MatchArchive = {
  match: Match;
  events: { event: Event; undone: boolean }[];
  /** Correction audit trail. Optional so older backups (and older app versions) stay compatible. */
  revisions?: Revision[];
};
export type Backup = {
  format: "boundary-school-backup";
  version: 1;
  scope: "match" | "full";
  exportedAt: string;
  library: Library | null;
  matches: MatchArchive[];
  preferences: { key: string; value: unknown }[];
};
export type RestoreOptions = {
  replaceRosterDetails: boolean;
  restorePreferences: boolean;
};
export type RestorePlan = {
  library: Library;
  matches: MatchArchive[];
  preferences: Backup["preferences"];
  addedMatches: number;
  copiedMatches: number;
  skippedMatches: number;
  rosterConflicts: number;
  addedProfiles: number;
};
/** Revisions are audit notes: two archives with the same match and events are the same match. */
const scoring = (v: any) =>
  v && typeof v === "object" && "events" in v ? { match: v.match, events: v.events } : v;
const same = (a: unknown, b: unknown): boolean =>
  JSON.stringify(canonical(scoring(a))) === JSON.stringify(canonical(scoring(b)));
const canonical = (v: any): any =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, canonical(v[k])]),
        )
      : v;
const str = (v: any, max = 160): string => {
  if (typeof v !== "string" || v.length > max)
    throw Error("Invalid text in backup.");
  return v;
};
const id = (v: any): string => {
  const s = str(v);
  if (!/^[\w.:-]{1,160}$/.test(s)) throw Error("Invalid ID in backup.");
  return s;
};
const bool = (v: any): boolean => {
  if (typeof v !== "boolean") throw Error("Invalid boolean in backup.");
  return v;
};
const number = (v: any): number => {
  if (typeof v !== "number" || !Number.isFinite(v))
    throw Error("Invalid number in backup.");
  return v;
};
function rules(v: any): Rules {
  if (!v || typeof v !== "object") throw Error("Missing match rules.");
  const r: Rules = {
    overs: number(v.overs),
    ballsPerOver: number(v.ballsPerOver),
    wicketLimit: number(v.wicketLimit),
    widePenalty: number(v.widePenalty),
    noBallPenalty: number(v.noBallPenalty),
    widesCount: bool(v.widesCount),
    noBallsCount: bool(v.noBallsCount),
  };
  if (v.maxDeliveries !== undefined) r.maxDeliveries = number(v.maxDeliveries);
  if (v.maxBowlerOvers !== undefined)
    r.maxBowlerOvers = number(v.maxBowlerOvers);
  for (const key of [
    "wideBallsFaced",
    "creditWides",
    "creditNoBalls",
    "creditByes",
    "creditLegByes",
    "wagonWheel",
  ] as const)
    if (v[key] !== undefined) r[key] = bool(v[key]);
  validateRules(r);
  return r;
}
const player = (v: any): Player => ({
  id: id(v?.id),
  name: str(v?.name),
  ...(v.profileId !== undefined ? { profileId: id(v.profileId) } : {}),
});
function team(v: any): Team {
  if (!v || !Array.isArray(v.players) || v.players.length > 100)
    throw Error("Invalid match squad.");
  const t: Team = {
    id: id(v.id),
    name: str(v.name, 400),
    players: v.players.map(player),
  };
  if (
    !t.name.trim() ||
    new Set(t.players.map((p) => p.id)).size !== t.players.length ||
    t.players.some((p) => !p.name.trim())
  )
    throw Error("Invalid squad names or duplicate IDs.");
  if (v.schoolId !== undefined) t.schoolId = id(v.schoolId);
  if (v.group !== undefined) {
    if (v.group !== "own" && v.group !== "other")
      throw Error("Invalid team group.");
    t.group = v.group;
  }
  if (v.captainId !== undefined) {
    t.captainId = str(v.captainId);
    if (!t.players.some((p) => p.id === t.captainId))
      throw Error("Captain must belong to the team.");
  }
  if (v.customName !== undefined) t.customName = str(v.customName);
  if (v.ageGroup !== undefined) {
    t.ageGroup = number(v.ageGroup);
    if (!Number.isInteger(t.ageGroup) || t.ageGroup < 8 || t.ageGroup > 18)
      throw Error("Invalid age group.");
  }
  if (v.seasonYear !== undefined) {
    t.seasonYear = number(v.seasonYear);
    if (
      !Number.isInteger(t.seasonYear) ||
      t.seasonYear < 1900 ||
      t.seasonYear > 2200
    )
      throw Error("Invalid season.");
  }
  return t;
}
function match(v: any): Match {
  if (!v) throw Error("Missing match.");
  const m: Match = {
    id: id(v.id),
    ...(v.name !== undefined ? { name: str(v.name, 300) } : {}),
    home: team(v.home),
    away: team(v.away),
    date: str(v.date, 10),
    venue: str(v.venue, 300),
    ballType: str(v.ballType, 50),
    toss: id(v.toss),
    decision: v.decision,
    rules: rules(v.rules),
  };
  if (
    !validDate(m.date) ||
    m.home.id === m.away.id ||
    ![m.home.id, m.away.id].includes(m.toss) ||
    !["bat", "bowl"].includes(m.decision)
  )
    throw Error("Invalid match setup.");
  return m;
}
function event(v: any): Event {
  switch (v?.type) {
    case "open":
      return {
        type: v.type,
        striker: id(v.striker),
        nonStriker: id(v.nonStriker),
        bowler: id(v.bowler),
      };
    case "bowler":
    case "batter":
    case "face":
      return { type: v.type, player: id(v.player) };
    case "replaceBatter":
      if (!["striker", "nonStriker"].includes(v.slot))
        throw Error("Invalid batter position.");
      return { type: v.type, slot: v.slot, player: id(v.player) };
    case "dismissal":
      if (
        !(
          [
            "Timed out",
            "Run out (non-striker before delivery)",
            "Retired out",
            "Retired not out",
            "Retired hurt",
          ] as BetweenBallKind[]
        ).includes(v.kind)
      )
        throw Error("Unknown incident.");
      return { type: v.type, kind: v.kind, player: id(v.player) };
    case "player":
      return { type: v.type, team: id(v.team), player: player(v.player) };
    case "rules":
      return { type: v.type, rules: rules(v.rules) };
    case "end":
      if (v.reason === undefined) return { type: v.type };
      if (!endReasons.includes(v.reason)) throw Error("Unknown innings end reason.");
      return { type: v.type, reason: v.reason };
    case "swap":
    case "endOver":
    case "innings":
      return { type: v.type };
    case "ball": {
      if (!["run", "wide", "noBall", "bye", "legBye"].includes(v.kind))
        throw Error("Unknown delivery type.");
      const e: Delivery = { type: "ball", kind: v.kind, runs: number(v.runs) };
      if (v.shot !== undefined) {
        if (
          !v.shot ||
          (v.shot.hand !== undefined &&
            !["left", "right"].includes(v.shot.hand))
        )
          throw Error("Invalid shot direction.");
        const x = number(v.shot.x),
          y = number(v.shot.y);
        if (Math.hypot(x, y) > 1.000001)
          throw Error("Shot direction outside field.");
        e.shot = { x, y, ...(v.shot.hand ? { hand: v.shot.hand } : {}) };
      }
      if (!Number.isInteger(e.runs) || e.runs < 0 || e.runs > 20)
        throw Error("Invalid delivery runs.");
      if (v.source !== undefined) {
        if (!["bat", "bye", "legBye"].includes(v.source))
          throw Error("Invalid run source.");
        e.source = v.source;
      }
      if (v.boundary !== undefined) e.boundary = bool(v.boundary);
      if (v.wicket !== undefined) {
        const w = v.wicket;
        if (!deliveryDismissals.includes(w?.kind))
          throw Error("Unknown dismissal.");
        e.wicket = {
          player: id(w.player),
          kind: w.kind,
          nextStriker: w.nextStriker === null ? null : id(w.nextStriker),
          nextNonStriker:
            w.nextNonStriker === null ? null : id(w.nextNonStriker),
          ...(w.fielder !== undefined ? { fielder: id(w.fielder) } : {}),
          ...(w.deferReplacement !== undefined
            ? { deferReplacement: bool(w.deferReplacement) }
            : {}),
        };
      }
      return e;
    }
    default:
      throw Error("Unknown scoring event in backup.");
  }
}
export function parseBackup(text: string): Backup {
  if (text.length > 25_000_000 || utf8Bytes(text) > 25_000_000)
    throw Error("Backup exceeds 25 MB. Export individual matches instead.");
  let v: any;
  try {
    v = JSON.parse(text);
  } catch {
    throw Error("Choose a Boundary match or full-backup JSON file.");
  }
  if (
    v?.format !== "boundary-school-backup" ||
    v.version !== 1 ||
    !["match", "full"].includes(v.scope) ||
    !Array.isArray(v.matches) ||
    !Array.isArray(v.preferences)
  )
    throw Error(
      "Unsupported Boundary backup file. Roster-only files belong in My Teams.",
    );
  if (v.matches.length > 2000 || v.preferences.length > 100)
    throw Error("Backup contains too many records.");
  let eventCount = 0;
  const matches: MatchArchive[] = v.matches.map((item: any) => {
    const m = match(item?.match);
    if (!Array.isArray(item.events)) throw Error("Missing event history.");
    eventCount += item.events.length;
    if (eventCount > 200_000)
      throw Error("Backup contains too many scoring events.");
    const events = item.events.map((row: any) => ({
      event: event(row?.event),
      undone: bool(row?.undone),
    }));
    if (item.revisions === undefined) return { match: m, events };
    if (!Array.isArray(item.revisions) || item.revisions.length > 500)
      throw Error("Invalid correction history.");
    const revisions: Revision[] = item.revisions.map((r: any) => {
      if (!Array.isArray(r?.previous) || !Array.isArray(r?.revised))
        throw Error("Invalid correction history.");
      eventCount += r.previous.length + r.revised.length;
      if (eventCount > 200_000)
        throw Error("Backup contains too many scoring events.");
      return {
        createdAt: str(r.createdAt, 80),
        reason: str(r.reason, 600),
        previous: r.previous.map(event),
        revised: r.revised.map(event),
      };
    });
    return { match: m, events, revisions };
  });
  if (new Set(matches.map((a) => a.match.id)).size !== matches.length)
    throw Error("Duplicate match IDs in backup.");
  const preferences: Backup["preferences"] = v.preferences.map((p: any) => ({
    key: str(p?.key, 80),
    value: p.value,
  }));
  if (new Set(preferences.map((p) => p.key)).size !== preferences.length)
    throw Error("Duplicate settings in backup.");
  for (const p of preferences) {
    if (p.key.startsWith("live"))
      throw Error(
        "Device-specific live publishing settings cannot be restored from a backup.",
      );
    if (!/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(p.key) || p.value === undefined)
      throw Error("Invalid saved preference.");
    if (
      p.key === "recognitionAwards" &&
      JSON.stringify(recognitionPreference(p.value)) !== JSON.stringify(p.value)
    )
      throw Error("Invalid match awards.");
    if (p.key === "recognitionSeasons" && !validRecognitionSettings(p.value))
      throw Error("Invalid recognition seasons.");
    if (
      p.key === "recognitionExcluded" &&
      (!Array.isArray(p.value) ||
        p.value.some((v: any) => typeof v !== "string" || v.length > 120))
    )
      throw Error("Invalid recognition exclusions.");
    if (p.key === "display") {
      if (!Object.hasOwn(themeNames, (p.value as any)?.theme ?? ""))
        throw Error("Invalid display settings.");
      if (
        (p.value as any).style !== undefined &&
        !Object.hasOwn(styleNames, (p.value as any).style)
      )
        throw Error("Invalid appearance style.");
      if ((p.value as any).customAccent !== undefined && !Object.hasOwn(appearanceAccents, (p.value as any).customAccent))
        throw Error("Invalid custom accent colour.");
      bool((p.value as any).zero);
      for (const key of ["menuScale", "scoreScale"])
        if (
          (p.value as any)[key] !== undefined &&
          !isTextScale((p.value as any)[key])
        )
          throw Error("Invalid text size in display settings.");
      if (
        (p.value as any).accent !== undefined &&
        !Object.hasOwn(accentNames, (p.value as any).accent)
      )
        throw Error("Invalid accent colour.");
    }
    if (p.key === "display") {
      const d = p.value as any;
      if (
        d.foreground !== undefined &&
        !Object.hasOwn(foregroundNames, d.foreground)
      )
        throw Error("Invalid foreground colour.");
      if (d.advanced !== undefined && typeof d.advanced !== "boolean")
        throw Error("Invalid advanced display settings.");
      if (d.customColors !== undefined) {
        if (
          !d.customColors ||
          typeof d.customColors !== "object" ||
          Array.isArray(d.customColors)
        )
          throw Error("Invalid custom colours.");
        for (const [role, value] of Object.entries(d.customColors))
          if (!Object.hasOwn(colorRoles, role) || !isHexColor(value))
            throw Error("Invalid custom colour.");
      }
    }
    if (p.key === "matchDefaults") {
      const x = p.value as any;
      const r = rules(x?.rules);
      if (!["Leather", "Tennis", "Other"].includes(x.ballType))
        throw Error("Invalid default ball type.");
      validateMatchDefaults({ ...x, rules: r });
    }
    if (
      p.key === "lastMatch" &&
      p.value !== null &&
      !matches.some((a) => a.match.id === p.value)
    )
      throw Error("Last-match setting references a missing match.");
  }
  const library =
    v.library === null
      ? null
      : parseRosterFile(
          JSON.stringify({
            ...v.library,
            format: "boundary-school-rosters",
            version: 1,
            exportedAt: v.exportedAt,
          }),
          25_000_000,
        );
  if (
    (v.scope === "full" && !library) ||
    (v.scope === "match" &&
      (matches.length !== 1 || library !== null || preferences.length))
  )
    throw Error("Invalid backup scope.");
  for (const archive of matches) validateArchive(archive);
  return {
    format: v.format,
    version: 1,
    scope: v.scope,
    exportedAt: str(v.exportedAt, 80),
    library: library
      ? {
          schools: library.schools,
          profiles: library.profiles,
          teams: library.teams,
        }
      : null,
    matches,
    preferences,
  };
}
// Replay validates each active event against its state in one pass; undone audit rows are retained.
export function validateArchive(archive: MatchArchive) {
  replay(
    archive.match,
    archive.events.filter((row) => !row.undone).map((row) => row.event),
    (state, event) => validateEvent(archive.match, [], event, state),
  );
}
export function serializeBackup(value: Backup): string {
  // Parsing validates all exported shapes too. Audit events remain in their original order.
  const text = JSON.stringify(value);
  parseBackup(text);
  return text;
}
const hash = (value: unknown) => {
  let n = 2166136261;
  for (const char of JSON.stringify(canonical(value)))
    n = Math.imul(n ^ char.charCodeAt(0), 16777619);
  return (n >>> 0).toString(36);
};
export function planRestore(
  existing: Backup,
  incoming: Backup,
  options: RestoreOptions,
): RestorePlan {
  const base = existing.library ?? { schools: [], profiles: [], teams: [] };
  const roster = incoming.library
    ? planImport(
        base,
        {
          ...incoming.library,
          format: "boundary-school-rosters",
          version: 1,
          exportedAt: incoming.exportedAt,
        },
        options.replaceRosterDetails,
      )
    : null;
  const library = roster?.library ?? base;
  validateLibrary(library);
  const matches: MatchArchive[] = [],
    all = [...existing.matches];
  let copiedMatches = 0,
    skippedMatches = 0;
  const mapping = new Map<string, string>();
  for (const original of incoming.matches) {
    const found = all.find((a) => a.match.id === original.match.id);
    if (found && same(found, original)) {
      skippedMatches++;
      mapping.set(original.match.id, found.match.id);
      continue;
    }
    let candidate = original;
    if (found) {
      const baseId = `restore-${original.match.id.slice(0, 90)}-${hash(original)}`;
      let name = baseId,
        suffix = 1;
      while (
        all.some(
          (a) =>
            a.match.id === name &&
            !same(
              { ...a, match: { ...a.match, id: original.match.id } },
              original,
            ),
        )
      )
        name = `${baseId}-${suffix++}`;
      const previous = all.find((a) => a.match.id === name);
      if (previous) {
        skippedMatches++;
        mapping.set(original.match.id, name);
        continue;
      }
      candidate = { ...original, match: { ...original.match, id: name } };
      copiedMatches++;
    }
    matches.push(candidate);
    all.push(candidate);
    mapping.set(original.match.id, candidate.match.id);
  }
  const preferences = options.restorePreferences
    ? incoming.preferences.map((p) =>
        p.key === "recognitionAwards"
          ? {
              ...p,
              value: Object.fromEntries(
                Object.entries(recognitionPreference(p.value)).map(
                  ([id, award]) => [mapping.get(id) ?? id, award],
                ),
              ),
            }
          : p.key === "recognitionExcluded"
            ? {
                ...p,
                value: (p.value as string[]).map((id) => mapping.get(id) ?? id),
              }
            : p.key === "lastMatch" && typeof p.value === "string"
              ? { ...p, value: mapping.get(p.value) ?? p.value }
              : p,
      )
    : [];
  return {
    library,
    matches,
    preferences,
    addedMatches: matches.length,
    copiedMatches,
    skippedMatches,
    rosterConflicts: roster?.conflicts.length ?? 0,
    addedProfiles: roster?.added.profiles ?? 0,
  };
}
