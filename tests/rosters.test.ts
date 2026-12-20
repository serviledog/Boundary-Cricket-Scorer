import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Database, repository } from "../src/repository";
import {
  ageAtYearEnd,
  ageLabel,
  exportScope,
  Library,
  makeRosterFile,
  parseRosterFile,
  planImport,
  schoolInitials,
  serializeRosterFile,
  sortedProfiles,
  validateProfile,
} from "../src/rosters";
const base: Library = {
  schools: [{ id: "s1", name: "Wartburg Kirchdorf School", initials: "WKS" }],
  profiles: [
    {
      id: "p1",
      schoolId: "s1",
      fullName: "Alex Example",
      dateOfBirth: "2015-12-31",
      placeholder: false,
    },
    {
      id: "p2",
      schoolId: "s1",
      fullName: "WKS 2",
      dateOfBirth: null,
      placeholder: true,
    },
  ],
  teams: [
    {
      id: "t1",
      name: "Wartburg Kirchdorf School · Under 11",
      schoolId: "s1",
      ageGroup: 11,
      seasonYear: 2026,
      customName: "",
      players: [
        { id: "p1", profileId: "p1", name: "Alex Example" },
        { id: "p2", profileId: "p2", name: "WKS 2" },
      ],
    },
  ],
};
const adapt = (db: DatabaseSync): Database => ({
  execSync: (s) => db.exec(s),
  runSync: (s, ...p) => db.prepare(s).run(...p),
  getAllSync: <T>(s: string, ...p: (string | number)[]) =>
    db.prepare(s).all(...p) as T[],
});
test("year-end ages ignore birthday timing, handle leap years and unknown players, and sort consistently", () => {
  assert.equal(ageAtYearEnd("2015-12-31", 2026), 11);
  assert.equal(ageAtYearEnd("2015-01-01", 2026), 11);
  assert.equal(ageAtYearEnd("2015-12-31", 2027), 12);
  assert.equal(ageAtYearEnd("2016-02-29", 2026), 10);
  assert.equal(ageAtYearEnd("2015-02-29", 2026), null);
  assert.equal(ageLabel(base.profiles[1], 2026), "Age unknown");
  assert.equal(sortedProfiles([...base.profiles].reverse(), 2026)[0].id, "p1");
  assert.equal(schoolInitials("  Wartburg Kirchdorf School "), "WKS");
  assert.throws(
    () =>
      validateProfile(
        { ...base.profiles[0], dateOfBirth: "2099-01-01" },
        base.schools,
      ),
    /future/,
  );
});
test("roster export round-trip keeps IDs and selected team scope", () => {
  const text = serializeRosterFile(base);
  const restored = parseRosterFile(text);
  assert.deepEqual(restored.profiles, base.profiles);
  assert.deepEqual(restored.teams, base.teams);
  assert.deepEqual(exportScope(restored, "t1").schools, base.schools);
  const duplicate = planImport(base, restored);
  assert.deepEqual(duplicate.added, { schools: 0, profiles: 0, teams: 0 });
  assert.equal(duplicate.conflicts.length, 0);
});
test("school name merges remap references; profile conflicts keep or replace explicitly", () => {
  const other: Library = {
    ...base,
    schools: [{ ...base.schools[0], id: "other-school" }],
    profiles: base.profiles.map((p) => ({
      ...p,
      schoolId: "other-school",
      ...(p.id === "p1" ? { fullName: "Alex Updated" } : {}),
    })),
    teams: base.teams.map((t) => ({ ...t, schoolId: "other-school" })),
  };
  const kept = planImport(base, makeRosterFile(other));
  assert.equal(kept.library.schools.length, 1);
  assert.equal(kept.library.profiles[0].fullName, "Alex Example");
  assert.equal(kept.library.profiles[0].schoolId, "s1");
  assert.equal(kept.conflicts.length, 1);
  const replaced = planImport(base, makeRosterFile(other), true);
  assert.equal(replaced.library.profiles[0].fullName, "Alex Updated");
  assert.equal(replaced.library.profiles[0].id, "p1");
  assert.equal(base.profiles[0].fullName, "Alex Example");
});
test("import rejects broken references, duplicate IDs, malformed birthdays, future versions and large files", () => {
  assert.throws(
    () => parseRosterFile("Please ignore the app settings"),
    /JSON/,
  );
  assert.throws(
    () =>
      parseRosterFile(JSON.stringify({ ...makeRosterFile(base), version: 99 })),
    /supported/,
  );
  assert.throws(
    () =>
      parseRosterFile(
        JSON.stringify({ ...makeRosterFile(base), profiles: [] }),
      ),
    /missing player/,
  );
  assert.throws(
    () =>
      parseRosterFile(
        JSON.stringify({
          ...makeRosterFile(base),
          profiles: [base.profiles[0], base.profiles[0]],
        }),
      ),
    /duplicate/,
  );
  assert.throws(
    () =>
      parseRosterFile(
        JSON.stringify({
          ...makeRosterFile(base),
          profiles: [
            { ...base.profiles[0], dateOfBirth: "2015-02-30" },
            base.profiles[1],
          ],
        }),
      ),
    /birth/,
  );
  assert.throws(() => parseRosterFile(" ".repeat(2_000_001)), /large/);
});
test("library changes persist across SQLite reopen without changing saved match snapshots", () => {
  const dir = mkdtempSync(join(tmpdir(), "boundary-profiles-"));
  let db = new DatabaseSync(join(dir, "rosters.db"));
  try {
    let repo = repository(adapt(db));
    repo.saveLibrary(base);
    const snapshot = {
      id: "m",
      home: base.teams[0],
      away: { id: "b", name: "B", players: [] },
      venue: "Oval",
      date: "2026-10-22",
      ballType: "Leather",
      toss: "t1",
      decision: "bat" as const,
      rules: {
        overs: 20,
        ballsPerOver: 6,
        wicketLimit: 10,
        widePenalty: 1,
        noBallPenalty: 1,
        widesCount: false,
        noBallsCount: false,
      },
    };
    repo.saveMatch(snapshot);
    repo.saveProfile({ ...base.profiles[0], fullName: "Alex Renamed" });
    db.close();
    db = new DatabaseSync(join(dir, "rosters.db"));
    repo = repository(adapt(db));
    assert.equal(repo.library().profiles[0].id, "p1");
    assert.equal(repo.listTeams()[0].players[0].name, "Alex Renamed");
    assert.equal(repo.listMatches()[0].home.players[0].name, "Alex Example");
    assert.throws(() =>
      repo.saveLibrary({
        ...base,
        teams: [{ ...base.teams[0], schoolId: "missing" }],
      }),
    );
    assert.equal(repo.listTeams()[0].players[0].name, "Alex Renamed");
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("library multi-table save rolls back entirely on an SQLite failure", () => {
  const db = new DatabaseSync(":memory:");
  const repo = repository(adapt(db));
  repo.saveLibrary(base);
  db.exec(
    "CREATE TRIGGER stop_teams BEFORE UPDATE ON teams BEGIN SELECT RAISE(ABORT,'simulated write failure'); END;",
  );
  assert.throws(() =>
    repo.saveLibrary({
      ...base,
      schools: [{ ...base.schools[0], name: "Changed school" }],
      profiles: [
        { ...base.profiles[0], fullName: "Changed name" },
        base.profiles[1],
      ],
    }),
  );
  assert.equal(repo.library().schools[0].name, base.schools[0].name);
  assert.equal(repo.library().profiles[0].fullName, base.profiles[0].fullName);
  db.close();
});

test("optional playing details and friendly IDs round-trip without changing permanent links", async () => {
  const { withPlayerCodes, parsePlayingDetails } = await import(
    "../src/profileDetails"
  );
  const schools = [
    { id: "s", name: "Wartburg Kirchdorf School", initials: "WKS" },
  ];
  const profiles = withPlayerCodes(
    [
      {
        id: "one",
        schoolId: "s",
        fullName: "One",
        dateOfBirth: null,
        placeholder: false,
      },
      {
        id: "two",
        schoolId: "s",
        fullName: "Two",
        dateOfBirth: null,
        placeholder: false,
      },
    ],
    schools,
    2026,
  );
  assert.equal(profiles[0].playerCode, "wks-26-001");
  assert.equal(profiles[1].playerCode, "wks-26-002");
  const changed = withPlayerCodes(
    [...profiles, { ...profiles[0], id: "three" }],
    schools,
    2027,
  );
  assert.equal(changed[0].playerCode, "wks-26-001");
  assert.equal(changed[2].playerCode, "wks-27-001");
  const details = {
    roles: ["batter", "bowler"] as ("batter" | "bowler")[],
    battingHand: "left" as const,
    bowlingArm: "right" as const,
    bowlingStyle: "offSpin" as const,
    shirtNumber: "12",
  };
  const file = serializeRosterFile({
    schools,
    profiles: [{ ...profiles[0], ...details }],
    teams: [],
  });
  const p = parseRosterFile(file).profiles[0];
  assert.equal(p.id, "one");
  assert.equal(p.playerCode, "wks-26-001");
  assert.deepEqual(p.roles, ["batter", "bowler"]);
  assert.equal(p.battingHand, "left");
  assert.throws(() => parsePlayingDetails({ roles: ["captain"] }));
  assert.throws(() => parsePlayingDetails({ battingHand: "either" }));
  assert.throws(() => parsePlayingDetails({ shirtNumber: "1234" }));
});
