import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { LiveMatchScreen } from "../src/LiveMatchScreen";
import { RuleEditor } from "../src/RuleEditor";
import { Theme } from "../src/ui";
import { displayColors } from "../src/display";
import { defaultAppearance, styleNames } from "../src/appearance";
import { publicScore } from "../src/liveScore";
import { styleMatch, styleOpening } from "./support/scoringStyleFixture";
import type { Event } from "../src/cricket";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let app: ReactTestRenderer;
afterEach(() => { if (app) act(() => app.unmount()); });
const find = (kind: string, label: string) => app.root.findAll(n => n.type === (kind as any) && n.props.accessibilityLabel === label);
const tap = (label: string) => act(() => find("Pressable", label)[0].props.onPress());
const events: Event[] = [styleOpening, { type: "ball", kind: "run", runs: 4, boundary: true, shot: { x: 0.7, y: 0.3 } }];
const score = (e = events) => ({ ...publicScore({ ...styleMatch, rules: { ...styleMatch.rules, wagonWheel: true } }, e), updatedAt: Date.now() });
test("all six live styles keep only commentary scrollable and expose no scoring actions", () => {
  for (const style of Object.keys(styleNames) as (keyof typeof styleNames)[]) {
    act(() => { app = create(<Theme.Provider value={displayColors({ ...defaultAppearance, style })}><LiveMatchScreen score={score()} index={0} /></Theme.Provider>); });
    assert.equal(find("View", "Pinned live match information").length, 1);
    assert.deepEqual(app.root.findAll(n => n.type === ("ScrollView" as any)).map(n => n.props.accessibilityLabel), ["Live commentary history"]);
    assert.equal(find("Pressable", "Dismiss live event").length, 0, "Opening historical data does not replay celebrations");
    for (const label of ["Edit", "Undo", "Wicket"]) assert.equal(find("Pressable", label).length, 0);
    act(() => app.unmount());
  }
});
test("new deliveries show dismissible events, shot popups can be disabled, and corrections do not replay", () => {
  act(() => { app = create(<LiveMatchScreen score={score()} index={0} />); });
  const six: Event = { type: "ball", kind: "run", runs: 6, boundary: true, shot: { x: -0.2, y: -0.7 } };
  act(() => app.update(<LiveMatchScreen score={score([...events, six])} index={0} />));
  assert.equal(find("Pressable", "Dismiss live event").length, 1);
  tap("Dismiss live event"); assert.equal(find("Pressable", "Dismiss live event").length, 0);
  tap("Disable live shot popups"); assert.equal(find("Pressable", "Enable live shot popups").length, 1);
  act(() => app.update(<LiveMatchScreen score={score([...events, { ...six, runs: 2, boundary: false }])} index={0} />));
  assert.equal(find("Pressable", "Dismiss live event").length, 0);
});
test("compact rules keep all fields reachable across four tabs and preserve numeric changes", () => {
  let rules = styleMatch.rules;
  const render = () => <RuleEditor value={rules} onChange={r => { rules = r; app.update(render()); }} />;
  act(() => { app = create(render()); });
  assert.equal(app.root.findAll(n => n.type === ("TextInput" as any)).length, 5);
  act(() => find("TextInput", "Maximum overs per bowler · 0 = no restriction")[0].props.onChangeText("2"));
  assert.equal(rules.maxBowlerOvers, 2);
  tap("Extras settings"); assert.equal(app.root.findAll(n => n.type === ("TextInput" as any)).length, 2);
  tap("Credits settings"); assert.equal(app.root.findAll(n => n.type === ("Switch" as any)).length, 4);
  tap("Shots settings"); assert.equal(find("Switch", "Record wagon-wheel directions").length, 1);
});
test("event artwork yields to the enabled shot popup and expires while remaining in commentary history", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  act(() => { app = create(<LiveMatchScreen score={score()} index={0} />); });
  const next: Event[] = [...events, { type: "ball", kind: "run", runs: 6, boundary: true, shot: { x: 0.2, y: -0.7 } }];
  act(() => app.update(<LiveMatchScreen score={score(next)} index={0} />));
  assert.equal(find("Pressable", "Dismiss live event").length, 1);
  assert.equal(find("View", "Latest delivery: SIX!").length, 2);
  act(() => t.mock.timers.tick(3000));
  assert.equal(find("View", "Latest delivery: SIX!").length, 1, "Only the history artwork remains while the shot appears");
  assert.equal(find("Pressable", "Dismiss live event").length, 1);
  act(() => t.mock.timers.tick(3000));
  assert.equal(find("Pressable", "Dismiss live event").length, 0);
  assert.equal(find("View", "Latest delivery: SIX!").length, 1);
});
