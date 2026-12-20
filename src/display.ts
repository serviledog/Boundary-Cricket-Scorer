import { appearanceColors, AppearanceStyle } from "./appearance";
export const palettes = {
  light: {
    bg: "#F1F3F5",
    card: "#DCE2E7",
    ink: "#162B40",
    muted: "#354252",
    line: "#CED8E3",
    blue: "#164FC4",
    tint: "#E8F0FF",
    red: "#AC2439",
    onBlue: "#FFFFFF",
  },
  soft: {
    bg: "#D4D7DB",
    card: "#BEC4CA",
    ink: "#17232D",
    muted: "#35414C",
    line: "#BBC4CC",
    blue: "#2755C5",
    tint: "#E8F0FF",
    red: "#AC2439",
    onBlue: "#FFFFFF",
  },
  warm: {
    bg: "#DDD3C4",
    card: "#F2EBDF",
    ink: "#302719",
    muted: "#584734",
    line: "#B4A28B",
    blue: "#805C00",
    tint: "#FFF4CC",
    red: "#AC2439",
    onBlue: "#FFFFFF",
  },
  cool: {
    bg: "#C1D3DB",
    card: "#E4EEF2",
    ink: "#112A36",
    muted: "#324F60",
    line: "#829EAC",
    blue: "#00677D",
    tint: "#DFF3FA",
    red: "#AC2439",
    onBlue: "#FFFFFF",
  },
  grey: {
    bg: "#AEB5BE",
    card: "#C9CFD6",
    ink: "#112236",
    muted: "#283B50",
    line: "#788491",
    blue: "#164FC4",
    tint: "#E8F0FF",
    red: "#AC2439",
    onBlue: "#FFFFFF",
  },
  stone: {
    bg: "#D8D3CB",
    card: "#BBB4AA",
    ink: "#211E1A",
    muted: "#332D27",
    line: "#91877B",
    blue: "#5E4937",
    tint: "#A59C91",
    red: "#9E2638",
    onBlue: "#FFFFFF",
  },
  navy: {
    bg: "#0E1927",
    card: "#192B40",
    ink: "#F4F7FA",
    muted: "#B5C3D2",
    line: "#415971",
    blue: "#8DB8FF",
    tint: "#263E58",
    red: "#FF9CAB",
    onBlue: "#10243F",
  },
  forest: {
    bg: "#122019",
    card: "#20352A",
    ink: "#F3F7F4",
    muted: "#BAC9BF",
    line: "#486455",
    blue: "#8FD2A7",
    tint: "#304C3C",
    red: "#FF9CAB",
    onBlue: "#102B19",
  },
  wine: {
    bg: "#24161B",
    card: "#3A222A",
    ink: "#FAF4F6",
    muted: "#D2BDC4",
    line: "#704A57",
    blue: "#E5A7BB",
    tint: "#51313C",
    red: "#FF9CAB",
    onBlue: "#351522",
  },
  dark: {
    bg: "#101923",
    card: "#1B2938",
    ink: "#F2F6FC",
    muted: "#B0C1D5",
    line: "#43556A",
    blue: "#A5C7FF",
    tint: "#283E5C",
    red: "#FFADB8",
    onBlue: "#10243F",
  },
  black: {
    bg: "#000000",
    card: "#111111",
    ink: "#FFFFFF",
    muted: "#BFC5CE",
    line: "#454545",
    blue: "#A5C7FF",
    tint: "#1C2A3C",
    red: "#FFADB8",
    onBlue: "#10243F",
  },
};

export const themeNames = {
  light: "Light",
  soft: "Soft grey",
  warm: "Warm",
  cool: "Cool",
  grey: "Mid-grey",
  stone: "Stone",
  navy: "Deep navy",
  forest: "Deep forest",
  wine: "Burgundy",
  dark: "Dark",
  black: "Black",
};
export const accentNames = {
  slate: "Slate",
  steel: "Steel",
  cocoa: "Cocoa",
  taupe: "Taupe",
  amber: "Amber",
  orange: "Orange",
  coral: "Coral",
  rust: "Rust",
  red: "Crimson",
  rose: "Rose",
  pink: "Pink",
  plum: "Plum",
  purple: "Purple",
  violet: "Violet",
  indigo: "Indigo",
  blue: "Blue",
  sky: "Sky",
  cyan: "Cyan",
  teal: "Teal",
  mint: "Mint",
  green: "Green",
  forest: "Forest",
  olive: "Olive",
  lime: "Lime",
};
export type Preferences = {
  style?: AppearanceStyle;
  theme: keyof typeof palettes;
  zero: boolean;
  menuScale?: number;
  scoreScale?: number;
  accent?: keyof typeof accentNames;
  foreground?: keyof typeof foregroundNames;
  advanced?: boolean;
  customColors?: Partial<Record<ColorRole, string>>;
  customThemeSlot?: number;
  customAccent?: keyof typeof import("./appearance").appearanceAccents;
  customThemes?: CustomTheme[];
};
export type CustomTheme = {
  name: string;
  colors: Partial<Record<ColorRole, string>>;
};
export const accents = {
  taupe: {
    light: ["#65594C", "#ECE7DE", "#FFFFFF"],
    dark: ["#D0C6B7", "#38322D", "#272019"],
  },
  rust: {
    light: ["#8A4028", "#F8E9E1", "#FFFFFF"],
    dark: ["#E7B39B", "#3D2C27", "#34180E"],
  },
  plum: {
    light: ["#723956", "#F4E5EC", "#FFFFFF"],
    dark: ["#DAB0C5", "#392B35", "#2B1020"],
  },
  olive: {
    light: ["#596028", "#F0F1DD", "#FFFFFF"],
    dark: ["#CAD19A", "#353B25", "#252D0C"],
  },

  steel: {
    light: ["#3D626B", "#DFEDF0", "#FFFFFF"],
    dark: ["#A9D3DB", "#21363D", "#102B32"],
  },
  cocoa: {
    light: ["#70503A", "#F1E8DE", "#FFFFFF"],
    dark: ["#DEC0A6", "#3B3028", "#2B1B0F"],
  },
  coral: {
    light: ["#A3382B", "#FDE8E3", "#FFFFFF"],
    dark: ["#FFB6A5", "#432A27", "#38170F"],
  },
  pink: {
    light: ["#9B2864", "#FBE5EF", "#FFFFFF"],
    dark: ["#F6B1D0", "#402638", "#350D25"],
  },
  violet: {
    light: ["#71309F", "#F2E6FA", "#FFFFFF"],
    dark: ["#D8AEF4", "#382747", "#291339"],
  },
  sky: {
    light: ["#125F9A", "#E1EFFA", "#FFFFFF"],
    dark: ["#A0D4FF", "#20364D", "#082B47"],
  },
  mint: {
    light: ["#166650", "#E0F2EA", "#FFFFFF"],
    dark: ["#98DDC4", "#203C32", "#092E22"],
  },
  forest: {
    light: ["#345C39", "#E7F0E3", "#FFFFFF"],
    dark: ["#B0D1A7", "#2B3B28", "#172F16"],
  },

  blue: {
    light: ["#164FC4", "#E8F0FF", "#FFFFFF"],
    dark: ["#A5C7FF", "#283E5C", "#10243F"],
  },
  green: {
    light: ["#226137", "#E1F2E6", "#FFFFFF"],
    dark: ["#94D7A6", "#193C27", "#102B19"],
  },
  teal: {
    light: ["#006A68", "#DEF3F1", "#FFFFFF"],
    dark: ["#80D8D1", "#133B3A", "#07302E"],
  },
  purple: {
    light: ["#6A3AB2", "#F0E8FC", "#FFFFFF"],
    dark: ["#D0B5FC", "#37284E", "#281540"],
  },
  red: {
    light: ["#A51E36", "#FBE6EC", "#FFFFFF"],
    dark: ["#FFADC0", "#43212B", "#350817"],
  },
  orange: {
    light: ["#A1440C", "#FFF0E3", "#FFFFFF"],
    dark: ["#FFBA8A", "#442A1B", "#381804"],
  },
  amber: {
    light: ["#805C00", "#FFF4CC", "#FFFFFF"],
    dark: ["#EED079", "#3D331B", "#302300"],
  },
  rose: {
    light: ["#A32972", "#FCE8F4", "#FFFFFF"],
    dark: ["#F3ADDC", "#40233B", "#350E28"],
  },
  cyan: {
    light: ["#00677D", "#DFF3FA", "#FFFFFF"],
    dark: ["#85D5EB", "#173840", "#042C37"],
  },
  indigo: {
    light: ["#4146AB", "#EAEBFC", "#FFFFFF"],
    dark: ["#BFC3FF", "#2B2D4F", "#191C40"],
  },
  lime: {
    light: ["#486200", "#EDF5D7", "#FFFFFF"],
    dark: ["#C2DA85", "#303B1D", "#202C08"],
  },
  slate: {
    light: ["#465D70", "#E7EFF4", "#FFFFFF"],
    dark: ["#BCD0DE", "#283640", "#132631"],
  },
};
export const foregroundNames = {
  auto: "Automatic",
  navy: "Navy text",
  charcoal: "Charcoal text",
  black: "Black text",
  white: "White text",
  cream: "Cream text",
  plum: "Plum text",
  forest: "Forest text",
  teal: "Teal text",
};
export const foregroundColors = {
  auto: "",
  navy: "#112A46",
  charcoal: "#30343B",
  black: "#000000",
  white: "#FFFFFF",
  cream: "#FFF4DA",
  plum: "#4B224D",
  forest: "#163C29",
  teal: "#064A50",
};
export const colorRoles = {
  bg: "Screen background",
  card: "Cards & panels",
  raised: "Raised surfaces",
  tint: "Secondary buttons & highlights",
  blue: "Primary buttons & chart",
  ink: "Main text",
  muted: "Secondary text",
  line: "Borders & grid lines",
  red: "Wicket markers",
  onBlue: "Primary button text",
};
export type ColorRole = keyof typeof colorRoles;
export const isHexColor = (v: unknown): v is string =>
  typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
export function luminance(hex: string) {
  if (!isHexColor(hex)) return 1;
  const n = hex
    .slice(1)
    .match(/../g)!
    .map((v) => parseInt(v, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return n[0] * 0.2126 + n[1] * 0.7152 + n[2] * 0.0722;
}
export function contrast(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function readableText(preferred: string, background: string) {
  if (
    !isHexColor(background) ||
    !isHexColor(preferred) ||
    contrast(preferred, background) >= 4.5
  )
    return preferred;
  return contrast("#000000", background) >= contrast("#FFFFFF", background)
    ? "#000000"
    : "#FFFFFF";
}
export type DisplayColors = typeof palettes.light & {
  style?: AppearanceStyle;
  raised?: string;
};
export function displayColors(prefs: Preferences): DisplayColors {
  if (prefs.style) return appearanceColors(prefs);
  const base = palettes[prefs.theme] ?? palettes.light;
  const key =
    prefs.accent && Object.hasOwn(accents, prefs.accent)
      ? prefs.accent
      : "blue";
  const [blue, tint, onBlue] =
    accents[key][["dark", "black", "navy", "forest", "wine"].includes(prefs.theme) ? "dark" : "light"];
  const result = { ...base, blue, tint, onBlue };
  if (
    prefs.foreground &&
    prefs.foreground !== "auto" &&
    Object.hasOwn(foregroundColors, prefs.foreground)
  )
    result.ink = foregroundColors[prefs.foreground];
  if (prefs.advanced)
    for (const role of Object.keys(colorRoles) as ColorRole[]) {
      const value = prefs.customColors?.[role];
      if (isHexColor(value)) (result as any)[role] = value;
    }
  const custom = prefs.customThemes?.[prefs.customThemeSlot ?? -1]?.colors;
  if (custom)
    for (const role of Object.keys(colorRoles) as ColorRole[]) {
      const value = custom[role];
      if (isHexColor(value)) (result as any)[role] = value;
    }
  result.ink = readableText(result.ink, result.bg);
  result.muted = readableText(result.muted, result.bg);
  result.onBlue = readableText(
    prefs.advanced && isHexColor(prefs.customColors?.onBlue)
      ? prefs.customColors!.onBlue!
      : onBlue,
    result.blue,
  );
  return result;
}
