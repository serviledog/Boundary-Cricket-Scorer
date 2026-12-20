import { test } from "node:test";
import assert from "node:assert/strict";
import { Event, Match, defaultRules, replay } from "../src/cricket";
import {
  allRoundScore,
  awardNeedsReview,
  battingPaceBonus,
  bowlingEconomyBonus,
  matchPerformances,
  performanceScore,
  ratingVersion,
  recognitionPreference,
  seasonPerformances,
  validRecognitionSettings,
} from "../src/recognition";
import { emptyLibrary } from "../src/rosters";
import { parseBackup, planRestore, Backup } from "../src/backups";
const match: Match = {
  id: "m",
  home: {
    id: "a",
    name: "A",
    ageGroup: 11,
    players: [
      { id: "a1", name: "Alex", profileId: "p1" },
      { id: "a2", name: "Same" },
    ],
  },
  away: {
    id: "b",
    name: "B",
    ageGroup: 11,
    players: [
      { id: "b1", name: "Same" },
      { id: "b2", name: "Robin" },
    ],
  },
  venue: "Oval",
  date: "2026-10-26",
  ballType: "Leather",
  toss: "a",
  decision: "bat",
  rules: { ...defaultRules, overs: 2 },
};
const opening: Event = {
  type: "open",
  striker: "a1",
  nonStriker: "a2",
  bowler: "b1",
};
const ball: Event = { type: "ball", kind: "run", runs: 4, boundary: true };
const complete: Event[] = [
  opening,
  ball,
  { type: "end" },
  { type: "innings" },
  { type: "open", striker: "b1", nonStriker: "b2", bowler: "a1" },
  { type: "ball", kind: "run", runs: 1 },
  { type: "end" },
];
const archive = (m = match, events = complete) => ({
  match: m,
  events: events.map((event) => ({ event, undone: false })),
});
test("recognition keeps junior extra credits out of bat points and counts only legal bowling deliveries", () => {
  const r = matchPerformances(
    {
      ...match,
      rules: { ...match.rules, creditWides: true, widesCount: true },
    },
    [opening, { type: "ball", kind: "wide", runs: 2 }, ball],
  );
  const a = r.players.find((p) => p.playerId === "a1")!,
    b = r.players.find((p) => p.playerId === "b1")!;
  assert.equal(a.runs, 4);
  assert.equal(a.points, 4);
  assert.equal(b.legalBalls, 1);
  assert.equal(r.complete, false);
});
test("caught and bowled earns both contributions; run-outs never earn bowling wickets", () => {
  const caught: Event = {
    type: "ball",
    kind: "run",
    runs: 0,
    wicket: {
      player: "a1",
      kind: "Caught",
      fielder: "b1",
      nextStriker: null,
      nextNonStriker: "a2",
      deferReplacement: true,
    },
  };
  const p = matchPerformances(match, [opening, caught]).players.find(
    (p) => p.playerId === "b1",
  )!;
  assert.equal(p.wickets, 1);
  assert.equal(p.catches, 1);
  assert.equal(p.points, 28);
  const runout = {
    ...caught,
    wicket: { ...caught.wicket!, kind: "Run out" as const },
  };
  const q = matchPerformances(match, [opening, runout]).players.find(
    (p) => p.playerId === "b1",
  )!;
  assert.equal(q.points, 10);
  assert.equal(q.wickets, 0);
});
test("unattributed fielding is reported and never assigned to an arbitrary player", () => {
  const e: Event = {
    type: "ball",
    kind: "run",
    runs: 0,
    wicket: {
      player: "a1",
      kind: "Caught",
      nextStriker: null,
      nextNonStriker: "a2",
      deferReplacement: true,
    },
  };
  const r = matchPerformances(match, [opening, e]);
  assert.equal(r.uncredited, 1);
  assert.ok(r.players.every((p) => p.catches === 0));
});
test("efficiency bonuses have minimum opportunities, caps, no penalties and zero-denominator protection", () => {
  assert.equal(battingPaceBonus(20, 11, 30, 60), 0);
  assert.equal(battingPaceBonus(30, 12, 40, 80), 5);
  assert.equal(battingPaceBonus(1, 30, 40, 80), 0);
  assert.equal(battingPaceBonus(0, 12, 0, 12), 0);
  assert.equal(bowlingEconomyBonus(0, 2, 11, 30, 6), 0);
  assert.equal(bowlingEconomyBonus(0, 2, 12, 30, 6), 5);
  assert.equal(bowlingEconomyBonus(30, 2, 12, 30, 6), 0);
  assert.equal(bowlingEconomyBonus(0, 2, 12, 0, 6), 0);
});
test("Stumps reference match: modest efficiency bonuses can favour Sambulo without copying Stumps points", () => {
  const common = { wickets: 1, catches: 0, stumpings: 0, runOuts: 0 };
  const sambulo = performanceScore({
    ...common,
    runs: 14,
    batBonus: battingPaceBonus(14, 18, 36, 87),
    bowlBonus: bowlingEconomyBonus(8, 2, 12, 53, 10 + 1 / 6),
  });
  const mika = performanceScore({
    ...common,
    runs: 16,
    batBonus: battingPaceBonus(16, 40, 36, 87),
    bowlBonus: bowlingEconomyBonus(9, 1 + 1 / 6, 7, 53, 10 + 1 / 6),
  });
  assert.equal(mika, 36);
  assert.equal(Number(sambulo.toFixed(1)), 39.6);
});
test("all-round score requires both disciplines and remains balanced", () => {
  assert.equal(allRoundScore({ runs: 100, wickets: 0 }), 0);
  assert.equal(allRoundScore({ runs: 40, wickets: 2 }), 40);
  assert.equal(allRoundScore({ runs: 80, wickets: 4 }), 80);
});
test("awards become reviewable after Undo, base rules, player details or formula change", () => {
  const r = matchPerformances(match, complete),
    award = {
      players: [r.players[0].key],
      note: "Great effort",
      fingerprint: r.fingerprint,
      version: ratingVersion,
    };
  assert.equal(awardNeedsReview(award, r), false);
  assert.equal(
    awardNeedsReview(award, matchPerformances(match, complete.slice(0, -1))),
    true,
  );
  assert.equal(
    awardNeedsReview(
      award,
      matchPerformances(
        { ...match, rules: { ...match.rules, overs: 3 } },
        complete,
      ),
    ),
    true,
  );
  assert.equal(awardNeedsReview({ ...award, version: "older" }, r), true);
});
test("season selection excludes unfinished and undone records, filters dates/age/format and deduplicates match IDs", () => {
  const a = archive(),
    b = archive({ ...match, id: "other", date: "2025-01-01" }),
    c = archive({ ...match, id: "live" }, [opening, ball]);
  const r = seasonPerformances([a, a, b, c], emptyLibrary(), {
    start: "2026-01-01",
    end: "2026-12-31",
    age: 11,
    overs: 2,
  });
  assert.equal(r.included, 1);
  assert.equal(r.players.find((p) => p.profileId === "p1")?.runs, 4);
  assert.equal(
    seasonPerformances([a], emptyLibrary(), {
      start: "2026-01-01",
      end: "2026-12-31",
      age: 12,
    }).included,
    0,
  );
  const undone = { ...a, events: [...a.events, { event: ball, undone: true }] };
  assert.equal(
    seasonPerformances([undone], emptyLibrary(), {
      start: "2026-01-01",
      end: "2026-12-31",
    }).players.find((p) => p.profileId === "p1")?.runs,
    4,
  );
});
test("player identity merges linked profiles across teams, but never equal names", () => {
  const b = {
    ...match,
    id: "m2",
    home: { ...match.home, id: "new", players: match.home.players },
  };
  const r = seasonPerformances([archive(), archive(b)], emptyLibrary(), {
    start: "2026-01-01",
    end: "2026-12-31",
  });
  assert.equal(r.players.find((p) => p.profileId === "p1")?.matches, 2);
  assert.equal(r.players.filter((p) => p.name === "Same").length, 3);
});
test("recognition preferences reject malformed awards and impossible season dates", () => {
  assert.deepEqual(
    recognitionPreference({
      m: {
        players: ["x", "x"],
        note: "",
        fingerprint: "x",
        version: ratingVersion,
      },
    }),
    {},
  );
  assert.equal(
    validRecognitionSettings({
      active: "s",
      seasons: [
        { id: "s", name: "Season", start: "2026-02-31", end: "2026-12-31" },
      ],
    }),
    false,
  );
});
test("full backups preserve awards; conflicted match IDs remap and trigger award review", () => {
  const r = matchPerformances(match, complete),
    award = {
      players: [r.players[0].key],
      note: "Well played",
      fingerprint: r.fingerprint,
      version: ratingVersion,
    };
  const incoming: Backup = {
    format: "boundary-school-backup",
    version: 1,
    scope: "full",
    exportedAt: new Date().toISOString(),
    library: emptyLibrary(),
    matches: [archive()],
    preferences: [
      { key: "recognitionAwards", value: { m: award } },
      { key: "recognitionExcluded", value: ["m"] },
    ],
  };
  const parsed = parseBackup(JSON.stringify(incoming));
  const existing = {
    ...incoming,
    matches: [archive({ ...match, venue: "Other" })],
    preferences: [],
  };
  const plan = planRestore(existing, parsed, {
    restorePreferences: true,
    replaceRosterDetails: false,
  });
  const id = plan.matches[0].match.id;
  assert.notEqual(id, "m");
  assert.deepEqual(
    plan.preferences.find((p) => p.key === "recognitionExcluded")!.value,
    [id],
  );
  assert.ok(
    (plan.preferences.find((p) => p.key === "recognitionAwards")!.value as any)[
      id
    ],
  );
  const bad = {
    ...incoming,
    preferences: [
      { key: "recognitionAwards", value: { m: { players: "broken" } } },
    ],
  };
  assert.throws(() => parseBackup(JSON.stringify(bad)));
});
