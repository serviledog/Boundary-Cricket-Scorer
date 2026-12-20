import { readableText, type CustomTheme } from "./display";

export const starterPalettes = [
  ["Hotel green", "#E8F5EA", "#0C3B2E", "#6D9773", "#FFBA00", "#10251D"],
  ["Boundary teal", "#101215", "#1D2127", "#2B313A", "#7DD8CB", "#F3F5F7"],
  ["Deep cricket", "#0C1712", "#183226", "#294B39", "#9AD5A2", "#F4F8F5"],
  ["Navy gold", "#10182B", "#1E2A49", "#304268", "#F0C767", "#F6F8FC"],
  ["Violet dusk", "#171323", "#29213E", "#40345F", "#D2BAFF", "#F8F4FF"],
  ["Burgundy", "#24161B", "#3A222A", "#51313C", "#F4B1D3", "#FAF4F6"],
  ["Clay and cream", "#F0E5D6", "#D7C2A7", "#B79B79", "#8A4028", "#2D2118"],
  ["Slate blue", "#E7EDF3", "#CAD5DF", "#AEBCC9", "#174FDC", "#17232D"],
  ["Olive paper", "#E9E8D7", "#D1D0B4", "#B6B58E", "#596028", "#252719"],
  ["Black coral", "#000000", "#121212", "#252525", "#FF777C", "#FFFFFF"],
] as const;

const blend = (a: string, b: string, amount: number) => {
  const parts = (value: string) => value.slice(1).match(/../g)!.map((part) => parseInt(part, 16));
  const x = parts(a), y = parts(b);
  return "#" + x.map((value, index) => Math.round(value + (y[index] - value) * amount).toString(16).padStart(2, "0")).join("").toUpperCase();
};
export const paletteTheme = (palette: typeof starterPalettes[number]): CustomTheme => {
  const [name, bg, card, raised, blue, ink] = palette;
  return {
    name,
    colors: {
      bg, card, raised, blue, ink,
      muted: blend(ink, bg, 0.35),
      line: blend(card, ink, 0.28),
      tint: blend(card, blue, 0.2),
      red: "#C02B43",
      onBlue: readableText("#FFFFFF", blue),
    },
  };
};
export const defaultCustomThemes = starterPalettes.slice(0, 3).map(paletteTheme);

