// Offline colour catalogue, arranged by family so nearby shades are easy to compare.
const hslHex = (hue: number, saturation: number, lightness: number) => {
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs((hue / 60) % 2 - 1));
  const m = lightness - c / 2;
  const rgb = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + rgb.map(v => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
};
const family = (name: string, hue: number, saturation = 0.64) => ({
  name,
  colors: [0.95, 0.88, 0.78, 0.65, 0.53, 0.44, 0.35, 0.26, 0.17, 0.09].map(l => hslHex(hue, saturation, l)),
});
export const themeColourChoices = [
  { name: "White, grey & black", colors: ["#FFFFFF", "#F3F5F7", "#E3E5E8", "#CDD1D5", "#AFB5BC", "#919AA3", "#717A85", "#56606B", "#3C4652", "#2B313A", "#24272C", "#1D2127", "#181B20", "#14171B", "#101215", "#0D1014", "#0A0C10", "#06080B", "#030405", "#000000"] },
  family("Sand & cream", 45, 0.38),
  family("Yellow & gold", 48, 0.85),
  family("Orange", 28, 0.86),
  family("Red", 2, 0.73),
  family("Rose", 340, 0.55),
  family("Purple", 283, 0.49),
  family("Violet", 258, 0.6),
  family("Blue", 220, 0.67),
  family("Sky", 198, 0.65),
  family("Teal", 174, 0.58),
  family("Green", 140, 0.42),
  family("Forest", 157, 0.48),
  family("Olive", 82, 0.32),
  family("Earth & brown", 25, 0.36),
];
