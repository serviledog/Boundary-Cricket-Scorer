import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore standalone website module
import {
  codePath,
  directoryRoute,
  directoryMatches,
  matchAges,
} from "../firebase/public/view.mjs";
test("website accepts permanent codes and preserves legacy match links", () => {
  assert.equal(codePath(" BC-LIVE "), "/code/bc-live");
  assert.equal(codePath("SCH-ABCDEFGH"), "/school/sch-abcdefgh");
  assert.equal(codePath("abcdefgh12"), "/m/abcdefgh12");
  assert.equal(codePath("../../private"), null);
  assert.deepEqual(directoryRoute("/scorer/scr-abcdefgh"), {
    kind: "scorer",
    code: "scr-abcdefgh",
  });
  assert.equal(directoryRoute("/school/scr-abcdefgh"), null);
});
test("all directory matches sort newest first, with age and name filtering", () => {
  const items = {
    a: {
      home: "School A",
      away: "School B",
      date: "2026-01-01",
      ageGroups: { u11: true },
    },
    b: {
      home: "School C",
      away: "School A",
      date: "2026-03-01",
      ageGroups: { u12: true },
    },
    c: { home: "School A u11", away: "School D u11", date: "2026-02-01" },
  };
  assert.deepEqual(
    directoryMatches(items).map(([id]: any) => id),
    ["b", "c", "a"],
  );
  assert.deepEqual(
    directoryMatches(items, "school a", "u11").map(([id]: any) => id),
    ["c", "a"],
  );
  assert.deepEqual(matchAges({ home: "A Under 11", away: "B U12" }), [
    "u11",
    "u12",
  ]);
});
