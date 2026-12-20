import { test } from "node:test";
import assert from "node:assert/strict";
import {
  Library,
  makeRosterFile,
  parseRosterFile,
  validateLibrary,
} from "../src/rosters";
import {
  teamGroup,
  teamListLabel,
  teamOrder,
  removeTeamMember,
  rememberLegacyLinks,
} from "../src/teamManagement";
import { defaultRules } from "../src/cricket";
import { parseBackup } from "../src/backups";
const library: Library = {
  schools: [{ id: "s", name: "Wartburg Kirchdorf School", initials: "WKS" }],
  profiles: [
    {
      id: "p",
      fullName: "Alex",
      schoolId: "s",
      dateOfBirth: null,
      placeholder: false,
      archived: false,
    },
  ],
  teams: [
    {
      id: "t",
      name: "Repeated old title",
      schoolId: "s",
      ageGroup: 11,
      seasonYear: 2026,
      group: "other",
      captainId: "old-member",
      players: [{ id: "old-member", profileId: "p", name: "Alex" }],
    },
  ],
};
test("team lists use school/age labels, alphabetical and numeric age order, and legacy teams remain own teams", () => {
  assert.equal(
    teamListLabel(library.teams[0], library),
    "Wartburg Kirchdorf School - u11",
  );
  assert.equal(teamGroup({ ...library.teams[0], group: undefined }), "own");
  const teams = [
    { id: "z", name: "Zebra", players: [] },
    { ...library.teams[0], id: "13", ageGroup: 13 },
    { ...library.teams[0], id: "9", ageGroup: 9 },
  ];
  assert.deepEqual(
    teams.sort((a, b) => teamOrder(a, b, library)).map((t) => t.id),
    ["9", "13", "z"],
  );
});
test("captain and team grouping survive roster/full backup and match snapshot parsing; invalid captains are rejected", () => {
  const file = makeRosterFile(library);
  const parsed = parseRosterFile(JSON.stringify(file));
  assert.equal(parsed.teams[0].captainId, "old-member");
  assert.equal(parsed.teams[0].group, "other");
  assert.equal(parsed.profiles[0].archived, false);
  const backup = parseBackup(
    JSON.stringify({
      format: "boundary-school-backup",
      version: 1,
      scope: "full",
      exportedAt: file.exportedAt,
      library,
      matches: [],
      preferences: [],
    }),
  );
  assert.deepEqual(backup.library, library);
  const squad = {
    ...library.teams[0],
    players: [...library.teams[0].players, { id: "partner", name: "Partner" }],
  };
  const match = {
    id: "frozen",
    home: squad,
    away: { ...squad, id: "opponent" },
    venue: "Oval",
    date: "2026-10-25",
    ballType: "Leather",
    toss: squad.id,
    decision: "bat",
    rules: { ...defaultRules, wicketLimit: 1 },
  };
  const matchBackup = parseBackup(
    JSON.stringify({
      format: "boundary-school-backup",
      version: 1,
      scope: "match",
      exportedAt: file.exportedAt,
      library: null,
      matches: [{ match, events: [] }],
      preferences: [],
    }),
  );
  assert.equal(matchBackup.matches[0].match.home.captainId, "old-member");
  assert.equal(matchBackup.matches[0].match.home.group, "other");
  assert.throws(
    () =>
      validateLibrary({
        ...library,
        teams: [{ ...library.teams[0], captainId: "stranger" }],
      }),
    /Captain/,
  );
  assert.throws(
    () =>
      parseRosterFile(
        JSON.stringify({
          ...file,
          teams: [{ ...file.teams[0], group: "unknown" }],
        }),
      ),
    /group/,
  );
  assert.throws(
    () =>
      parseRosterFile(
        JSON.stringify({
          ...file,
          profiles: [{ ...file.profiles[0], archived: "yes" }],
        }),
      ),
    /archive/,
  );
});
test("removing the captain clears selection, keeps other members, and retains old team/member links for career records", () => {
  const linked = rememberLegacyLinks(library);
  assert.deepEqual(linked.profiles[0].legacyLinks, [
    { teamId: "t", playerId: "old-member" },
  ]);
  const removed = removeTeamMember(library.teams[0], "old-member");
  assert.equal(removed.captainId, undefined);
  assert.equal(removed.players.length, 0);
  assert.deepEqual(
    rememberLegacyLinks({ ...linked, teams: [] }).profiles,
    linked.profiles,
  );
  assert.deepEqual(
    parseRosterFile(JSON.stringify(makeRosterFile(linked))).profiles,
    linked.profiles,
  );
});
