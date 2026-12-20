export const chartTopScale = (value: number) => {
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return Math.max(4, Math.ceil(value / unit) * unit);
};
export function manhattanLayout(
  width: number,
  allottedOvers: number,
  recordedOvers = 0,
) {
  const slots = Math.max(1, allottedOvers, recordedOvers),
    left = 34,
    right = 14;
  const step = slots <= 10 ? 1 : slots <= 25 ? 5 : slots <= 50 ? 10 : 20;
  return {
    width,
    slots,
    barSpace: (width - left - right) / slots,
    ticks: Array.from({ length: slots }, (_, i) => i + 1).filter(
      (n) => n === 1 || n === slots || n % step === 0,
    ),
  };
}

export type ChartPoint = { x: number; y: number };
/** Use recorded over totals, rather than noisy repeated x positions per extra. */
export function overRunSeries(
  overs: {
    number: number;
    complete: boolean;
    cumulativeRuns: number;
    ballsPerOver: number;
    deliveries: { counted: boolean }[];
  }[],
): ChartPoint[] {
  const result: ChartPoint[] = [{ x: 0, y: 0 }];
  for (const over of overs) {
    const counted = over.deliveries.filter((d) => d.counted).length;
    const x = over.complete
      ? over.number
      : over.number - 1 + Math.min(counted / over.ballsPerOver, 0.99);
    result.push({ x: Math.max(result.at(-1)!.x, x), y: over.cumulativeRuns });
  }
  return result;
}
/** Monotone cubic segments: controls stay inside the two recorded endpoints. */
export function smoothRunPath(points: ChartPoint[]) {
  if (!points.length) return "";
  let path = `M ${points[0].x} ${points[0].y}`;
  const slopes = points
    .slice(1)
    .map((p, i) => (p.y - points[i].y) / (p.x - points[i].x || 1));
  const tangent = (i: number) => {
    if (i === 0) return slopes[0] ?? 0;
    if (i === points.length - 1) return slopes.at(-1) ?? 0;
    const a = slopes[i - 1],
      b = slopes[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      dx = Math.max(0, b.x - a.x),
      lo = Math.min(a.y, b.y),
      hi = Math.max(a.y, b.y);
    const clamp = (y: number) => Math.max(lo, Math.min(hi, y));
    path +=
      dx === 0
        ? ` L ${a.x} ${b.y}`
        : ` C ${a.x + dx / 3} ${clamp(a.y + (tangent(i - 1) * dx) / 3)} ${b.x - dx / 3} ${clamp(b.y - (tangent(i) * dx) / 3)} ${b.x} ${b.y}`;
  }
  return path;
}
