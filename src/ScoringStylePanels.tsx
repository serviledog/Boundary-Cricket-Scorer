import React, { useContext, useState } from "react";
import { useWindowDimensions } from "react-native";
import { SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import { AppText as Text, FontScale } from "./Typography";
import { useColors } from "./ui";
import { bowlerOvers, inningsOvers, type Delivery, type Rules } from "./cricket";
import { readableText } from "./display";
import { chaseFacts } from "./scoringStyles";
import type { LiveScoreSummary, LivePlayers } from "./LiveMatchPanels";

type SummaryProps = React.ComponentProps<typeof LiveScoreSummary> & { pendingRules?: Rules | null };
export function AdditionalScoreSummary({ innings: s, school, number, rules, runRate, extras, target, compact, partnership, liveControl, pendingRules }: SummaryProps) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const fontScale = useContext(FontScale);
  const board = c.style === "scoreboard", pad = c.style === "fieldpad";
  const chase = chaseFacts(s, rules, target, pendingRules);
  // The large total is deliberately responsive; body text still honours the
  // scorer's independent text scale, including at 125% on compact phones.
  const size = Math.min(compact ? 48 : 72, width * 0.19) / Math.max(1, fontScale);
  const small = compact ? 10 : 11;
  const overs = <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c.ink, fontWeight: "700", fontSize: compact ? 21 : 25 }}>{inningsOvers(s)}<Text style={{ color: c.muted, fontSize: 11, fontWeight: "400" }}> / {rules.overs} ov</Text></Text>;
  const total = <Text accessibilityLabel={`Score ${s.runs} for ${s.wickets}`} numberOfLines={1} adjustsFontSizeToFit style={{ color: c.ink, fontSize: size, lineHeight: size * 1.08, fontWeight: "700", includeFontPadding: false, fontVariant: ["tabular-nums"] }}>{s.runs}<Text style={{ color: board ? c.ink : c.muted, fontSize: size * 0.44, lineHeight: size * 0.52, fontWeight: "500" }}> / {s.wickets}</Text></Text>;
  const breakdown = <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c.muted, fontSize: small }}>Wd {s.extras.wide} · Nb {s.extras.noBall} · B {s.extras.bye} · Lb {s.extras.legBye}</Text>;
  const chaseText = !chase ? "" : chase.needed === 0 ? "Target reached" : `Need ${chase.needed}${chase.balls !== null ? ` from ${chase.balls} balls` : ""}`;
  return <View accessibilityLabel={`${c.style} score summary`} style={{ backgroundColor: c.bg, borderWidth: board ? 1 : 0, borderColor: c.line, borderRadius: board ? 3 : 0, padding: board ? 5 : 2, gap: 2 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: c.ink, fontWeight: "600", fontSize: 12 }}>{board ? school.toUpperCase() : school}</Text>
      {liveControl}
    </View>
    {board ? <>
      <View style={{ alignItems: "center" }}>{total}</View>
      <View style={{ flexDirection: "row", borderTopWidth: 1, borderColor: c.line, paddingTop: compact ? 3 : 4 }}>
        {[["Overs", inningsOvers(s) + ` / ${rules.overs}`], ["CRR", runRate], [chase?.requiredRate ? "Required" : "Extras", chase?.requiredRate ?? String(extras)]].map(([label, value]) => <View key={label} style={{ flex: 1, alignItems: "center", flexDirection: compact ? "row" : "column", justifyContent: "center", gap: compact ? 4 : 1 }}><Text style={{ color: c.muted, fontSize: small }}>{label}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c.ink, fontSize: 15, fontWeight: "600" }}>{value}</Text></View>)}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 6, backgroundColor: c.card, padding: compact ? 3 : 5 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: c.ink, fontSize: 11 }}>{chase ? chaseText : `Innings ${number}`}</Text>
        <Text style={{ color: c.muted, fontSize: small }}>{chase ? `Target ${target}` : `Extras ${extras}`}</Text>
      </View>
    </> : <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
        <View style={{ flex: 1 }}>{total}</View>
        {pad && chase ? <View style={{ backgroundColor: c.tint, borderLeftWidth: 2, borderColor: c.blue, paddingVertical: 5, paddingHorizontal: 10, minWidth: 92 }}>
          <Text style={{ color: c.muted, fontSize: small }}>{chase.needed ? "TO WIN" : "TARGET REACHED"}</Text>
          <Text style={{ color: c.ink, fontSize: 28, fontWeight: "700", lineHeight: 31 }}>{chase.needed}</Text>
          {chase.balls !== null && <Text style={{ color: c.muted, fontSize: 11 }}>from {chase.balls} balls</Text>}
        </View> : <View style={{ alignItems: "flex-end", gap: 2 }}>{overs}<Text style={{ color: c.muted, fontSize: 12 }}>CRR {runRate}</Text><Text style={{ color: c.muted, fontSize: small }}>Innings {number} · Extras {extras}</Text></View>}
      </View>
      {pad && chase ? <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 6, borderTopWidth: 1, borderColor: c.line, paddingTop: 3 }}>{overs}<Text style={{ color: c.muted, fontSize: 11 }}>CRR {runRate}</Text><Text style={{ color: c.muted, fontSize: 11 }}>Target {target}</Text></View> : chase && <Text style={{ color: c.ink, fontSize: 12 }}>Target {target} · {chaseText}</Text>}
    </>}
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 5 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: c.muted, fontSize: small }}>{board || pad ? `Innings ${number} · ` : ""}{partnership ?? `Extras ${extras}`}</Text>
      {breakdown}
    </View>
  </View>;
}

export function AdditionalPlayers({ innings: s, name, compact, canSwitch, onSwitchBatters, onSwitchBowler, showBowler = true, batterOptions, bowlerOptions, readOnly = false, bowlerOversText }: React.ComponentProps<typeof LivePlayers>) {
  const c = useColors(), board = c.style === "scoreboard", pad = c.style === "fieldpad";
  const ids = [s.striker, s.nonStriker].sort((a,b) => {
    const pos = (id: string | null) => id && s.battingOrder.includes(id) ? s.battingOrder.indexOf(id) : Number.MAX_SAFE_INTEGER;
    return pos(a) - pos(b);
  });
  const figures = (id: string | null) => {
    const b = id ? s.batters[id] : undefined;
    return [b?.runs ?? 0, b?.balls ?? 0, b?.fours ?? 0, b?.sixes ?? 0];
  };
  const optionsHeading = <Pressable accessibilityRole="button" accessibilityLabel={readOnly ? "Batters" : "Batter options. Long press to open."} disabled={!canSwitch} onLongPress={onSwitchBatters} style={{ flex: 1, minHeight: 22, justifyContent: "center" }}><Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c.muted, fontSize: 10 }}>BATTERS{!readOnly && " · Long press for options"}</Text></Pressable>;
  return <View accessibilityLabel={`${c.style} player figures`} style={{ gap: 4, position: "relative", zIndex: 2 }}>
    {board ? <>
      {optionsHeading}
      <View style={{ flexDirection: "row", gap: 7 }}>
        {ids.map((id,i) => {
          const [runs,balls,fours,sixes] = figures(id), facing = !!id && id === s.striker;
          return <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${facing ? "Facing batter" : "Non-facing batter"} ${name(id)}. Long press to switch ends.`} accessibilityState={{ selected: facing }} disabled={!canSwitch || !id} onLongPress={e => { e?.stopPropagation(); onSwitchBatters(); }} style={{ flex: 1, borderWidth: 1, borderTopWidth: facing ? 3 : 1, borderColor: facing ? c.blue : c.line, backgroundColor: c.bg, borderRadius: 3, padding: compact ? 6 : 8, paddingTop: facing ? 4 : 6, gap: 3 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}><Text style={{ width: 12, color: c.blue, fontSize: 12 }}>{facing ? "*" : " "}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: facing ? readableText(c.blue,c.bg) : c.ink, fontSize: 12, fontWeight: "600" }}>{id ? name(id) : "—"}</Text></View>
            <Text style={{ color: c.ink, fontSize: 21, fontWeight: "700" }}>{runs}<Text style={{ color: c.muted, fontSize: 11, fontWeight: "400" }}> off {balls}</Text></Text>
            <Text style={{ color: c.muted, fontSize: 10 }}>{fours} fours · {sixes} sixes</Text>
          </Pressable>;
        })}
      </View>
    </> : <View style={{ backgroundColor: pad ? c.card : c.bg, borderWidth: pad ? 1 : 0, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line, borderRadius: pad ? 8 : 0, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: pad ? 5 : 0, gap: 2 }}>{optionsHeading}{["R","B","4","6"].map(label => <Text key={label} style={{ width: 25, textAlign: "right", color: c.muted, fontSize: 11 }}>{label}</Text>)}</View>
      {ids.map((id,i) => {
        const facing = !!id && id === s.striker;
        const bg = pad && facing ? c.tint : pad ? c.card : c.bg;
        return <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${facing ? "Facing batter" : "Non-facing batter"} ${name(id)}. Long press to switch ends.`} accessibilityState={{ selected: facing }} disabled={!canSwitch || !id} onLongPress={e => { e?.stopPropagation(); onSwitchBatters(); }} style={{ flexDirection: "row", alignItems: "center", gap: 2, minHeight: compact ? 31 : 36, paddingHorizontal: pad ? 5 : 0, backgroundColor: bg, borderTopWidth: i ? 1 : 0, borderLeftWidth: pad ? 3 : 0, borderLeftColor: facing ? c.blue : "transparent", borderTopColor: c.line }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", minWidth: 0 }}><Text style={{ width: 12, fontSize: 13, color: readableText(c.blue,bg) }}>{facing ? "*" : " "}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: facing ? readableText(c.blue,bg) : readableText(c.ink,bg), fontSize: 13, fontWeight: "600" }}>{id ? name(id) : "—"}</Text></View>
          {figures(id).map((v,j) => <Text key={j} style={{ width: 25, color: readableText(facing ? c.blue : c.ink,bg), fontSize: 12, fontWeight: j===0 ? "600" : "400", textAlign: "right" }}>{v}</Text>)}
        </Pressable>;
      })}
    </View>}
    {batterOptions && <View style={{ position: "absolute", top: compact ? 87 : 100, left: 0, right: 0, zIndex: 10, elevation: 8, borderWidth: 1, borderColor: c.line, borderRadius: 7, padding: 5, backgroundColor: c.card }}>{batterOptions}</View>}
    {showBowler && <Pressable accessibilityRole="button" accessibilityLabel={readOnly ? "Current bowler" : "Current bowler. Long press to change bowler."} disabled={readOnly || s.ended || !s.bowler} onLongPress={onSwitchBowler} style={{ backgroundColor: pad ? c.card : c.bg, borderWidth: pad ? 1 : 0, borderBottomWidth: 1, borderColor: c.line, borderRadius: pad ? 7 : 0, padding: pad ? 5 : 2, minHeight: 39, justifyContent: "center", gap: 2 }}>
      <Text style={{ color: c.muted, fontSize: 10 }}>BOWLER{!readOnly && " · Long press for options"}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: c.ink, fontSize: 13 }}>{s.bowler ? name(s.bowler) : "Opening bowler"}</Text><Text style={{ color: c.muted, fontSize: 11 }}>{bowlerOversText ?? bowlerOvers(s.bowler ? s.bowlers[s.bowler] : undefined)} ov · {s.bowler ? s.bowlers[s.bowler]?.runs ?? 0 : 0}/{s.bowler ? s.bowlers[s.bowler]?.wickets ?? 0 : 0}</Text></View>
    </Pressable>}
    {showBowler && bowlerOptions && <View style={{ position: "absolute", top: compact ? 122 : 138, left: 0, right: 0, zIndex: 10, elevation: 8, padding: 5, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>{bowlerOptions}</View>}
  </View>;
}

export function AdditionalScoringControls({ zero, onRun, onExtra, onWicket, onActions }: {
  zero: boolean; onRun: (runs: number) => void; onExtra: (kind: Delivery["kind"]) => void; onWicket: () => void; onActions: () => void;
}) {
  const c = useColors(), line = c.style === "linework", pad = c.style === "fieldpad";
  const key = (label: string, action: () => void, row: number, column: number, wide = false, wicket = false) => {
    const background = line || !pad ? c.bg : row < 2 || row === 3 ? c.card : c.tint;
    return <Pressable key={label} accessibilityRole="button" accessibilityLabel={row < 2 ? label === "+" ? "Other runs" : label === "•" ? "Dot ball" : `${label} runs` : label} onPress={action} style={({ pressed }) => ({ flex: 1, minHeight: row < 2 ? 52 : row === 2 ? 44 : 48, backgroundColor: pressed ? c.tint : background, borderWidth: line ? 0 : 1, borderTopWidth: line && row >= 2 ? 1 : line ? 0 : 1, borderRightWidth: line && !wide && column < 3 ? 1 : line && wide && column === 0 ? 1 : line ? 0 : 1, borderColor: wicket && !line ? c.red : c.line, borderRadius: line ? 0 : pad ? 8 : 3, alignItems: "center", justifyContent: "center", paddingHorizontal: 3, opacity: pressed ? 0.75 : 1 })}><Text numberOfLines={1} adjustsFontSizeToFit style={{ color: readableText(wicket ? c.red : c.ink, background), fontSize: row < 2 ? 25 : row === 2 ? 13 : 14, fontWeight: row < 2 ? "700" : "600" }}>{label}</Text></Pressable>;
  };
  return <View accessibilityLabel={`${c.style} scoring keypad`} style={{ gap: line ? 0 : 6, borderTopWidth: line ? 1 : 0, borderColor: c.line }}>
    <View style={{ flexDirection: "row", gap: line ? 0 : 6 }}>{[0,1,2,3].map((n,i) => key(n === 0 && !zero ? "•" : String(n), () => onRun(n), 0, i))}</View>
    <View style={{ flexDirection: "row", gap: line ? 0 : 6 }}>{[4,5,6].map((n,i) => key(String(n), () => onRun(n), 1, i))}{key("+", () => onExtra("run"), 1, 3)}</View>
    <View style={{ flexDirection: "row", gap: line ? 0 : 6 }}>{([['Wide','wide'],['No-ball','noBall'],['Bye','bye'],['Leg-bye','legBye']] as const).map(([label,kind],i) => key(label, () => onExtra(kind), 2, i))}</View>
    <View style={{ flexDirection: "row", gap: line ? 0 : 6 }}>{key("Wicket", onWicket, 3, 0, true, true)}{key("Match actions", onActions, 3, 1, true)}</View>
  </View>;
}

// The keypad stays fixed. On exceptionally short screens, fit only the new
// information panels into their measured space so no current-over balls hide
// behind it. Transforming the wrapper preserves native hit testing and avoids
// changing the saved text-scale preference or any of the original styles.
export function FitScoringOverview({ enabled, height, children }: { enabled: boolean; height: number; children: React.ReactNode }) {
  const [contentHeight, setContentHeight] = useState(0);
  if (!enabled) return <>{children}</>;
  const scale = height > 0 && contentHeight > 0 ? Math.min(1, Math.max(1, height - 5) / contentHeight) : 1;
  return <View onLayout={event => setContentHeight(event.nativeEvent.layout.height)} style={{ gap: 4, transformOrigin: "top center", transform: [{ scale }] }}>{children}</View>;
}
