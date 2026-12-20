import React from "react";
import { ScrollView } from "react-native";
import { SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import { AppText as Text } from "./Typography";
import { useColors } from "./ColorTheme";
import { displayColors, type Preferences } from "./display";
import { appearanceAccents, appearanceThemes, normalizeAppearance, styleNames } from "./appearance";
import { defaultCustomThemes } from "./themePalettes";
import { MAX_TEXT_SCALE, MIN_TEXT_SCALE, stepTextScale, textScale } from "./fontScale";

export function QuickThemeSwitcher({ value, onChange }: {
  value: Preferences;
  onChange: (value: Preferences) => void;
}) {
  const c = useColors(), p = normalizeAppearance(value);
  const choose = (next: Partial<Preferences>) => onChange({ ...p, ...next });
  const customThemes = Array.from({ length: 3 }, (_, i) => p.customThemes?.[i] ?? defaultCustomThemes[i]);
  const scale = textScale(p.scoreScale);
  const accents = Object.keys(appearanceAccents) as (keyof typeof appearanceAccents)[];
  const custom = p.customThemeSlot !== undefined;
  const accent = custom ? p.customAccent : p.accent;
  const accentIndex = accents.findIndex(a => a === accent);
  const cycleAccent = (direction: number) => {
    const index = accentIndex < 0 ? direction > 0 ? 0 : accents.length - 1 : (accentIndex + direction + accents.length) % accents.length;
    choose(custom ? { customAccent: accents[index] } : { accent: accents[index], customAccent: undefined });
  };
  const selectedTheme = custom ? customThemes[p.customThemeSlot!]?.name : appearanceThemes[p.theme as keyof typeof appearanceThemes];
  const heading = (title: string, selected: string) => <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
    <Text style={{ color: c.ink, fontSize: 12, fontWeight: "600" }}>{title}</Text>
    <Text numberOfLines={1} style={{ flex: 1, color: c.muted, fontSize: 11, textAlign: "right" }}>{selected}</Text>
  </View>;
  const stepButton = (label: string, glyph: string, onPress: () => void, disabled = false) => <Pressable
    accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={{ minWidth: 36, minHeight: 34, paddingHorizontal: 4, borderRadius: 5, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.4 : 1 }}
  ><Text style={{ color: c.ink, fontSize: 20, lineHeight: 23 }}>{glyph}</Text></Pressable>;
  const themeTile = (id: string, label: string, colors: ReturnType<typeof displayColors>, selected: boolean, onPress: () => void) => <Pressable
    key={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
    style={{ width: "23.5%", minHeight: 43, borderRadius: 5, borderWidth: selected ? 2 : 1, borderColor: selected ? c.blue : c.line, backgroundColor: colors.bg, padding: 3, gap: 2 }}
  >
    <View style={{ height: 16, borderRadius: 2, overflow: "hidden", flexDirection: "row", gap: 2 }}>
      {(id.startsWith("custom") ? [colors.bg, colors.tint, colors.card, colors.raised ?? colors.tint, colors.line, colors.blue, colors.red] : [colors.card, colors.raised ?? colors.tint]).map((color, i) => <View key={i} accessibilityLabel={`${id} colour ${i + 1}: ${color}`} style={{ flex: 1, backgroundColor: color }} />)}
    </View>
    <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.ink, fontSize: 10, textAlign: "center" }}>{id.startsWith("custom") ? `Custom ${Number(id.slice(6)) + 1}` : label}{selected ? " ✓" : ""}</Text>
  </Pressable>;
  return <ScrollView accessibilityLabel="Quick theme switcher" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 10, paddingTop: 6, gap: 6 }}>
    {heading("Style", styleNames[p.style!])}
    <View accessibilityLabel="Quick scoring styles" style={{ flexDirection: "row", gap: 5 }}>
      {(Object.keys(styleNames) as (keyof typeof styleNames)[]).map(style => <Pressable
        key={style} accessibilityRole="button" accessibilityLabel={styleNames[style]} accessibilityState={{ selected: p.style === style }} onPress={() => choose({ style })}
        style={{ flex: 1, minWidth: 0, minHeight: 39, padding: 4, borderWidth: p.style === style ? 2 : 1, borderColor: p.style === style ? c.blue : c.line, borderRadius: 5, backgroundColor: c.card }}
      >
        <View style={{ flex: 1, backgroundColor: c.bg, padding: 3, gap: 3, borderRadius: style === "fieldpad" ? 4 : 1 }}>
          <View style={{ height: 5, width: "55%", alignSelf: style === "nightfall" || style === "scoreboard" ? "center" : "flex-start", backgroundColor: c.blue, borderRadius: 1 }} />
          <View style={{ flex: 1, flexDirection: style === "nightfall" || style === "scoreboard" ? "row" : "column", gap: 2 }}>
            {[0, 1].map(i => <View key={i} style={{ flex: 1, minHeight: 3, borderWidth: style === "scoreboard" ? 1 : 0, borderBottomWidth: style === "linework" ? 1 : style === "scoreboard" ? 1 : 0, borderColor: c.line, backgroundColor: style === "linework" || style === "scoreboard" ? c.bg : style === "fieldpad" && i === 0 ? c.blue : c.tint }} />)}
          </View>
        </View>
      </Pressable>)}
    </View>
    {heading("Theme", selectedTheme ?? "Custom")}
    <View accessibilityLabel="Quick themes grid" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 5 }}>
      {(Object.keys(appearanceThemes) as (keyof typeof appearanceThemes)[]).map(theme => themeTile(theme, appearanceThemes[theme], displayColors({ ...p, theme, customThemeSlot: undefined, customAccent: undefined }), !custom && p.theme === theme, () => choose({ theme, customThemeSlot: undefined, customAccent: undefined })))}
      {customThemes.map((theme, i) => themeTile(`custom${i}`, theme.name, displayColors({ ...p, customThemes, customThemeSlot: i, customAccent: undefined }), p.customThemeSlot === i, () => choose({ customThemes, customThemeSlot: i, customAccent: undefined })))}
    </View>
    <View style={{ flexDirection: "row", gap: 12, marginTop: 2 }}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ color: c.ink, fontSize: 11 }}>Scoring scale</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
          {stepButton("Decrease scoring scale", "−", () => choose({ scoreScale: stepTextScale(scale, -0.05) }), scale <= MIN_TEXT_SCALE)}
          <Text accessibilityLabel="Current scoring scale" style={{ color: c.ink, fontSize: 13, fontVariant: ["tabular-nums"] }}>{Math.round(scale * 100)}%</Text>
          {stepButton("Increase scoring scale", "+", () => choose({ scoreScale: stepTextScale(scale, 0.05) }), scale >= MAX_TEXT_SCALE)}
        </View>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        {heading("Accent", accentIndex < 0 ? "Custom" : appearanceAccents[accents[accentIndex]])}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
          {stepButton("Previous accent", "‹", () => cycleAccent(-1))}
          <View accessible accessibilityLabel={`${accentIndex < 0 ? "Custom" : appearanceAccents[accents[accentIndex]]} accent colour`} style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.blue, borderWidth: 1, borderColor: c.ink }} />
          {stepButton("Next accent", "›", () => cycleAccent(1))}
        </View>
      </View>
    </View>
  </ScrollView>;
}
