import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";
import { Event, Match, Team } from "./cricket";
import { repository } from "./repository";
import { createWebDatabase } from "./webDatabase";
let repo: ReturnType<typeof repository>;
export function initialize() {
  repo = repository(
    Platform.OS === "web"
      ? createWebDatabase("boundary.db")
      : SQLite.openDatabaseSync("boundary.db"),
  );
}
export const id = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
export const listTeams = () => repo.listTeams();
export const deleteTeam = (teamId: string) => repo.deleteTeam(teamId);
export const saveTeam = (team: Team) => repo.saveTeam(team);
export const listMatches = () => repo.listMatches();
export const deleteMatch = (matchId: string) => repo.deleteMatch(matchId);
export const saveMatch = (match: Match) => repo.saveMatch(match);
export const loadEvents = (matchId: string) => repo.loadEvents(matchId);
export const appendEvent = (matchId: string, event: Event) =>
  repo.appendEvent(matchId, event);
export const reviseEvents = (matchId: string, events: Event[], reason: string) =>
  repo.reviseEvents(matchId, events, reason);
export const undo = (matchId: string) => repo.undo(matchId);

export const getPreference = <T>(key: string, fallback: T): T =>
  repo.getPreference(key, fallback);
export const setPreference = (key: string, value: unknown) =>
  repo.setPreference(key, value);
export const undoDelivery = (matchId: string) => repo.undoDelivery(matchId);

export const library = () => repo.library();
export const saveLibrary = (value: import("./rosters").Library) =>
  repo.saveLibrary(value);
export const saveProfile = (value: import("./rosters").Profile) =>
  repo.saveProfile(value);

export const snapshot = (matchId?: string) => repo.snapshot(matchId);
export const restoreBackup = (
  incoming: import("./backups").Backup,
  options: import("./backups").RestoreOptions,
) => repo.restoreBackup(incoming, options);
