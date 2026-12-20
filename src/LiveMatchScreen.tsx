import React, { useEffect, useRef, useState } from "react";
import { AppState, ScrollView } from "react-native";
import { SurfaceView as View, SurfacePressable as Pressable } from "./Surface";
import { AppText as Text, FontScale } from "./Typography";
import { Label, useColors } from "./ui";
import { LiveScoreSummary, LivePlayers } from "./LiveMatchPanels";
import { FitScoringOverview } from "./ScoringStylePanels";
import { LiveMoment } from "./LiveMoment";
import { FieldDiagram } from "./WagonWheel";
import { liveScoreAdapter } from "./liveScoreAdapter";
import { conversationalLine, rowMoments } from "./liveCommentary";
import { readViewerPreference, saveViewerPreference } from "./useLiveReader";
import { textScale } from "./fontScale";
import type { WatchedScore } from "./liveReader";

export function LiveMatchScreen({ score, index, scale = 1, status = "Live" }: { score: WatchedScore; index: number; scale?: number; status?: string }) {
  const c = useColors(), i = score.innings[index], data = score.viewer?.innings[index];
  const rows = data?.rows ?? [], latest = rows.at(-1);
  const adapter = liveScoreAdapter(score, index), target = index === 1 ? score.innings[0].runs + 1 : undefined;
  const [showShots, setShowShots] = useState(() => readViewerPreference("liveShowShots", true));
  const [overviewHeight, setOverviewHeight] = useState(0);
  const [overlay, setOverlay] = useState<{ title: string; player: string } | "shot" | null>(null);
  const list = useRef<ScrollView>(null), atTop = useRef(true);
  const seen = useRef({ index, sequence: latest?.sequence ?? 0 });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; setOverlay(null); };
  const fingerprint = JSON.stringify(latest);
  useEffect(() => {
    clear();
    const previous = seen.current;
    seen.current = { index, sequence: latest?.sequence ?? 0 };
    if (!latest || previous.index !== index || latest.sequence <= previous.sequence || AppState.currentState !== "active") return;
    if (atTop.current) list.current?.scrollTo({ y: 0, animated: false });
    const queue: ({ title: string; player: string } | "shot")[] = [...rowMoments(latest)];
    if (latest.shot && showShots && score.wagonWheelEnabled) queue.push("shot");
    queue.slice(0, 4).forEach((item, n) => {
      if (!n) setOverlay(item);
      else timers.current.push(setTimeout(() => setOverlay(item), n * 3000));
    });
    if (queue.length) timers.current.push(setTimeout(() => setOverlay(null), Math.min(4, queue.length) * 3000));
    return () => { timers.current.forEach(clearTimeout); timers.current = []; };
  }, [fingerprint, index, showShots, score.wagonWheelEnabled]);
  useEffect(() => { const sub = AppState.addEventListener("change", state => { if (state !== "active") clear(); }); return () => { sub.remove(); timers.current.forEach(clearTimeout); }; }, []);
  const over = i.oversDetail.at(-1), nextOver = over?.complete && !i.ended;
  return <View accessibilityLabel="Live match fixed layout" style={{ flex: 1, minHeight: 0, paddingHorizontal: 10, gap: 5 }}>
    <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c.ink, fontSize: 13, fontWeight: "700" }}>{score.home} vs {score.away}</Text>
    <FontScale.Provider value={textScale(scale)}>
      <View accessibilityLabel="Pinned live match information" onLayout={e => setOverviewHeight(e.nativeEvent.layout.height)} style={{ height: "58%", minHeight: 0, overflow: "hidden" }}>
        <FitScoringOverview enabled height={overviewHeight}>
          <LiveScoreSummary innings={adapter.innings} school={i.team} number={index + 1} rules={adapter.rules} runRate={i.runRate.toFixed(2)} extras={Object.values(i.extras).reduce((a, b) => a + b, 0)} target={target} compact partnership={data?.partnership ? `Partnership ${data.partnership.runs} (${data.partnership.balls})` : undefined} liveControl={<Text style={{ color: c.blue, fontSize: 11, fontWeight: "700" }}>{status}</Text>} />
          <LivePlayers innings={adapter.innings} name={adapter.name} compact bowlerOversText={i.bowlers.find(b => b.current)?.overs} canSwitch={false} readOnly onSwitchBatters={() => {}} onSwitchBowler={() => {}} />
          <View style={{ gap: 4, paddingVertical: 4 }}><Text style={{ color: c.ink, fontSize: 13, fontWeight: "700" }}>This over · {nextOver ? over!.number + 1 : over?.number ?? 1}</Text>
            <View style={{ flexDirection: "row", gap: 5, flexWrap: "wrap" }}>{(nextOver ? [] : over?.balls ?? []).map((ball, n) => <View key={n} style={{ minWidth: 29, minHeight: 29, paddingHorizontal: 5, alignItems: "center", justifyContent: "center", borderRadius: c.style === "linework" ? 0 : 18, backgroundColor: ball.startsWith("W") && !ball.startsWith("Wd") ? c.red : c.tint }}><Text style={{ color: c.ink, fontSize: 12, fontWeight: "800" }}>{ball === "W0" ? "W" : ball}</Text></View>)}</View>
          </View>
          {!!score.result && <Text style={{ color: c.blue, fontSize: 13, fontWeight: "700" }}>{score.result}</Text>}
        </FitScoringOverview>
      </View>
    </FontScale.Provider>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderColor: c.line, paddingTop: 4 }}><Text style={{ color: c.ink, fontWeight: "700", fontSize: 13 }}>Latest action</Text><Pressable accessibilityRole="button" accessibilityLabel={showShots ? "Disable live shot popups" : "Enable live shot popups"} onPress={() => { saveViewerPreference("liveShowShots", !showShots); setShowShots(!showShots); clear(); }} style={{ minHeight: 32, paddingHorizontal: 8, justifyContent: "center" }}><Text style={{ color: c.blue, fontSize: 11 }}>Shot popup: {showShots ? "on" : "off"}</Text></Pressable></View>
    <View style={{ flex: 1, minHeight: 0, position: "relative" }}>
      <ScrollView ref={list} accessibilityLabel="Live commentary history" onScroll={e => { atTop.current = e.nativeEvent.contentOffset.y < 24; }} scrollEventThrottle={64} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
        {!rows.length && <Label muted>{data ? "Waiting for the first delivery." : "Detailed commentary will appear when the scorer uses the updated app."}</Label>}
        {[...rows].reverse().slice(0, 40).map(row => <View key={row.sequence} style={{ gap: 4, paddingVertical: 5, borderBottomWidth: 1, borderColor: c.line }}>
          <Text style={{ color: c.blue, fontWeight: "700", fontSize: 12 }}>{row.reference} · {row.bowler && `${row.bowler} to ${row.batter} · `}{row.score}</Text>
          <Text style={{ color: c.ink, fontSize: 13 }}>{conversationalLine(row, target)}</Text>
          {rowMoments(row).map((moment, n) => <View key={n}>{moment.player && <Text style={{ color: c.blue, fontSize: 12 }}>{moment.player}</Text>}<LiveMoment moment={moment.title} /></View>)}
        </View>)}
        {rows.length > 40 && <Text style={{ color: c.muted, fontSize: 12 }}>Open Balls for the complete delivery history.</Text>}
      </ScrollView>
      {overlay && <Pressable accessibilityRole="button" accessibilityLabel="Dismiss live event" onPress={clear} style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: c.bg, justifyContent: "center", padding: 8 }}>
        {overlay === "shot" && latest?.shot ? <><Text style={{ color: c.ink, fontSize: 13, fontWeight: "700" }}>Latest shot · {latest.reference}</Text><FieldDiagram point={latest.shot} maxSize={150} /></> : overlay !== "shot" ? <><Text style={{ color: c.blue, fontSize: 14, fontWeight: "700" }}>{overlay.player}</Text><LiveMoment moment={overlay.title} /></> : null}
      </Pressable>}
    </View>
  </View>;
}
