import { MatchStars, SeasonLeaders } from "../src/RecognitionViews";
import { Guide } from "../src/Guide";
import { defaultRules, Event, Match } from "../src/cricket";
import { DirectoryPanel } from "../src/DirectoryPanel";
import { directoryResponse, directoryData } from "./support/directoryService";
import { secureValues } from "./support/secureStore";
import { saveLogin, readSavedLogin, clearSavedLogin } from "../src/savedLogin";
import { RecentOvers, OverStrip } from "../src/MatchViews";
import { defaultAppearance } from "../src/appearance";
import { LiveScoreSummary } from "../src/LiveMatchPanels";
import { replay } from "../src/cricket";
import { SurfaceView } from "../src/Surface";
import { setBundledProject } from "./support/firebaseProject";
import React from "react";
import {
  act,
  create,
  ReactTestRenderer,
  ReactTestInstance,
} from "react-test-renderer";
import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import App from "../App";
import { AppText, AppTextInput, FontScale } from "../src/Typography";
import { StartupGate as RealStartupGate } from "../src/StartupGate";
import * as store from "./support/storage";
import { Alert } from "./support/native";
import { deliveryTapGuard } from "../src/tapGuard";
deliveryTapGuard.ms = 0; // tests tap separate balls back to back
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const text = (n: ReactTestInstance): string =>
  n.children.map((x) => (typeof x === "string" ? x : text(x))).join("");
let app: ReactTestRenderer;
afterEach(() => {
  if (app) {
    try {
      act(() => app.unmount());
    } catch {}
  }
});
function scope() {
  const modals = app.root.findAll((n) => n.type === ("Modal" as any));
  return modals.at(-1) ?? app.root;
}
function tap(label: string) {
  const buttons = scope().findAll(
    (n) =>
      n.type === ("Pressable" as any) &&
      (text(n) === label || n.props.accessibilityLabel === label),
  );
  assert.ok(buttons.length, `Missing button: ${label}`);
  assert.ok(!buttons[0].props.disabled, `Disabled button: ${label}`);
  act(() => {
    buttons[0].props.onPress();
  });
}
function input(label: string, value: string) {
  const field = scope().findAll(
    (n) =>
      n.type === ("TextInput" as any) && n.props.accessibilityLabel === label,
  )[0];
  assert.ok(field, `Missing field ${label}`);
  act(() => field.props.onChangeText(value));
}
function visible(label: string) {
  return (
    scope().findAll((n) => n.type === ("Text" as any) && text(n) === label)
      .length > 0
  );
}
function mount() {
  act(() => {
    app = create(<App />);
  });
}
function unmount() {
  act(() => app.unmount());
}
function seed() {
  store.reset();
  store.saveTeam({ id: "a", name: "School A", players: [] });
  store.saveTeam({ id: "b", name: "School B", players: [] });
}
function confirmSettings() {
  const toggle = scope().findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "I confirm these match settings",
  )[0];
  assert.ok(toggle);
  act(() => toggle.props.onValueChange(true));
}
function setup() {
  tap("Set up a match");
  tap("Home · Choose team");
  tap("School A");
  tap("Away · Choose team");
  tap("School B");
  tap("School A");
  confirmSettings();
  tap("Create match & choose openers");
  tap("Home 1");
  tap("Home 2");
  tap("Away 1");
}
test("UI flow: empty squads, quick score, cancel extras, wicket recovery, player rename, over prompt, theme persistence", () => {
  seed();
  mount();
  setup();
  const m = store.listMatches()[0];
  assert.ok(m);
  assert.equal(m.home.players.length, 11);
  tap("1");
  assert.equal(
    store.loadEvents(m.id).filter((x) => x.event.type === "ball").length,
    1,
  );
  tap("Wide");
  input("Runs", "2");
  tap("‹ Back");
  assert.equal(store.loadEvents(m.id).length, 2);
  tap("Wide");
  input("Runs", "2");
  tap("Confirm delivery");
  assert.equal(store.loadEvents(m.id).length, 3);
  tap("Wicket");
  tap("Confirm wicket");
  assert.ok(visible("Wicket saved. Choose the next batter to continue."));
  unmount();
  mount();
  assert.ok(visible("Wicket saved. Choose the next batter to continue."));
  // A newly added batter is immediately selectable and the selection survives restart.
  tap("+ Add player");
  input("Name · typing replaces selected text", "Jamie");
  tap("Save player name");
  tap("Jamie");
  tap("Open match menu");
  tap("Manage batting players");
  tap("Home 1");
  const field = scope().findAll(
    (n) =>
      n.type === ("TextInput" as any) &&
      n.props.accessibilityLabel === "Name · typing replaces selected text",
  )[0];
  assert.equal(field.props.selectTextOnFocus, true);
  input("Name · typing replaces selected text", "Alex");
  tap("Save player name");
  tap("‹ Back");
  for (let i = 0; i < 4; i++) tap("0");
  assert.ok(visible("Over complete · choose bowler"));
  tap("Away 2");
  tap("Undo");
  act(() => Alert.latest[2].find((b: any) => b.text === "Undo").onPress());
  // Removes the sixth ball AND dependent bowler choice; next ball will prompt again.
  assert.equal(
    store.loadEvents(m.id).filter((x) => x.event.type === "bowler").length,
    0,
  );
  tap("0");
  tap("Away 2");
  tap("Open match menu");
  tap("Match settings");
  tap("Display settings");
  tap("Charcoal");
  tap("‹ Back");
  tap("Open match menu");
  tap("Match settings");
  const toggle = scope().findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "Show dot balls as 0",
  )[0];
  act(() => toggle.props.onValueChange(false));
  unmount();
  mount();
  assert.deepEqual(store.getPreference("display", {}), {
    theme: "dark",
    style: "nightfall",
    accent: "teal",
    zero: false,
  });
  assert.ok(visible("•"));
  unmount();
});
test("UI flow: capped over settings save and cancel leave ball totals unchanged", () => {
  seed();
  mount();
  setup();
  const m = store.listMatches()[0];
  tap("Open match menu");
  tap("Match settings");
  input("Maximum total deliveries per over · 0 = no cap", "8");
  const toggle = scope().findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "Credit wide runs to batter",
  )[0];
  act(() => toggle.props.onValueChange(true));
  tap("Save match settings");
  for (let i = 0; i < 4; i++) {
    tap("Wide");
    tap("Confirm delivery");
  }
  for (let i = 0; i < 4; i++) tap("0");
  assert.ok(visible("Over complete · choose bowler"));
  tap("Away 2");
  const events = store.loadEvents(m.id);
  assert.equal(events.filter((e) => e.event.type === "ball").length, 8);
  tap("Open match menu");
  tap("Match settings");
  input("Wide penalty", "2");
  tap("‹ Back");
  assert.equal(store.loadEvents(m.id).length, events.length);
  unmount();
});

test("UI flow: hamburger defaults persist, require confirmation, and do not modify existing matches", () => {
  seed();
  mount();
  setup();
  const original = store.listMatches()[0];
  tap("‹ Back");
  tap("Open settings menu");
  tap("Default match settings");
  input("Default players per side", "8");
  input("Wickets per innings", "7");
  input("Overs per innings", "12");
  input("Maximum total deliveries per over · 0 = no cap", "8");
  tap("Tennis");
  const credit = scope().findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "Credit wide runs to batter",
  )[0];
  act(() => credit.props.onValueChange(true));
  tap("Save default match settings");
  tap("‹ Back");
  unmount();
  mount();
  tap("Set up a match");
  assert.ok(visible("12 overs · 6 counting balls per over · 7 wickets"));
  assert.ok(visible("8 players per side · Tennis ball"));
  const start = scope().findAll(
    (n) =>
      n.type === ("Pressable" as any) &&
      text(n) === "Create match & choose openers",
  )[0];
  assert.equal(start.props.disabled, true);
  tap("Home · Choose team");
  tap("School A");
  tap("Away · Choose team");
  tap("School B");
  tap("School A");
  tap("Review / change for this match");
  input("Overs per innings", "5");
  tap("Use these match settings");
  confirmSettings();
  tap("Create match & choose openers");
  const created = store.listMatches().find((m) => m.id !== original.id)!;
  assert.equal(created.rules.overs, 5);
  assert.equal(created.rules.maxDeliveries, 8);
  assert.equal(created.rules.creditWides, true);
  assert.equal(created.home.players.length, 8);
  assert.equal(store.getPreference<any>("matchDefaults", null).rules.overs, 12);
  assert.equal(
    store.listMatches().find((m) => m.id === original.id)!.rules.overs,
    20,
  );
  tap("‹ Back");
  tap("‹ Back"); // Close required player selection, then return home.
  tap("Open settings menu");
  tap("Default match settings");
  input("Overs per innings", "9");
  tap("‹ Back");
  tap("‹ Back");
  tap("Set up a match");
  assert.ok(visible("12 overs · 6 counting balls per over · 7 wickets"));
  unmount();
});

test("UI flow: school teams, initials placeholders, permanent profiles and age-group reuse across seasons", () => {
  seed();
  mount();
  tap("My Teams");
  tap("Create school team");
  tap("School · Select or add school");
  input("Search or type a new school", "Wartburg Kirchdorf School");
  tap("Save & select school");
  tap("Age group · Under 11");
  tap("Under 9");
  input("Season year", "2026");
  tap("Save team & open players");
  let lib = store.library();
  const school = lib.schools[0];
  assert.equal(school.initials, "WKS");
  let first = lib.teams.find((t) => t.schoolId === school.id)!;
  assert.equal(first.ageGroup, 9);
  assert.equal(first.customName, "");
  assert.equal(first.players.length, 11);
  assert.equal(first.players[0].name, "WKS 1");
  tap("Player WKS 1");
  tap("Edit WKS 1");
  input("Full name", "Alex Example");
  input("Date of birth · YYYY-MM-DD (optional if unknown)", "2017-12-31");
  tap("Save player profile");
  lib = store.library();
  const profile = lib.profiles.find((p) => p.fullName === "Alex Example")!;
  assert.ok(profile.id);
  assert.equal(
    lib.teams.find((t) => t.id === first.id)!.players[0].name,
    "Alex Example",
  );
  // Create another age-group/year squad from the same school's pool rather than making duplicate profiles.
  tap("‹ Back");
  tap("Create school team");
  tap("School · Select or add school");
  tap("Wartburg Kirchdorf School");
  input("Season year", "2027");
  tap("Save team & open players");
  tap("Add player");
  tap("Add from school player list");
  assert.ok(text(scope()).includes("Under 10"));
  const select = scope().findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "Select Alex Example",
  )[0];
  act(() => select.props.onValueChange(true));
  tap("Add selected players");
  lib = store.library();
  const second = lib.teams.find(
    (t) => t.schoolId === school.id && t.seasonYear === 2027,
  )!;
  assert.equal(second.players[0].profileId, profile.id);
  assert.equal(lib.profiles.length, 11);
  assert.equal(lib.schools.length, 1);
  unmount();
  mount();
  tap("My Teams");
  tap("Open team menu");
  tap("Player profiles");
  assert.ok(!text(scope()).includes(profile.id));
  assert.ok(!text(scope()).includes(profile.playerCode!));
  unmount();
});
test("UI flow: roster import previews conflicts and requires explicit confirmation", () => {
  seed();
  mount();
  tap("My Teams");
  tap("Open team menu");
  tap("Import / export / share lists");
  const file = {
    format: "boundary-school-rosters",
    version: 1,
    exportedAt: "2026-10-22T12:00:00Z",
    schools: [{ id: "s", name: "New School", initials: "NS" }],
    profiles: [
      {
        id: "p",
        schoolId: "s",
        fullName: "A Player",
        dateOfBirth: "2015-01-01",
        placeholder: false,
      },
    ],
    teams: [
      {
        id: "t",
        name: "New School · Under 11",
        schoolId: "s",
        ageGroup: 11,
        seasonYear: 2026,
        players: [{ id: "p", profileId: "p", name: "A Player" }],
      },
    ],
  };
  input("Or paste Boundary roster JSON", JSON.stringify(file));
  tap("Preview pasted roster");
  assert.equal(store.library().schools.length, 0);
  tap("Confirm roster import");
  assert.equal(store.library().profiles[0].fullName, "A Player");
  input(
    "Or paste Boundary roster JSON",
    JSON.stringify({
      ...file,
      profiles: [{ ...file.profiles[0], fullName: "Updated Player" }],
    }),
  );
  tap("Preview pasted roster");
  assert.ok(visible("Conflicting saved IDs: 1"));
  const toggle = scope().findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "Use incoming details for conflicting IDs",
  )[0];
  act(() => toggle.props.onValueChange(true));
  tap("Confirm roster import");
  assert.equal(store.library().profiles[0].fullName, "Updated Player");
  assert.equal(store.library().profiles[0].id, "p");
  unmount();
});

test("UI flow: create a school team from match selection and return with that team chosen", () => {
  seed();
  mount();
  tap("Set up a match");
  tap("Home · Choose team");
  tap("Create school team");
  tap("School · Select or add school");
  input("Search or type a new school", "North Hill Primary");
  tap("Save & select school");
  tap("Save team & open players");
  tap("Use this team for match");
  assert.ok(visible("Home · North Hill Primary · Under 11"));
  assert.equal(store.library().profiles.length, 11);
  unmount();
});

test("UI flow: existing team members can gain profiles without changing roster IDs", () => {
  seed();
  store.saveTeam({
    id: "a",
    name: "School A",
    players: [{ id: "original-member", name: "Old Player" }],
  });
  mount();
  tap("My Teams");
  tap("Open School A");
  tap("Open team menu");
  tap("Edit school / age group / team name");
  tap("School · Select or add school");
  input("Search or type a new school", "School A");
  tap("Save & select school");
  tap("Save team & open players");
  tap("Player Old Player");
  tap("Edit Old Player");
  input("Date of birth · YYYY-MM-DD (optional if unknown)", "2016-05-20");
  tap("Save player profile");
  const saved = store.listTeams().find((t) => t.id === "a")!;
  assert.equal(saved.players.length, 1);
  assert.equal(saved.players[0].id, "original-member");
  assert.equal(saved.players[0].profileId, store.library().profiles[0].id);
  unmount();
});

test("UI flow: batter names set facing, player blocks switch without retiring, and stats/scorecard use over records", () => {
  seed();
  mount();
  setup();
  const m = store.listMatches()[0];
  tap("4");
  tap("Face Home 2");
  tap("1");
  tap("Switch batters");
  tap("Switch facing batter · Home 1");
  tap("Home 3");
  let ev = store.loadEvents(m.id);
  assert.equal(ev.filter((x) => x.event.type === "ball").length, 2);
  assert.equal(ev.at(-1)!.event.type, "replaceBatter");
  tap("Switch batters");
  tap("Switch facing batter · Home 3");
  tap("Home 1");
  tap("Switch bowler");
  tap("Away 2");
  tap("Scorecard");
  assert.ok(visible("Bowling"));
  assert.ok(visible("Fall of wickets"));
  assert.ok(visible("Over record"));
  tap("‹ Back");
  tap("Stats");
  assert.ok(visible("Manhattan · runs per over"));
  assert.ok(visible("Run comparison"));
  tap("Wagon wheel");
  assert.ok(visible("Wagon wheel"));
  unmount();
});
test("UI flow: incoming timed-out incident is saved without adding a ball and can be undone", () => {
  seed();
  mount();
  setup();
  const m = store.listMatches()[0];
  tap("Wicket");
  tap("Confirm wicket");
  tap("Incoming batter timed out");
  tap("Player · Choose player");
  tap("Home 3");
  tap("Confirm incident");
  const events = store.loadEvents(m.id);
  assert.equal(events.filter((x) => x.event.type === "ball").length, 1);
  assert.equal(events.at(-1)!.event.type, "dismissal");
  tap("‹ Back");
  tap("Undo");
  act(() => Alert.latest[2].find((b: any) => b.text === "Undo").onPress());
  assert.equal(
    store.loadEvents(m.id).filter((x) => x.event.type === "dismissal").length,
    0,
  );
  unmount();
});

test("UI flow: sharing choices and backup restore preview preserve the current match", async () => {
  seed();
  mount();
  setup();
  tap("4");
  const original = store.listMatches()[0];
  const backup = store.snapshot(original.id);
  tap("2");
  tap("Open match menu");
  tap("Share & export match");
  assert.ok(visible("Full scorecard · PDF"));
  assert.ok(visible("Parent update · text"));
  assert.ok(visible("Match summary · PDF"));
  tap("‹ Back");
  tap("‹ Back");
  tap("Open settings menu");
  tap("Backup & restore");
  input("Or paste Boundary backup JSON", JSON.stringify(backup));
  await act(async () => {
    tap("Preview backup");
  });
  assert.ok(visible("Restore preview"));
  assert.equal(store.listMatches().length, 1);
  await act(async () => {
    tap("Confirm backup restore");
  });
  assert.equal(store.listMatches().length, 2);
  assert.equal(
    store.loadEvents(original.id).filter((x) => x.event.type === "ball").length,
    2,
  );
  unmount();
});

test("UI flow: early over cancellation, confirmation, bowler prompt, Undo and colour persistence", () => {
  seed();
  mount();
  setup();
  tap("2");
  const m = store.listMatches()[0];
  const strip = scope().findAll(
    (n) =>
      n.type === ("Pressable" as any) &&
      n.props.accessibilityLabel === "This Over · long-press to end over",
  )[0];
  assert.equal(strip.props.onPress, undefined);
  act(() => strip.props.onLongPress());
  assert.equal(Alert.latest[0], "End this over early?");
  assert.equal(
    store.loadEvents(m.id).filter((x) => x.event.type === "endOver").length,
    0,
  );
  act(() => Alert.latest[2].find((b: any) => b.text === "Cancel"));
  tap("More");
  tap("End over early");
  act(() => Alert.latest[2].find((b: any) => b.text === "End over").onPress());
  assert.ok(visible("Over complete · choose bowler"));
  tap("Away 2");
  tap("Undo");
  assert.equal(Alert.latest[0], "Reopen this over?");
  act(() => Alert.latest[2].find((b: any) => b.text === "Undo").onPress());
  assert.equal(
    store.loadEvents(m.id).filter((x) => x.event.type === "ball").length,
    1,
  );
  assert.equal(
    store.loadEvents(m.id).filter((x) => x.event.type === "endOver").length,
    0,
  );
  tap("Open match menu");
  tap("Match settings");
  tap("Display settings");
  tap("Black");
  tap("Violet");
  assert.deepEqual(store.getPreference("display", null), {
    theme: "black",
    style: "nightfall",
    accent: "purple",
    zero: true,
  });
  unmount();
  mount();
  tap("Open match menu");
  tap("Match settings");
  tap("Display settings");
  assert.ok(
    scope().findAll(
      (n) =>
        n.type === ("Pressable" as any) &&
        n.props.accessibilityLabel === "Black" &&
        n.props.accessibilityState?.selected,
    ).length,
  );
  assert.equal(store.getPreference<any>("display", null).accent, "purple");
  unmount();
});

test("startup screen shows the supplied logo, title and credit before opening the app", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let renderer: ReactTestRenderer;
  act(() => {
    renderer = create(
      <RealStartupGate>
        <React.Fragment>Scoring content</React.Fragment>
      </RealStartupGate>,
    );
  });
  const root = renderer!.root;
  assert.equal(
    root.findAll(
      (n) =>
        n.type === ("Image" as any) &&
        n.props.accessibilityLabel === "Boundary Cricket Scorer logo",
    ).length,
    1,
  );
  assert.ok(
    root.findAll(
      (n) => n.type === ("Text" as any) && text(n).includes("© J. Pickering"),
    ).length,
  );
  assert.equal(
    root.findAll(
      (n) =>
        n.type === ("Image" as any) &&
        n.props.accessibilityLabel === "Boundary Cricket Scorer title",
    ).length,
    1,
  );
  assert.equal(
    JSON.stringify(renderer!.toJSON()).includes("Scoring content"),
    false,
  );
  const titleImage = root.findAll(
    (n) =>
      n.type === ("Image" as any) &&
      n.props.accessibilityLabel === "Boundary Cricket Scorer title",
  )[0];
  const logoImage = root.findAll(
    (n) =>
      n.type === ("Image" as any) &&
      n.props.accessibilityLabel === "Boundary Cricket Scorer logo",
  )[0];
  assert.equal(titleImage.props.style.position, "absolute");
  assert.ok(titleImage.props.style.top < 60);
  assert.ok(
    root.findAll(
      (n) =>
        n.type === ("View" as any) &&
        n.props.style?.justifyContent === "center" &&
        n.findAll((x) => x === logoImage).length > 0,
    ).length,
  );
  assert.equal(logoImage.props.style.width, logoImage.props.style.height);
  act(() => t.mock.timers.tick(1499));
  assert.equal(
    JSON.stringify(renderer!.toJSON()).includes("Scoring content"),
    false,
  );
  act(() => t.mock.timers.tick(1));
  assert.equal(
    JSON.stringify(renderer!.toJSON()).includes("Scoring content"),
    true,
  );
  act(() => renderer!.unmount());
});

test("UI flow: optional wagon-wheel tap, cancel, Skip, save, Undo and Stats", () => {
  seed();
  mount();
  setup();
  tap("Open match menu");
  tap("Match settings");
  const toggle = scope().findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "Record wagon-wheel directions",
  )[0];
  act(() => toggle.props.onValueChange(true));
  tap("Save match settings");
  const m = store.listMatches()[0],
    balls = () => store.loadEvents(m.id).filter((e) => e.event.type === "ball");
  tap("1");
  assert.ok(visible("Shot direction"));
  assert.equal(balls().length, 0);
  tap("Cancel delivery");
  assert.equal(balls().length, 0);
  tap("1");
  tap("‹ Back");
  assert.equal(balls().length, 0);
  tap("2");
  tap("Skip direction & save ball");
  assert.equal(balls().length, 1);
  assert.equal((balls()[0].event as any).shot, undefined);
  tap("4");
  const field = scope().findAll(
    (n) =>
      n.type === ("View" as any) &&
      n.props.accessibilityLabel === "Choose shot direction on field",
  )[0];
  act(() =>
    field.props.onResponderGrant({
      nativeEvent: { locationX: 155, locationY: 80 },
    }),
  );
  tap("Confirm direction & save ball");
  assert.equal(balls().length, 2);
  assert.ok((balls()[1].event as any).shot);
  tap("Wagon wheel");
  assert.ok(visible("Wagon wheel"));
  assert.ok(visible("1 located shots · 4 bat runs"));
  tap("‹ Back");
  tap("Undo");
  act(() => Alert.latest[2].find((b: any) => b.text === "Undo").onPress());
  assert.equal(balls().length, 1);
  tap("0");
  assert.equal(balls().length, 2);
  assert.equal(visible("Shot direction"), false);
  unmount();
});

test("UI flow: optional profile details save with a friendly ID and career page", () => {
  seed();
  store.saveLibrary({
    schools: [{ id: "s", name: "School", initials: "WKS" }],
    profiles: [
      {
        id: "p",
        schoolId: "s",
        fullName: "Alex",
        dateOfBirth: null,
        placeholder: false,
      },
    ],
    teams: store.listTeams(),
  });
  mount();
  tap("My Teams");
  tap("Open team menu");
  tap("Player profiles");
  tap("Player Alex");
  tap("Edit Alex");
  assert.ok(visible("Player ID: wks-26-001"));
  assert.ok(visible("Playing role"));
  assert.ok(!visible("Playing details · optional"));
  tap("Batter");
  tap("Left hand bat");
  input("Shirt number · optional", "7");
  tap("Save player profile");
  const p = store.library().profiles[0];
  assert.equal(p.battingHand, "left");
  assert.deepEqual(p.roles, ["batter"]);
  assert.equal(p.shirtNumber, "7");
  assert.equal(p.playerCode, "wks-26-001");
  assert.equal(p.id, "p");
  unmount();
});

test("UI flow: dragging outside the larger green field stays unsaved until confirmation", () => {
  seed();
  mount();
  setup();
  tap("Open match menu");
  tap("Match settings");
  const toggle = scope().findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "Record wagon-wheel directions",
  )[0];
  act(() => toggle.props.onValueChange(true));
  tap("Save match settings");
  tap("4");
  const m = store.listMatches()[0],
    balls = () => store.loadEvents(m.id).filter((e) => e.event.type === "ball");
  const field = scope().findAll(
    (n) =>
      n.type === ("View" as any) &&
      n.props.accessibilityLabel === "Choose shot direction on field",
  )[0];
  const size = field.props.style.width,
    mid = size / 2,
    r = size * 0.44;
  assert.ok(size > 230);
  assert.equal(field.props.onStartShouldSetResponder(), true);
  assert.equal(field.props.onResponderTerminationRequest(), false);
  assert.ok(
    scope().findAll(
      (n) => n.type === ("Circle" as any) && n.props.fill === "#197C2C",
    ).length,
  );
  assert.equal(
    scope().findAll((n) => n.type === ("ScrollView" as any)).length,
    0,
  );
  act(() =>
    field.props.onResponderGrant({
      nativeEvent: { locationX: mid, locationY: mid },
    }),
  );
  act(() =>
    field.props.onResponderMove({
      nativeEvent: { locationX: mid + r * 2, locationY: mid - r * 0.5 },
    }),
  );
  assert.equal(balls().length, 0);
  tap("Confirm direction & save ball");
  const shot = (balls()[0].event as any).shot;
  assert.ok(Math.abs(Math.hypot(shot.x, shot.y) - 1) < 1e-12);
  assert.ok(shot.x < 0 && shot.y > 0);
  unmount();
});

test("UI flow: Match Actions ordering and wicket button colours stay consistent across themes", () => {
  seed();
  mount();
  setup();
  for (const theme of ["Light", "Mid-grey", "Charcoal", "Black"]) {
    tap("Open match menu");
    tap("Match settings");
    tap("Display settings");
    tap(theme);
    tap("‹ Back");
    const wicket = app.root.findAll(
      (n) => n.type === ("Pressable" as any) && text(n) === "Wicket",
    )[0];
    assert.equal(
      wicket.props.style({ pressed: false }).backgroundColor,
      "#AC2439",
    );
    assert.equal(
      wicket.findAll((n) => n.type === ("Text" as any))[0].props.style.color,
      "#FFFFFF",
    );
  }
  tap("1");
  tap("Open match menu");
  const actions = scope()
    .findAll((n) => n.type === ("Pressable" as any))
    .map(text)
    .filter((t) => t !== "‹ Back");
  assert.deepEqual(actions.slice(0, 5), [
    "Match settings",
    "Display settings",
    "Share & export match",
    "Backup & restore",
    "My Teams & player profiles",
  ]);
  assert.ok(!actions.includes("End over early"));
  tap("‹ Back");
  tap("More");
  const quick = scope()
    .findAll((n) => n.type === ("Pressable" as any))
    .map(text);
  assert.ok(!quick.includes("Match settings"));
  assert.deepEqual(quick.slice(-2), ["End over early", "End innings early"]);
  unmount();
});

test("UI flow: menu and scoring text sizes change independently, persist and reset", () => {
  seed();
  mount();
  setup();
  const wicket = () =>
    app.root.findAll(
      (n) => n.type === ("Pressable" as any) && text(n) === "Wicket",
    )[0];
  const wicketText = () =>
    wicket().findAll((n) => n.type === ("Text" as any))[0];
  assert.equal(wicketText().props.style.fontSize, 16);
  tap("Open match menu");
  tap("Match settings");
  tap("Display settings");
  tap("Decrease menu text size");
  tap("Decrease menu text size");
  tap("Decrease menu text size");
  assert.equal(store.getPreference<any>("display", null).menuScale, 0.85);
  assert.equal(wicketText().props.style.fontSize, 16);
  const menuTitle = scope().findAll(
    (n) => n.type === ("Text" as any) && text(n) === "Text size",
  )[0];
  assert.equal(menuTitle.props.style.fontSize, 18.7);
  tap("Increase scoring text size");
  tap("Increase scoring text size");
  assert.equal(wicketText().props.style.fontSize, 17.6);
  assert.equal(wicket().props.style({ pressed: false }).minHeight, 48);
  unmount();
  mount();
  assert.equal(wicketText().props.style.fontSize, 17.6);
  tap("Open match menu");
  tap("Match settings");
  tap("Display settings");
  assert.equal(
    scope().findAll(
      (n) => n.type === ("Text" as any) && text(n) === "Text size",
    )[0].props.style.fontSize,
    18.7,
  );
  tap("Reset both text sizes to 100%");
  assert.equal(wicketText().props.style.fontSize, 16);
  assert.equal(store.getPreference<any>("display", null).menuScale, 1);
  assert.equal(store.getPreference<any>("display", null).scoreScale, 1);
  unmount();
});

test("typography scales nested text once, keeps inheritance and sizes input text", () => {
  let r: ReactTestRenderer;
  act(() => {
    r = create(
      <FontScale.Provider value={0.85}>
        <AppText testID="outer" style={{ fontSize: 20, lineHeight: 24 }}>
          Outer <AppText testID="inherited">Inherited</AppText>
          <AppText testID="explicit" style={{ fontSize: 10 }}>
            Explicit
          </AppText>
        </AppText>
        <AppTextInput
          testID="input"
          style={{ fontSize: 18, minHeight: 50 }}
          value="Input"
        />
      </FontScale.Provider>,
    );
  });
  const native = (id: string, type: string) =>
    r!.root.findAll(
      (n) => n.type === (type as any) && n.props.testID === id,
    )[0];
  assert.equal(native("outer", "Text").props.style.fontSize, 17);
  assert.equal(native("outer", "Text").props.style.lineHeight, 20.4);
  assert.equal(native("inherited", "Text").props.style.fontSize, undefined);
  assert.equal(native("explicit", "Text").props.style.fontSize, 8.5);
  assert.equal(native("input", "TextInput").props.style.fontSize, 15.3);
  assert.equal(native("input", "TextInput").props.style.minHeight, 50);
  act(() => r!.unmount());
});

test("UI flow: live control publishes, pauses, resumes with the same link and queues offline removal without changing local scores", async () => {
  seed();
  store.setPreference("liveSchoolLinks", {
    "demo-test": { "team:a": "sch-abcdefgh", "team:b": "sch-bcdefghj" },
  });
  store.setPreference("liveConfig", savedAccountConfig);
  const prior = globalThis.fetch;
  let online = true;
  const writes: any[] = [];
  globalThis.fetch = (async (url: any, init: any) => {
    const directory = directoryResponse(url, init);
    if (directory) return directory;
    const u = String(url);
    if (u.includes(":signInWithPassword"))
      return Response.json({
        localId: "testuid",
        idToken: "fake-token",
        refreshToken: "fake-refresh",
        expiresIn: "3600",
      });
    if (init?.method === "PATCH") {
      if (!online) throw Error("offline");
      writes.push(JSON.parse(init.body));
      return Response.json({});
    }
    if (u.includes("updatedAt.json")) return Response.json(Date.now());
    return restoredAccountResponse(url, init);
  }) as typeof fetch;
  const broadcast = async (value: boolean) =>
    act(async () => {
      const sw = scope().findAll(
        (n) =>
          n.type === ("Switch" as any) &&
          n.props.accessibilityLabel === "Broadcast this match",
      )[0];
      assert.ok(sw);
      sw.props.onValueChange(value);
    });
  try {
    mount();
    setup();
    tap("4");
    const id = store.listMatches()[0].id;
    assert.equal(store.getPreference("livePublications", null), null);
    tap("Live status");
    assert.ok(visible("Log in or sign up"));
    tap("Log in or sign up");
    input("Account email", "trial@example.test");
    input("Account password", "fake-password");
    await act(async () => tap("Log in to account"));
    tap("‹ Back");
    tap("Live status");
    await broadcast(true);
    let r = store.getPreference<any>("livePublications", {})[id];
    assert.ok(r.lastSent);
    const code = r.shortCode;
    assert.ok(visible("Live · up to date"));
    assert.ok(!visible("Firebase configuration"));
    await broadcast(false);
    r = store.getPreference<any>("livePublications", {})[id];
    assert.equal(r.paused, true);
    assert.equal(r.pauseAcknowledged, true);
    tap("‹ Back");
    tap("2");
    tap("Live status");
    assert.ok(visible("Paused"));
    await broadcast(true);
    r = store.getPreference<any>("livePublications", {})[id];
    assert.equal(r.shortCode, code);
    assert.equal(r.paused, false);
    const before = JSON.stringify(store.loadEvents(id));
    online = false;
    await act(async () => tap("Remove this match from website"));
    assert.equal(
      store.getPreference<any>("livePublications", {})[id].removePending,
      true,
    );
    assert.equal(JSON.stringify(store.loadEvents(id)), before);
    online = true;
    await act(async () => tap("Retry removing match online"));
    assert.equal(
      store.getPreference<any>("livePublications", {})[id].removePending,
      false,
    );
    assert.ok(
      writes.some((w) =>
        Object.values(w).some((v: any) => v?.broadcastPaused === true),
      ),
    );
    assert.ok(
      !store.snapshot().preferences.some((p) => p.key.startsWith("live")),
    );
  } finally {
    unmount();
    globalThis.fetch = prior;
  }
});

test("UI flow: changing to the bundled connection archives sharing state without changing cricket data", async () => {
  seed();
  const previous = {
    apiKey: "public-api-key-test-123456789",
    projectId: "boundary-old",
    databaseURL: "https://boundary-old.firebaseio.com",
    siteURL: "https://boundary-old.web.app",
  };
  const next = {
    ...previous,
    projectId: "boundary-new",
    databaseURL: "https://boundary-new.firebaseio.com",
  };
  store.setPreference("liveConfig", previous);
  store.setPreference("livePublications", {
    old: {
      id: "old-public-id",
      project: previous.projectId,
      enabled: true,
      initials: true,
      removePending: true,
    },
  });
  setBundledProject(next);
  try {
    mount();
    setup();
    tap("4");
    const before = JSON.stringify(store.snapshot().matches);
    tap("Open match menu");
    tap("Live score for parents");
    tap("Connection settings & troubleshooting");
    await act(async () => {
      tap("Use updated live-score connection");
    });
    assert.equal(
      store.getPreference<any>("liveConfig", null).projectId,
      next.projectId,
    );
    assert.deepEqual(store.getPreference("livePublications", null), {});
    const archive = store.getPreference<any[]>("livePreviousProjects", []);
    assert.equal(archive[0].records.old.id, "old-public-id");
    assert.equal(JSON.stringify(store.snapshot().matches), before);
    assert.equal(
      scope().findAll(
        (n) =>
          n.type === ("TextInput" as any) &&
          n.props.accessibilityLabel === "Firebase project ID",
      )[0].props.value,
      next.projectId,
    );
    unmount();
  } finally {
    setBundledProject(null);
  }
});

test("UI flow: long-press match menu and delete confirmation cancel safely, then delete only the selected match", () => {
  seed();
  mount();
  setup();
  tap("4");
  const m = store.listMatches()[0];
  store.saveMatch({ ...m, id: "other-match", date: "2026-11-01" });
  store.setPreference("livePublications", {
    [m.id]: {
      id: "online-score",
      project: "boundary-test",
      enabled: true,
      initials: true,
    },
  });
  tap("‹ Back");
  tap("Open match");
  const hold = () => {
    const row = scope().findAll(
      (n) =>
        n.type === ("Pressable" as any) &&
        n.props.accessibilityLabel ===
          `${m.home.name} vs ${m.away.name} · ${m.date}`,
    )[0];
    assert.ok(row?.props.onLongPress);
    act(() => row.props.onLongPress());
  };
  hold();
  assert.equal(Alert.latest[0], "Match options");
  assert.equal(store.listMatches().length, 2);
  // Dismissing the options menu does nothing.
  act(() => Alert.latest[2].find((b: any) => b.text === "Cancel").onPress?.());
  hold();
  act(() =>
    Alert.latest[2].find((b: any) => b.text === "Delete match").onPress(),
  );
  assert.equal(Alert.latest[0], "Delete this match?");
  assert.equal(store.loadEvents(m.id).length, 2);
  act(() => Alert.latest[2].find((b: any) => b.text === "Cancel").onPress?.());
  assert.equal(store.listMatches().length, 2);
  hold();
  act(() =>
    Alert.latest[2].find((b: any) => b.text === "Delete match").onPress(),
  );
  act(() =>
    Alert.latest[2].find((b: any) => b.text === "Delete match").onPress(),
  );
  assert.deepEqual(
    store.listMatches().map((x) => x.id),
    ["other-match"],
  );
  assert.equal(store.loadEvents(m.id).length, 0);
  assert.equal(
    store.getPreference<any>("livePublications", {})[m.id].removePending,
    true,
  );
  tap("Open match");
  assert.equal(
    scope().findAll(
      (n) => n.type === ("Pressable" as any) && !!n.props.onLongPress,
    ).length,
    1,
  );
  unmount();
  mount();
  assert.equal(store.listMatches().length, 1);
  unmount();
});

test("UI flow: three independent styles, five themes and eight accents persist without changing cricket data", () => {
  seed();
  mount();
  setup();
  tap("4");
  const before = JSON.stringify(store.snapshot().matches);
  tap("Open match menu");
  tap("Display settings");
  assert.equal(
    scope().findAll(
      (n) =>
        n.type === ("Switch" as any) &&
        n.props.accessibilityLabel === "Advanced colours",
    ).length,
    0,
  );
  for (const style of ["Fieldside Material", "Modern Scorebook", "Nightfall"]) {
    tap(style);
    tap("Black");
    tap("Teal");
    assert.equal(JSON.stringify(store.snapshot().matches), before);
  }
  const original = JSON.stringify(store.getPreference("display", {}));
  unmount();
  mount();
  assert.equal(JSON.stringify(store.getPreference("display", {})), original);
  tap("Open match menu");
  tap("Display settings");
  tap("Light");
  tap("Cobalt");
  tap("Modern Scorebook");
  assert.equal(store.getPreference<any>("display", {}).theme, "light");
  assert.equal(store.getPreference<any>("display", {}).accent, "blue");
  assert.equal(store.getPreference<any>("display", {}).style, "scorebook");
});

test("UI flow: scoring sheets leave the match visible and keep confirmation outside the scroller", () => {
  seed();
  mount();
  setup();
  assert.ok(visible("SA vs SB"));
  const m = store.listMatches()[0];
  tap("Wide");
  input("Runs", "2");
  const modal = app.root.findAll((n) => n.type === ("Modal" as any)).at(-1)!;
  assert.equal(modal.props.transparent, true);
  const confirm = scope().findAll(
    (n) =>
      n.type === ("Pressable" as any) &&
      n.props.accessibilityLabel === "Confirm delivery",
  )[0];
  for (let parent = confirm.parent; parent; parent = parent.parent)
    assert.notEqual(parent.type, "ScrollView");
  tap("Cancel scoring panel");
  assert.equal(store.loadEvents(m.id).length, 1);
  tap("Wide");
  input("Runs", "2");
  tap("Confirm delivery");
  assert.equal((store.loadEvents(m.id).at(-1)!.event as any).runs, 2);
  tap("Open match menu");
  tap("Match settings");
  assert.ok(
    scope().findAll(
      (n) =>
        n.type === ("Switch" as any) &&
        n.props.accessibilityLabel === "Show dot balls as 0",
    ).length,
  );
  tap("Display settings");
  assert.equal(
    scope().findAll(
      (n) =>
        n.type === ("Switch" as any) &&
        n.props.accessibilityLabel === "Show dot balls as 0",
    ).length,
    0,
  );
});

test("UI flow: format presets need fresh confirmation and custom overs preserve other choices", () => {
  seed();
  mount();
  tap("Set up a match");
  tap("Home · Choose team");
  tap("School A");
  tap("Away · Choose team");
  tap("School B");
  tap("School A");
  tap("T10");
  input("Custom overs per innings", "12");
  tap("Match presets information");
  assert.ok(visible("Match presets"));
  tap("Close information");
  confirmSettings();
  tap("Create match & choose openers");
  assert.equal(store.listMatches()[0].rules.overs, 12);
  assert.equal(store.listMatches()[0].rules.ballsPerOver, 6);
});

test("surface-aware text and inputs switch independently on mixed light and dark custom surfaces", () => {
  let r: ReactTestRenderer;
  act(() => {
    r = create(
      <SurfaceView style={{ backgroundColor: "#000000" }}>
        <AppText accessibilityLabel="dark surface" style={{ color: "#000000" }}>
          Dark
        </AppText>
        <SurfaceView style={{ backgroundColor: "#FFFFFF" }}>
          <AppText
            accessibilityLabel="light surface"
            style={{ color: "#FFFFFF" }}
          >
            Light
          </AppText>
          <AppTextInput
            accessibilityLabel="light input"
            style={{ backgroundColor: "#FFFFFF", color: "#FFFFFF" }}
          />
        </SurfaceView>
      </SurfaceView>,
    );
  });
  assert.equal(
    r!.root.findAll(
      (n) =>
        n.type === ("Text" as any) &&
        n.props.accessibilityLabel === "dark surface",
    )[0].props.style.color,
    "#FFFFFF",
  );
  assert.equal(
    r!.root.findAll(
      (n) =>
        n.type === ("Text" as any) &&
        n.props.accessibilityLabel === "light surface",
    )[0].props.style.color,
    "#000000",
  );
  assert.equal(
    r!.root.findAll(
      (n) =>
        n.type === ("TextInput" as any) &&
        n.props.accessibilityLabel === "light input",
    )[0].props.style.color,
    "#000000",
  );
  act(() => r!.unmount());
});

test("UI flow: batter selection, extras cancellation and Undo work in every layout style", () => {
  seed();
  mount();
  setup();
  tap("4");
  const match = store.listMatches()[0];
  for (const style of ["Fieldside Material", "Modern Scorebook", "Nightfall"]) {
    tap("Open match menu");
    tap("Display settings");
    tap(style);
    tap("Black");
    tap("Teal");
    tap("‹ Back");
    tap("Face Home 2");
    tap("Wide");
    input("Runs", "2");
    tap("Cancel scoring panel");
    tap("1");
    tap("Undo");
    act(() => Alert.latest[2].find((b: any) => b.text === "Undo").onPress());
    const events = store.loadEvents(match.id).map((x) => x.event);
    const state = replay(match, events);
    assert.equal(state.current.runs, 4);
    assert.equal(
      state.current.striker,
      state.match.home.players.find((p) => p.name === "Home 2")?.id,
    );
  }
});

test("UI flow: wicket and shot panels expand below the score, leaving other sheets compact", () => {
  seed();
  mount();
  setup();
  const match = store.listMatches()[0];
  act(() => app.root.findByType(LiveScoreSummary).props.onBottom(240));
  const panelHeight = () =>
    scope().findAll((n) => n.type === ("SafeAreaView" as any))[0].props.style
      .height;
  tap("Wicket");
  assert.equal(panelHeight(), 480);
  tap("Cancel scoring panel");
  tap("Wide");
  assert.ok(panelHeight() <= 396);
  tap("Cancel scoring panel");
  tap("Open match menu");
  tap("Match settings");
  const wagon = scope().findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "Record wagon-wheel directions",
  )[0];
  assert.ok(wagon);
  act(() => wagon.props.onValueChange(true));
  tap("Save match settings");
  const before = store.loadEvents(match.id).length;
  tap("3");
  assert.equal(panelHeight(), 480);
  assert.ok(!text(scope()).includes("batting hand unknown"));
  assert.ok(!text(scope()).includes("bat runs"));
  tap("Cancel delivery");
  assert.equal(store.loadEvents(match.id).length, before);
});

test("UI flow: controls and current over stay outside scrolling information at every scale and style", () => {
  for (const style of ["nightfall", "fieldside", "scorebook"] as const) {
    for (const scale of [0.75, 0.85, 0.95, 1, 1.25]) {
      seed();
      store.setPreference("display", {
        ...defaultAppearance,
        style,
        scoreScale: scale,
      });
      mount();
      setup();
      tap("4");
      tap("1");
      const m = store.listMatches()[0],
        before = JSON.stringify(store.loadEvents(m.id));
      const dock = app.root.findAll(
        (n) =>
          n.type === ("View" as any) &&
          n.props.accessibilityLabel === "Pinned scoring controls",
      )[0];
      assert.equal(dock.props.style.flexShrink, 0);
      const tabs = app.root.findAll(
        (n) =>
          n.type === ("View" as any) &&
          n.props.accessibilityLabel === "Match tabs",
      )[0];
      assert.ok(tabs);
      assert.equal(tabs.props.style.flexShrink, 0);
      for (let parent = tabs.parent; parent; parent = parent.parent)
        assert.notEqual(parent.type, "ScrollView");
      assert.equal(
        tabs.findAll(
          (n) =>
            n.type === ("Pressable" as any) &&
            n.props.accessibilityRole === "tab",
        ).length,
        5,
      );

      const assertFixed = (n: ReactTestInstance) => {
        for (let parent = n.parent; parent; parent = parent.parent) {
          assert.ok(
            parent.type !== ("ScrollView" as any) || parent.props.horizontal,
            "Control was placed in a vertical scroller",
          );
        }
      };
      for (const label of [
        "0 runs",
        "1 runs",
        "2 runs",
        "3 runs",
        "4 runs",
        "6 runs",
        "Wide",
        "No-ball",
        "Bye",
        "Leg-bye",
        "Wicket",
        "Other runs",
        "Undo",
        "More",
      ]) {
        const button = dock.findAll(
          (n) =>
            n.type === ("Pressable" as any) &&
            n.props.accessibilityLabel === label,
        )[0];
        assert.ok(button, `Missing fixed control ${label}`);
        assertFixed(button);
      }
      const live = app.root.findAllByType(OverStrip).find((n) => n.props.live)!;
      assertFixed(live);
      assert.equal(live.props.over.deliveries.length, 2);
      const balls = live.findAll(
        (n) => n.type === ("ScrollView" as any) && n.props.horizontal,
      )[0];
      assert.equal(balls.props.style.flexShrink, 0);
      assert.ok(balls.props.style.minHeight >= 16 * scale + 12);
      const viewport = app.root.findAll(
        (n) =>
          n.type === ("ScrollView" as any) &&
          n.props.accessibilityLabel === "Scoring information",
      )[0];
      assert.equal(viewport.props.style.minHeight, 0);
      assert.equal(viewport.props.style.flex, 1);
      assert.ok(
        !viewport.findAll(
          (n) =>
            n.type === ("Pressable" as any) &&
            n.props.accessibilityLabel === "Wicket",
        ).length,
      );
      act(() =>
        viewport.props.onLayout({ nativeEvent: { layout: { height: 220 } } }),
      );
      const current = () =>
        app.root
          .findAllByType(RecentOvers)
          .find((n) => n.props.showLive !== false)!;
      act(() =>
        viewport.props.onScroll({ nativeEvent: { contentOffset: { y: 48 } } }),
      );
      assert.equal(
        app.root.findByType(LiveScoreSummary).props.scrollOffset,
        48,
      );
      assert.equal(current().props.scrollOffset, 220);
      const wicketText = dock.findAll(
        (n) => n.type === ("Text" as any) && text(n) === "Wicket",
      )[0];
      assert.equal(wicketText.props.numberOfLines, 1);
      assert.equal(wicketText.props.adjustsFontSizeToFit, true);
      assert.equal(JSON.stringify(store.loadEvents(m.id)), before);
      unmount();
    }
  }
});

test("UI flow: Nightfall boundaries sit beside the score and retain both batters' figures", () => {
  seed();
  mount();
  setup();
  tap("4");
  tap("6");
  tap("2");
  const tile = app.root.findAll(
    (n) =>
      n.type === ("Pressable" as any) &&
      n.props.accessibilityLabel === "Face Home 1",
  )[0];
  const boundaries = tile.findAll(
    (n) =>
      n.type === ("View" as any) &&
      n.props.accessibilityLabel === "1 fours, 1 sixes",
  )[0];
  assert.ok(boundaries);
  let row = boundaries.parent!;
  while (row.parent && !Array.isArray(row.props.style)) row = row.parent;
  assert.equal(row.props.style[1].justifyContent, "space-between");
  assert.ok(text(row).includes("12"));
  tap("Face Home 2");
  const state = replay(
    store.listMatches()[0],
    store.loadEvents(store.listMatches()[0].id).map((x) => x.event),
  );
  assert.equal(state.current.runs, 12);
  assert.equal(state.current.batters[state.current.nonStriker!].fours, 1);
  assert.equal(state.current.batters[state.current.nonStriker!].sixes, 1);
});

test("UI flow: team deletion requires confirmation and preserves saved matches and reusable profiles", () => {
  seed();
  mount();
  setup();
  tap("4");
  const m = store.listMatches()[0];
  const savedMatch = JSON.stringify(m),
    savedEvents = JSON.stringify(store.loadEvents(m.id));
  const library = store.library();
  act(() =>
    store.saveLibrary({
      ...library,
      schools: [
        ...library.schools,
        { id: "keep-school", name: "Keep School", initials: "KS" },
      ],
      profiles: [
        ...library.profiles,
        {
          id: "keep-player",
          schoolId: "keep-school",
          fullName: "Saved Player",
          dateOfBirth: null,
          placeholder: false,
        },
      ],
    }),
  );
  tap("‹ Back");
  tap("My Teams");
  tap("Open School A");
  tap("Open team menu");
  tap("Delete team");
  assert.equal(Alert.latest[0], "Delete team?");
  assert.ok(Alert.latest[1].includes("School A"));
  assert.ok(store.listTeams().some((t) => t.id === "a"));
  const cancel = Alert.latest[2].find((b: any) => b.style === "cancel");
  act(() => cancel.onPress?.());
  assert.ok(store.listTeams().some((t) => t.id === "a"));
  tap("Delete team");
  act(() => Alert.latest[2].find((b: any) => b.text === "Delete").onPress());
  assert.ok(!store.listTeams().some((t) => t.id === "a"));
  assert.ok(store.listTeams().some((t) => t.id === "b"));
  assert.ok(!visible("Open School A"));
  assert.equal(JSON.stringify(store.listMatches()[0]), savedMatch);
  assert.equal(JSON.stringify(store.loadEvents(m.id)), savedEvents);
  assert.ok(store.library().profiles.some((p) => p.id === "keep-player"));
  assert.ok(store.library().schools.some((p) => p.id === "keep-school"));
  unmount();
  mount();
  tap("My Teams");
  assert.ok(!visible("Open School A"));
  assert.ok(visible("School B"));
});

test("UI flow: the over strip requires a long press and confirmation, and supports accessibility activation", () => {
  seed();
  mount();
  setup();
  const strip = () =>
    scope().findAll(
      (n) =>
        n.type === ("Pressable" as any) &&
        n.props.accessibilityLabel === "This Over · long-press to end over",
    )[0];
  assert.equal(strip().props.onLongPress, undefined);
  assert.equal(strip().props.accessibilityState.disabled, true);
  tap("2");
  const m = store.listMatches()[0],
    before = JSON.stringify(store.loadEvents(m.id));
  assert.ok(!visible("End over"));
  assert.equal(strip().props.onPress, undefined);
  act(() => strip().props.onLongPress());
  assert.equal(Alert.latest[0], "End this over early?");
  assert.equal(JSON.stringify(store.loadEvents(m.id)), before);
  act(() => Alert.latest[2].find((b: any) => b.text === "Cancel").onPress?.());
  assert.equal(JSON.stringify(store.loadEvents(m.id)), before);
  act(() =>
    strip().props.onAccessibilityAction({
      nativeEvent: { actionName: "activate" },
    }),
  );
  assert.equal(Alert.latest[0], "End this over early?");
  act(() => Alert.latest[2].find((b: any) => b.text === "End over").onPress());
  assert.equal(
    store.loadEvents(m.id).filter((x) => x.event.type === "endOver").length,
    1,
  );
  assert.ok(visible("Over complete · choose bowler"));
});

test("UI flow: match-settings information icons share a row with their own headings and close normally", () => {
  seed();
  mount();
  setup();
  tap("Open match menu");
  tap("Match settings");
  for (const title of [
    "Scoring options",
    "Over & innings limits",
    "Extras & balls",
    "Junior batter credit",
  ]) {
    const icon = scope().findAll(
      (n) =>
        n.type === ("Pressable" as any) &&
        n.props.accessibilityLabel === title + " information",
    )[0];
    assert.ok(icon);
    let row = icon.parent!;
    while (row.parent && row.props.style?.flexDirection !== "row")
      row = row.parent;
    assert.equal(row.props.style.flexDirection, "row");
    assert.ok(text(row).includes(title));
    tap(title + " information");
    assert.ok(visible(title));
    tap("Close information");
  }
});

function managedLibrary() {
  store.reset();
  store.saveLibrary({
    schools: [
      { id: "s", name: "Alpha School", initials: "AS" },
      { id: "z", name: "Zebra School", initials: "ZS" },
      { id: "b", name: "Beta School", initials: "BS" },
    ],
    profiles: [
      {
        id: "P-long-internal-A",
        schoolId: "s",
        fullName: "Alex",
        dateOfBirth: null,
        placeholder: false,
      },
      {
        id: "P-long-internal-B",
        schoolId: "s",
        fullName: "Bob",
        dateOfBirth: null,
        placeholder: false,
      },
      {
        id: "other-player",
        schoolId: "b",
        fullName: "Casey",
        dateOfBirth: null,
        placeholder: false,
      },
    ],
    teams: [
      {
        id: "a11",
        name: "Alpha duplicated title u11",
        schoolId: "s",
        ageGroup: 11,
        seasonYear: 2026,
        group: "own",
        players: [
          {
            id: "P-long-internal-A",
            profileId: "P-long-internal-A",
            name: "Alex",
          },
          {
            id: "P-long-internal-B",
            profileId: "P-long-internal-B",
            name: "Bob",
          },
        ],
      },
      {
        id: "a13",
        name: "Alpha u13",
        schoolId: "s",
        ageGroup: 13,
        group: "own",
        players: [],
      },
      { id: "z", name: "Zebra", schoolId: "z", ageGroup: 11, players: [] },
      {
        id: "b",
        name: "Beta",
        schoolId: "b",
        ageGroup: 11,
        group: "other",
        players: [
          { id: "other-player", profileId: "other-player", name: "Casey" },
        ],
      },
    ],
  });
}
test("UI flow: compact team rows are sorted, selectable, split into My and Other Teams and managed from the header menu", () => {
  managedLibrary();
  mount();
  tap("My Teams");
  assert.ok(!visible("‹ My Teams"));
  assert.ok(!visible("Player profiles"));
  assert.ok(!visible("Import / export / share lists"));
  const rows = scope().findAll(
    (n) =>
      n.type === ("Pressable" as any) &&
      /^Open (Alpha|Zebra)/.test(n.props.accessibilityLabel ?? ""),
  );
  assert.deepEqual(rows.map(text), [
    "Alpha School - u112 players",
    "Alpha School - u130 players",
    "Zebra School - u110 players",
  ]);
  tap("Open Alpha duplicated title u11");
  assert.ok(!text(scope()).includes("P-long-internal"));
  assert.ok(!visible("Edit Alex"));
  tap("Player Alex");
  assert.ok(visible("Matches"));
  assert.ok(visible("View profile"));
  tap("Open team menu");
  tap("Move to Other Teams");
  assert.equal(store.listTeams().find((t) => t.id === "a11")!.group, "other");
  assert.ok(!visible("Alpha School - u11"));
  tap("‹ Back");
  tap("Teams");
  tap("Other Teams");
  assert.ok(visible("Alpha School - u11"));
  assert.ok(visible("Beta School - u11"));
});
test("UI flow: captain changes require approval, survive reopen, and clear when the captain is deleted from the team", () => {
  managedLibrary();
  mount();
  tap("My Teams");
  tap("Open Alpha duplicated title u11");
  tap("Player Alex");
  tap("Captain");
  assert.equal(
    store.listTeams().find((t) => t.id === "a11")!.captainId,
    "P-long-internal-A",
  );
  tap("Player Bob");
  tap("Captain");
  assert.equal(Alert.latest[0], "Change captain?");
  assert.ok(
    Alert.latest[1].includes("Alex") && Alert.latest[1].includes("Bob"),
  );
  assert.equal(
    store.listTeams().find((t) => t.id === "a11")!.captainId,
    "P-long-internal-A",
  );
  act(() => Alert.latest[2].find((b: any) => b.text === "Cancel").onPress?.());
  tap("Captain");
  act(() =>
    Alert.latest[2].find((b: any) => b.text === "Change captain").onPress(),
  );
  unmount();
  mount();
  tap("My Teams");
  tap("Open Alpha duplicated title u11");
  assert.ok(visible("2. Bob (C)"));
  tap("Player Bob");
  tap("Remove Bob from team");
  assert.equal(Alert.latest[0], "Delete player from team?");
  assert.equal(
    store.listTeams().find((t) => t.id === "a11")!.players.length,
    2,
  );
  act(() => Alert.latest[2].find((b: any) => b.text === "Delete").onPress());
  const team = store.listTeams().find((t) => t.id === "a11")!;
  assert.equal(team.captainId, undefined);
  assert.equal(team.players.length, 1);
  assert.ok(store.library().profiles.some((p) => p.fullName === "Bob"));
});
test("UI flow: profiles expand to overview and completed-match statistics, show choices without a disclosure and can be archived", () => {
  managedLibrary();
  mount();
  tap("My Teams");
  tap("Open Alpha duplicated title u11");
  tap("Player Alex");
  tap("View profile Alex");
  assert.ok(visible("Completed matches"));
  tap("Statistics");
  assert.ok(visible("Career statistics"));
  const live = scope().findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "Include matches in progress",
  )[0];
  assert.equal(live.props.value, false);
  tap("Edit Alex");
  assert.ok(visible("Playing role"));
  assert.ok(!visible("Playing details · optional"));
  tap("All-rounder");
  tap("Left hand bat");
  tap("Right arm");
  tap("Off spin");
  tap("Save player profile");
  const p = store.library().profiles.find((p) => p.fullName === "Alex")!;
  assert.deepEqual(p.roles, ["batter", "bowler"]);
  assert.equal(p.battingHand, "left");
  assert.equal(p.bowlingStyle, "offSpin");
  tap("‹ Back");
  tap("‹ Back");
  tap("Open team menu");
  tap("Player profiles");
  tap("Player Alex");
  tap("Delete player Alex");
  assert.equal(Alert.latest[0], "Delete player?");
  act(() => Alert.latest[2].find((b: any) => b.text === "Delete").onPress());
  assert.ok(
    store.library().profiles.find((p) => p.fullName === "Alex")!.archived,
  );
  assert.ok(!text(scope()).includes("Alex"));
  assert.ok(
    !store
      .listTeams()
      .find((t) => t.id === "a11")!
      .players.some((p) => p.name === "Alex"),
  );
});

test("UI flow: editing a team's group immediately changes its move-menu action", () => {
  managedLibrary();
  mount();
  tap("My Teams");
  tap("Open Alpha duplicated title u11");
  tap("Open team menu");
  tap("Edit school / age group / team name");
  tap("Other Teams");
  tap("Save team & open players");
  assert.equal(store.listTeams().find((t) => t.id === "a11")!.group, "other");
  tap("Open team menu");
  assert.ok(visible("Move to My Teams"));
  tap("Move to My Teams");
  assert.equal(store.listTeams().find((t) => t.id === "a11")!.group, "own");
  assert.ok(visible("Alpha School - u11"));
});

test("UI flow: signup verifies email before complimentary publishing; refreshing activates access without saving credentials", async () => {
  seed();
  store.setPreference("liveConfig", {
    apiKey: "public-test-api-key-123456789",
    projectId: "demo-test",
    databaseURL: "https://demo-test-default-rtdb.firebaseio.com",
    siteURL: "https://demo-test.web.app",
  });
  const originalFetch = globalThis.fetch,
    requests: { url: string; body: any }[] = [];
  let verified = false;
  globalThis.fetch = (async (url: any, init: any) => {
    const directory = directoryResponse(url, init);
    if (directory) return directory;
    const u = String(url),
      body = init.body
        ? JSON.parse(
            String(init.body).startsWith("grant_type")
              ? "{}"
              : String(init.body),
          )
        : null;
    requests.push({ url: u, body });
    if (u.includes(":signUp"))
      return Response.json({
        localId: "testuid",
        idToken: "fake-id-token",
        refreshToken: "fake-refresh-token",
        expiresIn: "3600",
      });
    if (u.includes(":lookup"))
      return Response.json({
        users: [
          {
            localId: "testuid",
            email: "trial@example.test",
            emailVerified: verified,
          },
        ],
      });
    if (u.includes("securetoken"))
      return Response.json({
        user_id: "testuid",
        id_token: "fake-new-token",
        refresh_token: "fake-next-refresh",
        expires_in: "3600",
      });
    if (u.includes("/accessPolicy/")) return Response.json(true);
    if (u.includes("/approvedScorers/")) return Response.json(false);
    if (u.includes("/memberships/")) return Response.json(null);
    return Response.json({});
  }) as typeof fetch;
  try {
    mount();
    await act(async () => {});
    tap("Log in or sign up");
    tap("Sign up");
    input("Account email", "trial@example.test");
    input("Account password", "fake-private-password");
    input("Confirm account password", "mismatch");
    await act(async () => tap("Create account"));
    assert.ok(visible("The passwords do not match."));
    assert.equal(requests.length, 0);
    input("Confirm account password", "fake-private-password");
    await act(async () => tap("Create account"));
    assert.ok(visible("Email verification pending"));
    assert.ok(requests.some((r) => r.body?.requestType === "VERIFY_EMAIL"));
    assert.ok(!visible("Live publishing enabled"));
    verified = true;
    await act(async () => tap("Refresh account status"));
    assert.ok(visible("Email verified"));
    assert.ok(visible("Live publishing enabled"));
    const privateData =
      JSON.stringify(store.snapshot()) +
      JSON.stringify(store.getPreference("liveConfig", null));
    for (const secret of [
      "fake-private-password",
      "fake-id-token",
      "fake-refresh-token",
      "fake-new-token",
    ])
      assert.ok(!privateData.includes(secret));
    assert.ok(secureValues.size === 1);
    assert.ok(
      ![...secureValues.values()].join("").includes("fake-private-password"),
    );
    tap("‹ Back");
    assert.ok(!visible("Live scoring for parents"));
    unmount();
    mount();
    await act(async () => {});
    assert.ok(!visible("Live scoring for parents"));
    assert.ok(requests.some((r) => r.url.includes("securetoken")));
    assert.ok(
      [...secureValues.values()].join("").includes("fake-next-refresh"),
    );
    tap("Open settings menu");
    tap("Account & Premium");
    assert.ok(visible("Email verified"));
    await act(async () => tap("Log out"));
    assert.equal(secureValues.size, 0);
    assert.ok(visible("Sign up"));
    input("Account email", "trial@example.test");
    await act(async () => tap("Forgot password"));
    assert.ok(
      visible(
        "If an account exists for that email, a password-reset link has been sent.",
      ),
    );
    assert.ok(requests.some((r) => r.body?.requestType === "PASSWORD_RESET"));
  } finally {
    unmount();
    globalThis.fetch = originalFetch;
  }
});

test("UI flow: a failed account request leaves offline scoring and every appearance choice available", async () => {
  seed();
  store.setPreference("liveConfig", {
    apiKey: "public-test-api-key-123456789",
    projectId: "demo-test",
    databaseURL: "https://demo-test-default-rtdb.firebaseio.com",
    siteURL: "https://demo-test.web.app",
  });
  const previous = globalThis.fetch;
  globalThis.fetch = (async () =>
    Response.json(
      { error: { message: "EMAIL_EXISTS" } },
      { status: 400 },
    )) as typeof fetch;
  try {
    mount();
    await act(async () => {});
    tap("Log in or sign up");
    tap("Sign up");
    input("Account email", "existing@example.test");
    input("Account password", "fake-password");
    input("Confirm account password", "fake-password");
    await act(async () => tap("Create account"));
    assert.ok(
      visible(
        "An account already exists for this email. Log in or reset your password.",
      ),
    );
    tap("‹ Back");
    setup();
    tap("4");
    assert.equal(
      replay(
        store.listMatches()[0],
        store.loadEvents(store.listMatches()[0].id).map((r) => r.event),
      ).current.runs,
      4,
    );
    tap("Open match menu");
    tap("Display settings");
    tap("Modern Scorebook");
    tap("Coral");
    assert.equal(store.getPreference<any>("display", {}).style, "scorebook");
  } finally {
    unmount();
    globalThis.fetch = previous;
  }
});

const savedAccountConfig = {
  apiKey: "public-test-api-key-123456789",
  projectId: "demo-test",
  databaseURL: "https://demo-test-default-rtdb.firebaseio.com",
  siteURL: "https://demo-test.web.app",
};
const savedAccountSession = {
  uid: "testuid",
  idToken: "never-persist-id-token",
  refreshToken: "saved-refresh",
  expiresAt: 0,
};
function restoredAccountResponse(url: unknown, init?: any) {
  const directory = directoryResponse(url, init);
  if (directory) return directory;
  const u = String(url);
  if (u.includes("securetoken"))
    return Response.json({
      user_id: "testuid",
      id_token: "restored-id",
      refresh_token: "rotated-refresh",
      expires_in: "3600",
    });
  if (u.includes(":lookup"))
    return Response.json({
      users: [
        {
          localId: "testuid",
          email: "trial@example.test",
          emailVerified: true,
        },
      ],
    });
  if (u.includes("/accessPolicy/")) return Response.json(true);
  if (u.includes("/approvedScorers/")) return Response.json(false);
  return Response.json(null);
}
test("UI flow: home shows one account notice and routes saved matches through Open match", () => {
  seed();
  mount();
  assert.ok(visible("Live scoring for parents"));
  assert.ok(!visible("Sign up"));
  assert.ok(!visible("Log in"));
  assert.ok(visible("Open match"));
  assert.ok(!visible("Saved matches"));
  assert.ok(
    app.root.findAll(
      (n) =>
        n.type === ("Image" as any) &&
        n.props.accessibilityLabel === "Boundary Cricket Scorer",
    ).length,
  );
  tap("Log in or sign up");
  assert.ok(visible("Log in"));
  tap("Sign up");
  assert.ok(visible("Confirm password"));
});
test("UI flow: offline automatic login retains the saved account and retries without asking for a password", async () => {
  seed();
  store.setPreference("liveConfig", savedAccountConfig);
  await saveLogin(savedAccountConfig, savedAccountSession, () => true);
  const previous = globalThis.fetch;
  let online = false;
  globalThis.fetch = (async (url, init) => {
    if (!online) throw Error("offline");
    return restoredAccountResponse(url, init);
  }) as typeof fetch;
  try {
    mount();
    await act(async () => {});
    assert.ok(visible("Live scoring for parents"));
    assert.ok(visible("Log in automatically"));
    assert.equal(secureValues.size, 1);
    online = true;
    await act(async () => tap("Log in automatically"));
    assert.ok(!visible("Live scoring for parents"));
    assert.ok([...secureValues.values()].join("").includes("rotated-refresh"));
    assert.ok(![...secureValues.values()].join("").includes("restored-id"));
    unmount();
    mount();
    await act(async () => {});
    assert.ok(!visible("Live scoring for parents"));
  } finally {
    unmount();
    globalThis.fetch = previous;
  }
});
test("UI flow: a revoked saved login is discarded and offers manual login again", async () => {
  seed();
  store.setPreference("liveConfig", savedAccountConfig);
  await saveLogin(savedAccountConfig, savedAccountSession, () => true);
  const previous = globalThis.fetch;
  globalThis.fetch = (async () =>
    Response.json(
      { error: { message: "INVALID_REFRESH_TOKEN" } },
      { status: 400 },
    )) as typeof fetch;
  try {
    mount();
    await act(async () => {});
    assert.equal(secureValues.size, 0);
    assert.ok(visible("Live scoring for parents"));
    assert.ok(visible("Log in or sign up"));
    assert.ok(!visible("Log in automatically"));
  } finally {
    unmount();
    globalThis.fetch = previous;
  }
});
test("saved login is project scoped and queued refreshes cannot recreate credentials after logout", async () => {
  seed();
  await saveLogin(savedAccountConfig, savedAccountSession, () => true);
  assert.equal(
    await readSavedLogin({
      ...savedAccountConfig,
      projectId: "different-project",
    }),
    null,
  );
  assert.equal((await readSavedLogin(savedAccountConfig))?.uid, "testuid");
  assert.ok(
    ![...secureValues.values()].join("").includes("never-persist-id-token"),
  );
  let valid = true;
  const staleRefresh = saveLogin(
    savedAccountConfig,
    savedAccountSession,
    () => valid,
  );
  valid = false;
  const logout = clearSavedLogin();
  assert.equal(await staleRefresh, false);
  await logout;
  assert.equal(secureValues.size, 0);
});

test("UI flow: all match tabs and tab-bar swipes preserve the match and expose partnerships and delivery attempts", () => {
  seed();
  mount();
  setup();
  tap("4");
  tap("Wide");
  input("Runs", "2");
  tap("Confirm delivery");
  const id = store.listMatches()[0].id,
    before = JSON.stringify(store.loadEvents(id));
  tap("Balls");
  assert.ok(text(scope()).includes("Wide · 3 team runs"));
  assert.ok(text(scope()).includes("#2"));
  assert.ok(text(scope()).includes("7/0"));
  tap("Scorecard");
  assert.ok(visible("Partnerships"));
  assert.ok(text(scope()).includes("7 runs · 1 balls · current"));
  assert.ok(text(scope()).includes("Extras 3"));
  tap("Stats");
  assert.ok(visible("Run comparison"));
  tap("Wagon wheel");
  assert.ok(visible("0 of 1 scoring shots have directions recorded"));
  const tabs = scope().findAll(
    (n) =>
      n.type === ("View" as any) && n.props.accessibilityLabel === "Match tabs",
  )[0];
  act(() => tabs.props.onPanResponderRelease({}, { dx: -85, dy: 1 }));
  assert.ok(
    scope().findAll(
      (n) =>
        n.type === ("ScrollView" as any) &&
        n.props.accessibilityLabel === "Balls view",
    ).length,
  );
  tap("Scoring");
  assert.ok(visible("Partnership 7 (1)"));
  assert.equal(JSON.stringify(store.loadEvents(id)), before);
});
test("UI flow: offline guide is searchable and its extras examples use this match's rules", () => {
  seed();
  mount();
  setup();
  tap("Open match menu");
  tap("Help & guide");
  input("Search guide", "additional runs");
  assert.ok(
    text(scope()).includes("wide with 2 additional runs adds 3 team runs"),
  );
  assert.ok(!visible("Captain allows"));
  input("Search guide", "");
  const quickStart = scope().findAll(
    (n) =>
      n.type === ("Pressable" as any) &&
      n.props.accessibilityLabel === "Quick start",
  )[0];
  assert.deepEqual(quickStart.props.accessibilityState, { expanded: false });
  tap("Quick start");
  assert.deepEqual(quickStart.props.accessibilityState, { expanded: true });
  assert.ok(text(scope()).includes("1.Choose Set up a match."));
  assert.ok(
    text(scope()).includes("Confirmed actions are saved on this device."),
  );
  input("Search guide", "not a real topic xyz");
  assert.ok(visible("No matching topics. Try “wide”, “live” or “backup”."));
  tap("‹ Back");
  tap("1");
  assert.equal(
    replay(
      store.listMatches()[0],
      store.loadEvents(store.listMatches()[0].id).map((x) => x.event),
    ).current.runs,
    1,
  );
});
test("UI flow: report choices preview the selected data and share without altering the saved match", async () => {
  seed();
  mount();
  setup();
  tap("4");
  const id = store.listMatches()[0].id,
    before = JSON.stringify(store.loadEvents(id));
  tap("Balls");
  tap("Export / share");
  tap("Ball-by-ball · PDF");
  assert.ok(visible("Report preview"));
  assert.ok(text(scope()).includes("Bat runs · 4 team runs"));
  await act(async () => tap("Share selected report"));
  tap("Full scorecard · PDF");
  assert.ok(visible("Fall of wickets"));
  assert.ok(visible("Bowling"));
  tap("Parent update · text");
  assert.ok(text(scope()).includes("Match in progress"));
  assert.equal(JSON.stringify(store.loadEvents(id)), before);
});
test("UI flow: a selected wagon-wheel batter survives visits to other tabs", () => {
  seed();
  mount();
  setup();
  tap("4");
  tap("1");
  tap("2");
  tap("Wagon wheel");
  tap("Home 1");
  assert.ok(visible("0 of 2 scoring shots have directions recorded"));
  tap("Scorecard");
  tap("Scoring");
  tap("Wagon wheel");
  assert.ok(visible("0 of 2 scoring shots have directions recorded"));
});
test("UI flow: empty match reference tabs work before opening players are selected", () => {
  seed();
  mount();
  tap("Set up a match");
  tap("Home · Choose team");
  tap("School A");
  tap("Away · Choose team");
  tap("School B");
  tap("School A");
  confirmSettings();
  tap("Create match & choose openers");
  tap("‹ Back");
  tap("Balls");
  assert.ok(visible("No deliveries recorded."));
  tap("Scorecard");
  assert.ok(visible("No partnerships yet"));
  tap("Scoring");
  assert.ok(visible("Choose facing batter"));
});

test("UI flow: directory selects existing school, links team and offers branded PDF and PNG poster", async () => {
  store.reset();
  let linked = "";
  const school = {
    kind: "school",
    code: "sch-abcdefgh",
    name: "Example School",
    location: "North",
  };
  const live: any = {
    signedIn: true,
    config: { siteURL: "https://example.org" },
    directoryProfile: { code: "scr-abcdefgh", name: "Scorer" },
    schools: [school],
    schoolForTeam: () => null,
    loadDirectories: async () => {},
    linkTeamSchool: async (_: any, code: string) => {
      linked = code;
    },
    updatePublicScorer: async () => {},
  };
  await act(async () => {
    app = create(
      <DirectoryPanel
        live={live}
        team={{ id: "a", name: "School A", players: [] }}
        onLinked={() => {}}
        onAccount={() => {}}
      />,
    );
  });
  tap("Example School · North");
  await act(async () => tap("Use this school for School A"));
  assert.equal(linked, school.code);
  tap("Print SCH-ABCDEFGH QR poster");
  assert.ok(visible("Parent viewing poster"));
  assert.equal(
    app.root.findAll(
      (n) => n.type === ("SvgText" as any) && text(n) === "School badge",
    ).length,
    1,
  );
  const image = app.root.findByType("SvgImage" as any);
  act(() => image.props.onLoad());
  for (const label of ["Share poster · PDF", "Share poster · PNG"]) {
    const b = app.root.findAll(
      (n) => n.type === ("Pressable" as any) && text(n) === label,
    )[0];
    assert.ok(b && !b.props.disabled);
  }
  tap("Close poster");
  assert.ok(visible("School & scorer links"));
});

const conceptMatch: Match = {
  id: "concept-m",
  home: {
    id: "a",
    name: "School A",
    ageGroup: 11,
    players: [
      { id: "a1", name: "Alex" },
      { id: "a2", name: "Sam" },
    ],
  },
  away: {
    id: "b",
    name: "School B",
    ageGroup: 11,
    players: [
      { id: "b1", name: "Robin" },
      { id: "b2", name: "Taylor" },
    ],
  },
  venue: "Oval",
  date: "2026-10-26",
  ballType: "Leather",
  toss: "a",
  decision: "bat",
  rules: { ...defaultRules, overs: 2 },
};
const conceptEvents: Event[] = [
  { type: "open", striker: "a1", nonStriker: "a2", bowler: "b1" },
  { type: "ball", kind: "run", runs: 4, boundary: true },
  { type: "end" },
  { type: "innings" },
  { type: "open", striker: "b1", nonStriker: "b2", bowler: "a1" },
  { type: "ball", kind: "run", runs: 1 },
  { type: "end" },
];
test("UI flow: concept match stars confirm joint awards, persist, flag corrections and exclude practice matches", () => {
  store.reset();
  act(() => {
    app = create(<MatchStars match={conceptMatch} events={conceptEvents} />);
  });
  assert.ok(visible("Match Stars · Concept"));
  tap("Choose from all players");
  tap("Nominate Alex · School A");
  tap("Nominate Robin · School B");
  input("Award reason (optional)", "Excellent teamwork");
  tap("Confirm Player of the Match");
  assert.equal(Alert.latest[0], "Confirm Player of the Match?");
  act(() => Alert.latest[2][1].onPress());
  assert.ok(visible("Confirmed Player of the Match"));
  assert.equal(
    store.getPreference<any>("recognitionAwards", {})["concept-m"].players
      .length,
    2,
  );
  const toggle = app.root.findAll(
    (n) =>
      n.type === ("Switch" as any) &&
      n.props.accessibilityLabel === "Include in Season Leaders",
  )[0];
  act(() => toggle.props.onValueChange(false));
  assert.deepEqual(store.getPreference("recognitionExcluded", []), [
    "concept-m",
  ]);
  act(() =>
    app.update(
      <MatchStars match={conceptMatch} events={conceptEvents.slice(0, -1)} />,
    ),
  );
  assert.ok(visible("Award needs review"));
  const confirm = app.root.findAll(
    (n) =>
      n.type === ("Pressable" as any) &&
      n.props.accessibilityLabel === "Confirm Player of the Match",
  )[0];
  assert.equal(confirm.props.disabled, true);
});
test("UI flow: concept season leaders show saved contributions, custom season dates and missing samples", () => {
  store.reset();
  store.saveMatch(conceptMatch);
  for (const e of conceptEvents) store.appendEvent(conceptMatch.id, e);
  act(() => {
    app = create(<SeasonLeaders />);
  });
  assert.ok(visible("Season Leaders · Concept"));
  tap("1. Alex · 4 runs");
  assert.ok(text(app.root).includes("small sample"));
  tap("Match records included");
  assert.ok(text(app.root).includes("2026-10-26 · School A vs School B"));
  tap("Add season / date range");
  input("Season name", "Summer 2026–27");
  input("Season start (YYYY-MM-DD)", "2026-09-01");
  input("Season end (YYYY-MM-DD)", "2027-03-31");
  tap("Save new season");
  assert.equal(
    store.getPreference<any>("recognitionSeasons", {}).seasons.length,
    2,
  );
  tap("Bowling");
  assert.ok(visible("No qualifying recorded contributions in this selection."));
});
test("UI flow: concept umpiring guide has illustrated signals, LBW checks and all formal Law links", () => {
  store.reset();
  act(() => {
    app = create(<Guide rules={defaultRules} />);
  });
  tap("Umpiring Essentials");
  tap("Signal · Wide");
  assert.ok(
    app.root.findAll(
      (n) =>
        n.type === ("Image" as any) &&
        n.props.accessibilityLabel ===
          "Reference photo: umpire signalling a wide",
    ).length,
  );
  input("Search umpiring guide", "LBW");
  tap("Open LBW learning checklist");
  for (const label of [
    "LBW permitted",
    "Appeal made",
    "Not a No ball",
    "Body first",
    "In line",
    "Impact in line",
    "Would hit",
  ])
    tap(label);
  assert.ok(
    text(app.root).includes("The entered facts meet the LBW conditions."),
  );
  tap("No ball called");
  assert.ok(visible("Not out LBW on the facts entered."));
  assert.ok(visible("Why LBW cannot be given"));
  assert.ok(
    text(app.root).includes("Decisive answer · The delivery was a No ball."),
  );
  const decisive = scope().findAll(
    (n) =>
      n.type === ("Pressable" as any) &&
      n.props.accessibilityLabel === "No ball called",
  )[0];
  assert.ok(decisive.props.style({ pressed: false }).backgroundColor);
  tap("Outside leg");
  tap("Not a No ball");
  assert.ok(
    text(app.root).includes(
      "Decisive answer · The ball pitched outside leg stump.",
    ),
  );
  assert.ok(
    !text(app.root).includes("Decisive answer · The delivery was a No ball."),
  );
  tap("Reset LBW checklist");
  assert.ok(!visible("Why LBW cannot be given"));
  assert.ok(text(app.root).includes("Work through every required check."));
  tap("MCC Laws & references");
  assert.ok(
    app.root.findAll(
      (n) =>
        n.type === ("Pressable" as any) &&
        n.props.accessibilityLabel?.startsWith("Law "),
    ).length === 42,
  );
});
