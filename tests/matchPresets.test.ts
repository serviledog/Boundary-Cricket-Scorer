import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultRules } from "../src/cricket";
import { presetRules } from "../src/matchPresets";
import { teamLabels } from "../src/teamLabels";
test("basic format presets reset junior overrides, keep optional shot collection and match smaller squads", () => {
  const result = presetRules(
    {
      ...defaultRules,
      creditWides: true,
      widePenalty: 2,
      maxDeliveries: 8,
      widesCount: true,
      wagonWheel: true,
    },
    10,
    8,
  );
  assert.equal(result.overs, 10);
  assert.equal(result.ballsPerOver, 6);
  assert.equal(result.wicketLimit, 7);
  assert.equal(result.creditWides, false);
  assert.equal(result.widePenalty, 1);
  assert.equal(result.maxDeliveries, 0);
  assert.equal(result.widesCount, false);
  assert.equal(result.wagonWheel, true);
});
test("live team labels use school initials and age while the score retains the school name", () => {
  assert.deepEqual(
    teamLabels(
      {
        id: "a",
        name: "Wartburg Kirchdorf School · Under 11 · Lions",
        players: [],
        schoolId: "w",
        ageGroup: 11,
      },
      [{ id: "w", name: "Wartburg Kirchdorf School", initials: "WKS" }],
    ),
    { short: "WKS u11", full: "Wartburg Kirchdorf School" },
  );
  assert.deepEqual(teamLabels({ id: "a", name: "School A", players: [] }, []), {
    short: "SA",
    full: "School A",
  });
});
