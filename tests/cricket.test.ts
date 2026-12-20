import { test } from "node:test";
import assert from "node:assert/strict";
import {
  deliveryLabel,
  Event,
  Match,
  replay,
  validateEvent,
  overs,
  formatDismissal,
} from "../src/cricket";
const match: Match = {
  id: "m",
  home: {
    id: "a",
    name: "School A",
    players: ["a1", "a2", "a3"].map((id) => ({ id, name: id })),
  },
  away: {
    id: "b",
    name: "School B",
    players: ["b1", "b2", "b3"].map((id) => ({ id, name: id })),
  },
  venue: "Oval",
  date: "2026-10-11",
  ballType: "Leather",
  toss: "a",
  decision: "bat",
  rules: {
    overs: 2,
    ballsPerOver: 6,
    wicketLimit: 2,
    widePenalty: 1,
    noBallPenalty: 1,
    widesCount: false,
    noBallsCount: false,
  },
};
const opening: Event = {
  type: "open",
  striker: "a1",
  nonStriker: "a2",
  bowler: "b1",
};
const ball = (runs = 0): Event => ({
  type: "ball",
  kind: "run",
  runs,
  boundary: runs === 4 || runs === 6,
});
test("zero-run wickets use a clean W marker while wicket runs remain visible", () => {
  const wicket = {
    player: "a1",
    kind: "Bowled" as const,
    nextStriker: "a3",
    nextNonStriker: "a2",
  };
  assert.equal(deliveryLabel({ type: "ball", kind: "run", runs: 0, wicket }), "W");
  assert.equal(deliveryLabel({ type: "ball", kind: "run", runs: 2, wicket }), "W 2");
});
test("odd bat runs rotate strike; wide penalty does not; extras and figures reconcile", () => {
  const s = replay(match, [
    opening,
    ball(3),
    { type: "ball", kind: "wide", runs: 0 },
    { type: "ball", kind: "bye", runs: 1 },
  ]).current;
  assert.equal(s.runs, 5);
  assert.equal(s.balls, 2);
  assert.equal(s.striker, "a1");
  assert.equal(s.batters.a1.runs, 3);
  assert.equal(s.batters.a2.balls, 1);
  assert.equal(s.bowlers.b1.runs, 4);
  assert.deepEqual(s.extras, { wide: 1, noBall: 0, bye: 1, legBye: 0 });
});
test("no-ball bat runs count to batter; no-ball byes excluded from bowler", () => {
  const s = replay(match, [
    opening,
    { type: "ball", kind: "noBall", runs: 4, source: "bat", boundary: true },
    { type: "ball", kind: "noBall", runs: 2, source: "legBye" },
  ]).current;
  assert.equal(s.runs, 8);
  assert.equal(s.balls, 0);
  assert.equal(s.batters.a1.balls, 2);
  assert.equal(s.batters.a1.fours, 1);
  assert.equal(s.bowlers.b1.runs, 6);
  assert.equal(s.extras.noBall, 2);
  assert.equal(s.extras.legBye, 2);
});
test("sixth ball rotates ends and requires next bowler; undo restores ends and figures", () => {
  const events = [opening, ...Array.from({ length: 5 }, () => ball()), ball(1)];
  const s = replay(match, events).current;
  assert.equal(s.striker, "a1");
  assert.equal(s.needsBowler, true);
  assert.equal(overs(s.balls), "1.0");
  assert.throws(() => validateEvent(match, events, ball()), /bowler/);
  const undone = replay(match, events.slice(0, -1)).current;
  assert.equal(undone.balls, 5);
  assert.equal(undone.runs, 0);
  assert.equal(undone.needsBowler, false);
});
test("non-striker run-out is not a bowler wicket; replacement and facing persist", () => {
  const e: Event = {
    type: "ball",
    kind: "run",
    runs: 1,
    wicket: {
      player: "a2",
      kind: "Run out",
      nextStriker: "a3",
      nextNonStriker: "a1",
    },
  };
  validateEvent(match, [opening], e);
  const s = replay(match, [opening, e]).current;
  assert.equal(s.wickets, 1);
  assert.equal(s.bowlers.b1.wickets, 0);
  assert.equal(s.batters.a2.out, true);
  assert.equal(s.striker, "a3");
  assert.equal(s.nonStriker, "a1");
  assert.equal(replay(match, [opening]).current.batters.a2, undefined);
});
test("wicket on last ball swaps incoming striker to non-striker", () => {
  const s = replay(match, [
    opening,
    ...Array.from({ length: 5 }, () => ball()),
    {
      type: "ball",
      kind: "run",
      runs: 0,
      wicket: {
        player: "a1",
        kind: "Caught",
        nextStriker: "a3",
        nextNonStriker: "a2",
      },
    },
  ]).current;
  assert.equal(s.striker, "a2");
  assert.equal(s.nonStriker, "a3");
  assert.equal(s.bowlers.b1.wickets, 1);
});
test("configurable counted extras and penalties", () => {
  const m = {
    ...match,
    rules: {
      ...match.rules,
      widesCount: true,
      noBallsCount: true,
      widePenalty: 2,
      noBallPenalty: 2,
    },
  };
  const s = replay(m, [
    opening,
    { type: "ball", kind: "wide", runs: 1 },
    { type: "ball", kind: "noBall", runs: 0 },
  ]).current;
  assert.equal(s.runs, 5);
  assert.equal(s.balls, 2);
  assert.equal(s.striker, "a2");
});
test("innings limit, chase target, tied result, and undo innings transition", () => {
  const first = [opening, ball(4), { type: "end" } as Event];
  validateEvent(match, first, { type: "innings" });
  const second = [
    ...first,
    { type: "innings" } as Event,
    { type: "open", striker: "b1", nonStriker: "b2", bowler: "a1" } as Event,
    ball(6),
  ];
  const state = replay(match, second);
  assert.equal(state.current.ended, true);
  assert.match(state.result!, /School B won/);
  assert.equal(replay(match, second.slice(0, -1)).current.ended, false);
  assert.equal(replay(match, first).index, 0);
  assert.equal(
    replay(match, [...second.slice(0, -1), ball(4), { type: "end" }]).result,
    "Match tied",
  );
  const limited = { ...match, rules: { ...match.rules, overs: 1 } };
  assert.equal(
    replay(limited, [opening, ...Array.from({ length: 6 }, () => ball())])
      .current.ended,
    true,
  );
});
test("reject invalid participants, duplicate openers, invalid extras dismissals and runs", () => {
  assert.throws(() =>
    validateEvent(match, [], {
      type: "open",
      striker: "a1",
      nonStriker: "a1",
      bowler: "b1",
    }),
  );
  assert.throws(() =>
    validateEvent(match, [opening], { type: "ball", kind: "run", runs: -1 }),
  );
  assert.throws(() =>
    validateEvent(match, [opening], {
      type: "ball",
      kind: "noBall",
      runs: 0,
      wicket: {
        player: "a1",
        kind: "Bowled",
        nextStriker: "a3",
        nextNonStriker: "a2",
      },
    }),
  );
  assert.throws(() => validateEvent(match, [opening], { type: "innings" }));
});
test("all-out stop is reversible, and batting order follows a bowl toss decision", () => {
  const m = {
    ...match,
    decision: "bowl" as const,
    rules: { ...match.rules, wicketLimit: 1 },
  };
  const opening: Event = {
    type: "open",
    striker: "b1",
    nonStriker: "b2",
    bowler: "a1",
  };
  const wicket: Event = {
    type: "ball",
    kind: "run",
    runs: 0,
    wicket: {
      player: "b1",
      kind: "Bowled",
      nextStriker: null,
      nextNonStriker: "b2",
    },
  };
  validateEvent(m, [opening], wicket);
  const state = replay(m, [opening, wicket]);
  assert.equal(state.current.ended, true);
  assert.equal(state.current.wickets, 1);
  assert.equal(state.current.bowlers.a1.wickets, 1);
  assert.throws(() => validateEvent(m, [opening, wicket], ball()), /ended/);
  assert.equal(replay(m, [opening]).current.ended, false);
});
test("running four does not count as a boundary; caught batter replacement must face", () => {
  const s = replay(match, [
    opening,
    { type: "ball", kind: "run", runs: 4, boundary: false },
  ]).current;
  assert.equal(s.batters.a1.runs, 4);
  assert.equal(s.batters.a1.fours, 0);
  assert.throws(
    () =>
      validateEvent(match, [opening], {
        type: "ball",
        kind: "run",
        runs: 0,
        wicket: {
          player: "a1",
          kind: "Caught",
          nextStriker: "a2",
          nextNonStriker: "a3",
        },
      }),
    /incoming/,
  );
});

test("junior credits preserve extras and count team total only once", () => {
  const m = {
    ...match,
    rules: {
      ...match.rules,
      creditWides: true,
      creditNoBalls: true,
      creditByes: true,
      creditLegByes: true,
      wideBallsFaced: true,
    },
  };
  const s = replay(m, [
    opening,
    { type: "ball", kind: "wide", runs: 2 },
    { type: "ball", kind: "noBall", runs: 2, source: "legBye" },
    { type: "ball", kind: "bye", runs: 2 },
  ]).current;
  assert.equal(s.runs, 8);
  assert.equal(s.batters.a1.runs, 8);
  assert.equal(s.batters.a1.creditedExtras, 8);
  assert.equal(s.batters.a1.balls, 3);
  assert.equal(s.batters.a1.fours, 0);
  assert.deepEqual(s.extras, { wide: 3, noBall: 1, bye: 2, legBye: 2 });
  assert.equal(s.bowlers.b1.runs, 4);
});
test("six counting balls with cap eight: zero, one, two and four extras", () => {
  for (const extras of [0, 1, 2, 4]) {
    const m = { ...match, rules: { ...match.rules, maxDeliveries: 8 } };
    const ev: Event[] = [
      opening,
      ...Array.from(
        { length: extras },
        () => ({ type: "ball", kind: "wide", runs: 0 }) as Event,
      ),
    ];
    const legal = Math.min(6, 8 - extras);
    ev.push(...Array.from({ length: legal }, () => ball()));
    const s = replay(m, ev).current;
    assert.equal(s.completedOvers, 1);
    assert.equal(s.needsBowler, true);
    assert.equal(s.balls, legal);
    assert.equal(s.overDeliveries, 0);
    assert.equal(s.bowlers.b1.completedOvers, 1);
    const before = replay(m, ev.slice(0, -1)).current;
    assert.equal(before.completedOvers, 0);
    assert.equal(before.needsBowler, false);
  }
});
test("rule changes preserve old credits and defer over structure until next over", () => {
  const next = {
    ...match.rules,
    ballsPerOver: 4,
    maxDeliveries: 7,
    creditWides: true,
  };
  const ev: Event[] = [
    opening,
    { type: "ball", kind: "wide", runs: 0 },
    { type: "rules", rules: next },
    { type: "ball", kind: "wide", runs: 0 },
  ];
  let state = replay(match, ev);
  assert.equal(state.rules.ballsPerOver, 6);
  assert.equal(state.pendingOverRules?.ballsPerOver, 4);
  assert.equal(state.current.batters.a1.runs, 1);
  assert.equal(state.current.extras.wide, 2);
  ev.push(...Array.from({ length: 6 }, () => ball()), {
    type: "bowler",
    player: "b2",
  });
  state = replay(match, ev);
  assert.equal(state.rules.ballsPerOver, 4);
  assert.equal(state.pendingOverRules, null);
  ev.push(...Array.from({ length: 4 }, () => ball()));
  state = replay(match, ev);
  assert.equal(state.current.ended, true);
  assert.equal(state.current.completedOvers, 2);
});
test("a confirmed wicket can persist without a replacement; last-ball replacement takes correct end", () => {
  const ev: Event[] = [
    opening,
    ...Array.from({ length: 5 }, () => ball()),
    {
      type: "ball",
      kind: "run",
      runs: 0,
      wicket: {
        player: "a1",
        kind: "Caught",
        deferReplacement: true,
        nextStriker: null,
        nextNonStriker: "a2",
        fielder: "b2",
      },
    },
  ];
  const s = replay(match, ev).current;
  assert.equal(s.wickets, 1);
  assert.equal(s.pendingBatter, "nonStriker");
  assert.equal(s.striker, "a2");
  assert.throws(() => validateEvent(match, ev, ball()), /players/);
  validateEvent(match, ev, { type: "batter", player: "a3" });
  ev.push({ type: "batter", player: "a3" });
  assert.equal(replay(match, ev).current.nonStriker, "a3");
  assert.equal(replay(match, ev).current.needsBowler, true);
  assert.throws(() =>
    validateEvent(match, ev, { type: "batter", player: "a1" }),
  );
});
test("player events rename without changing identities or other match snapshots", () => {
  const ev: Event[] = [
    opening,
    ball(4),
    { type: "player", team: "a", player: { id: "a1", name: "Renamed" } },
    { type: "player", team: "a", player: { id: "a4", name: "Home 4" } },
  ];
  const state = replay(match, ev);
  assert.equal(state.match.home.players[0].name, "Renamed");
  assert.equal(state.current.batters.a1.runs, 4);
  assert.equal(match.home.players.length, 3);
  assert.equal(match.home.players[0].name, "a1");
  assert.equal(state.match.home.players.length, 4);
});
test("run-out deferred replacement retains selected survivor end through over-end swap", () => {
  const ev: Event[] = [
    opening,
    ...Array.from({ length: 5 }, () => ball()),
    {
      type: "ball",
      kind: "run",
      runs: 1,
      wicket: {
        player: "a2",
        kind: "Run out",
        deferReplacement: true,
        nextStriker: "a1",
        nextNonStriker: null,
      },
    },
  ];
  validateEvent(match, ev.slice(0, -1), ev.at(-1)!);
  const s = replay(match, ev).current;
  assert.equal(s.striker, null);
  assert.equal(s.nonStriker, "a1");
  assert.equal(s.pendingBatter, "striker");
  assert.equal(s.bowlers.b1.wickets, 0);
});

test("switch and face events preserve figures, wickets, balls and the right to return", () => {
  const ev: Event[] = [
    opening,
    ball(4),
    { type: "replaceBatter", slot: "striker", player: "a3" },
  ];
  validateEvent(match, ev.slice(0, -1), ev.at(-1)!);
  let s = replay(match, ev).current;
  assert.equal(s.runs, 4);
  assert.equal(s.balls, 1);
  assert.equal(s.wickets, 0);
  assert.equal(s.batters.a1.out, false);
  assert.equal(s.batters.a1.runs, 4);
  ev.push(ball(2), { type: "face", player: "a2" }, ball(1), {
    type: "replaceBatter",
    slot: "striker",
    player: "a1",
  });
  s = replay(match, ev).current;
  assert.equal(s.batters.a1.runs, 4);
  assert.equal(s.batters.a3.runs, 2);
  assert.equal(s.batters.a2.runs, 1);
  assert.equal(s.striker, "a1");
  assert.equal(s.wickets, 0);
  assert.throws(() =>
    validateEvent(match, ev, {
      type: "replaceBatter",
      slot: "striker",
      player: s.nonStriker!,
    }),
  );
});
test("over records preserve capped boundaries and run totals after prospective cap changes", () => {
  const m = { ...match, rules: { ...match.rules, overs: 4, maxDeliveries: 8 } };
  const ev: Event[] = [
    opening,
    ...Array.from(
      { length: 4 },
      () => ({ type: "ball", kind: "wide", runs: 0 }) as Event,
    ),
    ...Array.from({ length: 4 }, () => ball(2)),
  ];
  const first = replay(m, ev).current.overs[0];
  assert.equal(first.complete, true);
  assert.equal(first.runs, 12);
  assert.equal(first.deliveries.length, 8);
  ev.push(
    { type: "rules", rules: { ...m.rules, maxDeliveries: 7 } },
    { type: "bowler", player: "b2" },
    ...Array.from(
      { length: 2 },
      () => ({ type: "ball", kind: "wide", runs: 0 }) as Event,
    ),
    ...Array.from({ length: 5 }, () => ball()),
  );
  const s = replay(m, ev).current;
  assert.deepEqual(s.overs[0], first);
  assert.equal(s.overs[1].maxDeliveries, 7);
  assert.equal(s.overs[1].deliveries.length, 7);
  assert.equal(s.overs[1].cumulativeRuns, 14);
  assert.equal(replay(m, ev.slice(0, -1)).current.overs[1].complete, false);
});
test("rare live-ball dismissals allow correct extras and do not credit bowler wickets", () => {
  for (const kind of ["Hit the ball twice", "Obstructing the field"] as const) {
    const e: Event = {
      type: "ball",
      kind: "noBall",
      runs: 0,
      wicket: {
        kind,
        player: "a1",
        deferReplacement: true,
        nextStriker: null,
        nextNonStriker: "a2",
      },
    };
    validateEvent(match, [opening], e);
    const s: ReturnType<typeof replay>["current"] = replay(match, [
      opening,
      e,
    ]).current;
    assert.equal(s.wickets, 1);
    assert.equal(s.bowlers.b1.wickets, 0);
    assert.equal(s.runs, 1);
    assert.equal(s.overs[0].wickets, 1);
    assert.equal(s.batters.a1.dismissal?.kind, kind);
  }
  const e: Event = {
    type: "ball",
    kind: "wide",
    runs: 1,
    wicket: {
      kind: "Obstructing the field",
      player: "a2",
      deferReplacement: true,
      nextStriker: "a1",
      nextNonStriker: null,
    },
  };
  validateEvent(match, [opening], e);
  assert.equal(replay(match, [opening, e]).current.runs, 2);
});
test("between-ball runout, timed out and retirement never create a delivery", () => {
  let ev: Event[] = [
    opening,
    {
      type: "dismissal",
      kind: "Run out (non-striker before delivery)",
      player: "a2",
    },
  ];
  validateEvent(match, [opening], ev[1]);
  let s = replay(match, ev).current;
  assert.equal(s.balls, 0);
  assert.equal(s.overDeliveries, 0);
  assert.equal(s.overs[0].deliveries.length, 0);
  assert.equal(s.overs[0].wickets, 1);
  assert.equal(s.pendingBatter, "nonStriker");
  assert.equal(s.bowlers.b1, undefined);
  validateEvent(match, ev, {
    type: "dismissal",
    kind: "Timed out",
    player: "a3",
  });
  ev.push({ type: "dismissal", kind: "Timed out", player: "a3" });
  s = replay(match, ev).current;
  assert.equal(s.wickets, 2);
  assert.equal(s.ended, true);
  assert.equal(s.falls.length, 2);
  assert.equal(s.balls, 0);
  assert.equal(s.overs[0].wickets, 2);
  ev = [
    opening,
    ball(4),
    { type: "dismissal", kind: "Retired hurt", player: "a1" },
  ];
  validateEvent(match, ev.slice(0, -1), ev.at(-1)!);
  s = replay(match, ev).current;
  assert.equal(s.wickets, 0);
  assert.equal(s.batters.a1.retiredHurt, true);
  assert.equal(s.pendingBatter, "striker");
  ev.push(
    { type: "batter", player: "a3" },
    { type: "replaceBatter", slot: "striker", player: "a1" },
  );
  s = replay(match, ev).current;
  assert.equal(s.batters.a1.runs, 4);
  assert.equal(s.batters.a1.retiredHurt, false);
  ev = [
    opening,
    ball(2),
    { type: "dismissal", kind: "Retired not out", player: "a1" },
  ];
  validateEvent(match, ev.slice(0, -1), ev.at(-1)!);
  s = replay(match, ev).current;
  assert.equal(s.wickets, 0);
  assert.equal(s.batters.a1.retirement, "Retired not out");
  assert.equal(s.pendingBatter, "striker");
});
test("bowler allocation blocks another over until the match limit is removed", () => {
  const limited: Match = {
    ...match,
    rules: { ...match.rules, maxBowlerOvers: 1 },
  };
  const events = [opening, ...Array.from({ length: 6 }, () => ball())];
  assert.throws(
    () => validateEvent(limited, events, { type: "bowler", player: "b1" }),
    /maximum number of overs/,
  );
  assert.doesNotThrow(() =>
    validateEvent(limited, events, { type: "bowler", player: "b2" }),
  );
  const unrestricted = [
    ...events,
    { type: "rules", rules: { ...limited.rules, maxBowlerOvers: 0 } } as Event,
  ];
  assert.doesNotThrow(() =>
    validateEvent(limited, unrestricted, { type: "bowler", player: "b1" }),
  );
});
test("maidens use bowler charges; split-over bowling figures preserve fractions", () => {
  let s = replay(match, [
    opening,
    ...Array.from(
      { length: 6 },
      () => ({ type: "ball", kind: "bye", runs: 2 }) as Event,
    ),
  ]).current;
  assert.equal(s.bowlers.b1.maidens, 1);
  assert.equal(s.bowlers.b1.runs, 0);
  assert.equal(s.overs[0].runs, 12);
  s = replay(match, [
    opening,
    ball(),
    ball(),
    { type: "bowler", player: "b2" },
    ...Array.from({ length: 4 }, () => ball()),
  ]).current;
  assert.equal(s.bowlers.b1.overUnits, 2 / 6);
  assert.ok(Math.abs(s.bowlers.b2.overUnits - 4 / 6) < 1e-8);
  assert.equal(s.bowlers.b2.maidens, 0);
});

test("ending an over early closes the recorded over, swaps ends and never invents deliveries", () => {
  const es: Event[] = [
    opening,
    { type: "ball", kind: "wide", runs: 0 },
    { type: "ball", kind: "run", runs: 1 },
  ];
  validateEvent(match, es, { type: "endOver" });
  const before = replay(match, es).current;
  es.push({ type: "endOver" });
  const s = replay(match, es).current;
  assert.equal(s.completedOvers, 1);
  assert.equal(s.overBalls, 0);
  assert.equal(s.balls, before.balls);
  assert.equal(s.runs, before.runs);
  assert.equal(s.batters.a1.balls, before.batters.a1.balls);
  assert.equal(s.bowlers.b1.balls, before.bowlers.b1.balls);
  assert.equal(s.bowlers.b1.overUnits, 1);
  assert.equal(s.needsBowler, true);
  assert.equal(s.striker, before.nonStriker);
  assert.equal(s.overs[0].endedEarly, true);
  assert.equal(s.overs[0].deliveries.length, 2);
  assert.throws(
    () => validateEvent(match, es, { type: "endOver" }),
    /players or next bowler/,
  );
  assert.throws(
    () => validateEvent(match, [opening], { type: "endOver" }),
    /at least one/,
  );
  const final = replay(
    { ...match, rules: { ...match.rules, overs: 1 } },
    es,
  ).current;
  assert.equal(final.ended, true);
});

test("early over ending applies pending over rules and preserves split-bowler figures", () => {
  const es: Event[] = [
    opening,
    { type: "ball", kind: "run", runs: 0 },
    { type: "bowler", player: "b2" },
    { type: "ball", kind: "run", runs: 0 },
    { type: "rules", rules: { ...match.rules, ballsPerOver: 8 } },
    { type: "endOver" },
  ];
  const s = replay(match, es);
  assert.equal(s.rules.ballsPerOver, 8);
  assert.equal(s.pendingOverRules, null);
  assert.equal(s.current.overs[0].ballsPerOver, 6);
  assert.equal(s.current.bowlers.b1.overUnits, 1 / 6);
  assert.equal(s.current.bowlers.b2.overUnits, 1 / 6);
  assert.equal(s.current.bowlers.b1.maidens + s.current.bowlers.b2.maidens, 0);
});

test("wagon-wheel points belong only to bat runs and replay never invents locations", () => {
  const es: Event[] = [
    opening,
    {
      type: "ball",
      kind: "run",
      runs: 2,
      shot: { x: 0.4, y: -0.3, hand: "left" },
    },
    { type: "ball", kind: "wide", runs: 0 },
    { type: "ball", kind: "run", runs: 4 },
  ];
  validateEvent(match, [opening], es[1]);
  const s = replay(match, es).current;
  assert.equal(s.shots.length, 1);
  assert.equal(s.shots[0].batter, "a1");
  assert.equal(s.shots[0].runs, 2);
  assert.equal(s.shots[0].point.hand, "left");
  assert.equal(s.runs, 7);
  assert.throws(
    () =>
      validateEvent(match, [opening], {
        type: "ball",
        kind: "run",
        runs: 1,
        shot: { x: 1, y: 1 },
      }),
    /direction/,
  );
  assert.throws(
    () =>
      validateEvent(match, [opening], {
        type: "ball",
        kind: "wide",
        runs: 2,
        shot: { x: 0.1, y: 0.2 },
      }),
    /direction/,
  );
  assert.throws(
    () =>
      validateEvent(match, [opening], {
        type: "ball",
        kind: "run",
        runs: 0,
        shot: { x: 0, y: 0 },
      }),
    /direction/,
  );
  validateEvent(match, [opening], {
    type: "ball",
    kind: "noBall",
    runs: 4,
    shot: { x: 0, y: -0.5 },
  });
  assert.throws(
    () =>
      validateEvent(match, [opening], {
        type: "ball",
        kind: "noBall",
        source: "bye",
        runs: 2,
        shot: { x: 0, y: -0.5 },
      }),
    /direction/,
  );
});

test("innings ended by hand: time up is a draw, abandonment is no result, no reason keeps the result", () => {
  const first = [opening, ball(4), { type: "end" } as Event, { type: "innings" } as Event];
  const chase = [...first, { type: "open", striker: "b1", nonStriker: "b2", bowler: "a1" } as Event, ball(1)];
  assert.equal(replay(match, [...chase, { type: "end", reason: "timeUp" }]).result, "Match drawn");
  assert.equal(replay(match, [...chase, { type: "end", reason: "abandoned" }]).result, "Match abandoned · no result");
  assert.match(replay(match, [...chase, { type: "end" }]).result!, /School A won by 3 runs/);
  assert.match(replay(match, [...chase, { type: "end", reason: "allOut" }]).result!, /School A won by 3 runs/);
  const abandonedFirst = [opening, ball(4), { type: "end", reason: "abandoned" } as Event];
  assert.equal(replay(match, abandonedFirst).result, "Match abandoned · no result");
  assert.throws(() => validateEvent(match, abandonedFirst, { type: "innings" }), /abandoned/);
  assert.throws(() => validateEvent(match, [opening], { type: "end", reason: "lunch" as any }), /why/);
});

test("a short over ended early is not a maiden", () => {
  const state = replay(match, [opening, ball(0), ball(0), { type: "endOver" }]);
  assert.equal(state.current.bowlers.b1.maidens, 0);
  const full = replay(match, [opening, ...Array.from({ length: 6 }, () => ball(0))]);
  assert.equal(full.current.bowlers.b1.maidens, 1);
});

test("dismissals use standard scorebook notation", () => {
  const n = (id: string) => ({ k: "Keeper", j: "Jones", s: "Smith" })[id] ?? id;
  assert.equal(formatDismissal({ kind: "Caught", bowler: "j", fielder: "s" }, n), "c Smith b Jones");
  assert.equal(formatDismissal({ kind: "Caught", bowler: "j", fielder: "j" }, n), "c & b Jones");
  assert.equal(formatDismissal({ kind: "Bowled", bowler: "j" }, n), "b Jones");
  assert.equal(formatDismissal({ kind: "LBW", bowler: "j" }, n), "lbw b Jones");
  assert.equal(formatDismissal({ kind: "Stumped", bowler: "j", fielder: "k" }, n), "st Keeper b Jones");
  assert.equal(formatDismissal({ kind: "Run out", fielder: "s" }, n), "run out (Smith)");
  assert.equal(formatDismissal({ kind: "Run out" }, n), "run out");
  assert.equal(formatDismissal({ kind: "Timed out" }, n), "timed out");
});

test("bowling quota counts balls actually bowled after a mid-over change", () => {
  const capped = { ...match, rules: { ...match.rules, maxBowlerOvers: 1 } };
  const events: Event[] = [
    opening, ball(), ball(), ball(),
    { type: "bowler", player: "b2" }, ball(), ball(), ball(),
  ];
  // b2 finished b1's over: half an over, so b2 may still bowl a full one.
  validateEvent(capped, events, { type: "bowler", player: "b2" });
  const full = [opening, ...Array.from({ length: 6 }, () => ball())];
  assert.throws(() => validateEvent(capped, full, { type: "bowler", player: "b1" }), /maximum/);
});

test("shared text update gives balls left and required rate in a chase, and balls remaining after a win", async () => {
  const { matchSummary, reportFileName } = await import("../src/reports");
  const first = [opening, ball(4), ball(1), { type: "end" } as Event, { type: "innings" } as Event];
  const chase = [...first, { type: "open", striker: "b1", nonStriker: "b2", bowler: "a1" } as Event, ball(2)];
  // Target 6, 2 scored after 1 of 12 balls: need 4 from 11.
  assert.match(matchSummary(match, chase), /Target 6\. Need 4 runs from 11 balls \(required rate 2\.18\)\./);
  assert.match(matchSummary(match, [...chase, ball(4)]), /won by \d+ wickets \(with 10 balls remaining\)/);
  assert.equal(reportFileName({ ...match, home: { ...match.home, name: "St Mary's U11" } }, "scorecard"), "St-Mary-s-U11-v-School-B-2026-10-11-scorecard.pdf");
});
