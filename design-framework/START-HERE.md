# Boundary Cricket Scorer — editable layout framework

This is a design starter kit for you to change in Penpot. It does not change the app, create an APK, or replace existing artwork. Layouts are proposals based on the current features, not a pixel-perfect export of the application. All player names, dates and scores are illustrative; charts are schematic.

## What is included

- `overview.png`: quick visual reference for all 13 starter screens.
- `overview.svg`: editable overview, with each screen grouped.
- `00-components.svg`: colours, typography, buttons, input and selected player examples.
- `01`–`13` SVGs: full-size individual screen designs, including the supplied splash artwork.
- `design-tokens.json`: exact colour, spacing, corner and text values for implementation.

SVG text, rectangles, circles and paths are editable. Splash artwork remains embedded raster images. These are not native Penpot components or a wired clickable prototype; you can make reusable components and connect boards after importing. No plugins or subscriptions are required to use these files.

## Getting started in Penpot

1. Unzip the package on your computer.
2. Open a new Penpot design file.
3. Drag `00-components.svg` and an individual screen SVG onto the canvas. Use SVG insertion/placement if your version presents that option. Do not use the dashboard's **Import Penpot file** command for SVGs; that command is for native design files.
4. Select the inserted SVG group and ungroup it as needed to edit text and shapes. The layer panel is useful for selecting items inside groups. If text appears differently, choose an installed sans-serif font such as Noto Sans or Arial.
5. Put each full-size screen inside its own **400 × 860** board. The dimensions are design units, not a measurement of your phone's viewport. Start with the individual SVGs rather than the scaled overview.
6. Turn repeated button/card groups into Penpot components if you want edits to update all instances. Use Penpot layout tools to add resizing behaviour; SVG import alone does not establish responsive constraints.
7. Duplicate a board before experimenting. Name your edited version clearly, for example `Player profile — James revision 1`.
8. Export the editable `.penpot` file and a PNG of each changed screen to send back. Add notes on what tapping each element should do.

## Screen structure

| Screen | Layout and purpose |
|---|---|
| 01 Home | Primary New match action, resume card, team library, archive and backups |
| 02 Setup | Scrollable team/venue/date/overs/ball fields; review before creating |
| 03 Live scoring | Score, players, current/recent overs; scoring actions anchored near bottom |
| 04 Scorecard | Readable batting and bowling sections, innings selection and share |
| 05 Statistics | Over chart, run comparison and route to wagon wheel |
| 06 Team library | Schools → age-group teams → squad/player profiles |
| 07 Profile | Name first; ID and optional DOB, role and playing styles; career stats |
| 08 Display | Background, accent swatches and separate menu/scoring text sizes |
| 09 Player picker | Searchable squad; keep figures; add a player during a game |
| 10 Extras | Pending delivery values, explicit result, Cancel and Save ball |
| 11 Wagon wheel | Green field; keeper above, bowler below; confirm/skip/cancel |
| 12 Match Actions | Requested action order, end-over above end-innings |
| 13 Splash | Supplied title and logo with copyright credit |

This starter kit covers the main screen types. Toss, opening-player selection, rule settings, wicket detail entry, backup previews and career statistics can reuse the form, list, confirmation and table patterns. Profile and scorecard designs show key fields, not every available field/column; longer sections should scroll rather than become cramped.

## Shared layout rules

- Screen inset: 16 units. Spacing steps: 4, 8, 12, 16, 24 and 32.
- Standard buttons have a minimum 48-unit touch target. Red Wicket/danger buttons use `#AC2439` with white text across themes.
- Corners: buttons 12, cards 16, fields 10. Prefer consistent alignment over additional borders.
- Main headings 23, section headings 19, body/buttons 16, inputs 17, supporting text 14. Live total is deliberately larger.
- Menu/form/list typography and live-scoring typography scale independently. These designs illustrate default sizes; implementation must also check 75%, 100% and 125%, Android text scaling and keyboard appearance.
- Status/navigation bars in these drawings only reserve space. Android provides the actual bars and safe-area insets.
- Long names wrap or use deliberate truncation with a route to full details. Do not squeeze number columns to fit a name.
- Scoring actions stay accessible without scrolling. Long scorecards, menus, squads and profile forms scroll. On shorter screens reduce optional recent-over history before reducing target sizes.
- SVG labels are live text. For numeric scorecard columns, align numbers in individual columns when refining; sample text rows are only placeholders.

## Navigation and interaction framework

Home → New match → team selection/details → review rules → toss → opening players → Live scoring.

Home → My Teams & players → school → age-group team → player profile → career statistics.

Live scoring → Scorecard / Statistics; More → Match Actions → settings, display, sharing, backups or player management. Back returns to the prior screen without changing the score.

A batter name selects the facing player. The batter heading opens the switch picker; switching keeps figures with their original player and allows return. The bowler heading opens the bowler picker. Do not interpret switching as retirement.

Dots/simple runs save immediately when no optional shot entry is needed. Extras and wickets collect details before a single confirmed save. Shot entry Confirm or Skip saves; Cancel leaves the delivery unsaved. Wicket follow-up and end-over bowler selection must remain recoverable after closing the app.

Any edit to a pending ball should show its final team runs, extras, batter credits where relevant, and whether it counts. Junior credits must not be added to the team total twice. Match-rule values in the drawings are examples, not new rules.

Scoring changes remain saved events in SQLite. Layout work must preserve Undo, saved over boundaries, player identity and existing matches. The rule-lock changes previously deferred are not part of this design kit.

## Handing a design back

Send the `.penpot` file, PNG exports, separate new image/icon assets if any, and brief notes on behaviour. State which screen is the preferred version, which parts should scroll or stay fixed, and how selected/disabled/error states should look. Use sample data for design work.

I will translate the approved design into native app elements and test it with the existing scoring and persistence checks. Penpot-generated web/CSS output is reference material; it is not a direct replacement for the React Native application.
