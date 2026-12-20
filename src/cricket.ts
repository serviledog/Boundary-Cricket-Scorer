export type Player = { id: string; name: string; profileId?: string };
export type Team = {
  id: string;
  name: string;
  players: Player[];
  schoolId?: string;
  ageGroup?: number;
  seasonYear?: number;
  customName?: string;
  group?: "own" | "other";
  captainId?: string;
};
export type Rules = {
  overs: number;
  ballsPerOver: number;
  wicketLimit: number;
  widePenalty: number;
  noBallPenalty: number;
  widesCount: boolean;
  noBallsCount: boolean;
  maxDeliveries?: number;
  maxBowlerOvers?: number;
  wideBallsFaced?: boolean;
  creditWides?: boolean;
  creditNoBalls?: boolean;
  creditByes?: boolean;
  creditLegByes?: boolean;
  wagonWheel?: boolean;
};
export const defaultRules: Rules = {
  overs: 20,
  ballsPerOver: 6,
  wicketLimit: 10,
  widePenalty: 1,
  noBallPenalty: 1,
  widesCount: false,
  noBallsCount: false,
  maxDeliveries: 0,
  maxBowlerOvers: 0,
  wideBallsFaced: false,
  creditWides: false,
  creditNoBalls: false,
  creditByes: false,
  creditLegByes: false,
  wagonWheel: false,
};
export type Match = {
  id: string;
  name?: string;
  home: Team;
  away: Team;
  venue: string;
  date: string;
  ballType: string;
  toss: string;
  decision: "bat" | "bowl";
  rules: Rules;
};
export type DismissalKind =
  | "Bowled"
  | "Caught"
  | "LBW"
  | "Stumped"
  | "Hit wicket"
  | "Run out"
  | "Hit the ball twice"
  | "Obstructing the field";
export const deliveryDismissals: DismissalKind[] = [
  "Bowled",
  "Caught",
  "LBW",
  "Stumped",
  "Hit wicket",
  "Run out",
  "Hit the ball twice",
  "Obstructing the field",
];
export const bowlerGetsWicket = (kind: string) =>
  ["Bowled", "Caught", "LBW", "Stumped", "Hit wicket"].includes(kind);
export const legalDismissals = (kind: Delivery["kind"]) =>
  deliveryDismissals.filter((d) =>
    kind === "noBall"
      ? ["Run out", "Hit the ball twice", "Obstructing the field"].includes(d)
      : kind === "wide"
        ? [
            "Run out",
            "Stumped",
            "Hit wicket",
            "Obstructing the field",
          ].includes(d)
        : true,
  );
export type BetweenBallKind =
  | "Timed out"
  | "Run out (non-striker before delivery)"
  | "Retired out"
  | "Retired not out"
  | "Retired hurt";
export type Shot = { x: number; y: number; hand?: "right" | "left" };
export type Delivery = {
  type: "ball";
  kind: "run" | "wide" | "noBall" | "bye" | "legBye";
  runs: number;
  source?: "bat" | "bye" | "legBye";
  shot?: Shot;
  boundary?: boolean;
  wicket?: {
    player: string;
    kind: DismissalKind;
    nextStriker: string | null;
    nextNonStriker: string | null;
    deferReplacement?: boolean;
    fielder?: string;
  };
};
export type Event =
  | Delivery
  | { type: "open"; striker: string; nonStriker: string; bowler: string }
  | { type: "bowler"; player: string }
  | { type: "batter"; player: string }
  | { type: "player"; team: string; player: Player }
  | { type: "rules"; rules: Rules }
  | { type: "replaceBatter"; slot: "striker" | "nonStriker"; player: string }
  | { type: "face"; player: string }
  | { type: "dismissal"; kind: BetweenBallKind; player: string }
  | { type: "swap" }
  | { type: "end"; reason?: EndReason }
  | { type: "endOver" }
  | { type: "innings" };
/** Why an innings was ended by hand. Missing (older matches) is treated like "allOut": the result stands. */
export type EndReason = "allOut" | "declared" | "timeUp" | "abandoned";
export const endReasons: EndReason[] = ["allOut", "declared", "timeUp", "abandoned"];
export type SavedEvent = { id: number; event: Event };
export type Batter = {
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  creditedExtras: number;
  dismissal?: { kind: string; bowler?: string; fielder?: string };
  retiredHurt?: boolean;
  retirement?: "Retired hurt" | "Retired not out";
};
export type Bowler = {
  runs: number;
  balls: number;
  wickets: number;
  completedOvers: number;
  overBalls: number;
  maidens: number;
  wides: number;
  noBalls: number;
  overUnits: number;
  unitSize: number;
  mixedOverLengths: boolean;
};
export type OverSummary = {
  number: number;
  ballsPerOver: number;
  maxDeliveries: number;
  deliveries: {
    label: string;
    bowler: string;
    batter: string;
    runs: number;
    counted: boolean;
  }[];
  runs: number;
  bowlerRuns: number;
  wickets: number;
  complete: boolean;
  endedEarly?: boolean;
  cumulativeRuns: number;
  bowlerIds: string[];
};
export type FallOfWicket = {
  number: number;
  runs: number;
  over: string;
  batter: string;
  kind: string;
};
export type Innings = {
  runs: number;
  wickets: number;
  balls: number;
  completedOvers: number;
  overBalls: number;
  overDeliveries: number;
  extras: { wide: number; noBall: number; bye: number; legBye: number };
  batters: Record<string, Batter>;
  bowlers: Record<string, Bowler>;
  striker: string | null;
  nonStriker: string | null;
  bowler: string | null;
  pendingBatter: "striker" | "nonStriker" | null;
  needsBowler: boolean;
  ended: boolean;
  endReason?: EndReason;
  history: string[];
  overs: OverSummary[];
  falls: FallOfWicket[];
  battingOrder: string[];
  shots: { batter: string; bowler: string; runs: number; point: Shot }[];
};
const fresh = (): Innings => ({
  runs: 0,
  wickets: 0,
  balls: 0,
  completedOvers: 0,
  overBalls: 0,
  overDeliveries: 0,
  extras: { wide: 0, noBall: 0, bye: 0, legBye: 0 },
  batters: {},
  bowlers: {},
  striker: null,
  nonStriker: null,
  bowler: null,
  pendingBatter: null,
  needsBowler: false,
  ended: false,
  history: [],
  overs: [],
  falls: [],
  battingOrder: [],
  shots: [],
});
const batter = (): Batter => ({
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  out: false,
  creditedExtras: 0,
});
export function teamsFor(match: Match, innings: number) {
  const first =
    match.decision === "bat"
      ? match.toss
      : match.toss === match.home.id
        ? match.away.id
        : match.home.id;
  const batting = (
    innings === 0 ? first === match.home.id : first !== match.home.id
  )
    ? match.home
    : match.away;
  return {
    batting,
    bowling: batting.id === match.home.id ? match.away : match.home,
  };
}
export const overs = (balls: number, size = 6) =>
  `${Math.floor(balls / size)}.${balls % size}`;
export const inningsOvers = (s: Innings) =>
  `${s.completedOvers}.${s.overBalls}`;
export const bowlerOvers = (b?: Bowler) => {
  if (!b) return "0.0";
  if (b.mixedOverLengths) return b.overUnits.toFixed(2);
  const whole = Math.floor(b.overUnits + 1e-8),
    part = Math.round((b.overUnits - whole) * b.unitSize);
  return `${whole}.${part}`;
};
export function deliveryLabel(e: Delivery) {
  const label = e.kind === "run"
    ? String(e.runs)
    : e.kind === "bye"
      ? `${e.runs > 1 ? e.runs : ""}B`
      : e.kind === "legBye"
        ? `${e.runs > 1 ? e.runs : ""}Lb`
        : `${e.kind === "wide" ? "Wd" : "Nb"}${e.runs ? `+${e.runs}` : ""}`;
  if (!e.wicket) return label;
  return label === "0" ? "W" : `W ${label}`;
}
export type ReplayState = {
  innings: Innings[];
  index: number;
  current: Innings;
  result: string | null;
  match: Match;
  rules: Rules;
  pendingOverRules: Rules | null;
};
export function replay(
  original: Match,
  events: Event[],
  inspect?: (state: ReplayState, event: Event) => void,
): ReplayState {
  const match: Match = {
    ...original,
    home: { ...original.home, players: [...original.home.players] },
    away: { ...original.away, players: [...original.away.players] },
  };
  let rules = { ...defaultRules, ...original.rules },
    pendingOverRules: Rules | null = null;
  const innings = [fresh()];
  let index = 0;
  for (const e of events) {
    const s = innings[index];
    inspect?.(
      {
        innings,
        index,
        current: s,
        result: null,
        match: { ...match, rules },
        rules,
        pendingOverRules,
      },
      e,
    );
    if (e.type === "player") {
      const team = e.team === match.home.id ? match.home : match.away;
      const found = team.players.findIndex((p) => p.id === e.player.id);
      if (found < 0) team.players.push(e.player);
      else team.players[found] = { ...team.players[found], ...e.player };
      continue;
    }
    if (e.type === "rules") {
      if (s.overDeliveries) {
        pendingOverRules = { ...e.rules };
        rules = {
          ...e.rules,
          ballsPerOver: rules.ballsPerOver,
          maxDeliveries: rules.maxDeliveries,
        };
      } else {
        rules = { ...e.rules };
        pendingOverRules = null;
      }
      continue;
    }
    if (e.type === "innings") {
      if (index === 0) {
        innings.push(fresh());
        index = 1;
      }
      if (pendingOverRules) {
        rules = pendingOverRules;
        pendingOverRules = null;
      }
      continue;
    }
    if (e.type === "open") {
      s.striker = e.striker;
      s.nonStriker = e.nonStriker;
      s.bowler = e.bowler;
      s.battingOrder.push(e.striker, e.nonStriker);
      continue;
    }
    if (e.type === "bowler") {
      s.bowler = e.player;
      s.needsBowler = false;
      continue;
    }
    if (e.type === "batter") {
      if (!s.battingOrder.includes(e.player)) s.battingOrder.push(e.player);
      if (s.batters[e.player]) {
        s.batters[e.player].retiredHurt = false;
        s.batters[e.player].retirement = undefined;
      }
      if (s.pendingBatter) s[s.pendingBatter] = e.player;
      s.pendingBatter = null;
      continue;
    }
    if (e.type === "replaceBatter") {
      s[e.slot] = e.player;
      if (!s.battingOrder.includes(e.player)) s.battingOrder.push(e.player);
      if (s.batters[e.player]) {
        s.batters[e.player].retiredHurt = false;
        s.batters[e.player].retirement = undefined;
      }
      continue;
    }
    if (e.type === "face") {
      if (e.player === s.nonStriker)
        [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
      continue;
    }
    if (e.type === "dismissal") {
      const b = (s.batters[e.player] ??= batter());
      if (!s.battingOrder.includes(e.player)) s.battingOrder.push(e.player);
      if (e.kind === "Retired hurt" || e.kind === "Retired not out") {
        b.retiredHurt = true;
        b.retirement = e.kind;
      }
      else {
        b.out = true;
        b.dismissal = { kind: e.kind };
        s.wickets++;
        s.falls.push({
          number: s.wickets,
          runs: s.runs,
          over: inningsOvers(s),
          batter: e.player,
          kind: e.kind,
        });
        let recordedOver = s.overs.at(-1);
        if (!recordedOver || (recordedOver.complete && !s.needsBowler)) {
          recordedOver = {
            number: s.completedOvers + 1,
            ballsPerOver: rules.ballsPerOver,
            maxDeliveries: rules.maxDeliveries ?? 0,
            deliveries: [],
            runs: 0,
            bowlerRuns: 0,
            wickets: 0,
            complete: false,
            cumulativeRuns: s.runs,
            bowlerIds: [],
          };
          s.overs.push(recordedOver);
        }
        recordedOver.wickets++;
      }
      if (e.kind !== "Timed out") {
        const slot = e.player === s.striker ? "striker" : "nonStriker";
        s[slot] = null;
        s.pendingBatter = slot;
      }
      if (s.wickets >= rules.wicketLimit) {
        s.ended = true;
        s.pendingBatter = null;
      }
      continue;
    }
    if (e.type === "swap") {
      [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
      continue;
    }
    if (e.type === "end") {
      s.ended = true;
      s.pendingBatter = null;
      if (e.reason) s.endReason = e.reason;
      continue;
    }
    if (e.type === "endOver") {
      const over = s.overs.at(-1);
      if (!over || over.complete || !over.deliveries.length) continue;
      over.complete = true;
      over.endedEarly = true;
      const lastBowler = s.bowlers[over.deliveries.at(-1)!.bowler];
      if (over.bowlerIds.length === 1) {
        lastBowler.overUnits += Math.max(
          0,
          1 -
            over.deliveries.filter((d) => d.counted).length / over.ballsPerOver,
        );
        // A maiden must be a complete over (Law 17.6); a short over ended early is not one.
        if (
          over.bowlerRuns === 0 &&
          over.deliveries.filter((d) => d.counted).length >= over.ballsPerOver
        )
          lastBowler.maidens++;
      }
      lastBowler.completedOvers++;
      lastBowler.overBalls = 0;
      s.completedOvers++;
      s.overBalls = 0;
      s.overDeliveries = 0;
      [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
      s.needsBowler = true;
      if (pendingOverRules) {
        rules = pendingOverRules;
        pendingOverRules = null;
      }
      if (s.completedOvers >= rules.overs) s.ended = true;
      continue;
    }
    if (!s.striker || !s.bowler) continue;
    const r = rules;
    const legal =
      e.kind === "wide"
        ? r.widesCount
        : e.kind === "noBall"
          ? r.noBallsCount
          : true;
    const batRuns =
      e.kind === "run" ||
      (e.kind === "noBall" && (!e.source || e.source === "bat"))
        ? e.runs
        : 0;
    const penalty =
      e.kind === "wide"
        ? r.widePenalty
        : e.kind === "noBall"
          ? r.noBallPenalty
          : 0;
    const total = e.runs + penalty;
    const byeRuns =
      e.kind === "bye" || (e.kind === "noBall" && e.source === "bye")
        ? e.runs
        : 0;
    const lbRuns =
      e.kind === "legBye" || (e.kind === "noBall" && e.source === "legBye")
        ? e.runs
        : 0;
    const credited =
      (e.kind === "wide" && r.creditWides ? total : 0) +
      (e.kind === "noBall" && r.creditNoBalls ? penalty : 0) +
      (r.creditByes ? byeRuns : 0) +
      (r.creditLegByes ? lbRuns : 0);
    const b = (s.batters[s.striker] ??= batter());
    const w = (s.bowlers[s.bowler] ??= {
      runs: 0,
      balls: 0,
      wickets: 0,
      completedOvers: 0,
      overBalls: 0,
      maidens: 0,
      wides: 0,
      noBalls: 0,
      overUnits: 0,
      unitSize: r.ballsPerOver,
      mixedOverLengths: false,
    });
    if (e.shot && batRuns > 0)
      s.shots.push({
        batter: s.striker,
        bowler: s.bowler,
        runs: batRuns,
        point: e.shot,
      });
    b.runs += batRuns + credited;
    b.creditedExtras += credited;
    if (e.kind !== "wide" || r.wideBallsFaced) b.balls++;
    if (e.boundary && batRuns === 4) b.fours++;
    if (e.boundary && batRuns === 6) b.sixes++;
    s.runs += total;
    if (e.kind === "wide") s.extras.wide += total;
    if (e.kind === "noBall") s.extras.noBall += penalty;
    s.extras.bye += byeRuns;
    s.extras.legBye += lbRuns;
    const charged =
      e.kind === "bye" ||
      e.kind === "legBye" ||
      (e.kind === "noBall" && e.source && e.source !== "bat")
        ? penalty
        : total;
    w.runs += charged;
    if (e.kind === "wide") w.wides += total;
    if (e.kind === "noBall") w.noBalls += penalty;
    let over = s.overs.at(-1);
    if (!over || over.complete) {
      over = {
        number: s.completedOvers + 1,
        ballsPerOver: r.ballsPerOver,
        maxDeliveries: r.maxDeliveries ?? 0,
        deliveries: [],
        runs: 0,
        bowlerRuns: 0,
        wickets: 0,
        complete: false,
        cumulativeRuns: s.runs - total,
        bowlerIds: [],
      };
      s.overs.push(over);
    }
    if (!over.deliveries.length) {
      over.ballsPerOver = r.ballsPerOver;
      over.maxDeliveries = r.maxDeliveries ?? 0;
    }
    if (!over.bowlerIds.includes(s.bowler)) over.bowlerIds.push(s.bowler);
    over.deliveries.push({
      label: deliveryLabel(e),
      bowler: s.bowler,
      batter: s.striker,
      runs: total,
      counted: legal,
    });
    over.runs += total;
    over.bowlerRuns += charged;
    over.cumulativeRuns = s.runs;
    if (w.unitSize !== r.ballsPerOver) w.mixedOverLengths = true;
    w.overUnits += legal ? 1 / r.ballsPerOver : 0;
    s.overDeliveries++;
    if (legal) {
      s.balls++;
      s.overBalls++;
      w.balls++;
      w.overBalls++;
    }
    if (e.runs % 2) [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
    if (e.wicket) {
      s.wickets++;
      (s.batters[e.wicket.player] ??= batter()).out = true;
      s.batters[e.wicket.player].dismissal = {
        kind: e.wicket.kind,
        ...(bowlerGetsWicket(e.wicket.kind) ? { bowler: s.bowler } : {}),
        ...(e.wicket.fielder ? { fielder: e.wicket.fielder } : {}),
      };
      s.falls.push({
        number: s.wickets,
        runs: s.runs,
        over: inningsOvers(s),
        batter: e.wicket.player,
        kind: e.wicket.kind,
      });
      over.wickets++;
      if (bowlerGetsWicket(e.wicket.kind)) w.wickets++;
      s.striker = e.wicket.nextStriker;
      s.nonStriker = e.wicket.nextNonStriker;
      if (e.wicket.deferReplacement && s.wickets < r.wicketLimit)
        s.pendingBatter = !s.striker ? "striker" : "nonStriker";
    }
    if (
      s.overBalls >= r.ballsPerOver ||
      (!!r.maxDeliveries && s.overDeliveries >= r.maxDeliveries)
    ) {
      over.complete = true;
      if (over.bowlerIds.length === 1 && over.bowlerRuns === 0) w.maidens++;
      if (over.bowlerIds.length === 1)
        w.overUnits += Math.max(
          0,
          1 - over.deliveries.filter((d) => d.counted).length / r.ballsPerOver,
        );
      if (s.falls.at(-1)?.over === inningsOvers(s) && e.wicket)
        s.falls[s.falls.length - 1].over = `${s.completedOvers + 1}.0`;
      s.completedOvers++;
      s.overBalls = 0;
      s.overDeliveries = 0;
      w.completedOvers++;
      w.overBalls = 0;
      [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
      if (s.pendingBatter)
        s.pendingBatter =
          s.pendingBatter === "striker" ? "nonStriker" : "striker";
      s.needsBowler = true;
      if (pendingOverRules) {
        rules = pendingOverRules;
        pendingOverRules = null;
      }
    }
    s.history.push(deliveryLabel(e));
    if (
      s.wickets >= r.wicketLimit ||
      s.completedOvers >= r.overs ||
      (index === 1 && s.runs > innings[0].runs)
    ) {
      s.ended = true;
      s.pendingBatter = null;
    }
  }
  const current = innings[index];
  match.rules = rules;
  const result = innings.some((inn) => inn.endReason === "abandoned")
    ? "Match abandoned · no result"
    : index === 1 && current.ended
      ? current.runs > innings[0].runs
        ? `${teamsFor(match, 1).batting.name} won by ${rules.wicketLimit - current.wickets} wickets`
        : current.endReason === "timeUp" || current.endReason === "declared"
          ? "Match drawn"
          : current.runs === innings[0].runs
            ? "Match tied"
            : `${teamsFor(match, 0).batting.name} won by ${innings[0].runs - current.runs} runs`
      : null;
  return { innings, index, current, result, match, rules, pendingOverRules };
}
export function validateRules(r: Rules) {
  for (const n of [
    r.overs,
    r.ballsPerOver,
    r.wicketLimit,
    r.widePenalty,
    r.noBallPenalty,
  ])
    if (!Number.isInteger(n) || n < 1 || n > 100)
      throw Error("Use whole numbers from 1 to 100.");
  if (
    !Number.isInteger(r.maxDeliveries ?? 0) ||
    (r.maxDeliveries &&
      (r.maxDeliveries < r.ballsPerOver || r.maxDeliveries > 100))
  )
    throw Error(
      "Maximum deliveries must be at least the balls per over, or 0 for no cap.",
    );
  if ((r.maxDeliveries ?? 0) < 0)
    throw Error("Maximum deliveries cannot be negative.");
  if (
    !Number.isInteger(r.maxBowlerOvers ?? 0) ||
    (r.maxBowlerOvers ?? 0) < 0 ||
    (r.maxBowlerOvers ?? 0) > 100
  )
    throw Error("Bowler overs must be a whole number from 0 to 100.");
}
export function validateEvent(
  original: Match,
  events: Event[],
  e: Event,
  currentState?: ReplayState,
): void {
  const state = currentState ?? replay(original, events),
    { current: s, index, match, rules } = state;
  const { batting, bowling } = teamsFor(match, index);
  const bat = (id: string | null) =>
    id !== null &&
    batting.players.some((p) => p.id === id) &&
    !s.batters[id]?.out;
  const bowl = (id: string) => bowling.players.some((p) => p.id === id);
  if (e.type === "player") {
    if (
      ![match.home.id, match.away.id].includes(e.team) ||
      !e.player.id ||
      !e.player.name.trim()
    )
      throw Error("Enter a player name.");
    return;
  }
  if (e.type === "rules") {
    validateRules(e.rules);
    if (
      !s.ended &&
      (e.rules.overs <= s.completedOvers || e.rules.wicketLimit <= s.wickets)
    )
      throw Error(
        "Limits must exceed the overs and wickets already completed.",
      );
    return;
  }
  if (e.type === "innings") {
    if (!s.ended || index !== 0) throw Error("Finish the first innings first.");
    if (s.endReason === "abandoned")
      throw Error("This match was abandoned. Start a new match instead.");
    return;
  }
  if (e.type === "end") {
    if (s.ended || !s.bowler) throw Error("No active innings to end.");
    if (e.reason !== undefined && !endReasons.includes(e.reason))
      throw Error("Choose why the innings ended.");
    return;
  }
  if (s.ended) throw Error("This innings has ended.");
  if (e.type === "open") {
    if (
      s.bowler ||
      !bat(e.striker) ||
      !bat(e.nonStriker) ||
      e.striker === e.nonStriker ||
      !bowl(e.bowler)
    )
      throw Error("Choose two different batters and a bowler.");
    return;
  }
  if (e.type === "batter") {
    if (
      !s.pendingBatter ||
      !bat(e.player) ||
      e.player === s.striker ||
      e.player === s.nonStriker
    )
      throw Error(
        "Choose an available batter who is not currently at the crease.",
      );
    return;
  }
  if (e.type === "dismissal") {
    if (!s.bowler) throw Error("Choose opening players first.");
    if (e.kind === "Timed out") {
      if (
        !s.pendingBatter ||
        !bat(e.player) ||
        [s.striker, s.nonStriker].includes(e.player)
      )
        throw Error("Select an available incoming batter.");
    } else {
      if (s.pendingBatter || ![s.striker, s.nonStriker].includes(e.player))
        throw Error("Choose an active batter.");
      if (
        e.kind === "Run out (non-striker before delivery)" &&
        e.player !== s.nonStriker
      )
        throw Error("Select the non-striker.");
    }
    return;
  }
  if (e.type === "replaceBatter") {
    if (
      s.pendingBatter ||
      !s.striker ||
      !s.nonStriker ||
      !bat(e.player) ||
      [s.striker, s.nonStriker].includes(e.player)
    )
      throw Error("Choose an available batter outside the current pair.");
    return;
  }
  if (e.type === "face") {
    if (s.pendingBatter || ![s.striker, s.nonStriker].includes(e.player))
      throw Error("Select one of the current batters.");
    return;
  }
  if (e.type === "bowler") {
    if (!s.bowler || !bowl(e.player))
      throw Error("Choose a bowler from the fielding team.");
    const limit = rules.maxBowlerOvers ?? 0;
    // overUnits counts the balls each bowler actually delivered, so a bowler who
    // finished someone else's over is not charged a whole over against the quota.
    if (limit > 0 && (s.bowlers[e.player]?.overUnits ?? 0) >= limit - 1e-6)
      throw Error("This bowler has reached the maximum number of overs.");
    return;
  }
  if (
    !s.striker ||
    !s.nonStriker ||
    !s.bowler ||
    s.needsBowler ||
    s.pendingBatter
  )
    throw Error("Choose the players or next bowler first.");
  if (e.type === "swap") return;
  if (e.type === "endOver") {
    if (!s.overDeliveries)
      throw Error("Record at least one delivery before ending the over.");
    return;
  }
  if (!Number.isInteger(e.runs) || e.runs < 0 || e.runs > 20)
    throw Error("Enter runs from 0 to 20.");
  if (e.shot) {
    const p = e.shot;
    if (
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.y) ||
      Math.hypot(p.x, p.y) > 1.000001 ||
      (p.hand !== undefined && !["right", "left"].includes(p.hand)) ||
      e.runs <= 0 ||
      !(
        e.kind === "run" ||
        (e.kind === "noBall" && (!e.source || e.source === "bat"))
      )
    )
      throw Error(
        "Shot direction must be inside the field and attached to bat runs.",
      );
  }
  if (
    e.boundary &&
    !(
      (e.kind === "run" ||
        (e.kind === "noBall" && (!e.source || e.source === "bat"))) &&
      [4, 6].includes(e.runs)
    )
  )
    throw Error("Only four or six bat runs can be a boundary.");
  if (e.wicket) {
    const w = e.wicket;
    if (w.player !== s.striker && w.player !== s.nonStriker)
      throw Error("Dismiss an active batter.");
    if (w.fielder && !bowl(w.fielder))
      throw Error("Choose a fielder from the bowling team.");
    if (!legalDismissals(e.kind).includes(w.kind))
      throw Error("This dismissal is not valid on this delivery type.");
    const chooseEnds = ["Run out", "Obstructing the field"].includes(w.kind);
    if (!chooseEnds && e.runs !== 0)
      throw Error(
        "Additional runs are supported with run-out or obstruction only; use the umpire’s awarded runs.",
      );
    if (!chooseEnds && w.player !== s.striker)
      throw Error("This dismissal applies to the striker.");
    if (s.wickets + 1 < rules.wicketLimit) {
      const survivor = w.player === s.striker ? s.nonStriker : s.striker;
      if (w.deferReplacement) {
        if (
          ![w.nextStriker, w.nextNonStriker].includes(survivor) ||
          Number(w.nextStriker === null) + Number(w.nextNonStriker === null) !==
            1 ||
          [w.nextStriker, w.nextNonStriker].includes(w.player)
        )
          throw Error(
            "Keep the surviving batter and leave a place for the next batter.",
          );
        if (!chooseEnds && w.nextStriker !== null)
          throw Error("The incoming batter faces after this dismissal.");
      } else {
        if (
          !bat(w.nextStriker) ||
          !bat(w.nextNonStriker) ||
          w.nextStriker === w.nextNonStriker ||
          [w.nextStriker, w.nextNonStriker].includes(w.player) ||
          ![w.nextStriker, w.nextNonStriker].includes(survivor)
        )
          throw Error(
            "Choose the surviving batter and an available replacement.",
          );
        const replacement =
          w.nextStriker === survivor ? w.nextNonStriker : w.nextStriker;
        if (!chooseEnds && w.nextStriker !== replacement)
          throw Error(
            "The incoming batter faces after this dismissal (before the over-end swap).",
          );
        if (replacement && s.batters[replacement]?.out)
          throw Error(
            "Choose an available batter who is not currently at the crease.",
          );
      }
    }
  }
}

/** Standard scorebook notation: "c Smith b Jones", "c & b Jones", "lbw b Jones", "run out (Smith)". */
export function formatDismissal(
  d: { kind: string; bowler?: string; fielder?: string },
  name: (id: string) => string,
): string {
  const bowler = d.bowler ? name(d.bowler) : "unknown bowler",
    fielder = d.fielder ? name(d.fielder) : "unknown fielder";
  switch (d.kind) {
    case "Caught":
      return d.fielder && d.fielder === d.bowler
        ? `c & b ${bowler}`
        : `c ${fielder} b ${bowler}`;
    case "Bowled":
      return `b ${bowler}`;
    case "LBW":
      return `lbw b ${bowler}`;
    case "Stumped":
      return `st ${fielder} b ${bowler}`;
    case "Hit wicket":
      return `hit wicket b ${bowler}`;
    case "Run out":
    case "Run out (non-striker before delivery)":
      return d.fielder ? `run out (${fielder})` : "run out";
    default:
      return d.kind.toLowerCase();
  }
}
