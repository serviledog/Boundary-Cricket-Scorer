import { MatchStars } from "./RecognitionViews";
import React from "react";
import { ScrollView, PanResponder } from "react-native";
import { SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import { AppText as Text } from "./Typography";
import { AppIcon, AppIconName } from "./AppIcon";
import { MatchTab, swipedTab } from "./matchNavigation";
import { Button, useColors, ui } from "./ui";
import { analyzeMatch } from "./matchAnalysis";
import { Scorecard, Stats } from "./MatchViews";
import { Partnerships, BallsView } from "./MatchAnalysisViews";
import { WagonStats } from "./WagonWheel";
import { teamsFor } from "./cricket";

const analysisTabs: [MatchTab, AppIconName][] = [
  ["Scorecard", "scorecard"], ["Overs", "overs"], ["Comparison", "comparison"],
  ["Balls", "balls"], ["Match stars", "star"],
];

export function MatchTabs({ selected, onSelect, onBack, onMatch, onTeams, onMore }: {
  selected: MatchTab; onSelect: (tab: MatchTab) => void; onBack: () => void;
  onMatch: () => void; onTeams: () => void; onMore: () => void;
}) {
  const c = useColors();
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => selected !== "Scoring" && Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderRelease: (_e, g) => onSelect(swipedTab(selected, g.dx, g.dy, 0, 360)),
  });
  const primary: [string, AppIconName, () => void][] = [
    ["Back", "back", onBack], ["Match", "match", onMatch], ["Teams", "teams", onTeams],
    ["Stats", "stats", () => onSelect(selected === "Scoring" ? "Scorecard" : selected)], ["Menu", "menu", onMore],
  ];
  return (
    <View {...swipe.panHandlers} accessibilityLabel="Match navigation" style={{ flexShrink: 0 }}>
      {selected !== "Scoring" && (
        <View style={{ flexDirection: "row", borderTopWidth: 1, borderColor: c.line, backgroundColor: c.bg }}>
          {analysisTabs.map(([tab, icon]) => (
            <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={tab} accessibilityState={{ selected: selected === tab }} onPress={() => onSelect(tab)} style={{ flex: 1, minHeight: 55, alignItems: "center", justifyContent: "center", gap: 2, borderTopWidth: 3, borderTopColor: selected === tab ? c.blue : "transparent", backgroundColor: selected === tab ? c.tint : c.bg, paddingHorizontal: 2 }}>
              <AppIcon name={icon} color={selected === tab ? c.blue : c.ink} size={19} />
              <Text numberOfLines={2} adjustsFontSizeToFit style={{ color: c.ink, fontSize: 9, fontWeight: selected === tab ? "800" : "500", textAlign: "center" }}>{tab}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={{ flexDirection: "row", borderTopWidth: 1, borderColor: c.line, backgroundColor: c.bg }}>
        {primary.map(([item, icon, action]) => {
          const active = item === "Stats" && selected !== "Scoring";
          return <Pressable key={item} accessibilityRole="button" accessibilityLabel={item} accessibilityState={{ selected: active }} onPress={action} style={{ flex: 1, minHeight: 57, justifyContent: "center", alignItems: "center", gap: 2, paddingVertical: 4, borderTopWidth: 3, borderTopColor: active ? c.blue : "transparent", backgroundColor: active ? c.tint : "transparent" }}>
            <AppIcon name={icon} color={active ? c.blue : c.ink} size={21} />
            <Text style={{ fontSize: 10, fontWeight: active ? "800" : "600", textAlign: "center", color: c.ink }}>{item}</Text>
          </Pressable>;
        })}
      </View>
    </View>
  );
}

export function MatchReview({ analysis, tab, index, onIndex, zero, onExport, wagonPlayer, onWagonPlayer, onCorrect }: {
  wagonPlayer?: string; onWagonPlayer?: (id: string) => void; analysis: ReturnType<typeof analyzeMatch>;
  tab: MatchTab; index: number; onIndex: (i: number) => void; zero: boolean; onExport: () => void;
  onCorrect?: (sequence: number) => void;
}) {
  const { state } = analysis, selected = Math.min(index, state.innings.length - 1), innings = state.innings[selected];
  const name = (id: string) => [...state.match.home.players, ...state.match.away.players].find((p) => p.id === id)?.name ?? "Unknown player";
  return <ScrollView key={tab} accessibilityLabel={`${tab} view`} contentContainerStyle={{ gap: 12, padding: 4, paddingBottom: 16 }}>
    <Button title="Export / share" secondary small onPress={onExport} />
    {tab === "Scorecard" ? <><Scorecard state={state} selectedIndex={selected} onSelectIndex={onIndex} zero={zero} /><Partnerships data={analysis.innings[selected]} name={name} /></>
    : tab === "Overs" ? <><Stats state={state} selectedIndex={selected} onSelectIndex={onIndex} includeWagon={false} view="overs" /><Partnerships data={analysis.innings[selected]} name={name} /><WagonStats key={selected} innings={innings} batting={teamsFor(state.match, selected).batting} analysis={analysis.innings[selected]} selectedPlayer={wagonPlayer} onSelectPlayer={onWagonPlayer} /></>
    : tab === "Comparison" ? <Stats state={state} selectedIndex={selected} onSelectIndex={onIndex} includeWagon={false} view="comparison" />
    : tab === "Match stars" ? <MatchStars match={state.match} events={analysis.events} />
    : <><View style={ui.row}>{state.innings.map((_, i) => <View style={ui.flex} key={i}><Button title={`${teamsFor(state.match, i).batting.name} · ${i + 1}`} small secondary={i !== selected} onPress={() => onIndex(i)} /></View>)}</View><BallsView data={analysis.innings[selected]} name={name} zero={zero} onCorrect={onCorrect} /></>}
  </ScrollView>;
}
