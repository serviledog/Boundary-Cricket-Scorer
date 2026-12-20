export const list = (value) => Object.values(value ?? {}).filter(Boolean);
export const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);
export const fmt = (n) =>
  Number.isFinite(Number(n)) ? Number(n).toFixed(2) : "0.00";
export function applyUpdate(tree, path, data) {
  if (path === "/") return data;
  const result = structuredClone(tree ?? {}),
    parts = path.split("/").filter(Boolean);
  let target = result;
  for (const key of parts.slice(0, -1)) target = target[key] ??= {};
  if (data === null) delete target[parts.at(-1)];
  else target[parts.at(-1)] = data;
  return result;
}
export function table(headers, rows) {
  return (
    '<div class="tablewrap"><table><thead><tr>' +
    headers.map((h) => `<th scope="col">${escape(h)}</th>`).join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) =>
          "<tr>" + r.map((v) => `<td>${escape(v)}</td>`).join("") + "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
export function manhattan(s, limit) {
  const overs = list(s.oversDetail),
    slots = Math.min(
      1000,
      Math.max(1, num(limit), ...overs.map((o) => num(o.number))),
    ),
    w = Math.max(640, slots * 20 + 60),
    gap = (w - 64) / slots,
    max = Math.max(5, ...overs.map((o) => o.runs));
  let out = `<svg class="chart" viewBox="0 0 ${w} 300" role="img" aria-label="Runs and wickets per over"><text x="10" y="18">${max} runs</text><path d="M40 30V252H${w - 12}" fill="none" stroke="#9cabbc"/>`;
  for (let i = 1; i <= slots; i++)
    if (i === 1 || i === slots || i % Math.ceil(slots / 10) === 0)
      out += `<text x="${40 + (i - 0.5) * gap}" y="276" text-anchor="middle">${i}</text>`;
  for (const o of overs) {
    const x = 40 + (o.number - 1) * gap + gap * 0.15,
      h = (o.runs / max) * 190,
      y = 250 - h;
    out += `<rect x="${x}" y="${y}" width="${gap * 0.7}" height="${Math.max(1, h)}" fill="${o.complete ? "#326cce" : "#7a9bd4"}"><title>Over ${escape(o.number)}: ${escape(o.runs)} runs, ${escape(o.wickets)} wickets${o.endedEarly ? ", ended early" : ""}</title></rect>`;
    for (let i = 0; i < o.wickets; i++)
      out += `<circle cx="${x + gap * 0.35}" cy="${y - 8 - i * 11}" r="4" fill="#ac2439" stroke="white"/>`;
  }
  return (
    out +
    '</svg><p class="muted">Red balls mark wickets. Pale bar: unfinished over. Bar spacing uses the match’s allotted overs.</p>'
  );
}
export function comparison(innings, limit) {
  const all = innings.map((s) => list(s.oversDetail)),
    max = Math.max(10, ...innings.map((s) => s.runs)),
    xmax = Math.max(1, limit, ...all.flat().map((o) => o.number));
  let out =
    '<svg class="chart" viewBox="0 0 640 280" role="img" aria-label="Cumulative runs by completed over"><path d="M44 24V240H620" fill="none" stroke="#9cabbc"/>';
  for (let i = 0; i <= 4; i++)
    out += `<text x="36" y="${244 - i * 50}" text-anchor="end">${Math.round((max * i) / 4)}</text><text x="${44 + i * 144}" y="265">${Math.round((xmax * i) / 4)}</text>`;
  all.forEach((overs, i) => {
    const points = [
      "44,240",
      ...overs
        .filter((o) => o.complete)
        .map(
          (o) =>
            `${44 + (o.number / xmax) * 576},${240 - (o.cumulative / max) * 200}`,
        ),
    ].join(" ");
    out += `<polyline points="${points}" fill="none" stroke="${i ? "#ac2439" : "#326cce"}" stroke-width="3"/>`;
  });
  return (
    out +
    '</svg><p class="muted">Completed overs only; no projected or invented scores. Blue: first innings · Red: second innings.</p>'
  );
}
export function wagon(shots) {
  let out =
    '<svg class="chart" viewBox="0 0 400 430" role="img" aria-label="Recorded bat-run shot directions"><text x="200" y="18" text-anchor="middle">Keeper</text><circle cx="200" cy="210" r="176" fill="#197c2c"/><circle cx="200" cy="210" r="88" fill="none" stroke="#81a977"/><path d="M24 210H376M200 34V386" stroke="#81a977"/><path d="M190 210H210V270H190Z" fill="#a4bc55"/>';
  for (const s of list(shots)) {
    const x = 200 - Math.max(-1, Math.min(1, s.x)) * 176,
      y = 210 - Math.max(-1, Math.min(1, s.y)) * 176;
    out += `<path d="M200 210L${x} ${y}" stroke="${s.runs === 4 ? "#ffdf46" : s.runs === 6 ? "#ff9552" : "white"}" stroke-width="2"><title>${escape(s.batter)}: ${num(s.runs)} bat runs</title></path>`;
  }
  return (
    out +
    '</svg><p class="muted">Bowler below the striker. Only saved directions are shown; skipped shots are absent.</p>'
  );
}
export function scorecard(s) {
  let out = `<h2>${escape(s.team)} · ${num(s.runs)}/${num(s.wickets)}</h2><p>${escape(s.overs)} overs · CRR ${fmt(s.runRate)}${s.ended ? " · Innings ended" : ""}</p>`;
  out += table(
    ["Batter / dismissal", "R", "B", "4", "6", "SR", "Junior credit"],
    list(s.batters).map((b) => [
      `${b.facing ? "▶ " : ""}${b.name} — ${b.dismissal}`,
      b.runs,
      b.balls,
      b.fours,
      b.sixes,
      fmt(b.strikeRate),
      b.credit,
    ]),
  );
  out +=
    '<p class="muted">Yet to bat: ' +
    list(s.yetToBat).map(escape).join(", ") +
    "</p>";
  const e = s.extras ?? {};
  out += `<p><strong>Extras ${Object.values(e).reduce((a, b) => a + Number(b), 0)}</strong> · Wd ${e.wide ?? 0} · Nb ${e.noBall ?? 0} · B ${e.bye ?? 0} · Lb ${e.legBye ?? 0}</p><p class="muted">Junior credits are already included in batter figures and must not be added to the team total again.</p><h3>Bowling</h3>`;
  out += table(
    ["Bowler", "O", "M", "R", "W", "Wd", "Nb", "Econ"],
    list(s.bowlers).map((b) => [
      b.name,
      b.overs,
      b.maidens,
      b.runs,
      b.wickets,
      b.wides,
      b.noBalls,
      fmt(b.economy),
    ]),
  );
  out +=
    "<h3>Fall of wickets</h3>" +
    table(
      ["Wicket", "Score", "Over", "Batter", "Dismissal"],
      list(s.falls).map((f) => [f.number, f.runs, f.over, f.batter, f.kind]),
    );
  return out;
}

export function codePath(value) {
  const code = String(value ?? "")
    .trim()
    .toLowerCase();
  if (code === "bc-live") return "/code/bc-live";
  if (/^sch-[a-z2-9]{8}$/.test(code)) return `/school/${code}`;
  if (/^scr-[a-z2-9]{8}$/.test(code)) return `/scorer/${code}`;
  if (/^[a-z0-9]{10}$/.test(code)) return `/m/${code}`;
  return null;
}
export function matchAges(match) {
  const explicit = Object.keys(match.ageGroups ?? {}).filter((k) =>
    /^u(?:[89]|1[0-8])$/.test(k),
  );
  if (explicit.length) return explicit;
  const found = `${match.home ?? ""} ${match.away ?? ""}`.matchAll(
    /(?:under\s*|\bu)(\d{1,2})\b/gi,
  );
  return [
    ...new Set(
      [...found]
        .map((m) => Number(m[1]))
        .filter((n) => n >= 8 && n <= 18)
        .map((n) => `u${n}`),
    ),
  ];
}
export function directoryMatches(value, search = "", age = "") {
  return Object.entries(value ?? {})
    .filter(
      ([, m]) =>
        m &&
        `${m.home} ${m.away}`.toLowerCase().includes(search.toLowerCase()) &&
        (!age || matchAges(m).includes(age)),
    )
    .sort(
      ([a, x], [b, y]) =>
        String(y.date ?? "").localeCompare(String(x.date ?? "")) ||
        b.localeCompare(a),
    );
}
export function directoryRoute(path) {
  const match = String(path)
    .toLowerCase()
    .match(/^\/(school|scorer|code)\/([^/]+)\/?$/);
  if (!match) return null;
  return codePath(match[2]) === `/${match[1]}/${match[2]}`
    ? { kind: match[1], code: match[2] }
    : null;
}
