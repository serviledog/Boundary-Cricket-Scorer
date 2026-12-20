import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultAppearance, normalizeAppearance, appearanceAccents } from "../src/appearance";
import { displayColors, contrast } from "../src/display";
import { defaultCustomThemes } from "../src/themePalettes";
import { parseBackup, serializeBackup, type Backup } from "../src/backups";

test("quick custom accent overrides preserve saved palette surfaces and readable primary text", () => {
  const before = JSON.stringify(defaultCustomThemes);
  for (let slot = 0; slot < 3; slot++) {
    const prefs = { ...defaultAppearance, customThemes: defaultCustomThemes, customThemeSlot: slot };
    const original = displayColors(prefs);
    for (const customAccent of Object.keys(appearanceAccents) as (keyof typeof appearanceAccents)[]) {
      const changed = displayColors({ ...prefs, customAccent });
      for (const key of ["bg", "card", "raised", "tint", "ink", "muted", "line", "red"] as const) assert.equal(changed[key], original[key]);
      assert.ok(contrast(changed.onBlue, changed.blue) >= 4.5);
    }
  }
  assert.equal(JSON.stringify(defaultCustomThemes), before);
});

test("quick accent settings survive backups and invalid overrides are rejected", () => {
  const display = { ...defaultAppearance, customThemes: defaultCustomThemes, customThemeSlot: 1, customAccent: "coral" as const };
  const backup: Backup = { format: "boundary-school-backup", version: 1, exportedAt: "2026-10-29T11:00:00Z", scope: "full", library: { schools: [], profiles: [], teams: [] }, matches: [], preferences: [{ key: "display", value: display }] };
  assert.deepEqual(parseBackup(serializeBackup(backup)).preferences[0].value, display);
  backup.preferences[0].value = { ...display, customAccent: "not-a-colour" };
  assert.throws(() => parseBackup(JSON.stringify(backup)), /Invalid custom accent/);
  assert.equal(normalizeAppearance({ ...display, customAccent: "not-a-colour" as any }).customAccent, undefined);
});
