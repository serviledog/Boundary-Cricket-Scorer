import { test } from "node:test";
import assert from "node:assert/strict";
import { chaseFacts, additionalScoringStyles } from "../src/scoringStyles";
import { normalizeAppearance } from "../src/appearance";
import { replay, type Event } from "../src/cricket";
import { parseBackup, serializeBackup, type Backup } from "../src/backups";
import { styleMatch, styleOpening } from "./support/scoringStyleFixture";

test("chase figures respect the actual over length and never count wides as used balls", () => {
  const events: Event[] = [styleOpening];
  for (let i=0;i<23;i++) {
    if (i && i % 6 === 0) events.push({ type: "bowler", player: i % 12 === 0 ? "b1" : "b2" });
    events.push({ type: "ball", kind: "run", runs: 1 });
  }
  const s = replay(styleMatch, events).current;
  assert.deepEqual(chaseFacts(s, styleMatch.rules, 33), { needed: 10, balls: 7, requiredRate: "8.57" });
  const wide = replay(styleMatch, [...events, { type: "ball", kind: "wide", runs: 0 }]).current;
  assert.deepEqual(chaseFacts(wide, styleMatch.rules, 33), { needed: 9, balls: 7, requiredRate: "7.71" });
  const fourRules = { ...styleMatch.rules, ballsPerOver: 4 };
  const four = replay({ ...styleMatch, rules: fourRules }, [styleOpening, { type: "ball", kind: "run", runs: 1 }]).current;
  assert.deepEqual(chaseFacts(four, fourRules, 20), { needed: 19, balls: 19, requiredRate: "4.00" });
});

test("chase does not invent deliveries for capped, mixed or pending over rules, or after innings end", () => {
  const s = replay(styleMatch, [styleOpening, { type: "ball", kind: "run", runs: 1 }]).current;
  assert.equal(chaseFacts(s, styleMatch.rules), null);
  assert.equal(chaseFacts(s, { ...styleMatch.rules, maxDeliveries: 8 }, 20)!.balls, null);
  assert.equal(chaseFacts(s, styleMatch.rules, 20, { ...styleMatch.rules, ballsPerOver: 4 })!.requiredRate, null);
  assert.equal(chaseFacts({ ...s, overs: s.overs.map(o => ({ ...o, ballsPerOver: 4 })) }, styleMatch.rules, 20)!.balls, null);
  assert.equal(chaseFacts({ ...s, ended: true }, styleMatch.rules, 20)!.requiredRate, null);
  assert.equal(chaseFacts(s, styleMatch.rules, 1)!.needed, 0);
  assert.equal(chaseFacts(s, styleMatch.rules, 1)!.requiredRate, null);
});

test("all new styles retain palettes, text scales and custom slots through backup/restore parsing", () => {
  for (const style of additionalScoringStyles) {
    const p = normalizeAppearance({ style, theme: "black", accent: "teal", zero: true, scoreScale: 0.85, menuScale: 1.15, customThemeSlot: 0, customThemes: [{ name: "School", colors: { bg: "#123456", blue: "#FFEEDD" } }] });
    assert.equal(p.style, style);
    const backup: Backup = { format: "boundary-school-backup", version: 1, exportedAt: "2026-10-29T08:00:00Z", scope: "full", matches: [], library: { schools: [], profiles: [], teams: [] }, preferences: [{ key: "display", value: p }] };
    // Use the serializer's documented backup format and validate the round trip.
    const serialized = serializeBackup(backup);
    const restored = parseBackup(serialized);
    assert.deepEqual(restored.preferences.find(v => v.key === "display")!.value, p);
  }
});
