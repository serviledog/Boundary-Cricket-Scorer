import { ProfileAwards } from "./RecognitionViews";
import { SurfaceView as View, SurfacePressable as Pressable } from "./Surface";
import React, { useMemo, useState } from "react";
import { Library, Profile } from "./rosters";
import { roleNames, handNames, bowlingNames } from "./profileDetails";
import { Button, Card, Field, Label, Toggle, ui, useColors } from "./ui";
import * as store from "./storage";
import { playerStats } from "./playerStats";
export function ProfileChoice({
  title,
  selected,
  onPress,
}: {
  title: string;
  selected: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: 42,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: selected ? c.blue : c.line,
        backgroundColor: selected ? c.tint : "transparent",
        justifyContent: "center",
      }}
    >
      <Label>{title}</Label>
    </Pressable>
  );
}
export function PlayingDetails({
  value,
  onChange,
}: {
  value: Profile;
  onChange: (p: Profile) => void;
}) {
  const choice = (
    label: string,
    key: "battingHand" | "bowlingArm" | "bowlingStyle",
    names: Record<string, string>,
  ) => (
    <View style={{ gap: 8 }}>
      <Label>{label}</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <ProfileChoice
          title={`${label} unknown`}
          selected={value[key] === undefined}
          onPress={() => onChange({ ...value, [key]: undefined })}
        />
        {Object.entries(names).map(([id, name]) => (
          <ProfileChoice
            key={id}
            title={
              key === "battingHand"
                ? `${name} hand bat`
                : key === "bowlingArm"
                  ? `${name} arm`
                  : name
            }
            selected={value[key] === id}
            onPress={() => onChange({ ...value, [key]: id })}
          />
        ))}
      </View>
    </View>
  );
  return (
    <Card>
      <Label large>Playing role</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {Object.entries(roleNames).map(([id, label]) => (
          <ProfileChoice
            key={id}
            title={label}
            selected={!!value.roles?.includes(id as any)}
            onPress={() =>
              onChange({
                ...value,
                roles: value.roles?.includes(id as any)
                  ? value.roles.filter((r) => r !== id)
                  : [...(value.roles ?? []), id as any],
              })
            }
          />
        ))}
        <ProfileChoice
          title="All-rounder"
          selected={
            !!value.roles?.includes("batter") &&
            !!value.roles?.includes("bowler")
          }
          onPress={() =>
            onChange({
              ...value,
              roles:
                value.roles?.includes("batter") &&
                value.roles.includes("bowler")
                  ? value.roles.filter((r) => r !== "batter" && r !== "bowler")
                  : [
                      ...new Set([
                        ...(value.roles ?? []),
                        "batter",
                        "bowler",
                      ] as const),
                    ],
            })
          }
        />
      </View>
      {choice("Batting hand", "battingHand", handNames)}
      {choice("Bowling arm", "bowlingArm", handNames)}
      {choice("Bowling style", "bowlingStyle", bowlingNames)}
      <Field
        label="Shirt number · optional"
        numeric
        value={value.shirtNumber ?? ""}
        onChange={(shirtNumber) => onChange({ ...value, shirtNumber })}
      />
    </Card>
  );
}
export function PlayerSummary({
  stats,
}: {
  stats: ReturnType<typeof playerStats>;
}) {
  return (
    <View
      style={[ui.row, { justifyContent: "space-around", paddingVertical: 8 }]}
    >
      {[
        ["Matches", stats.matches],
        ["Runs", stats.runs],
        ["Wickets", stats.wickets],
      ].map(([label, value]) => (
        <View key={label} style={{ alignItems: "center" }}>
          <Label muted>{label}</Label>
          <Label large>{value}</Label>
        </View>
      ))}
    </View>
  );
}
export function ProfileOverview({
  profile,
  library,
}: {
  profile: Profile;
  library: Library;
}) {
  const stats = useMemo(
    () => playerStats(profile.id, library, store.snapshot().matches),
    [profile.id, library],
  );
  return (
    <>
      <ProfileAwards profileId={profile.id} />
      <Card>
        <Label large>{profile.fullName}</Label>
        <Label>
          {library.schools.find((s) => s.id === profile.schoolId)?.name}
        </Label>
        {profile.playerCode && (
          <Label muted>Player ID: {profile.playerCode}</Label>
        )}
        <Label>Date of birth: {profile.dateOfBirth ?? "Not entered"}</Label>
        <Label>
          Role:{" "}
          {profile.roles?.map((r) => roleNames[r]).join(" · ") ||
            "Not specified"}
        </Label>
        <Label>
          Batting:{" "}
          {profile.battingHand
            ? `${handNames[profile.battingHand]} hand`
            : "Not specified"}
        </Label>
        <Label>
          Bowling:{" "}
          {[
            profile.bowlingArm ? `${handNames[profile.bowlingArm]} arm` : "",
            profile.bowlingStyle ? bowlingNames[profile.bowlingStyle] : "",
          ]
            .filter(Boolean)
            .join(" · ") || "Not specified"}
        </Label>
        {profile.shirtNumber && (
          <Label>Shirt number: {profile.shirtNumber}</Label>
        )}
      </Card>
      <Card>
        <Label large>Completed matches</Label>
        <PlayerSummary stats={stats} />
        <View style={[ui.row, { alignItems: "stretch" }]}>
          {[
            [
              "Batting",
              [
                ["Runs", stats.runs],
                ["Average", stats.average],
                ["High score", stats.highest],
              ],
            ],
            [
              "Bowling",
              [
                ["Wickets", stats.wickets],
                ["Economy", stats.economy],
                ["Best", `${stats.bestWickets}/${stats.bestRuns}`],
              ],
            ],
            [
              "Fielding",
              [
                ["Catches", stats.catches],
                ["Stumpings", stats.stumpings],
                ["Run outs", stats.runOuts],
              ],
            ],
          ].map(([title, values]: any) => (
            <View key={title} style={{ flex: 1, gap: 8 }}>
              <Label>{title}</Label>
              {values.map(([label, value]: any) => (
                <View key={label}>
                  <Label large>{value}</Label>
                  <Label muted>{label}</Label>
                </View>
              ))}
            </View>
          ))}
        </View>
      </Card>
    </>
  );
}
export function CareerStats({
  profile,
  library,
}: {
  profile: Profile;
  library: Library;
}) {
  const [live, setLive] = useState(false);
  const archives = useMemo(() => store.snapshot().matches, [profile.id]);
  const stats = useMemo(
    () => playerStats(profile.id, library, archives, live),
    [profile.id, library, archives, live],
  );
  const rows = (values: [string, string | number][]) =>
    values.map(([label, value]) => (
      <View style={[ui.row, { justifyContent: "space-between" }]} key={label}>
        <Label>{label}</Label>
        <Label>{value}</Label>
      </View>
    ));
  return (
    <Card>
      <Label large>Career statistics</Label>
      <Toggle
        label="Include matches in progress"
        value={live}
        onChange={setLive}
      />
      <Label muted>
        {live
          ? "All started matches saved on this device"
          : "Completed matches saved on this device"}
        . Linked by player ID, never by name.
      </Label>
      {rows([
        ["Squad appearances", stats.matches],
        ["Batting innings", stats.innings],
        ["Runs · including junior credit", stats.runs],
        ["Bat runs", stats.batRuns],
        ["Junior extra credit", stats.credit],
        ["Balls faced", stats.balls],
        ["Highest score", stats.highest],
        ["Batting average", stats.average],
        ["Strike rate", stats.strikeRate],
        ["Fours / sixes", `${stats.fours} / ${stats.sixes}`],
      ])}
      <Label large>Bowling</Label>
      {rows([
        ["Bowling innings", stats.bowlingInnings],
        ["Counting balls", stats.bowlingBalls],
        ["Runs conceded", stats.conceded],
        ["Wickets", stats.wickets],
        ["Maidens", stats.maidens],
        [
          "Best bowling",
          stats.bowlingInnings ? `${stats.bestWickets}/${stats.bestRuns}` : "-",
        ],
        ["Economy", stats.economy],
      ])}
      <Label large>Recorded fielding</Label>
      {rows([
        ["Catches", stats.catches],
        ["Stumpings", stats.stumpings],
        ["Run-out involvements", stats.runOuts],
      ])}
      <Label muted>
        Fielding counts only named fielders. Averages and strike rates include
        configured junior credit. Economy uses the recorded over conventions.
        Unsaved or unlinked matches cannot contribute.
      </Label>
      <Label large>Recent matches</Label>
      {!stats.recent.length && (
        <Label muted>No matching matches in this selection yet.</Label>
      )}
      {stats.recent.map((m) => (
        <View key={m.id}>
          <Label>
            {m.date} · {m.opponent}
            {m.live ? " · in progress" : ""}
          </Label>
          <Label muted>
            {m.runs} runs · {m.wickets} wickets
          </Label>
        </View>
      ))}
    </Card>
  );
}
