import { SurfaceView as View } from "./Surface";
import React, { useRef, useState } from "react";
import { Alert } from "react-native";
import { Backup, parseBackup, planRestore } from "./backups";
import {
  chooseBackupFile,
  exportBackupFile,
  shareScorePDF,
  shareSummaryText,
} from "./matchFiles";
import { matchSummary } from "./reports";
import * as store from "./storage";
import { Button, Card, Field, Label, Toggle } from "./ui";
export function BackupManager({
  matchId,
  onRestored,
}: {
  matchId?: string;
  onRestored: () => void;
}) {
  const [incoming, setIncoming] = useState<Backup | null>(null),
    [restorePrefs, setRestorePrefs] = useState(true),
    [replaceRoster, setReplaceRoster] = useState(false),
    [text, setText] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = async (work: () => void | Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await work();
    } catch (e) {
      Alert.alert("Action failed", e instanceof Error ? e.message : String(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const current = matchId ? store.snapshot(matchId) : null;
  let plan: ReturnType<typeof planRestore> | null = null,
    error = "";
  try {
    if (incoming)
      plan = planRestore(store.snapshot(), incoming, {
        replaceRosterDetails: replaceRoster,
        restorePreferences: restorePrefs,
      });
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const preview = (value: string) => {
    const file = parseBackup(value);
    planRestore(store.snapshot(), file, {
      replaceRosterDetails: false,
      restorePreferences: true,
    });
    setIncoming(file);
    setReplaceRoster(false);
    setRestorePrefs(true);
  };
  return (
    <View style={{ gap: 16 }}>
      {current ? (
        <>
          <Card>
            <Label large>Share this match</Label>
            <Label muted>
              Share a short text update or a PDF. Reports use the saved score at
              the time of sharing.
            </Label>
            <Button
              title="Share match summary · text"
              disabled={busy}
              onPress={() =>
                run(() => shareSummaryText(store.snapshot(matchId)))
              }
            />
            <Button
              title="Share match summary · PDF"
              secondary
              disabled={busy}
              onPress={() =>
                run(() => shareScorePDF(store.snapshot(matchId), true))
              }
            />
            <Button
              title="Share full scorecard · PDF"
              secondary
              disabled={busy}
              onPress={() => run(() => shareScorePDF(store.snapshot(matchId)))}
            />
          </Card>
          <Card>
            <Label large>Summary preview</Label>
            <Label>
              {matchSummary(
                current.matches[0].match,
                current.matches[0].events
                  .filter((e) => !e.undone)
                  .map((e) => e.event),
              )}
            </Label>
          </Card>
          <Card>
            <Label large>Match backup</Label>
            <Label muted>
              Includes both innings, rule/player changes, saved progress and
              Undo history. Restore on another device running Boundary.
            </Label>
            <Button
              title="Export this match backup"
              disabled={busy}
              onPress={() =>
                run(async () => {
                  if (await exportBackupFile(store.snapshot(matchId)))
                    Alert.alert(
                      "Backup exported",
                      "The match backup was saved to your selected folder.",
                    );
                })
              }
            />
            <Button
              title="Share this match backup"
              secondary
              disabled={busy}
              onPress={() =>
                run(() =>
                  exportBackupFile(store.snapshot(matchId), true).then(
                    () => {},
                  ),
                )
              }
            />
          </Card>
        </>
      ) : (
        <>
          <Card>
            <Label large>Full backup</Label>
            <Label muted>
              All matches and their Undo history, schools, player profiles,
              teams, display choices and default match settings. Roster files
              include player names and dates of birth.
            </Label>
            <Button
              title="Export full backup"
              disabled={busy}
              onPress={() =>
                run(async () => {
                  if (await exportBackupFile(store.snapshot()))
                    Alert.alert(
                      "Backup exported",
                      "The full backup was saved to your selected folder.",
                    );
                })
              }
            />
            <Button
              title="Share full backup"
              secondary
              disabled={busy}
              onPress={() =>
                run(() =>
                  exportBackupFile(store.snapshot(), true).then(() => {}),
                )
              }
            />
          </Card>
        </>
      )}
      <Card>
        <Label large>Restore a backup</Label>
        <Label muted>
          Preview first. Existing matches are kept; a different version with the
          same ID is restored as a separate copy. Identical matches are skipped.
        </Label>
        <Button
          title="Choose backup file"
          secondary
          disabled={busy}
          onPress={() =>
            run(async () => {
              const value = await chooseBackupFile();
              if (value !== null) preview(value);
            })
          }
        />
        <Field
          label="Or paste Boundary backup JSON"
          value={text}
          onChange={setText}
          multiline
        />
        <Button
          title="Preview backup"
          secondary
          disabled={busy}
          onPress={() => run(() => preview(text))}
        />
      </Card>
      {error && <Label>{error}</Label>}
      {incoming && plan && (
        <Card>
          <Label large>Restore preview</Label>
          <Label>
            {incoming.scope === "full" ? "Full backup" : "Match backup"} ·{" "}
            {incoming.matches.length} saved matches
          </Label>
          <Label>
            {plan.addedMatches} to add · {plan.copiedMatches} as separate copies
            · {plan.skippedMatches} identical matches skipped
          </Label>
          <Label>
            {plan.addedProfiles} new profiles · {plan.rosterConflicts} roster ID
            conflicts
          </Label>
          {incoming.library && (
            <Toggle
              label="Use incoming roster details for conflicting IDs"
              value={replaceRoster}
              onChange={setReplaceRoster}
              help="Off keeps saved school, player and team details."
            />
          )}
          {incoming.preferences.length > 0 && (
            <Toggle
              label="Restore display and default settings"
              value={restorePrefs}
              onChange={setRestorePrefs}
              help="Applies the settings saved in this backup, including the last active match."
            />
          )}
          <Button
            title="Confirm backup restore"
            disabled={busy}
            onPress={() =>
              run(() => {
                const result = store.restoreBackup(incoming, {
                  replaceRosterDetails: replaceRoster,
                  restorePreferences: restorePrefs,
                });
                setIncoming(null);
                setText("");
                onRestored();
                Alert.alert(
                  "Backup restored",
                  `${result.addedMatches} matches added; ${result.skippedMatches} identical matches skipped. Existing scores were kept.`,
                );
              })
            }
          />
        </Card>
      )}
    </View>
  );
}
