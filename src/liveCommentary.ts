import type { WatchedScore } from "./liveReader";
export type CommentaryRow = NonNullable<WatchedScore["viewer"]>["innings"][number]["rows"][number];

// Deterministic phrases survive refresh and corrections; they never invent a
// shot direction, catch, fielding mistake or other detail the scorer omitted.
export function conversationalLine(row: CommentaryRow, target?: number) {
  if (row.incident) return row.detail || row.label;
  const pick = (lines: string[]) => lines[Math.abs(row.sequence) % lines.length];
  let line = row.wickets ? `A wicket falls with ${row.bowler} bowling. ${row.detail}.`
    : row.moment === "SIX!" ? pick([`${row.batter} sends it for six! That will keep the scoreboard busy.`, `Six for ${row.batter}! A little extra work for whoever fetches the ball.`])
    : row.moment === "FOUR!" ? pick([`Four for ${row.batter}! A welcome boost to the total.`, `${row.batter} finds a boundary. Four more in the book!`])
    : row.moment === "WIDE" ? `Wide from ${row.bowler}. ${row.runs} added to the total.${row.counted ? "" : " Another delivery to come."}`
    : row.moment === "NO BALL" ? `No-ball from ${row.bowler}. ${row.detail}.`
    : row.runs === 0 ? pick([`${row.bowler} keeps ${row.batter} quiet. A dot ball.`, `Nothing added. The scoreboard gets a short breather.`, `${row.batter} adds no run this time. Pressure builds one dot at a time.`])
    : row.label.startsWith("B") || row.label.startsWith("Lb") ? `${row.detail}. They all count towards the team total.`
    : row.runs === 1 ? `${row.batter} adds a single. Keep the total moving.`
    : `${row.runs} added to the team total. ${row.detail}.`;
  if (target !== undefined) {
    const total = Number(row.score.split("/")[0]);
    const needed = Math.max(0, target - total);
    line += needed === 0 ? " The target is reached!" : needed <= 10 ? ` Just ${needed} more needed.` : "";
  }
  return line;
}
export function rowMoments(row: CommentaryRow) {
  return [...(row.moment ? [{ title: row.moment, player: "" }] : []), ...(row.achievements ?? [])];
}
