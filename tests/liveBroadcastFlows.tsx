import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { useOpenLive } from "../src/useOpenLive";
import { useLivePublishing } from "../src/useLivePublishing";
import { BroadcastPanel } from "../src/BroadcastPanel";
import { OpenLive } from "../src/openLive";
import { FirebasePublisher } from "../src/liveScore";
import { DirectoryClient } from "../src/directories";
import { saveLogin } from "../src/savedLogin";
import * as store from "./support/storage";
import { secureValues } from "./support/secureStore";
import { styleMatch, styleEvents } from "./support/scoringStyleFixture";
import { LiveChart } from "../src/LiveViewerPages";
import { publicScore } from "../src/liveScore";
import App from "../App";
import { deliveryTapGuard } from "../src/tapGuard";
deliveryTapGuard.ms = 0; // tests tap separate balls back to back
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const config = { apiKey: "broadcast-test-key-123456789", projectId: "broadcast-test", databaseURL: "https://broadcast-test.firebaseio.com", siteURL: "https://test.web.app" };
let app: ReactTestRenderer;
let undo: (() => void)[] = [];
const patch = (object: any, key: string, value: any) => { const before = object[key]; object[key] = value; undo.push(() => { object[key] = before; }); };
afterEach(() => { if (app) act(() => app.unmount()); undo.reverse().forEach(f => f()); undo = []; secureValues.clear(); });
const settle = () => act(async () => { await new Promise(resolve => setImmediate(resolve)); });
const find = (kind: string, label: string) => app.root.findAll(n => n.type === (kind as any) && n.props.accessibilityLabel === label).at(-1);
const tap = async (label: string) => { const button = find("Pressable", label); assert.ok(button, label); await act(async () => button.props.onPress()); await settle(); };
const seed = () => { store.reset(); secureValues.clear(); store.saveMatch(styleMatch); styleEvents.forEach(e => store.appendEvent(styleMatch.id, e)); };

test("legacy public broadcasts are retired before Off is acknowledged, and failed removals remain visibly unconfirmed", async () => {
  seed(); let fail = true, deleted = false;
  const legacy = { [styleMatch.id]: { id: "old-public-match", project: config.projectId, enabled: true, initials: false, lastSent: 123 } };
  const published: string[] = [];
  patch(OpenLive.prototype, "publish", async (_id: string, _m: unknown, _e: unknown, mode: string) => { assert.ok(deleted); published.push(mode); });
  let live: ReturnType<typeof useOpenLive>;
  function Harness() { live = useOpenLive(true, config, 0, async () => { if (fail) throw Error("Removal offline"); deleted = true; }, legacy); return null; }
  await act(async () => { app = create(<Harness />); }); await settle();
  assert.equal(live!.records[styleMatch.id].requested, "off");
  assert.equal(live!.records[styleMatch.id].actual, "public");
  assert.match(live!.records[styleMatch.id].error!, /Removal offline/);
  assert.deepEqual(published, []);
  fail = false; await act(async () => { await live!.retry(); });
  assert.equal(live!.records[styleMatch.id].actual, "off");
  assert.deepEqual(published, ["off"]);
});

test("an explicit Off choice with no new record still verifies removal instead of silently skipping it", async () => {
  seed(); let retired = 0, removed = 0;
  patch(OpenLive.prototype, "publish", async (_id: string, _m: unknown, _e: unknown, mode: string) => { assert.equal(mode, "off"); removed++; });
  let live: ReturnType<typeof useOpenLive>;
  function Harness() { live = useOpenLive(true, config, 0, async () => { retired++; }); return null; }
  await act(async () => { app = create(<Harness />); });
  await act(async () => { await live!.change(styleMatch.id, "off", "full"); });
  assert.equal(retired, 1); assert.equal(removed, 1); assert.equal(live!.records[styleMatch.id].actual, "off");
});

test("reopening a saved Off record rechecks removal and does not display a confirmed Off before acknowledgement", async () => {
  seed(); const key = `liveOpenBroadcasts:${config.databaseURL}`;
  store.setPreference(key, { [styleMatch.id]: { id: "live-previous-mode-123", requested: "off", actual: "off", names: "full", fingerprint: '["off"]' } });
  let release!: () => void, calls = 0;
  patch(OpenLive.prototype, "publish", async () => { calls++; await new Promise<void>(resolve => { release = resolve; }); });
  let live: ReturnType<typeof useOpenLive>;
  function Harness() { live = useOpenLive(true, config, 0, async () => {}); return null; }
  await act(async () => { app = create(<Harness />); }); await settle();
  assert.equal(calls, 1); assert.equal(live!.records[styleMatch.id].actual, undefined);
  await act(async () => { release(); }); await settle();
  assert.equal(live!.records[styleMatch.id].actual, "off");
});

test("old publishing cannot resume uploads in the new app, but can remove its previous public copy", async () => {
  seed(); store.setPreference("liveConfig", config);
  store.setPreference("livePublications", { [styleMatch.id]: { id: "old-public-match", project: config.projectId, enabled: true, initials: false, lastSent: 123 } });
  const session = { uid: "old-owner", idToken: "test", refreshToken: "refresh", expiresAt: Date.now() + 3600000 };
  await saveLogin(config, session, () => true);
  patch(FirebasePublisher.prototype, "restoreLogin", async function(this: FirebasePublisher) { this.session = session; });
  patch(FirebasePublisher.prototype, "access", async () => ({ uid: session.uid, premium: true, verified: true, email: "", source: "approved" }));
  patch(DirectoryClient.prototype, "ensureScorer", async () => ({ code: "scr-testing", kind: "scorer", name: "Scorer" }));
  const uploads: unknown[] = [];
  patch(FirebasePublisher.prototype, "publish", async (_id: string, score: unknown) => { uploads.push(score); });
  let live: ReturnType<typeof useLivePublishing>;
  function Harness() { live = useLivePublishing(true, 0, false); return null; }
  await act(async () => { app = create(<Harness />); }); await settle();
  await act(async () => { await live!.retry(); });
  assert.deepEqual(uploads, []);
  await act(async () => { await live!.retireLegacy(styleMatch.id); });
  assert.deepEqual(uploads, [null]);
  act(() => app.unmount());
  store.setPreference("livePublications", { [styleMatch.id]: { id: "old-unacknowledged", project: config.projectId, enabled: true, initials: false } });
  patch(FirebasePublisher.prototype, "checkPublished", async () => true);
  await act(async () => { app = create(<Harness />); }); await settle();
  await act(async () => { await live!.retireLegacy(styleMatch.id); });
  assert.deepEqual(uploads, [null, null], "A previous upload can exist even if its acknowledgement was lost");
});

test("broadcast options precede a left-aligned list with independent Off/Private/Public cycle buttons", async () => {
  seed(); const other = { ...styleMatch, id: "other-match", home: { ...styleMatch.home, name: "Other school" } }; store.saveMatch(other);
  patch(OpenLive.prototype, "publish", async () => {});
  let live: ReturnType<typeof useOpenLive>;
  function Harness() { live = useOpenLive(true, config, 0, async () => {}); return <BroadcastPanel live={live} match={styleMatch} />; }
  await act(async () => { app = create(<Harness />); });
  const json = JSON.stringify(app.toJSON());
  assert.ok(json.indexOf("Who can follow this game?") < json.indexOf("Matches on this device"));
  const title = `${other.home.name} vs ${other.away.name} · ${other.date}`;
  const row = find("Pressable", `Broadcast options for ${title}`);
  assert.ok(row);
  assert.equal(row.props.style.alignItems, "flex-start");
  for (const [before, after] of [["Off", "Private"], ["Private", "Public"], ["Public", "Off"]]) {
    await tap(`Broadcast mode for ${title}: ${before}. Change to ${after}`);
    assert.equal(live!.records[other.id].actual, after.toLowerCase());
  }
  assert.equal(store.loadEvents(styleMatch.id).length, styleEvents.length);
});

test("the combined old/new publishers reconcile an existing public game to confirmed Off without resuming an upload", async () => {
  seed(); store.setPreference("liveConfig", config);
  store.setPreference("livePublications", { [styleMatch.id]: { id: "previous-public-game", project: config.projectId, enabled: true, initials: false, lastSent: 123 } });
  const session = { uid: "old-owner", idToken: "test", refreshToken: "refresh", expiresAt: Date.now() + 3600000 };
  await saveLogin(config, session, () => true);
  patch(FirebasePublisher.prototype, "restoreLogin", async function(this: FirebasePublisher) { this.session = session; });
  patch(FirebasePublisher.prototype, "access", async () => ({ uid: session.uid, premium: true, verified: true, email: "", source: "approved" }));
  patch(DirectoryClient.prototype, "ensureScorer", async () => ({ code: "scr-testing", kind: "scorer", name: "Scorer" }));
  const old: unknown[] = [], modern: string[] = [];
  patch(FirebasePublisher.prototype, "publish", async (_id: string, score: unknown) => { old.push(score); });
  patch(OpenLive.prototype, "publish", async (_id: string, _m: unknown, _e: unknown, mode: string) => { modern.push(mode); });
  let live: ReturnType<typeof useOpenLive>;
  function Harness() { const legacy = useLivePublishing(true, 0, false); live = useOpenLive(true, legacy.config, 0, legacy.retireLegacy, legacy.records); return null; }
  await act(async () => { app = create(<Harness />); });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)); });
  assert.ok(old.length > 0); assert.ok(old.every(score => score === null));
  assert.deepEqual(modern, ["off"]);
  assert.equal(live!.records[styleMatch.id].actual, "off");
});

test("scoring-screen broadcast shortcut returns directly to the scored game", async () => {
  seed(); store.setPreference("lastMatch", styleMatch.id);
  await act(async () => { app = create(<App />); }); await settle();
  await tap("Live status");
  assert.ok(find("Pressable", "Broadcast off"));
  await tap("Back");
  assert.ok(find("Pressable", "Live status"));
  assert.equal(app.root.findAll(n => n.type === ("Modal" as any)).length, 0);
});

test("live charts retain allotted-over bar widths and comparison scale as more overs arrive", () => {
  const i = publicScore(styleMatch, styleEvents).innings[0];
  act(() => { app = create(<LiveChart innings={[i]} oversLimit={20} />); });
  const width = app.root.findAll(n => n.type === ("Rect" as any))[0].props.width;
  assert.ok(width < 10);
  assert.ok(find("Svg", "Horizontal axis: 20 overs"));
  act(() => app.update(<LiveChart innings={[{ ...i, oversDetail: [...i.oversDetail, { ...i.oversDetail[0], number: 2, progress: 2 }] }]} oversLimit={20} />));
  assert.equal(app.root.findAll(n => n.type === ("Rect" as any))[0].props.width, width);
  act(() => app.update(<LiveChart innings={[i]} oversLimit={20} comparison />));
  assert.ok(find("Svg", "Horizontal axis: 20 overs"));
  const path = app.root.findAll(n => n.type === ("Path" as any))[0].props.d;
  assert.ok(path.startsWith("M 34 175"));
});
