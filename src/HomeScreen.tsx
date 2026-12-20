import React from "react";
import { SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import { AppText as Text } from "./Typography";
import { AppIcon, AppIconName } from "./AppIcon";
import { Button, Card, Label, useColors } from "./ui";

type ActiveMatch = {
  title: string;
  score: string;
  detail: string;
  status: string;
};

export function HomeScreen({
  active,
  signedIn,
  restoring,
  loginLabel,
  onLogin,
  onResume,
  onLive,
  onShare,
  onNew,
  onMatchSettings,
  onMatches,
  onTeams,
  onStats,
  onGuide,
  onBackup,
  onAppearance,
}: {
  active?: ActiveMatch;
  signedIn: boolean;
  restoring: boolean;
  loginLabel: string;
  onLogin: () => void;
  onResume: () => void;
  onLive: () => void;
  onShare: () => void;
  onNew: () => void;
  onMatchSettings: () => void;
  onMatches: () => void;
  onTeams: () => void;
  onStats: () => void;
  onGuide: () => void;
  onBackup: () => void;
  onAppearance: () => void;
}) {
  const c = useColors();
  const radius = c.style === "scorebook" ? 6 : c.style === "nightfall" ? 20 : 15;
  const tile = (
    title: string,
    icon: AppIconName,
    onPress: () => void,
    accessibilityLabel = title,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => ({
        width: "30%",
        flexGrow: 1,
        minHeight: 88,
        padding: 8,
        justifyContent: "center",
        alignItems: "center",
        gap: 11,
        borderRadius: radius,
        backgroundColor: "transparent",
        opacity: pressed ? 0.72 : 1,
      })}
    >
      <View
        style={{
          width: 54,
          height: 54,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: c.style === "scorebook" ? 4 : 14,
          backgroundColor: c.tint,
        }}
      >
        <AppIcon name={icon} color={c.blue} size={32} />
      </View>
      <Text style={{ color: c.ink, fontSize: 16, fontWeight: "700", textAlign: "center" }}>
        {title}
      </Text>
    </Pressable>
  );
  const shortcut = (
    title: string,
    detail: string,
    icon: AppIconName,
    onPress: () => void,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 58,
        paddingHorizontal: 13,
        paddingVertical: 9,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderBottomWidth: 1,
        borderColor: c.line,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <AppIcon name={icon} color={c.blue} size={21} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.ink, fontSize: 14, fontWeight: "600" }}>{title}</Text>
        <Text style={{ color: c.muted, fontSize: 12, marginTop: 2 }}>{detail}</Text>
      </View>
      <AppIcon name="chevron" color={c.muted} size={18} />
    </Pressable>
  );
  return (
    <View style={{ gap: 16 }}>
      <Label large>What would you like to do?</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {tile("New match", "new-match", onNew, "Set up a match")}
        {tile("Open match", "open-match", onMatches)}
        {tile("Match settings", "settings", onMatchSettings)}
        {tile("Teams", "teams", onTeams, "My Teams")}
        {tile("Statistics", "stats", onStats)}
        {tile("Live score", "live", onLive)}
      </View>

      {active && (
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.blue }} />
              <Text style={{ color: c.blue, fontSize: 12, fontWeight: "800", letterSpacing: 0.5 }}>{active.status.toUpperCase()}</Text>
            </View>
            <Text style={{ color: c.muted, fontSize: 12 }}>Match in progress</Text>
          </View>
          <Text style={{ color: c.ink, fontSize: 17, fontWeight: "700" }}>{active.title}</Text>
          <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
            <Text style={{ color: c.ink, fontSize: 30, fontWeight: "800" }}>{active.score}</Text>
            <Text style={{ color: c.muted, fontSize: 13, textAlign: "right" }}>{active.detail}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}><Button title="Resume scoring" onPress={onResume} /></View>
            <Pressable accessibilityRole="button" accessibilityLabel="View live score" onPress={onLive} style={{ width: 48, minHeight: 48, borderRadius: 12, backgroundColor: c.tint, alignItems: "center", justifyContent: "center" }}><AppIcon name="live" color={c.ink} size={21} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Share match" onPress={onShare} style={{ width: 48, minHeight: 48, borderRadius: 12, backgroundColor: c.tint, alignItems: "center", justifyContent: "center" }}><AppIcon name="share" color={c.ink} size={21} /></Pressable>
          </View>
        </Card>
      )}


      <Label large>Useful shortcuts</Label>
      <View style={{ backgroundColor: c.card, borderRadius: radius, overflow: "hidden" }}>
        {shortcut("Help and umpiring guide", "Scoring help, rules and decisions", "guide", onGuide)}
        {shortcut("Import, export and backup", "Protect or move your records", "backup", onBackup)}
        {shortcut("Appearance & Display settings", "Scoring style, palettes and text size", "appearance", onAppearance)}
      </View>

    </View>
  );
}

export function AppBottomBar({
  firstLabel,
  firstIcon,
  onFirst,
  onMatches,
  onTeams,
  onStats,
  lastLabel = "Menu",
  onLast,
}: {
  firstLabel: string;
  firstIcon: AppIconName;
  onFirst: () => void;
  onMatches: () => void;
  onTeams: () => void;
  onStats: () => void;
  lastLabel?: string;
  onLast: () => void;
}) {
  const c = useColors();
  const item = (title: string, icon: AppIconName, onPress: () => void) => (
    <Pressable
      key={title}
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={{ flex: 1, minHeight: 56, alignItems: "center", justifyContent: "center", gap: 3 }}
    >
      <AppIcon name={icon} color={c.muted} size={23} />
      <Text style={{ color: c.muted, fontSize: 11, fontWeight: "600" }}>{title}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", backgroundColor: c.bg, borderTopWidth: 1, borderColor: c.line }}>
      {item(firstLabel, firstIcon, onFirst)}
      {item("Matches", "open-match", onMatches)}
      {item("Teams", "teams", onTeams)}
      {item("Stats", "stats", onStats)}
      {item(lastLabel, lastLabel === "Back" ? "back" : "menu", onLast)}
    </View>
  );
}
