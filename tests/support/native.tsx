// Host-only native stand-ins for interaction tests. These do not test Android layout.
import React from "react";
const host = (name: string) =>
  function Host(props: any) {
    return React.createElement(name, props, props.children);
  };
export const View = host("View"),
  Text = host("Text"),
  Image = host("Image"),
  Pressable = host("Pressable"),
  TextInput = host("TextInput"),
  ScrollView = host("ScrollView"),
  Switch = host("Switch"),
  StatusBar = host("StatusBar"),
  ActivityIndicator = host("ActivityIndicator"),
  KeyboardAvoidingView = host("KeyboardAvoidingView");
export function Modal(props: any) {
  return props.visible
    ? React.createElement("Modal", props, props.children)
    : null;
}
export const SafeAreaView = host("SafeAreaView"),
  SafeAreaProvider = host("SafeAreaProvider");
export const Platform = { OS: "android" },
  StyleSheet = {
    create: (styles: any) => styles,
    flatten: (styles: any): any =>
      Array.isArray(styles)
        ? Object.assign({}, ...styles.map((s: any) => StyleSheet.flatten(s)))
        : styles,
  };
export const BackHandler = { addEventListener: () => ({ remove() {} }) };
export const AppState = {
  currentState: "active",
  listeners: new Set<(state: string) => void>(),
  addEventListener(_event: string, listener: (state: string) => void) {
    this.listeners.add(listener);
    return { remove: () => this.listeners.delete(listener) };
  },
  change(state: string) { this.currentState = state; this.listeners.forEach((listener) => listener(state)); },
};
export const Alert = {
  latest: null as any,
  alert(...args: any[]) {
    this.latest = args;
  },
};
export function useWindowDimensions() {
  return { height: 720, width: 360, scale: 2, fontScale: 1 };
}

export const Share = {
  share: async (_value: unknown) => ({ action: "sharedAction" }),
};

export const PanResponder = {
  create: (handlers: any) => ({ panHandlers: handlers }),
};
export const Linking = { openURL: async (_url: string) => {} };
