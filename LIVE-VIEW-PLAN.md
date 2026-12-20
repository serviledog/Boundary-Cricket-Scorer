# Native live match viewer — development implementation

## Goal and navigation

Live Score opens a native browser of published matches. Browse supports team/name search, school/scorer codes and live/completed filters. Following stores favourite matches on this device. Broadcast setup contains the existing account, publishing, privacy and sharing controls. Selecting a match opens a native read-only match centre with Live, Scorecard, Overs, Comparison, Balls, Wagon wheel and Match stars tabs. Back returns through the viewer before leaving Live Score.

## Data and compatibility

Keep the public snapshot version at 1 for the existing website and database validation. Add optional `viewer` details with their own schema version: commentary rows with delivery references/attempts, partnerships, latest delivery shot, current partnership and calculated performance rankings. Generate everything from the scoring replay/analysis. Apply initials to every public player label and omit source events, private identifiers, roster profiles, audit archives and saved account information. Existing broadcasts remain viewable through their current aggregate fields; detailed pages explain when an updated scorer needs to republish. Corrections replace snapshots rather than append events. No production rules or website deployment is needed for these optional fields.

## Live connection and persistence

Read public Firebase paths without sign-in. Poll only while the viewer is visible and the app is active: selected match timestamp every five seconds, download the full score only when it changes; directory every thirty seconds. Never overlap requests. Abort on leave/background, time out stalled connections, retry with bounded backoff and offer manual refresh. Keep the last received view clearly labelled on connection failure, together with the broadcast timestamp and local receipt/check time. A paused broadcast and a completed match have explicit states. Save a bounded cache and following list per database URL, outside scored matches, career totals and broadcast credentials.

## Native presentation

Use existing theme/text/surface components, shared field diagram and score conventions. Pin match navigation, allow the content to scroll, and keep score totals, innings, target, run rate, current batters/bowler and this-over markers prominent. The lower Live region contains the most recent delivery, its shot direction only when recorded for that exact delivery, and recent commentary newest first. Provide large SVG FOUR!, SIX!, WICKET!, WIDE and NO BALL artwork. Do not infer boundaries from total runs or mistake retired hurt for a wicket. Initial loads, reconnect catch-up and corrections must not fire spurious new-delivery celebrations. Performance rankings are labelled provisional and are not an adjudicated player-of-the-match award. No scoring, editing, publishing or award-selection actions appear in the spectator match pages.

## Build sequence

1. Extend and test the privacy-safe public projection, including retirement, extras, corrections, duplicate initials and shot association.
2. Implement validated read-only client, bounded cache, lifecycle-aware refresh and following state.
3. Build browsing/setup navigation and every native match/statistics page, including aggregate fallback for older snapshots.
4. Add event artwork, accessible labels, colour contrast and shot display.
5. Verify mock service failures, background/resume, match switching, back navigation, refresh, legacy feeds and read-only controls. Run TypeScript, core and native-host tests; web bundle and inspect a visual preview.
6. Build the separate development Android package using the existing signing key. Verify APK package/version/signature and preserve the official APK.

## Acceptance and rollout

Two-device trial: updated development scorer publishes a test match, spectator follows it, then test boundaries, wickets, extras, Undo, corrections, innings change, pause/resume, internet interruption and completion. Older official scorers still provide aggregate pages; richer details appear after an updated scorer publishes. Phone layout, network recovery on an actual phone and battery behaviour require device acceptance before promoting this feature to official release. Background push notifications, automatic link interception, social chat and cloud-synced following are later features.

## Delivery status

Implemented and compiled as Boundary Cricket Development 2.2.0 (Android version code 28). The development package and prior signing certificate were verified; the official APK checksum is unchanged. TypeScript, 137 core tests and 23 current focused interaction checks passed. Native pages were also rendered through the actual web export at phone size and the reader opened an existing public legacy broadcast successfully. The older general UI suite has obsolete-label failures recorded in `artifacts/NATIVE-LIVE-BUILD-NOTES.md`. Physical two-device acceptance remains the rollout gate.
