import { resetDirectoryService } from "./directoryService";
import { resetSecureStore } from "./secureStore";
import { DatabaseSync } from "node:sqlite";
import { repository } from "../../src/repository";
let db: DatabaseSync;
let repo: ReturnType<typeof repository>;
export function reset() {
  resetSecureStore();
  resetDirectoryService();
  if (db) db.close();
  db = new DatabaseSync(":memory:");
  repo = repository({
    execSync: (sql) => db.exec(sql),
    runSync: (sql, ...args) => db.prepare(sql).run(...args),
    getAllSync: <T>(sql: string, ...args: (string | number)[]) =>
      db.prepare(sql).all(...args) as T[],
  });
}
export function initialize() {
  if (!db) reset();
}
export const id = () => crypto.randomUUID();
export const listTeams = () => repo.listTeams();
export const deleteTeam = (teamId: string) => repo.deleteTeam(teamId);
export const saveTeam = (...args: Parameters<typeof repo.saveTeam>) =>
  repo.saveTeam(...args);
export const listMatches = () => repo.listMatches();
export const deleteMatch = (matchId: string) => repo.deleteMatch(matchId);
export const saveMatch = (...args: Parameters<typeof repo.saveMatch>) =>
  repo.saveMatch(...args);
export const loadEvents = (...args: Parameters<typeof repo.loadEvents>) =>
  repo.loadEvents(...args);
export const appendEvent = (...args: Parameters<typeof repo.appendEvent>) =>
  repo.appendEvent(...args);
export const undoDelivery = (...args: Parameters<typeof repo.undoDelivery>) =>
  repo.undoDelivery(...args);
export const reviseEvents = (...args: Parameters<typeof repo.reviseEvents>) =>
  repo.reviseEvents(...args);
export const getPreference = <T>(key: string, fallback: T) =>
  repo.getPreference(key, fallback);
export const setPreference = (key: string, value: unknown) =>
  repo.setPreference(key, value);

export const library = () => repo.library();
export const saveLibrary = (...args: Parameters<typeof repo.saveLibrary>) =>
  repo.saveLibrary(...args);
export const saveProfile = (...args: Parameters<typeof repo.saveProfile>) =>
  repo.saveProfile(...args);

export const snapshot = (matchId?: string) => repo.snapshot(matchId);
export const restoreBackup = (...args: Parameters<typeof repo.restoreBackup>) =>
  repo.restoreBackup(...args);
