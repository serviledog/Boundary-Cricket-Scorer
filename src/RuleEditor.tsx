import { SurfaceView as View } from "./Surface";
import React, { useState } from "react";
import { SurfacePressable as Pressable } from "./Surface";
import { AppText as Text, AppTextInput } from "./Typography";
import { Rules } from "./cricket";
import { Card, Label, Toggle, SectionHeading, useColors } from "./ui";
export function RuleEditor({
  value,
  onChange,
}: {
  value: Rules;
  onChange: (r: Rules) => void;
}) {
  const c = useColors();
  const [section, setSection] = useState("Limits");
  const number = (
    label: string,
    key:
      | "overs"
      | "ballsPerOver"
      | "maxDeliveries"
      | "maxBowlerOvers"
      | "wicketLimit"
      | "widePenalty"
      | "noBallPenalty",
  ) => (
    <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 43 }}><Text style={{ flex: 1, color: c.ink, fontSize: 13 }}>{label}</Text><AppTextInput accessibilityLabel={label} keyboardType="number-pad" selectTextOnFocus value={String(value[key] ?? 0)} onChangeText={s => onChange({ ...value, [key]: s === "" ? 0 : Number(s) })} style={{ width: 64, minHeight: 38, padding: 6, textAlign: "center", borderWidth: 1, borderColor: c.line, borderRadius: 6, backgroundColor: c.bg, color: c.ink, fontSize: 15 }} /></View>
  );
  const toggle = (
    label: string,
    key:
      | "widesCount"
      | "noBallsCount"
      | "wideBallsFaced"
      | "creditWides"
      | "creditNoBalls"
      | "creditByes"
      | "creditLegByes"
      | "wagonWheel",
    help?: string,
  ) => (
    <Toggle
      key={key}
      label={label}
      help={help}
      value={!!value[key]}
      onChange={(v) => onChange({ ...value, [key]: v })}
    />
  );
  return (
    <View accessibilityLabel="Compact match rules" style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", gap: 4 }}>{["Limits", "Extras", "Credits", "Shots"].map(title => <Pressable key={title} accessibilityRole="tab" accessibilityLabel={`${title} settings`} accessibilityState={{ selected: section === title }} onPress={() => setSection(title)} style={{ flex: 1, minHeight: 38, alignItems: "center", justifyContent: "center", backgroundColor: section === title ? c.tint : c.bg, borderBottomWidth: 2, borderColor: section === title ? c.blue : c.line }}><Text style={{ color: c.ink, fontSize: 12, fontWeight: "700" }}>{title}</Text></Pressable>)}</View>
      {section === "Limits" && <Card>
        <SectionHeading title="Over & innings limits">
          Ends at the counting-ball limit or delivery cap, whichever comes
          first. Wides and no-balls each use one delivery attempt.
        </SectionHeading>
        {number("Overs per innings", "overs")}
        {number("Counting balls per over", "ballsPerOver")}
        {number(
          "Maximum total deliveries per over · 0 = no cap",
          "maxDeliveries",
        )}
        {number(
          "Maximum overs per bowler · 0 = no restriction",
          "maxBowlerOvers",
        )}
        {number("Wickets per innings", "wicketLimit")}
      </Card>}
      {section === "Extras" && <Card>
        <SectionHeading title="Extras & balls">
          No-balls count as balls faced. These options are independent of run
          credit.
        </SectionHeading>
        {number("Wide penalty", "widePenalty")}
        {number("No-ball penalty", "noBallPenalty")}
        {toggle("Wides count towards the over", "widesCount")}
        {toggle("No-balls count towards the over", "noBallsCount")}
        {toggle("Wides count as balls faced", "wideBallsFaced")}
      </Card>}
      {section === "Shots" && <Card>
        <Label large>Shot directions</Label>
        {toggle(
          "Record wagon-wheel directions",
          "wagonWheel",
          "Optional field tap after bat runs. Skip saves the ball without a direction; Cancel leaves the score unchanged.",
        )}
      </Card>}
      {section === "Credits" && <Card>
        <SectionHeading title="Junior batter credit">
          Selected extras also increase the facing batter’s runs. They remain
          extras; the team total counts them only once. Boundary counts are
          unchanged.
        </SectionHeading>
        {toggle("Credit wide runs to batter", "creditWides")}
        {toggle("Credit no-ball penalty to batter", "creditNoBalls")}
        {toggle("Credit byes to batter", "creditByes")}
        {toggle("Credit leg-byes to batter", "creditLegByes")}
      </Card>}
    </View>
  );
}
