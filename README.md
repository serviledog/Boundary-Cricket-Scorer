# Boundary Cricket Scorer

An original Android-first school cricket scorer built with Expo, React Native, TypeScript and local SQLite. Scoring works fully offline with no account; optional live broadcasting to parents uses Firebase. Stumps screenshots and recordings informed the workflow; its branding and artwork are not bundled.

Source: https://github.com/serviledog/Boundary-Cricket-Scorer (private). Current app version: see `package.json`. Development happens on branches with pull requests into `main`; APKs are attached to GitHub Releases rather than committed. The latest review and its fixes are in [docs/REVIEW-2026-12-20.md](docs/REVIEW-2026-12-20.md).

> Sections below describe the history of earlier releases and may lag behind the current version.

## Install version 1.5.2 (Iowa connection and match deletion)

Copy `artifacts/Boundary-School-Cricket.apk` to your Android phone and open it in Files. Allow installation from Files when Android prompts. On a phone with version 1.0, 1.1, 1.2, 1.3 or 1.4 installed, choose **Update**. The package and signing key are the same, and the database is retained; do not uninstall first if you want to retain existing matches.

This is a release-mode personal test APK, with JavaScript and native SQLite bundled. Expo Go, internet and the computer are not needed to launch or score. Supports ARM32 / ARM64 phones running Android 7.0 or later. Phone acceptance checks below remain necessary.

## Updated scoring workflow

- Fixed score summary, active batter/bowler figures, recent balls and scoring controls. No vertical scrolling for ordinary scoring. Compact phones use one row of six run buttons; taller displays use two rows. Lists, settings and detailed entry forms can scroll.
- Clear Home/Away team selection with search and inline team creation. Opening selections proceed facing batter → partner → bowler.
- Empty squads are allowed. Players per side is explicit; unknown places become Home 1 / Away 1, etc. A name field selects its existing contents on focus, so typing replaces them.
- Add or rename players during the match from player lists, from More → Manage batting players. Add player is fixed at the bottom of selection lists. These edits belong to the match and preserve the player's identity and figures.
- Dots and simple runs score immediately. Wide, no-ball, bye, leg-bye, unusual runs and wickets use a review/confirm form. Back cancels an unconfirmed delivery. Quick 4/6 buttons mean boundaries; Other runs can record a running 4/6 without a boundary.
- Wickets collect dismissal, dismissed batter, optional fielder and (for run-outs) ends/completed runs. The wicket commits before the next-batter list opens. A last-ball wicket selects the batter first, then the bowler. Neither is required after an innings-ending ball.
- Over end opens the next-bowler selector automatically. Closing a selector leaves scoring blocked until required players are chosen.
- Undo reverses the latest delivery, incident or early over closure and following dependent player/innings selections in one transaction. An early over closure can be undone independently of its last delivery. Player names and rule changes stay saved. Original events remain in the audit table.
- Full figures and event history are under Scorecard. Occasional actions are under More.
- Light theme is the default; **Settings → Colours & dot display** offers Dark and Black backgrounds plus blue, green, teal and purple accents and a **Show dot balls as 0** option. These choices persist on this device and do not affect figures.

## Rules and changes during a game

Match Settings is available from the scoring header. Defaults are 20 overs, six counting balls per over, ten wickets, one-run wide/no-ball penalties, neither counted in the over, no delivery cap and no junior extra credit. Set the wicket limit for the agreed players per side; it is independent of how many names are known.

- The optional maximum deliveries cap counts every attempt, including wides/no-balls. An over ends at its counting-ball limit OR the delivery cap, whichever comes first. With six counting balls and cap eight: no extras needs six deliveries; one non-counting extra needs seven; two needs eight; four is still capped at eight. Multiple runs on one wide/no-ball remain one delivery attempt.
- Counting a wide/no-ball in the over and counting a wide as a ball faced are separate options. No-balls count as balls faced by default. Penalties are independently configurable.
- Junior credit has separate wide, no-ball-penalty, bye and leg-bye switches, all initially off. Selected extras also increase the facing batter's runs while remaining extras. The team total counts them only once. Scorecard shows credited amounts and explains why adding batter figures and extras can double-count credit. Junior credit does not add boundaries or rotate strike.
- Rule changes are saved as events and affect future deliveries. Balls per over and maximum-delivery changes take effect next over when the current over has begun. Other scoring options take effect on the next delivery. Earlier figures are not recalculated using new rules. A pending change is shown in Settings.
- Odd additional runs swap ends; penalties do not. Over end swaps ends again. Run-out entries specify whether the survivor faces before that over-end swap. Incoming batter faces after other supported dismissals.
- Byes/leg-byes are not charged to the bowler. A no-ball penalty is charged to the bowler; additional no-ball byes/leg-byes are not. Run-out is not a bowler wicket. Run-out, hit the ball twice and obstructing the field are supported on a no-ball; run-out, stumped, hit wicket and obstructing the field are supported on a wide.
- Capped overs display as completed overs even if they contain fewer counting balls. CRR uses completed overs plus the current over's counting-ball fraction. Bowler figures use the same completed-over convention for caps.
- Bowling quotas (maximum overs per bowler, counted by balls actually bowled) and the no-consecutive-overs rule are enforced. Ending an innings by hand asks why: all out, declared/time, time up (draw) or abandoned (no result).
- No automatic free hits, fixed batting pairs, last-batter-alone formats, penalties/bonus runs, DLS or rain adjustments. Confirm school-specific rules with the umpire. Wagon wheels, cloud sync and publishing remain outside this version.

## Saving, recovery and existing matches

`src/cricket.ts` replays ordered scoring, player and rule events. SQLite commits each confirmed action synchronously before the updated score is shown, with WAL and full synchronization. A failed write reports an error and does not advance the score. An unconfirmed form has not changed the score.

Opening the app resumes the last active match, including pending batter or bowler selection. Using Back to return to the match list leaves the match saved for later. Database initialization adds a preferences table without deleting existing teams, matches or events. Version 1 events remain readable and use their original rules until you change them.

Uninstalling, clearing app data or losing the device can remove its local database. Use Backup & restore to save a copy outside the app before losing access to its data. Expo Go has separate storage from the standalone app.

## Build locally on this computer

The free Android tools are installed separately in `.local-build-tools/`, which is ignored by version control. Rebuild with:

```bash
cd "/home/james/Documents/Projects/Cricket Scorer"
bash scripts/build-apk.sh
```

The APK is saved to `artifacts/Boundary-School-Cricket.apk`. Earlier APKs and signing-key backups are preserved in `.local-build-tools/backups/`. Native generated files live in `android/`. This APK uses the existing development signing key, so it can update versions 1.0, 1.1, 1.2, 1.3 and 1.4. Production signing/publishing are not configured.

On a different computer install Node.js 24 LTS, JDK 17, Android SDK API 36, build tools 35/36, NDK 27.1.12297006 and CMake 3.22.1 using [Android Studio](https://developer.android.com/studio). Set JAVA_HOME and ANDROID_HOME, then:

```bash
npm install
npx expo prebuild --platform android --no-install
bash scripts/build-apk.sh
```

Dependency/tool downloads need internet. No EAS account or cloud build is used. The pnpm lockfile pins the validated dependency tree; for development prefer `pnpm install --frozen-lockfile` with pnpm 11 over mixing package managers.

## Development preview and checks

To run from the source, install Node.js 24 LTS and an Expo Go version matching the SDK in `package.json`, then:

```bash
npm install
npx expo start --lan
```

Keep the phone and computer on the same Wi-Fi and scan the QR code in Expo Go. A development cold start may need the computer; the standalone release APK bundles its code for offline cold starts.

```bash
npm run typecheck
npm test
npm run test:ui
```

The scoring/persistence suite exercises real Node SQLite, old match compatibility, capped overs, prospective settings, junior credit, strike, wickets, innings, and atomic Undo. React interaction tests use host stand-ins and real SQLite to exercise team setup, immediate scoring, cancellation, wicket recovery, player addition/rename, bowler prompts and preference persistence. They do not substitute for native Android layout or device testing. See `artifacts/BUILD-INFO.txt` for the delivered build's checks.

On the Honor X6c (Normal text, Small display), verify both themes, all scoring buttons without vertical scrolling, name replacement, and list search. Score a wide plus additional runs, a no-ball with leg-byes, a run-out on the last ball, and an eight-delivery capped over. Close/reopen while waiting for a batter and while waiting for a bowler. Undo a last-ball wicket after both selections. Repeat offline, then finish the innings and chase. Check outdoor legibility before using it for a real match.

## Default settings in version 1.2.0

The opening-screen hamburger menu opens Settings, with Default match settings, Display settings and Teams & players. Default overs, over length/cap, penalties, junior-credit options, players per side and ball type save locally and prefill each new match. Setup shows a summary and requires confirmation before creation; Review / change for this match allows an override without changing the saved defaults. Existing matches keep their own settings. The previously discussed restrictions on changing rules during a game remain deferred.

## My Teams management

- Home and Settings now open **My Teams**. Create teams by choosing an existing school or typing/saving a new school, selecting Under 8–18 and a season year. Team name is optional; school + age group identifies the squad. An optional name distinguishes A/B squads.
- School initials are suggested and editable when adding the school. The first team for a school with no player pool gets the default number of placeholder profiles (e.g. WKS 1, WKS 2). Subsequent squads select from that school's existing player pool, or create new profiles.
- Player profiles have stable IDs, full names and optional dates of birth when known. Names select their current contents on focus. Team lists can reuse the same profile across squads/years, remove membership while retaining the profile, and edit profile details.
- Year-end age is selected year minus birth year, regardless of birthday month/day. Players born in 2015 therefore group as Under 11 for 2026 and Under 12 for 2027. Unknown birthdays appear under Age unknown. Younger/older eligibility is not enforced as a competition rule; older players are labelled and team selection stays manual. Teams are not moved to another age group automatically.
- Profile edits update future team selections; historical match snapshots stay unchanged. Legacy teams are retained and can be assigned a school/age group and have their existing members linked to profiles.
- Export all roster data or a single team as a versioned Boundary JSON file. Android's folder picker saves the export; Share opens the native share sheet. Other users choose the file under Import / export / share lists, or paste its JSON. There is no automatic cloud transfer, and matches/scores are excluded.
- Files contain names, birthdays, profile IDs and memberships. Import previews new records and conflicting IDs; existing details are kept unless explicitly choosing incoming conflict details. Same-name schools are reconciled, profile IDs stay stable and different IDs are not silently merged by name. Invalid/unsupported files are rejected. File limit is 2 MB. Confirmed imports save in one SQLite transaction.
- File selection and sharing use native Android controls. Verify these on your phone before relying on a backup.

## Scorecard and Stats in version 1.2.0

- Tapping the batters block opens position selection and the team list. Switching keeps the outgoing batter not out with their own figures, and they may return. Tapping an active name directly selects that batter to face; it does not rename them. Renaming remains in More → Manage batting players. Tapping the bowler block opens the bowling list.
- This Over is shown separately from completed overs. Up to three recent overs appear underneath when screen space allows; smaller displays prioritize the live over so scoring controls stay available. The scorecard includes the full over record. Over summaries are replayed using each over's actual rules, including historical delivery caps, rather than splitting by today's over length.
- Scorecard now has an innings selector, batting columns (R, B, 4s, 6s, SR), dismissal details, extras/total, yet-to-bat list, bowling columns (O, M, R, W, Econ, Wd, Nb), fall of wickets and over history. Junior extra credit is identified separately. A maiden is a completed over with no runs charged to its sole bowler. Split-over bowling uses each bowler's share; mixed-length overs use decimal equivalents with an explanation.
- Stats includes a Manhattan over-runs chart with red seamed cricket-ball wicket markers, and a cumulative run-comparison line chart. Chart colours adapt to both themes, axes scale to actual play, and accessible summaries accompany the graphics. Partial overs are outlined. Wagon-wheel graphics remain deferred until shot directions are recorded; no placement is inferred.
- Delivery wickets now cover Bowled, Caught (including caught-and-bowled via fielder selection), LBW, Stumped, Hit wicket, Run out, Hit the ball twice and Obstructing the field. Permitted options depend on delivery type. The latter two can occur on no-balls, and obstruction can occur on wides; these do not give the bowler a wicket. For obstruction, the scorer enters umpire-awarded runs/ends, including any disallowance after preventing a catch.
- Between-ball incidents are separate saved events: run-out of the non-striker before delivery (often called Mankad), Timed out while awaiting an incoming batter, Retired out, and Retired hurt. No delivery, ball faced or bowler wicket is added. Retired hurt adds no team wicket and permits a manual return when authorized. Retired out adds a team wicket. Timed-out decisions are manual; the app does not impose a competition timer. Undo handles these events and dependent selections atomically.
- Over the fence and one hand, one bounce remain disabled local variations until the competition defines them. Standard options were checked against the [MCC 2026 Laws](<https://www.lords.org/getattachment/d9eb43d5-5935-4634-b170-da698e0e9d6e/Laws-of-Cricket-2017-Code-4th-Edition-(2026).pdf>), especially Laws 21, 22, 25 and 32–40. This is a scoring recorder; the umpire makes the dismissal decision.
- React Native SVG was added for offline charts. Native layout and graph interaction still require phone testing. The previously requested restrictions on changing match rules remain deferred.

## Match sharing and backups

From Scorecard or **More → Share & export match**, share a short match summary as text, a printable summary PDF, or the full scorecard PDF. These reports include active scores only; junior extra credit is explained separately. They exclude player birthdays and profile IDs. Android opens its share sheet so you choose the destination.

**More → Share & export match** also exports a single-match JSON backup, including its starting squads, rules, every saved event and Undo history. It excludes the school-wide player library and app preferences. **Home ☰ → Backup & restore** exports a full JSON backup containing all matches, schools, teams, player profiles (including birthdays), and saved preferences. Keep full backups somewhere private and outside the app.

Restore accepts a selected JSON file or pasted JSON, with a preview before confirmation. Existing matches are retained. An identical match is skipped; a match with the same ID but different progress is restored as a separate copy. Reimporting that same backup does not make another identical copy. Roster conflicts keep existing details unless you select incoming details. Restoring preferences is optional. All confirmed restoration writes happen in one transaction; a failed restore leaves existing data intact. Backup file limit: 25 MB. These JSON backups are app-specific, versioned files, not PDFs.

Before a real match, try sharing both PDF formats and text on the Honor X6c, exporting a full backup to Downloads, then restoring it and confirming that an identical match is skipped. Native file selection, PDF creation and sharing still need this physical-device check; automated checks use native stand-ins. No backup leaves the phone automatically.

## Version 1.3.0: branding, early over ending and colours

The Android launcher now shows the supplied Cricket Logo. Opening the app shows a short navy splash with the logo in the lower centre, Boundary Cricket Scorer above it and © J. Pickering at the bottom right. The original logo is preserved under `assets/branding/pickering-cricket-logo-original.png`; smaller native launcher and splash assets are derived from it. Android may first show its standard system launch icon before the full branded screen.

Home settings and in-match settings use the same three-line menu icon, with distinct accessibility labels. Display settings offer Light, Dark and Black backgrounds and Blue, Green, Teal and Purple accents. Twelve combinations keep the same scoring layout and save immediately. Existing light/dark preferences and older backups remain supported. Backup validation also accepts the new choices.

**This Over → End over** and **More → End over early** open the same confirmation. Cancel leaves the score unchanged. At least one delivery and complete player selections are required. Confirmation closes the current over, marks it as ended early, swaps ends and requests a bowler; it ends the innings instead if the allotted overs are used up. No fictitious balls, runs or wickets are added. Following the existing capped-over convention, it counts as one completed over toward the innings limit and run rate, and a sole bowler receives one over equivalent. Split-over bowling retains actual fractions, consistent with existing split capped overs. Recorded balls faced and counting deliveries remain unchanged. An early closed scoreless sole-bowler over counts as a maiden under this convention. Confirm the convention with your match umpire.

Early closure is a saved event. Undo reopens it and reverses the following bowler selection, keeping the last delivery. Another Undo then reverses that delivery. It survives app reopening and match/full backups. Version 1.3.0 understands these events; older app versions will reject backups containing them, so update both devices before sharing new backups.

Version 1.4.0 adds optional wagon-wheel entry as described below.

Physical-device checks for this release: cold launch and resume the app; check title, logo and copyright; check the home-screen icon; score two balls, cancel End over, confirm End over, select a bowler, close/reopen and Undo; verify the previous over returns without deleting a ball. Try all background/accent combinations outdoors. The requested scoring-rule locking changes remain deferred.

## Version 1.4.0: player profiles, career statistics and wagon wheel

Player creation still needs only a name. Under **My Teams → Player profiles → Edit**, expand **Playing details · optional** to choose Batter, Bowler and/or Wicketkeeper, batting hand, bowling arm, bowling style and optional shirt number. Select both Batter and Bowler for an all-rounder. Unknown is an explicit option; nothing is guessed. Date of birth remains optional. There are no accounts, emails, photos, rankings or professional feeds.

The visible player ID now follows school initials, first-registration year and a sequence, such as **wks-26-001**. Existing profiles receive a short code during the update. Codes remain when names, school details or age groups change; new seasons do not renumber players. A separate permanent internal key keeps match links stable and avoids merging different players from schools sharing initials. Imported duplicate short codes receive the next available local code; internal identity remains unchanged. Details and codes are included in roster exports and full backups. Update both devices to keep these new fields when transferring files.

Career statistics appear below the profile editor. Completed two-innings matches are included by default, with **Include matches in progress** available. Totals are calculated from active events in saved local matches, matched by permanent profile link or a known team-member ID, never by name. Names changed during a match retain the original profile link. Unlinked historical entries are not guessed. Match count means appearances in the saved playing squad; batting innings, runs, balls, highest score, average, strike rate, boundaries, bowling totals, best bowling and recorded fielding are shown. Junior credit is displayed separately from bat runs; the main batting figures retain the match's junior scoring convention. Not-out innings have no dismissal in the average denominator; an unavailable average/rate displays a dash. Economy uses each recorded over's convention. Fielding counts only explicitly named fielders. Restored separate match copies count as separate saved records. Roster-only transfers do not contain matches; transfer match/full backups as well to carry the underlying statistics.

Enable **Record wagon-wheel directions** in match settings or default match settings. It starts off. Positive bat runs, including bat runs on a no-ball, open a field diagram before saving. Tap a point and choose **Confirm direction & save ball**, or choose **Skip direction & save ball** to record no location. **Cancel delivery**, Back, or closing the app before confirmation leave the ball unrecorded. Dots and extras alone do not prompt. The view is fixed behind the striker looking toward the bowler at the top; it does not mirror the diagram for left-handed batters. Handedness is stored with a shot when known, and remains optional. Each shot is part of its delivery event, so saving, Undo, app recovery and backups remain consistent.

**Stats → Wagon wheel** shows only captured shots, with innings and batter selection. The runs displayed beside the wheel are the located bat runs, not the complete batting total. Skipped shots, old deliveries and junior extras are never assigned invented directions. The field position records direction and placement, not measured distance or automatic boundary detection.

Display settings now show colour swatches instead of word buttons: 12 accent palettes with Light, Dark or Black backgrounds (36 combinations). The selected palette is marked with a tick and named beneath the swatches for clarity. All combinations meet the checked text contrast threshold. Native Android sizing and outdoor readability still need phone testing.

Acceptance checks: enter a player using a name only; reopen their profile, save optional details and confirm the short ID stays the same; inspect completed statistics and the in-progress toggle. Enable shot recording in a test match; try Cancel and Back, Skip, a selected point, Undo and reopening offline. Confirm wides/byes do not request a shot and no-ball bat runs do. Export and restore a backup, then check its wheel and player profile. Existing in-match scoring-rule locks remain deferred.

## Version 1.4.1: field placement and scoring layout refinements

The field is now a fixed green in every display theme and uses the available screen width and height. Shot entry has its own fixed layout, with Confirm, Skip and Cancel below the field. Keeper is at the top and Bowler at the bottom. The pitch extends below the batsman's crease, which is aligned with the centre of the radiating lines. The field can be tapped or dragged; the point follows the finger without saving. Touching the margins or dragging outside the circle clamps the point to the boundary in the same direction. Confirmation is still required, and Cancel/Back still leave the score unchanged.

The new view rotates end-for-end. Stored coordinates retain the original view, so old shots rotate consistently and no saved event or backup needs to be rewritten. New touches convert back to the same canonical coordinates. New and old shots therefore remain aligned across versions.

The Manhattan chart now reserves a slot for every configured over and labels the full allotted range from the start. Bars retain their width and position as overs are added. Changing the configured innings length can change the scale; the chart never cuts off overs that were already recorded. The wicket button uses the same red background and white text in Light, Dark and Black. Other danger buttons use the same readable treatment.

Match Actions starts with Match settings, Display settings, Share & export match, Backup & restore, and My Teams & player profiles. Existing player/incident actions follow. End over early is directly above End innings early at the bottom of an active innings.

Phone acceptance: check full-width field sizing and visible confirmation buttons on the Honor X6c. Tap the corners outside the circle, drag through the boundary and back in, release, then Confirm or Cancel. Compare a saved earlier shot under the rotated orientation. Check that the first Manhattan bar does not resize after the next over, and verify the red wicket button on all three backgrounds. Automated tests use native host stand-ins; actual Android gesture delivery and layout still need this physical-device check.

## Version 1.4.2: new artwork and independent text sizes

The opening splash now uses the supplied Boundary Cricket title artwork above the new cricket logo, retaining the bottom-right © J. Pickering credit. The Android launcher icon uses the new logo too. Original artwork and previous assets remain preserved.

Open **Display settings → Text size** to adjust **Menus & other screens** and **Live scoring** independently from 75% to 125%, in 5% steps. Both start at 100%; try menus at 85% and scoring at 100% to keep the scoring controls familiar. Menu sizing covers forms, lists, scorecards and scoring dialogs; scoring sizing covers the live scoring screen. Previews and a reset button are provided. Button touch areas retain their minimum sizes. Android's own font-size setting still applies; chart artwork labels and exported PDF styles retain their own sizing.

Choices save immediately on this device and are included in full backups. Older preferences and backups remain supported. This update does not alter match rules or existing scoring events.

Validation: TypeScript, 70 automated checks, local Android release compilation, APK integrity and matching update signature. The splash artwork composition was previewed visually. Check the splash, launcher icon and preferred text sizes on the Honor X6c; physical phone acceptance testing has not been performed here.

## Version 1.5.0: optional Firebase live scores

The app can publish selected matches to a read-only parent website using Firebase Realtime Database and classic Hosting. Setup instructions are in [FIREBASE-SETUP.md](FIREBASE-SETUP.md). A real project is not bundled until configured; no match is published automatically. Home Settings and Match Actions include **Live score for parents**. The parent site provides live listings, scorecards, batting/bowling figures, extras/junior credits, fall of wickets, ball-by-ball history and three charts.

Local SQLite scoring remains authoritative. Failed publications retry the latest saved score while the app is open and signed in; Undo and corrections replace the public snapshot. From version 1.10.1, account login is restored automatically on this device using an encrypted refresh token in Android Keystore-backed SecureStore. Passwords and short-lived access tokens are never persisted. Logging out removes the saved login. An offline launch offers automatic-login retry; revoked saved credentials require login again. Device-specific publishing state is excluded from cricket backups and cannot be restored through them. Initials are the default online display; published matches are publicly listed.

This slice does not add PDF hosting, background Android publishing, private match access or the final-match publishing popup. The existing APK and signing key are preserved under `.local-build-tools/backups/v1.4.2/`. Local verification includes access-control tests with the official Firebase emulators, web rendering tests and a mobile-width sample-data browser preview. Production deployment and a two-device internet trial require the user's Firebase project setup.

## Version 1.5.1: Iowa connection and safe project switching

Live scores now use the separate free project `boundary-cricket-live-us`, with its first Realtime Database in Iowa (`us-central1`). The Belgium project remains intact. The parent website stays at https://boundary-cricket-scorer.web.app/ and reads the Iowa database. Rules are deployed and the supplied new scorer UID is approved. Scorer passwords/accounts were not copied; use the scorer account created in the new project.

If this device saved the previous project configuration, open More → Live score for parents → **Use updated live-score connection**. Previous sharing settings are archived locally; matches/events are unchanged. Sign in to the new scorer account and explicitly publish the match again. If the device has no saved override, the new defaults are already selected. This action does not delete any old published copies. Publishing state remains excluded from match/full backups.

The permanent spectator site and its detailed scorecard/statistics views have been checked using temporary fictional match data. A physical phone scoring trial remains for the user. The app must remain open and signed in to send updates; SQLite continues to save each ball offline.

## Version 1.5.2: long-press match deletion

On the home screen, hold a saved match for Match options → Delete match, then confirm. Cancel at either step preserves it. The match row also exposes an accessibility action for its options. Deletion removes the match and all its event/audit rows in one SQLite transaction and clears its saved resume pointer. Teams, players, other matches and existing exported backup files are retained. This also removes the match from locally calculated career statistics.

Any current publishing record is disabled and its online removal queued in that same transaction. The queue survives closing/reopening after the local match has gone. The app must be signed in to the matching Firebase project and connected to remove the public copy; it can remain visible until that succeeds. Archived sharing metadata retains removal identifiers, with cached score snapshots cleared. A backup exported before deletion can restore the cricket match. No existing match was deleted during development.

## Version 1.6.0: compact spectator feed and easier sharing

The parent website now uses smaller type, tighter tables/cards and shorter charts while keeping touch controls large enough for phones. The website address is unchanged. Android's Live score for parents page now displays QR codes for the permanent website and individual matches. When signed in, existing published matches automatically receive a reserved ten-character short link on the next successful sync. Old links continue to work. Aliases cannot be reassigned; removing a published match leaves its link showing that the match is unavailable.

On the scoring page, **☰** opens the management menu (match settings, display, share/export, backup, teams/profiles and live publishing). **More** opens a grid of the existing quick match actions: swap facing batter, change bowler, between-ball dismissal/retirement, end over early and end innings early. No new penalty, abandonment, D/L or target-adjustment rules were added. The Light background is slightly darker and Mid-grey joins Light, Dark and Black. All 48 background/accent combinations pass text contrast checks.

Install `artifacts/Boundary-Cricket-Scorer-1.6.0.apk` over the current app without uninstalling. Match data and the signing key are preserved. Open a match → ☰ → Live score for parents, sign in and let publishing connect to see the short link. The printable branded guide is `output/pdf/Boundary-Cricket-Login-Guide.pdf`; its account fields are intentionally blank for handwriting. Parents need no login.

Validation: TypeScript passed; 88 application checks passed; official local Firebase database emulator verified alias ownership, collision rejection, immutability, anonymous access and publication/removal rules. The compact feed and short-link route were checked with sample data, and the deployed catalog still connects. The PDF was rendered and inspected; both app-generated and printed QR codes were decoded automatically. APK update signature, bundled code and native modules were verified. Physical Honor X6c layout and camera scanning remain for user testing.

## Version 1.7.0: display editor and compact scoring panels

Display settings now offer six background styles (Light, Warm, Cool, Mid-grey, Dark and Black), nine foreground choices and 24 palettes ordered from neutral through warm/cool hues. The Advanced switch reveals nine named colour roles. Each opens an 84-swatch selector, from neutral/pastel to saturated/dark, with optional six-digit hex entry. Custom choices persist and round-trip in backups; disabling Advanced restores the selected preset without deleting the saved custom colours. Text adjusts independently to the actual background of cards, buttons and inputs. Preset combinations pass 4.5:1 text contrast checks; custom text/button colours automatically fall back to readable black or white. The red wicket action remains fixed.

Menu/scoring text scales use compact rows. Show dot balls as 0 is in match settings (also accessible when editing defaults/setup settings), keeping its existing device display preference. Help prose on the edited screens has been moved behind information icons that dismiss with Back, × or a tap on the bubble/background. Actual score figures, delivery confirmation and important migration/deletion warnings stay visible.

The live header uses school initials and age group for both teams. The score block shows the batting school's full name, and the result uses short team labels. Legacy teams without school metadata use initials from their existing name. Detailed scorecards and team-management names are preserved.

Scoring popups for extras/other runs, wicket details, wagon wheel, between-ball incidents and More now occupy a bottom sheet. The sheet uses the available space below This Over, capped near half the screen; score and player blocks remain visible. Extras have a numeric [-]/[+] control and compact preview, with confirmation fixed below the scrolling content. No score is saved on cancellation or Back. The wagon wheel keeps drag, outside-boundary clamping, Skip and Cancel.

The app's run comparison now connects recorded over totals with a bounded monotone cubic curve; no controls run backwards or outside adjacent recorded totals. Both innings use solid lines. The last in-progress over uses its recorded counting-ball progress. Manhattan bars retain wicket balls and over labels but omit run numbers above each bar.

Match setup has a separate format block below Teams. T10, T20, 30-, 40- and 50-over basic scoring presets set six counting balls per over, one-run wide/no-ball penalties, no counting of wides/no-balls, no delivery cap and up to ten wickets (limited to squad size minus one). Selecting a preset resets junior credit rules and preserves the optional shot collector; the confirmation page shows the resulting rules. Custom overs changes only the innings limit. These are basic scoring templates, not full competition regulations: free-hit, powerplay, bowler-quota and D/L enforcement are not added. School-specific changes remain configurable. References: [ICC playing conditions](https://www.icc-cricket.com/about/cricket/rules-and-regulations/playing-conditions), [ICC six-ball overs](https://www.icc-cricket.com/news/mens-odi-match-clause-17-the-over).

Validation: TypeScript passed, 72 core checks and 25 interaction scenarios passed (97 total). This includes colour contrast across all 144 background/palette combinations, per-surface text and input contrast, colour-selection cancellation/persistence, custom-colour backup validation, sheet confirmation placement/cancellation, preset behaviour, short school labels and monotone graph geometry. New chart output was rendered and inspected. APK update signature and bundled/native modules are verified separately. Layout, keyboard and gesture acceptance on the physical Honor X6c still require user testing. Version 1.6.0 and its signing key are preserved under `.local-build-tools/backups/v1.6.0/`.

## Version 1.8.0: three styles with independent theme and accent

Appearance now has three independent choices: Style (Fieldside Material, Modern Scorebook, Nightfall), Theme (Light, Soft grey, Mid-grey, Charcoal, Black), and Accent (Teal, Green, Cobalt, Sky, Violet, Rose, Coral, Amber). All 120 combinations are available. The neutral surfaces, text and dividers are independent of the accent. Text uses the theme's readable neutral colours; the wicket action remains red with white text.

Fieldside Material groups score and player information in flat, rounded panels. Modern Scorebook uses an unframed score, table rows and separators, with squarer controls. Nightfall centres the score and shows each active batter in a separate tile. The selection also changes shared cards and controls across menus, setup, profiles, scorecards and statistics. Player selections and scoring events retain their existing behaviour.

Foreground and Advanced controls have been removed from the appearance screen. Existing preferences migrate to the new model while preserving dot/zero display and both text scales. Legacy custom-colour values remain stored for backup compatibility but do not override the new styles. Warm/Cool map to Soft grey; older accents map to a corresponding supported hue. New installations start with Nightfall / Black / Teal, reflecting the chosen design preview. Existing installations retain their closest theme/accent and start with Fieldside Material until a style is selected.

Open ☰ → Display settings to choose Style, Theme and Accent; the same display settings are available from the home menu. Choices save immediately, independently, on this device and are included in full backups. Appearance changes do not modify matches, teams, players or online publication settings.

Validation: TypeScript passed; 75 core checks and 26 interaction scenarios passed (101 total). The new checks cover all 120 combinations, neutral-surface independence, readable text, migration/idempotence and style/theme/accent persistence. Batter selection, extras cancellation and confirmed Undo were exercised in all three layouts. Existing scoring, local persistence, backup/restore and live-publishing checks continue to pass. Physical phone layout acceptance remains for the user. Previous APK/signing key preserved under `.local-build-tools/backups/v1.7.0/`. Website and Firebase configuration are unchanged.


## Version 1.8.1: score hierarchy and larger scoring panels

The score summary follows the supplied mock-ups. Fieldside and Modern Scorebook place a large total on the left and group overs, run rate, innings and extras on the right. Nightfall centres the larger total, places innings/extras beneath it, and aligns run rate, extras breakdown and overs along the bottom. School name remains above; a second-innings target remains visible on its own line. Totals shrink to fit when necessary, and retain the scoring text-scale setting.

Wicket and shot-direction sheets now extend to the measured bottom of the score summary. Other scoring sheets retain their smaller size below This Over. Shot entry omits the redundant batter/runs/hand heading and gives the field all remaining space above the fixed action buttons. The pitch uses proportional geometry, with the striker crease at the radial origin and separate, mirrored wickets. Stored shot coordinates and boundary dragging are unchanged.

Cobalt, Coral and Amber have stronger blue, red and orange accents. Mid-grey has darker neutral surfaces; text contrast remains checked across all 120 appearance combinations.

Validation: TypeScript passed; 76 core checks and 27 native-host interaction scenarios passed (103 total). Added checks cover proportional pitch geometry at four field sizes, score-anchored wicket and shot sheets, compact extras, removal of the redundant shot heading and cancellation without saving. Rendered wagon-wheel output was visually inspected. Physical phone layout and gestures remain for device acceptance. Version 1.8.0 APK and signing key are preserved under `.local-build-tools/backups/v1.8.0/`. Website and Firebase configuration are unchanged.


## Version 1.8.2: scoring space, neutral greys and team deletion

The score total is slightly smaller in all three layouts. Nightfall batter tiles move fours and sixes to a compact right-hand column beside runs/balls, reducing tile height. This Over reserves its full measured height and the horizontal ball row cannot shrink vertically. The scoring page fills the screen normally and can scroll vertically when larger text or a smaller screen needs more room. The score and over sheet anchors remeasure on scrolling; expanded sheets stay below the app header if the score has scrolled away.

Soft grey and Mid-grey have darker neutral surfaces. Charcoal background, card and raised surfaces now use equal RGB channels for a neutral grey tone. Existing accent selections, fixed red wicket action, text scale and match data are retained. Text contrast remains checked across all 120 combinations.

My Teams → open a team → Delete team offers a confirmation naming the selected team. Deletion removes only the saved squad; saved match snapshots/events, schools, player profiles and other squads remain intact. Removed teams disappear from future match selection, and any setup selection using that team is cleared. Profiles remain available for other squads and career statistics.

Validation: TypeScript passed; 77 core checks and 30 native-host interaction scenarios passed (107 total). Added coverage exercises ball-row space and scrolling at 85%, 100% and 125% in all three styles, boundary figures beside the batter score, deletion cancellation/confirmation, preserved match history and profiles, and actual SQLite reopen after deletion. Physical phone layout, scrolling and gesture acceptance remain for device testing. Version 1.8.1 APK and signing key are preserved under `.local-build-tools/backups/v1.8.1/`. Website and Firebase configuration are unchanged.


## Scoring layout prepared after 1.8.2 — included in 1.9.0

The scoring controls and This Over now sit in a non-shrinking bottom area outside the vertical information scroller. Only the score, batters/bowler and any previous-over history scroll when space is tight. The information region can shrink to the remaining viewport; controls do not become scroll content. Button labels stay on one line and can fit their available width. The overview uses tighter spacing and a shorter BATTERS heading, with compact cards when its measured viewport is small. Previous-over history is shown only when there is room beneath the score and players.

The standalone End over button is removed. Holding the This Over area (including the ball row) for 550 ms opens the existing early-over confirmation. A normal tap does not end the over. The action is unavailable before the first delivery, while another player choice is required, or when the innings has ended. More → End over early remains available, along with an accessibility activation action. Live-over balls are larger; horizontal scrolling remains available for long overs.

Information icons in Match settings now share a row with their corresponding section headings. Information dialogs retain tap-anywhere dismissal and the close icon.

Validation: TypeScript and 32 native-host interaction scenarios passed. The fixed-control structure is checked at 75%, 85%, 95%, 100% and 125% across all three styles, including initial entry, scrolling the information region, the current over, every scoring key and the bottom navigation actions. Long-press cancellation/confirmation, accessibility activation and information-heading placement are covered. These are host interaction/layout-structure checks; physical phone bounds, scrolling and press gestures still need acceptance testing after a future build. These changes were initially held without an APK rebuild and are now included in version 1.9.0. Website and Firebase settings remain unchanged.


## Version 1.9.0: compact teams, expandable players and captain selection

Home offers My Teams and Other Teams. Existing teams stay in My Teams; a team can be moved through its header menu or assigned a group when edited/created. Both groups remain available for match setup. Team lists sort by school A–Z, then numeric age group, and show school name, u-age and player count. The whole row opens the squad; there is no separate Open button or duplicate My Teams back button. The header Back handles navigation through team management. The header hamburger holds team editing, moving, deletion, profiles and roster transfer; + starts team or player creation.

Roster rows resemble a scorecard list and expand to completed-match totals, Edit, Delete, View profile and Captain. Removing a roster player requires confirmation and retains their reusable profile and frozen matches. A second captain prompts to replace the current one; only one captain is stored per squad, the badge persists on reopening, and removing the captain clears the designation. Captain and group fields survive roster files, full backups and match snapshots.

Player listings omit internal and friendly IDs. Friendly school/year codes remain on the profile page. Profile Overview shows details and batting, bowling and fielding totals; Statistics exposes career figures with completed matches selected by default. Profile editing shows role, batting hand, bowling arm/style and shirt number choices directly, with selectable boxes and no playing-details disclosure. Only a name is required when the school is already known. Deleting from the school profile list archives the player and removes memberships, while preserving the profile identity and historical match records. Old team/member identity links are retained for career totals after membership or squad removal.

Includes the previously prepared pinned scoring controls, long-press This Over confirmation, larger ball markers, tighter batter spacing and consistent information headings. No website or Firebase changes.

Validation: TypeScript passed; 82 core checks and 36 native-host interaction scenarios passed (118 total). New checks cover list order/labels and legacy defaults, group movement, captain confirmation and persistence, visible profile choices, profile statistics defaults, player archival, backup/roster round-trips, invalid captain/group/archive values, scoped legacy statistics and SQLite reopen. The pinned controls are checked structurally at 75%, 85%, 95%, 100% and 125% in all three layouts. Physical Honor X6c bounds and gestures still require device acceptance. Previous APK and signing key preserved under `.local-build-tools/backups/v1.8.2/`.


## Version 1.10.0: Boundary accounts and complimentary annual Premium trial

Home provides Sign up and Log in, with Account & Premium in settings. The shared account panel supports password confirmation, verification/resend, status refresh, password reset and logout. New users use the bundled Firebase project; no Firebase setup is needed. All local scoring and appearance features remain available during the trial. A verified account enables live publishing under the activated server rules and complimentary trial policy. Existing approved scorers retain their eligibility. The plan is annual; payment collection and renewal are inactive, and no lifetime product is offered. Credentials remain in memory only, with login required after closing the app.

Future annual membership expiry and suspension are checked independently from identity and the complimentary policy, with server-enforced permissions. Client self-approval is prohibited. An expired owner may still remove their own published score. Publishing permissions remain protected by ownership; parent viewing remains free and accountless.

Validation: TypeScript, 85 core checks and 38 native-host interaction scenarios passed (123 total), plus Firebase emulator access tests. Coverage includes verified trial access, renewal-token refresh after verification, signup error handling, no credential persistence, failed-signup offline scoring, annual expiry and lifetime-plan rejection. Real email delivery and physical-device acceptance remain outstanding. Production rules and complimentary trial access were activated on 25 October 2026 after explicit owner approval. New verified accounts are approved automatically during the trial. See FIREBASE-SETUP.md for status and rollback backup. Version 1.9.0 APK and signing key were preserved.


## Version 1.10.1: simpler account notice and automatic login

Home now has a single live-scoring notice immediately above Saved matches, with “Log in or sign up” opening the shared account panel. The notice disappears while logged in. Account & Premium stays in the settings menu. After signing in once in this version, login is remembered securely on this device; users do not need to re-enter their password at every launch. Failed offline restoration keeps the saved login and offers “Log in automatically”; expired/revoked credentials are removed and offer manual login. Logout clears the saved login. No passwords or short-lived access tokens are persisted or included in cricket backups. Saved refresh tokens are tied to the configured Firebase project, API key and database; changing configuration clears the old saved login. Android backups remain disabled.

The startup title sits higher, with the logo centred independently. The existing title graphic appears in the main app header; a small logo sits beside the scoring screen’s team names within the existing header height.

Validation: TypeScript, 85 core checks and 42 native-host scenarios passed (127 total). Added coverage checks automatic restoration across remount, refresh-token rotation, offline retry, revoked credentials, project isolation, logout ordering, absence of the old home buttons, notice placement and splash alignment. Physical-device layout and Android encrypted-storage acceptance still need a phone test. Install the update over the existing app to keep local cricket data. A one-time login is needed after upgrading from 1.10.0 because that version did not save login credentials.


## Version 1.11.0: Match Centre, live state, guide and match review

The scoring layout and all three appearance styles are retained. Five bottom tabs now provide Scoring, Scorecard, Stats, Wagon wheel and Balls. Undo and More sit beside This Over; long-press still ends an over early with confirmation. The tab bar replaces the old bottom navigation row. Tabs and scoring controls remain outside the overview's vertical scroller. Swipe across the tab bar, or use a horizontal side-edge gesture; interior chart/table and field gestures retain their controls. Reference views share an innings choice, and wagon-wheel batter choices survive tab visits. Starting a new innings selects it for review.

A compact Live control in the score summary reports this match's state: off, account/verification needed, starting, updating, current, waiting, paused or finished. It compares this match's saved projection with its acknowledged snapshot. Last upload and connection-check times are separate. An unchanged published match gets a small public timestamp check approximately every 30 seconds while the app is open. A failure for one match does not stop other matches from synchronising. Account, public-link and native secure-login behaviour are preserved.

The live sheet contains the broadcast toggle, initials choice, retry, parent view, sharing and QR; account and technical Firebase settings are reached separately. Pause freezes the last acknowledged public score, marks it paused when connected, and holds later local balls. Resume and retry retain the publication ID and short code. A paused record without an acknowledged snapshot is not started by a later retry. An upload already in flight may finish before the paused label is sent. Removal remains a separate queued operation. The spectator site uses an optional broadcastPaused flag and a separate paused section. Database rules, ownership and account access are unchanged; only hosting files are updated.

Help & guide is available offline from the home/settings or match menu. Its searchable topics cover setup, current-rule extras examples, wickets, overs, retire/return, Undo, tabs, live states, links, coverage, teams and backups. An earlier-delivery editor and practice tutorial are not part of this release.

Balls groups recorded deliveries and between-ball incidents by over, showing attempt numbers, counting convention, players, team total and over totals. It initially shows ten overs with Show more for longer matches. No historical score editing is added. Partnerships use one pass through the existing replay observer; bat contributions exclude junior extra credit, extras are counted once, and balls follow the match's counting rules. A batting-pair change, wicket or innings end closes a segment. Retire/return starts a new segment when the pair changes. Current partnership is shown compactly in the score summary; breakdowns appear in Scorecard/Stats and scorecard PDFs.

The wagon wheel adds scoring-shot coverage and eight field-position sector totals, with no inferred off/leg classification. Only recorded positive bat-run shots contribute to locations. Export / share offers a parent text update, summary PDF, full scorecard PDF or ball-by-ball PDF, with a preview and separate backup route. Reports do not restore cricket data and are not automatically hosted online. Scorecard surfaces and team/player list rows now reflect Fieldside Material, Modern Scorebook and Nightfall using the established themes and accents.

Validation: TypeScript; 99 core checks and 47 native-host interaction scenarios (146 total), including the actual spectator renderer's paused states. Checks cover duplicate extra references, no-ball/byes, junior-credit reconciliation, retirement, innings separation, Undo, fresh matches, status acknowledgement, stable links, paused snapshots, heartbeat recovery, failure isolation, tab/guide/export flows and all three styles at 75–125% scoring scales. Native-host checks do not measure physical Android layout. Phone acceptance, Android PDF rendering/sharing and TalkBack gesture acceptance remain to be checked on the device.

Rollback: the version 1.10.1 APK, signing key and source snapshot are preserved under `.local-build-tools/backups/v1.10.1/`. The prior spectator assets are there too. If a rollback is requested, prepare an update-compatible build from that source with a higher Android version code; do not uninstall the current app to downgrade. Existing cricket data is not migrated by this release; new analysis is derived from saved events. A rollback must explicitly preserve pause intent because older app versions do not interpret the new paused flag.

## Version 1.12.0: permanent parent directories and branded posters

School & scorer links is available from Account, Settings and the match menu. Each signed-in account reserves an immutable SCR code; an existing account reserves its code when first used in this release. The school registry offers search by name, town or code, reuses normalized name/town registrations and creates an immutable SCH code. Link saved schools/teams to registered schools and associate a scorer account with a school. Affiliation is public metadata and grants no management permission. School identity is immutable in this first release; administrative correction/merging is a future task. Matching schools with spelling variations still requires human selection of the existing entry.

For new publications link both participating teams to registered schools. One atomic update publishes the score and its summary to the main catalog, scorer feed and both participating school feeds. Changes clear former feed entries; removal clears every known route. Existing published matches continue working through their original links; link their schools and let the updated app sync to populate their school pages. Public pages sort by match date descending, filter by team/school name and age group and progressively display 50 matches. The main permanent code is BC-LIVE at `https://boundary-cricket-scorer.web.app/code/bc-live`. Schools use `/school/sch-xxxxxxxx`, scorers `/scorer/scr-xxxxxxxx`. Account UID mappings and directory ownership stay private. Match initials privacy is unchanged; private player profiles, dates of birth and full career records are not published. A profile number is not guardian authorization; a private parent-profile feature is future work.

Each directory card has Create QR poster with a branded preview and PDF/PNG sharing. The A4 design contains the Boundary logo/name, school/scorer name, permanent QR/link/code, short instructions and a blank school-badge space. PNG capture is 2480x3508 pixels; PDF embeds the same print-resolution image to preserve preview layout. The badge space is for adding the school's artwork outside the app; badge upload and editable Word export are not implemented. A main-directory example is in `output/pdf/`. QR decoding and rendered sample layout are checked. Native-host scenarios verify the poster controls; actual Android image capture, printing and sharing still need phone acceptance.

Validation: TypeScript, 108 core checks, 48 native-host scenarios, local Firebase security emulator, deployed-rule equality, connected live website and age filtering. Build code 20 retains the existing signing key. The APK, source, key and pre-change rules for 1.11.0 are preserved under `.local-build-tools/backups/v1.11.0/`. Rebuild old source with a higher version code for a data-preserving rollback; do not uninstall. Database rules deployment was explicitly approved by the owner. No approval policy, membership, scorer approval, existing match or production test fixture was changed during activation.

## Experimental branch: 1.13.0-concept.1

This checkout now builds **Boundary Cricket Concept**, a separate Android package
that installs alongside the stable 1.12.0 app. It adds Match Stars, manually confirmed
joint Player of the Match awards, local named-season leaderboards and an offline
illustrated umpiring guide with formal MCC references. Rating `concept-1` uses
transparent base points and capped relative batting/bowling efficiency bonuses.
See [CONCEPT-1.13.md](CONCEPT-1.13.md) for formulas, access paths, backup/import
instructions, source credits, validation and limitations. No production deployment
or scoring-event migration is part of this concept. The current stable source/APK
snapshot is in `.local-build-tools/backups/v1.12.0/`.
