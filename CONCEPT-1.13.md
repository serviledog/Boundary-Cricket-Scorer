# Boundary Cricket Concept 1 — 1.13.0-concept.1

This is an experimental build for evaluating recognition and umpiring guidance.
It is not an official release, an official player rating or MCC-endorsed training.

## Installation and existing records

The Android package is `za.school.boundarycricket.concept`, labelled **Boundary
Cricket Concept**. It installs alongside `za.school.boundarycricket` and has its
own local database and saved login. Installing it does not update the stable app.

To evaluate past games: use **Backup & restore** in the stable app to export a
full backup, then import that file into the concept app. A match-only backup also
works for a single match, but does not carry full-library identity links or award
preferences. Account login/live-publishing state is intentionally not transferred.

The old 1.12.0 APK remains in `artifacts/Boundary-Cricket-Scorer-1.12.0.apk`.
Its source, native files, signing key and rules are preserved under
`.local-build-tools/backups/v1.12.0/`. No production rules or website assets were
deployed for this concept. Cricket event formats and scoring rules are unchanged.

## Match Stars

Open a match → **Stats**, or match menu → **Match Stars · Concept**.
Choose Overall, Batting, Bowling, Fielding or All-rounders; filter either team.
Tap a performer to see the contribution and point breakdown. **Choose from all
players** opens nomination controls for either team. Select one or two players,
enter an optional reason, and confirm Player of the Match. Live rankings remain
provisional; the confirmed award is only available once the match is complete.
Awards can be cleared and reconfirmed. A later match or rating-version change
marks an existing award for review rather than silently selecting a new winner.

The **Include in Season Leaders** switch excludes practice/duplicate records.
The award is independent of that switch. Profile overviews show confirmed awards
and review status. Awards are local and included in full backups, not published
to parents. Existing initials and live-score privacy behaviour is retained.

### Rating concept-1

Base points: actual bat run **1**, bowler-credited wicket **20**, catch **8**,
stumping **10**, credited run-out **10**. Junior extra credits are excluded from
batting. Run-outs do not earn bowling-wicket points. Caught-and-bowled can earn
both wicket and catch credit. Missing fielding attribution is reported, never
assigned arbitrarily. Shared run-out contributions are not supported yet.

Batting bonus, after at least 12 balls faced:
`clamp(5 × (player bat-run rate / innings bat-run rate − 1), 0, 5)`.
The innings reference is total actual bat runs divided by total balls faced.

Bowling bonus, after at least 12 legal deliveries:
`clamp(5 × (1 − player economy / innings bowling economy), 0, 5)`.
Economy uses conceded runs / recorded over units, never decimal over notation.
Illegal balls can affect conceded runs but cannot satisfy the legal-ball minimum.
Zero reference rates do not produce a bonus. There are no negative points.

The supplied Stumps example is one calibration case, not a reproduced algorithm:
Mika scores 36 and Sambulo approximately 39.6 using these proposed weights.
Broader real-match calibration and coach/umpire feedback are still required.

## Season Leaders

Open **Season Leaders · Concept** from Home or Settings. Save named start/end
ranges (including seasons spanning years), then filter team, age group and allotted
overs. Completed local matches are included; unfinished and explicitly excluded
matches are omitted. Show **Match records included** to inspect the source list.
Repeated identical match IDs count once. A conflicting restored copy has a new ID
and should be reviewed/excluded if it represents the same game.

Totals rank actual bat runs, wickets and recorded fielding points. All-round score:
`2 × bat runs × (20 × wickets) / (bat runs + 20 × wickets)`.
A player needs both disciplines for a positive score. Three batting innings and
36 legal deliveries earn the Qualified label; developing players remain visible.
Supporting averages/rates show small-sample labels. Equal displayed values share
a rank. Totals are volume measures, not opportunity-adjusted comparisons.

Permanent profile/legacy identity links combine records. Matching names alone do
not. Cross-scorer school aggregation, school administrator roles and public season
profiles are future work. A local table only knows the records present on this device.

## Umpiring guide

**Help & guide → Umpiring Essentials** contains 11 signal illustrations and ten
plain-language topics: pre-match conditions, communication/appeals, LBW, extras,
foot faults, run-out/stumping, catches, over counting/dead ball, boundaries and
junior safety/fairness. The LBW checklist covers unknown facts, appeals, No ball,
bat first/simultaneous contact, pitch, first impact, genuine shot and projected hit.
It is a learning checklist and never records or decides a wicket.

Illustrations and summaries work offline. **MCC Laws & references** offers a
searchable 42-Law index and links to the official 2017 Code, fourth edition (2026).
PDF page hints depend on the external viewer. Formal references need internet.
Local school playing conditions must be agreed separately. Independent review by
an experienced umpire is required before promoting this guidance to an official release.

Source: https://www.lords.org/mcc/about-the-laws-of-cricket
Rulebook: https://www.lords.org/getmedia/a4ef9f77-2a25-4f5b-a286-4601f08e6334/Laws-of-Cricket-2017-Code-4th-Edition-%282026%29_5.pdf

Original simplified SVG diagrams are included. The temporary Wide photograph is
Dion Gillard’s CC BY 2.0 image, bundled unchanged with in-app source/licence links.
Full attribution: `assets/umpiring/ATTRIBUTION.md`. MCC text/artwork is not bundled.

## Verification and limits

TypeScript passed; 123 core checks and 51 native-host interaction scenarios passed
(174 total). Checks include the reference match, bonus caps/minimums, junior
credit exclusion, catches/run-outs, season identity/filtering, Undo/review flags,
backup conflict remapping, joint award confirmation, guide navigation and LBW branches.
SVG diagrams were rendered and visually inspected. Native-host tests do not measure
Android screen layout; physical phone acceptance and independent umpire review remain.

Build with `bash scripts/build-apk.sh`; the concept configuration writes
`artifacts/Boundary-Cricket-Concept.apk` and preserves the existing stable APK.
