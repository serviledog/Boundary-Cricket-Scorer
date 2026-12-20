import { test } from "node:test";
import assert from "node:assert/strict";
import { publicScore } from "../src/liveScore";
import { LiveReader, readLiveScore, broadcastState } from "../src/liveReader";
import { defaultRules, type Match, type Event } from "../src/cricket";
const match: Match = {
  id: "private-local-match", home: { id: "private-home", name: "Hillcrest U11", players: [{ id: "private-a", name: "Liam Nkosi", profileId: "secret-profile" }, { id: "private-b", name: "Lance Ngwenya" }] },
  away: { id: "private-away", name: "Lakeside U11", players: [{ id: "private-c", name: "Daniel Smith" }, { id: "private-d", name: "David Smith" }] },
  venue: "School oval", date: "2026-10-29", ballType: "Leather", toss: "private-home", decision: "bat", rules: { ...defaultRules, overs: 2 },
};
const open: Event = { type: "open", striker: "private-a", nonStriker: "private-b", bowler: "private-c" };
const four: Event = { type: "ball", kind: "run", runs: 4, boundary: true, shot: { x: -0.8, y: 0.1 } };
const snapshot = (events: Event[] = [open, four]) => ({ ...publicScore(match, events, true), updatedAt: 1000 });
test("native public feed includes commentary, partnerships and ratings without leaking names or private IDs", () => {
  const score = snapshot(), i = score.viewer!.innings[0];
  assert.equal(i.rows[0].moment, "FOUR!"); assert.equal(i.rows[0].batter, "L. N."); assert.equal(i.partnership?.runs, 4);
  assert.equal(score.viewer!.stars[0].name, "L. N.");
  assert.notEqual(score.innings[0].batters[0].key, score.innings[0].batters[1].key);
  assert.equal(score.innings[0].batters[0].name, score.innings[0].batters[1].name);
  const json = JSON.stringify(score);
  for (const secret of ["private-", "secret-profile", "Liam", "Lance", "Daniel", "profileId", '"events"']) assert.ok(!json.includes(secret), secret);
});
test("moments distinguish boundaries, run fours, extras, retirement and corrections; shots belong to exact delivery", () => {
  const score = snapshot([open, four, { type: "ball", kind: "wide", runs: 3 }, { type: "ball", kind: "run", runs: 4 }, { type: "dismissal", player: "private-b", kind: "Retired hurt" }]);
  const rows = score.viewer!.innings[0].rows;
  assert.deepEqual(rows.map((r) => r.moment), ["FOUR!", "WIDE", "", ""]);
  assert.equal(rows[1].shot, null); assert.equal(rows[3].wickets, 0);
  assert.equal(snapshot([open, { type: "ball", kind: "run", runs: 6, boundary: true }]).viewer!.innings[0].rows[0].moment, "SIX!");
  assert.equal(snapshot([open, { type: "ball", kind: "run", runs: 0, wicket: { kind: "Bowled", player: "private-a", nextStriker: null, nextNonStriker: "private-b" } }]).viewer!.innings[0].rows[0].moment, "WICKET!");
  assert.equal(snapshot([open]).viewer!.innings[0].rows.length, 0);
  assert.equal(snapshot([open, { type: "ball", kind: "run", runs: 2 }]).viewer!.innings[0].rows[0].moment, "");
  assert.equal(readLiveScore(score).innings[0].shots[0].x, -0.8);
});
test("legacy snapshots stay readable and invalid snapshots are rejected", () => {
  const old: any = snapshot(); delete old.viewer;
  for (const b of old.innings[0].batters) { delete b.key; delete b.active; }
  const score = readLiveScore(old);
  assert.equal(score.viewer, undefined); assert.equal(score.innings[0].runs, 4);
  assert.ok(score.innings[0].batters[0].active);
  assert.throws(() => readLiveScore({ ...old, version: 99 }), /unsupported/);
  assert.throws(() => readLiveScore({ ...old, innings: [{ runs: NaN, wickets: 0 }] }), /invalid/);
  assert.equal(broadcastState({ ...score, broadcastPaused: true }, true), "Broadcast paused");
  assert.match(broadcastState(score, false), /Offline/);
  assert.match(broadcastState(score, true, 200000), /Waiting/);
});
test("public reader sends only anonymous GETs, scopes queries, resolves existing links and handles removed broadcasts", async () => {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const reader = new LiveReader("https://test.firebaseio.com", (async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("/links/")) return Response.json("public-match-123");
    if (String(url).includes("updatedAt")) return Response.json(1000);
    if (String(url).includes("/matches/")) return Response.json(null);
    return Response.json({ "public-match-123": { home: "Hillcrest", away: "Lakeside", date: "2026-10-29", status: "live", runs: 4 } });
  }) as typeof fetch);
  assert.equal((await reader.catalog("sch-abcdefgh"))[0].runs, 4);
  assert.ok(calls[0].url.includes("schoolMatches/sch-abcdefgh"));
  assert.equal(await reader.resolve("https://example.web.app/m/abcdefghij"), "public-match-123");
  assert.equal(await reader.timestamp("public-match-123"), 1000);
  assert.equal(await reader.match("public-match-123"), null);
  for (const call of calls) { assert.ok(!call.url.includes("auth=")); assert.equal(call.init?.method, undefined); assert.equal(call.init?.body, undefined); }
  await assert.rejects(() => reader.catalog("../../owners"), /code/);
  await assert.rejects(() => reader.match("../private"), /Invalid/);
});
