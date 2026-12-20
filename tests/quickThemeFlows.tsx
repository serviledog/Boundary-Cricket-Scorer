import React from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import App from "../App";
import { defaultAppearance, appearanceThemes, appearanceAccents, styleNames } from "../src/appearance";
import { defaultCustomThemes } from "../src/themePalettes";
import { displayColors, type Preferences } from "../src/display";
import { styleMatch, styleEvents } from "./support/scoringStyleFixture";
import * as store from "./support/storage";
import { Alert } from "./support/native";
import { deliveryTapGuard } from "../src/tapGuard";
deliveryTapGuard.ms = 0; // tests tap separate balls back to back
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let app: ReactTestRenderer;
afterEach(() => { if (app) act(() => app.unmount()); });
const text = (n: ReactTestInstance): string => n.children.map(c => typeof c === "string" ? c : text(c)).join("");
const scope = () => app.root.findAll(n => n.type === ("Modal" as any)).at(-1) ?? app.root;
const native = (kind: string, label: string) => {
  const n = scope().findAll(n => n.type === (kind as any) && (n.props.accessibilityLabel === label || kind === "Pressable" && text(n) === label))[0];
  assert.ok(n, `Missing ${kind} ${label}`); return n;
};
const tap = (label: string) => act(() => { const b = native("Pressable", label); assert.ok(!b.props.disabled, `${label} disabled`); b.props.onPress(); });
const saved = () => store.getPreference<Preferences>("display", defaultAppearance);
const events = () => JSON.stringify(store.loadEvents(styleMatch.id));
function seed(prefs: Partial<Preferences> = {}, ended = false) {
  store.reset(); store.saveMatch(styleMatch);
  for (const e of styleEvents) store.appendEvent(styleMatch.id, e);
  if (ended) store.appendEvent(styleMatch.id, { type: "end" });
  store.setPreference("lastMatch", styleMatch.id);
  store.setPreference("display", { ...defaultAppearance, style: "fieldpad", menuScale: 1.1, scoreScale: 0.75, customThemes: defaultCustomThemes, ...prefs });
  act(() => { app = create(<App />); });
}
function open() { tap("Match actions"); tap("Theme switcher"); }
function background() { return app.root.findAll(n => n.type === ("StatusBar" as any))[0].props.backgroundColor; }
const preview = (name: string) => JSON.stringify(native("Pressable", name).findAll(n => n.type === ("View" as any)).map(n => n.props.style));

test("quick menu has six styles and twelve themes; End innings and Theme switcher share an equal-width row", () => {
  seed(); tap("Match actions");
  const row = native("View", "Innings and theme actions");
  assert.equal(row.findAll(n => n.type === ("Pressable" as any)).length, 2);
  assert.equal(native("Pressable", "End innings early").props.style.width, native("Pressable", "Theme switcher").props.style.width);
  tap("Theme switcher");
  assert.equal(scope().props.transparent, true, "Quick switcher stays a sheet over scoring");
  assert.equal(native("View", "Quick scoring styles").findAll(n => n.type === ("Pressable" as any)).length, 6);
  assert.equal(native("View", "Quick themes grid").findAll(n => n.type === ("Pressable" as any)).length, 12);
  for (const title of Object.values(styleNames)) assert.ok(native("Pressable", title));
  for (const title of Object.values(appearanceThemes)) assert.ok(native("Pressable", title));
  assert.ok(native("ScrollView", "Quick theme switcher"));
});

test("quick choices update scoring, persist through Done and restart, and do not change match history", () => {
  seed(); const before = events(); open();
  tap("Light"); tap("Linework");
  assert.equal(background(), displayColors(saved()).bg);
  const originalAccent = saved().accent; tap("Next accent"); assert.notEqual(saved().accent, originalAccent);
  tap("Increase scoring scale"); assert.equal(saved().scoreScale, 0.8); assert.equal(saved().menuScale, 1.1);
  tap("Done with theme switcher");
  assert.ok(native("View", "linework scoring keypad")); assert.equal(events(), before);
  act(() => app.unmount()); act(() => { app = create(<App />); });
  assert.equal(saved().style, "linework"); assert.equal(saved().theme, "light"); assert.equal(saved().scoreScale, 0.8);
  assert.ok(native("View", "linework scoring keypad")); assert.equal(events(), before);
});

test("custom selection and accent cycling preserve saved palettes and fixed theme samples", () => {
  seed(); open();
  const samples = [preview("Light"), preview("Deep navy"), preview("Hotel green")];
  for (let i = 0; i < 3; i++) {
    tap(defaultCustomThemes[i].name); assert.equal(saved().customThemeSlot, i);
    assert.equal(background(), defaultCustomThemes[i].colors.bg);
    assert.deepEqual([preview("Light"), preview("Deep navy"), preview("Hotel green")], samples);
  }
  const original = JSON.stringify(saved().customThemes);
  const before = displayColors(saved()).blue; tap("Next accent");
  assert.equal(saved().customThemeSlot, 2); assert.equal(saved().customAccent, "teal");
  assert.notEqual(displayColors(saved()).blue, before); assert.equal(JSON.stringify(saved().customThemes), original);
  assert.deepEqual([preview("Light"), preview("Deep navy"), preview("Hotel green")], samples);
  tap("Previous accent"); assert.equal(saved().customAccent, "amber", "Accent cycling wraps");
  tap("Deep cricket"); assert.equal(saved().customAccent, undefined); assert.equal(displayColors(saved()).blue, defaultCustomThemes[2].colors.blue);
  tap("Black"); assert.equal(saved().customThemeSlot, undefined); assert.equal(saved().customAccent, undefined);
});

test("Back returns to Match actions; outside tap and Done return to scoring and keep choices", () => {
  seed(); const before = events(); open(); tap("Scoreboard");
  act(() => scope().props.onRequestClose());
  assert.ok(native("Pressable", "End innings early")); tap("Theme switcher");
  tap("Dismiss theme switcher"); assert.ok(native("View", "scoreboard scoring keypad"));
  open(); assert.ok(native("Pressable", "Scoreboard").props.accessibilityState.selected); tap("Done with theme switcher");
  assert.equal(events(), before);
});

test("scale buttons stop at 75 and 125 percent without altering menu scale or the score", () => {
  seed(); const before = events(); open();
  assert.equal(native("Pressable", "Decrease scoring scale").props.disabled, true);
  for (let i = 0; i < 10; i++) tap("Increase scoring scale");
  assert.equal(saved().scoreScale, 1.25); assert.equal(native("Pressable", "Increase scoring scale").props.disabled, true);
  for (let i = 0; i < 10; i++) tap("Decrease scoring scale");
  assert.equal(saved().scoreScale, 0.75); assert.equal(saved().menuScale, 1.1); assert.equal(events(), before);
});

test("custom accent survives restart and the main editor can edit the original palette independently", () => {
  seed(); open(); tap("Hotel green"); tap("Next accent"); tap("Done with theme switcher");
  const expected = displayColors(saved());
  act(() => app.unmount()); act(() => { app = create(<App />); });
  assert.equal(background(), expected.bg); assert.equal(saved().customAccent, "teal");
  tap("Menu"); tap("Appearance & Display settings");
  act(() => native("Pressable", "Hotel green. Long press to edit custom theme 1").props.onLongPress());
  const editor = native("View", "Custom theme scoring preview");
  assert.ok(editor.findAll(n => n.type === ("View" as any) && n.props.style?.backgroundColor === defaultCustomThemes[0].colors.blue).length > 0, "Editor uses the saved accent rather than the quick override");
  assert.equal(saved().customThemes![0].colors.blue, defaultCustomThemes[0].colors.blue);
  // The draft editor ignores a temporary quick override, then Save adopts its palette.
  tap("Save custom theme"); assert.equal(saved().customAccent, undefined);
});

test("theme switcher remains available after innings end and End innings still requires confirmation", () => {
  seed(); tap("Match actions"); const before = events(); tap("End innings early");
  assert.equal(Alert.latest[0], "End this innings?"); assert.equal(events(), before);
  act(() => app.unmount()); seed({}, true); open(); tap("Field Pad"); tap("Done with theme switcher");
  assert.ok(saved().style === "fieldpad");
});
