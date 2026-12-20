import React, { useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import { Button, Card, Label } from "./ui";
import * as store from "./storage";
import { shareScorePDF, shareSummaryText } from "./matchFiles";
import { matchSummary } from "./reports";
import { Scorecard } from "./MatchViews";
import { BallsView } from "./MatchAnalysisViews";
import { analyzeMatch } from "./matchAnalysis";
const choices = [
  "Parent update · text",
  "Match summary · PDF",
  "Full scorecard · PDF",
  "Ball-by-ball · PDF",
] as const;
export function MatchExport({
  matchId,
  onBackup,
}: {
  matchId: string;
  onBackup: () => void;
}) {
  const [selected, setSelected] = useState<(typeof choices)[number]>(
      choices[0],
    ),
    [busy, setBusy] = useState(false),
    lock = useRef(false);
  // Read and analyse once per match, not on every tap of a report choice.
  const { backup, saved, events, analysis } = useMemo(() => {
    const backup = store.snapshot(matchId),
      saved = backup.matches[0],
      events = saved.events.filter((e) => !e.undone).map((e) => e.event);
    return { backup, saved, events, analysis: analyzeMatch(saved.match, events) };
  }, [matchId]);
  const name = (id: string) =>
    [
      ...analysis.state.match.home.players,
      ...analysis.state.match.away.players,
    ].find((p) => p.id === id)?.name ?? "Unknown player";
  const share = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (selected === choices[0]) await shareSummaryText(backup);
      else
        await shareScorePDF(
          backup,
          selected === choices[1],
          selected === choices[3],
        );
    } catch (e) {
      Alert.alert(
        "Could not share",
        e instanceof Error ? e.message : String(e),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <>
      <Label large>Export / share</Label>
      <Card>
        <Label>Choose a report</Label>
        {choices.map((title) => (
          <Button
            key={title}
            title={title}
            secondary={selected !== title}
            disabled={busy}
            onPress={() => setSelected(title)}
          />
        ))}
        <Button
          title={busy ? "Preparing…" : "Share selected report"}
          disabled={busy}
          onPress={() => void share()}
        />
      </Card>
      <Card>
        <Label large>Report preview</Label>
        <Label muted>
          Saved figures at the time of sharing. PDFs use a clean print layout.
        </Label>
        {selected === choices[2] ? (
          <Scorecard state={analysis.state} />
        ) : selected === choices[3] ? (
          <>
            {analysis.innings.map((inn, i) => (
              <React.Fragment key={i}>
                <Label>Innings {i + 1}</Label>
                <BallsView data={inn} name={name} zero initialNewest={false} />
              </React.Fragment>
            ))}
          </>
        ) : (
          <Label>{matchSummary(saved.match, events)}</Label>
        )}
      </Card>
      <Button title="Match backup & restore" secondary onPress={onBackup} />
      <Label muted>
        Reports are for reading. A backup is needed to restore or move cricket
        data.
      </Label>
    </>
  );
}
