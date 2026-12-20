import { MatchArchive } from "./backups";
import { replay, teamsFor } from "./cricket";
import { Library } from "./rosters";
export function playerStats(
  profileId: string,
  library: Library,
  archives: MatchArchive[],
  includeLive = false,
) {
  const linked = new Set([
    ...(
      library.profiles.find((p) => p.id === profileId)?.legacyLinks ?? []
    ).map((link) => `${link.teamId}\0${link.playerId}`),
    ...library.teams.flatMap((t) =>
      t.players
        .filter((p) => p.profileId === profileId)
        .map((p) => `${t.id}\0${p.id}`),
    ),
  ]);
  const total = {
    matches: 0,
    innings: 0,
    runs: 0,
    batRuns: 0,
    credit: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    outs: 0,
    highest: 0,
    bowlingInnings: 0,
    bowlingBalls: 0,
    overUnits: 0,
    conceded: 0,
    wickets: 0,
    maidens: 0,
    bestWickets: 0,
    bestRuns: 0,
    catches: 0,
    stumpings: 0,
    runOuts: 0,
  };
  const recent: {
    id: string;
    date: string;
    opponent: string;
    runs: number;
    wickets: number;
    live: boolean;
  }[] = [];
  for (const archive of archives) {
    const events = archive.events.filter((e) => !e.undone).map((e) => e.event);
    const s = replay(archive.match, events),
      complete = s.index === 1 && s.current.ended;
    if ((!complete && !includeLive) || !events.some((e) => e.type === "open"))
      continue;
    const idsFor = (t: typeof s.match.home) =>
      new Set(
        t.players
          .filter(
            (p) =>
              p.profileId === profileId ||
              (!p.profileId && linked.has(`${t.id}\0${p.id}`)),
          )
          .map((p) => p.id),
      );
    const ownedTeams = [s.match.home, s.match.away].filter(
      (t) => idsFor(t).size,
    );
    if (!ownedTeams.length) continue;
    total.matches++;
    let matchRuns = 0,
      matchWickets = 0;
    for (const [i, inn] of s.innings.entries()) {
      const sides = teamsFor(s.match, i),
        batIds = idsFor(sides.batting),
        bowlIds = idsFor(sides.bowling);
      for (const id of new Set([...batIds, ...bowlIds])) {
        const b = batIds.has(id) ? inn.batters[id] : undefined;
        if (b || (batIds.has(id) && inn.battingOrder.includes(id))) {
          total.innings++;
          if (b) {
            total.runs += b.runs;
            matchRuns += b.runs;
            total.credit += b.creditedExtras;
            total.batRuns += b.runs - b.creditedExtras;
            total.balls += b.balls;
            total.fours += b.fours;
            total.sixes += b.sixes;
            total.outs += Number(b.out);
            total.highest = Math.max(total.highest, b.runs);
          }
        }
        const w = bowlIds.has(id) ? inn.bowlers[id] : undefined;
        if (w) {
          total.bowlingInnings++;
          total.bowlingBalls += w.balls;
          total.overUnits += w.overUnits;
          total.conceded += w.runs;
          total.wickets += w.wickets;
          matchWickets += w.wickets;
          total.maidens += w.maidens;
          if (
            w.wickets > total.bestWickets ||
            (w.wickets === total.bestWickets &&
              (total.bowlingInnings === 1 || w.runs < total.bestRuns))
          ) {
            total.bestWickets = w.wickets;
            total.bestRuns = w.runs;
          }
        }
      }
      for (const b of Object.values(inn.batters))
        if (b.dismissal?.fielder && bowlIds.has(b.dismissal.fielder)) {
          if (b.dismissal.kind === "Caught") total.catches++;
          if (b.dismissal.kind === "Stumped") total.stumpings++;
          if (b.dismissal.kind === "Run out") total.runOuts++;
        }
    }
    const team = ownedTeams[0];
    recent.push({
      id: s.match.id,
      date: s.match.date,
      opponent:
        team.id === s.match.home.id ? s.match.away.name : s.match.home.name,
      runs: matchRuns,
      wickets: matchWickets,
      live: !complete,
    });
  }
  return {
    ...total,
    average: total.outs ? (total.runs / total.outs).toFixed(2) : "-",
    strikeRate: total.balls
      ? ((100 * total.runs) / total.balls).toFixed(1)
      : "-",
    economy: total.overUnits
      ? (total.conceded / total.overUnits).toFixed(2)
      : "-",
    recent: recent.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
  };
}
