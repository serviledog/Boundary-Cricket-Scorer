import type { PublicScore } from "./liveScore";
import type { SpectatorDetails } from "./spectatorProjection";
import { validSchoolCode, validScorerCode } from "./directories";

export type WatchedScore = PublicScore & { updatedAt: number; visibility?: "public" | "private" };
export class LiveAccessError extends Error {}
export type LiveListing = {
  id: string; home: string; away: string; date: string; status: string;
  runs: number; wickets: number; overs: string; batting: string;
  updatedAt: number; broadcastPaused: boolean; result: string;
  directory?: { homeAgeGroup?: number; awayAgeGroup?: number };
  visibility?: "public" | "private";
};
const text = (v: unknown) => typeof v === "string" ? v.slice(0, 600) : "";
const number = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : 0;
const list = (v: unknown): any[] => Array.isArray(v) ? v.slice(0, 6000) : [];
const object = (v: unknown): any => v && typeof v === "object" && !Array.isArray(v) ? v : {};
export const validPublicId = (v: string) => /^[a-z0-9-]{8,120}$/.test(v);

export function readLiveScore(raw: unknown): WatchedScore {
  const d = object(raw);
  if (d.version !== 1 || !d.home || !d.away || !Array.isArray(d.innings) || ![1, 2].includes(d.innings.length) || !["live", "completed"].includes(d.status) || !Number.isFinite(d.updatedAt))
    throw Error("This broadcast is unavailable or uses an unsupported format.");
  const innings = d.innings.map((v: any) => {
    const i = object(v);
    if (!Number.isFinite(i.runs) || !Number.isFinite(i.wickets) || i.runs < 0 || i.wickets < 0) throw Error("The broadcast contains an invalid score.");
    return {
      team: text(i.team), runs: i.runs, wickets: i.wickets, overs: text(i.overs),
      completedOvers: number(i.completedOvers), runRate: number(i.runRate), ended: !!i.ended,
      extras: { wide: number(i.extras?.wide), noBall: number(i.extras?.noBall), bye: number(i.extras?.bye), legBye: number(i.extras?.legBye) },
      striker: text(i.striker), nonStriker: text(i.nonStriker), bowler: text(i.bowler),
      yetToBat: list(i.yetToBat).map(text),
      batters: list(i.batters).map((b, n) => ({ key: text(b.key) || `legacy${n}`, active: typeof b.active === "boolean" ? b.active : b.facing || (b.name === i.nonStriker && b.dismissal === "Not out"), name: text(b.name), runs: number(b.runs), balls: number(b.balls), fours: number(b.fours), sixes: number(b.sixes), credit: number(b.credit), strikeRate: number(b.strikeRate), facing: !!b.facing, dismissal: text(b.dismissal) })),
      bowlers: list(i.bowlers).map((b, n) => ({ key: text(b.key) || `legacy${n}`, current: typeof b.current === "boolean" ? b.current : b.name === i.bowler, name: text(b.name), overs: text(b.overs), maidens: number(b.maidens), runs: number(b.runs), wickets: number(b.wickets), wides: number(b.wides), noBalls: number(b.noBalls), economy: number(b.economy) })),
      falls: list(i.falls).map((f) => ({ number: number(f.number), runs: number(f.runs), over: text(f.over), batter: text(f.batter), kind: text(f.kind) })),
      oversDetail: list(i.oversDetail).map((o) => ({ number: number(o.number), runs: number(o.runs), wickets: number(o.wickets), complete: !!o.complete, endedEarly: !!o.endedEarly, cumulative: number(o.cumulative), progress: Number.isFinite(o.progress) ? o.progress : number(o.number), balls: list(o.balls).map(text) })),
      shots: list(i.shots).filter((s) => Number.isFinite(s.x) && Number.isFinite(s.y)).map((s) => ({ batter: text(s.batter), batterKey: text(s.batterKey) || text(s.batter), runs: number(s.runs), x: Math.max(-1, Math.min(1, s.x)), y: Math.max(-1, Math.min(1, s.y)) })),
    };
  });
  let viewer: SpectatorDetails | undefined;
  if (d.viewer?.schema === 1) {
    viewer = {
      schema: 1,
      innings: list(d.viewer.innings).slice(0, 2).map((i) => ({
        strikerIndex: number(i.strikerIndex),
        partnership: i.partnership ? { runs: number(i.partnership.runs), balls: number(i.partnership.balls) } : null,
        rows: list(i.rows).map((r) => ({
          sequence: number(r.sequence), over: number(r.over), reference: text(r.reference), attempt: number(r.attempt), label: text(r.label), detail: text(r.detail), batter: text(r.batter), bowler: text(r.bowler), score: text(r.score), counted: !!r.counted, incident: !!r.incident, runs: number(r.runs), wickets: number(r.wickets),
          moment: ["FOUR!", "SIX!", "WICKET!", "WIDE", "NO BALL"].includes(r.moment) ? r.moment : "",
          achievements: list(r.achievements).filter((a) => /^(?:\d{2,4} RUNS!|(?:3|5|10) WICKETS!|HAT-TRICK!|MAIDEN OVER!)$/.test(a?.title)).slice(0, 8).map(a => ({ title: text(a.title), player: text(a.player) })),
          shot: r.shot && Number.isFinite(r.shot.x) && Number.isFinite(r.shot.y) ? { x: Math.max(-1, Math.min(1, r.shot.x)), y: Math.max(-1, Math.min(1, r.shot.y)), ...(r.shot.hand === "left" || r.shot.hand === "right" ? { hand: r.shot.hand } : {}) } : null,
        })),
        partnerships: list(i.partnerships).map((p) => ({ players: list(p.players).map(text), contributions: list(p.contributions).map((v) => ({ name: text(v.name), runs: number(v.runs) })), runs: number(p.runs), balls: number(p.balls), extras: number(p.extras), start: number(p.start), end: number(p.end), closed: !!p.closed, reason: text(p.reason) })),
      })),
      stars: list(d.viewer.stars).map((p) => ({ name: text(p.name), team: text(p.team), runs: number(p.runs), balls: number(p.balls), wickets: number(p.wickets), conceded: number(p.conceded), catches: number(p.catches), stumpings: number(p.stumpings), runOuts: number(p.runOuts), points: number(p.points) })),
    };
  }
  return { version: 1, home: text(d.home), away: text(d.away), venue: text(d.venue), date: text(d.date), oversLimit: number(d.oversLimit), ballsPerOver: number(d.ballsPerOver) || 6, wagonWheelEnabled: d.wagonWheelEnabled !== false, index: Math.max(0, Math.min(innings.length - 1, number(d.index))), status: d.status, result: text(d.result), initials: !!d.initials, broadcastPaused: !!d.broadcastPaused, updatedAt: d.updatedAt, innings, ...(viewer ? { viewer } : {}) };
}

export class LiveReader {
  constructor(readonly databaseURL: string, private fetcher: typeof fetch = (input, init) => fetch(input, init), private deviceToken?: () => Promise<string>) {
    if (!/^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/.test(databaseURL)) throw Error("Invalid score-service address.");
  }
  async read(path: string, signal?: AbortSignal, query = "") {
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort);
    if (signal?.aborted) controller.abort();
    const timer = setTimeout(abort, 12000);
    try {
      const response = await this.fetcher(`${this.databaseURL.replace(/\/$/, "")}/${path}.json${query}`, { signal: controller.signal });
      if (response.status === 401 || response.status === 403) throw new LiveAccessError("Private game. Link to one of the teams to view player details.");
      if (!response.ok) throw Error(`Could not receive live scores (${response.status}).`);
      return await response.json();
    } finally { clearTimeout(timer); signal?.removeEventListener("abort", abort); }
  }
  async catalog(code = "", signal?: AbortSignal): Promise<LiveListing[]> {
    code = code.trim().toLowerCase();
    const path = validSchoolCode(code) ? `schoolMatches/${code}` : validScorerCode(code) ? `scorerMatches/${code}` : !code || code === "bc-live" ? "catalog" : "";
    if (!path) throw Error("Enter BC-LIVE or a school/scorer code (SCH-… or SCR-…).");
    const legacy = await this.read(path, signal, '?orderBy="date"&limitToLast=100');
    const modern = !code || code === "bc-live" ? await this.read("openLive/catalog", signal, '?orderBy="date"&limitToLast=500') : {};
    const data = { ...object(legacy), ...object(modern) };
    return Object.entries(object(data)).filter(([id, value]) => validPublicId(id) && (value as any)?.home && (value as any)?.away).map(([id, raw]): LiveListing => {
      const d = object(raw);
      return { id, visibility: d.visibility === "private" ? "private" : "public", home: text(d.home), away: text(d.away), date: text(d.date), status: text(d.status), runs: number(d.runs), wickets: number(d.wickets), overs: text(d.overs), batting: text(d.batting), updatedAt: number(d.updatedAt), broadcastPaused: !!d.broadcastPaused, result: text(d.result), directory: d.directory ? { homeAgeGroup: number(d.directory.homeAgeGroup), awayAgeGroup: number(d.directory.awayAgeGroup) } : undefined };
    }).sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
  }
  async match(id: string, signal?: AbortSignal) {
    if (!validPublicId(id)) throw Error("Invalid match code.");
    if (id.startsWith("live-")) {
      if (await this.read(`openLive/catalog/${id}`, signal) === null) return null;
      let record;
      try { record = await this.read(`openLive/matches/${id}`, signal); }
      catch (e) {
        if (!(e instanceof LiveAccessError) || !this.deviceToken) throw e;
        record = await this.read(`openLive/matches/${id}`, signal, `?auth=${encodeURIComponent(await this.deviceToken())}`);
      }
      return record === null ? null : { ...readLiveScore(record.score), visibility: record.visibility as "private" | "public" };
    }
    const data = await this.read(`matches/${id}`, signal);
    return data === null ? null : readLiveScore(data);
  }
  async timestamp(id: string, signal?: AbortSignal) {
    if (!validPublicId(id)) throw Error("Invalid match code.");
    const value = await this.read(id.startsWith("live-") ? `openLive/catalog/${id}/updatedAt` : `matches/${id}/updatedAt`, signal);
    return value === null ? null : number(value);
  }
  async resolve(input: string, signal?: AbortSignal) {
    const value = input.trim().toLowerCase();
    const short = value.match(/(?:\/m\/|^)([a-z0-9]{10})\/?$/);
    if (short) {
      const id = await this.read(`links/${short[1]}`, signal);
      if (typeof id !== "string" || !validPublicId(id)) throw Error("This match code was not found.");
      return id;
    }
    const id = value.match(/[?&]match=([a-z0-9-]+)/)?.[1] ?? value;
    if (!validPublicId(id)) throw Error("Paste a match link or enter its ten-character code.");
    return id;
  }
}

export function broadcastState(score: WatchedScore, connected: boolean, now = Date.now()) {
  if (!connected) return "Offline · showing saved score";
  if (score.status === "completed") return "Finished";
  if (score.broadcastPaused) return "Broadcast paused";
  return now - score.updatedAt > 120000 ? "Waiting for scorer update" : "Live";
}
