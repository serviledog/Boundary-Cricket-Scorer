import { test } from "node:test";
import assert from "node:assert/strict";
import {
  appearanceThemes,
  appearanceAccents,
  styleNames,
  normalizeAppearance,
  defaultAppearance,
} from "../src/appearance";
import { displayColors, contrast } from "../src/display";
test("all style/theme/accent choices keep text readable and surfaces independent from accents", () => {
  let count = 0;
  for (const style of Object.keys(styleNames) as (keyof typeof styleNames)[])
    for (const theme of Object.keys(
      appearanceThemes,
    ) as (keyof typeof appearanceThemes)[]) {
      const neutral = displayColors({ ...defaultAppearance, style, theme });
      for (const accent of Object.keys(
        appearanceAccents,
      ) as (keyof typeof appearanceAccents)[]) {
        const c = displayColors({ ...defaultAppearance, style, theme, accent });
        for (const key of [
          "bg",
          "card",
          "raised",
          "ink",
          "muted",
          "line",
        ] as const)
          assert.equal(c[key], neutral[key]);
        for (const bg of [c.bg, c.card, c.tint, c.raised!])
          for (const text of [c.ink, c.muted])
            assert.ok(
              contrast(text, bg) >= 4.5,
              `${style}/${theme}/${accent} ${text} on ${bg}`,
            );
        assert.ok(contrast(c.onBlue, c.blue) >= 4.5);
        assert.equal(c.red, "#AC2439");
        count++;
      }
    }
  assert.equal(
    count,
    Object.keys(styleNames).length *
      Object.keys(appearanceThemes).length *
      Object.keys(appearanceAccents).length,
  );
});
test("legacy preferences retain their stored values but migrate to predictable theme colours", () => {
  const old = {
    theme: "warm" as const,
    accent: "forest" as const,
    zero: false,
    menuScale: 0.85,
    scoreScale: 1.1,
    advanced: true,
    customColors: { bg: "#FF0000" },
  };
  const original = JSON.stringify(old),
    next = normalizeAppearance(old);
  assert.equal(JSON.stringify(old), original);
  assert.equal(next.theme, "soft");
  assert.equal(next.accent, "green");
  assert.equal(next.style, "fieldside");
  assert.equal(next.menuScale, 0.85);
  assert.equal(next.zero, false);
  assert.deepEqual(next.customColors, old.customColors);
  assert.notEqual(displayColors(next).bg, "#FF0000");
  assert.deepEqual(normalizeAppearance(next), next);
});
test("style switches preserve the chosen theme and accent", () => {
  for (const style of Object.keys(styleNames) as (keyof typeof styleNames)[]) {
    const c = normalizeAppearance({ ...defaultAppearance, style });
    assert.equal(c.theme, "black");
    assert.equal(c.accent, "teal");
    assert.equal(c.style, style);
  }
});
