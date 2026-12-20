import { analyzeMatch } from "./matchAnalysis";
import {
  Event,
  Match,
  ReplayState,
  bowlerOvers,
  inningsOvers,
  replay,
  teamsFor,
} from "./cricket";
const name = (s: ReplayState, id: string) =>
  [...s.match.home.players, ...s.match.away.players].find((p) => p.id === id)
    ?.name ?? id;
const rate = (s: ReplayState, i: number) => {
  const inn = s.innings[i],
    units =
      inn.completedOvers +
      inn.overBalls / (inn.overs.at(-1)?.ballsPerOver ?? s.rules.ballsPerOver);
  return units ? (inn.runs / units).toFixed(2) : "0.00";
};
export function matchSummary(match: Match, events: Event[]): string {
  const s = replay(match, events);
  const lines = [
    `${s.match.home.name} vs ${s.match.away.name}`,
    `${s.match.venue} · ${s.match.date}`,
    s.result ??
      (s.index === 0 && s.current.ended
        ? "First innings complete · Match in progress"
        : "Match in progress"),
  ];
  for (const [i, inn] of s.innings.entries()) {
    lines.push(
      "",
      `${teamsFor(s.match, i).batting.name}: ${inn.runs}/${inn.wickets} (${inningsOvers(inn)} overs)`,
    );
    const batters = Object.entries(inn.batters)
      .sort((a, b) => b[1].runs - a[1].runs)
      .slice(0, 3);
    if (batters.length)
      lines.push(
        "Batting: " +
          batters
            .map(
              ([id, b]) =>
                `${name(s, id)} ${b.runs}${!b.out ? "*" : ""} (${b.balls})`,
            )
            .join("; "),
      );
    const bowlers = Object.entries(inn.bowlers)
      .sort((a, b) => b[1].wickets - a[1].wickets || a[1].runs - b[1].runs)
      .slice(0, 2);
    if (bowlers.length)
      lines.push(
        "Bowling: " +
          bowlers
            .map(
              ([id, b]) =>
                `${name(s, id)} ${b.wickets}/${b.runs} (${bowlerOvers(b)} ov)`,
            )
            .join("; "),
      );
  }
  if (s.index === 1 && !s.current.ended)
    lines.push(
      "",
      `Target ${s.innings[0].runs + 1}; ${Math.max(0, s.innings[0].runs + 1 - s.current.runs)} runs required.`,
    );
  if (
    s.innings.some((inn) =>
      Object.values(inn.batters).some((b) => b.creditedExtras > 0),
    )
  )
    lines.push(
      "Junior extra credit included in batter figures; team total counts extras once.",
    );
  lines.push("Boundary School Cricket · Saved score at time of sharing");
  return lines.join("\n");
}
export const escapeHTML = (v: unknown) =>
  String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
function dismissal(s: ReplayState, id: string) {
  const b = s.innings
    .flatMap((inn) => Object.entries(inn.batters))
    .find(([pid]) => pid === id)?.[1];
  if (!b) return "Not out";
  if (b.retiredHurt) return b.retirement ?? "Retired hurt";
  if (!b.out) return "Not out";
  const d = b.dismissal;
  if (!d) return "Out";
  return `${d.kind}${d.fielder ? ` (${name(s, d.fielder)})` : ""}${d.bowler ? ` b ${name(s, d.bowler)}` : ""}`;
}
export function reportHTML(
  match: Match,
  events: Event[],
  summary = false,
): string {
  const analysis = analyzeMatch(match, events),
    s = analysis.state,
    e = escapeHTML;
  const content = summary
    ? `<h1>Match summary</h1><pre>${e(matchSummary(match, events))}</pre>`
    : `<h1>Match scorecard</h1><h2>${e(s.match.home.name)} vs ${e(s.match.away.name)}</h2><p>${e(s.match.venue)} · ${e(s.match.date)} · ${e(s.match.ballType)}</p><p>Toss: ${e(s.match.toss === s.match.home.id ? s.match.home.name : s.match.away.name)} chose to ${s.match.decision}.</p><p class="result">${e(s.result ?? "Match in progress")}</p>` +
      s.innings
        .map((inn, i) => {
          const batting = teamsFor(s.match, i).batting;
          const order = [
            ...inn.battingOrder,
            ...Object.keys(inn.batters),
          ].filter((id, n, a) => a.indexOf(id) === n);
          const credits = Object.values(inn.batters).reduce(
            (n, b) => n + b.creditedExtras,
            0,
          );
          return (
            `<section><h2>${e(batting.name)} · Innings ${i + 1}</h2><h3>${inn.runs}/${inn.wickets} · ${inningsOvers(inn)} overs · Run rate ${rate(s, i)}</h3><table><thead><tr><th>Batter / dismissal</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>` +
            order
              .map((id) => {
                const b = inn.batters[id];
                return `<tr><td><strong>${e(name(s, id))}</strong><small>${e(dismissal({ ...s, innings: [inn] }, id))}${b?.creditedExtras ? ` · Includes ${b.creditedExtras} junior extra credit` : ""}</small></td><td>${b?.runs ?? 0}</td><td>${b?.balls ?? 0}</td><td>${b?.fours ?? 0}</td><td>${b?.sixes ?? 0}</td><td>${b?.balls ? ((100 * b.runs) / b.balls).toFixed(1) : "-"}</td></tr>`;
              })
              .join("") +
            `</tbody></table><p>Extras ${Object.values(inn.extras).reduce((a, b) => a + b, 0)} (Wd ${inn.extras.wide}, Nb ${inn.extras.noBall}, B ${inn.extras.bye}, Lb ${inn.extras.legBye})</p><p class="result">Total ${inn.runs}/${inn.wickets} (${inningsOvers(inn)} overs)</p>${credits ? `<p class="note">${credits} extras are also credited to batters. Counted once in the team total.</p>` : ""}<p class="note">Yet to bat: ${e(
              batting.players
                .filter((p) => !order.includes(p.id))
                .map((p) => p.name)
                .join(", ") || "None",
            )}</p><h3>Bowling</h3><table><thead><tr>${["Bowler", "O", "M", "R", "W", "Econ", "Wd", "Nb"].map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>` +
            Object.entries(inn.bowlers)
              .map(
                ([id, b]) =>
                  `<tr><td>${e(name(s, id))}</td><td>${bowlerOvers(b)}</td><td>${b.maidens}</td><td>${b.runs}</td><td>${b.wickets}</td><td>${b.overUnits ? (b.runs / b.overUnits).toFixed(2) : "-"}</td><td>${b.wides}</td><td>${b.noBalls}</td></tr>`,
              )
              .join("") +
            `</tbody></table><h3>Fall of wickets</h3><p>${inn.falls.map((f) => `${f.runs}/${f.number} - ${e(name(s, f.batter))} (${f.over} ov)`).join("; ") || "No wickets"}</p><h3>Over record</h3><table><thead><tr><th>Over</th><th>Deliveries</th><th>Runs</th><th>Wkts</th><th>Total</th></tr></thead><tbody>` +
            inn.overs
              .map(
                (o) =>
                  `<tr><td>${o.number}${o.endedEarly ? " (early)" : o.complete ? "" : "*"}</td><td>${e(o.deliveries.map((d) => d.label).join(" · ")) || "No delivery"}</td><td>${o.runs}</td><td>${o.wickets}</td><td>${o.cumulativeRuns}</td></tr>`,
              )
              .join("") +
            `</tbody></table><h3>Partnerships</h3><table><thead><tr><th>Batters</th><th>Runs</th><th>Balls</th><th>Extras</th><th>Status</th></tr></thead><tbody>${analysis.innings[i].partnerships.map((p) => `<tr><td>${p.players.map((id) => `${e(name(s, id))} ${p.batRuns[id] ?? 0}`).join(" / ")}</td><td>${p.runs}</td><td>${p.balls}</td><td>${p.extras}</td><td>${e(p.closed ? (p.reason ?? "Complete") : "Current")}</td></tr>`).join("")}</tbody></table><p class="note">* Unfinished over. Figures reflect configured school rules. ${Object.values(inn.bowlers).some((b) => b.mixedOverLengths) ? "Mixed-length bowling uses decimal over equivalents." : ""}</p></section>`
          );
        })
        .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@page{size:A4;margin:16mm}body{font-family:Arial,sans-serif;font-size:11px;color:#162b40;margin:0}h1{font-size:25px;margin:0 0 12px;color:#164fc4}h2{font-size:18px;margin:20px 0 8px}h3{font-size:13px;margin:14px 0 8px}p{line-height:1.5}pre{font-family:Arial,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.6}table{width:100%;border-collapse:collapse;margin:8px 0;table-layout:auto}th,td{padding:7px 6px;border-bottom:1px solid #ced8e3;text-align:right;vertical-align:top}th{background:#e8f0ff}th:first-child,td:first-child{text-align:left}small{display:block;color:#506277;font-weight:normal;margin-top:3px}thead{display:table-header-group}tr{break-inside:avoid}.result{font-size:15px;font-weight:bold}.note,footer{color:#506277;font-size:10px}footer{margin-top:20px;border-top:1px solid #ced8e3;padding-top:8px}</style></head><body>${content}<footer>Boundary School Cricket · Offline school scoring · Saved figures at time of sharing</footer></body></html>`;
}

export function ballReportHTML(match: Match, events: Event[]): string {
  const analysis = analyzeMatch(match, events),
    e = escapeHTML;
  const player = (id?: string) =>
    [
      ...analysis.state.match.home.players,
      ...analysis.state.match.away.players,
    ].find((p) => p.id === id)?.name ?? "";
  return (
    `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:16mm}body{font:11px Arial;color:#17232d}h1{font-size:22px}h2{font-size:16px;margin-top:22px}table{width:100%;border-collapse:collapse}td,th{text-align:left;border-bottom:1px solid #ccd2d8;padding:6px;vertical-align:top}thead{display:table-header-group}tr{break-inside:avoid}footer{margin-top:16px;font-size:10px;color:#52606b}</style></head><body><h1>Ball-by-ball report</h1><p>${e(match.home.name)} vs ${e(match.away.name)} · ${e(match.date)}</p><p>${e(analysis.state.result ?? "Match in progress")}</p>` +
    analysis.innings
      .map(
        (inn, i) =>
          `<h2>${e(teamsFor(analysis.state.match, i).batting.name)} · Innings ${i + 1}</h2><table><thead><tr><th>Over / attempt</th><th>Delivery / incident</th><th>Players</th><th>Score</th></tr></thead><tbody>${inn.rows.map((row) => `<tr><td>${e(row.reference)}${row.attempt ? ` · #${row.attempt}` : ""}</td><td>${e(row.label)}<br>${e(row.detail)}${!row.incident && !row.counted ? " · does not count in over" : ""}</td><td>${e(row.incident ? player(row.batter) : `${player(row.bowler)} to ${player(row.batter)}`)}</td><td>${e(row.score)}</td></tr>`).join("")}</tbody></table>`,
      )
      .join("") +
    `<footer>Boundary Cricket Scorer · Saved score at time of sharing · Attempt numbers distinguish non-counting extras. Figures reflect configured school rules.</footer></body></html>`
  );
}
