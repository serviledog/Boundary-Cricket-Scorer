import { test } from "node:test";
import assert from "node:assert/strict";
import {
  themeNames,
  accentNames,
  displayColors,
} from "../src/display";
const luminance = (hex: string) => {
  const rgb = hex
    .slice(1)
    .match(/../g)!
    .map((x) => parseInt(x, 16) / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};
const contrast = (a: string, b: string) => {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
test("all background and accent combinations keep readable text contrast", () => {
  for (const theme of Object.keys(themeNames) as (keyof typeof themeNames)[])
    for (const accent of Object.keys(
      accentNames,
    ) as (keyof typeof accentNames)[]) {
      const c = displayColors({ theme, accent, zero: true });
      for (const background of [c.bg, c.card, c.tint])
        for (const foreground of [c.ink, c.muted])
          assert.ok(
            contrast(foreground, background) >= 4.5,
            `${theme}/${accent} text contrast`,
          );
      assert.ok(
        contrast(c.onBlue, c.blue) >= 4.5,
        `${theme}/${accent} button contrast`,
      );
    }
  assert.equal(displayColors({ theme: "black", zero: true }).bg, "#000000");
});

test("text scale controls use safe defaults, bounded increments and no rounding drift", async () => {
  const { textScale, stepTextScale } = await import("../src/fontScale");
  assert.equal(textScale(undefined), 1);
  assert.equal(textScale(NaN), 1);
  assert.equal(textScale(0.85), 0.85);
  assert.equal(stepTextScale(0.75, -0.05), 0.75);
  assert.equal(stepTextScale(1.25, 0.05), 1.25);
  let value = 1;
  for (let i = 0; i < 3; i++) value = stepTextScale(value, -0.05);
  assert.equal(value, 0.85);
  for (let i = 0; i < 3; i++) value = stepTextScale(value, 0.05);
  assert.equal(value, 1);
});

test("custom colours preserve selected surfaces and automatically repair unreadable button text", async () => {
  const { readableText, contrast } = await import("../src/display");
  for (const background of [
    "#000000",
    "#FFFFFF",
    "#808080",
    "#F2A6D6",
    "#135A45",
    "#E0B43C",
  ])
    for (const chosen of ["#000000", "#FFFFFF", "#808080", "#402C60"])
      assert.ok(contrast(readableText(chosen, background), background) >= 4.5);
  const c = displayColors({
    theme: "grey",
    zero: true,
    advanced: true,
    customColors: {
      bg: "#000000",
      card: "#FFFFFF",
      blue: "#FFFFFF",
      onBlue: "#FFFFFF",
      ink: "#000000",
    },
  });
  assert.equal(c.bg, "#000000");
  assert.equal(c.card, "#FFFFFF");
  assert.equal(c.ink, "#FFFFFF");
  assert.equal(c.onBlue, "#000000");
  assert.notEqual(
    displayColors({
      theme: "grey",
      zero: true,
      advanced: false,
      customColors: { bg: "#000000" },
    }).bg,
    "#000000",
  );
});

test("saved custom theme slots override the current scoring appearance safely", () => {
  const c = displayColors({
    style: "nightfall",
    theme: "black",
    accent: "teal",
    zero: true,
    customThemeSlot: 0,
    customThemes: [{
      name: "School green",
      colors: {
        bg: "#0C3B2E",
        card: "#6D9773",
        raised: "#B8C9A4",
        blue: "#FFBA00",
        ink: "#FFFFFF",
        onBlue: "#FFFFFF",
      },
    }],
  });
  assert.equal(c.bg, "#0C3B2E");
  assert.equal(c.card, "#6D9773");
  assert.equal(c.raised, "#B8C9A4");
  assert.equal(c.blue, "#FFBA00");
  assert.ok(contrast(c.ink, c.bg) >= 4.5);
  assert.ok(contrast(c.onBlue, c.blue) >= 4.5);
});

