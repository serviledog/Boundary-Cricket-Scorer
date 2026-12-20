# Boundary Cricket management and navigation assessment

**Date:** 26 October 2026  
**Scope:** Layout, navigation, menus, teams and players. Scoring logic and visual branding are considered only where they affect those areas.

## Evidence and limitations

The supplied Stumps APK is a genuine Stumps 3.6.38 package (`com.diyas.android.stumps`, version code 97). It was inspected without installing or executing it. Its packaged assets and interface labels confirm a Flutter application organised around Home, Matches, Teams, Tournaments, Clubs, player profiles, match centres and statistics. This assessment also uses the Stumps screens supplied earlier in the project and the developer's [official feature description](https://stumpsapp.com/features/).

The file named `uptodown-com.g12.cric.scorer.apk` is **not CricScorer**. Android identifies it as Uptodown App Store 7.41 (`com.uptodown`). It should not be installed as CricScorer. CricScorer observations in this report are therefore limited to the current [official Google Play listing](https://play.google.com/store/apps/details?id=com.g12.cric.scorer&hl=en-US) and its official screenshots. They are useful visual references, but not a full APK analysis.

Boundary Cricket was assessed from its current source, its test flows and the screenshots supplied during development.

## Executive assessment

Boundary Cricket's scoring experience is now its strongest area. It has a clear score hierarchy, large field-friendly controls, offline persistence, unusually flexible junior rules, transparent live status, permanent school links, privacy controls and three coherent visual styles. The new match tabs also give the match a recognisable structure.

Its management experience has not reached the same standard. The app currently treats too many things as a stack of large buttons inside full-screen panels. Navigation, commands, settings and destructive actions often look alike. A user can reach the same destination through several differently named buttons, while related information is separated across different menus. The result is functional, but it makes the user remember where features live instead of showing a clear model of the app.

The highest-value change is a **management-shell redesign**, not a scoring-screen redesign. Boundary should adopt stable destinations for Home, Matches, Teams, Statistics and More; then give each team, player and match its own small set of consistent tabs. Large filled buttons should be reserved for primary actions. Ordinary navigation should use compact rows, labels, values, icons and chevrons.

## What Stumps does well

### 1. It organises information around recognisable objects

A match opens a Match Centre. A team opens a Team area. A player opens a Player Profile. Each object then has its own tabs:

- Match: Summary, Scorecard, Stats, Super Stars, Balls and Info.
- Team: Overview, Players and Matches, with team-level statistics elsewhere in the same context.
- Player: Overview and Statistics, with profile details and match history kept together.

The important lesson is not the exact tab names. It is that the user always knows *what they are looking at*. Actions and information belonging to a team remain inside that team.

### 2. Lists lead to detail instead of presenting commands first

The Stumps player list is compact. A player row contains identity first; tapping it exposes a concise performance summary and relevant actions. The screen can show many players at once without turning every entry into a card full of buttons.

### 3. Overviews earn their name

Team and player overview pages show useful summaries before offering editing controls: recent performance, career totals, roles and status. This makes management screens informative even when the user does not intend to edit anything.

### 4. Repeated tab patterns reduce learning

Tabs are reused for matches, teams and profiles. Once a user understands the pattern, it transfers to other parts of the app. The interface has breadth, but its objects impose order on that breadth.

### 5. Visual data carries meaning

Stumps uses comparison graphs, recent-form markers, compact statistical tables and recognition views. The graphics are occasionally decorative, but they often replace paragraphs with something scannable.

### Weaknesses Boundary should avoid

- Stumps has accumulated a very large feature set and drawer structure. This can feel crowded.
- Some horizontal tab rows extend beyond the screen and rely on scrolling without making that obvious.
- Advertising competes with the interface and sometimes affects usable screen height.
- Some decorative imagery, including the Super Stars field, consumes more space than the underlying ranking needs.
- Reviews and the supplied screens show that correction workflows and bottom safe-area behaviour can still fail despite a polished presentation.

Boundary should borrow the hierarchy and compact lists, not the advertising, visual noise or feature density.

## What CricScorer appears to do well

The official screenshots use a strong object header followed by a horizontal tab strip. Matches use Overview, Match Centre, Scorecard, Overs and Commentary. Player screens use Overview, Stats, Matches, Teams and Tournaments. Tournament screens use Teams, Groups, Points Table, Stats and Leaderboard.

This produces three useful effects:

1. A consistent red header establishes location and identity.
2. Tabs separate viewing tasks without sending the user back through menus.
3. Dense white content panels show considerably more information than a screen of large buttons.

Its analytics screens also use local filters close to the chart or table being filtered. This is clearer than putting every option in a global menu.

The official listing describes custom team logos, full player profiles, captains, team/year filters and leaderboards. It also exposes a management risk: user reviews mention difficulty deleting players when team membership is unclear. Boundary should make dependencies visible before deletion rather than merely refusing the action.

## Boundary Cricket: current strengths

- The scoring screen is distinctive, legible and already better suited to junior boundary-side scoring than many general cricket apps.
- Scoring, scorecard, statistics, wagon wheel and balls form a sensible match-level tab set.
- The three styles have a real identity instead of being simple colour swaps.
- Offline-first storage and explicit live-status messages inspire confidence.
- My Teams versus opposition data is a sensible distinction for a school scorer.
- School, age group, season, captain and reusable profile concepts are already present in the data model.
- Player profiles and Season Leaders give management screens meaningful data to display.
- Deleting a team or removing a player preserves historical match records, which is a sound model.
- The app already supports compact expandable rows; the revised Help guide demonstrates the correct direction.

## Boundary Cricket: current problems

### 1. The menu is a catalogue, not an information architecture

The general menu mixes Account & Premium, Season Leaders, Help, school links, match defaults, display settings, teams, live scoring and backups in one undifferentiated column. The match menu adds match settings, display settings, exporting, backups, teams, live scoring, leaders, stars, help, school links and player management.

These items differ in scope and frequency, but they share the same visual treatment. The user must read every label to find anything.

### 2. Destinations are duplicated and inconsistently named

The current match menu contains both **Share & export match** and **Export / share**. Team management appears as My Teams on Home, My Teams in Settings, and My Teams & player profiles in the match menu. Live scoring and display settings also appear in several contexts without always clarifying whether the setting affects this match or the whole app.

Duplication weakens confidence: two similar labels suggest two different functions even when they open the same place.

### 3. Full-screen panels hide location

Most management areas are values in one large panel state. They appear in a modal with Back and a changing title, but there is no persistent navigation model beneath them. My Teams then maintains another internal route stack inside that panel. This works technically, but the user's mental path is fragile.

### 4. Buttons carry too many meanings

Large rounded buttons represent:

- opening another screen;
- selecting a value;
- saving a form;
- running a command;
- opening a list;
- deleting something.

Because almost everything looks actionable in the same way, important actions do not stand out and ordinary navigation consumes excessive height. Fieldside and Nightfall amplify the issue when a button is nested inside another surface.

### 5. Team rows are too quiet, while team menus are too loud

The team list shows the name and player count, but omits information useful for choosing a team: school initials or badge, age group emphasis, season, captain, recent activity and whether the squad needs attention. After opening a team, its menu becomes a tall stack of actions before the team has a useful overview.

### 6. Player rows lead to another cluster of buttons

The expandable player row is the right idea, but expansion currently reveals a summary followed by Edit, View profile, Delete and Captain buttons. The user still has to interpret a command bar. Basic identity, roles and status could be shown directly in the row, with one clear route to the profile and a small overflow menu for maintenance actions.

### 7. The three visual styles lack shared density rules

Card rendering changes by style, but button rendering stays prominent. Consequently, Fieldside and Nightfall can create a box within a box, while Scorebook becomes flatter. The styles should change visual expression without changing how much information fits on a screen.

## Recommended navigation model

### Outside a match

Use a five-item bottom navigation bar:

| Destination | Purpose |
|---|---|
| Home | Start or continue a match; show the most recent matches |
| Matches | Search and filter the complete match archive |
| Teams | Our teams, opposition teams, schools and player profiles |
| Statistics | Season Leaders and future school/team summaries |
| More | Account, live directory, defaults, appearance, backup and help |

The primary **Set up match** action remains prominent on Home. It can also be a small `+` action on the Matches page.

When a match is open, keep the existing match tabs. The match menu should contain only occasional match-specific actions.

### More screen

Use section headings and compact rows:

**Account & live services**

- Boundary Cricket Account — email and verification status
- School & scorer links — registered school or “Not linked”
- Live scoring — subscription/availability status

**Cricket setup**

- Default match settings — e.g. “20 overs · 11 players”
- Display — e.g. “Nightfall · Black · Teal”

**Data**

- Backup & restore — date of last backup if available
- Import or export team lists

**Support**

- Help & guide
- Umpiring Essentials
- About Boundary Cricket

Each row should contain an icon, title, one-line current value or explanation and a chevron. No nested card is needed.

### Match overflow menu

Limit the first level to:

- Match settings
- Live scoring status
- Share or export
- Edit participants
- End innings or match, when applicable
- Match information

Display settings, general backup, team administration, Season Leaders and Help belong to global navigation. Match Stars belongs in the match tabs or match summary, where its context is obvious.

## Recommended team experience

### Teams hub

Use a segmented control labelled **Our teams** and **Opposition**. “Our teams” is clearer and shorter than “My Teams” in a school environment, where several staff members may use the same school data.

Below it:

- search field;
- optional age-group filter;
- `+` button labelled for accessibility as “Add team”;
- compact rows grouped by school or sorted A–Z.

A team row should show:

```text
[HP]  Hillcrest Primary
      Under 11 · 2026 · 12 players
      Captain: Aiden Naidoo                         ›
```

If data is incomplete, replace the third line with a useful prompt such as “Captain not selected” or “3 unnamed players”. Do not show internal IDs.

### Team detail

Use a header with school badge/initials, school name, age group, season and squad count. Then use tabs:

| Tab | Content |
|---|---|
| Overview | Captain, recent record, next/recent match, leading batter and bowler |
| Squad | Compact player list and Add player action |
| Matches | Matches involving this team, newest first |
| Stats | Batting, bowling, fielding and all-round filters |

Put Edit team, Move to Opposition/Our teams, Export squad and Delete team in a three-dot overflow menu. Delete should be separated and red only in the confirmation dialogue.

### Squad rows

Collapsed row:

```text
1  Aiden Naidoo                         C
   Batter · Right-hand bat                   ›
```

Expanded row:

```text
Matches 8   Runs 126   Wickets 2
[View profile]                         [⋮]
```

The overflow contains Edit details, Make captain/Change captain, Remove from squad and Delete profile where appropriate. “Remove from squad” and “Delete profile” must remain distinct and explain their effects.

## Recommended player experience

Create one searchable Player Profiles destination under Teams. Filters should include school, age group and role. A player row should show name, age group, role and current teams.

The player page should use:

- Overview — identity, roles, current teams, recent form and awards;
- Statistics — batting, bowling and fielding;
- Matches — newest first;
- Details — batting hand, bowling style, shirt number and privacy/profile-code information.

Place Edit in the top-right action area. Use visible selection chips for roles and styles, as already intended. Keep maintenance commands in an overflow menu.

When deletion is blocked or changes several teams, show the dependency in plain language: “Aiden belongs to Hillcrest U11 and Hillcrest U13. Removing the profile will also remove him from both current squads. Saved match scorecards remain unchanged.”

## Visual system changes

1. **Reserve accent-filled buttons for the primary action.** A normal screen should usually have only one.
2. **Use list rows for navigation.** Minimum touch target can remain 48 pixels while visible padding becomes smaller.
3. **Use hierarchy instead of containers.** Title, subtitle, divider and whitespace are often enough; do not place every row inside a card.
4. **Keep density consistent across styles.** Fieldside may use softer surfaces, Scorebook rules and lines, and Nightfall deeper contrast, but row height and information order should remain stable.
5. **Use status chips sparingly.** Captain, Live, Paused, In progress and Needs attention are good candidates.
6. **Show current values in menus.** “Display — Nightfall · Black · Teal” is more informative than “Display settings”.
7. **Use icons to aid scanning, not decorate.** Teams, matches, statistics, account, display, backup and help can each have one consistent line icon.
8. **Avoid horizontal tabs that silently overflow.** Use four tabs where possible, a clearly scrollable tab treatment otherwise, or a More tab.

## Suggested implementation order

### Phase 1 — clarity with limited risk

- Replace the general and match button stacks with grouped menu rows.
- Remove duplicate destinations and standardise names.
- Introduce reusable `MenuRow`, `ListRow`, `SectionHeader`, `StatusChip` and `OverflowMenu` components.
- Keep all underlying behaviour unchanged.

### Phase 2 — teams and players

- Build the Teams hub with Our teams/Opposition segments, search and filters.
- Add the team detail header and Overview/Squad/Matches/Stats tabs.
- Simplify player rows and move maintenance actions into overflow menus.
- Add clear dependency explanations for removal and deletion.

### Phase 3 — stable global navigation

- Add Home, Matches, Teams, Statistics and More bottom navigation outside active scoring.
- Turn the saved-match section into a searchable Matches destination.
- Preserve the existing match-level tabs when scoring or reviewing a match.

### Phase 4 — polish and validation

- Apply the same information structure to Fieldside, Modern Scorebook and Nightfall.
- Test at every text scale and on shorter phones.
- Run five task-based usability checks: create team, add player, change captain, find old match, back up data.
- Confirm that each task has one obvious route and that Back always returns to the expected parent.

## Recommended first prototype

Prototype these four screens before changing the full app:

1. More screen with grouped rows and current-value subtitles.
2. Teams hub with Our teams/Opposition and compact rows.
3. Team detail with Overview/Squad/Matches/Stats.
4. Player detail with Overview/Statistics/Matches/Details.

Use the imported demo season to populate the prototype. It contains enough teams, profiles and match statistics to expose layout problems that an empty database cannot reveal. Once those four screens feel coherent in all three styles, the same row and tab components can be applied to the rest of the management interface.

## Final judgement

Boundary Cricket does not need to become as broad as Stumps or CricScorer. Its advantage is a focused school and junior-cricket product with excellent local scoring, clearer privacy and school-specific live access. The management UI should express that focus.

The central change is simple: **show people and cricket information first; reveal management commands only when they are needed**. Stable destinations, object-centred tabs, compact informative rows and a restrained button hierarchy would make the app feel substantially more mature without disturbing the scoring experience users already like.
