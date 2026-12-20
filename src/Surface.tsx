import React, { createContext, forwardRef, useContext } from "react";
import {
  View,
  Pressable,
  StyleSheet,
  ViewProps,
  PressableProps,
} from "react-native";
export const SurfaceColor = createContext<string | undefined>(undefined);
function background(style: any, fallback?: string) {
  const value = StyleSheet.flatten(
    typeof style === "function" ? style({ pressed: false }) : style,
  )?.backgroundColor;
  return typeof value === "string" && value !== "transparent"
    ? value
    : fallback;
}
export const SurfaceView = forwardRef<React.ElementRef<typeof View>, ViewProps>(
  function SurfaceView({ style, children, ...props }, ref) {
    const parent = useContext(SurfaceColor);
    return (
      <View {...props} ref={ref} style={style}>
        <SurfaceColor.Provider value={background(style, parent)}>
          {children}
        </SurfaceColor.Provider>
      </View>
    );
  },
);
export const SurfacePressable = forwardRef<
  React.ElementRef<typeof View>,
  PressableProps
>(function SurfacePressable({ style, children, ...props }, ref) {
  const parent = useContext(SurfaceColor),
    color = background(style, parent);
  return (
    <Pressable {...props} ref={ref} style={style}>
      {typeof children === "function" ? (
        (state) => (
          <SurfaceColor.Provider value={color}>
            {children(state)}
          </SurfaceColor.Provider>
        )
      ) : (
        <SurfaceColor.Provider value={color}>{children}</SurfaceColor.Provider>
      )}
    </Pressable>
  );
});
