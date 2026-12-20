import React from "react";
import { test } from "node:test";
import assert from "node:assert/strict";
import { OpenLive } from "../src/openLive";
import { publicScore } from "../src/liveScore";
import { LiveReader, LiveAccessError } from "../src/liveReader";
import { secureValues } from "./support/secureStore";
import { styleMatch, styleEvents } from "./support/scoringStyleFixture";
const config = { apiKey: "public-key-123456789", projectId: "open-live-test", databaseURL: "https://open-live-test.firebaseio.com", siteURL: "https://test.web.app" };
test("automatic device connection persists, broadcasts every mode without verification, and publishes no player details in catalog", async () => {
  secureValues.clear(); let signedUp = 0; const records: Record<string, any> = {}; const calls: string[] = [];
  const fetcher = (async (url: any, init: any) => {
    const u = String(url); calls.push(u);
    if (u.includes("accounts:signUp")) { signedUp++; assert.deepEqual(JSON.parse(init.body), { returnSecureToken: true }); return Response.json({ localId: "device-one", idToken: "token", refreshToken: "refresh", expiresIn: "3600" }); }
    if (u.includes("securetoken")) return Response.json({ user_id: "device-one", id_token: "renewed", refresh_token: "refresh", expires_in: "3600" });
    const key = u.split("/openLive/")[1].split(".json")[0];
    if (init.method === "PATCH") {
      // Like Realtime Database: "matches/id" is a document; deeper paths update inside it.
      for (const [path, value] of Object.entries(JSON.parse(init.body))) {
        const [top, id, ...rest] = path.split("/"), doc = `${top}/${id}`;
        if (!rest.length) { records[doc] = value; continue; }
        let node = records[doc] ??= {};
        for (const k of rest.slice(0, -1)) node = node[k] ??= {};
        if (value === null) delete node[rest.at(-1)!]; else node[rest.at(-1)!] = value;
      }
      return Response.json(null);
    }
    if (init.method === "PUT") { records[key] = JSON.parse(init.body); return Response.json(null); }
    return Response.json(records[key] ?? null);
  }) as typeof fetch;
  const device = new OpenLive(config, fetcher);
  await device.publish("live-automatic-test-123", styleMatch, styleEvents, "private", "full");
  assert.equal(signedUp, 1);
  assert.equal(records["matches/live-automatic-test-123"].visibility, "private");
  const summary = JSON.stringify(records["catalog/live-automatic-test-123"]);
  for (const value of ["Liam", "Mason", "profileId", "viewer", "batters"]) assert.ok(!summary.includes(value));
  assert.ok(records["matches/live-automatic-test-123"].score.viewer);
  await device.publish("live-automatic-test-123", styleMatch, styleEvents, "public", "surname");
  assert.equal(records["matches/live-automatic-test-123"].score.innings[0].batters[0].name, "L. Nkosi");
  await device.publish("live-automatic-test-123", styleMatch, styleEvents, "off", "full");
  assert.equal(records["matches/live-automatic-test-123"], null); assert.equal(records["catalog/live-automatic-test-123"], null);
  const restored = new OpenLive(config, fetcher); await restored.token(); assert.equal(signedUp, 1);
  assert.ok(!calls.some((u) => /approvedScorers|memberships|sendOobCode|directory|schoolKeys/.test(u)));
});
test("private reader authenticates automatically, never receives player details without access and preserves summary-only catalog", async () => {
  let allowed = false, tokenCalls = 0;
  const score = { ...publicScore(styleMatch, styleEvents), updatedAt: 123 };
  const reader = new LiveReader(config.databaseURL, (async (url) => {
    const u = String(url);
    if (u.includes("openLive/matches")) return allowed && u.includes("auth=device-token") ? Response.json({ visibility: "private", score }) : Response.json({ error: "Permission denied" }, { status: 401 });
    if (u.includes("openLive/catalog")) return Response.json({ home: score.home, away: score.away, runs: 1 });
    return Response.json({});
  }) as typeof fetch, async () => { tokenCalls++; return "device-token"; });
  await assert.rejects(() => reader.match("live-reader-test-123"), LiveAccessError);
  allowed = true;
  const value = await reader.match("live-reader-test-123");
  assert.equal(value?.visibility, "private"); assert.equal(value?.innings[0].runs, 1);
  assert.equal(tokenCalls, 2);
});
