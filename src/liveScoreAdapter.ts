import { defaultRules, type Innings } from "./cricket";
import type { WatchedScore } from "./liveReader";

/** A display-only adapter: public display keys never become local scored games. */
export function liveScoreAdapter(score: WatchedScore, index: number) {
  const i = score.innings[index];
  const active = i.batters.filter(b => b.active);
  const current = i.bowlers.find(b => b.current);
  const parts = i.overs.split(".");
  const s: Innings = {
    runs: i.runs, wickets: i.wickets, completedOvers: i.completedOvers,
    balls: i.completedOvers * score.ballsPerOver + Number(parts[1] ?? 0), overBalls: Number(parts[1] ?? 0), overDeliveries: 0,
    extras: i.extras, ended: i.ended, history: [], pendingBatter: null, needsBowler: false,
    striker: active.find(b => b.facing)?.key ?? null,
    nonStriker: active.find(b => !b.facing)?.key ?? null, bowler: current?.key ?? null,
    battingOrder: i.batters.map(b => b.key),
    batters: Object.fromEntries(i.batters.map(b => [b.key, { runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes, out: !b.active, creditedExtras: b.credit }])),
    bowlers: Object.fromEntries(i.bowlers.map(b => [b.key, { runs: b.runs, wickets: b.wickets, maidens: b.maidens, completedOvers: Number(b.overs.split(".")[0]), overBalls: Number(b.overs.split(".")[1] ?? 0), balls: Number(b.overs.split(".")[0]) * score.ballsPerOver + Number(b.overs.split(".")[1] ?? 0), wides: b.wides, noBalls: b.noBalls, overUnits: 0, unitSize: score.ballsPerOver, mixedOverLengths: false }])),
    overs: [], falls: [], shots: [],
  };
  const names = new Map([...i.batters, ...i.bowlers].map(p => [p.key, p.name]));
  return { innings: s, name: (key: string | null) => key ? names.get(key) ?? "—" : "—", rules: { ...defaultRules, overs: score.oversLimit, ballsPerOver: score.ballsPerOver } };
}
