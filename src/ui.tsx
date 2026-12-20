import { SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import { AppText as Text, AppTextInput as TextInput } from "./Typography";
import React, { createContext, useContext } from "react";
import { StyleSheet, Switch } from "react-native";
import { palettes, readableText } from "./display";
export { palettes } from "./display";
export { Theme, useColors } from "./ColorTheme";
import { useColors } from "./ColorTheme";
export const CompactControls = createContext(false);
import { Info } from "./Info";
import { AppIcon, AppIconName } from "./AppIcon";
export function Label({
  children,
  muted = false,
  large = false,
}: {
  children: React.ReactNode;
  muted?: boolean;
  large?: boolean;
}) {
  const c = useColors(), compact = useContext(CompactControls);
  return (
    <Text
      style={{
        color: muted ? c.muted : c.ink,
        fontSize: large ? compact ? 17 : 22 : compact ? 13 : 16,
        fontWeight: large ? "600" : "400",
        lineHeight: large ? compact ? 22 : 29 : compact ? 18 : 23,
      }}
    >
      {children}
    </Text>
  );
}
export function SectionHeading({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Label large>{title}</Label>
      </View>
      <Info title={title}>{children}</Info>
    </View>
  );
}
export const FitButtonLabels = createContext(false);
export function Button({
  title,
  onPress,
  secondary = false,
  danger = false,
  disabled = false,
  small = false,
  tile = false,
  displayTitle,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  small?: boolean;
  tile?: boolean;
  displayTitle?: string;
}) {
  const c = useColors();
  const fitLabel = useContext(FitButtonLabels);
  const compact = useContext(CompactControls);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      // Compact buttons keep their 38 dp look but get a 48 dp touch area.
      hitSlop={compact && !tile ? { top: 5, bottom: 5 } : undefined}
      style={({ pressed }) => ({
        ...(tile
          ? { width: "47%" as const, flexGrow: 1, minHeight: 72 }
          : { minHeight: compact ? 38 : 48 }),
        paddingHorizontal: small ? 10 : 16,
        paddingVertical: compact ? 7 : 12,
        borderRadius: c.style === "scorebook" ? 6 : 12,
        backgroundColor: secondary ? c.tint : danger ? c.red : c.blue,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <Text
        numberOfLines={fitLabel ? 1 : undefined}
        adjustsFontSizeToFit={fitLabel}
        style={{
          color: secondary ? c.ink : danger ? readableText("#FFFFFF", c.red) : c.onBlue,
          fontWeight: "600",
          fontSize: small ? 14 : 16,
          textAlign: "center",
        }}
      >
        {displayTitle ?? title}
      </Text>
    </Pressable>
  );
}
export function Field({
  label,
  value,
  onChange,
  numeric = false,
  multiline = false,
  select = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  numeric?: boolean;
  multiline?: boolean;
  select?: boolean;
  placeholder?: string;
}) {
  const c = useColors(), compact = useContext(CompactControls);
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        selectTextOnFocus={select}
        keyboardType={numeric ? "number-pad" : "default"}
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        style={{
          color: c.ink,
          backgroundColor: c.card,
          borderColor: c.line,
          borderWidth: 1,
          borderRadius: c.style === "scorebook" ? 6 : 10,
          minHeight: compact ? 38 : 50,
          padding: compact ? 7 : 12,
          fontSize: compact ? 14 : 17,
          textAlignVertical: multiline ? "top" : "center",
          ...(multiline ? { minHeight: 120 } : {}),
        }}
      />
    </View>
  );
}
export function Toggle({
  label,
  value,
  onChange,
  help,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  help?: string;
}) {
  const c = useColors();
  return (
    <View
      style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Label>{label}</Label>
        </View>
        {help && <Info title={label}>{help}</Info>}
        <Switch
          accessibilityLabel={label}
          value={value}
          onValueChange={onChange}
          trackColor={{ false: c.line, true: c.blue }}
        />
      </View>
    </View>
  );
}
export function Card({ children }: { children: React.ReactNode }) {
  const c = useColors(), compact = useContext(CompactControls);
  return (
    <View
      style={{
        backgroundColor: c.style === "scorebook" ? "transparent" : c.card,
        borderWidth: 0,
        borderBottomWidth: c.style === "scorebook" ? 1 : 0,
        borderColor: c.line,
        borderRadius:
          c.style === "scorebook" ? 0 : c.style === "nightfall" ? 20 : 16,
        padding: compact ? 8 : c.style === "scorebook" ? 10 : 16,
        gap: compact ? 4 : 12,
      }}
    >
      {children}
    </View>
  );
}
export function MenuRow({
  title,
  detail,
  icon,
  onPress,
  danger = false,
}: {
  title: string;
  detail?: string;
  icon: AppIconName;
  onPress: () => void;
  danger?: boolean;
}) {
  const c = useColors(), color = danger ? c.red : c.blue;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 56,
        paddingHorizontal: 10,
        paddingVertical: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        borderBottomWidth: 1,
        borderColor: c.line,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <AppIcon name={icon} color={color} size={21} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: danger ? c.red : c.ink, fontSize: 15, fontWeight: "600" }}>{title}</Text>
        {!!detail && <Text style={{ color: c.muted, fontSize: 12, marginTop: 2 }}>{detail}</Text>}
      </View>
      <AppIcon name="chevron" color={c.muted} size={17} />
    </Pressable>
  );
}
export const ui = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  flex: { flex: 1 },
  stack: { gap: 14 },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
});
