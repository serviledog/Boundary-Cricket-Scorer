import { test } from "node:test";
import assert from "node:assert/strict";
import { Event, Match, defaultRules, replay } from "../src/cricket";
import { MatchArchive } from "../src/backups";
import { Library } from "../src/rosters";
import { playerStats } from "../src/playerStats";
const m: Match = {
  id: "m",
  home: {
    id: "a",
    name: "A",
    players: [
      { id: "a1", name: "Same name", profileId: "p" },
      { id: "a2", name: "Partner" },
    ],
  },
  away: {
    id: "b",
    name: "B",
    players: [
      { id: "b1", name: "Same name", profileId: "q" },
      { id: "b2", name: "Partner" },
    ],
  },
  venue: "Oval",
  date: "2026-10-23",
  toss: "a",
  decision: "bat",
  ballType: "Leather",
  rules: { ...defaultRules, overs: 1, wicketLimit: 1, creditWides: true },
};
const library: Library = { schools: [], profiles: [], teams: [m.home, m.away] };
const events: Event[] = [
  { type: "open", striker: "a1", nonStriker: "a2", bowler: "b1" },
  { type: "ball", kind: "run", runs: 4, boundary: true },
  { type: "ball", kind: "wide", runs: 0 },
  { type: "ball", kind: "bye", runs: 2 },
  { type: "endOver" },
  { type: "innings" },
  { type: "open", striker: "b1", nonStriker: "b2", bowler: "a1" },
  { type: "ball", kind: "run", runs: 8 },
];
const archive = (match = m, es = events): MatchArchive => ({
  match,
  events: es.map((event) => ({ event, undone: false })),
});
test("career stats default to completed matches, separate junior credit and preserve identity through renames", () => {
  const done = archive(),
    live = archive({ ...m, id: "live" }, events.slice(0, 3));
  assert.ok(replay(m, events).result);
  const s = playerStats("p", library, [done, live]);
  assert.equal(s.matches, 1);
  assert.equal(s.runs, 5);
  assert.equal(s.batRuns, 4);
  assert.equal(s.credit, 1);
  assert.equal(s.balls, 2);
  assert.equal(s.fours, 1);
  assert.equal(s.average, "-");
  assert.equal(s.strikeRate, "250.0");
  assert.equal(s.conceded, 8);
  assert.equal(s.bowlingBalls, 1);
  assert.equal(s.economy, "48.00");
  assert.equal(playerStats("p", library, [done, live], true).matches, 2);
  assert.equal(
    playerStats("different-id", library, [done, live], true).matches,
    0,
  );
  const renamed = archive(m, [
    { type: "player", team: "a", player: { id: "a1", name: "Renamed" } },
    ...events,
  ]);
  assert.equal(playerStats("p", library, [renamed]).runs, 5);
});
test("career stats respect team scope when opponents reuse the same match player ID", () => {
  const sameIds = {
    ...m,
    away: {
      ...m.away,
      players: m.away.players.map((p) =>
        p.id === "b1" ? { ...p, id: "a1" } : p,
      ),
    },
  };
  const es = events.map((e) =>
    e.type === "open"
      ? {
          ...e,
          striker: e.striker === "b1" ? "a1" : e.striker,
          bowler: e.bowler === "b1" ? "a1" : e.bowler,
        }
      : e,
  );
  const s = playerStats(
    "p",
    { ...library, teams: [sameIds.home, sameIds.away] },
    [archive(sameIds, es)],
  );
  assert.equal(s.runs, 5);
  assert.equal(s.conceded, 8);
  assert.equal(s.innings, 1);
});
test("Undo removes figures and unlinked same-name players never merge", () => {
  const a = archive();
  a.events[a.events.length - 1].undone = true;
  assert.equal(playerStats("p", library, [a]).matches, 0);
  assert.equal(playerStats("p", library, [a], true).conceded, 0);
  const unlinked = {
    ...m,
    home: {
      ...m.home,
      players: m.home.players.map((p) => ({ ...p, profileId: undefined })),
    },
  };
  assert.equal(
    playerStats("p", { ...library, teams: [] }, [archive(unlinked)]).matches,
    0,
  );
  assert.equal(playerStats("p", library, [archive(unlinked)]).runs, 5);
});

test("archived profiles retain scoped legacy-match statistics after removal from all squads", () => {
  const legacy = {
    ...m,
    home: {
      ...m.home,
      players: m.home.players.map((p) => ({ ...p, profileId: undefined })),
    },
  };
  const lib: Library = {
    schools: [],
    teams: [],
    profiles: [
      {
        id: "p",
        fullName: "Archived",
        schoolId: "s",
        dateOfBirth: null,
        placeholder: false,
        archived: true,
        legacyLinks: [{ teamId: "a", playerId: "a1" }],
      },
    ],
  };
  const stats = playerStats("p", lib, [archive(legacy)]);
  assert.equal(stats.runs, 5);
  assert.equal(stats.matches, 1);
  assert.equal(stats.conceded, 8);
});
