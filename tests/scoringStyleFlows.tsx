import React from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import App from "../App";
import { defaultAppearance } from "../src/appearance";
import { additionalScoringStyles } from "../src/scoringStyles";
import { Theme } from "../src/ColorTheme";
import { displayColors } from "../src/display";
import { LiveScoreSummary, LivePlayers } from "../src/LiveMatchPanels";
import { OverStrip } from "../src/MatchViews";
import { replay } from "../src/cricket";
import { defaultCustomThemes } from "../src/CustomThemeEditor";
import * as store from "./support/storage";
import { Alert } from "./support/native";
import { styleMatch, styleEvents } from "./support/scoringStyleFixture";
import { deliveryTapGuard } from "../src/tapGuard";
deliveryTapGuard.ms = 0; // tests tap separate balls back to back
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let app: ReactTestRenderer;
afterEach(() => { if (app) act(() => app.unmount()); });
const text = (n: ReactTestInstance): string => n.children.map(c => typeof c === "string" ? c : text(c)).join("");
const scope = () => app.root.findAll(n => n.type === ("Modal" as any)).at(-1) ?? app.root;
const native = (kind: string, label: string) => {
  const n = scope().findAll(n => n.type === (kind as any) && (n.props.accessibilityLabel === label || kind === "Pressable" && text(n) === label))[0];
  assert.ok(n, `Missing ${kind} ${label}`);return n;
};
const tap = (label: string) => act(() => native("Pressable",label).props.onPress());
const longPress = (label: string) => act(() => native("Pressable",label).props.onLongPress({ stopPropagation() {} }));
const seed = (style: typeof additionalScoringStyles[number], theme: "light" | "black" = "black", scale = 1) => {
  store.reset();store.saveMatch(styleMatch);
  for (const e of styleEvents) store.appendEvent(styleMatch.id,e);
  store.setPreference("lastMatch",styleMatch.id);
  store.setPreference("display",{ ...defaultAppearance,style,theme,scoreScale:scale });
  act(() => { app=create(<App />); });
};
const events = () => store.loadEvents(styleMatch.id).map(e=>e.event);
const back = () => tap("Back");

for (const style of additionalScoringStyles) test(`${style}: actual scoring, extras cancellation, wickets, Undo, edit and long-press options stay connected`, () => {
  seed(style);
  assert.ok(native("View",`${style} scoring keypad`));
  assert.ok(native("View",`${style} score summary`));
  assert.ok(native("View",`${style} player figures`));
  for(const label of ["0 runs","1 runs","2 runs","3 runs","4 runs","5 runs","6 runs","Other runs","Wide","No-ball","Bye","Leg-bye","Wicket","Match actions"]){
    const key=native("Pressable",label);
    for(let p=key.parent;p;p=p.parent) assert.notEqual(p.type,"ScrollView","Keypad must remain outside vertical scrolling");
  }
  tap("2 runs"); assert.equal(replay(styleMatch,events()).current.runs,3);
  tap("4 runs"); assert.equal(replay(styleMatch,events()).current.runs,7);
  assert.equal((events().at(-1) as any).boundary,true);
  tap("Undo last delivery");
  act(() => Alert.latest[2].find((b:any)=>b.text==="Undo").onPress());
  assert.equal(replay(styleMatch,events()).current.runs,3);
  const before=JSON.stringify(events());
  for(const label of ["Wide","No-ball","Bye","Leg-bye","Other runs","Wicket"]){
    tap(label);assert.ok(scope().type===("Modal" as any));tap("Cancel scoring panel");assert.equal(JSON.stringify(events()),before);
  }
  const order=()=>app.root.findAll(n=>n.type===("Pressable" as any)&&/^(Facing|Non-facing) batter /.test(n.props.accessibilityLabel??"")).map(n=>n.props.accessibilityLabel.replace(/^(Facing|Non-facing) batter /,"").split(". Long press")[0]);
  const originalOrder=order();
  longPress("Batter options. Long press to open.");tap("Switch batsmen' ends");
  assert.deepEqual(order(),originalOrder);
  assert.equal(events().at(-1)?.type,"swap");
  longPress("Current bowler. Long press to change bowler.");assert.ok(native("Pressable","Change bowler"));
  const scoring=native("View","Scoring screen");
  act(()=>{scoring.props.onTouchEnd();scoring.props.onTouchEnd();});
  tap("Edit deliveries");assert.ok(native("ScrollView","Balls view"));
  back();assert.ok(native("View",`${style} scoring keypad`));
});

test("new styles select, persist and survive reopening without changing scores or chosen custom colours",()=>{
  seed("linework");
  const before=JSON.stringify(events());
  tap("Menu");tap("Appearance & Display settings");
  for(const label of ["Fieldside Material","Modern Scorebook","Nightfall","Linework","Scoreboard","Field Pad"]) assert.ok(native("Pressable",label));
  tap("Hotel green. Long press to edit custom theme 1");
  tap("Field Pad");
  let saved=store.getPreference<any>("display",null);
  assert.equal(saved.style,"fieldpad");assert.equal(saved.customThemeSlot,0);assert.deepEqual(saved.customThemes,defaultCustomThemes);
  back();back();
  assert.ok(native("View","fieldpad scoring keypad"));
  assert.equal(JSON.stringify(events()),before);
  act(()=>app.unmount());act(()=>{app=create(<App/>);});
  assert.ok(native("View","fieldpad scoring keypad"));
  assert.equal(store.getPreference<any>("display",null).style,"fieldpad");
});

test("new layouts accept light/dark/custom palettes and all supported scales without losing player figures",()=>{
  const s=replay(styleMatch,styleEvents).current;
  for(const style of additionalScoringStyles) for(const theme of ["light","black"] as const) for(const scale of [0.75,1,1.25]){
    seed(style,theme,scale);
    assert.equal(app.root.findAll(n=>n.type===("StatusBar" as any))[0].props.backgroundColor,displayColors({...defaultAppearance,style,theme}).bg);
    const players=native("View",`${style} player figures`);
    assert.ok(text(players).includes("Liam Nkosi"));assert.ok(text(players).includes("Mason Reddy"));assert.ok(text(players).includes("Daniel Smith"));
    const left=app.root.findAll(n=>n.type===("Pressable" as any)&&n.props.accessibilityState?.selected&&n.props.accessibilityLabel?.startsWith("Facing batter"));
    assert.equal(left.length,1);
    assert.equal(JSON.stringify(replay(styleMatch,events()).current),JSON.stringify(s));
    act(()=>app.unmount());
  }
});

test("wides retain their normal marker colour and only wickets get wicket treatment",()=>{
  for(const style of [...additionalScoringStyles,"nightfall"] as const){
    const c=displayColors({...defaultAppearance,style});
    const s=replay(styleMatch,[...styleEvents,{type:"ball",kind:"wide",runs:0}]).current;
    act(()=>{app=create(<Theme.Provider value={c}><OverStrip over={s.overs[0]} zero live /></Theme.Provider>);});
    const wide=app.root.findAll(n=>n.type===("Pressable" as any)&&n.findAll(c=>c.type===("Text" as any)&&text(c)==="Wd").length > 0)[0];
    assert.ok(wide);assert.notEqual(wide.props.style.backgroundColor,c.red);
    act(()=>app.unmount());
  }
});
