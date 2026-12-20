import { test } from "node:test";
import assert from "node:assert/strict";
import { displayedShot, fieldPoint, pitchGeometry } from "../src/wagonGeometry";
import { manhattanLayout } from "../src/chartGeometry";
test("field drags clamp to the boundary and map back into unchanged stored coordinates", () => {
  const size = 320,
    mid = size / 2,
    radius = size * 0.44;
  const p = fieldPoint(mid + radius * 3, mid - radius * 2, size);
  assert.ok(Math.abs(Math.hypot(p.x, p.y) - 1) < 1e-12);
  const display = displayedShot(p);
  assert.ok(display.x > 0 && display.y < 0);
  assert.ok(Math.abs(display.x - 3 / Math.sqrt(13)) < 1e-12);
  const near = fieldPoint(mid + radius * 0.2, mid + radius * 0.3, size);
  assert.ok(Math.abs(near.x + 0.2) < 1e-12 && Math.abs(near.y + 0.3) < 1e-12);
  const center = fieldPoint(mid, mid, size);
  assert.equal(Math.hypot(center.x, center.y), 0);
});
test("historic shots rotate end-for-end without mutation or mirroring", () => {
  const old = { x: 0.6, y: -0.8, hand: "left" as const };
  assert.deepEqual(displayedShot(old), { x: -0.6, y: 0.8 });
  assert.deepEqual(old, { x: 0.6, y: -0.8, hand: "left" });
  assert.deepEqual(displayedShot(displayedShot(old)), { x: 0.6, y: -0.8 });
});
test("Manhattan bar positions use allotted overs and stay fixed as play progresses", () => {
  const early = manhattanLayout(320, 20, 1),
    later = manhattanLayout(320, 20, 12);
  assert.equal(early.barSpace, later.barSpace);
  assert.deepEqual(early.ticks, later.ticks);
  assert.equal(early.slots, 20);
  assert.ok(manhattanLayout(320, 10).barSpace > early.barSpace);
  assert.equal(manhattanLayout(320, 6, 8).slots, 8);
  assert.ok(early.ticks.includes(20));
});

test("comparison uses recorded over totals and monotone controls without backward jumps or overshoot", async () => {
  const { overRunSeries, smoothRunPath } = await import("../src/chartGeometry");
  const overs = [
    {
      number: 1,
      complete: true,
      cumulativeRuns: 17,
      ballsPerOver: 6,
      deliveries: [{ counted: false }, { counted: true }],
    },
    {
      number: 2,
      complete: true,
      cumulativeRuns: 17,
      ballsPerOver: 6,
      deliveries: [{ counted: true }],
    },
    {
      number: 3,
      complete: false,
      cumulativeRuns: 29,
      ballsPerOver: 6,
      deliveries: [{ counted: false }, { counted: true }, { counted: true }],
    },
  ];
  const points = overRunSeries(overs);
  assert.deepEqual(points, [
    { x: 0, y: 0 },
    { x: 1, y: 17 },
    { x: 2, y: 17 },
    { x: 2 + 2 / 6, y: 29 },
  ]);
  const path = smoothRunPath(points),
    segments = [
      ...path.matchAll(
        /C ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+)/g,
      ),
    ];
  assert.equal(segments.length, 3);
  segments.forEach((m, i) => {
    const v = m.slice(1).map(Number),
      a = points[i],
      b = points[i + 1];
    assert.ok(a.x <= v[0] && v[0] <= v[2] && v[2] <= b.x);
    for (const y of [v[1], v[3]]) assert.ok(y >= a.y && y <= b.y);
  });
  assert.ok(
    smoothRunPath([
      { x: 0, y: 0 },
      { x: 0, y: 3 },
      { x: 1, y: 10 },
    ]).includes("L 0 3"),
  );
});

test("pitch keeps the striker at the ray origin and separates both wickets at every field size", () => {
  for (const size of [140, 240, 336, 420]) {
    const p = pitchGeometry(size),
      [striker, bowler] = p.creases;
    assert.equal(striker, size / 2);
    assert.ok(bowler > striker + 2 * p.stumpLength);
    assert.ok(striker - p.stumpOffset - p.stumpLength > p.y);
    assert.ok(bowler + p.stumpOffset + p.stumpLength < p.y + p.height);
    assert.ok(p.stumpGap * 2 < p.width / 2);
    assert.ok(p.y + p.height < size / 2 + size * 0.44);
    assert.ok(Math.abs(p.height / p.width - 0.18 / 0.055) < 1e-12);
  }
});
