import React from "react";
import { act, create, type ReactTestRenderer, type ReactTestInstance } from "react-test-renderer";
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { LiveScoreHub } from "../src/LiveScoreHub";
import { LiveReader } from "../src/liveReader";
import { publicScore } from "../src/liveScore";
import { styleMatch, styleEvents } from "./support/scoringStyleFixture";
import * as store from "./support/storage";
import { AppState } from "./support/native";
import { liveTabs } from "../src/LiveViewerPages";
import App from "../App";
import { deliveryTapGuard } from "../src/tapGuard";
deliveryTapGuard.ms = 0; // tests tap separate balls back to back
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let app: ReactTestRenderer;
afterEach(() => { if (app) act(() => app.unmount()); AppState.change("active"); });
const text = (n: ReactTestInstance): string => n.children.map((v) => typeof v === "string" ? v : text(v)).join("");
const body = () => text(app.root);
const button = (label: string) => app.root.findAll((n) => n.type === ("Pressable" as any) && n.props.accessibilityLabel === label)[0];
const tap = async (label: string) => { assert.ok(button(label), `Missing ${label}`); await act(async () => { button(label).props.onPress(); }); };
const settle = () => act(async () => { await new Promise((resolve) => setImmediate(resolve)); });
const back = { current: null as null | (() => boolean) };
let raw: any, fail: boolean, calls: string[];
const reader = () => new LiveReader("https://test.firebaseio.com", (async (url) => {
  calls.push(String(url));
  if (fail) throw Error("Offline test");
  if (String(url).includes("updatedAt")) return Response.json(raw?.updatedAt ?? null);
  if (String(url).includes("/matches/")) return Response.json(raw);
  return Response.json({ "public-test-match": { ...raw, runs: raw?.innings?.[0]?.runs ?? 0, wickets: 0, overs: "0.1", batting: "School" } });
}) as typeof fetch);
async function mount() {
  store.reset(); calls = []; fail = false;
  raw = { ...publicScore(styleMatch, styleEvents), updatedAt: Date.now() };
  await act(async () => { app = create(<LiveScoreHub config={null} readerOverride={reader()} onSetup={() => {}} backRef={back} />); });
  await settle();
}
test("browse, follow, all native stats pages and back navigation are read-only", async () => {
  await mount();
  await tap(`Watch ${raw.home} vs ${raw.away}`); await settle();
  assert.ok(body().includes("Latest action"));
  await tap("Follow match");
  assert.equal(store.getPreference<any[]>("liveFollowing:https://test.firebaseio.com", []).length, 1);
  for (const tab of liveTabs) { await tap(tab); assert.ok(body().length > 100); }
  const controls = app.root.findAll((n) => n.type === ("Pressable" as any)).map((n) => n.props.accessibilityLabel);
  for (const denied of ["Edit", "Undo", "Wicket", "Confirm player of the match", "4 runs"]) assert.ok(!controls.includes(denied));
  assert.equal(store.listMatches().length, 0);
  act(() => { assert.equal(back.current?.(), true); });
  assert.ok(body().includes("Latest action"));
  act(() => { assert.equal(back.current?.(), true); }); await settle();
  await tap("Following"); assert.ok(body().includes(raw.home));
});
test("corrections replace the entire score, failed refresh retains it, background stops reads and removed broadcasts disappear", async () => {
  await mount(); await tap(`Watch ${raw.home} vs ${raw.away}`); await settle();
  raw = { ...publicScore(styleMatch, []), updatedAt: Date.now() + 1000 };
  await tap("Refresh"); await settle();
  assert.ok(body().includes("Waiting for the first delivery."));
  fail = true; await tap("Refresh"); await settle(); assert.ok(body().includes("Offline · showing saved score"));
  act(() => AppState.change("background")); const count = calls.length;
  await tap("Refresh"); assert.equal(calls.length, count);
  fail = false; raw = null;
  await act(async () => AppState.change("active")); await settle();
  assert.ok(body().includes("Match unavailable"));
  assert.ok(!body().includes("Latest action"));
});
test("legacy feed opens every statistics tab with a clear detail fallback", async () => {
  await mount(); delete raw.viewer;
  await tap(`Watch ${raw.home} vs ${raw.away}`); await settle();
  for (const tab of liveTabs) { await tap(tab); }
  assert.ok(body().includes("updated app"));
});
test("private games reveal only a summary until linked, never cache player details, and clear them when access is removed", async () => {
  store.reset();
  const score = { ...publicScore(styleMatch, styleEvents), updatedAt: Date.now() };
  let allowed = false, teamOpened = false;
  const id = "live-private-match-12345";
  const summary = { home: score.home, away: score.away, date: score.date, status: score.status, runs: 12, wickets: 1, overs: "2.0", updatedAt: score.updatedAt, visibility: "private" };
  const privateReader = new LiveReader("https://private-test.firebaseio.com", (async (url) => {
    const path = String(url);
    if (path.includes("updatedAt")) return Response.json(score.updatedAt);
    if (path.includes(`/openLive/matches/${id}`)) return allowed ? Response.json({ visibility: "private", score }) : Response.json({ error: "Permission denied" }, { status: 401 });
    if (path.includes(`/openLive/catalog/${id}`)) return Response.json(summary);
    if (path.includes("/openLive/catalog")) return Response.json({ [id]: summary });
    return Response.json(null);
  }) as typeof fetch, async () => "test-device-token");
  await act(async () => { app = create(<LiveScoreHub config={null} readerOverride={privateReader} onSetup={() => {}} onTeams={() => { teamOpened = true; }} backRef={back} />); });
  await settle(); await tap(`Watch ${score.home} vs ${score.away}`); await settle();
  assert.ok(body().includes("12/1"));
  assert.ok(!body().includes("Latest action"));
  await tap("Link a team"); assert.ok(teamOpened);
  allowed = true; await tap("Check access again"); await settle();
  assert.ok(body().includes("Latest action"));
  assert.equal(store.getPreference<Record<string, unknown>>("liveViewerCache:https://private-test.firebaseio.com", {})[id], undefined);
  allowed = false; await tap("Refresh"); await settle();
  assert.ok(!body().includes("Latest action"));
  assert.ok(body().includes("This game is private"));
});
test("app Home Live score opens team search, and broadcasting offers three modes without sign-in or registration gates", async () => {
  store.reset(); calls = []; fail = false;
  const originalFetch = globalThis.fetch;
  const mock = reader();
  raw = { ...publicScore(styleMatch, styleEvents), updatedAt: Date.now() };
  store.setPreference("liveConfig", { databaseURL: mock.databaseURL, projectId: "boundary-test", apiKey: "public-test-api-key-123456789", siteURL: "https://test.web.app" });
  store.saveMatch(styleMatch);
  globalThis.fetch = (async (url) => {
    if (String(url).includes("catalog")) return Response.json({ "public-test-match": raw });
    if (String(url).includes("/matches/")) return Response.json(raw);
    return Response.json(null);
  }) as typeof fetch;
  try {
    await act(async () => { app = create(<App />); }); await settle();
    await tap("Live score"); await settle();
    assert.ok(body().includes("Find a game"));
    assert.ok(!body().includes("School or scorer code"));
    await tap("My broadcasts");
    for (const name of ["Broadcast off", "Private broadcast", "Public broadcast"]) assert.ok(app.root.findAll((n) => n.type === ("Pressable" as any) && n.props.accessibilityLabel === name).length);
    assert.ok(!body().includes("Log in or sign up"));
    assert.ok(!body().includes("Link both teams to registered schools"));
    await tap("Back"); await settle(); assert.ok(body().includes("Find a game"));
    await tap(`Watch ${raw.home} vs ${raw.away}`); await settle();
    await tap("Live appearance settings");
    await tap("Linework");
    await tap("Done with live appearance");
    assert.equal(store.getPreference<any>("display", {}).style, "linework");
    assert.ok(body().includes("Latest action"), "Changing live appearance keeps the current game open");
    await tap("Balls");
    await tap("Menu");
    const appearance = app.root.findAll(n => n.type === ("Pressable" as any) && text(n).includes("Appearance & Display settings")).at(-1)!;
    await act(async () => appearance.props.onPress());
    await tap("Back");
    await tap("Back"); await settle();
    assert.ok(body().includes("Ball-by-ball · newest first"), `Back from a nested menu restores the same live match and statistics page: ${body().slice(-1800)}`);
    // Viewer back walks through its pages before closing the Live section.
    await tap("Back"); assert.ok(body().includes("Latest action"));
    await tap("Back"); await settle(); assert.ok(body().includes("Find a game"));
  } finally { act(() => app.unmount()); globalThis.fetch = originalFetch; }
});
