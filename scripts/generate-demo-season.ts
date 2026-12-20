import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Backup, serializeBackup } from "../src/backups";
import {
  defaultRules,
  Event,
  Match,
  Player,
  replay,
  Team,
  teamsFor,
  validateEvent,
} from "../src/cricket";
import { Library, Profile, School } from "../src/rosters";
import { matchPerformances } from "../src/recognition";

const schools: School[] = [
  { id: "demo-school-hillcrest", name: "Hillcrest Primary", initials: "HP" },
  { id: "demo-school-lakeside", name: "Lakeside Academy", initials: "LA" },
  { id: "demo-school-riverbend", name: "Riverbend Preparatory", initials: "RP" },
];

const names: Record<string, string[]> = {
  "hillcrest-u11": ["Aiden Naidoo", "Ben Jacobs", "Caleb Mthembu", "Daniel Smith", "Ethan Ndlovu", "Finn Botha", "Gabriel Dlamini", "Hugo van Wyk"],
  "lakeside-u11": ["Isaac Khumalo", "James Pillay", "Kai Williams", "Liam Nkosi", "Mason Reddy", "Noah Zulu", "Oliver Brown", "Peter Mokoena"],
  "riverbend-u11": ["Ryan Daniels", "Samuel Cele", "Thomas Govender", "Uriel Mkhize", "Victor Moodley", "William Jones", "Xander Sithole", "Yusuf Patel"],
  "hillcrest-u13": ["Aaron Adams", "Blake Kumalo", "Connor Naicker", "David Luthuli", "Emile Fourie", "Farai Moyo", "George Ntuli", "Hamish King"],
};

const teamInfo = [
  ["hillcrest-u11", "demo-school-hillcrest", "Hillcrest Primary · Under 11", 11, "own"],
  ["lakeside-u11", "demo-school-lakeside", "Lakeside Academy · Under 11", 11, "other"],
  ["riverbend-u11", "demo-school-riverbend", "Riverbend Preparatory · Under 11", 11, "other"],
  ["hillcrest-u13", "demo-school-hillcrest", "Hillcrest Primary · Under 13", 13, "own"],
] as const;

const profiles: Profile[] = [];
const teams: Team[] = teamInfo.map(([id, schoolId, name, ageGroup, group]) => {
  const players: Player[] = names[id].map((name, i) => {
    const profileId = `demo-profile-${id}-${i + 1}`;
    profiles.push({
      id: profileId,
      schoolId,
      fullName: name,
      dateOfBirth: `${2026 - ageGroup}-${String((i % 9) + 1).padStart(2, "0")}-${String(3 + i * 2).padStart(2, "0")}`,
      placeholder: false,
      roles: i < 3 ? ["batter"] : i < 6 ? ["bowler"] : ["batter", "bowler"],
      battingHand: i % 4 === 1 ? "left" : "right",
      ...(i >= 3 ? { bowlingArm: i % 3 === 0 ? "left" as const : "right" as const, bowlingStyle: i % 2 ? "medium" as const : "offSpin" as const } : {}),
      shirtNumber: String(i + 1),
    });
    return { id: `${id}-p${i + 1}`, name, profileId };
  });
  return { id: `demo-team-${id}`, name, schoolId, ageGroup, seasonYear: 2026, customName: "", group, captainId: players[0].id, players };
});

const library: Library = { schools, profiles, teams };
const byId = (id: string) => teams.find((team) => team.id === `demo-team-${id}`)!;

type InningsPlan = {
  runs: number[];
  wicketBalls: number[];
  wicketKinds?: ("Caught" | "Bowled" | "Stumped" | "LBW")[];
  wides?: number[];
};

function append(match: Match, events: Event[], event: Event) {
  validateEvent(match, events, event);
  events.push(event);
}

function playInnings(match: Match, events: Event[], plan: InningsPlan, second: boolean) {
  let state = replay(match, events);
  if (second) append(match, events, { type: "innings" });
  state = replay(match, events);
  const sides = teamsFor(match, state.index);
  append(match, events, {
    type: "open",
    striker: sides.batting.players[0].id,
    nonStriker: sides.batting.players[1].id,
    bowler: sides.bowling.players[3].id,
  });
  let incoming = 2;
  for (let i = 0; i < plan.runs.length; i++) {
    state = replay(match, events);
    // A chase can finish before every planned delivery has been needed.
    if (state.current.ended) break;
    if (state.current.needsBowler) {
      const next = sides.bowling.players[3 + (state.current.completedOvers % 3)].id;
      append(match, events, { type: "bowler", player: next });
      state = replay(match, events);
    }
    if (plan.wides?.includes(i)) append(match, events, { type: "ball", kind: "wide", runs: 1 });
    state = replay(match, events);
    const wicketIndex = plan.wicketBalls.indexOf(i);
    if (wicketIndex >= 0 && incoming < sides.batting.players.length) {
      const dismissed = state.current.striker!;
      const kind = plan.wicketKinds?.[wicketIndex] ?? "Caught";
      const event: Event = {
        type: "ball",
        kind: "run",
        runs: 0,
        wicket: {
          player: dismissed,
          kind,
          nextStriker: sides.batting.players[incoming].id,
          nextNonStriker: state.current.nonStriker,
          ...(kind === "Caught" || kind === "Stumped" ? { fielder: sides.bowling.players[6 + (wicketIndex % 2)].id } : {}),
        },
      };
      append(match, events, event);
      incoming++;
    } else {
      const runs = plan.runs[i];
      append(match, events, {
        type: "ball",
        kind: "run",
        runs,
        ...(runs === 4 || runs === 6 ? { boundary: true } : {}),
        ...(runs > 0 ? { shot: { x: Math.cos(i * 1.37) * 0.72, y: Math.sin(i * 1.37) * 0.72, hand: "right" } } : {}),
      });
    }
  }
  if (!replay(match, events).current.ended)
    append(match, events, { type: "end" });
}

const plans: [string, string, string, InningsPlan, InningsPlan][] = [
  ["2026-02-07", "hillcrest-u11", "lakeside-u11", { runs: [4,1,0,2,1,4,0,1,2,0,4,1,1,0,2,4,0,1,1,2,0,4,1,2], wicketBalls: [6,14], wicketKinds: ["Caught","Bowled"], wides: [3] }, { runs: [1,0,2,4,0,1,0,1,2,0,1,4,0,0,2,1,0,1,2,0,1,0,4,1], wicketBalls: [4,12,20], wicketKinds: ["LBW","Caught","Stumped"] }],
  ["2026-03-01", "riverbend-u11", "hillcrest-u11", { runs: [1,2,0,4,1,0,2,1,0,1,4,0,1,2,1,0,4,1,0,2,1,1,0,4], wicketBalls: [8,18], wicketKinds: ["Caught","LBW"] }, { runs: [4,1,2,0,4,1,1,2,4,0,1,4,2,1,0,4,1,2,0,1,4,1,2,1], wicketBalls: [10], wicketKinds: ["Bowled"], wides: [7] }],
  ["2026-03-21", "lakeside-u11", "riverbend-u11", { runs: [0,1,0,2,4,0,1,1,0,4,1,0,2,1,0,1,4,0,2,1,0,1,2,0], wicketBalls: [2,11,19], wicketKinds: ["Caught","Stumped","Bowled"], wides: [15] }, { runs: [2,1,4,0,1,2,0,4,1,1,2,0,4,1,0,2,1,4,0,1,2,1,0,4], wicketBalls: [7], wicketKinds: ["Caught"] }],
  ["2026-04-18", "hillcrest-u11", "riverbend-u11", { runs: [6,1,4,2,0,1,4,1,2,4,0,1,1,4,2,0,4,1,2,1,4,0,1,2], wicketBalls: [12], wicketKinds: ["Caught"] }, { runs: [1,0,1,2,0,4,1,0,2,1,0,1,4,0,1,2,0,1,1,0,2,1,0,4], wicketBalls: [5,13,21], wicketKinds: ["Bowled","Caught","LBW"] }],
  ["2026-05-09", "lakeside-u11", "hillcrest-u11", { runs: [2,4,1,0,1,4,0,2,1,0,4,1,2,1,0,4,1,0,2,4,1,0,1,2], wicketBalls: [9,17], wicketKinds: ["Caught","Stumped"] }, { runs: [1,1,0,4,2,0,1,4,1,0,2,1,0,4,1,2,0,1,4,0,2,1,1,0], wicketBalls: [6,15], wicketKinds: ["Bowled","Caught"], wides: [12] }],
  ["2026-06-13", "riverbend-u11", "lakeside-u11", { runs: [4,0,2,1,0,4,1,2,0,1,4,0,2,1,1,0,4,2,0,1,1,4,0,2], wicketBalls: [7,16], wicketKinds: ["LBW","Caught"] }, { runs: [1,2,0,1,4,0,2,1,0,4,1,2,0,1,4,1,0,2,1,4,0,1,2,1], wicketBalls: [10,22], wicketKinds: ["Caught","Bowled"], wides: [5] }],
  ["2026-07-25", "hillcrest-u13", "lakeside-u11", { runs: [4,2,1,6,0,4,1,2,4,1,0,2,1,4,6,0,1,2,4,1,0,4,2,1], wicketBalls: [11], wicketKinds: ["Caught"] }, { runs: [1,0,2,1,4,0,1,2,0,1,4,0,2,1,0,4,1,0,2,1,0,4,1,0], wicketBalls: [6,14,19], wicketKinds: ["Bowled","Stumped","Caught"] }],
  ["2026-08-22", "hillcrest-u11", "lakeside-u11", { runs: [1,4,0,2,1,4,0,1,6,0,2,1,4,1,0,2,4,0,1,2,1,4,0,1], wicketBalls: [5,18], wicketKinds: ["Caught","Bowled"], wides: [9] }, { runs: [0,1,2,0,4,1,0,2,1,0,1,4,0,2,1,0,4,1,0,2,1,0,1,4], wicketBalls: [3,13,20], wicketKinds: ["LBW","Caught","Stumped"] }],
];

const matches = plans.map(([date, homeId, awayId, first, second], index) => {
  const home = structuredClone(byId(homeId)), away = structuredClone(byId(awayId));
  const match: Match = {
    id: `demo-season-2026-match-${index + 1}`,
    home, away, date,
    venue: index % 2 ? "Hillcrest Main Oval" : "Riverside Junior Field",
    ballType: index === 6 ? "Tennis" : "Leather",
    toss: home.id,
    decision: "bat",
    rules: { ...defaultRules, overs: 5, wicketLimit: 7, wagonWheel: true },
  };
  const events: Event[] = [];
  playInnings(match, events, first, false);
  playInnings(match, events, second, true);
  const result = matchPerformances(match, events);
  if (!result.complete) throw new Error(`Demo match ${index + 1} is incomplete.`);
  return { match, events: events.map((event) => ({ event, undone: false })) };
});

const backup: Backup = {
  format: "boundary-school-backup",
  version: 1,
  scope: "full",
  exportedAt: new Date().toISOString(),
  library,
  matches,
  preferences: [
    { key: "recognitionSeasons", value: { seasons: [{ id: "demo-2026", name: "2026 Demo Season", start: "2026-02-01", end: "2026-08-31" }], active: "demo-2026" } },
    { key: "recognitionExcluded", value: [] },
  ],
};

const output = resolve("artifacts/Boundary-Cricket-Demo-Season-2026.json");
writeFileSync(output, serializeBackup(backup) + "\n", "utf8");
console.log(`${output}\n${matches.length} completed matches · ${teams.length} teams · ${profiles.length} profiles`);
