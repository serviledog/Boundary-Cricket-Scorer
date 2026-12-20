import type { Preferences } from "./display";
export const styleNames = {
  fieldside: "Fieldside Material",
  scorebook: "Modern Scorebook",
  nightfall: "Nightfall",
  linework: "Linework",
  scoreboard: "Scoreboard",
  fieldpad: "Field Pad",
};
export type AppearanceStyle = keyof typeof styleNames;
export const appearanceThemes = {
  light: "Light",
  soft: "Soft grey",
  grey: "Mid-grey",
  stone: "Stone",
  dark: "Charcoal",
  black: "Black",
  wine: "Burgundy",
  navy: "Deep navy",
  forest: "Deep forest",
};
export const appearanceAccents = {
  teal: "Teal",
  green: "Green",
  blue: "Cobalt",
  cyan: "Sky",
  purple: "Violet",
  rose: "Rose",
  coral: "Coral",
  amber: "Amber",
};
export const neutralTones = {
  light: {
    bg: "#F1F3F5",
    card: "#DCE2E7",
    raised: "#C8D0D7",
    ink: "#17232D",
    muted: "#34414B",
    line: "#D4DADF",
  },
  soft: {
    bg: "#D4D7DB",
    card: "#BEC4CA",
    raised: "#AAB2BA",
    ink: "#17232D",
    muted: "#303840",
    line: "#ABB2B9",
  },
  grey: {
    bg: "#9BA3AB",
    card: "#BCC3CA",
    raised: "#D4D9DE",
    ink: "#17232D",
    muted: "#293640",
    line: "#76828D",
  },
  stone: {
    bg: "#D8D3CB",
    card: "#BBB4AA",
    raised: "#A59C91",
    ink: "#211E1A",
    muted: "#332D27",
    line: "#91877B",
  },
  navy: {
    bg: "#0E1927",
    card: "#192B40",
    raised: "#263E58",
    ink: "#F4F7FA",
    muted: "#B5C3D2",
    line: "#415971",
  },
  forest: {
    bg: "#122019",
    card: "#20352A",
    raised: "#304C3C",
    ink: "#F3F7F4",
    muted: "#BAC9BF",
    line: "#486455",
  },
  wine: {
    bg: "#24161B",
    card: "#3A222A",
    raised: "#51313C",
    ink: "#FAF4F6",
    muted: "#D2BDC4",
    line: "#704A57",
  },
  dark: {
    bg: "#282828",
    card: "#343434",
    raised: "#414141",
    ink: "#F3F5F7",
    muted: "#C4C4C4",
    line: "#606060",
  },
  black: {
    bg: "#101215",
    card: "#1D2127",
    raised: "#2B313A",
    ink: "#F3F5F7",
    muted: "#BCC6D1",
    line: "#46515F",
  },
};
export const accentPairs = {
  teal: ["#006B64", "#7DD8CB"],
  green: ["#276A38", "#9AD5A2"],
  blue: ["#174FDC", "#709DFF"],
  cyan: ["#086681", "#89D4EA"],
  purple: ["#6944B8", "#D2BAFF"],
  rose: ["#A52D69", "#F4B1D3"],
  coral: ["#BE3035", "#FF777C"],
  amber: ["#985100", "#FFAD42"],
};
export const defaultAppearance: Preferences = {
  style: "nightfall",
  theme: "black",
  accent: "teal",
  zero: true,
};
export function normalizeAppearance(value: Preferences): Preferences {
  const style =
    value.style && Object.hasOwn(styleNames, value.style)
      ? value.style
      : "fieldside";
  const theme = Object.hasOwn(appearanceThemes, value.theme)
    ? value.theme
    : "soft";
  const legacy: Record<string, keyof typeof appearanceAccents> = {
    sky: "cyan",
    violet: "purple",
    indigo: "purple",
    forest: "green",
    olive: "green",
    lime: "green",
    mint: "green",
    red: "coral",
    orange: "coral",
    rust: "coral",
    pink: "rose",
    plum: "rose",
    cocoa: "amber",
    taupe: "amber",
    slate: "blue",
    steel: "blue",
  };
  const accent =
    value.accent && Object.hasOwn(appearanceAccents, value.accent)
      ? value.accent
      : (legacy[value.accent ?? ""] ?? "teal");
  return {
    ...value,
    ...(value.customAccent !== undefined && !Object.hasOwn(appearanceAccents, value.customAccent) ? { customAccent: undefined } : {}),
    style,
    theme,
    accent,
  };
}
function blend(a: string, b: string, t: number) {
  const rgb = (s: string) =>
      s
        .slice(1)
        .match(/../g)!
        .map((v) => parseInt(v, 16)),
    x = rgb(a),
    y = rgb(b);
  return (
    "#" +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * t)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
      .toUpperCase()
  );
}
function safeText(preferred: string, background: string) {
  const luminance = (hex: string) => {
    const channels = hex.slice(1).match(/../g)!.map((part) => parseInt(part, 16) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  const contrast = (a: string, b: string) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
  if (contrast(preferred, background) >= 4.5) return preferred;
  return contrast("#000000", background) >= contrast("#FFFFFF", background) ? "#000000" : "#FFFFFF";
}
export function appearanceColors(value: Preferences) {
  const p = normalizeAppearance(value),
    base = neutralTones[p.theme as keyof typeof neutralTones],
    dark = ["dark", "black", "navy", "forest", "wine"].includes(p.theme),
    blue = accentPairs[p.accent as keyof typeof accentPairs][dark ? 1 : 0];
  const result = {
    ...base,
    style: p.style!,
    blue,
    tint: blend(base.card, blue, dark ? 0.18 : 0.15),
    onBlue: dark ? "#142129" : "#FFFFFF",
    red: "#AC2439",
  };
  const custom = p.customThemes?.[p.customThemeSlot ?? -1]?.colors;
  if (custom)
    for (const role of Object.keys(custom)) {
      const color = custom[role as keyof typeof custom];
      if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color))
        (result as any)[role] = color;
    }
  // A quick accent override leaves the saved custom palette untouched.
  if (custom && p.customAccent)
    result.blue = accentPairs[p.customAccent][safeText("#000000", result.bg) === "#FFFFFF" ? 1 : 0];
  result.ink = safeText(result.ink, result.bg);
  result.muted = safeText(result.muted, result.bg);
  result.onBlue = safeText(result.onBlue, result.blue);
  return result;
}
