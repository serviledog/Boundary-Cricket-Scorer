import React from "react";
import { act, create, ReactTestInstance, ReactTestRenderer } from "react-test-renderer";
import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import { CustomThemeEditor, defaultCustomThemes, editableThemeRoles } from "../src/CustomThemeEditor";
import { defaultAppearance } from "../src/appearance";
import { displayColors, Preferences, CustomTheme, isHexColor, readableText, luminance } from "../src/display";
import { themeColourChoices } from "../src/themeColourChoices";
import App from "../App";
import * as store from "./support/storage";
import { deliveryTapGuard } from "../src/tapGuard";
deliveryTapGuard.ms = 0; // tests tap separate balls back to back
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let app: ReactTestRenderer;
afterEach(() => { if (app) act(() => app.unmount()); });
const text = (n: ReactTestInstance): string => n.children.map(c => typeof c === "string" ? c : text(c)).join("");
const native = (kind: string, label: string) => {
  const n = app.root.findAll(n => n.type === (kind as any) && n.props.accessibilityLabel === label)[0];
  assert.ok(n, `Missing ${kind}: ${label}`);
  return n;
};
const tap = (label: string) => act(() => native("Pressable", label).props.onPress());
const type = (label: string, value: string) => act(() => native("TextInput", label).props.onChangeText(value));
const openEditor = (name = "Hotel green", slot = 1) => act(() => native("Pressable", `${name}. Long press to edit custom theme ${slot}`).props.onLongPress());
const choose = (role: string, color: string) => { tap(`Edit ${role}`); tap(`Choose ${color}`); tap("Close colour list"); };
const pickerOpen = () => app.root.findAll(n => n.type === ("View" as any) && n.props.accessibilityLabel === "Theme colour list").length > 0;
function mountEditor() {
  act(() => { app = create(<CustomThemeEditor value={defaultAppearance} slot={0} theme={defaultCustomThemes[0]} onSave={() => {}} />); });
}
function openAppearance() {
  const appearance = app.root.findAll(n => n.type === ("Pressable" as any) && text(n).includes("Appearance & Display settings"))[0];
  assert.ok(appearance);
  act(() => appearance.props.onPress());
}
function statusBackground() { return app.root.findAll(n => n.type === ("StatusBar" as any))[0].props.backgroundColor; }
function bottomBack() {
  const back = app.root.findAll(n => n.type === ("Pressable" as any) && (text(n) === "Back" || n.props.accessibilityLabel === "Back")).at(-1);
  assert.ok(back, "Missing bottom Back");
  act(() => back.props.onPress());
}

test("each custom slot applies across Home, Appearance and other menus while standard samples stay independent", () => {
  store.reset();
  store.setPreference("display", { ...defaultAppearance, customThemes: defaultCustomThemes });
  act(() => { app = create(<App />); });
  openAppearance();
  const sample = (label: string) => JSON.stringify(native("Pressable", label).findAll(n => n.type === ("View" as any)).map(n => n.props.style));
  const before = [sample("Light"), sample("Deep navy"), sample("Green"), sample("Teal")];
  assert.notEqual(before[2], before[3]);
  defaultCustomThemes.forEach((theme, i) => {
    tap(`${theme.name}. Long press to edit custom theme ${i + 1}`);
    assert.equal(statusBackground(), theme.colors.bg);
    assert.deepEqual([sample("Light"), sample("Deep navy"), sample("Green"), sample("Teal")], before);
    assert.equal(native("Pressable", "Black").props.accessibilityState.selected, false);
    bottomBack();
    assert.equal(statusBackground(), theme.colors.bg, "Home retains the applied custom theme");
    for (const menu of ["Menu", "Matches", "Teams", "Stats"]) {
      tap(menu);
      assert.equal(statusBackground(), theme.colors.bg, `${menu} retains the applied theme`);
    }
    tap("Menu");
    openAppearance();
    assert.equal(statusBackground(), theme.colors.bg, "Appearance retains the applied custom theme");
  });
  tap("Black");
  assert.equal(store.getPreference<Preferences>("display", defaultAppearance).customThemeSlot, undefined);
  assert.equal(statusBackground(), displayColors(defaultAppearance).bg);
});

test("editor contains a compact demo, seven surface swatches, no font controls, sliders or Cancel", () => {
  mountEditor();
  assert.ok(native("View", "Custom theme scoring preview"));
  for (const role of Object.values(editableThemeRoles)) assert.ok(native("Pressable", `Edit ${role}`));
  for (const label of ["Cancel theme editing", "Edit Main text", "Edit Secondary text", "Edit Primary button text"])
    assert.equal(app.root.findAll(n => n.type === ("Pressable" as any) && n.props.accessibilityLabel === label).length, 0);
  assert.equal(app.root.findAll(n => n.props.accessibilityRole === "adjustable").length, 0);
  assert.equal(app.root.findAll(n => n.type === ("TextInput" as any)).length, 1, "Only the theme name is editable text");
  assert.equal(pickerOpen(), false);
});

test("the colour list keeps the swatch and name visible, switches targets without closing and dismisses outside or with Back", () => {
  mountEditor();
  tap("Edit Main background");
  assert.equal(pickerOpen(), true);
  const choices = app.root.findAll(n => n.type === ("Pressable" as any) && n.props.accessibilityLabel?.startsWith("Choose #"));
  assert.ok(choices.length >= 150);
  tap("Choose #FFFFFF");
  assert.equal(pickerOpen(), true);
  assert.equal(native("View", "Custom theme editor").props.style.backgroundColor, "#FFFFFF");
  assert.equal(native("Pressable", "Choose #FFFFFF").props.accessibilityState.selected, true);
  tap("Switch colour target to Wickets");
  tap("Choose #000000");
  assert.equal(native("Pressable", "Edit Wickets").props.accessibilityState.selected, true);
  assert.equal(native("Pressable", "Edit Wickets").props.style.backgroundColor, "#000000");
  tap("Close colour list");
  assert.equal(pickerOpen(), false);
  tap("Edit Cards & panels");
  const modal = app.root.findAll(n => n.type === ("Modal" as any))[0];
  act(() => modal.props.onRequestClose());
  assert.equal(pickerOpen(), false);
  assert.equal(native("View", "Custom theme editor").props.style.backgroundColor, "#FFFFFF");
});

test("starter selection updates the complete page without forcing either scroller to the top", () => {
  let scrolls = 0;
  act(() => { app = create(<CustomThemeEditor value={defaultAppearance} slot={0} theme={defaultCustomThemes[0]} onSave={() => {}} />, { createNodeMock: () => ({ measureInWindow: (f: Function) => f(0, 120, 320, 230), scrollTo: () => { scrolls++; } }) }); });
  tap("Use Violet dusk palette");
  assert.equal(native("View", "Custom theme editor").props.style.backgroundColor, "#171323");
  assert.equal(native("TextInput", "Custom theme name").props.style.backgroundColor, "#29213E");
  assert.equal(native("Pressable", "Use Violet dusk palette").props.accessibilityState.selected, true);
  assert.equal(scrolls, 0);
  tap("Edit Main background");
  const list = native("View", "Theme colour list");
  assert.equal(list.props.style.top, 356, "List is anchored under the measured selected-colour name");
});

test("the third custom theme icon reflects every edited colour after saving and reopening", () => {
  store.reset();
  store.setPreference("display", { ...defaultAppearance, customThemes: structuredClone(defaultCustomThemes) });
  act(() => { app = create(<App />); }); openAppearance(); openEditor("Deep cricket", 3);
  choose("Foreground & highlights", "#FFFFFF");
  choose("Borders & grids", "#000000");
  choose("Wickets", "#F3F5F7");
  tap("Save custom theme");
  assert.equal(native("View", "Custom 3 colour 2: #FFFFFF").props.style.backgroundColor, "#FFFFFF");
  assert.equal(native("View", "Custom 3 colour 5: #000000").props.style.backgroundColor, "#000000");
  assert.equal(native("View", "Custom 3 colour 7: #F3F5F7").props.style.backgroundColor, "#F3F5F7");
  act(() => app.unmount()); act(() => { app = create(<App />); }); openAppearance();
  assert.equal(native("View", "Custom 3 colour 7: #F3F5F7").props.style.backgroundColor, "#F3F5F7");
});

test("drafts recolour the header and bottom menu, save to the right slot, survive restart, and leave other slots untouched", () => {
  store.reset();
  const prefs = { ...defaultAppearance, customThemes: structuredClone(defaultCustomThemes), customThemeSlot: 0 };
  store.setPreference("display", prefs);
  act(() => { app = create(<App />); });
  openAppearance();
  openEditor("Boundary teal", 2);
  tap("Use Violet dusk palette");
  assert.equal(statusBackground(), "#171323");
  assert.deepEqual(store.getPreference("display", null), prefs, "Drafts are not saved yet");
  choose("Main background", "#FFFFFF");
  choose("Cards & panels", "#101215");
  choose("Buttons & accents", "#000000");
  choose("Wickets", "#F3F5F7");
  type("Custom theme name", "My custom colours");
  assert.equal(statusBackground(), "#FFFFFF");
  tap("Save custom theme");
  const saved = store.getPreference<Preferences>("display", defaultAppearance);
  assert.equal(saved.customThemeSlot, 1);
  assert.equal(saved.customThemes![1].name, "My custom colours");
  assert.equal(saved.customThemes![1].colors.bg, "#FFFFFF");
  assert.equal(saved.customThemes![1].colors.card, "#101215");
  assert.equal(saved.customThemes![1].colors.blue, "#000000");
  assert.equal(saved.customThemes![1].colors.red, "#F3F5F7");
  assert.deepEqual(saved.customThemes![0], prefs.customThemes[0]);
  assert.deepEqual(saved.customThemes![2], prefs.customThemes[2]);
  assert.equal(statusBackground(), "#FFFFFF");
  assert.ok(native("Pressable", "Decrease scoring text size"));
  act(() => app.unmount());
  act(() => { app = create(<App />); });
  assert.equal(statusBackground(), "#FFFFFF");
  openAppearance();
  assert.equal(statusBackground(), "#FFFFFF");
  openEditor("My custom colours", 2);
  assert.equal(native("View", "Custom theme editor").props.style.backgroundColor, "#FFFFFF");
  tap("Use Deep cricket palette");
  assert.equal(statusBackground(), "#0C1712");
  bottomBack();
  assert.equal(statusBackground(), "#FFFFFF", "Back discards the unsaved draft and returns to Appearance");
  assert.ok(native("ScrollView", "Appearance settings"));
});

test("Reset restores this slot's default draft and automatic text stays readable on every surface", () => {
  let saved: CustomTheme | undefined;
  act(() => { app = create(<CustomThemeEditor value={defaultAppearance} slot={2} theme={defaultCustomThemes[0]} onSave={v => { saved = v; }} />); });
  choose("Main background", "#FFFFFF");
  tap("Reset custom theme");
  assert.equal(native("View", "Custom theme editor").props.style.backgroundColor, defaultCustomThemes[2].colors.bg);
  tap("Save custom theme");
  assert.equal(saved!.name, defaultCustomThemes[2].name);
  assert.equal(saved!.colors.bg, defaultCustomThemes[2].colors.bg);
  for (const bg of themeColourChoices.flatMap(g => g.colors)) {
    const foreground = readableText(saved!.colors.ink!, bg);
    const a = luminance(foreground), b = luminance(bg);
    assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5, `Text contrast on ${bg}`);
  }
  assert.ok(themeColourChoices.every(g => g.colors.every(isHexColor)));
});
