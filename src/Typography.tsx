import React, { createContext, forwardRef, useContext } from "react";
import {
  Text as NativeText,
  TextInput as NativeInput,
  StyleSheet,
  TextProps,
  TextInputProps,
} from "react-native";
import { SurfaceColor } from "./Surface";
import { readableText } from "./display";
import { textScale } from "./fontScale";
export const FontScale = createContext(1);
const InsideText = createContext(false);
const scaled = (n: number, scale: number) => Math.round(n * scale * 100) / 100;
export const AppText = forwardRef<
  React.ElementRef<typeof NativeText>,
  TextProps
>(function AppText({ style, children, ...props }, ref) {
  const scale = textScale(useContext(FontScale)),
    nested = useContext(InsideText),
    flat = StyleSheet.flatten(style) ?? {};
  const background = useContext(SurfaceColor);
  const effective = { ...flat };
  if (background && typeof flat.color === "string")
    effective.color = readableText(flat.color, background);
  if (typeof flat.fontSize === "number")
    effective.fontSize = scaled(flat.fontSize, scale);
  else if (!nested) effective.fontSize = scaled(14, scale);
  if (typeof flat.lineHeight === "number")
    effective.lineHeight = scaled(flat.lineHeight, scale);
  return (
    <InsideText.Provider value={true}>
      <NativeText {...props} ref={ref} style={effective}>
        {children}
      </NativeText>
    </InsideText.Provider>
  );
});
export const AppTextInput = forwardRef<
  React.ElementRef<typeof NativeInput>,
  TextInputProps
>(function AppTextInput({ style, ...props }, ref) {
  const scale = textScale(useContext(FontScale)),
    flat = StyleSheet.flatten(style) ?? {};
  const parentBackground = useContext(SurfaceColor),
    background = flat.backgroundColor ?? parentBackground;
  return (
    <NativeInput
      {...props}
      ref={ref}
      placeholderTextColor={
        typeof props.placeholderTextColor === "string" &&
        typeof background === "string"
          ? readableText(props.placeholderTextColor, background)
          : props.placeholderTextColor
      }
      style={{
        ...flat,
        ...(typeof flat.color === "string" && typeof background === "string"
          ? { color: readableText(flat.color, background) }
          : {}),
        fontSize: scaled(flat.fontSize ?? 17, scale),
        ...(typeof flat.lineHeight === "number"
          ? { lineHeight: scaled(flat.lineHeight, scale) }
          : {}),
      }}
    />
  );
});
