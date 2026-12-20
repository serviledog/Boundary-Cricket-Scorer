import React, { useEffect, useRef, useState } from "react";
import { SurfaceView as View, SurfacePressable as Pressable } from "./Surface";
import { ScrollView } from "react-native";
import { AppText as Text } from "./Typography";
import { Preferences, CustomTheme, displayColors } from "./display";
import {
  styleNames,
  appearanceThemes,
  appearanceAccents,
  normalizeAppearance,
} from "./appearance";
import { Label, useColors, ui } from "./ui";
import { CustomThemeEditor, defaultCustomThemes } from "./CustomThemeEditor";
import { FontOptions } from "./FontOptions";
import { isAdditionalScoringStyle } from "./scoringStyles";
export function DisplayPicker({
  value,
  onChange,
  onPreviewChange,
  editorBackRef,
}: {
  value: Preferences;
  onChange: (v: Preferences) => void;
  onPreviewChange?: (theme: CustomTheme | null) => void;
  editorBackRef?: React.MutableRefObject<(() => void) | null>;
}) {
  const c = useColors(),
    p = normalizeAppearance(value);
  const [editing, setEditing] = useState<number | null>(null);
  useEffect(() => {
    if (editorBackRef) editorBackRef.current = editing !== null ? () => setEditing(null) : null;
    return () => { if (editorBackRef) editorBackRef.current = null; };
  }, [editing, editorBackRef]);
  const longPressing = useRef(false);
  const edit = (slot: number | null) => {
    setEditing(slot);
  };
  const choose = (next: Partial<Preferences>) => onChange({ ...p, ...next, ...(Object.hasOwn(next, "customThemeSlot") ? { customAccent: undefined } : {}) });
  const customThemes = Array.from({ length: 3 }, (_, index) =>
    p.customThemes?.[index] ?? defaultCustomThemes[index],
  );
  if (editing !== null)
    return (
      <CustomThemeEditor
        key={editing}
        value={p}
        slot={editing}
        theme={customThemes[editing]}
        onPreviewChange={onPreviewChange}
        onSave={(theme) => {
          const next = [...customThemes];
          next[editing] = theme;
          onChange({ ...p, customThemes: next, customThemeSlot: editing, customAccent: undefined });
          edit(null);
        }}
      />
    );
  return (
    <ScrollView accessibilityLabel="Appearance settings" keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content}>
      <Label large>Style</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(Object.keys(styleNames) as (keyof typeof styleNames)[]).map(
          (style) => (
            <Pressable
              key={style}
              accessibilityRole="button"
              accessibilityLabel={styleNames[style]}
              accessibilityState={{ selected: p.style === style }}
              onPress={() => choose({ style })}
              style={{
                width: "31%",
                minHeight: 120,
                borderWidth: p.style === style ? 2 : 1,
                borderColor: p.style === style ? c.blue : c.line,
                borderRadius: 12,
                padding: 8,
                gap: 10,
                backgroundColor: c.card,
              }}
            >
              {isAdditionalScoringStyle(style) ? (
                <View style={{ height: 50, backgroundColor: c.bg, borderRadius: style === "fieldpad" ? 6 : 0, padding: 5, gap: 4 }}>
                  <View style={{ flexDirection: "row", justifyContent: style === "scoreboard" ? "center" : "space-between", alignItems: "center", gap: 5 }}>
                    <View style={{ height: 13, width: style === "scoreboard" ? "45%" : "38%", backgroundColor: c.blue, borderRadius: 2 }} />
                    {style === "fieldpad" && <View style={{ height: 15, width: "30%", backgroundColor: c.tint, borderLeftWidth: 2, borderColor: c.blue }} />}
                  </View>
                  <View style={{ flex: 1, flexDirection: style === "scoreboard" ? "row" : "column", gap: 3 }}>
                    {[0,1].map(n => <View key={n} style={{ flex: 1, borderWidth: style === "linework" ? 0 : 1, borderBottomWidth: 1, borderColor: c.line, backgroundColor: style === "fieldpad" && !n ? c.tint : c.bg }} />)}
                  </View>
                </View>
              ) : (
              <View
                style={{
                  height: 50,
                  gap: 5,
                  padding: 5,
                  backgroundColor: c.bg,
                  borderRadius: style === "scorebook" ? 0 : 8,
                }}
              >
                <View
                  style={{
                    height: style === "nightfall" ? 14 : 10,
                    width: style === "nightfall" ? "50%" : "75%",
                    alignSelf: style === "nightfall" ? "center" : "flex-start",
                    backgroundColor: c.blue,
                    borderRadius: 3,
                  }}
                />
                <View
                  style={{
                    flexDirection: style === "nightfall" ? "row" : "column",
                    gap: 4,
                    flex: 1,
                  }}
                >
                  {[0, 1].map((n) => (
                    <View
                      key={n}
                      style={{
                        flex: 1,
                        backgroundColor:
                          style === "scorebook" ? c.line : c.tint,
                        borderRadius: style === "scorebook" ? 0 : 4,
                      }}
                    />
                  ))}
                </View>
              </View>
              )}
              <Text
                style={{
                  fontSize: 12,
                  color: c.ink,
                  fontWeight: "600",
                  textAlign: "center",
                }}
              >
                {styleNames[style]}
                {p.style === style ? " ✓" : ""}
              </Text>
            </Pressable>
          ),
        )}
      </View>
      <Label large>Theme</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(
          Object.keys(appearanceThemes) as (keyof typeof appearanceThemes)[]
        ).map((theme) => {
          const colors = displayColors({ ...p, theme, customThemeSlot: undefined });
          const selected = p.customThemeSlot === undefined && p.theme === theme;
          return (
            <Pressable
              key={theme}
              accessibilityRole="button"
              accessibilityLabel={appearanceThemes[theme]}
              accessibilityState={{ selected }}
              onPress={() => choose({ theme, customThemeSlot: undefined })}
              style={{
                width: "31%",
                minHeight: 72,
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? colors.blue : colors.line,
                borderRadius: 10,
                padding: 5,
                gap: 6,
                backgroundColor: colors.card,
              }}
            >
              <View
                style={{
                  height: 26,
                  backgroundColor: colors.bg,
                  borderRadius: 5,
                  flexDirection: "row",
                  padding: 4,
                  gap: 3,
                }}
              >
                <View
                  style={{
                    flex: 1,
                    backgroundColor: colors.card,
                    borderRadius: 3,
                  }}
                />
                <View
                  style={{
                    flex: 1,
                    backgroundColor: colors.raised,
                    borderRadius: 3,
                  }}
                />
              </View>
              <Text style={{ fontSize: 11, color: colors.ink, textAlign: "center" }}>
                {appearanceThemes[theme]}
                {selected ? " ✓" : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Label large>Custom themes</Label>
      <Text style={{ color: c.muted, fontSize: 12 }}>
        Tap to apply. Long press a slot to edit its complete colour palette.
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {customThemes.map((theme, index) => {
          const colors = displayColors({
            ...p,
            customThemes,
            customThemeSlot: index,
            customAccent: undefined,
          });
          const selected = p.customThemeSlot === index;
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={`${theme.name}. Long press to edit custom theme ${index + 1}`}
              accessibilityState={{ selected }}
              onPressIn={() => { longPressing.current = false; }}
              onPress={() => {
                if (longPressing.current) {
                  longPressing.current = false;
                  return;
                }
                choose({ customThemes, customThemeSlot: index });
              }}
              onLongPress={() => {
                longPressing.current = true;
                edit(index);
              }}
              style={{
                flex: 1,
                minHeight: 86,
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? c.blue : c.line,
                borderRadius: 10,
                padding: 5,
                gap: 6,
                backgroundColor: c.card,
              }}
            >
              <View style={{ height: 36, borderRadius: 5, overflow: "hidden", flexDirection: "row" }}>
                {[colors.bg, colors.tint, colors.card, colors.raised ?? colors.tint, colors.line, colors.blue, colors.red].map((color, colorIndex) => (
                  <View accessibilityLabel={`Custom ${index + 1} colour ${colorIndex + 1}: ${color}`} key={colorIndex} style={{ flex: 1, backgroundColor: color }} />
                ))}
              </View>
              <Text numberOfLines={2} style={{ color: c.ink, fontSize: 10, textAlign: "center", fontWeight: selected ? "800" : "500" }}>
                {theme.name}{selected ? " ✓" : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Label large>Accent</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(
          Object.keys(appearanceAccents) as (keyof typeof appearanceAccents)[]
        ).map((accent) => {
          const colors = displayColors({ ...p, accent, customThemeSlot: undefined });
          const selected = p.customThemeSlot === undefined && p.accent === accent;
          return (
            <Pressable
              key={accent}
              accessibilityRole="button"
              accessibilityLabel={appearanceAccents[accent]}
              accessibilityState={{ selected }}
              onPress={() => choose({ accent, customThemeSlot: undefined })}
              style={{
                width: "22%",
                minHeight: 80,
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: colors.blue,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {selected && (
                  <Text
                    style={{
                      color: colors.onBlue,
                      fontWeight: "800",
                      fontSize: 20,
                    }}
                  >
                    ✓
                  </Text>
                )}
              </View>
              <Text style={{ color: c.ink, fontSize: 12 }}>
                {appearanceAccents[accent]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <FontOptions value={p} onChange={onChange} />
    </ScrollView>
  );
}
