import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal, ScrollView, useWindowDimensions } from "react-native";
import { SurfaceColor, SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import { AppText as Text, AppTextInput } from "./Typography";
import { Button, Label, Theme } from "./ui";
import { displayColors, readableText, type CustomTheme, type Preferences } from "./display";
import { defaultCustomThemes, paletteTheme, starterPalettes } from "./themePalettes";
import { themeColourChoices } from "./themeColourChoices";
export { defaultCustomThemes } from "./themePalettes";

// Foreground is a coloured surface/highlight, not a font setting. Text adapts
// to the actual surface through Typography and useColors throughout the app.
export const editableThemeRoles = {
  bg: "Main background",
  tint: "Foreground & highlights",
  card: "Cards & panels",
  raised: "Raised surfaces",
  line: "Borders & grids",
  blue: "Buttons & accents",
  red: "Wickets",
} as const;
type EditableRole = keyof typeof editableThemeRoles;
const roles = Object.keys(editableThemeRoles) as EditableRole[];
export function automaticThemeText(theme: CustomTheme): CustomTheme {
  const bg = theme.colors.bg ?? "#101215";
  const blue = theme.colors.blue ?? "#7DD8CB";
  return {
    ...theme,
    colors: {
      ...theme.colors,
      ink: readableText("#F3F5F7", bg),
      muted: readableText("#A7AFB9", bg),
      onBlue: readableText("#FFFFFF", blue),
    },
  };
}

function ScoringDemo({ colors }: { colors: ReturnType<typeof displayColors> }) {
  return <View accessibilityLabel="Custom theme scoring preview" style={{ backgroundColor: colors.bg, borderRadius: 12, padding: 8, gap: 5, borderWidth: 1, borderColor: colors.line }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text style={{ flex: 1, color: colors.muted, fontSize: 10 }}>LAKESIDE ACADEMY</Text>
      <View style={{ padding: 5, borderRadius: 5, backgroundColor: colors.raised }}><Text style={{ fontSize: 9, color: colors.ink }}>Live off</Text></View>
    </View>
    <View style={{ backgroundColor: colors.card, borderRadius: 8, padding: 7, flexDirection: "row", alignItems: "center" }}>
      <Text style={{ flex: 1, color: colors.ink, fontSize: 28, fontWeight: "900" }}>39/3</Text>
      <View><Text style={{ color: colors.blue, fontWeight: "800", fontSize: 11 }}>* Mason Reddy</Text><Text style={{ color: colors.muted, fontSize: 10 }}>4.2 / 20 ov · This over: 7</Text></View>
    </View>
    <View style={{ flexDirection: "row", gap: 5 }}>
      {["0", "1", "4", "W"].map(ball => {
        const background = ball === "W" ? colors.red : colors.blue;
        return <View key={ball} style={{ width: 23, height: 23, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: background }}><Text style={{ fontSize: 10, color: readableText(colors.onBlue, background), fontWeight: "800" }}>{ball}</Text></View>;
      })}
    </View>
    {[["0", "1", "2", "3"], ["4", "5", "6", "+"], ["Wide", "No-ball", "Bye", "Leg-bye"], ["Wicket", "Match actions"]].map((row, index) => (
      <View key={index} style={{ flexDirection: "row", gap: 4 }}>
        {row.map(label => {
          const background = label === "Wicket" ? colors.red : index < 2 ? colors.card : colors.tint;
          return <View key={label} style={{ flex: 1, minHeight: 21, borderRadius: 4, backgroundColor: background, alignItems: "center", justifyContent: "center" }}><Text style={{ color: readableText(colors.ink, background), fontSize: 9, fontWeight: "700" }}>{label}</Text></View>;
        })}
      </View>
    ))}
  </View>;
}

export function CustomThemeEditor({ value, slot, theme, onSave, onPreviewChange }: {
  value: Preferences;
  slot: number;
  theme: CustomTheme;
  onSave: (theme: CustomTheme) => void;
  onPreviewChange?: (theme: CustomTheme | null) => void;
}) {
  const [draft, setDraft] = useState<CustomTheme>(() => automaticThemeText({ name: theme.name, colors: { ...theme.colors } }));
  const [startingPalette, setStartingPalette] = useState<string | null>(null);
  const [role, setRole] = useState<EditableRole>("bg");
  const [colourListOpen, setColourListOpen] = useState(false);
  const { height } = useWindowDimensions();
  const [previewBottom, setPreviewBottom] = useState(Math.min(340, height * 0.45));
  const preview = useRef<React.ElementRef<typeof View>>(null);
  const colors = useMemo(() => displayColors({ ...value, customAccent: undefined, customThemeSlot: 0, customThemes: [draft] }), [value, draft]);
  useEffect(() => { onPreviewChange?.(draft); }, [draft, onPreviewChange]);
  useEffect(() => () => onPreviewChange?.(null), [onPreviewChange]);
  const usePalette = (candidate: CustomTheme, name: string | null) => {
    setDraft(automaticThemeText({ name: candidate.name, colors: { ...candidate.colors } }));
    setStartingPalette(name);
  };
  const update = (color: string) => {
    setDraft(current => automaticThemeText({ ...current, colors: { ...current.colors, [role]: color } }));
  };
  const openColourList = (next: EditableRole) => {
    setRole(next);
    preview.current?.measureInWindow((_x, y, _w, h) => setPreviewBottom(y + h));
    setColourListOpen(true);
  };
  const selected = draft.colors[role] ?? colors[role] ?? colors.card;
  const panelTop = Math.max(80, previewBottom + 6);
  return <Theme.Provider value={colors}><SurfaceColor.Provider value={colors.bg}>
    <View accessibilityLabel="Custom theme editor" style={{ flex: 1, padding: 10, gap: 8, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 14 }}>Custom theme {slot + 1}</Text>
        <AppTextInput accessibilityLabel="Custom theme name" value={draft.name} selectTextOnFocus returnKeyType="done" onChangeText={name => setDraft(current => ({ ...current, name: name.slice(0, 28) }))} style={{ flex: 1, minHeight: 38, borderWidth: 1, borderColor: colors.line, borderRadius: 7, paddingHorizontal: 8, color: colors.ink, backgroundColor: colors.card, fontSize: 13 }} />
      </View>
      <View>
        <ScoringDemo colors={colors} />
      </View>
      <ScrollView accessibilityLabel="Custom theme palettes" keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 9, paddingBottom: 12 }}>
        <View accessibilityLabel="Current theme colour swatch" style={{ flexDirection: "row", borderRadius: 7, overflow: "hidden" }}>
          {roles.map(item => {
            const color = draft.colors[item] ?? colors[item] ?? colors.card;
            return <Pressable key={item} accessibilityRole="button" accessibilityLabel={`Edit ${editableThemeRoles[item]}`} accessibilityState={{ selected: role === item }} onPress={() => openColourList(item)} style={{ flex: 1, height: 46, backgroundColor: color, borderWidth: role === item ? 2 : 1, borderColor: role === item ? readableText("#FFFFFF", color) : colors.line, justifyContent: "center", alignItems: "center" }}>{role === item && <Text style={{ color: readableText("#FFFFFF", color), fontWeight: "900" }}>✓</Text>}</Pressable>;
          })}
        </View>
        <View ref={preview} collapsable={false} accessibilityLabel="Selected theme colour" onLayout={() => preview.current?.measureInWindow((_x, y, _w, h) => setPreviewBottom(y + h))}><Text style={{ color: colors.ink, fontSize: 12 }}>{editableThemeRoles[role]} · {selected}</Text></View>
        <Label>Starting palettes{startingPalette ? ` · ${startingPalette} selected` : ""}</Label>
        {starterPalettes.map(palette => (
          <Pressable key={palette[0]} accessibilityRole="button" accessibilityLabel={`Use ${palette[0]} palette`} accessibilityState={{ selected: startingPalette === palette[0] }} onPress={() => usePalette(paletteTheme(palette), palette[0])} style={{ borderWidth: startingPalette === palette[0] ? 3 : 1, borderColor: startingPalette === palette[0] ? colors.blue : colors.line, borderRadius: 8, overflow: "hidden", backgroundColor: colors.card }}>
            <View style={{ height: 38, flexDirection: "row" }}>{palette.slice(1).map((color, index) => <View key={index} style={{ flex: 1, backgroundColor: color }} />)}</View>
            <Text style={{ paddingHorizontal: 8, paddingVertical: 5, color: colors.ink, fontSize: 12, fontWeight: "700" }}>{palette[0]}{startingPalette === palette[0] ? " ✓ Selected" : ""}</Text>
          </Pressable>
        ))}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}><Button title="Reset custom theme" secondary onPress={() => usePalette(defaultCustomThemes[slot] ?? defaultCustomThemes[0], null)} /></View>
          <View style={{ flex: 1 }}><Button title="Save custom theme" onPress={() => onSave(automaticThemeText({ ...draft, name: draft.name.trim() || `Custom theme ${slot + 1}` }))} /></View>
        </View>
      </ScrollView>
      <Modal visible={colourListOpen} transparent animationType="slide" onRequestClose={() => setColourListOpen(false)}>
        <View style={{ flex: 1 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close colour list" onPress={() => setColourListOpen(false)} style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "transparent" }} />
          <View accessibilityLabel="Theme colour list" style={{ position: "absolute", top: panelTop, bottom: 86, left: 12, right: 12, backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 }}>
            <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 13 }}>{editableThemeRoles[role]} · {selected}</Text>
            <View style={{ flexDirection: "row", gap: 3 }}>{roles.map(item => <Pressable key={item} accessibilityRole="button" accessibilityLabel={`Switch colour target to ${editableThemeRoles[item]}`} accessibilityState={{ selected: role === item }} onPress={() => setRole(item)} style={{ flex: 1, height: 32, backgroundColor: draft.colors[item] ?? colors[item], borderWidth: role === item ? 3 : 1, borderColor: readableText("#FFFFFF", draft.colors[item] ?? colors.card), alignItems: "center", justifyContent: "center" }}>{role === item && <Text>✓</Text>}</Pressable>)}</View>
            <ScrollView accessibilityLabel="Available theme colours" keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
              {themeColourChoices.map(group => <View key={group.name} style={{ gap: 4 }}>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{group.name}</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 5 }}>
                  {group.colors.map((color, index) => <Pressable key={index} accessibilityRole="button" accessibilityLabel={`Choose ${color}`} accessibilityState={{ selected: selected.toUpperCase() === color }} onPress={() => update(color)} style={{ width: "18%", height: 44, backgroundColor: color, borderRadius: 4, borderWidth: selected.toUpperCase() === color ? 3 : 1, borderColor: readableText("#FFFFFF", color), alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ color: readableText("#FFFFFF", color), fontSize: 9, fontWeight: "800" }}>{selected.toUpperCase() === color ? "✓" : color.slice(1)}</Text>
                  </Pressable>)}
                </View>
              </View>)}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  </SurfaceColor.Provider></Theme.Provider>;
}
