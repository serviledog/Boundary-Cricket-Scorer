import { rememberLegacyLinks } from "./teamManagement";
import type { Publications } from "./liveSync";
import { withPlayerCodes } from "./profileDetails";
import { Event, Match, SavedEvent, Team } from "./cricket";
import {
  Library,
  Profile,
  School,
  validateLibrary,
  validateProfile,
} from "./rosters";
import { Backup, RestoreOptions, parseBackup, planRestore } from "./backups";
export const schema = `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = FULL;
CREATE TABLE IF NOT EXISTS teams (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, match_id TEXT NOT NULL REFERENCES matches(id), data TEXT NOT NULL, undone INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS event_revisions (id INTEGER PRIMARY KEY AUTOINCREMENT, match_id TEXT NOT NULL REFERENCES matches(id), created_at TEXT NOT NULL, reason TEXT NOT NULL, previous_data TEXT NOT NULL, revised_data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS preferences (key TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS schools (id TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY, data TEXT NOT NULL);`;
/** The tables above are schema version 3. Later changes are numbered, applied once, in order. */
export const migrations: { version: number; sql: string }[] = [
  {
    version: 4,
    sql: "CREATE INDEX IF NOT EXISTS events_match ON events(match_id, undone, id); CREATE INDEX IF NOT EXISTS revisions_match ON event_revisions(match_id, id);",
  },
];
export const schemaVersion = migrations.at(-1)?.version ?? 3;
function migrate(db: Database) {
  let current: number;
  try {
    current = Number(
      db.getAllSync<{ user_version: number }>("PRAGMA user_version")[0]
        ?.user_version ?? 0,
    );
  } catch {
    return; // The browser store keeps no SQL schema, so there is nothing to migrate.
  }
  for (const step of migrations) {
    if (step.version <= current) continue;
    db.execSync("BEGIN IMMEDIATE");
    try {
      db.execSync(step.sql);
      db.execSync(`PRAGMA user_version = ${step.version}`);
      db.execSync("COMMIT");
    } catch (error) {
      db.execSync("ROLLBACK");
      throw error;
    }
  }
}
export interface Database {
  execSync(sql: string): void;
  runSync(sql: string, ...params: (string | number)[]): unknown;
  getAllSync<T>(sql: string, ...params: (string | number)[]): T[];
}
export function repository(db: Database) {
  db.execSync(schema);
  migrate(db);
  const rows = <T>(table: "schools" | "profiles" | "teams"): T[] =>
    db
      .getAllSync<{ data: string }>(`SELECT data FROM ${table} ORDER BY rowid`)
      .map((row) => JSON.parse(row.data));
  const put = (table: "schools" | "profiles" | "teams", item: { id: string }) =>
    db.runSync(
      `INSERT INTO ${table}(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data`,
      item.id,
      JSON.stringify(item),
    );
  const beforeProfiles = rows<Profile>("profiles");
  const coded = withPlayerCodes(beforeProfiles, rows<School>("schools"));
  if (coded.some((p, i) => p.playerCode !== beforeProfiles[i].playerCode)) {
    db.execSync("BEGIN IMMEDIATE");
    try {
      for (const p of coded) put("profiles", p);
      db.execSync("COMMIT");
    } catch (e) {
      db.execSync("ROLLBACK");
      throw e;
    }
  }
  const hydrate = (teams: Team[], profiles: Profile[]) =>
    teams.map((t) => ({
      ...t,
      players: t.players.map((p) => {
        const profile = profiles.find((x) => x.id === p.profileId);
        return profile ? { ...p, name: profile.fullName } : p;
      }),
    }));
  const library = (): Library => ({
    schools: rows<School>("schools"),
    profiles: rows<Profile>("profiles"),
    teams: hydrate(rows<Team>("teams"), rows<Profile>("profiles")),
  });
  const saveLibrary = (value: Library) => {
    const previousProfiles = new Map(
      rows<Profile>("profiles").map((p) => [p.id, p]),
    );
    const linked = rememberLegacyLinks({
      ...value,
      profiles: value.profiles.map((p) => {
        const legacyLinks =
          p.legacyLinks ?? previousProfiles.get(p.id)?.legacyLinks;
        return legacyLinks ? { ...p, legacyLinks } : p;
      }),
      teams: [...rows<Team>("teams"), ...value.teams],
    });
    value = {
      ...value,
      profiles: withPlayerCodes(linked.profiles, value.schools),
    };
    validateLibrary(value);
    db.execSync("BEGIN IMMEDIATE");
    try {
      for (const s of value.schools) put("schools", s);
      for (const p of value.profiles) put("profiles", p);
      for (const t of value.teams) put("teams", t);
      db.execSync("COMMIT");
    } catch (error) {
      db.execSync("ROLLBACK");
      throw error;
    }
  };
  const revisionsFor = (matchId: string) => {
    const revisions = db
      .getAllSync<{
        created_at: string;
        reason: string;
        previous_data: string;
        revised_data: string;
      }>(
        "SELECT created_at,reason,previous_data,revised_data FROM event_revisions WHERE match_id=? ORDER BY id",
        matchId,
      )
      .map((row) => ({
        createdAt: row.created_at,
        reason: row.reason,
        previous: JSON.parse(row.previous_data),
        revised: JSON.parse(row.revised_data),
      }));
    return revisions.length ? { revisions } : {};
  };
  const snapshot = (matchId?: string): Backup => {
    const allMatches = db
      .getAllSync<{ data: string }>("SELECT data FROM matches ORDER BY rowid")
      .map((row) => JSON.parse(row.data) as Match);
    const matches = matchId
      ? allMatches.filter((m) => m.id === matchId)
      : allMatches;
    if (matchId && !matches.length) throw Error("Match not found.");
    return {
      format: "boundary-school-backup",
      version: 1,
      scope: matchId ? "match" : "full",
      exportedAt: new Date().toISOString(),
      library: matchId ? null : library(),
      matches: matches.map((match) => ({
        match,
        events: db
          .getAllSync<{
            data: string;
            undone: number;
          }>(
            "SELECT data,undone FROM events WHERE match_id=? ORDER BY id",
            match.id,
          )
          .map((row) => ({
            event: JSON.parse(row.data),
            undone: !!row.undone,
          })),
        ...revisionsFor(match.id),
      })),
      preferences: matchId
        ? []
        : db
            .getAllSync<{
              key: string;
              data: string;
            }>("SELECT key,data FROM preferences ORDER BY key")
            .filter((row) => !row.key.startsWith("live"))
            .map((row) => ({ key: row.key, value: JSON.parse(row.data) })),
    };
  };
  const restoreBackup = (incoming: Backup, options: RestoreOptions) => {
    const validated = parseBackup(JSON.stringify(incoming));
    const plan = planRestore(snapshot(), validated, options);
    plan.library.profiles = withPlayerCodes(
      plan.library.profiles,
      plan.library.schools,
    );
    db.execSync("BEGIN IMMEDIATE");
    try {
      for (const school of plan.library.schools) put("schools", school);
      for (const profile of plan.library.profiles) put("profiles", profile);
      for (const team of plan.library.teams) put("teams", team);
      for (const archive of plan.matches) {
        db.runSync(
          "INSERT INTO matches(id,data) VALUES (?,?)",
          archive.match.id,
          JSON.stringify(archive.match),
        );
        for (const row of archive.events)
          db.runSync(
            "INSERT INTO events(match_id,data,undone) VALUES (?,?,?)",
            archive.match.id,
            JSON.stringify(row.event),
            row.undone ? 1 : 0,
          );
        for (const r of archive.revisions ?? [])
          db.runSync(
            "INSERT INTO event_revisions(match_id,created_at,reason,previous_data,revised_data) VALUES (?,?,?,?,?)",
            archive.match.id,
            r.createdAt,
            r.reason,
            JSON.stringify(r.previous),
            JSON.stringify(r.revised),
          );
      }
      for (const pref of plan.preferences)
        db.runSync(
          "INSERT INTO preferences(key,data) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data",
          pref.key,
          JSON.stringify(pref.value),
        );
      db.execSync("COMMIT");
      return plan;
    } catch (error) {
      db.execSync("ROLLBACK");
      throw error;
    }
  };
  return {
    snapshot,
    restoreBackup,
    getPreference<T>(key: string, fallback: T): T {
      const rows = db.getAllSync<{ data: string }>(
        "SELECT data FROM preferences WHERE key=?",
        key,
      );
      return rows.length ? JSON.parse(rows[0].data) : fallback;
    },
    setPreference(key: string, value: unknown) {
      db.runSync(
        "INSERT INTO preferences(key,data) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data",
        key,
        JSON.stringify(value),
      );
    },
    undoDelivery(matchId: string) {
      const rows = db.getAllSync<{ id: number; data: string }>(
        "SELECT id,data FROM events WHERE match_id=? AND undone=0 ORDER BY id DESC",
        matchId,
      );
      const ball = rows.find((row) =>
        ["ball", "dismissal", "endOver"].includes(
          (JSON.parse(row.data) as Event).type,
        ),
      );
      if (!ball) throw Error("No delivery to undo.");
      const ids = rows
        .filter(
          (row) =>
            row.id >= ball.id &&
            [
              "ball",
              "dismissal",
              "face",
              "replaceBatter",
              "batter",
              "bowler",
              "swap",
              "innings",
              "open",
              "end",
              "endOver",
            ].includes((JSON.parse(row.data) as Event).type),
        )
        .map((row) => row.id);
      db.execSync("BEGIN IMMEDIATE");
      try {
        for (const id of ids)
          db.runSync("UPDATE events SET undone=1 WHERE id=?", id);
        db.execSync("COMMIT");
      } catch (error) {
        db.execSync("ROLLBACK");
        throw error;
      }
    },
    library,
    saveLibrary,
    saveProfile(profile: Profile) {
      profile = withPlayerCodes(
        [
          ...rows<Profile>("profiles").filter((p) => p.id !== profile.id),
          profile,
        ],
        rows<School>("schools"),
      ).at(-1)!;
      validateProfile(profile, rows<School>("schools"));
      put("profiles", profile);
    },
    listTeams(): Team[] {
      return hydrate(rows<Team>("teams"), rows<Profile>("profiles"));
    },
    deleteTeam(teamId: string) {
      const remembered = rememberLegacyLinks(library());
      db.execSync("BEGIN IMMEDIATE");
      try {
        for (const profile of remembered.profiles) put("profiles", profile);
        db.runSync("DELETE FROM teams WHERE id=?", teamId);
        db.execSync("COMMIT");
      } catch (error) {
        db.execSync("ROLLBACK");
        throw error;
      }
    },
    saveTeam(team: Team) {
      db.runSync(
        "INSERT INTO teams(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
        team.id,
        JSON.stringify(team),
      );
    },
    listMatches(): Match[] {
      return db
        .getAllSync<{
          data: string;
        }>("SELECT data FROM matches ORDER BY rowid DESC")
        .map((x) => JSON.parse(x.data));
    },
    deleteMatch(matchId: string) {
      db.execSync("BEGIN IMMEDIATE");
      try {
        if (!db.getAllSync("SELECT id FROM matches WHERE id=?", matchId).length)
          throw Error("Match not found.");
        const publishing = db.getAllSync<{ data: string }>(
          "SELECT data FROM preferences WHERE key=?",
          "livePublications",
        );
        if (publishing.length) {
          const records = JSON.parse(publishing[0].data) as Publications;
          const record = records[matchId];
          if (
            record &&
            (record.enabled || record.lastSent || record.removePending)
          ) {
            record.enabled = false;
            record.removePending = true;
            delete record.fingerprint;
            db.runSync(
              "UPDATE preferences SET data=? WHERE key=?",
              JSON.stringify(records),
              "livePublications",
            );
          }
        }
        const archives = db.getAllSync<{ data: string }>(
          "SELECT data FROM preferences WHERE key=?",
          "livePreviousProjects",
        );
        if (archives.length) {
          const previous = JSON.parse(archives[0].data) as {
            records?: Publications;
          }[];
          let changed = false;
          for (const entry of previous) {
            const record = entry.records?.[matchId];
            if (!record) continue;
            delete record.fingerprint;
            record.enabled = false;
            record.removePending = true;
            changed = true;
          }
          if (changed)
            db.runSync(
              "UPDATE preferences SET data=? WHERE key=?",
              JSON.stringify(previous),
              "livePreviousProjects",
            );
        }
        const last = db.getAllSync<{ data: string }>(
          "SELECT data FROM preferences WHERE key=?",
          "lastMatch",
        );
        if (last.length && JSON.parse(last[0].data) === matchId)
          db.runSync(
            "UPDATE preferences SET data=? WHERE key=?",
            "null",
            "lastMatch",
          );
        // Revisions reference the match; without this a corrected match could never be deleted.
        db.runSync("DELETE FROM event_revisions WHERE match_id=?", matchId);
        db.runSync("DELETE FROM events WHERE match_id=?", matchId);
        db.runSync("DELETE FROM matches WHERE id=?", matchId);
        db.execSync("COMMIT");
      } catch (error) {
        db.execSync("ROLLBACK");
        throw error;
      }
    },
    saveMatch(match: Match) {
      db.runSync(
        "INSERT INTO matches(id,data) VALUES (?,?)",
        match.id,
        JSON.stringify(match),
      );
    },
    loadEvents(matchId: string): SavedEvent[] {
      return db
        .getAllSync<{
          id: number;
          data: string;
        }>(
          "SELECT id,data FROM events WHERE match_id=? AND undone=0 ORDER BY id",
          matchId,
        )
        .map((x) => ({ id: x.id, event: JSON.parse(x.data) }));
    },
    appendEvent(matchId: string, event: Event) {
      db.runSync(
        "INSERT INTO events(match_id,data) VALUES (?,?)",
        matchId,
        JSON.stringify(event),
      );
    },
    reviseEvents(matchId: string, revised: Event[], reason: string) {
      const current = db
        .getAllSync<{ data: string }>(
          "SELECT data FROM events WHERE match_id=? AND undone=0 ORDER BY id",
          matchId,
        )
        .map((row) => JSON.parse(row.data) as Event);
      if (!current.length) throw Error("No match events to revise.");
      db.execSync("BEGIN IMMEDIATE");
      try {
        db.runSync(
          "INSERT INTO event_revisions(match_id,created_at,reason,previous_data,revised_data) VALUES (?,?,?,?,?)",
          matchId,
          new Date().toISOString(),
          reason,
          JSON.stringify(current),
          JSON.stringify(revised),
        );
        db.runSync(
          "UPDATE events SET undone=1 WHERE match_id=? AND undone=0",
          matchId,
        );
        for (const event of revised)
          db.runSync(
            "INSERT INTO events(match_id,data,undone) VALUES (?,?,0)",
            matchId,
            JSON.stringify(event),
          );
        db.execSync("COMMIT");
      } catch (error) {
        db.execSync("ROLLBACK");
        throw error;
      }
    },
    undo(matchId: string) {
      db.runSync(
        "UPDATE events SET undone=1 WHERE id=(SELECT MAX(id) FROM events WHERE match_id=? AND undone=0)",
        matchId,
      );
    },
  };
}
