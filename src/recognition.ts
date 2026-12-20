import { Event, Match, ReplayState, replay, teamsFor } from "./cricket";
import type { MatchArchive } from "./backups";
import { Library, validDate } from "./rosters";
export const ratingVersion = "concept-1";
export type Performance = {
  key: string;
  playerId: string;
  profileId?: string;
  teamId: string;
  team: string;
  schoolId?: string;
  ageGroup?: number;
  name: string;
  runs: number;
  balls: number;
  outs: number;
  innings: number;
  wickets: number;
  conceded: number;
  overUnits: number;
  legalBalls: number;
  catches: number;
  stumpings: number;
  runOuts: number;
  batBonus: number;
  bowlBonus: number;
  field: number;
  points: number;
  matches: number;
};
export type Award = {
  players: string[];
  note: string;
  fingerprint: string;
  version: string;
};
export type RecognitionSettings = {
  seasons: { id: string; name: string; start: string; end: string }[];
  active: string;
};
export function performanceScore(
  p: Pick<
    Performance,
    | "runs"
    | "wickets"
    | "catches"
    | "stumpings"
    | "runOuts"
    | "batBonus"
    | "bowlBonus"
  >,
) {
  return (
    p.runs +
    20 * p.wickets +
    8 * p.catches +
    10 * p.stumpings +
    10 * p.runOuts +
    p.batBonus +
    p.bowlBonus
  );
}
export function allRoundScore(p: Pick<Performance, "runs" | "wickets">) {
  const bowling = 20 * p.wickets;
  return p.runs && bowling ? (2 * p.runs * bowling) / (p.runs + bowling) : 0;
}
export function matchPerformances(
  match: Match,
  events: Event[],
  existing?: ReplayState,
) {
  const legal: Record<string, number> = {};
  const state =
    existing ??
    replay(match, events, (s, e) => {
      if (
        e.type === "ball" &&
        e.kind !== "wide" &&
        e.kind !== "noBall" &&
        s.current.bowler
      ) {
        const side = teamsFor(s.match, s.index).bowling;
        const k = `${side.id}\0${s.current.bowler}`;
        legal[k] = (legal[k] ?? 0) + 1;
      }
    });
  // An existing replay avoids rerunning the score engine; count legal deliveries from saved overs.
  if (existing)
    for (let i = 0; i < state.innings.length; i++) {
      const side = teamsFor(state.match, i).bowling;
      for (const over of state.innings[i].overs)
        for (const d of over.deliveries) {
          if (!/^(Wd|Nb)/.test(d.label)) {
            const k = `${side.id}\0${d.bowler}`;
            legal[k] = (legal[k] ?? 0) + 1;
          }
        }
    }
  const players: Performance[] = [state.match.home, state.match.away].flatMap(
    (t) =>
      t.players.map((p) => ({
        key: `${t.id}\0${p.id}`,
        playerId: p.id,
        profileId: p.profileId,
        teamId: t.id,
        team: t.name,
        schoolId: t.schoolId,
        ageGroup: t.ageGroup,
        name: p.name,
        runs: 0,
        balls: 0,
        outs: 0,
        innings: 0,
        wickets: 0,
        conceded: 0,
        overUnits: 0,
        legalBalls: legal[`${t.id}\0${p.id}`] ?? 0,
        catches: 0,
        stumpings: 0,
        runOuts: 0,
        batBonus: 0,
        bowlBonus: 0,
        field: 0,
        points: 0,
        matches: 1,
      })),
  );
  let uncredited = 0;
  for (const [i, inn] of state.innings.entries()) {
    const sides = teamsFor(state.match, i),
      bat = players.filter((p) => p.teamId === sides.batting.id),
      bowl = players.filter((p) => p.teamId === sides.bowling.id);
    const batRuns = Object.values(inn.batters).reduce(
        (n, b) => n + b.runs - b.creditedExtras,
        0,
      ),
      batBalls = Object.values(inn.batters).reduce((n, b) => n + b.balls, 0);
    for (const p of bat) {
      const b = inn.batters[p.playerId];
      if (!b) continue;
      p.runs += b.runs - b.creditedExtras;
      p.balls += b.balls;
      p.outs += Number(b.out);
      p.innings++;
      p.batBonus += battingPaceBonus(
        b.runs - b.creditedExtras,
        b.balls,
        batRuns,
        batBalls,
      );
    }
    const teamConceded = Object.values(inn.bowlers).reduce(
        (n, b) => n + b.runs,
        0,
      ),
      teamOvers = Object.values(inn.bowlers).reduce(
        (n, b) => n + b.overUnits,
        0,
      );
    for (const p of bowl) {
      const b = inn.bowlers[p.playerId];
      if (!b) continue;
      p.wickets += b.wickets;
      p.conceded += b.runs;
      p.overUnits += b.overUnits;
      p.bowlBonus += bowlingEconomyBonus(
        b.runs,
        b.overUnits,
        p.legalBalls,
        teamConceded,
        teamOvers,
      );
    }
    for (const b of Object.values(inn.batters)) {
      const d = b.dismissal;
      if (!d || !["Caught", "Stumped", "Run out"].includes(d.kind)) continue;
      const p = bowl.find((p) => p.playerId === d.fielder);
      if (!p) {
        uncredited++;
        continue;
      }
      if (d.kind === "Caught") p.catches++;
      if (d.kind === "Stumped") p.stumpings++;
      if (d.kind === "Run out") p.runOuts++;
    }
  }
  for (const p of players) {
    p.field = 8 * p.catches + 10 * p.stumpings + 10 * p.runOuts;
    p.points = performanceScore(p);
  }
  return {
    state,
    complete: state.index === 1 && state.current.ended,
    players: players.sort(
      (a, b) => b.points - a.points || a.name.localeCompare(b.name),
    ),
    uncredited,
    fingerprint: recognitionFingerprint(match, events),
  };
}
export function awardNeedsReview(
  award: Award | undefined,
  result: ReturnType<typeof matchPerformances>,
) {
  return (
    !!award &&
    (award.fingerprint !== result.fingerprint ||
      award.version !== ratingVersion ||
      !result.complete ||
      award.players.some((k) => !result.players.some((p) => p.key === k)))
  );
}
export function seasonPerformances(
  archives: MatchArchive[],
  library: Library,
  filter: {
    start: string;
    end: string;
    team?: string;
    age?: number;
    overs?: number;
  },
) {
  const totals = new Map<string, Performance>();
  const matches: { id: string; date: string; title: string }[] = [];
  const seen = new Set<string>();
  let included = 0,
    uncredited = 0;
  for (const a of archives) {
    if (seen.has(a.match.id)) continue;
    seen.add(a.match.id);
    if (
      a.match.date < filter.start ||
      a.match.date > filter.end ||
      (filter.overs && a.match.rules.overs !== filter.overs)
    )
      continue;
    const r = matchPerformances(
      a.match,
      a.events.filter((e) => !e.undone).map((e) => e.event),
    );
    if (!r.complete) continue;
    let used = false;
    for (const p of r.players) {
      if (
        (filter.team && p.teamId !== filter.team) ||
        (filter.age && p.ageGroup !== filter.age)
      )
        continue;
      used = true;
      const profile =
        p.profileId ??
        library.profiles.find(
          (q) =>
            q.legacyLinks?.some(
              (l) => l.teamId === p.teamId && l.playerId === p.playerId,
            ) ||
            library.teams.some(
              (t) =>
                t.id === p.teamId &&
                t.players.some(
                  (x) => x.id === p.playerId && x.profileId === q.id,
                ),
            ),
        )?.id;
      const key = profile ? `profile:${profile}` : p.key;
      const old = totals.get(key);
      if (!old) {
        totals.set(key, { ...p, key, profileId: profile });
        continue;
      }
      for (const field of [
        "runs",
        "balls",
        "outs",
        "innings",
        "wickets",
        "conceded",
        "overUnits",
        "legalBalls",
        "catches",
        "stumpings",
        "runOuts",
        "batBonus",
        "bowlBonus",
        "field",
        "points",
        "matches",
      ] as const)
        old[field] += p[field];
    }
    if (used) {
      included++;
      uncredited += r.uncredited;
      matches.push({
        id: a.match.id,
        date: a.match.date,
        title: `${a.match.home.name} vs ${a.match.away.name}`,
      });
    }
  }
  return {
    players: [...totals.values()],
    included,
    uncredited,
    matches: matches.sort((a, b) => b.date.localeCompare(a.date)),
  };
}
export function recognitionPreference(value: unknown): Record<string, Award> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      ([k, v]: [string, any]) =>
        k.length <= 120 &&
        v &&
        Array.isArray(v.players) &&
        v.players.length >= 1 &&
        v.players.length <= 2 &&
        new Set(v.players).size === v.players.length &&
        v.players.every(
          (x: unknown) => typeof x === "string" && x.length <= 260,
        ) &&
        typeof v.note === "string" &&
        v.note.length <= 300 &&
        typeof v.fingerprint === "string" &&
        v.fingerprint.length <= 2000000 &&
        typeof v.version === "string",
    ),
  );
}

export function recognitionFingerprint(match: Match, events: Event[]) {
  let a = 2166136261,
    b = 5381;
  const text = JSON.stringify({ match, events });
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return `${text.length}:${a >>> 0}:${b >>> 0}`;
}
export function validRecognitionSettings(v: any): v is RecognitionSettings {
  return (
    !!v &&
    typeof v.active === "string" &&
    Array.isArray(v.seasons) &&
    v.seasons.length > 0 &&
    v.seasons.length <= 20 &&
    new Set(v.seasons.map((s: any) => s.id)).size === v.seasons.length &&
    v.seasons.every(
      (s: any) =>
        s &&
        typeof s.id === "string" &&
        s.id.length <= 120 &&
        typeof s.name === "string" &&
        s.name.trim().length > 0 &&
        s.name.length <= 60 &&
        typeof s.start === "string" &&
        typeof s.end === "string" &&
        validDate(s.start) &&
        validDate(s.end) &&
        s.start <= s.end,
    ) &&
    v.seasons.some((s: any) => s.id === v.active)
  );
}

export function battingPaceBonus(
  runs: number,
  balls: number,
  teamRuns: number,
  teamBalls: number,
) {
  return balls >= 12 && teamRuns > 0 && teamBalls > 0
    ? Math.min(5, Math.max(0, (runs / balls / (teamRuns / teamBalls) - 1) * 5))
    : 0;
}
export function bowlingEconomyBonus(
  conceded: number,
  overs: number,
  legalBalls: number,
  teamConceded: number,
  teamOvers: number,
) {
  return legalBalls >= 12 && overs > 0 && teamConceded > 0 && teamOvers > 0
    ? Math.min(
        5,
        Math.max(0, (1 - conceded / overs / (teamConceded / teamOvers)) * 5),
      )
    : 0;
}
