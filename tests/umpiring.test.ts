import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LBWAnswers,
  lbwDecision,
  lbwReasons,
  lawTitles,
  signals,
  umpiringTopics,
  mccBook,
} from "../src/umpiring";
const yes: LBWAnswers = {
  allowed: true,
  appeal: true,
  noBall: false,
  batFirst: false,
  pitch: "line",
  impact: "line",
  hitting: true,
};
test("LBW requires every necessary fact, with no guessing for missing inputs", () => {
  assert.match(lbwDecision({}), /every required/);
  assert.match(lbwDecision(yes), /meet the LBW conditions/);
  for (const key of [
    "allowed",
    "appeal",
    "noBall",
    "batFirst",
    "pitch",
    "impact",
    "hitting",
  ] as const) {
    assert.doesNotMatch(
      lbwDecision({ ...yes, [key]: undefined }),
      /meet the LBW conditions/,
    );
  }
});
test("LBW rejects no-ball, bat first, outside-leg pitch/impact and projected miss", () => {
  for (const patch of [
    { noBall: true },
    { batFirst: true },
    { pitch: "leg" },
    { impact: "leg" },
    { hitting: false },
  ] as LBWAnswers[])
    assert.match(lbwDecision({ ...yes, ...patch }), /Not out/);
  assert.match(lbwDecision({ ...yes, appeal: false }), /No appeal/);
  assert.match(lbwDecision({ ...yes, allowed: false }), /disabled/);
});
test("outside-off impact needs no genuine shot, and full toss is not rejected solely for no bounce", () => {
  assert.match(lbwDecision({ ...yes, impact: "off", shot: true }), /Not out/);
  assert.match(lbwDecision({ ...yes, impact: "off" }), /every required/);
  assert.match(
    lbwDecision({ ...yes, impact: "off", shot: false }),
    /meet the LBW conditions/,
  );
  assert.match(
    lbwDecision({ ...yes, pitch: "full" }),
    /meet the LBW conditions/,
  );
});
test("guide has all 42 Law references, distinct signals, plain-language topics and a formal MCC source", () => {
  assert.equal(lawTitles.length, 42);
  assert.equal(lawTitles[35], "Leg before wicket");
  assert.equal(new Set(signals.map((s) => s.id)).size, signals.length);
  assert.ok(signals.length >= 10);
  assert.ok(
    umpiringTopics.every(
      (t) => t.body.length > 100 && t.laws.every((n) => n >= 1 && n <= 42),
    ),
  );
  assert.match(mccBook, /lords\.org/);
});

test("LBW explanations identify every decisive fact with a formal reference", () => {
  const patches: [LBWAnswers, string, string][] = [
    [{ allowed: false }, "allowed", "conditions"],
    [{ appeal: false }, "appeal", "appeal"],
    [{ noBall: true }, "noBall", "No ball"],
    [{ batFirst: true }, "batFirst", "simultaneously"],
    [{ pitch: "leg" }, "pitch", "pitched outside leg"],
    [{ impact: "leg" }, "impact", "impact was outside leg"],
    [{ impact: "off", shot: true }, "shot", "genuine attempt"],
    [{ hitting: false }, "hitting", "missed the wicket"],
  ];
  for (const [patch, field, phrase] of patches) {
    const reasons = lbwReasons({ ...yes, ...patch });
    assert.equal(reasons.length, 1);
    assert.ok(reasons[0].fields.includes(field as keyof LBWAnswers));
    assert.ok(reasons[0].explanation.includes(phrase));
    assert.ok(reasons[0].reference);
  }
});
test("LBW reason markers clear independently and never blame an irrelevant genuine-shot answer", () => {
  const answers = { ...yes, noBall: true, pitch: "leg" as const };
  assert.equal(lbwReasons(answers).length, 2);
  assert.deepEqual(
    lbwReasons({ ...answers, noBall: false }).map((r) => r.fields),
    [["pitch"]],
  );
  assert.deepEqual(lbwReasons({ ...yes, shot: true }), []);
  assert.deepEqual(lbwReasons({}), []);
  assert.deepEqual(lbwReasons({ ...yes, impact: "off", shot: false }), []);
  assert.deepEqual(
    lbwReasons({ ...yes, impact: "off", shot: true })[0].fields,
    ["impact", "shot"],
  );
});
