import { SurfacePressable as Pressable, SurfaceView as View } from "./Surface";
import React from "react";
import { Preferences } from "./display";
import {
  textScale,
  stepTextScale,
  MIN_TEXT_SCALE,
  MAX_TEXT_SCALE,
} from "./fontScale";
import { FontScale, AppText as Text } from "./Typography";
import { Button, Card, Label, useColors, ui } from "./ui";
export function FontOptions({
  value,
  onChange,
}: {
  value: Preferences;
  onChange: (v: Preferences) => void;
}) {
  const c = useColors();
  const option = (key: "menuScale" | "scoreScale", title: string) => {
    const size = textScale(value[key]),
      name = key === "menuScale" ? "menu" : "scoring";
    return (
      <View key={key} style={[ui.row, { gap: 4 }]}>
        <View style={{ flex: 1 }}>
          <Label>{title}</Label>
        </View>
        {([-1, 1] as const).map((direction, i) => (
          <React.Fragment key={direction}>
            {i === 1 && <Label>{Math.round(size * 100)}%</Label>}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${direction < 0 ? "Decrease" : "Increase"} ${name} text size`}
              disabled={
                direction < 0 ? size <= MIN_TEXT_SCALE : size >= MAX_TEXT_SCALE
              }
              onPress={() =>
                onChange({
                  ...value,
                  [key]: stepTextScale(size, direction * 0.05),
                })
              }
              style={{
                minWidth: 44,
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 12,
                backgroundColor: c.tint,
                opacity: (
                  direction < 0
                    ? size <= MIN_TEXT_SCALE
                    : size >= MAX_TEXT_SCALE
                )
                  ? 0.4
                  : 1,
              }}
            >
              <Text style={{ fontSize: 24, color: c.ink, fontWeight: "800" }}>
                {direction < 0 ? "−" : "+"}
              </Text>
            </Pressable>
          </React.Fragment>
        ))}
      </View>
    );
  };
  return (
    <>
      <Label large>Text size</Label>
      {option("menuScale", "Menus & other screens")}
      {option("scoreScale", "Live scoring")}
      <Button
        title="Reset both text sizes to 100%"
        secondary
        onPress={() => onChange({ ...value, menuScale: 1, scoreScale: 1 })}
      />
    </>
  );
}
