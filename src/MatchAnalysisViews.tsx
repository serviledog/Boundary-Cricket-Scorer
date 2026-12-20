import React, { useState } from "react";
import { SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import { BallRow, InningsAnalysis, Partnership } from "./matchAnalysis";
import { Button, Card, Label, ui, useColors } from "./ui";
import { AppText as Text } from "./Typography";
import { AppIcon } from "./AppIcon";
export function Partnerships({
  data,
  name,
  currentOnly = false,
}: {
  data: InningsAnalysis;
  name: (id: string) => string;
  currentOnly?: boolean;
}) {
  const shown = currentOnly
    ? data.partnerships.filter((p) => !p.closed)
    : data.partnerships;
  return (
    <Card>
      <Label large={!currentOnly}>
        {currentOnly ? "Partnership" : "Partnerships"}
      </Label>
      {!shown.length && (
        <Label muted>
          {currentOnly ? "Waiting for two batters" : "No partnerships yet"}
        </Label>
      )}
      {shown.map((p, i) => (
        <PartnershipRow key={i} p={p} name={name} compact={currentOnly} />
      ))}
    </Card>
  );
}
function PartnershipRow({
  p,
  name,
  compact,
}: {
  p: Partnership;
  name: (id: string) => string;
  compact: boolean;
}) {
  return (
    <View style={{ gap: 4 }}>
      <View style={[ui.row, { justifyContent: "space-between" }]}>
        <Label>
          {p.runs} runs · {p.balls} balls{!p.closed ? " · current" : ""}
        </Label>
      </View>
      {!compact && (
        <>
          <Label muted>
            {p.players
              .map((id) => `${name(id)} ${p.batRuns[id] ?? 0}`)
              .join(" · ")}{" "}
            · Extras {p.extras}
          </Label>
          <Label muted>
            {p.start} → {p.end}
            {p.reason ? ` · ${p.reason}` : ""}
          </Label>
        </>
      )}
    </View>
  );
}
export function BallsView({
  data,
  name,
  zero,
  initialNewest = true,
  onCorrect,
}: {
  initialNewest?: boolean;
  data: InningsAnalysis;
  name: (id: string) => string;
  zero: boolean;
  onCorrect?: (sequence: number) => void;
}) {
  const [limit, setLimit] = useState(10);
  const [editing, setEditing] = useState(false);
  const [newest, setNewest] = useState(initialNewest),
    c = useColors();
  const overs = [...new Set(data.rows.map((r) => r.over))].sort((a, b) =>
    newest ? b - a : a - b,
  );
  return (
    <View style={{ gap: 8 }}>
      <View style={[ui.row, { justifyContent: "space-between" }]}> 
        <Button
          title={newest ? "Newest first" : "Oldest first"}
          secondary
          small
          onPress={() => setNewest(!newest)}
        />
        {onCorrect && (
          <Button
            title={editing ? "Done" : "Edit"}
            secondary={!editing}
            small
            onPress={() => setEditing((value) => !value)}
          />
        )}
      </View>
      {!overs.length && <Label muted>No deliveries recorded.</Label>}
      {overs.slice(0, limit).map((over) => {
        const rows = data.rows
          .filter((r) => r.over === over)
          .sort((a, b) =>
            newest ? b.sequence - a.sequence : a.sequence - b.sequence,
          );
        return (
          <View
            key={over}
            style={{ borderBottomWidth: 1, borderColor: c.line, gap: 2 }}
          >
            <View style={[ui.row, { justifyContent: "space-between", paddingVertical: 6 }]}> 
              <View>
                <Text style={{ color: c.ink, fontSize: 15, fontWeight: "700" }}>
                  Over {over}
                </Text>
                <Text style={{ color: c.muted, fontSize: 12 }}>
                  {rows.reduce((n, r) => n + r.runs, 0)} runs ·{" "}
                  {rows.reduce((n, r) => n + r.wickets, 0)} wickets
                </Text>
              </View>
              <Text style={{ color: c.blue, fontSize: 14, fontWeight: "700" }}>
                {rows[0]?.score}
              </Text>
            </View>
            {rows.map((row) => (
              <View
                key={row.sequence}
                style={{
                  paddingVertical: 6,
                  borderBottomWidth: 1,
                  borderColor: c.line,
                  gap: 2,
                }}
              >
                <View style={[ui.row, { alignItems: "center", gap: 8 }]}> 
                  <Text style={{ color: c.muted, fontWeight: "700", width: 34, fontSize: 12 }}>
                    {row.reference}
                    {row.attempt ? ` · #${row.attempt}` : ""}
                  </Text>
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: row.wickets ? c.red : c.tint,
                    }}
                  >
                    {row.label === "Facing batter changed" ? (
                      <AppIcon
                        name="switch"
                        size={20}
                        color={row.wickets ? "#FFFFFF" : c.ink}
                      />
                    ) : (
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={{ color: row.wickets ? "#FFFFFF" : c.ink, fontWeight: "800", fontSize: 12 }}
                      >
                        {row.label === "0" && !zero ? "•" : row.label}
                      </Text>
                    )}
                  </View>
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text numberOfLines={1} style={{ color: c.ink, fontSize: 13 }}>
                      {row.incident
                        ? row.label
                        : `${row.bowler ? name(row.bowler) : ""} to ${row.batter ? name(row.batter) : ""}`}
                    </Text>
                    <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
                      {row.detail}
                      {!row.incident && !row.counted
                        ? " · does not count in over"
                        : ""}
                      {row.incident && row.batter ? ` · ${name(row.batter)}` : ""}
                    </Text>
                  </View>
                  <Text style={{ color: c.muted, fontSize: 12 }}>{row.score}</Text>
                  {editing && onCorrect && !row.incident && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Edit delivery ${row.reference}`}
                      onPress={() => onCorrect(row.sequence)}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 17,
                        backgroundColor: c.tint,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <AppIcon name="edit" size={16} color={c.ink} />
                    </Pressable>
                  )}
                </View>
              </View>
            ))}
          </View>
        );
      })}
      {overs.length > limit && (
        <Button
          title="Show more overs"
          secondary
          onPress={() => setLimit((n) => n + 10)}
        />
      )}
    </View>
  );
}
