import { InningsAnalysis } from "./matchAnalysis";
import { sectorRuns } from "./wagonGeometry";
import { SurfaceView as View } from "./Surface";
import { AppText as Text } from "./Typography";
import { displayedShot, fieldPoint, pitchGeometry } from "./wagonGeometry";
import React, { useState } from "react";
import { useWindowDimensions } from "react-native";
import Svg, { Circle, Line, Rect, Text as SvgText } from "react-native-svg";
import { Delivery, Innings, Shot, Team } from "./cricket";
import { Button, Card, Label, useColors } from "./ui";
export const hasBatRuns = (e: Delivery) =>
  e.runs > 0 &&
  (e.kind === "run" ||
    (e.kind === "noBall" && (!e.source || e.source === "bat")));
const shotColor = (runs: number) =>
  runs === 1
    ? "#8A97A8"
    : runs === 2
      ? "#4285F4"
      : runs === 3
        ? "#AB72D7"
        : runs === 4
          ? "#E9AE24"
          : runs === 6
            ? "#EC5362"
            : "#25A795";
export function FieldDiagram({
  shots = [],
  point,
  onPoint,
  maxSize,
}: {
  shots?: Innings["shots"];
  point?: Shot;
  onPoint?: (p: Shot) => void;
  maxSize?: number;
}) {
  const c = useColors(),
    { width } = useWindowDimensions(),
    [measuredWidth, setMeasuredWidth] = useState(width - 56),
    size = Math.max(1, Math.min(420, measuredWidth, maxSize ?? 420)),
    radius = size * 0.44,
    mid = size / 2;
  const update = (e: {
    nativeEvent: { locationX: number; locationY: number };
  }) => {
    if (
      onPoint &&
      Number.isFinite(e.nativeEvent.locationX) &&
      Number.isFinite(e.nativeEvent.locationY)
    )
      onPoint(
        fieldPoint(e.nativeEvent.locationX, e.nativeEvent.locationY, size),
      );
  };
  const selected = point ? displayedShot(point) : undefined;
  const pitch = pitchGeometry(size);
  return (
    <View
      style={{ width: "100%", alignItems: "center" }}
      onLayout={(e) => {
        if (e.nativeEvent.layout.width > 0)
          setMeasuredWidth(e.nativeEvent.layout.width);
      }}
    >
      <View
        accessible
        accessibilityRole={onPoint ? "button" : "image"}
        accessibilityLabel={
          onPoint
            ? "Choose shot direction on field"
            : "Recorded wagon-wheel directions"
        }
        onStartShouldSetResponder={() => !!onPoint}
        onMoveShouldSetResponder={() => !!onPoint}
        onResponderGrant={update}
        onResponderMove={update}
        onResponderRelease={update}
        onResponderTerminationRequest={() => !onPoint}
        style={{ width: size, height: size, alignSelf: "center" }}
      >
        <Svg
          pointerEvents="none"
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
        >
          <Circle
            cx={mid}
            cy={mid}
            r={radius}
            fill="#197C2C"
            stroke="#8FBD96"
            strokeWidth={2}
          />
          {[0.33, 0.66].map((n) => (
            <Circle
              key={n}
              cx={mid}
              cy={mid}
              r={radius * n}
              fill="none"
              stroke="#C6E1BF"
              strokeOpacity={0.25}
            />
          ))}
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return (
              <Line
                key={i}
                x1={mid}
                y1={mid}
                x2={mid + Math.cos(a) * radius}
                y2={mid + Math.sin(a) * radius}
                stroke="#C6E1BF"
                strokeOpacity={0.25}
              />
            );
          })}
          <SvgText
            x={mid}
            y={Math.max(12, size * 0.042)}
            textAnchor="middle"
            fill={c.ink}
            fontSize={Math.max(10, Math.min(14, size * 0.04))}
          >
            Keeper
          </SvgText>
          <SvgText
            x={mid}
            y={size * 0.99}
            textAnchor="middle"
            fill={c.ink}
            fontSize={Math.max(10, Math.min(14, size * 0.04))}
          >
            Bowler
          </SvgText>
          <Rect
            x={pitch.x}
            y={pitch.y}
            width={pitch.width}
            height={pitch.height}
            fill="#95B72D"
            stroke="#E6E8B2"
            strokeWidth={0.8}
          />
          {pitch.creases.map((crease, i) => (
            <React.Fragment key={i}>
              <Line
                x1={mid - pitch.width * 0.8}
                x2={mid + pitch.width * 0.8}
                y1={crease}
                y2={crease}
                stroke="#FFFFFF"
                strokeWidth={1.2}
              />
              {[-1, 0, 1].map((n) => (
                <Line
                  key={n}
                  x1={mid + n * pitch.stumpGap}
                  x2={mid + n * pitch.stumpGap}
                  y1={
                    crease +
                    (i === 0 ? -1 : 1) * (pitch.stumpOffset + pitch.stumpLength)
                  }
                  y2={crease + (i === 0 ? -1 : 1) * pitch.stumpOffset}
                  stroke="#FFFFFF"
                  strokeWidth={0.8}
                />
              ))}
            </React.Fragment>
          ))}
          {shots.map((s, i) => (
            <Line
              key={i}
              x1={mid}
              y1={mid}
              x2={mid + displayedShot(s.point).x * radius}
              y2={mid + displayedShot(s.point).y * radius}
              stroke={shotColor(s.runs)}
              strokeWidth={2.5}
            />
          ))}
          {selected && (
            <>
              <Line
                x1={mid}
                y1={mid}
                x2={mid + selected.x * radius}
                y2={mid + selected.y * radius}
                stroke="#FFFFFF"
                strokeWidth={3}
              />
              <Circle
                cx={mid + selected.x * radius}
                cy={mid + selected.y * radius}
                r={6}
                fill="#C52C42"
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            </>
          )}
        </Svg>
      </View>
    </View>
  );
}
export function ShotEntry({
  compact = false,
  delivery,
  batterName,
  hand,
  onSave,
  onCancel,
}: {
  compact?: boolean;
  delivery: Delivery;
  batterName: string;
  hand?: "left" | "right";
  onSave: (e: Delivery) => void;
  onCancel: () => void;
}) {
  const [point, setPoint] = useState<Shot>();
  const { width, height } = useWindowDimensions();
  const c = useColors();
  const [space, setSpace] = useState(Math.min(width - 24, height * 0.45));
  return (
    <View style={{ flex: 1, gap: 8, padding: 12 }}>
      <View
        style={{ flex: 1, minHeight: 0, justifyContent: "center" }}
        onLayout={(e) =>
          setSpace(
            Math.min(e.nativeEvent.layout.width, e.nativeEvent.layout.height),
          )
        }
      >
        <FieldDiagram point={point} onPoint={setPoint} maxSize={space} />
      </View>
      <View style={compact ? { flexDirection: "row", gap: 6 } : { gap: 8 }}>
        <View style={compact ? { flex: 1 } : undefined}>
          <Button
            title="Confirm direction & save ball"
            displayTitle={compact ? "Confirm" : undefined}
            disabled={!point}
            onPress={() =>
              point &&
              onSave({
                ...delivery,
                shot: { ...point, ...(hand ? { hand } : {}) },
              })
            }
          />
        </View>
        <View style={compact ? { flex: 1 } : undefined}>
          <Button
            title="Skip direction & save ball"
            displayTitle={compact ? "Skip" : undefined}
            secondary
            onPress={() => onSave(delivery)}
          />
        </View>
        <View style={compact ? { flex: 1 } : undefined}>
          <Button
            title="Cancel delivery"
            displayTitle={compact ? "Cancel" : undefined}
            secondary
            onPress={onCancel}
          />
        </View>
      </View>
    </View>
  );
}
export function WagonStats({
  innings,
  batting,
  analysis,
  selectedPlayer,
  onSelectPlayer,
}: {
  selectedPlayer?: string;
  onSelectPlayer?: (id: string) => void;
  innings: Innings;
  batting: Team;
  analysis?: InningsAnalysis;
}) {
  const [internalPlayer, setInternalPlayer] = useState("all");
  const player = selectedPlayer ?? internalPlayer;
  const setPlayer = (id: string) => {
    setInternalPlayer(id);
    onSelectPlayer?.(id);
  };
  const shown =
    player === "all"
      ? innings.shots
      : innings.shots.filter((s) => s.batter === player);
  const coverage = analysis
    ? player === "all"
      ? Object.values(analysis.scoringShots).reduce((a, b) => a + b, 0)
      : (analysis.scoringShots[player] ?? 0)
    : undefined;
  const sectors = sectorRuns(shown);
  const batters = batting.players.filter((p) =>
    innings.battingOrder.includes(p.id),
  );
  return (
    <Card>
      <Label large>Wagon wheel</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Button
          title="All batters"
          small
          secondary={player !== "all"}
          onPress={() => setPlayer("all")}
        />
        {batters.map((p) => (
          <Button
            key={p.id}
            title={p.name}
            small
            secondary={player !== p.id}
            onPress={() => setPlayer(p.id)}
          />
        ))}
      </View>
      <FieldDiagram shots={shown} />
      {coverage !== undefined && (
        <Label>
          {shown.length} of {coverage} scoring shots have directions recorded
        </Label>
      )}
      <Label>
        {shown.length} located shots · {shown.reduce((n, s) => n + s.runs, 0)}{" "}
        bat runs
      </Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {[1, 2, 3, 4, 6].map((n) => (
          <View
            key={n}
            style={{ flexDirection: "row", gap: 5, alignItems: "center" }}
          >
            <View
              style={{
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: shotColor(n),
              }}
            />
            <Label>
              {n}: {shown.filter((s) => s.runs === n).length}
            </Label>
          </View>
        ))}
      </View>
      <Label>Sector bat runs</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {[
          "Keeper",
          "Upper right",
          "Right",
          "Lower right",
          "Bowler",
          "Lower left",
          "Left",
          "Upper left",
        ].map((label, i) => (
          <View key={label} style={{ width: "45%" }}>
            <Label muted>
              {label}: {sectors[i]}
            </Label>
          </View>
        ))}
      </View>
      <Label muted>
        Only recorded directions are plotted. Skipped shots, old deliveries and
        extras have no location. This is a field-position view, keeper at top;
        it does not mirror left-handed batters.
      </Label>
    </Card>
  );
}
