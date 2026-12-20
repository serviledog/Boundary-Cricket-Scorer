import { listStyle } from "./listStyle";
import { SurfaceView as View, SurfacePressable as Pressable } from "./Surface";
import { AppText as Text, FontScale } from "./Typography";
import { readableText } from "./display";
import { Info } from "./Info";
import { chartTopScale as topScale, manhattanLayout, overRunSeries, smoothRunPath } from "./chartGeometry";
import { WagonStats } from "./WagonWheel";
import React, { useState, useRef, useEffect, useContext } from "react";
import { ScrollView, useWindowDimensions } from "react-native";
import Svg, {
  Circle,
  Line,
  Path,
  Polyline,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import {
  Batter,
  Innings,
  Match,
  OverSummary,
  bowlerOvers,
  inningsOvers,
  replay,
  teamsFor,
} from "./cricket";
import { Button, Card, Label, ui, useColors } from "./ui";
import { AppIcon } from "./AppIcon";
import { BallRow } from "./matchAnalysis";
import { isAdditionalScoringStyle } from "./scoringStyles";
type State = ReturnType<typeof replay>;
const playerName = (match: Match, id: string) =>
  [...match.home.players, ...match.away.players].find((p) => p.id === id)
    ?.name ?? id;
export function OverStrip({
  over,
  zero,
  live = false,
  onEndOver,
  canEndOver = false,
  actions,
  editing = false,
  deliverySequences,
  onSelectDelivery,
}: {
  actions?: React.ReactNode;
  over: OverSummary;
  zero: boolean;
  live?: boolean;
  onEndOver?: () => void;
  canEndOver?: boolean;
  editing?: boolean;
  deliverySequences?: number[];
  onSelectDelivery?: (sequence: number) => void;
}) {
  const c = useColors();
  const extraStyle = isAdditionalScoringStyle(c.style);
  const plain = extraStyle && c.style !== "fieldpad";
  const { fontScale, width: windowWidth } = useWindowDimensions();
  const scale = useContext(FontScale) * fontScale;
  return (
    <Pressable
      accessibilityRole={live && onEndOver ? "button" : undefined}
      accessibilityLabel={
        live && onEndOver ? "This Over · long-press to end over" : undefined
      }
      accessibilityHint={
        live && onEndOver ? "Hold to review ending this over early" : undefined
      }
      accessibilityState={
        live && onEndOver ? { disabled: !canEndOver } : undefined
      }
      accessibilityActions={
        live && onEndOver && canEndOver
          ? [{ name: "activate", label: "End over early" }]
          : undefined
      }
      onAccessibilityAction={(e) => {
        if (canEndOver && e.nativeEvent.actionName === "activate")
          onEndOver?.();
      }}
      onLongPress={live && onEndOver && canEndOver ? onEndOver : undefined}
      delayLongPress={550}
      style={{
        gap: 6,
        paddingVertical: live ? 4 : 2,
        borderBottomWidth: live ? 1 : 0,
        borderColor: c.line,
      }}
    >
      <View style={[ui.row, { alignItems: extraStyle ? "flex-start" : "center" }]}>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: c.ink,
              fontWeight: "800",
              fontSize: live ? 14 : 12,
            }}
          >
            {live ? "This Over" : `Over ${over.number}`}
            {live ? ` · ${over.number}` : ""}
          </Text>
          <Text style={{ color: c.muted, fontSize: 12 }}>
            {over.runs} runs · {over.wickets} wkts
            {over.endedEarly
              ? " · ended early"
              : over.complete
                ? " · complete"
                : ""}
          </Text>
        </View>
        {actions}
        {!actions && live && onEndOver && canEndOver && (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              color: c.muted,
              fontSize: 11,
              flexShrink: 1,
              textAlign: "right",
            }}
          >
            Long-press to end over
          </Text>
        )}
      </View>
      <ScrollView
        horizontal
        style={{
          flexGrow: 0,
          flexShrink: 0,
          minHeight: Math.ceil(
            (live ? 16 : 12) * scale * 1.5 + (live ? 12 : 8),
          ),
        }}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 5, alignItems: "center" }}
      >
        <Pressable
          accessible={false}
          onLongPress={live && canEndOver ? onEndOver : undefined}
          delayLongPress={550}
          style={{
            flexDirection: "row",
            gap: 5,
            alignItems: "center",
            minWidth: live && onEndOver ? windowWidth - 24 : undefined,
          }}
        >
          {over.deliveries.map((d, i) => (
            <Pressable
              key={i}
              accessibilityRole={editing ? "button" : undefined}
              accessibilityLabel={
                editing
                  ? `Edit delivery ${i + 1}: ${d.label}`
                  : undefined
              }
              disabled={!editing || !deliverySequences?.[i]}
              onPress={() => {
                const sequence = deliverySequences?.[i];
                if (sequence) onSelectDelivery?.(sequence);
              }}
              style={{
                backgroundColor: plain ? c.bg : (d.label === "W" || d.label.startsWith("W "))
                  ? c.red
                  : live || editing
                    ? c.blue
                    : c.tint,
                borderRadius: extraStyle ? c.style === "scoreboard" ? 3 : c.style === "linework" ? 0 : 24 : live || editing ? 24 : 14,
                borderWidth: extraStyle && c.style === "scoreboard" ? 1 : 0,
                borderRightWidth: extraStyle && c.style === "linework" ? 1 : extraStyle && c.style === "scoreboard" ? 1 : 0,
                borderColor: (d.label === "W" || d.label.startsWith("W ")) ? c.red : c.line,
                paddingHorizontal: live || editing ? 10 : 8,
                paddingVertical: live || editing ? 6 : 4,
                minWidth: live || editing ? 34 * scale : 26,
                minHeight: live || editing ? 34 * scale : undefined,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  color: plain ? readableText((d.label === "W" || d.label.startsWith("W ")) ? c.red : c.ink, c.bg) :
                    (d.label === "W" || d.label.startsWith("W ")) || live || editing
                      ? c.onBlue
                      : c.ink,
                  fontWeight: "800",
                  fontSize: live || editing ? 16 : 11,
                }}
              >
                {d.label === "0" && !zero ? "•" : d.label}
              </Text>
            </Pressable>
          ))}
          {!over.deliveries.length && (
            <Text style={{ color: c.muted, fontSize: 12 }}>
              Waiting for the first ball
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </Pressable>
  );
}
export function RecentOvers({
  innings,
  zero,
  previous = 2,
  onLiveBottom,
  onEndOver,
  canEndOver = false,
  onLiveHeight,
  scrollOffset = 0,
  showLive = true,
  liveActions,
  rows = [],
  editingOver,
  onEditOver,
  onSelectDelivery,
  editingLive = false,
}: {
  liveActions?: React.ReactNode;
  innings: Innings;
  showLive?: boolean;
  onLiveHeight?: (height: number) => void;
  scrollOffset?: number;
  onLiveBottom?: (bottom: number) => void;
  zero: boolean;
  previous?: number;
  onEndOver?: () => void;
  canEndOver?: boolean;
  rows?: BallRow[];
  editingOver?: number | null;
  onEditOver?: (over: number) => void;
  onSelectDelivery?: (sequence: number) => void;
  editingLive?: boolean;
}) {
  const c = useColors();
  const liveRef = useRef<React.ElementRef<typeof View>>(null);
  const measure = () =>
    liveRef.current?.measureInWindow((x, y, w, h) => onLiveBottom?.(y + h));
  useEffect(measure, [scrollOffset]);
  const last = innings.overs.at(-1),
    active = last && !last.complete ? last : undefined;
  const empty: OverSummary = {
    number: innings.completedOvers + 1,
    ballsPerOver: 6,
    maxDeliveries: 0,
    deliveries: [],
    runs: 0,
    bowlerRuns: 0,
    wickets: 0,
    complete: false,
    cumulativeRuns: innings.runs,
    bowlerIds: [],
  };
  const old =
    previous > 0
      ? innings.overs
          .filter((o) => o.complete)
          .slice(-previous)
          .reverse()
      : [];
  return (
    <View style={{ gap: 3 }}>
      {showLive && !innings.ended && (
        <View
          ref={liveRef}
          collapsable={false}
          onLayout={(e) => {
            onLiveHeight?.(e.nativeEvent.layout.height);
            measure();
          }}
        >
          <OverStrip
            over={active ?? empty}
            live
            zero={zero}
            onEndOver={onEndOver}
            canEndOver={canEndOver}
            actions={liveActions}
            editing={editingLive}
            deliverySequences={rows
              .filter(
                (row) =>
                  row.over === (active ?? empty).number && !row.incident,
              )
              .map((row) => row.sequence)}
            onSelectDelivery={onSelectDelivery}
          />
        </View>
      )}
      {showLive && innings.ended && last && !last.complete && (
        <OverStrip
          over={last}
          live
          zero={zero}
          actions={liveActions}
          editing={editingLive}
          deliverySequences={rows
            .filter((row) => row.over === last.number && !row.incident)
            .map((row) => row.sequence)}
          onSelectDelivery={onSelectDelivery}
        />
      )}
      {old.map((over) => {
        const editing = editingOver === over.number;
        const deliverySequences = rows
          .filter((row) => row.over === over.number && !row.incident)
          .map((row) => row.sequence);
        return (
          <OverStrip
            key={over.number}
            over={over}
            zero={zero}
            editing={editing}
            deliverySequences={deliverySequences}
            onSelectDelivery={onSelectDelivery}
            actions={
              onEditOver ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${editing ? "Close" : "Edit"} over ${over.number}`}
                  onPress={() => onEditOver(over.number)}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: editing ? c.blue : c.tint,
                  }}
                >
                  <AppIcon
                    name="edit"
                    size={16}
                    color={editing ? c.onBlue : c.ink}
                  />
                </Pressable>
              ) : undefined
            }
          />
        );
      })}
    </View>
  );
}
function dismissalText(b: Batter | undefined, match: Match, active: boolean) {
  if (!b) return active ? "not out" : "not out · off field";
  if (b.retiredHurt) return "retired hurt";
  if (!b.out) return active ? "not out" : "not out · off field";
  const d = b.dismissal;
  if (!d) return "out";
  const bowler = d.bowler ? playerName(match, d.bowler) : "unknown bowler",
    fielder = d.fielder ? playerName(match, d.fielder) : "unknown fielder";
  switch (d.kind) {
    case "Caught":
      return d.fielder && d.fielder === d.bowler
        ? `c & b ${bowler}`
        : `c ${fielder} b ${bowler}`;
    case "Bowled":
      return `b ${bowler}`;
    case "LBW":
      return `lbw b ${bowler}`;
    case "Stumped":
      return `st ${fielder} b ${bowler}`;
    case "Hit wicket":
      return `hit wicket b ${bowler}`;
    case "Run out":
      return `run out (${d.fielder ? fielder : "fielder not recorded"})`;
    default:
      return d.kind.toLowerCase();
  }
}
function Figure({
  value,
  width = 30,
  bold = false,
}: {
  value: string | number;
  width?: number;
  bold?: boolean;
}) {
  const c = useColors();
  return (
    <Text
      style={{
        color: c.ink,
        width,
        textAlign: "right",
        fontSize: 13,
        fontWeight: bold ? "800" : "500",
        fontVariant: ["tabular-nums"],
      }}
    >
      {value}
    </Text>
  );
}
export function Scorecard({
  state,
  zero = true,
  selectedIndex,
  onSelectIndex,
}: {
  state: State;
  selectedIndex?: number;
  onSelectIndex?: (index: number) => void;
  zero?: boolean;
}) {
  const c = useColors(),
    [index, setIndex] = useState(state.index);
  const selected = Math.min(selectedIndex ?? index, state.innings.length - 1),
    s = state.innings[selected],
    side = teamsFor(state.match, selected);
  const order = [...s.battingOrder, ...Object.keys(s.batters)].filter(
    (id, i, all) => all.indexOf(id) === i,
  );
  const dnb = side.batting.players.filter((p) => !order.includes(p.id));
  const credits = Object.values(s.batters).reduce(
    (n, b) => n + b.creditedExtras,
    0,
  );
  const overs =
    s.completedOvers + s.overBalls / (s.overs.at(-1)?.ballsPerOver ?? 6);
  return (
    <View style={{ gap: 16 }}>
      <View style={ui.row}>
        {state.innings.map((_, i) => (
          <View style={ui.flex} key={i}>
            <Button
              title={`${teamsFor(state.match, i).batting.name} · ${i + 1}`}
              small
              secondary={selected !== i}
              onPress={() => {
                setIndex(i);
                onSelectIndex?.(i);
              }}
            />
          </View>
        ))}
      </View>
      <Card>
        <Label large>
          {side.batting.name} · {s.runs}/{s.wickets}
        </Label>
        <Label>
          {inningsOvers(s)} overs · Run rate{" "}
          {overs ? (s.runs / overs).toFixed(2) : "0.00"}
        </Label>
        <Label muted>
          {state.match.venue} · {state.match.date} · {state.match.ballType}
        </Label>
        {state.result && <Label>{state.result}</Label>}
      </Card>
      <View
        style={{
          borderWidth: c.style === "fieldside" ? 1 : 0,
          borderColor: c.line,
          borderRadius:
            c.style === "scorebook" ? 0 : c.style === "nightfall" ? 20 : 12,
          overflow: "hidden",
          backgroundColor: c.style === "scorebook" ? "transparent" : c.card,
        }}
      >
        <View
          style={[ui.row, { backgroundColor: c.tint, padding: 10, gap: 3 }]}
        >
          <Text style={{ flex: 1, color: c.ink, fontWeight: "800" }}>
            Batter
          </Text>
          {["R", "B", "4s", "6s", "SR"].map((v, i) => (
            <Figure
              key={v}
              value={v}
              width={i === 4 ? 44 : i < 2 ? 29 : 23}
              bold
            />
          ))}
        </View>
        {order.map((id) => {
          const b = s.batters[id],
            active = [s.striker, s.nonStriker].includes(id);
          return (
            <View
              key={id}
              style={{
                padding: 10,
                borderTopWidth: c.style === "nightfall" ? 0 : 1,
                borderColor: c.line,
                backgroundColor:
                  c.style === "nightfall" && active ? c.tint : undefined,
                gap: 4,
              }}
            >
              <View style={[ui.row, { gap: 3, alignItems: "flex-start" }]}>
                <Text
                  style={{
                    flex: 1,
                    color: c.ink,
                    fontWeight: "700",
                    fontSize: 14,
                  }}
                >
                  {playerName(state.match, id)}
                  {active && !s.ended ? " *" : ""}
                </Text>
                {[
                  b?.runs ?? 0,
                  b?.balls ?? 0,
                  b?.fours ?? 0,
                  b?.sixes ?? 0,
                  b?.balls ? ((b.runs / b.balls) * 100).toFixed(1) : "—",
                ].map((v, i) => (
                  <Figure
                    key={i}
                    value={v}
                    width={i === 4 ? 44 : i < 2 ? 29 : 23}
                    bold={i === 0}
                  />
                ))}
              </View>
              <Text style={{ color: c.muted, fontSize: 12 }}>
                {dismissalText(b, state.match, active)}
              </Text>
              {!!b?.creditedExtras && (
                <Text style={{ color: c.muted, fontSize: 11 }}>
                  Includes {b.creditedExtras} junior extra credit
                </Text>
              )}
            </View>
          );
        })}
        <View style={{ padding: 10, backgroundColor: c.tint, gap: 5 }}>
          <Label>
            Extras {Object.values(s.extras).reduce((a, b) => a + b, 0)} · Wd{" "}
            {s.extras.wide}, Nb {s.extras.noBall}, B {s.extras.bye}, Lb{" "}
            {s.extras.legBye}
          </Label>
          <Label large>
            Total {s.runs}/{s.wickets}
          </Label>
          {credits > 0 && (
            <Label muted>
              {credits} extras also credited to batters. Included once in the
              team total.
            </Label>
          )}
        </View>
      </View>
      {dnb.length > 0 && (
        <Card>
          <Label>Yet to bat</Label>
          <Label muted>{dnb.map((p) => p.name).join(", ")}</Label>
        </Card>
      )}
      <Label large>Bowling</Label>
      {Object.values(s.bowlers).some((b) => b.mixedOverLengths) && (
        <Label muted>
          Over lengths changed: mixed-length bowling figures use decimal over
          equivalents.
        </Label>
      )}
      <ScrollView horizontal>
        <View
          style={{
            minWidth: 480,
            backgroundColor: c.style === "scorebook" ? "transparent" : c.card,
            borderRadius:
              c.style === "scorebook" ? 0 : c.style === "nightfall" ? 20 : 12,
            borderWidth: c.style === "fieldside" ? 1 : 0,
            borderColor: c.line,
          }}
        >
          <View
            style={[ui.row, { padding: 10, backgroundColor: c.tint, gap: 4 }]}
          >
            <Text style={{ width: 124, color: c.ink, fontWeight: "800" }}>
              Bowler
            </Text>
            {["O", "M", "R", "W", "Econ", "Wd", "Nb"].map((v, i) => (
              <Figure
                key={v}
                value={v}
                width={i === 0 || i === 4 ? 40 : 25}
                bold
              />
            ))}
          </View>
          {Object.entries(s.bowlers).map(([id, b]) => (
            <View
              key={id}
              style={[
                ui.row,
                { padding: 10, borderTopWidth: 1, borderColor: c.line, gap: 4 },
              ]}
            >
              <Text style={{ width: 124, color: c.ink, fontSize: 14 }}>
                {playerName(state.match, id)}
              </Text>
              {[
                bowlerOvers(b),
                b.maidens,
                b.runs,
                b.wickets,
                b.overUnits ? (b.runs / b.overUnits).toFixed(2) : "—",
                b.wides,
                b.noBalls,
              ].map((v, i) => (
                <Figure
                  key={i}
                  value={v}
                  width={i === 0 || i === 4 ? 40 : 25}
                />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
      <Card>
        <Label large>Fall of wickets</Label>
        {!s.falls.length && <Label muted>No wickets.</Label>}
        {s.falls.map((f, i) => (
          <Label key={i}>
            {f.number}. {playerName(state.match, f.batter)} · {f.runs}/
            {f.number} ({f.over} ov)
          </Label>
        ))}
      </Card>
      <Card>
        <Label large>Over record</Label>
        {s.overs.map((o) => (
          <OverStrip key={o.number} over={o} zero={zero} />
        ))}
        {!s.overs.length && <Label muted>No deliveries recorded.</Label>}
      </Card>
    </View>
  );
}
function BallIcon({
  x,
  y,
  count = 1,
}: {
  x: number;
  y: number;
  count?: number;
}) {
  return (
    <>
      <Circle cx={x} cy={y} r={7} fill="#C52C42" stroke="#8B1428" />
      <Path
        d={`M ${x - 3} ${y - 5} Q ${x + 2} ${y} ${x - 3} ${y + 5} M ${x + 1} ${y - 5} Q ${x + 6} ${y} ${x + 1} ${y + 5}`}
        stroke="#FFFFFF"
        strokeWidth={0.8}
        strokeDasharray="2 1"
        fill="none"
      />
      {count > 1 && (
        <SvgText
          x={x + 9}
          y={y + 4}
          fill="#C52C42"
          fontSize={11}
          fontWeight="bold"
        >
          {count}
        </SvgText>
      )}
    </>
  );
}
export function Stats({
  state,
  selectedIndex,
  onSelectIndex,
  includeWagon = true,
  view = "all",
}: {
  state: State;
  selectedIndex?: number;
  onSelectIndex?: (index: number) => void;
  includeWagon?: boolean;
  view?: "all" | "overs" | "comparison";
}) {
  const palette = useColors(),
    c = {
      ...palette,
      ink: readableText(palette.ink, palette.card),
      muted: readableText(palette.muted, palette.card),
    },
    { width: windowWidth } = useWindowDimensions(),
    [index, setIndex] = useState(state.index);
  const selected = Math.min(selectedIndex ?? index, state.innings.length - 1),
    innings = state.innings[selected];
  const width = Math.max(280, windowWidth - 66),
    layout = manhattanLayout(width, state.rules.overs, innings.overs.length),
    barWidth = layout.width,
    height = 210,
    left = 34,
    bottom = 175,
    top = 32;
  const yMax = topScale(Math.max(1, ...innings.overs.map((o) => o.runs))),
    barSpace = layout.barSpace;
  const series = state.innings.map((s) => overRunSeries(s.overs));
  const played = Math.max(
      1,
      ...series.flatMap((points) => points.map((p) => p.x)),
    ),
    comparisonOvers = Math.max(state.rules.overs, played),
    xStep = Math.ceil(comparisonOvers / 4),
    xMax = Math.ceil(comparisonOvers / xStep) * xStep,
    runMax = topScale(Math.max(50, ...state.innings.map((s) => s.runs))),
    colors = [c.blue, c.red];
  return (
    <View style={{ gap: 16 }}>
      <View style={ui.row}>
        {state.innings.map((_, i) => (
          <View style={ui.flex} key={i}>
            <Button
              title={`${teamsFor(state.match, i).batting.name} · ${i + 1}`}
              small
              secondary={selected !== i}
              onPress={() => {
                setIndex(i);
                onSelectIndex?.(i);
              }}
            />
          </View>
        ))}
      </View>
      {(view === "all" || view === "overs") && <Card>
        <View style={ui.row}>
          <View style={{ flex: 1 }}>
            <Label large>Manhattan · runs per over</Label>
          </View>
          <Info title="Manhattan">
            Red cricket ball marks wickets; a number shows multiple wickets.
            Outlined bar is an unfinished over.
          </Info>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={
              innings.overs
                .map(
                  (o) =>
                    `Over ${o.number}: ${o.runs} runs, ${o.wickets} wickets${o.complete ? "" : ", in progress"}`,
                )
                .join(". ") || "No overs yet"
            }
          >
            <Svg fontFamily="sans-serif" width={barWidth} height={height}>
              {[0, 1, 2, 3, 4].map((i) => {
                const y = bottom - ((bottom - top) * i) / 4;
                return (
                  <React.Fragment key={i}>
                    <Line
                      x1={left}
                      x2={barWidth - 8}
                      y1={y}
                      y2={y}
                      stroke={c.line}
                    />
                    <SvgText
                      x={left - 7}
                      y={y + 4}
                      textAnchor="end"
                      fontSize={10}
                      fill={c.muted}
                    >
                      {Math.round((yMax * i) / 4)}
                    </SvgText>
                  </React.Fragment>
                );
              })}
              {innings.overs.map((o, i) => {
                const h = (o.runs / yMax) * (bottom - top),
                  x = left + i * barSpace + barSpace * 0.2,
                  bw = barSpace * 0.55;
                return (
                  <React.Fragment key={o.number}>
                    <Rect
                      x={x}
                      y={bottom - Math.max(1, h)}
                      width={bw}
                      height={Math.max(1, h)}
                      rx={3}
                      fill={o.complete ? c.blue : c.tint}
                      stroke={c.blue}
                    />
                    {o.wickets > 0 && (
                      <BallIcon
                        x={x + bw / 2}
                        y={bottom - h - 10}
                        count={o.wickets}
                      />
                    )}
                  </React.Fragment>
                );
              })}
              {layout.ticks.map((n) => (
                <SvgText
                  key={n}
                  x={left + (n - 0.5) * barSpace}
                  y={bottom + 18}
                  fill={c.muted}
                  textAnchor="middle"
                  fontSize={10}
                >
                  {n}
                </SvgText>
              ))}
            </Svg>
          </View>
        </ScrollView>
        {!innings.overs.length && (
          <Label muted>Score the first delivery to start the graph.</Label>
        )}
      </Card>}
      {(view === "all" || view === "comparison") && <Card>
        <View style={ui.row}>
          <View style={{ flex: 1 }}>
            <Label large>Run comparison</Label>
          </View>
          <Info title="Run comparison">
            Cumulative team runs against recorded overs, including extras.
          </Info>
        </View>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={state.innings
            .map(
              (s, i) =>
                `${teamsFor(state.match, i).batting.name}: ${s.runs} runs after ${inningsOvers(s)} overs`,
            )
            .join(". ")}
        >
          <Svg fontFamily="sans-serif" width={width} height={height}>
            {[0, 1, 2, 3, 4].map((i) => {
              const y = bottom - ((bottom - top) * i) / 4;
              return (
                <React.Fragment key={i}>
                  <Line
                    x1={left}
                    x2={width - 10}
                    y1={y}
                    y2={y}
                    stroke={c.line}
                  />
                  <SvgText
                    x={left - 7}
                    y={y + 4}
                    textAnchor="end"
                    fontSize={10}
                    fill={c.muted}
                  >
                    {Math.round((runMax * i) / 4)}
                  </SvgText>
                </React.Fragment>
              );
            })}
            {Array.from(
              { length: Math.round(xMax / xStep) + 1 },
              (_, i) => i * xStep,
            ).map((x) => (
              <SvgText
                key={x}
                x={left + ((width - left - 10) * x) / xMax}
                y={bottom + 19}
                fill={c.muted}
                textAnchor="middle"
                fontSize={10}
              >
                {x}
              </SvgText>
            ))}
            {series.map((points, i) => (
              <Path
                key={i}
                d={smoothRunPath(
                  points.map((p) => ({
                    x: left + (p.x / xMax) * (width - left - 10),
                    y: bottom - (p.y / runMax) * (bottom - top),
                  })),
                )}
                fill="none"
                stroke={colors[i]}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </Svg>
        </View>
        {state.innings.map((s, i) => (
          <View style={ui.row} key={i}>
            <View
              style={{ width: 20, height: 3, backgroundColor: colors[i] }}
            />
            <View style={ui.flex}>
              <Label>
                ━ {teamsFor(state.match, i).batting.name} · {s.runs}/{s.wickets}
              </Label>
            </View>
          </View>
        ))}
      </Card>}
      {includeWagon && view === "all" && (
        <WagonStats
          key={selected}
          innings={innings}
          batting={teamsFor(state.match, selected).batting}
        />
      )}
    </View>
  );
}
