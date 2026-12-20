import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { repository, Database } from "../src/repository";
import {
  Backup,
  parseBackup,
  planRestore,
  serializeBackup,
} from "../src/backups";
import { Match, defaultRules, replay } from "../src/cricket";
import { matchSummary, reportHTML } from "../src/reports";
const adapt = (db: DatabaseSync): Database => ({
  execSync: (s) => db.exec(s),
  runSync: (s, ...args) => db.prepare(s).run(...args),
  getAllSync: <T>(s: string, ...args: (string | number)[]) =>
    db.prepare(s).all(...args) as T[],
});
const match: Match = {
  id: "m",
  home: {
    id: "a",
    name: "School <A>",
    players: ["a1", "a2", "a3"].map((id) => ({
      id,
      name: id === "a1" ? "<script>bad</script>" : id,
    })),
  },
  away: {
    id: "b",
    name: "School B",
    players: ["b1", "b2", "b3"].map((id) => ({ id, name: id })),
  },
  venue: "School & Oval",
  date: "2026-10-22",
  ballType: "Leather",
  toss: "a",
  decision: "bat",
  rules: { ...defaultRules, wicketLimit: 2 },
};
function seed(repo: ReturnType<typeof repository>) {
  repo.saveMatch(match);
  repo.appendEvent(match.id, {
    type: "open",
    striker: "a1",
    nonStriker: "a2",
    bowler: "b1",
  });
  repo.appendEvent(match.id, {
    type: "ball",
    kind: "run",
    runs: 4,
    boundary: true,
  });
  repo.appendEvent(match.id, { type: "ball", kind: "wide", runs: 2 });
  repo.undo(match.id);
  repo.appendEvent(match.id, {
    type: "ball",
    kind: "run",
    runs: 0,
    wicket: {
      player: "a1",
      kind: "Caught",
      deferReplacement: true,
      nextStriker: null,
      nextNonStriker: "a2",
    },
  });
  repo.setPreference("display", { theme: "dark", zero: false });
  repo.setPreference("lastMatch", "m");
  repo.setPreference("matchDefaults", {
    rules: { ...defaultRules, maxDeliveries: 8 },
    playersPerSide: 11,
    ballType: "Tennis",
  });
  repo.saveLibrary({
    schools: [{ id: "s", name: "School A", initials: "SA" }],
    profiles: [
      {
        id: "p",
        schoolId: "s",
        fullName: "A Player",
        dateOfBirth: "2015-01-01",
        placeholder: false,
      },
    ],
    teams: [
      {
        id: "t",
        name: "School A · Under 11",
        schoolId: "s",
        ageGroup: 11,
        players: [{ id: "p", profileId: "p", name: "A Player" }],
      },
    ],
  });
}
test("full backup round-trip preserves audit flags, pending selection, library and settings", () => {
  const sourceDB = new DatabaseSync(":memory:"),
    targetDB = new DatabaseSync(":memory:");
  const source = repository(adapt(sourceDB)),
    target = repository(adapt(targetDB));
  seed(source);
  const backup = parseBackup(serializeBackup(source.snapshot()));
  assert.equal(backup.scope, "full");
  assert.equal(backup.matches[0].events.filter((e) => e.undone).length, 1);
  const restored = target.restoreBackup(backup, {
    replaceRosterDetails: false,
    restorePreferences: true,
  });
  assert.equal(restored.addedMatches, 1);
  assert.equal(target.library().profiles[0].id, "p");
  assert.equal(target.getPreference<any>("display", null).theme, "dark");
  assert.equal(target.getPreference("lastMatch", null), "m");
  const state = replay(
    target.listMatches()[0],
    target.loadEvents("m").map((e) => e.event),
  );
  assert.equal(state.current.runs, 4);
  assert.equal(state.current.wickets, 1);
  assert.equal(state.current.pendingBatter, "striker");
  assert.equal(state.current.balls, 2);
  target.undoDelivery("m");
  assert.equal(
    replay(
      target.listMatches()[0],
      target.loadEvents("m").map((e) => e.event),
    ).current.wickets,
    0,
  );
  sourceDB.close();
  targetDB.close();
});
test("match backup excludes profiles/settings, skips duplicates and forks differing progress idempotently", () => {
  const db = new DatabaseSync(":memory:");
  const repo = repository(adapt(db));
  seed(repo);
  const older = repo.snapshot("m");
  assert.equal(older.library, null);
  assert.equal(older.preferences.length, 0);
  assert.equal(
    repo.restoreBackup(older, {
      replaceRosterDetails: false,
      restorePreferences: false,
    }).skippedMatches,
    1,
  );
  repo.appendEvent("m", { type: "batter", player: "a3" });
  repo.appendEvent("m", { type: "ball", kind: "run", runs: 2 });
  let restored = repo.restoreBackup(older, {
    replaceRosterDetails: false,
    restorePreferences: false,
  });
  assert.equal(restored.copiedMatches, 1);
  assert.equal(repo.listMatches().length, 2);
  assert.equal(
    replay(
      repo.listMatches()[0],
      repo.loadEvents("m").map((e) => e.event),
    ).current.runs,
    6,
  );
  restored = repo.restoreBackup(older, {
    replaceRosterDetails: false,
    restorePreferences: false,
  });
  assert.equal(restored.addedMatches, 0);
  assert.equal(restored.skippedMatches, 1);
  db.close();
});
test("restore preserves existing settings when requested, and transaction failure leaves nothing partial", () => {
  const aDB = new DatabaseSync(":memory:"),
    bDB = new DatabaseSync(":memory:");
  const a = repository(adapt(aDB)),
    b = repository(adapt(bDB));
  seed(a);
  b.setPreference("display", { theme: "light", zero: true });
  bDB.exec(
    "CREATE TRIGGER stop_events BEFORE INSERT ON events BEGIN SELECT RAISE(ABORT,'simulated storage failure'); END;",
  );
  assert.throws(() =>
    b.restoreBackup(a.snapshot(), {
      replaceRosterDetails: false,
      restorePreferences: true,
    }),
  );
  assert.equal(b.listMatches().length, 0);
  assert.equal(b.library().schools.length, 0);
  assert.equal(b.getPreference<any>("display", null).theme, "light");
  bDB.exec("DROP TRIGGER stop_events");
  b.restoreBackup(a.snapshot(), {
    replaceRosterDetails: false,
    restorePreferences: false,
  });
  assert.equal(b.getPreference<any>("display", null).theme, "light");
  aDB.close();
  bDB.close();
});
test("backup rejects malformed events, invalid participant streams and future formats", () => {
  const db = new DatabaseSync(":memory:"),
    repo = repository(adapt(db));
  seed(repo);
  const b = repo.snapshot();
  assert.throws(
    () => parseBackup(JSON.stringify({ ...b, version: 2 })),
    /Unsupported/,
  );
  const invalid = JSON.parse(JSON.stringify(b));
  invalid.matches[0].events[1].event.kind = "invented";
  assert.throws(() => parseBackup(JSON.stringify(invalid)), /Unknown delivery/);
  invalid.matches[0].events[1].event = { type: "face", player: "not-a-batter" };
  assert.throws(() => parseBackup(JSON.stringify(invalid)), /current batters/);
  assert.throws(
    () =>
      parseBackup(
        JSON.stringify({
          ...b,
          preferences: [
            { key: "display", value: { theme: "unknown", zero: true } },
          ],
        }),
      ),
    /display/,
  );
  db.close();
});
test("summary and scorecard use active events only, distinguish live scores and escape HTML", () => {
  const db = new DatabaseSync(":memory:"),
    repo = repository(adapt(db));
  seed(repo);
  const archive = repo.snapshot("m").matches[0];
  const events = archive.events.filter((e) => !e.undone).map((e) => e.event);
  const summary = matchSummary(archive.match, events);
  assert.match(summary, /4\/1/);
  assert.match(summary, /Match in progress/);
  assert.doesNotMatch(summary, /7\/1/);
  const html = reportHTML(archive.match, events);
  assert.ok(html.includes("&lt;script&gt;bad&lt;/script&gt;"));
  assert.ok(!html.includes("<script>bad</script>"));
  assert.match(html, /Fall of wickets/);
  assert.match(html, /Bowling/);
  assert.match(reportHTML(archive.match, events, true), /Match summary/);
  db.close();
});

test("backup validation handles a long innings in one replay pass", () => {
  const m = {
    ...match,
    rules: { ...defaultRules, overs: 100, ballsPerOver: 100, wicketLimit: 2 },
  };
  const rows: Backup["matches"][number]["events"] = [
    {
      event: { type: "open", striker: "a1", nonStriker: "a2", bowler: "b1" },
      undone: false,
    },
  ];
  for (let over = 0; over < 40; over++) {
    if (over)
      rows.push({ event: { type: "bowler", player: "b1" }, undone: false });
    for (let ball = 0; ball < 100; ball++)
      rows.push({
        event: { type: "ball", kind: "run", runs: 0 },
        undone: false,
      });
  }
  const backup: Backup = {
    format: "boundary-school-backup",
    version: 1,
    scope: "match",
    exportedAt: "2026-10-22T12:00:00Z",
    library: null,
    matches: [{ match: m, events: rows }],
    preferences: [],
  };
  const parsed = parseBackup(JSON.stringify(backup));
  assert.equal(parsed.matches[0].events.length, 4040);
});

test("early over closure, black colour preferences and standalone Undo survive backup restore", () => {
  const db = new DatabaseSync(":memory:"),
    repo = repository(adapt(db));
  repo.saveMatch(match);
  repo.appendEvent("m", {
    type: "open",
    striker: "a1",
    nonStriker: "a2",
    bowler: "b1",
  });
  repo.appendEvent("m", { type: "ball", kind: "run", runs: 4 });
  repo.appendEvent("m", { type: "endOver" });
  repo.appendEvent("m", { type: "bowler", player: "b2" });
  repo.setPreference("display", { theme: "black", accent: "teal", zero: true });
  const backup = parseBackup(serializeBackup(repo.snapshot()));
  const db2 = new DatabaseSync(":memory:"),
    restored = repository(adapt(db2));
  restored.restoreBackup(backup, {
    replaceRosterDetails: false,
    restorePreferences: true,
  });
  assert.equal(
    replay(
      match,
      restored.loadEvents("m").map((e) => e.event),
    ).current.completedOvers,
    1,
  );
  assert.deepEqual(restored.getPreference("display", null), {
    theme: "black",
    accent: "teal",
    zero: true,
  });
  restored.undoDelivery("m");
  const s = replay(
    match,
    restored.loadEvents("m").map((e) => e.event),
  ).current;
  assert.equal(s.runs, 4);
  assert.equal(s.completedOvers, 0);
  assert.equal(s.overBalls, 1);
  assert.equal(s.bowler, "b1");
  assert.equal(s.needsBowler, false);
  assert.equal(s.overs[0].complete, false);
  assert.match(
    reportHTML(
      match,
      backup.matches[0].events.map((e) => e.event),
    ),
    /\(early\)/,
  );
  restored.undoDelivery("m");
  assert.equal(
    replay(
      match,
      restored.loadEvents("m").map((e) => e.event),
    ).current.runs,
    0,
  );
  db2.close();
  db.close();
});

test("wagon-wheel points survive export and restore, and Undo removes the shot", () => {
  const db = new DatabaseSync(":memory:"),
    repo = repository(adapt(db));
  repo.saveMatch({ ...match, rules: { ...match.rules, wagonWheel: true } });
  repo.appendEvent("m", {
    type: "open",
    striker: "a1",
    nonStriker: "a2",
    bowler: "b1",
  });
  repo.appendEvent("m", {
    type: "ball",
    kind: "run",
    runs: 4,
    boundary: true,
    shot: { x: 0.3, y: 0.5, hand: "right" },
  });
  const backup = parseBackup(serializeBackup(repo.snapshot("m")));
  assert.equal(backup.matches[0].match.rules.wagonWheel, true);
  const other = new DatabaseSync(":memory:"),
    restored = repository(adapt(other));
  restored.restoreBackup(backup, {
    replaceRosterDetails: false,
    restorePreferences: false,
  });
  assert.equal(
    replay(
      match,
      restored.loadEvents("m").map((x) => x.event),
    ).current.shots.length,
    1,
  );
  restored.undoDelivery("m");
  assert.equal(
    replay(
      match,
      restored.loadEvents("m").map((x) => x.event),
    ).current.shots.length,
    0,
  );
  const invalid = JSON.parse(JSON.stringify(backup));
  invalid.matches[0].events[1].event.shot.x = 20;
  assert.throws(() => parseBackup(JSON.stringify(invalid)), /field/);
  other.close();
  db.close();
});

test("independent text scales round-trip in full backups and invalid sizes are rejected", () => {
  const db = new DatabaseSync(":memory:"),
    repo = repository(adapt(db));
  repo.setPreference("display", {
    theme: "dark",
    zero: true,
    menuScale: 0.85,
    scoreScale: 1.1,
  });
  const backup = parseBackup(serializeBackup(repo.snapshot()));
  const other = new DatabaseSync(":memory:"),
    restored = repository(adapt(other));
  restored.restoreBackup(backup, {
    replaceRosterDetails: false,
    restorePreferences: true,
  });
  assert.deepEqual(restored.getPreference("display", null), {
    theme: "dark",
    zero: true,
    menuScale: 0.85,
    scoreScale: 1.1,
  });
  for (const value of [0.1, 2, "85%", null]) {
    const bad = structuredClone(backup);
    (bad.preferences[0].value as any).menuScale = value;
    assert.throws(() => parseBackup(JSON.stringify(bad)), /text size/);
  }
  const old = structuredClone(backup);
  old.preferences[0].value = { theme: "light", zero: true };
  assert.doesNotThrow(() => parseBackup(JSON.stringify(old)));
  other.close();
  db.close();
});

test("display backups preserve advanced colours and reject unknown roles or malformed colour values", () => {
  const db = new DatabaseSync(":memory:"),
    repo = repository(adapt(db));
  const prefs = {
    theme: "cool",
    zero: true,
    foreground: "cream",
    accent: "plum",
    advanced: true,
    customColors: { bg: "#123456", card: "#FFFFFF", onBlue: "#000000" },
  };
  repo.setPreference("display", prefs);
  const snapshot = repo.snapshot();
  assert.deepEqual(
    parseBackup(serializeBackup(snapshot)).preferences.find(
      (p) => p.key === "display",
    )!.value,
    prefs,
  );
  for (const customColors of [
    { bg: "red" },
    { unknown: "#FFFFFF" },
    { bg: "#123456;bad" },
  ]) {
    const bad = {
      ...snapshot,
      preferences: [{ key: "display", value: { ...prefs, customColors } }],
    };
    assert.throws(() => parseBackup(JSON.stringify(bad)), /custom colour/);
  }
  db.close();
});
