import React, { useEffect, useRef } from "react";
import { useWindowDimensions } from "react-native";
import { SurfaceView as View, SurfacePressable as Pressable } from "./Surface";
import { AppText as Text } from "./Typography";
import { Innings, Rules, Team, bowlerOvers, inningsOvers } from "./cricket";
import { useColors, ui } from "./ui";
import { isAdditionalScoringStyle } from "./scoringStyles";
import { AdditionalScoreSummary, AdditionalPlayers } from "./ScoringStylePanels";
export function LiveScoreSummary({
  innings: s,
  school,
  number,
  rules,
  runRate,
  extras,
  target,
  compact,
  onBottom,
  scrollOffset = 0,
  liveControl,
  partnership,
  pendingRules,
}: {
  pendingRules?: Rules | null;
  liveControl?: React.ReactNode;
  partnership?: string;
  innings: Innings;
  school: string;
  number: number;
  rules: Rules;
  runRate: string;
  extras: number;
  target?: number;
  compact: boolean;
  onBottom?: (bottom: number) => void;
  scrollOffset?: number;
}) {
  const c = useColors(),
    book = c.style === "scorebook",
    night = c.style === "nightfall";
  const ref = useRef<React.ElementRef<typeof View>>(null);
  const { width } = useWindowDimensions();
  const measure = () =>
    ref.current?.measureInWindow((x, y, w, h) => {
      if (h > 0 && Number.isFinite(y + h)) onBottom?.(y + h);
    });
  useEffect(measure, [scrollOffset]);
  const scoreSize = Math.min(80, width * 0.2);
  const detailSize = compact ? 11 : 12;
  const details = (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{ color: c.muted, fontSize: detailSize }}
    >
      Innings {number} · Extras {extras}
    </Text>
  );
  const breakdown = (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{ color: c.muted, fontSize: compact ? 10 : 11 }}
    >
      Wd {s.extras.wide} · Nb {s.extras.noBall} · B {s.extras.bye} · Lb{" "}
      {s.extras.legBye}
    </Text>
  );
  const overs = (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{ color: c.ink, fontSize: night ? 20 : 22, fontWeight: "700" }}
    >
      {inningsOvers(s)}
      <Text style={{ fontSize: 14, fontWeight: "400" }}>
        {" "}
        / {rules.overs} ov
      </Text>
    </Text>
  );
  const rate = (
    <Text
      adjustsFontSizeToFit
      numberOfLines={1}
      style={{ color: c.muted, fontSize: night ? 14 : 16 }}
    >
      CRR {runRate}
    </Text>
  );
  const total = (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.55}
      style={{
        color: c.ink,
        fontSize: scoreSize,
        lineHeight: scoreSize * 1.06,
        includeFontPadding: false,
        fontWeight: "800",
        fontVariant: ["tabular-nums"],
        flexShrink: 1,
      }}
    >
      {s.runs}
      <Text style={{ fontSize: scoreSize * 0.4, fontWeight: "500" }}>
        {" "}
        / {s.wickets}
      </Text>
    </Text>
  );
  if (isAdditionalScoringStyle(c.style))
    return <View ref={ref} collapsable={false} accessibilityLabel="Live score summary" onLayout={measure}>
      <AdditionalScoreSummary innings={s} school={school} number={number} rules={rules} runRate={runRate} extras={extras} target={target} compact={compact} partnership={partnership} liveControl={liveControl} pendingRules={pendingRules} />
    </View>;
  return (
    <View
      ref={ref}
      collapsable={false}
      accessibilityLabel="Live score summary"
      onLayout={measure}
      style={{
        backgroundColor: book ? "transparent" : c.card,
        borderRadius: book ? 0 : night ? 20 : 16,
        padding: compact ? 12 : 14,
        borderBottomWidth: book ? 2 : 0,
        borderColor: c.ink,
        gap: compact ? 5 : 8,
      }}
    >
      <View style={[ui.row, { justifyContent: "space-between" }]}>
        <Text
          numberOfLines={2}
          style={{ flex: 1, color: c.ink, fontWeight: "600", fontSize: 13 }}
        >
          {school}
        </Text>
        {liveControl}
      </View>
      {partnership && (
        <Text style={{ color: c.muted, fontSize: 11 }}>{partnership}</Text>
      )}
      {night ? (
        <>
          <View style={{ alignItems: "center", gap: 1 }}>
            {total}
            {details}
          </View>
          <View
            style={[
              ui.row,
              { justifyContent: "space-between", alignItems: "center", gap: 8 },
            ]}
          >
            <View style={{ flex: 1 }}>{rate}</View>
            <View style={{ flex: 1.25, alignItems: "center" }}>{breakdown}</View>
            <View style={{ flex: 1, alignItems: "flex-end" }}>{overs}</View>
          </View>
        </>
      ) : (
        <View
          style={[
            ui.row,
            { justifyContent: "space-between", gap: 10, alignItems: "center" },
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>{total}</View>
          <View
            style={{
              alignItems: "flex-end",
              gap: compact ? 5 : 8,
              flexShrink: 0,
              maxWidth: "54%",
            }}
          >
            <View style={{ alignItems: "flex-end", gap: 2 }}>
              {overs}
              {rate}
            </View>
            {details}
            {breakdown}
          </View>
        </View>
      )}
      {target !== undefined && (
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            color: c.muted,
            fontSize: detailSize,
            textAlign: night ? "center" : "left",
          }}
        >
          Target {target} · Need {Math.max(0, target - s.runs)}
        </Text>
      )}
    </View>
  );
}
export function LivePlayers({
  innings: s,
  name,
  compact,
  canSwitch,
  onSwitchBatters,
  onSwitchBowler,
  showBowler = true,
  batterOptions,
  bowlerOptions,
  readOnly = false,
  bowlerOversText,
}: {
  innings: Innings;
  name: (id: string | null) => string;
  compact: boolean;
  canSwitch: boolean;
  onSwitchBatters: () => void;
  onSwitchBowler: () => void;
  showBowler?: boolean;
  batterOptions?: React.ReactNode;
  bowlerOptions?: React.ReactNode;
  readOnly?: boolean;
  bowlerOversText?: string;
}) {
  const c = useColors(),
    night = c.style === "nightfall",
    book = c.style === "scorebook";
  if (isAdditionalScoringStyle(c.style))
    return <AdditionalPlayers innings={s} name={name} compact={compact} canSwitch={canSwitch} onSwitchBatters={onSwitchBatters} onSwitchBowler={onSwitchBowler} showBowler={showBowler} batterOptions={batterOptions} bowlerOptions={bowlerOptions} readOnly={readOnly} bowlerOversText={bowlerOversText} />;
  const heading = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Batter options. Long press to open."
      disabled={!canSwitch}
      onLongPress={onSwitchBatters}
      style={{ minHeight: 24, justifyContent: "center" }}
    >
      <Text style={{ color: c.ink, fontWeight: "600", fontSize: 12 }}>
        BATTERS {!readOnly && <Text style={{ color: c.muted, fontWeight: "400" }}>(Long press for options)</Text>}
      </Text>
    </Pressable>
  );
  const figures = (id: string | null) => {
    const b = id ? s.batters[id] : undefined;
    return [b?.runs ?? 0, b?.balls ?? 0, b?.fours ?? 0, b?.sixes ?? 0];
  };
  // Keep the established batter in the first row. Changing ends changes only
  // the striker marker; it must not make the two names jump between rows.
  const activeBatters = [s.striker, s.nonStriker].sort((a, b) => {
    const position = (id: string | null) => {
      const found = id ? s.battingOrder.indexOf(id) : -1;
      return found < 0 ? Number.MAX_SAFE_INTEGER : found;
    };
    return position(a) - position(b);
  });
  return (
    <View
      style={{
        backgroundColor: night || book ? "transparent" : c.card,
        borderRadius: book ? 0 : 16,
        padding: night || book ? 0 : 10,
        gap: 4,
      }}
    >
      <View>
        {night ? (
          <>
            {heading}
            <View style={[ui.row, { gap: 8, alignItems: "stretch" }]}>
              {activeBatters.map((id, i) => {
                const [runs, balls, fours, sixes] = figures(id);
                const facing = id === s.striker;
                return (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    accessibilityLabel={`${facing ? "Facing batter" : "Non-facing batter"} ${name(id)}. Long press to switch ends.`}
                    accessibilityState={{ selected: facing }}
                    disabled={!canSwitch || !id}
                    onLongPress={(event) => {
                      event?.stopPropagation();
                      onSwitchBatters();
                    }}
                    style={{
                      flex: 1,
                      backgroundColor: c.card,
                      borderRadius: 14,
                      padding: compact ? 8 : 12,
                      gap: 3,
                      minHeight: compact ? 64 : 72,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center" }}>
                      <Text style={{ width: 14, color: c.blue, fontSize: 14, fontWeight: "800" }}>
                        {facing ? "*" : " "}
                      </Text>
                      <Text numberOfLines={1} style={{ flex: 1, color: facing ? c.blue : c.ink, fontSize: 14, fontWeight: "700" }}>
                        {name(id)}
                      </Text>
                    </View>
                    <View
                      style={[
                        ui.row,
                        {
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 4,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={{
                          color: c.ink,
                          fontSize: 24,
                          fontWeight: "700",
                          flexShrink: 1,
                        }}
                      >
                        {runs}
                        <Text
                          style={{
                            color: c.muted,
                            fontSize: 13,
                            fontWeight: "400",
                          }}
                        >
                          {" "}
                          ({balls})
                        </Text>
                      </Text>
                      <View
                        style={{ alignItems: "flex-end", flexShrink: 0 }}
                        accessibilityLabel={`${fours} fours, ${sixes} sixes`}
                      >
                        <Text style={{ color: c.muted, fontSize: 10 }}>
                          {fours} fours
                        </Text>
                        <Text style={{ color: c.muted, fontSize: 10 }}>
                          {sixes} sixes
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : (
          <>
            <View style={ui.row}>
              <View style={{ flex: 1 }}>{heading}</View>
              {["R", "B", "4", "6"].map((v) => (
                <Text
                  key={v}
                  style={{
                    width: 29,
                    textAlign: "right",
                    color: c.muted,
                    fontSize: 12,
                  }}
                >
                  {v}
                </Text>
              ))}
            </View>
            {activeBatters.map((id, i) => {
              const facing = id === s.striker;
              return (
              <View
                key={i}
                style={[
                  ui.row,
                  {
                    minHeight: compact ? 32 : 38,
                    backgroundColor: "transparent",
                    borderRadius: 8,
                    paddingHorizontal: 4,
                    borderBottomWidth: book ? 1 : 0,
                    borderColor: c.line,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${facing ? "Facing batter" : "Non-facing batter"} ${name(id)}. Long press to switch ends.`}
                  accessibilityState={{ selected: facing }}
                  disabled={!canSwitch || !id}
                  onLongPress={(event) => {
                    event?.stopPropagation();
                    onSwitchBatters();
                  }}
                  style={{ flex: 1, minHeight: 32, justifyContent: "center" }}
                >
                  <View
                    style={{
                      alignSelf: "flex-start",
                      minHeight: 32,
                      maxWidth: "95%",
                      paddingRight: facing ? 12 : 0,
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: facing ? c.blue : "transparent",
                    }}
                  >
                    <Text style={{ width: 18, color: facing ? c.onBlue : c.blue, fontSize: 15, fontWeight: "800" }}>
                      {facing ? "*" : " "}
                    </Text>
                    <Text numberOfLines={1} style={{ flexShrink: 1, color: facing ? c.onBlue : c.ink, fontSize: 15, fontWeight: "700" }}>
                      {id ? name(id) : "—"}
                    </Text>
                  </View>
                </Pressable>
                {figures(id).map((v, j) => (
                  <Text
                    key={j}
                    style={{
                      width: 29,
                      textAlign: "right",
                      color: c.ink,
                      fontWeight: j === 0 ? "600" : "400",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {v}
                  </Text>
                ))}
              </View>
            )})}
          </>
        )}
      </View>
      {batterOptions}
      {showBowler && <Pressable
        accessibilityRole="button"
        accessibilityLabel="Current bowler. Long press to change bowler."
        disabled={readOnly || s.ended || !s.bowler}
        onLongPress={onSwitchBowler}
        style={[
          ui.row,
          {
            borderTopWidth: night ? 0 : 1,
            borderBottomWidth: book ? 1 : 0,
            borderColor: c.line,
            padding: night ? 10 : 0,
            paddingTop: night ? 10 : 6,
            minHeight: 40,
            backgroundColor: night ? c.card : "transparent",
            borderRadius: night ? 12 : 0,
            marginTop: night ? 4 : 2,
            marginHorizontal: book ? 4 : 0,
          },
        ]}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ color: c.ink, fontWeight: "600", fontSize: 12 }}>
            BOWLER {!readOnly && <Text style={{ color: c.muted, fontWeight: "400" }}>(Long press for options)</Text>}
          </Text>
          <View style={ui.row}>
            <Text numberOfLines={1} style={{ flex: 1, color: c.ink, fontSize: 14 }}>
              {s.bowler ? name(s.bowler) : "Opening bowler"}
            </Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>
              {bowlerOversText ?? bowlerOvers(s.bowler ? s.bowlers[s.bowler] : undefined)} ov ·{" "}
              {s.bowler ? (s.bowlers[s.bowler]?.runs ?? 0) : 0}/
              {s.bowler ? (s.bowlers[s.bowler]?.wickets ?? 0) : 0}
            </Text>
          </View>
        </View>
      </Pressable>}
      {showBowler && bowlerOptions}
    </View>
  );
}
