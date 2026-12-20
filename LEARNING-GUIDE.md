# Boundary Cricket: beginner development guide

## What the main tools do

- **VSCodium** is the code editor. The Explorer on the left shows files, the editor is in the centre, and the integrated terminal opens with **Ctrl+`**.
- **Basalt** runs the Expo web version of the app in a phone-shaped preview. It is useful for inspecting layout, changing simple text and trying small visual adjustments.
- **Expo** turns the React Native source into a development preview.
- **TypeScript** is the language used by the app. It adds checks that catch many mistakes before the app is built.
- **React Native** supplies the screen components such as `View`, `Text`, `Pressable` and `ScrollView`.

## Starting Basalt

1. Close every VSCodium window and reopen the **Cricket Scorer** folder. This lets VSCodium see the newly configured Node tools.
2. Open the Command Palette with **Ctrl+Shift+P**.
3. Run **Basalt: Check Project Readiness**.
4. Run **Basalt: Open Phone Preview**, then press **Start preview**.
5. The first start can take a minute while Expo builds the web preview.
6. If the old dependency message remains, run **Developer: Reload Window**, then try again.

The project root must be `/home/james/Documents/Projects/Cricket Scorer`, which is the folder containing `package.json` and `app.json`.

## Safe first edits

Start with wording, spacing or a colour used in one place. Avoid changing scoring calculations until you are comfortable running the checks.

1. Search for visible text with **Ctrl+Shift+F**.
2. Open the matching file and make one small change.
3. Save with **Ctrl+S**. Expo/Basalt should refresh automatically.
4. Review the preview and use **Ctrl+Z** if the result is wrong.
5. In the terminal, run:

```bash
npm run typecheck
npm test
```

Both commands should finish without errors before keeping a change.

## Code map

- `App.tsx` controls the app's top-level state, page navigation and connections between features. It is large, so use symbol search or text search instead of reading it from top to bottom.
- `src/HomeScreen.tsx` contains the home screen.
- `src/MatchCentre.tsx` arranges the active match and scoring area.
- `src/MatchViews.tsx` contains score, batter, bowler and over presentation components.
- `src/LiveMatchPanels.tsx` contains live-scoring controls and panels.
- `src/cricket.ts` defines deliveries, rules and the replay-based scoring engine. Changes here can affect historical scores and should always have tests.
- `src/repository.ts` and `src/storage.ts` save and load matches and preferences.
- `src/display.ts`, `src/appearance.ts`, `src/ColorTheme.ts` and `src/CustomThemeEditor.tsx` control styles and themes.
- `src/ui.tsx` contains reusable buttons, fields and other shared interface elements.
- `tests/` contains automated checks for scoring and other app behaviour.
- `assets/` contains branding and images.
- `android/` is generated/native Android project material. Do not start here for ordinary interface changes.
- `artifacts/` contains installable APK output and build information.

## How a screen is built

A React Native component is a TypeScript function that returns interface elements:

```tsx
function Example() {
  return (
    <View style={{ padding: 12 }}>
      <Text>Hello</Text>
    </View>
  );
}
```

- `View` groups elements.
- `Text` displays words and numbers.
- `Pressable` responds to taps and long presses.
- `style={{ ... }}` controls layout, size and colour.
- Properties passed into a component are called **props**.
- `useState` stores temporary interface state.

## Finding the right code

- **Ctrl+P**: open a file by name.
- **Ctrl+Shift+F**: search the whole app for text or a function name.
- **F12**: go to a definition.
- **Shift+F12**: find where a function or component is used.
- **Ctrl+Space**: show code suggestions.
- Red underlines usually indicate a TypeScript error; hover over one to read it.

For a visible label, search for the exact words first. For a colour, inspect the component and follow the colour variable into the theme files. For behaviour, follow the `onPress`, `onLongPress` or callback named on the relevant component.

## Basalt's limits

Basalt is best for previewing and small local visual edits. This app uses shared theme tokens, conditional layouts and reusable components, so some Basalt edits may be refused or may apply only to one call site. Use the source editor for scoring logic, navigation, shared theme changes and data storage. Always inspect the changed source and run the checks after a Basalt edit.

## Useful terminal commands

```bash
# Start an Expo development server
npm start

# Check TypeScript
npm run typecheck

# Run the automated tests
npm test

# Build the development APK used for phone testing
bash scripts/build-development-apk.sh
```

Stop a running preview with **Ctrl+C** in its terminal.

## A good first lesson

Change one harmless label on the home screen, preview it in Basalt, locate the same line in the source, undo it, then change it again directly in VSCodium. This demonstrates the relationship between the visual preview and the code without risking match data or scoring rules.
