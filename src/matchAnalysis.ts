import {
  Event,
  Innings,
  Match,
  ReplayState,
  deliveryLabel,
  replay,
} from "./cricket";
export type Partnership = {
  players: string[];
  runs: number;
  batRuns: Record<string, number>;
  extras: number;
  balls: number;
  deliveries: number;
  start: number;
  end: number;
  closed: boolean;
  reason?: string;
};
export type BallRow = {
  sequence: number;
  over: number;
  reference: string;
  attempt?: number;
  label: string;
  detail: string;
  batter?: string;
  bowler?: string;
  score: string;
  counted: boolean;
  incident: boolean;
  runs: number;
  wickets: number;
  achievements?: { title: string; player: string }[];
};
export type InningsAnalysis = {
  partnerships: Partnership[];
  rows: BallRow[];
  scoringShots: Record<string, number>;
};
type Before = {
  event: Event;
  sequence: number;
  index: number;
  runs: number;
  balls: number;
  wickets: number;
  over: number;
  legal: number;
  attempt: number;
  pair: string[];
  striker?: string;
  bowler?: string;
  batterRuns: number;
  bowlerWickets: number;
  maidens: number;
};
/** Uses replay's observer: one replay, no alternate scoring rules or quadratic prefix replays. */
export function analyzeMatch(match: Match, events: Event[]) {
  const innings: InningsAnalysis[] = [];
  const get = (i: number) =>
    (innings[i] ??= { partnerships: [], rows: [], scoringShots: {} });
  let previous: Before | undefined,
    sequence = 0;
  const wicketStreaks = new Map<string, number>();
  const pair = (s: Innings) =>
    [s.striker, s.nonStriker].filter((id): id is string => !!id).sort();
  const ensure = (data: InningsAnalysis, players: string[], score: number) => {
    let current = data.partnerships.at(-1);
    if (
      current &&
      !current.closed &&
      current.players.join("|") !== players.join("|")
    ) {
      current.closed = true;
      current.reason = "Batter changed";
    }
    if (players.length !== 2) return undefined;
    if (!current || current.closed) {
      current = {
        players,
        runs: 0,
        batRuns: {},
        extras: 0,
        balls: 0,
        deliveries: 0,
        start: score,
        end: score,
        closed: false,
      };
      data.partnerships.push(current);
    }
    return current;
  };
  const consume = (b: Before, after: Innings) => {
    const data = get(b.index),
      e = b.event;
    if (e.type === "ball" && b.striker && b.bowler) {
      const total = after.runs - b.runs,
        counted = after.balls > b.balls;
      const bat =
        e.kind === "run" ||
        (e.kind === "noBall" && (!e.source || e.source === "bat"))
          ? e.runs
          : 0;
      if (bat > 0)
        data.scoringShots[b.striker] = (data.scoringShots[b.striker] ?? 0) + 1;
      const p = ensure(data, b.pair, b.runs);
      if (p) {
        p.runs += total;
        p.batRuns[b.striker] = (p.batRuns[b.striker] ?? 0) + bat;
        p.extras += total - bat;
        p.balls += after.balls - b.balls;
        p.deliveries++;
        p.end = after.runs;
        if (e.wicket || after.ended) {
          p.closed = true;
          p.reason = e.wicket?.kind ?? "Innings complete";
        }
      }
      const kind = {
        run: "Bat runs",
        wide: "Wide",
        noBall: "No-ball",
        bye: "Byes",
        legBye: "Leg-byes",
      }[e.kind];
      const achievements: { title: string; player: string }[] = [];
      const batterRuns = after.batters[b.striker]?.runs ?? 0;
      for (let milestone = (Math.floor(b.batterRuns / 25) + 1) * 25; milestone <= batterRuns; milestone += 25)
        achievements.push({ title: `${milestone} RUNS!`, player: b.striker });
      const bowler = after.bowlers[b.bowler];
      const creditedWicket = (bowler?.wickets ?? 0) > b.bowlerWickets;
      const streakKey = `${b.index}:${b.bowler}`;
      const streak = creditedWicket ? (wicketStreaks.get(streakKey) ?? 0) + 1 : 0;
      wicketStreaks.set(streakKey, streak);
      if (streak === 3) achievements.push({ title: "HAT-TRICK!", player: b.bowler });
      if (creditedWicket && [3, 5, 10].includes(bowler.wickets)) achievements.push({ title: `${bowler.wickets} WICKETS!`, player: b.bowler });
      if ((bowler?.maidens ?? 0) > b.maidens) achievements.push({ title: "MAIDEN OVER!", player: b.bowler });
      data.rows.push({
        sequence: b.sequence,
        over: b.over,
        reference: `${b.over - 1}.${b.legal + 1}`,
        attempt: b.attempt,
        label: deliveryLabel(e),
        detail: `${kind}${e.kind === "noBall" && e.source && e.source !== "bat" ? ` · ${e.source === "bye" ? "byes" : "leg-byes"}` : ""} · ${total} team run${total === 1 ? "" : "s"}${e.wicket ? ` · ${e.wicket.kind}` : ""}`,
        batter: b.striker,
        bowler: b.bowler,
        score: `${after.runs}/${after.wickets}`,
        counted,
        incident: false,
        runs: total,
        wickets: after.wickets - b.wickets,
        achievements,
      });
    } else if (
      [
        "dismissal",
        "endOver",
        "end",
        "rules",
        "replaceBatter",
        "face",
        "swap",
      ].includes(e.type)
    ) {
      const label =
        e.type === "dismissal"
          ? e.kind
          : e.type === "endOver"
            ? "Over ended early"
            : e.type === "end"
              ? "Innings ended"
              : e.type === "rules"
                ? "Match rules changed"
                : e.type === "replaceBatter"
                  ? "Batter replaced"
                  : "Facing batter changed";
      data.rows.push({
        sequence: b.sequence,
        over: b.over,
        reference: `${b.over - 1}.${b.legal}`,
        label,
        detail: "Between deliveries",
        batter: e.type === "dismissal" ? e.player : undefined,
        score: `${after.runs}/${after.wickets}`,
        counted: false,
        incident: true,
        runs: after.runs - b.runs,
        wickets: after.wickets - b.wickets,
      });
      const p = data.partnerships.at(-1);
      if (
        p &&
        !p.closed &&
        ((e.type === "dismissal" && p.players.includes(e.player)) ||
          e.type === "end" ||
          e.type === "replaceBatter")
      ) {
        p.closed = true;
        p.reason = label;
      }
    }
    if (after.ended || e.type === "innings") {
      const p = data.partnerships.at(-1);
      if (p && !p.closed) {
        p.closed = true;
        p.reason = "Innings complete";
      }
    } else if (
      ["open", "batter", "replaceBatter"].includes(e.type) ||
      (e.type === "ball" && e.wicket)
    )
      ensure(data, pair(after), after.runs);
  };
  const inspect = (state: ReplayState, e: Event) => {
    if (previous) consume(previous, state.innings[previous.index]);
    const s = state.current;
    previous = {
      event: e,
      sequence: ++sequence,
      index: state.index,
      runs: s.runs,
      balls: s.balls,
      wickets: s.wickets,
      over: s.completedOvers + 1,
      legal: s.overBalls,
      attempt: s.overDeliveries + 1,
      pair: pair(s),
      striker: s.striker ?? undefined,
      bowler: s.bowler ?? undefined,
      batterRuns: s.striker ? s.batters[s.striker]?.runs ?? 0 : 0,
      bowlerWickets: s.bowler ? s.bowlers[s.bowler]?.wickets ?? 0 : 0,
      maidens: s.bowler ? s.bowlers[s.bowler]?.maidens ?? 0 : 0,
    };
    get(state.index);
  };
  const state = replay(match, events, inspect);
  if (previous) consume(previous, state.innings[previous.index]);
  state.innings.forEach((_, index) => get(index));
  return { state, innings, events };
}
