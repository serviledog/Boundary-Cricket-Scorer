import { test } from "node:test";
import assert from "node:assert/strict";
import { publicScore } from "../src/liveScore";
import { readLiveScore } from "../src/liveReader";
import { conversationalLine } from "../src/liveCommentary";
import { styleMatch, styleOpening } from "./support/scoringStyleFixture";
import type { Event } from "../src/cricket";

const snapshot = (events: Event[]) => readLiveScore({ ...publicScore(styleMatch, events), updatedAt: 1 });
test("milestones and maiden records are replay-derived, survive the reader, and disappear after a correction", () => {
  const fifty = snapshot([styleOpening, ...Array.from({ length: 5 }, (): Event => ({ type: "ball", kind: "run", runs: 10 }))]);
  const achievements = fifty.viewer!.innings[0].rows.flatMap(r => r.achievements);
  assert.deepEqual(achievements.map(a => a.title), ["25 RUNS!", "50 RUNS!"]);
  assert.ok(achievements.every(a => a.player === "Liam Nkosi"));
  const corrected = snapshot([styleOpening, { type: "ball", kind: "run", runs: 4 }]);
  assert.deepEqual(corrected.viewer!.innings[0].rows[0].achievements, []);
  const maiden = snapshot([styleOpening, ...Array.from({ length: 6 }, (): Event => ({ type: "ball", kind: "run", runs: 0 }))]);
  assert.equal(maiden.viewer!.innings[0].rows.at(-1)!.achievements[0].title, "MAIDEN OVER!");
});
test("three credited wickets form a hat-trick; a run-out breaks that sequence", () => {
  const dismissals = (runOut: boolean): Event[] => [styleOpening, ...["a1", "a3", "a4"].map((player, n): Event => ({ type: "ball", kind: "run", runs: 0, wicket: { kind: runOut && n === 1 ? "Run out" : "Bowled", player, nextStriker: n < 2 ? `a${n + 3}` : "a5", nextNonStriker: "a2" } }))];
  const titles = (events: Event[]) => snapshot(events).viewer!.innings[0].rows.flatMap(r => r.achievements.map(a => a.title));
  assert.ok(titles(dismissals(false)).includes("HAT-TRICK!"));
  assert.ok(titles(dismissals(false)).includes("3 WICKETS!"));
  assert.ok(!titles(dismissals(true)).includes("HAT-TRICK!"));
});
test("commentary is stable, reflects chase context and does not invent fielding or boundary facts", () => {
  const row = snapshot([styleOpening, { type: "ball", kind: "run", runs: 4 }]).viewer!.innings[0].rows[0];
  assert.equal(conversationalLine(row, 10), conversationalLine(row, 10));
  assert.ok(conversationalLine(row, 10).includes("6 more needed"));
  assert.ok(!conversationalLine(row).includes("boundary"));
  assert.ok(conversationalLine(row, 4).includes("target is reached"));
});
