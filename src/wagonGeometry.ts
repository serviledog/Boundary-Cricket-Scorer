import { Shot } from "./cricket";
// Stored coordinates retain the original keeper-at-bottom view. Rotating both
// axes presents the opposite end without rewriting or mirroring historic shots.
export const displayedShot = (shot: Shot) => ({ x: -shot.x, y: -shot.y });
export function fieldPoint(x: number, y: number, size: number): Shot {
  const radius = size * 0.44,
    mid = size / 2;
  const dx = (x - mid) / radius,
    dy = (y - mid) / radius;
  const length = Math.max(1, Math.hypot(dx, dy));
  return { x: -dx / length, y: -dy / length };
}

// The striker's popping crease is the ray origin; both wickets scale with the field.
export function pitchGeometry(size: number) {
  const mid = size / 2;
  return {
    x: mid - size * 0.0275,
    y: mid - size * 0.03,
    width: size * 0.055,
    height: size * 0.18,
    creases: [mid, mid + size * 0.12],
    stumpGap: size * 0.007,
    stumpLength: size * 0.018,
    stumpOffset: size * 0.007,
  };
}

export function sectorRuns(shots: { runs: number; point: Shot }[]) {
  const totals = Array.from({ length: 8 }, () => 0);
  for (const shot of shots) {
    const p = displayedShot(shot.point);
    const angle = (Math.atan2(p.x, -p.y) + Math.PI * 2) % (Math.PI * 2);
    totals[Math.round(angle / (Math.PI / 4)) % 8] += shot.runs;
  }
  return totals;
}
