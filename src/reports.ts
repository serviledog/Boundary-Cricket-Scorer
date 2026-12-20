import { analyzeMatch } from "./matchAnalysis";
import {
  Event,
  Match,
  ReplayState,
  bowlerOvers,
  formatDismissal,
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
/** Balls left in the innings under the current rules (approximate if over lengths changed mid-innings). */
const ballsLeft = (s: ReplayState) =>
  Math.max(
    0,
    (s.rules.overs - s.current.completedOvers) * s.rules.ballsPerOver -
      s.current.overBalls,
  );
/** Shared content for the text update and the summary PDF. */
export function summaryData(match: Match, events: Event[]) {
  const s = replay(match, events);
  const chaseWon =
    s.index === 1 && s.current.ended && s.current.runs > s.innings[0].runs;
  const spare = ballsLeft(s);
  const status = s.result
    ? `${s.result}${chaseWon && spare > 0 ? ` (with ${spare} ball${spare === 1 ? "" : "s"} remaining)` : ""}`
    : s.index === 0 && s.current.ended
      ? "First innings complete · Match in progress"
      : "Match in progress";
  const innings = s.innings.map((inn, i) => ({
    team: teamsFor(s.match, i).batting.name,
    score: `${inn.runs}/${inn.wickets}`,
    overs: inningsOvers(inn),
    batters: Object.entries(inn.batters)
      .sort((a, b) => b[1].runs - a[1].runs)
      .slice(0, 3)
      .map(([id, b]) => `${name(s, id)} ${b.runs}${!b.out ? "*" : ""} (${b.balls})`),
    bowlers: Object.entries(inn.bowlers)
      .sort((a, b) => b[1].wickets - a[1].wickets || a[1].runs - b[1].runs)
      .slice(0, 2)
      .map(([id, b]) => `${name(s, id)} ${b.wickets}/${b.runs} (${bowlerOvers(b)} ov)`),
  }));
  let chase: string | null = null;
  if (s.index === 1 && !s.current.ended) {
    const target = s.innings[0].runs + 1,
      need = Math.max(0, target - s.current.runs);
    chase = `Target ${target}. Need ${need} run${need === 1 ? "" : "s"}`;
    if (spare > 0)
      chase += ` from ${spare} ball${spare === 1 ? "" : "s"} (required rate ${((need * s.rules.ballsPerOver) / spare).toFixed(2)})`;
    chase += ".";
  }
  const credit = s.innings.some((inn) =>
    Object.values(inn.batters).some((b) => b.creditedExtras > 0),
  );
  return {
    title: `${s.match.home.name} vs ${s.match.away.name}`,
    place: `${s.match.venue} · ${s.match.date}`,
    status,
    innings,
    chase,
    note: credit
      ? "Junior extra credit included in batter figures; team total counts extras once."
      : null,
  };
}
export function matchSummary(match: Match, events: Event[]): string {
  const d = summaryData(match, events);
  const lines = [d.title, d.place, d.status];
  for (const inn of d.innings) {
    lines.push("", `${inn.team}: ${inn.score} (${inn.overs} overs)`);
    if (inn.batters.length) lines.push("Batting: " + inn.batters.join("; "));
    if (inn.bowlers.length) lines.push("Bowling: " + inn.bowlers.join("; "));
  }
  if (d.chase) lines.push("", d.chase);
  if (d.note) lines.push(d.note);
  lines.push("Boundary School Cricket · Saved score at time of sharing");
  return lines.join("\n");
}
/** Safe file name for shared reports, e.g. "Hawks-v-Owls-2026-05-14-scorecard.pdf". */
export function reportFileName(match: Match, kind: string, extension = "pdf") {
  const part = (v: string) =>
    v.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "Team";
  return `${part(match.home.name)}-v-${part(match.away.name)}-${part(match.date)}-${kind}.${extension}`;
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
  if (!d) return "out";
  return formatDismissal(d, (id) => name(s, id));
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
    ? (() => {
        const d = summaryData(match, events);
        return `<p class="note">Match summary</p><h1>${e(d.title)}</h1><p>${e(d.place)}</p><p class="banner">${e(d.status)}</p>${d.innings
          .map(
            (inn) =>
              `<section class="box"><h2>${e(inn.team)} <span>${e(inn.score)} <small>(${e(inn.overs)} overs)</small></span></h2>${inn.batters.length ? `<p><strong>Batting</strong> ${e(inn.batters.join(" · "))}</p>` : ""}${inn.bowlers.length ? `<p><strong>Bowling</strong> ${e(inn.bowlers.join(" · "))}</p>` : ""}</section>`,
          )
          .join("")}${d.chase ? `<p class="result">${e(d.chase)}</p>` : ""}${d.note ? `<p class="note">${e(d.note)}</p>` : ""}`;
      })()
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
            `</tbody></table><p>Extras ${Object.values(inn.extras).reduce((a, b) => a + b, 0)} (Wd ${inn.extras.wide}, Nb ${inn.extras.noBall}, B ${inn.extras.bye}, Lb ${inn.extras.legBye})</p><p class="result">Total ${inn.runs}/${inn.wickets} (${inningsOvers(inn)} overs)</p>${credits ? `<p class="note">${credits} extras are also credited to batters. Counted once in the team total.</p>` : ""}<p class="note">${inn.ended ? "Did not bat" : "Yet to bat"}: ${e(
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
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@page{size:A4;margin:16mm}body{font-family:Arial,sans-serif;font-size:11px;color:#162b40;margin:0}h1{font-size:25px;margin:0 0 12px;color:#164fc4}h2{font-size:18px;margin:20px 0 8px}h3{font-size:13px;margin:14px 0 8px}p{line-height:1.5}pre{font-family:Arial,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.6}table{width:100%;border-collapse:collapse;margin:8px 0;table-layout:auto}th,td{padding:7px 6px;border-bottom:1px solid #ced8e3;text-align:right;vertical-align:top}th{background:#e8f0ff}th:first-child,td:first-child{text-align:left}small{display:block;color:#506277;font-weight:normal;margin-top:3px}thead{display:table-header-group}tr{break-inside:avoid}.result{font-size:15px;font-weight:bold}.banner{font-size:17px;font-weight:bold;background:#e8f0ff;border-left:5px solid #164fc4;padding:10px 12px}.box{border:1px solid #ced8e3;border-radius:8px;padding:4px 14px;margin:12px 0}.box h2{display:flex;justify-content:space-between}.box small{display:inline;font-size:12px}.note,footer{color:#506277;font-size:10px}footer{margin-top:20px;border-top:1px solid #ced8e3;padding-top:8px}</style></head><body>${content}<footer>Boundary School Cricket · Offline school scoring · Saved figures at time of sharing</footer></body></html>`;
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
