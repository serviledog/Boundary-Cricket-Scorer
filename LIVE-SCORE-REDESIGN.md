# Live score — development 2.3.0

## Using it

Open **Live score → Find a game**, search either team name and tap the game. Public games open immediately, without an account. The native Live, Scorecard, Overs, Comparison, Balls, Wagon wheel and Match stars pages remain read-only.

The scorer opens **My broadcasts**, chooses the saved match and selects **Broadcast off**, **Private broadcast** or **Public broadcast**. The scoring screen's Live control opens the same page. The app reports the confirmed server state separately from a requested change and shows a retry action on failure. Player names default to full names, with **Initial + surname** available.

For a private game, the scorer opens **My teams → Share invitation** after publishing. The recipient pastes the code into **My teams → Link team** once. They can then search and open private games involving that team. The invitation is a reusable secret: share it only with intended viewers. There is no visible account, email verification, school registration or subscription requirement. Automatic device credentials are stored separately from match backups.

Only **Website link** presents a QR code in the new Live flow. The existing website remains available for public matches. A private game's website entry contains its team score summary and explains how to link in the app; it does not expose player statistics.

## Access and data

The new service namespace is `/openLive`. Its public catalog is constructed separately from the detailed score and is restricted by database rules to summary fields: teams, date, score, overs, status and broadcast identifiers. Player statistics, commentary and shots are available publicly only for Public broadcasts. Private details require a participating team's owner or a device presenting a valid team invitation. Profile information, birthdays, contacts, local player identifiers and source scoring events are omitted from broadcast snapshots.

Invitations use 80 random bits, cannot be enumerated through the database, and cannot be replaced by a viewer claiming membership. A viewer can unlink their device. A team remains associated with the scoring device that first registered its local team identifier; this version does not provide account-based recovery or multi-scorer team ownership transfer. Clearing app data loses that device's credentials. Team invitation rotation/revocation by the scorer is a future management feature; do not share an invitation publicly.

Private score snapshots are kept in memory during viewing, never persisted to the spectator disk cache, and are cleared on an access-denied response. An already-open private view checks access on each foreground refresh, even when its score timestamp has not changed. Public snapshots retain offline caching. Removing authorization cannot recall information someone has already seen or captured.

Broadcasts synchronize after scoring changes and retry on a ten-second foreground interval. Viewers check active match updates every five seconds, with slower checks for finished games and connection failures. Scoring must remain in the foreground for ongoing transmission; background broadcast services and push notifications are not included. Search currently covers the newest 500 broadcasts plus up to 100 legacy entries.

## Existing broadcasts

Legacy catalog, match and website routes are preserved. When a match previously broadcast by the old system moves to the new system, the old public copy is removed before the app confirms the new privacy setting. Removal uses the original device's saved legacy credentials automatically. If those credentials no longer exist, removal must be completed from the original scorer connection before a safe migration can finish; the app reports this rather than claiming the old public copy is private.

The optional Account/Premium menu still exists for other app features, but it is not part of the new Live workflow. Legacy school/scorer-code and match-link entry controls have been removed from that workflow.

## Deployment and validation — 29 October 2026

Automatic anonymous device connections were enabled on the existing live-score Firebase project. Tested database rules were deployed without removing legacy paths. The existing public website was updated to list the new broadcasts and protect private details. Previous deployed rules and the development APK/key are backed up under `.local-build-tools/backups/pre-open-live-2.2.0/`.

Passed: TypeScript; all 23 core test files; two automatic connection/broadcast/reader flows; five native viewer/application flows, including private summary, linked access and access removal; six scoring-style flows; seven quick-theme flows; six theme-editor flows. The local database emulator checks owner-only writes, public reads, private subpath denial, invitation linking, forbidden membership forgery/enumeration, unlinking and Public/Private/Off transitions. The actual exported app rendered at 390×844 across all seven match pages without browser errors. A deployed-service probe verified automatic identity creation, authenticated device access and public list reads, then deleted its temporary identity without publishing a test match.

These checks do not replace a physical two-device trial. Test public publishing and search first; then switch to private, link the viewer using an invitation, score/correct a delivery, unlink and confirm player details become unavailable. Test Off, network interruption and app restart as well. The older broad `tests/flows.tsx` suite still contains obsolete UI labels and is not claimed as passing; see the previous native-live build notes.

APK: `artifacts/Boundary-Cricket-Development.apk`, Android package `za.school.boundarycricket.development`, version 2.3.0, code 29. SHA-256: `f2b519dcfcebbb8252bdc1a7bd4f0c93bc8d2a4c24b8388ae1237adb614e3f0e`. Signature verified against the previous development signer (`fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`). The official 2.1.1 APK remains unchanged (`9d94837ea8b68469be740c4783a1085410f9c7fc72c3c8c8cf7ed5e2235c428e`).
