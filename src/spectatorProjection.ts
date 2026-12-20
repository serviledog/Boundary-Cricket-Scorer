import type { analyzeMatch } from "./matchAnalysis";
import { matchPerformances } from "./recognition";

/** Public display records only: never pass through source events or profile IDs. */
export function spectatorProjection(analysis: ReturnType<typeof analyzeMatch>, name: (id: string | null | undefined) => string) {
  const { state, events } = analysis;
  return {
    schema: 1,
    innings: analysis.innings.map((data, index) => ({
      partnership: data.partnerships.filter((p) => !p.closed).map((p) => ({ runs: p.runs, balls: p.balls })).at(0) ?? null,
      rows: data.rows.map((row) => {
        const event = events[row.sequence - 1];
        const ball = event?.type === "ball" ? event : null;
        return {
          sequence: row.sequence, over: row.over, reference: row.reference,
          attempt: row.attempt ?? 0, label: row.label, detail: row.detail,
          batter: row.batter ? name(row.batter) : "", bowler: row.bowler ? name(row.bowler) : "",
          score: row.score, counted: row.counted, incident: row.incident,
          runs: row.runs, wickets: row.wickets,
          achievements: (row.achievements ?? []).map(a => ({ title: a.title, player: name(a.player) })),
          // Boundary requires an explicitly recorded bat boundary, not four extras.
          moment: row.wickets ? "WICKET!" : ball?.boundary && [4, 6].includes(ball.runs) && (ball.kind === "run" || (ball.kind === "noBall" && (!ball.source || ball.source === "bat"))) ? (ball.runs === 4 ? "FOUR!" : "SIX!") : ball?.kind === "wide" ? "WIDE" : ball?.kind === "noBall" ? "NO BALL" : "",
          shot: ball?.shot ? { x: ball.shot.x, y: ball.shot.y, ...(ball.shot.hand ? { hand: ball.shot.hand } : {}) } : null,
        };
      }),
      partnerships: data.partnerships.map((p) => ({
        players: p.players.map((id) => name(id)), runs: p.runs, balls: p.balls,
        contributions: p.players.map((id) => ({ name: name(id), runs: p.batRuns[id] ?? 0 })),
        extras: p.extras, start: p.start, end: p.end, closed: p.closed,
        reason: p.reason ?? "",
      })),
      // Index into the published batters list, which follows batting order (see publicScore).
      strikerIndex: (() => {
        const inn = state.innings[index];
        const order = [...new Set([...inn.battingOrder, ...Object.keys(inn.batters), ...[inn.striker, inn.nonStriker].filter((id): id is string => !!id)])];
        return inn.striker ? order.indexOf(inn.striker) : -1;
      })(),
    })),
    stars: matchPerformances(state.match, events, state).players.map((p) => ({
      name: name(p.playerId), team: p.team, runs: p.runs, balls: p.balls,
      wickets: p.wickets, conceded: p.conceded, catches: p.catches,
      stumpings: p.stumpings, runOuts: p.runOuts, points: p.points,
    })),
  };
}
export type SpectatorDetails = ReturnType<typeof spectatorProjection>;
