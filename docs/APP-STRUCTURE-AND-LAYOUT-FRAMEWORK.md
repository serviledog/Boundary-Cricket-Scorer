# Boundary Cricket — app structure and layout framework

## Design goal

Boundary Cricket should open onto a calm, deliberate home screen that answers three questions immediately:

1. Is a match currently in progress?
2. What is the next thing I want to do?
3. Where can I find everything else?

The splash screen remains a brief branded introduction. It then opens **Home** every time. If scoring is in progress, Home presents one prominent match card with a clear **Resume scoring** action. It does not automatically drop the user into the scoring screen or show a long match list.

## Mobile app structure

```mermaid
flowchart TD
    Splash[Branded splash screen] --> Home[Home]

    Home --> Active[Active match card]
    Active --> Scoring[Resume scoring]
    Active --> Live[View or share live score]

    Home --> New[New match]
    Home --> Matches[Matches]
    Home --> Teams[Teams]
    Home --> Stats[Statistics]

    New --> Setup[Match setup]
    Setup --> Scoring

    Matches --> MatchList[Searchable match list]
    MatchList --> MatchCentre[Match centre]
    MatchCentre --> Summary[Summary]
    MatchCentre --> Scorecard[Scorecard]
    MatchCentre --> MatchStats[Statistics]
    MatchCentre --> Performers[Performers]
    MatchCentre --> Balls[Balls]
    MatchCentre --> Wagon[Wagon wheel]

    Teams --> TeamHub[Our teams / Opposition]
    TeamHub --> TeamDetail[Team detail]
    TeamDetail --> Squad[Squad]
    TeamDetail --> TeamMatches[Matches]
    TeamDetail --> TeamStats[Statistics]
    Squad --> Player[Player profile]

    Stats --> Season[Season overview]
    Season --> Batting[Batting]
    Season --> Bowling[Bowling]
    Season --> Fielding[Fielding]
    Season --> AllRounders[All-rounders]

    Home --> More[More]
    More --> Account[Account and subscription]
    More --> Publishing[Live scoring and public links]
    More --> Guide[Help and umpiring guide]
    More --> Appearance[Appearance and accessibility]
    More --> Data[Import, export and backup]
    More --> Settings[App and match defaults]
```

## Primary navigation

Use a persistent bottom navigation bar outside the scoring workflow:

- **Home** — current match and main actions.
- **Matches** — upcoming, in-progress, completed and archived matches.
- **Teams** — our teams, opposition teams and player records.
- **Stats** — season leaders, player performance and team records.
- **More** — account, live publishing, guide, appearance, data and settings.

This removes the burden from the hamburger menu. The hamburger or overflow menu should only contain actions that apply to the current screen.

During scoring, retain the focused match workspace. The existing match tabs remain available: **Scoring, Scorecard, Stats, Balls and Wagon wheel**. A back action returns to Home, where the active match remains visible.

## Revised home screen

### Header

- Boundary Cricket logo and wordmark at the top.
- A small account/status control on the right: **Offline**, **Signed in**, or **Live**.
- No large sign-up and log-in buttons in the header.

### Active match card

Show this only when a match is in progress or paused. Display one match: the match most recently scored on this device.

- Teams, innings score, overs and match status.
- A clear live-state label: **Live**, **Paused**, **Offline**, or **Not published**.
- Primary action: **Resume scoring**.
- Secondary actions: **View live score** and **Share**.

The full list belongs on the Matches screen.

### Primary actions

Use a two-column grid of four large square tiles:

1. **New match** — starts match setup.
2. **Open match** — opens the match list, with unfinished and recent matches first.
3. **Teams** — opens the team hub.
4. **Statistics** — opens the season overview.

Each tile has one clear, custom-consistent line icon and a short label. Icons should be roughly 30–34 dp, labels should remain on one or two lines, and the entire tile should be a touch target. Avoid emoji and mixed icon styles.

### Useful shortcuts

Less frequent destinations appear below the tile grid as compact, left-aligned rows:

- Live scoring and public links
- Umpiring guide
- Import, export and backup
- Appearance and accessibility

Each row uses a small leading icon, title, optional one-line explanation and chevron. This preserves visibility without making every destination look equally important.

### Account prompt

When signed out, show one quiet information panel above recent activity:

> Share live scores with parents by signing in to a Boundary Cricket account.

It contains a single **Log in or create account** action. Hide the panel when the user is signed in.

## Screen frameworks

### Matches

- Compact status filters: **In progress, Upcoming, Completed, Archived**.
- Search by team, school, age group or date.
- Group by date, newest first.
- Match rows show teams, date, format, score/result and live state.
- Selecting a row opens Match centre; no separate Open button.

### Teams

- Segmented choice: **Our teams** and **Opposition**.
- A search field and one **+** action in the header.
- School and team rows are alphabetic and left aligned.
- Each team row shows school, age group and player count.
- Selecting the row opens the team; overflow actions provide edit, export and delete.

### Team detail

- Clear title with school and age group.
- Tabs: **Overview, Squad, Matches, Stats**.
- Squad is a compact player list. Selecting a player expands useful details and actions.
- Captain and wicketkeeper appear as small role labels, not separate large controls.

### Player profile

- Tabs: **Overview, Statistics, Matches, Details**.
- Overview shows role, batting/bowling style and recent form.
- Statistics separates batting, bowling and fielding.
- Details presents editable choices directly in neat selection controls.
- The internal player ID never appears in ordinary lists.

### Statistics

- Season and team selector at the top.
- Categories: **Batting, Bowling, Fielding, All-rounders**.
- A featured performer and compact ranked list.
- Explain how each performance score was calculated.
- Allow a scorer to confirm or change Player of the Match.

### More

Use grouped settings rows rather than a grid of large buttons:

- **Account and live scoring** — account, approval/subscription, publishing and permanent links.
- **Cricket setup** — match defaults, rules and competition settings.
- **Appearance** — style, theme, accent and text scale.
- **Data** — import, export, sharing and backup.
- **Help** — app guide, umpiring guide, privacy and about.

## Visual system

The information structure stays identical across the three styles. Style changes affect treatment, not placement or navigation.

| Element | Fieldside | Scorebook | Nightfall |
|---|---|---|---|
| Primary tiles | Soft raised panels | Flat ruled panels | Deep neutral panels with a restrained accent edge |
| Lists | Compact tinted rows | Open rows with dividers | Compact dark rows with subtle separation |
| Active selection | Accent fill | Accent rule and light tint | Saturated accent fill |
| Cards | Rounded and layered | Flatter and more editorial | Rounded neutral charcoal |

Use the selected accent for active controls, key icons and live status. Keep destructive red reserved for wickets, deletion and errors.

## Layout rules

- Standard horizontal margin: 16 dp; 20 dp on wider phones.
- Grid gap: 12 dp.
- Minimum touch target: 48 dp.
- Primary home tiles: approximately square, never shorter than 112 dp.
- List rows: 56–72 dp depending on whether a supporting line is present.
- One primary action per screen or section.
- Titles and information icons share the same line and baseline.
- Lists are left aligned; buttons are reserved for actions rather than navigation rows.
- Support large text by allowing labels to wrap and rows to grow. Never move the bottom actions beyond the safe screen area.
- Bottom navigation accounts for the Android gesture/navigation inset.

## Recommended implementation order

1. Establish the five main destinations and the revised Home screen.
2. Route the four Home tiles and active-match card to existing screens.
3. Move secondary destinations into More and compact shortcut rows.
4. Restructure Matches and Teams using selectable rows.
5. Apply the shared structure to all three visual styles.
6. Refine Statistics and performer screens after the navigation foundation is stable.

This order changes the app's organisation first while preserving the established scoring screen and match logic.
