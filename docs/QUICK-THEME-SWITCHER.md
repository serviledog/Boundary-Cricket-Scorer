# Quick theme switcher

Open **Match actions → Theme switcher** while scoring. End innings and Theme switcher share a row. The panel contains six style icons, nine standard palettes and three saved custom slots in a four-column, three-row grid. The selected style and theme names appear above their choices.

Changes apply immediately and persist in display preferences. Scoring scale changes in 5% steps from 75% to 125% without changing menu text size. The compact accent arrows cycle through the existing eight accents. Back returns to Match actions; Done or tapping outside returns to scoring. Match history is untouched.

A custom palette's quick accent is saved separately as `customAccent` in display preferences. It changes the active primary colour without modifying the saved slot's colours. Selecting any palette again clears the override. The full theme editor previews the saved palette independently; saving that editor also clears the override. Standard palette previews always show their own colours.

Implementation: `src/QuickThemeSwitcher.tsx`, with sheet navigation in `App.tsx`; custom accent resolution in `src/appearance.ts` and backup validation in `src/backups.ts`.

Validation: 133 core tests, 7 quick-switcher interaction tests, 6 existing scoring-style interaction tests, 6 existing custom-theme interaction tests and TypeScript. The actual switcher components also passed 18 browser layout checks at widths 320, 360 and 420, light/black themes and menu text scales 75%, 100% and 125%. Those checks confirm a 4 × 3 theme grid, no overlapping controls, no horizontal overflow and no scrolling required at those sizes. Browser rendering does not replace Android device testing.
