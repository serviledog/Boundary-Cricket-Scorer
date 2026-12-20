import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultRules, Event, Match, replay } from "../src/cricket";
import { analyzeMatch } from "../src/matchAnalysis";
import { ballReportHTML } from "../src/reports";
import { sectorRuns } from "../src/wagonGeometry";
import { swipedTab } from "../src/matchNavigation";
export const match: Match = {
  id: "analysis",
  home: {
    id: "a",
    name: "<School A>",
    players: [1, 2, 3, 4, 5].map((i) => ({ id: `a${i}`, name: `A ${i}` })),
  },
  away: {
    id: "b",
    name: "School B",
    players: [1, 2, 3, 4, 5].map((i) => ({ id: `b${i}`, name: `B ${i}` })),
  },
  venue: "Oval",
  date: "2026-10-26",
  ballType: "Leather",
  toss: "a",
  decision: "bat",
  rules: { ...defaultRules, overs: 3, wicketLimit: 4, creditNoBalls: true },
};
const open: Event = {
  type: "open",
  striker: "a1",
  nonStriker: "a2",
  bowler: "b1",
};
const early: Event[] = [
  open,
  { type: "ball", kind: "wide", runs: 0 },
  { type: "ball", kind: "wide", runs: 2 },
  {
    type: "ball",
    kind: "noBall",
    runs: 4,
    boundary: true,
    shot: { x: 0, y: 1 },
  },
  { type: "ball", kind: "bye", runs: 1 },
  { type: "ball", kind: "run", runs: 3 },
];
test("analysis reconciles partnership bat runs, extras and counting balls without double-counting junior credit", () => {
  const before = JSON.stringify({ match, early }),
    a = analyzeMatch(match, early),
    p = a.innings[0].partnerships[0];
  assert.equal(p.runs, 13);
  assert.equal(p.extras, 6);
  assert.equal(
    Object.values(p.batRuns).reduce((a, b) => a + b, 0),
    7,
  );
  assert.equal(p.balls, 2);
  assert.equal(p.deliveries, 5);
  assert.equal(p.closed, false);
  assert.equal(a.state.current.batters.a1.runs, 5);
  assert.deepEqual(a.innings[0].scoringShots, { a1: 1, a2: 1 });
  assert.deepEqual(a.state, replay(match, early));
  assert.equal(JSON.stringify({ match, early }), before);
});
test("timeline distinguishes repeated extras and records source, attempt, cumulative score and incidents", () => {
  const a = analyzeMatch(match, [
    ...early,
    { type: "dismissal", kind: "Retired hurt", player: "a1" },
    { type: "batter", player: "a3" },
    { type: "ball", kind: "noBall", source: "legBye", runs: 2 },
  ]);
  const rows = a.innings[0].rows;
  assert.deepEqual(
    rows.slice(0, 3).map((r) => r.reference),
    ["0.1", "0.1", "0.1"],
  );
  assert.deepEqual(
    rows.slice(0, 3).map((r) => r.attempt),
    [1, 2, 3],
  );
  assert.deepEqual(
    rows.slice(0, 3).map((r) => r.score),
    ["1/0", "4/0", "9/0"],
  );
  assert.equal(rows[5].incident, true);
  assert.match(rows[6].detail, /leg-byes/);
  const ps = a.innings[0].partnerships;
  assert.equal(ps[0].reason, "Retired hurt");
  assert.equal(ps[1].runs, 3);
  assert.deepEqual(ps[1].players, ["a2", "a3"]);
});
test("partnerships close on wickets and innings endings; Undo restores the current pair and removes located shots", () => {
  const wicket: Event = {
    type: "ball",
    kind: "run",
    runs: 0,
    wicket: {
      kind: "Bowled",
      player: "a1",
      nextStriker: "a3",
      nextNonStriker: "a2",
    },
  };
  const a = analyzeMatch(match, [
    open,
    { type: "ball", kind: "run", runs: 4, shot: { x: 1, y: 0 } },
    wicket,
    { type: "end" },
    { type: "innings" },
    { type: "open", striker: "b1", nonStriker: "b2", bowler: "a1" },
    { type: "ball", kind: "run", runs: 1 },
  ]);
  assert.equal(a.innings[0].partnerships[0].closed, true);
  assert.equal(a.innings[0].partnerships[0].runs, 4);
  assert.equal(a.innings[1].partnerships[0].runs, 1);
  const undo = analyzeMatch(match, [open]);
  assert.equal(undo.innings[0].partnerships[0].closed, false);
  assert.deepEqual(undo.innings[0].scoringShots, {});
});
test("early overs and rule changes retain replay's counting convention in timeline and partnerships", () => {
  const es: Event[] = [
    open,
    { type: "ball", kind: "wide", runs: 0 },
    { type: "endOver" },
    { type: "bowler", player: "b2" },
    { type: "rules", rules: { ...match.rules, widesCount: true } },
    { type: "ball", kind: "wide", runs: 0 },
  ];
  const a = analyzeMatch(match, es);
  assert.equal(a.innings[0].partnerships[0].balls, 1);
  assert.equal(a.innings[0].rows.at(-1)?.reference, "1.1");
  assert.equal(a.innings[0].rows.at(-1)?.counted, true);
  assert.equal(a.state.current.runs, 2);
});
test("ball report escapes names, labels unfinished matches and includes non-counting extras with unique attempts", () => {
  const html = ballReportHTML(match, early);
  assert.ok(html.includes("&lt;School A&gt;"));
  assert.ok(!html.includes("<School A>"));
  assert.ok(html.includes("Match in progress"));
  assert.ok(html.includes("#2"));
  assert.ok(html.includes("does not count in over"));
  assert.ok(html.includes("13/0"));
});
test("wagon sectors reconcile located runs in the displayed keeper-at-top orientation", () => {
  const values = sectorRuns([
    { runs: 4, point: { x: 0, y: 1 } },
    { runs: 2, point: { x: -1, y: 0 } },
    { runs: 6, point: { x: 0, y: -1 } },
  ]);
  assert.equal(values[0], 4);
  assert.equal(values[2], 2);
  assert.equal(values[4], 6);
  assert.equal(
    values.reduce((a, b) => a + b, 0),
    12,
  );
});
test("tab swipes are bounded and leave chart/table interior and vertical gestures alone", () => {
  assert.equal(swipedTab("Scoring", -80, 5, 8, 360), "Scorecard");
  assert.equal(swipedTab("Match stars", -80, 5, 8, 360), "Match stars");
  assert.equal(swipedTab("Overs", 90, 4, 352, 360), "Scorecard");
  assert.equal(swipedTab("Overs", -80, 5, 180, 360), "Overs");
  assert.equal(swipedTab("Overs", 20, 90, 8, 360), "Overs");
});
test("a fresh match has empty review data before opening players are selected", () => {
  const a = analyzeMatch(match, []);
  assert.equal(a.innings.length, 1);
  assert.deepEqual(a.innings[0].rows, []);
  assert.deepEqual(a.innings[0].partnerships, []);
});
