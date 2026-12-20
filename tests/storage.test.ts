import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Database, repository, schemaVersion } from "../src/repository";
import { Match, replay, defaultRules } from "../src/cricket";
function adapt(db: DatabaseSync): Database {
  return {
    execSync: (sql) => db.exec(sql),
    runSync: (sql, ...p) => db.prepare(sql).run(...p),
    getAllSync: <T>(sql: string, ...p: (string | number)[]) =>
      db.prepare(sql).all(...p) as T[],
  };
}
test("actual SQLite reopen, isolated undo, audit history, and frozen squad", () => {
  const dir = mkdtempSync(join(tmpdir(), "boundary-"));
  const path = join(dir, "scores.db");
  let db = new DatabaseSync(path);
  try {
    let repo = repository(adapt(db));
    const team = {
      id: "a",
      name: "School's A",
      players: [
        { id: "a1", name: "One" },
        { id: "a2", name: "Two" },
      ],
    };
    const m: Match = {
      id: "m",
      home: team,
      away: {
        id: "b",
        name: "B",
        players: [
          { id: "b1", name: "B1" },
          { id: "b2", name: "B2" },
        ],
      },
      venue: "Oval",
      date: "2026-10-11",
      ballType: "Leather",
      toss: "a",
      decision: "bat",
      rules: {
        overs: 20,
        ballsPerOver: 6,
        wicketLimit: 1,
        widePenalty: 1,
        noBallPenalty: 1,
        widesCount: false,
        noBallsCount: false,
      },
    };
    repo.saveTeam(team);
    repo.saveMatch(m);
    repo.saveMatch({ ...m, id: "other" });
    repo.appendEvent("m", {
      type: "open",
      striker: "a1",
      nonStriker: "a2",
      bowler: "b1",
    });
    repo.appendEvent("m", { type: "ball", kind: "run", runs: 3 });
    repo.appendEvent("m", { type: "ball", kind: "wide", runs: 0 });
    repo.appendEvent("other", {
      type: "open",
      striker: "a1",
      nonStriker: "a2",
      bowler: "b1",
    });
    repo.saveTeam({
      ...team,
      name: "Renamed",
      players: [...team.players, { id: "a3", name: "Three" }],
    });
    db.close();
    db = new DatabaseSync(path);
    repo = repository(adapt(db));
    const saved = repo.listMatches().find((x) => x.id === "m")!;
    assert.equal(saved.home.name, "School's A");
    assert.equal(saved.home.players.length, 2);
    assert.equal(repo.listTeams()[0].players.length, 3);
    const restored = replay(
      saved,
      repo.loadEvents("m").map((x) => x.event),
    );
    assert.equal(restored.current.runs, 4);
    assert.equal(restored.current.striker, "a2");
    repo.undo("m");
    assert.equal(
      replay(
        saved,
        repo.loadEvents("m").map((x) => x.event),
      ).current.runs,
      3,
    );
    assert.equal(repo.loadEvents("other").length, 1);
    assert.equal(
      db.prepare("SELECT COUNT(*) AS n FROM events WHERE match_id=?").get("m")
        ?.n,
      3,
    );
    repo.appendEvent("m", { type: "ball", kind: "run", runs: 2 });
    assert.equal(
      replay(
        saved,
        repo.loadEvents("m").map((x) => x.event),
      ).current.runs,
      5,
    );
    assert.throws(() => repo.appendEvent("missing", { type: "end" }));
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("SQLite preserves preferences, rule/player events and pending wicket; delivery undo is atomic", () => {
  const db = new DatabaseSync(":memory:");
  const repo = repository(adapt(db));
  const team = {
    id: "a",
    name: "A",
    players: [
      { id: "a1", name: "Home 1" },
      { id: "a2", name: "Home 2" },
      { id: "a3", name: "Home 3" },
    ],
  };
  const rules = {
    overs: 20,
    ballsPerOver: 6,
    wicketLimit: 2,
    widePenalty: 1,
    noBallPenalty: 1,
    widesCount: false,
    noBallsCount: false,
  };
  const m: Match = {
    id: "m",
    home: team,
    away: {
      ...team,
      id: "b",
      name: "B",
      players: [{ id: "b1", name: "Away 1" }],
    },
    rules,
    venue: "Oval",
    date: "2026-10-22",
    ballType: "Leather",
    toss: "a",
    decision: "bat",
  };
  repo.saveMatch(m);
  repo.setPreference("display", { theme: "dark", zero: true });
  repo.appendEvent("m", {
    type: "open",
    striker: "a1",
    nonStriker: "a2",
    bowler: "b1",
  });
  repo.appendEvent("m", {
    type: "ball",
    kind: "run",
    runs: 0,
    wicket: {
      kind: "Bowled",
      player: "a1",
      deferReplacement: true,
      nextStriker: null,
      nextNonStriker: "a2",
    },
  });
  const reopened = repository(adapt(db));
  assert.equal(
    reopened.getPreference("display", { theme: "light" }).theme,
    "dark",
  );
  assert.equal(
    replay(
      m,
      reopened.loadEvents("m").map((x) => x.event),
    ).current.pendingBatter,
    "striker",
  );
  repo.appendEvent("m", {
    type: "player",
    team: "a",
    player: { id: "a3", name: "New name" },
  });
  repo.appendEvent("m", { type: "batter", player: "a3" });
  repo.appendEvent("m", {
    type: "rules",
    rules: { ...rules, creditWides: true },
  });
  repo.undoDelivery("m");
  const state = replay(
    m,
    repo.loadEvents("m").map((x) => x.event),
  );
  assert.equal(state.current.wickets, 0);
  assert.equal(state.current.striker, "a1");
  assert.equal(state.rules.creditWides, true);
  assert.equal(state.match.home.players[2].name, "New name");
  assert.equal(
    db.prepare("SELECT count(*) n FROM events WHERE undone=1").get()?.n,
    2,
  );
  db.close();
});

test("version-one schema migrates without deleting old events; undo crosses innings safely", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE teams(id TEXT PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE matches(id TEXT PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE events(id INTEGER PRIMARY KEY AUTOINCREMENT,match_id TEXT NOT NULL REFERENCES matches(id),data TEXT NOT NULL,undone INTEGER NOT NULL DEFAULT 0); PRAGMA user_version=1;",
  );
  const rules = {
    overs: 1,
    ballsPerOver: 1,
    wicketLimit: 1,
    widePenalty: 1,
    noBallPenalty: 1,
    widesCount: false,
    noBallsCount: false,
  };
  const m: Match = {
    id: "legacy",
    home: {
      id: "a",
      name: "A",
      players: [
        { id: "a1", name: "A1" },
        { id: "a2", name: "A2" },
      ],
    },
    away: {
      id: "b",
      name: "B",
      players: [
        { id: "b1", name: "B1" },
        { id: "b2", name: "B2" },
      ],
    },
    rules,
    toss: "a",
    decision: "bat",
    venue: "Oval",
    date: "2026-10-11",
    ballType: "Leather",
  };
  db.prepare("INSERT INTO matches VALUES (?,?)").run(m.id, JSON.stringify(m));
  const insert = db.prepare("INSERT INTO events(match_id,data) VALUES (?,?)");
  for (const e of [
    { type: "open", striker: "a1", nonStriker: "a2", bowler: "b1" },
    { type: "ball", kind: "run", runs: 4 },
    { type: "innings" },
    { type: "open", striker: "b1", nonStriker: "b2", bowler: "a1" },
  ])
    insert.run(m.id, JSON.stringify(e));
  const repo = repository(adapt(db));
  assert.equal(repo.listMatches().length, 1);
  assert.equal(repo.loadEvents(m.id).length, 4);
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, schemaVersion);
  repo.undoDelivery(m.id);
  const state = replay(
    m,
    repo.loadEvents(m.id).map((e) => e.event),
  );
  assert.equal(state.index, 0);
  assert.equal(state.current.runs, 0);
  assert.equal(state.current.ended, false);
  assert.equal(state.current.striker, "a1");
  db.close();
});

test("player switches and between-ball wickets reopen and undo without changing deliveries", () => {
  const db = new DatabaseSync(":memory:");
  const repo = repository(adapt(db));
  const m: Match = {
    id: "switch",
    home: {
      id: "a",
      name: "A",
      players: ["a1", "a2", "a3"].map((id) => ({ id, name: id })),
    },
    away: { id: "b", name: "B", players: [{ id: "b1", name: "B1" }] },
    rules: {
      overs: 20,
      ballsPerOver: 6,
      wicketLimit: 2,
      widePenalty: 1,
      noBallPenalty: 1,
      widesCount: false,
      noBallsCount: false,
    },
    venue: "Oval",
    date: "2026-10-22",
    ballType: "Leather",
    toss: "a",
    decision: "bat",
  };
  repo.saveMatch(m);
  repo.appendEvent(m.id, {
    type: "open",
    striker: "a1",
    nonStriker: "a2",
    bowler: "b1",
  });
  repo.appendEvent(m.id, { type: "ball", kind: "run", runs: 4 });
  repo.appendEvent(m.id, {
    type: "replaceBatter",
    slot: "striker",
    player: "a3",
  });
  repo.appendEvent(m.id, {
    type: "dismissal",
    kind: "Run out (non-striker before delivery)",
    player: "a2",
  });
  const reopened = repository(adapt(db));
  let s = replay(
    m,
    reopened.loadEvents(m.id).map((e) => e.event),
  ).current;
  assert.equal(s.pendingBatter, "nonStriker");
  assert.equal(s.balls, 1);
  assert.equal(s.batters.a1.runs, 4);
  assert.equal(s.striker, "a3");
  reopened.undoDelivery(m.id);
  s = replay(
    m,
    reopened.loadEvents(m.id).map((e) => e.event),
  ).current;
  assert.equal(s.wickets, 0);
  assert.equal(s.striker, "a3");
  assert.equal(s.nonStriker, "a2");
  assert.equal(s.balls, 1);
  db.close();
});

test("deleting a match persists the online-removal request, removes all its audit rows and preserves other matches and teams", () => {
  const dir = mkdtempSync(join(tmpdir(), "boundary-delete-"));
  const file = join(dir, "scores.db");
  let db = new DatabaseSync(file);
  const rules = {
    overs: 2,
    ballsPerOver: 6,
    wicketLimit: 1,
    widePenalty: 1,
    noBallPenalty: 1,
    widesCount: false,
    noBallsCount: false,
  };
  const m: Match = {
    id: "delete-me",
    home: {
      id: "h",
      name: "Home",
      players: [
        { id: "h1", name: "One" },
        { id: "h2", name: "Two" },
      ],
    },
    away: { id: "a", name: "Away", players: [{ id: "a1", name: "Bowler" }] },
    venue: "Oval",
    date: "2026-10-24",
    ballType: "Leather",
    toss: "h",
    decision: "bat",
    rules,
  };
  try {
    let repo = repository(adapt(db));
    repo.saveTeam(m.home);
    repo.saveTeam(m.away);
    repo.saveMatch(m);
    repo.saveMatch({ ...m, id: "keep-me" });
    repo.appendEvent(m.id, {
      type: "open",
      striker: "h1",
      nonStriker: "h2",
      bowler: "a1",
    });
    repo.appendEvent(m.id, { type: "ball", kind: "run", runs: 4 });
    repo.undo(m.id);
    repo.appendEvent("keep-me", {
      type: "open",
      striker: "h1",
      nonStriker: "h2",
      bowler: "a1",
    });
    const library = JSON.stringify(repo.library());
    repo.setPreference("lastMatch", m.id);
    repo.setPreference("livePublications", {
      [m.id]: {
        id: "public-delete-me",
        project: "boundary-test",
        enabled: true,
        initials: true,
        lastSent: 100,
      },
      "keep-me": {
        id: "public-keep-me",
        project: "boundary-test",
        enabled: true,
        initials: false,
      },
    });
    repo.setPreference("livePreviousProjects", [
      {
        records: {
          [m.id]: {
            id: "older-public",
            project: "older-project",
            enabled: true,
            initials: true,
            fingerprint: "old score snapshot",
          },
        },
      },
    ]);
    repo.deleteMatch(m.id);
    db.close();
    db = new DatabaseSync(file);
    repo = repository(adapt(db));
    assert.deepEqual(
      repo.listMatches().map((m) => m.id),
      ["keep-me"],
    );
    assert.equal(
      db.prepare("SELECT count(*) n FROM events WHERE match_id=?").get(m.id)?.n,
      0,
    );
    assert.equal(repo.loadEvents("keep-me").length, 1);
    assert.equal(JSON.stringify(repo.library()), library);
    assert.equal(repo.getPreference("lastMatch", "missing"), null);
    const records = repo.getPreference<any>("livePublications", {});
    assert.equal(records[m.id].enabled, false);
    assert.equal(records[m.id].removePending, true);
    assert.equal(records["keep-me"].enabled, true);
    const archived = repo.getPreference<any[]>("livePreviousProjects", [])[0]
      .records[m.id];
    assert.equal(archived.fingerprint, undefined);
    assert.equal(archived.enabled, false);
    assert.deepEqual(
      repo.snapshot().matches.map((a) => a.match.id),
      ["keep-me"],
    );
    assert.throws(() => repo.deleteMatch(m.id), /not found/);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a failed match deletion rolls back score history, last-match state and publication settings together", () => {
  const db = new DatabaseSync(":memory:");
  const repo = repository(adapt(db));
  const m: Match = {
    id: "blocked",
    home: { id: "h", name: "Home", players: [] },
    away: { id: "a", name: "Away", players: [] },
    venue: "",
    date: "2026-10-24",
    ballType: "Leather",
    toss: "h",
    decision: "bat",
    rules: {
      overs: 2,
      ballsPerOver: 6,
      wicketLimit: 1,
      widePenalty: 1,
      noBallPenalty: 1,
      widesCount: false,
      noBallsCount: false,
    },
  };
  repo.saveMatch(m);
  repo.appendEvent(m.id, { type: "end" });
  repo.setPreference("lastMatch", m.id);
  const settings = {
    blocked: {
      id: "public-blocked",
      project: "test",
      enabled: true,
      initials: true,
    },
  };
  repo.setPreference("livePublications", settings);
  db.exec(
    "CREATE TRIGGER block_match_delete BEFORE DELETE ON matches BEGIN SELECT RAISE(ABORT,'test deletion failure'); END;",
  );
  assert.throws(() => repo.deleteMatch(m.id), /test deletion failure/);
  assert.equal(repo.listMatches().length, 1);
  assert.equal(repo.loadEvents(m.id).length, 1);
  assert.equal(repo.getPreference("lastMatch", null), m.id);
  assert.deepEqual(repo.getPreference("livePublications", {}), settings);
  db.close();
});

test("deleting a team persists without removing shared profiles, another squad or match snapshots", () => {
  const dir = mkdtempSync(join(tmpdir(), "boundary-team-delete-"));
  const path = join(dir, "scores.db");
  let db = new DatabaseSync(path);
  try {
    let repo = repository(adapt(db));
    const school = { id: "s", name: "School", initials: "SCH" };
    const profile = {
      id: "p",
      fullName: "Shared Player",
      schoolId: "s",
      dateOfBirth: null,
      placeholder: false,
    };
    const team = {
      id: "t",
      name: "School Under 11",
      schoolId: "s",
      ageGroup: 11,
      seasonYear: 2026,
      players: [{ id: "p", profileId: "p", name: profile.fullName }],
    };
    const other = {
      ...team,
      id: "other",
      ageGroup: 12,
      name: "School Under 12",
    };
    repo.saveLibrary({
      schools: [school],
      profiles: [profile],
      teams: [team, other],
    });
    const match: Match = {
      id: "m",
      home: team,
      away: other,
      venue: "Oval",
      date: "2026-10-25",
      ballType: "Leather",
      toss: team.id,
      decision: "bat",
      rules: defaultRules,
    };
    repo.saveMatch(match);
    repo.appendEvent(match.id, { type: "end" });
    const before = repo.snapshot();
    repo.deleteTeam(team.id);
    db.close();
    db = new DatabaseSync(path);
    repo = repository(adapt(db));
    assert.deepEqual(
      repo.listTeams().map((t) => t.id),
      ["other"],
    );
    assert.deepEqual(repo.library().schools, before.library!.schools);
    assert.deepEqual(repo.library().profiles, before.library!.profiles);
    assert.deepEqual(repo.snapshot().matches, before.matches);
    assert.equal(repo.listTeams()[0].players[0].profileId, "p");
    repo.deleteTeam("missing");
    assert.equal(repo.listTeams().length, 1);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("legacy identity links survive squad deletion and player archival across SQLite reopen", () => {
  const dir = mkdtempSync(join(tmpdir(), "boundary-profile-links-")),
    path = join(dir, "scores.db");
  let db = new DatabaseSync(path);
  try {
    let repo = repository(adapt(db));
    repo.saveLibrary({
      schools: [{ id: "s", name: "School", initials: "S" }],
      profiles: [
        {
          id: "profile",
          schoolId: "s",
          fullName: "Alex",
          dateOfBirth: null,
          placeholder: false,
        },
      ],
      teams: [
        {
          id: "team",
          name: "School u11",
          group: "other",
          captainId: "old-member",
          players: [{ id: "old-member", profileId: "profile", name: "Alex" }],
        },
      ],
    });
    const before = repo.library();
    assert.equal(before.teams[0].captainId, "old-member");
    assert.equal(before.teams[0].group, "other");
    repo.saveLibrary({
      ...before,
      profiles: before.profiles.map((p) => ({ ...p, archived: true })),
    });
    repo.deleteTeam("team");
    db.close();
    db = new DatabaseSync(path);
    repo = repository(adapt(db));
    assert.equal(repo.listTeams().length, 0);
    assert.ok(repo.library().profiles[0].archived);
    assert.deepEqual(repo.library().profiles[0].legacyLinks, [
      { teamId: "team", playerId: "old-member" },
    ]);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a corrected match can be deleted, and backups carry its correction history", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const repo = repository(adapt(db));
    const side = (id: string) => ({
      id,
      name: id.toUpperCase(),
      players: [1, 2, 3].map((n) => ({ id: `${id}${n}`, name: `${id}${n}` })),
    });
    const m: Match = {
      id: "corrected",
      home: side("a"),
      away: side("b"),
      venue: "Oval",
      date: "2026-10-11",
      ballType: "Leather",
      toss: "a",
      decision: "bat",
      rules: { ...defaultRules, wicketLimit: 2 },
    };
    repo.saveMatch(m);
    const open = { type: "open", striker: "a1", nonStriker: "a2", bowler: "b1" } as const;
    repo.appendEvent(m.id, open);
    repo.appendEvent(m.id, { type: "ball", kind: "run", runs: 1 });
    repo.reviseEvents(m.id, [open, { type: "ball", kind: "run", runs: 4 }], "Scorer typo");
    const backup = repo.snapshot(m.id);
    assert.equal(backup.matches[0].revisions?.length, 1);
    assert.equal(backup.matches[0].revisions?.[0].reason, "Scorer typo");
    // Previously failed with FOREIGN KEY constraint failed.
    repo.deleteMatch(m.id);
    assert.equal(repo.listMatches().length, 0);
    assert.equal(db.prepare("SELECT count(*) n FROM event_revisions").get()?.n, 0);
    repo.restoreBackup(backup, { replaceRosterDetails: false, restorePreferences: false });
    assert.equal(db.prepare("SELECT count(*) n FROM event_revisions WHERE match_id=?").get(m.id)?.n, 1);
    assert.equal(replay(m, repo.loadEvents(m.id).map((e) => e.event)).current.runs, 4);
    // Restoring the same backup again is recognised as the same match.
    const plan = repo.restoreBackup(backup, { replaceRosterDetails: false, restorePreferences: false });
    assert.equal(plan.skippedMatches, 1);
  } finally {
    db.close();
  }
});

test("schema migrations add the events index once", () => {
  const db = new DatabaseSync(":memory:");
  try {
    repository(adapt(db));
    repository(adapt(db));
    const indexes = db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='events_match'").all();
    assert.equal(indexes.length, 1);
    assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, schemaVersion);
  } finally {
    db.close();
  }
});
